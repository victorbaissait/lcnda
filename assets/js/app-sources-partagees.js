/* LCNDA — 📎 Sources partagées : une source (le document) sert à autant de faits qu'on veut, chacun avec sa citation.
 * Maquette approuvée « Un acte, une source : tous les faits qu'on y lit » (parties A et B) :
 *  - fenêtre « Ajouter une source » (#source-dialog, index.php + app.js openSourceDialog) :
 *      onglets « 📎 Réutiliser une source » / « ＋ Nouvelle source » ; « Déjà sur cette fiche et sa famille » ; recherche dans
 *      toutes les sources (le choix unique, kind 'source') ; une fois la source choisie, seule la citation reste à remplir
 *      (page, vue, acte n°, qualité, ce qu'on y lit) ; en tapant un titre : « ⚠ Une source qui ressemble existe déjà » ;
 *      en modification d'une source citée plusieurs fois : « Cette source est citée N fois » et la liste (avec les noms),
 *      « ✎ Modifier la source (N citations) » ou « ✎ Cette citation seulement » ;
 *  - sous chaque citation de la fiche : « ↪ Utiliser aussi pour… » : la même citation pour les autres faits lus sur l'acte
 *    (faits existants des gens de l'acte, ou Profession / Domicile / Âge / Signature créés ici), une seule fois « ↶ Annuler ».
 * Serveur : lib/sources_partagees.php (source_similar, source_usage, sources_nearby, citation_targets, citation_copy) et
 * add_web_source (source_id), save_source (citation_only) dans api.php. Rien à modifier en mode consultation.
 * Essai : tests/test-sources-partagees-ab.js
 */
(() => {
    'use strict';
    const A = () => window.LCNDA_APP || {};
    const S = () => A().state || {};
    const P = () => window.LCNDA_PICKER || {};
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const plural = (n, one, many) => (A().plural ? A().plural(n, one, many) : `${n} ${n > 1 ? (many || one + 's') : one}`);
    const kiosk = () => document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST;
    const toast = (m, k, o) => A().toast?.(m, k, o);
    const get = (action, q = {}) => A().api(action, q);
    const post = async (action, body) => { const r = await A().api(action, {}, {method: 'POST', body}); return r?.result ?? r ?? {}; };
    const reloadPerson = async () => { const id = S().currentPersonId; if (id && A().selectPerson) await A().selectPerson(id); };
    const SRC_FIELDS = ['source_type', 'title', 'url', 'website', 'author', 'accessed_at', 'text'];
    const QUALITY = [['', 'Non précisée'], ['3', 'Directe (l’acte lui-même)'], ['2', 'Indirecte (copie, relevé, table)'], ['1', 'Douteuse']];
    const metaOf = s => [s.depot, s.cote].filter(Boolean).join(' · ');
    const citedText = n => (n === 1 ? T('citée 1 fois') : T('citée {n} fois', {n}));

    /* ═════════════ A. la fenêtre « Ajouter une source » ═════════════ */
    let st = {mode: 'new', chosen: null, usage: null, simTimer: 0, simSeq: 0, dismissed: new Set()};
    function watch() {
        const dialog = document.getElementById('source-dialog');
        if (!dialog) { setTimeout(watch, 400); return; }
        new MutationObserver(() => { if (dialog.open) onOpen(dialog); }).observe(dialog, {attributes: true, attributeFilter: ['open']});
        const form = dialog.querySelector('form');
        // le formulaire en mode « réutiliser » : c'est ici qu'il part (avant l'envoi habituel d'app.js, qui créerait une source neuve)
        form.addEventListener('submit', e => { if (st.mode !== 'reuse') return; e.preventDefault(); e.stopImmediatePropagation(); submitReuse(dialog); }, true);
        form.addEventListener('input', e => { if (e.target.name === 'title' && st.mode === 'new') similarSoon(form); });
    }
    const srcLabels = form => [...SRC_FIELDS.map(n => form.elements[n]?.closest('label')), form.querySelector('.h-asv-source'), form.closest('dialog').querySelector('.dialog-labels-block')].filter(Boolean);
    function ensureParts(form) {
        if (!form.elements.source_id) { const h = document.createElement('input'); h.type = 'hidden'; h.name = 'source_id'; form.prepend(h); }
        if (!form.elements.citation_only) { const h = document.createElement('input'); h.type = 'hidden'; h.name = 'citation_only'; form.prepend(h); }
        const grid = form.querySelector('.form-grid');
        let box = form.querySelector('.sp-box');
        if (!box) { box = document.createElement('div'); box.className = 'sp-box span-2'; grid.prepend(box); }
        if (!form.elements.quality) {
            const lab = document.createElement('label'); lab.className = 'sp-quality';
            lab.innerHTML = `${esc(T('Qualité'))}<select name="quality">${QUALITY.map(([v, l]) => `<option value="${v}">${esc(T(l))}</option>`).join('')}</select>`;
            (form.elements.page?.closest('label') || grid.lastElementChild).insertAdjacentElement('afterend', lab);
        }
        let sim = form.querySelector('.sp-similar');
        if (!sim) { sim = document.createElement('div'); sim.className = 'sp-similar span-2'; sim.hidden = true; form.elements.title.closest('label').insertAdjacentElement('afterend', sim); }
        return box;
    }
    function setMode(form, mode) {
        st.mode = mode;
        form.classList.toggle('sp-reuse', mode === 'reuse');
        form.classList.toggle('sp-citeonly', mode === 'citeonly');
        const hide = mode === 'reuse' || mode === 'citeonly';
        srcLabels(form).forEach(el => { el.classList.toggle('sp-src-hidden', hide); });
        SRC_FIELDS.forEach(n => { const el = form.elements[n]; if (!el) return; el.disabled = mode === 'citeonly'; if (n === 'title') el.required = !hide; });
        form.elements.citation_only.value = mode === 'citeonly' ? '1' : '';
        form.elements.source_id.value = mode === 'reuse' && st.chosen ? String(st.chosen.id) : '';
        form.querySelectorAll('[data-sp-tab]').forEach(b => { const on = b.dataset.spTab === mode; b.classList.toggle('is-on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); });
        form.querySelectorAll('[data-sp-pane]').forEach(p => { p.hidden = p.dataset.spPane !== mode; });
        form.querySelectorAll('[data-sp-edit]').forEach(b => b.classList.toggle('is-on', b.dataset.spEdit === mode));
        if (mode !== 'new') { const s = form.querySelector('.sp-similar'); if (s) s.hidden = true; }
        const submit = document.getElementById('source-submit');
        if (submit && !form.elements.id.value) submit.textContent = mode === 'reuse' ? T('Citer cette source') : T('Ajouter la source');
    }
    async function onOpen(dialog) {
        const form = dialog.querySelector('form');
        const box = ensureParts(form);
        st = {mode: 'new', chosen: null, usage: null, simTimer: 0, simSeq: st.simSeq + 1, dismissed: new Set()};
        const seq = st.simSeq;
        form.elements.source_id.value = ''; form.elements.citation_only.value = ''; form.elements.quality.value = '';
        form.querySelector('.sp-similar').hidden = true;
        const sourceId = Number(form.elements.id.value) || 0, linkId = Number(form.elements.link_id.value) || 0;
        if (sourceId) { // ✎ modifier : « citée N fois »
            box.innerHTML = ''; setMode(form, 'edit');
            let u = null; try { u = await get('source_usage', {id: sourceId}); } catch (_) { return; }
            if (seq !== st.simSeq || !dialog.open) return;
            st.usage = u;
            const mine = (u.rows || []).find(r => r.link_id === linkId);
            if (mine) form.elements.quality.value = mine.quality || '';
            if ((u.count || 0) < 2) return;
            box.innerHTML = `<div class="sp-usage" data-sp-usage><p><b>${esc(T('Cette source est citée {n} fois', {n: u.count}))}</b> — ${esc(T('changer le titre, le dépôt ou la cote change les {n}.', {n: u.count}))}</p>
                <div class="sp-edit-tabs" role="group"><button type="button" class="button small secondary is-on" data-sp-edit="edit">✎ ${esc(T('Modifier la source ({n} citations)', {n: u.count}))}</button>${linkId ? `<button type="button" class="button small secondary" data-sp-edit="citeonly">✎ ${esc(T('Cette citation seulement'))}</button>` : ''}</div>
                <details class="sp-where" data-ui-noremember><summary>📍 ${esc(T('Où est-elle citée ?'))}</summary><div class="data-table-wrap"><table class="data-table sp-where-table"><thead><tr><th>${esc(T('Fait'))}</th><th>${esc(T('Réf.'))}</th></tr></thead><tbody>${u.rows.map(r => `<tr${r.link_id === linkId ? ' class="is-current"' : ''}><td>${esc(r.label)}</td><td>${esc(r.page)}</td></tr>`).join('')}</tbody></table></div></details></div>`;
            box.querySelectorAll('[data-sp-edit]').forEach(b => b.addEventListener('click', () => setMode(form, b.dataset.spEdit)));
            return;
        }
        // ＋ ajouter : « Réutiliser » ou « Nouvelle »
        const ro = kiosk();
        box.innerHTML = `<div class="sp-tabs" role="tablist"><button type="button" role="tab" data-sp-tab="reuse">📎 ${esc(T('Réutiliser une source'))}</button><button type="button" role="tab" data-sp-tab="new">${esc(T('＋ Nouvelle source'))}</button></div>
            <div data-sp-pane="reuse" hidden><p class="form-help">${esc(T('Une source, c’est le document (un acte, un registre, un livre) : elle s’écrit une fois. Chaque fait qui s’appuie dessus en porte une citation.'))}</p>
                <div data-sp-near></div>
                <div class="sp-search"><span class="pk-lab">🔍 ${esc(T('Chercher dans toutes les sources'))}</span>${P().pickerField ? P().pickerField({name: 'sp_reuse_pick', hiddenName: false, kind: 'source', allowCreate: false}) : ''}</div>
                <div data-sp-chosen></div></div>`;
        box.querySelectorAll('[data-sp-tab]').forEach(b => b.addEventListener('click', () => setMode(form, b.dataset.spTab)));
        box.querySelector('.sp-search')?.addEventListener('picker-change', e => { const it = e.detail?.item; if (it && Number(it.id) > 0) choose(form, {id: Number(it.id), title: it.title}); });
        setMode(form, 'new');
        if (ro) return;
        const pid = Number(form.elements.person_id.value) || 0;
        let near = []; try { near = (await get('sources_nearby', {person_id: pid})).items || []; } catch (_) { near = []; }
        if (seq !== st.simSeq || !dialog.open) return;
        const nearBox = box.querySelector('[data-sp-near]');
        nearBox.innerHTML = near.length ? `<span class="pk-lab">${esc(T('Déjà sur cette fiche et sa famille'))}</span><div class="sp-near-list">${near.map(s => `<div class="sp-result" data-sp-row="${s.id}"><div><b>${esc(s.title)}</b><small class="muted">${esc([metaOf(s), citedText(s.citations)].filter(Boolean).join(' · '))}</small></div><button type="button" class="button small secondary" data-sp-choose="${s.id}">${esc(T('Choisir'))}</button></div>`).join('')}</div>` : '';
        nearBox.querySelectorAll('[data-sp-choose]').forEach(b => b.addEventListener('click', () => choose(form, near.find(s => s.id === Number(b.dataset.spChoose)))));
        const tab = box.querySelector('[data-sp-tab="reuse"]');
        if (near.length) tab.insertAdjacentHTML('beforeend', ` <span class="sp-count">${near.length}</span>`);
        // ouverte depuis un événement, avec des sources autour : on commence par « Réutiliser » (comme la maquette)
        if (near.length && form.elements.entity_type.value === 'event' && !form.elements.title.value) setMode(form, 'reuse');
    }
    async function choose(form, s) {
        if (!s) return;
        let u = null; try { u = await get('source_usage', {id: s.id}); } catch (e) { toast(e.message, 'error'); return; }
        st.chosen = {...(u.source || s), count: u.count};
        setMode(form, 'reuse');
        const c = st.chosen;
        form.querySelectorAll('[data-sp-row]').forEach(r => r.classList.toggle('is-sel', Number(r.dataset.spRow) === c.id));
        form.querySelector('[data-sp-chosen]').innerHTML = `<div class="sp-chosen-card" data-sp-chosen-id="${c.id}"><div><span class="pk-lab">${esc(T('Source choisie'))}</span><b>${esc(c.title)}</b><small class="muted">${esc([metaOf(c), citedText(c.count)].filter(Boolean).join(' · '))}</small></div><span class="badge sp-ok">✓ ${esc(T('choisie'))}</span><button type="button" class="link-button" data-sp-unchoose>${esc(T('Changer'))}</button></div>
            <p class="sp-cite-head"><b>${esc(T('La citation (pour ce fait)'))}</b> — ${esc(T('la page, la vue, le n° de l’acte, ce qu’on y lit.'))}</p>`;
        form.querySelector('[data-sp-unchoose]').addEventListener('click', () => { st.chosen = null; form.elements.source_id.value = ''; form.querySelector('[data-sp-chosen]').innerHTML = ''; form.querySelectorAll('[data-sp-row]').forEach(r => r.classList.remove('is-sel')); });
    }
    async function submitReuse(dialog) {
        const form = dialog.querySelector('form');
        if (!st.chosen) { toast(T('Choisis la source à réutiliser (ou passe à « ＋ Nouvelle source »).'), 'error'); return; }
        form.elements.source_id.value = String(st.chosen.id);
        const body = A().formObject ? A().formObject(form) : Object.fromEntries(new FormData(form).entries());
        const btn = document.getElementById('source-submit'); if (btn) btn.disabled = true;
        try {
            const r = await post('add_web_source', body);
            const title = st.chosen.title;
            dialog.close();
            await reloadPerson();
            A().undoToast?.(T('Source citée : « {t} »', {t: String(title).slice(0, 60)}), {undo: async () => { await post('delete_source', {id: r.id, link_id: r.link_id}); await reloadPerson(); }});
        } catch (e) { toast(e.message, 'error'); }
        finally { if (btn) btn.disabled = false; }
    }
    /* ⚠ « Une source qui ressemble existe déjà : la réutiliser ? » */
    function similarSoon(form) { clearTimeout(st.simTimer); st.simTimer = setTimeout(() => similar(form), 350); }
    async function similar(form) {
        const box = form.querySelector('.sp-similar'), title = form.elements.title.value.trim(), seq = ++st.simSeq;
        if (title.length < 6 || kiosk()) { box.hidden = true; return; }
        let items = []; try { items = (await get('source_similar', {title, url: form.elements.url?.value || '', cote: form.elements.archive_cote?.value || ''})).items || []; } catch (_) { items = []; }
        if (seq !== st.simSeq || st.mode !== 'new') return;
        const s = items.find(x => !st.dismissed.has(x.id));
        if (!s) { box.hidden = true; return; }
        box.hidden = false;
        box.innerHTML = `<div class="sp-hint" role="status">⚠ ${esc(T('Une source qui ressemble existe déjà : la réutiliser ?'))} <b>${esc(s.title)}</b> <small>(${esc([metaOf(s), citedText(s.citations)].filter(Boolean).join(' · '))})</small>
            <span class="sp-hint-actions"><button type="button" class="button small" data-sp-sim-use="${s.id}">↪ ${esc(T('La réutiliser'))}</button><button type="button" class="button small secondary" data-sp-sim-no="${s.id}">${esc(T('Non, c’est un autre document'))}</button></span></div>`;
        box.querySelector('[data-sp-sim-use]').addEventListener('click', () => { box.hidden = true; choose(form, s); });
        box.querySelector('[data-sp-sim-no]').addEventListener('click', () => { st.dismissed.add(s.id); box.hidden = true; });
    }

    /* ═════════════ B. « ↪ Utiliser aussi pour… » sous chaque citation de la fiche ═════════════ */
    function decorate(root) {
        if (kiosk()) return;
        root.querySelectorAll?.('.source-item [data-edit-source][data-source-link]').forEach(edit => {
            const link = Number(edit.dataset.sourceLink) || 0, item = edit.closest('.source-item');
            if (!link || !item || item.querySelector('[data-sp-also]')) return;
            edit.insertAdjacentHTML('beforebegin', `<button type="button" class="icon-button small sp-also-btn" data-sp-also="${link}" title="${esc(T('↪ Utiliser aussi pour…'))}" aria-label="${esc(T('Utiliser aussi pour…'))}">↪</button>`);
        });
    }
    let decoTimer = 0;
    new MutationObserver(() => { clearTimeout(decoTimer); decoTimer = setTimeout(() => decorate(document), 60); }).observe(document.documentElement, {childList: true, subtree: true});
    document.addEventListener('click', e => {
        const b = e.target.closest?.('[data-sp-also]');
        if (!b) return;
        e.preventDefault(); e.stopPropagation();
        openAlso(Number(b.dataset.spAlso));
    }, true);

    const ICON = {OCCU: '🔨', RESI: '🏠', FACT: '📝', EVEN: '📅', CENS: '🏠', job: '🔨', residence: '🏠', age: '🎂', signature: '✍️'};
    const KIND = {job: ['OCCU', 'Profession', 'profession lue dans l’acte'], residence: ['RESI', 'Domicile', 'lieu, adresse'], age: ['Âge', 'Âge', 'ex. 21 ans'], signature: ['Signature', 'Signature', 'a signé / ne signe pas']};
    const roleText = p => {
        const f = /^f/i.test(p.gender);
        if (p.role === 'spouse') return f ? T('épouse') : T('époux');
        if (p.role === 'parent') return f ? T('mère de {name}', {name: p.of}) : T('père de {name}', {name: p.of});
        if (p.role === 'witness') return p.note || T('témoin');
        return '';
    };
    async function openAlso(linkId) {
        if (!linkId || kiosk()) return;
        let d; try { d = await get('citation_targets', {link_id: linkId}); } catch (e) { toast(e.message, 'error'); return; }
        const act = d.act || {};
        const hasKind = (p, k) => p.events.some(ev => (k === 'job' && ev.tag === 'OCCU') || (k === 'residence' && ev.tag === 'RESI') || (k === 'age' && ev.tag === 'FACT' && /^(âge|age)$/i.test(ev.label)) || (k === 'signature' && ev.tag === 'FACT' && /^signature$/i.test(ev.label)));
        const rows = d.people.map(p => {
            const role = roleText(p), dis = p.locked ? ' disabled' : '';
            const ex = p.events.map(ev => `<label class="sp-check${ev.cited ? ' is-done' : ''}"><input type="checkbox" data-sp-cite="${ev.id}"${ev.cited ? ' checked disabled' : dis}>
                <span><b>${ICON[ev.tag] || '📅'} ${esc(T(ev.label))}</b>${ev.value ? ` : ${esc(ev.value)}` : ''}${ev.year ? ` <small class="muted">(${ev.year})</small>` : ''}${ev.place ? ` <small class="muted">${esc(ev.place)}</small>` : ''}
                <small class="${ev.cited ? 'sp-done' : 'muted'}">${ev.cited ? '✓ ' + esc(T('déjà cité')) : esc(T('existe déjà → ajouter la citation'))}</small></span></label>`).join('');
            const cr = Object.keys(KIND).filter(k => !hasKind(p, k)).map(k => `<label class="sp-check sp-create"><input type="checkbox" data-sp-create="${k}" data-sp-person="${p.person_id}"${dis}>
                <span><b>${ICON[k]} ${esc(T(KIND[k][1]))}</b> <small class="muted">${esc(T('à créer'))}</small></span><input type="text" class="sp-val" data-sp-val="${k}" data-sp-person="${p.person_id}" value="${esc(p.suggest[k] || '')}" placeholder="${esc(T(KIND[k][2]))}" maxlength="300" aria-label="${esc(T(KIND[k][1]))}"${dis}></label>`).join('');
            return `<fieldset class="sp-person"><legend>${esc(p.name)}${role ? ` <small class="muted">(${esc(role)})</small>` : ''}${p.locked ? ` <small class="muted">🔒 ${esc(T('fiche verrouillée'))}</small>` : ''}</legend>${ex}${cr}</fieldset>`;
        }).join('');
        const ref = d.link.page || '';
        const actLine = [act.label, act.date, act.place].filter(Boolean).join(' · ');
        let dlg = null;
        const count = () => dlg ? dlg.querySelectorAll('[data-sp-cite]:checked:not(:disabled), [data-sp-create]:checked').length : 0;
        const refresh = () => { const b = dlg?.querySelector('[type=submit]'); if (b) { const n = count(); b.textContent = n ? T('✓ Citer pour {n}', {n: plural(n, T('fait', {ctx: 'fact'}))}) : T('✓ Citer'); b.disabled = !n; } };
        dlg = ext.openDialog?.({eyebrow: T('CITER CET ACTE AUSSI POUR…'), title: d.source.title || T('Source sans titre'), wide: true, submitLabel: T('✓ Citer'),
            body: `<p class="form-help">${esc(ref ? T('Même source, même référence ({ref}).', {ref}) : T('Même source, même référence.'))} ${actLine ? esc(T('La date et le lieu de l’acte sont proposés : {act}.', {act: actLine})) : ''}</p>
                <div class="sp-also-list">${rows || `<p class="muted">${esc(T('Personne d’autre sur cet acte pour l’instant.'))}</p>`}</div>
                <p class="muted">${esc(T('Tout se défait avec « ↶ Annuler ».'))}</p>`,
            onOpen: dl => {
                dl.classList.add('sp-also-dialog');
                dl.addEventListener('input', e => { const v = e.target.closest?.('[data-sp-val]'); if (v) { const cb = v.closest('label').querySelector('[data-sp-create]'); if (cb && !cb.disabled) cb.checked = v.value.trim() !== ''; } refresh(); });
                dl.addEventListener('change', refresh);
            },
            onSubmit: async f => {
                const cite = [...f.querySelectorAll('[data-sp-cite]:checked:not(:disabled)')].map(x => Number(x.dataset.spCite));
                const create = [...f.querySelectorAll('[data-sp-create]:checked')].map(x => ({person_id: Number(x.dataset.spPerson), kind: x.dataset.spCreate, value: x.closest('label').querySelector('[data-sp-val]').value.trim(), date: act.date || ''}));
                const empty = create.find(c => !c.value);
                if (empty) { const inp = f.querySelector(`[data-sp-val="${empty.kind}"][data-sp-person="${empty.person_id}"]`); if (window.LCNDA_UI?.fail && inp) window.LCNDA_UI.fail(inp, T('Écris ce qu’on lit dans l’acte.')); else toast(T('Écris ce qu’on lit dans l’acte.'), 'error'); return false; }
                const r = await post('citation_copy', {link_id: linkId, cite, create});
                await reloadPerson();
                const n = (r.cited || 0) + (r.created || 0);
                A().undoToast?.(T('{n} cités avec « {t} »', {n: plural(n, T('fait', {ctx: 'fact'})), t: String(d.source.title || '').slice(0, 50)}), {undo: async () => { await post('citation_copy_undo', {token: r.undo}); await reloadPerson(); }});
            }});
        refresh();
    }

    watch();
    ext.sourcesPartagees = {openAlso, decorate};
})();
