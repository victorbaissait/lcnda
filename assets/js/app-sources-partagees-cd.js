/* LCNDA — 🏠 Le recensement, foyer partagé (partie C) et 👥 les événements partagés (partie D).
 * Maquette approuvée « Un acte, une source : tous les faits qu'on y lit », §3 et §4 :
 *  - fenêtre d'un recensement (#census-dialog) : membres avec leur rôle dans le ménage (liste), « 👪 Ajouter tout le foyer »
 *    (conjoint et enfants cochés, parents et frères et sœurs proposés « peut-être ailleurs », âges calculés), « 📚 Source du foyer »
 *    citée une fois pour tous (📎 réutiliser une source existante, ou une nouvelle) ; rôle aussi dans « Ajouter un membre » ;
 *  - bloc 🏠 Recensements de la fiche : la source du foyer sous chaque recensement ;
 *  - ligne d'un événement : « 👥 Avec : … » (ou « Événement partagé de … · rôle »), bouton « 👥 Participants » (fenêtre :
 *    participants et rôles, ＋ Participant, 👪 Ajouter tout le foyer) ; sur la fiche d'un participant, 🗑 retire seulement
 *    cette personne de l'événement (« ↶ Annuler ») ;
 *  - « Ajouter un événement » : Recensement → renvoi vers 🏠 Recensements ; Domicile → mot sur 👥 Participants.
 * Serveur : lib/evenements_partages.php et lib/recensements_foyer.php (evp_get / evp_post). Rien à modifier en consultation.
 * Essai : tests/test-sources-partagees-cd.js
 */
(() => {
    'use strict';
    const A = () => window.LCNDA_APP || {};
    const S = () => A().state || {};
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const readOnly = () => document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST;
    const toast = (m, k, o) => A().toast?.(m, k, o);
    const undoToast = (m, o) => (A().undoToast ? A().undoToast(m, o) : toast(m));
    const get = (q = {}) => A().api('evp_get', q);
    const post = async body => { const r = await A().api('evp_post', {}, {method: 'POST', body}); return r?.result ?? r ?? {}; };
    const reloadPerson = async () => { const id = S().currentPersonId; if (id && A().selectPerson) await A().selectPerson(id); };
    const undoOf = id => async () => { const r = await post({op: 'undo', undo_id: id}); await reloadPerson(); return r; };
    const ROLES = {head: 'Chef de ménage', spouse: 'Épouse/Époux', son: 'Fils', daughter: 'Fille', father: 'Père', mother: 'Mère', son_in_law: 'Gendre',
        daughter_in_law: 'Belle-fille', grandson: 'Petit-fils', granddaughter: 'Petite-fille', nephew: 'Neveu', niece: 'Nièce', brother: 'Frère', sister: 'Sœur',
        servant: 'Domestique', lodger: 'Pensionnaire', other: 'Autre…'};
    const PERSONAL = new Set(['BIRT', 'CHR', 'BAPM', 'DEAT', 'BURI', 'CREM']);
    const roleOptions = (sel, blank = false) => (blank ? `<option value="">${esc(T('— rôle —'))}</option>` : '') + Object.entries(ROLES).map(([k, l]) => `<option value="${k}"${k === sel ? ' selected' : ''}>${esc(T(l))}</option>`).join('');
    const ageText = a => (a == null ? '' : a < 2 ? T('{n} an', {n: a}) : T('{n} ans', {n: a}));
    const QUALITY = [['', 'Non précisée'], ['3', 'Directe (l’acte lui-même)'], ['2', 'Indirecte (copie, relevé, table)'], ['1', 'Douteuse']];

    /* ═════════════ 🏠 C. le recensement, un foyer ═════════════ */
    const censusRecords = () => S().currentPerson?.census?.records || [];
    const censusRecord = id => censusRecords().find(r => Number(r.id) === Number(id));

    /** la liste des rôles à côté de « Position dans le ménage » (#census-form et #census-member-form) */
    function roleField(form) {
        let sel = form.elements.role;
        if (sel) return sel;
        const pos = form.elements.household_position?.closest('label');
        if (!pos) return null;
        const lab = document.createElement('label'); lab.className = 'rcf-role-field';
        lab.innerHTML = `${esc(T('Rôle dans le ménage'))}<select name="role">${roleOptions('', true)}</select>`;
        pos.insertAdjacentElement('beforebegin', lab);
        sel = lab.querySelector('select');
        // le rôle choisi remplit la position (texte libre gardé s'il a été tapé)
        sel.addEventListener('change', () => {
            const p = form.elements.household_position, auto = p.dataset.rcfAuto === '1' || !p.value.trim();
            if (auto && sel.value && sel.value !== 'other') { p.value = T(ROLES[sel.value]); p.dataset.rcfAuto = '1'; }
        });
        form.elements.household_position.addEventListener('input', e => { e.target.dataset.rcfAuto = ''; });
        return sel;
    }
    function fillRole(form, member) {
        const sel = roleField(form); if (!sel) return;
        sel.value = member?.role || '';
        if (form.elements.household_position) form.elements.household_position.dataset.rcfAuto = '';
    }

    let censusDirty = false;
    function watchCensusDialogs() {
        const d = document.getElementById('census-dialog'), md = document.getElementById('census-member-dialog');
        if (!d || !md) { setTimeout(watchCensusDialogs, 400); return; }
        new MutationObserver(() => {
            if (d.open) {
                const form = document.getElementById('census-form');
                const rec = censusRecord(form.elements.id.value);
                const me = (rec?.members || []).find(m => Number(m.person_id) === Number(form.elements.person_id.value));
                fillRole(form, me);
                censusPanel(d, Number(form.elements.id.value) || 0);
            } else if (censusDirty) { censusDirty = false; reloadPerson(); }
        }).observe(d, {attributes: true, attributeFilter: ['open']});
        new MutationObserver(() => {
            if (!md.open) return;
            const form = document.getElementById('census-member-form');
            const rec = censusRecord(form.elements.census_id.value);
            fillRole(form, (rec?.members || []).find(m => Number(m.id) === Number(form.elements.id.value)));
        }).observe(md, {attributes: true, attributeFilter: ['open']});
    }

    /** le panneau du foyer dans la fenêtre du recensement : membres et rôles, 👪 tout le foyer, 📚 source du foyer */
    async function censusPanel(dialog, censusId) {
        let box = dialog.querySelector('.rcf-panel');
        if (!box) {
            box = document.createElement('section'); box.className = 'rcf-panel';
            const anchor = dialog.querySelector('#census-dialog-household-block') || dialog.querySelector('.modal-actions');
            anchor.insertAdjacentElement(anchor.classList.contains('modal-actions') ? 'beforebegin' : 'afterend', box);
            // ce panneau s'enregistre tout de suite : il ne rend pas la fenêtre « modifiée » (rien à perdre en la fermant)
            const keep = () => { box.dataset.prevDirty = dialog.dataset.dirty || ''; };
            box.addEventListener('pointerdown', keep, true); box.addEventListener('focusin', keep, true); box.addEventListener('keydown', keep, true);
            ['input', 'change'].forEach(t => box.addEventListener(t, () => { if (box.dataset.prevDirty !== undefined) dialog.dataset.dirty = box.dataset.prevDirty; }));
            box.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input')) e.preventDefault(); }); // pas d'envoi du recensement
        }
        box.dataset.censusId = String(censusId);
        if (!censusId) { box.innerHTML = `<p class="rcf-muted">${esc(T('Enregistre d’abord ce recensement : son foyer et sa source se gèrent ensuite ici.'))}</p>`; return; }
        box.innerHTML = `<p class="rcf-muted">${esc(T('Chargement…'))}</p>`;
        let data;
        try { data = await get({op: 'census_get', census_id: censusId}); } catch (e) { box.innerHTML = `<p class="rcf-muted">${esc(e.message)}</p>`; return; }
        if (box.dataset.censusId !== String(censusId)) return;
        renderPanel(box, data);
    }
    function renderPanel(box, data) {
        const ro = readOnly();
        const linked = data.members.filter(m => m.person_id).length;
        const head = data.members.find(m => m.role === 'head') || data.members.find(m => m.is_primary) || data.members[0];
        const src = data.sources || [];
        box.innerHTML = `<div class="rcf-head"><strong>🏠 ${esc(head ? T('Foyer de {name}', {name: head.name}) : T('Foyer'))}</strong><span class="rcf-badge">${esc(linked === 1 ? T('visible sur 1 fiche') : T('visible sur {n} fiches', {n: linked}))}</span></div>
            <div class="rcf-src">${src.length ? src.map(s => `<div class="rcf-src-row"><span>📚 <strong>${esc(s.title || T('Source sans titre'))}</strong>${s.page ? ` — ${esc(s.page)}` : ''}<small>${esc(T('citée pour le foyer : une citation, valable pour chaque membre'))}</small></span>${ro ? '' : `<button type="button" class="icon-button small" data-rcf-src-del="${s.link_id}" title="${esc(T('Retirer cette citation'))}" aria-label="${esc(T('Retirer cette citation'))}">✕</button>`}</div>`).join('') : `<p class="rcf-muted">${esc(T('Aucune source citée pour ce foyer.'))}</p>`}
                ${ro ? '' : `<button type="button" class="button small secondary" data-rcf-cite>📎 ${esc(T('Citer une source pour le foyer'))}</button><div class="rcf-cite" hidden></div>`}</div>
            <div class="rcf-table-wrap"><table class="rcf-table"><thead><tr><th>${esc(T('Personne'))}</th><th>${esc(T('Rôle dans le ménage'))}</th><th>${esc(T('Âge'))}</th><th>${esc(T('Profession'))}</th>${ro ? '' : '<th></th>'}</tr></thead><tbody>
            ${data.members.map(m => `<tr data-member="${m.id}"><td>${m.person_id ? `<button type="button" class="table-link" data-open-person="${m.person_id}">${esc(m.name)}</button>` : esc(m.name)}</td>
                <td>${ro ? esc(m.role_label || m.household_position) : `<select data-rcf-role="${m.id}" aria-label="${esc(T('Rôle dans le ménage'))}">${roleOptions(m.role, true)}</select>${m.household_position && m.role === 'other' ? `<small>${esc(m.household_position)}</small>` : ''}`}</td>
                <td>${esc(m.age_text)}</td><td>${esc(m.occupation)}</td>${ro ? '' : `<td>${m.is_primary ? '' : `<button type="button" class="icon-button small" data-rcf-remove="${m.id}" title="${esc(T('Retirer du foyer'))}" aria-label="${esc(T('Retirer du foyer'))}">✕</button>`}</td>`}</tr>`).join('')}
            </tbody></table></div>
            ${ro ? '' : `<button type="button" class="button small" data-rcf-suggest>👪 ${esc(T('Ajouter tout le foyer'))}</button><div class="rcf-suggest" hidden></div>`}`;
        box.querySelectorAll('[data-open-person]').forEach(b => b.addEventListener('click', ev => { ev.preventDefault(); ev.stopPropagation(); box.closest('dialog')?.close(); A().selectPerson?.(Number(b.dataset.openPerson)); }));
        if (ro) return;
        const cid = Number(box.dataset.censusId);
        const refresh = async () => { censusDirty = true; await censusPanel(box.closest('dialog'), cid); };
        box.querySelectorAll('[data-rcf-role]').forEach(sel => sel.addEventListener('change', async () => {
            try {
                const r = await post({op: 'census_member_role', member_id: sel.dataset.rcfRole, role: sel.value});
                undoToast(T('Rôle dans le ménage : {r}', {r: T(ROLES[sel.value] || '—')}), {undo: async () => { const x = await post({op: 'undo', undo_id: r.undo_id}); await refresh(); return x; }});
                await refresh();
            } catch (e) { toast(e.message, 'error'); }
        }));
        box.querySelectorAll('[data-rcf-remove]').forEach(b => b.addEventListener('click', async () => {
            const name = b.closest('tr').querySelector('td').textContent.trim();
            try {
                const r = await post({op: 'census_member_remove', member_id: b.dataset.rcfRemove});
                undoToast(T('{name} retiré(e) du foyer', {name}), {undo: async () => { const x = await post({op: 'undo', undo_id: r.undo_id}); await refresh(); return x; }});
                await refresh();
            } catch (e) { toast(e.message, 'error'); }
        }));
        box.querySelectorAll('[data-rcf-src-del]').forEach(b => b.addEventListener('click', async () => {
            try {
                const r = await post({op: 'census_source_delete', link_id: b.dataset.rcfSrcDel});
                undoToast(T('Citation retirée du foyer'), {undo: async () => { const x = await post({op: 'undo', undo_id: r.undo_id}); await refresh(); return x; }});
                await refresh();
            } catch (e) { toast(e.message, 'error'); }
        }));
        box.querySelector('[data-rcf-cite]').addEventListener('click', () => citeForm(box, cid, refresh));
        box.querySelector('[data-rcf-suggest]').addEventListener('click', async () => {
            const wrap = box.querySelector('.rcf-suggest');
            try {
                const s = await get({op: 'census_suggest', census_id: cid});
                householdChecklist(wrap, s.suggestions, s.census.year, s.around, async rows => {
                    const r = await post({op: 'census_household_add', census_id: cid, members: rows});
                    if (!r.added) { toast(T('Toutes ces personnes sont déjà dans le foyer.')); return; }
                    undoToast(r.added === 1 ? T('1 personne ajoutée au foyer') : T('{n} personnes ajoutées au foyer', {n: r.added}), {undo: async () => { const x = await post({op: 'undo', undo_id: r.undo_id}); await refresh(); return x; }});
                    await refresh();
                });
            } catch (e) { toast(e.message, 'error'); }
        });
    }

    /** « 👪 Ajouter tout le foyer » : la liste à cocher (commune au recensement et aux participants d'un événement) */
    function householdChecklist(wrap, list, year, around, submit) {
        wrap.hidden = false;
        if (!list.length) { wrap.innerHTML = `<p class="rcf-muted">${esc(T('Personne d’autre à proposer d’après l’arbre.'))}</p>`; return; }
        wrap.innerHTML = `<p class="rcf-muted">${esc(year ? T('D’après l’arbre, autour de {name}, vivants en {y} :', {name: around || '…', y: year}) : T('D’après l’arbre, autour de {name} :', {name: around || '…'}))}</p>
            ${list.map((p, i) => `<label class="rcf-check"><input type="checkbox" data-i="${i}"${p.checked ? ' checked' : ''}><span><strong>${esc(p.name)}</strong>${p.age != null ? ` <small>${esc(ageText(p.age))}</small>` : ''}${p.hint ? ` <em>${esc(T(p.hint))}</em>` : ''}</span><select data-i-role="${i}" aria-label="${esc(T('Rôle'))}">${roleOptions(p.role)}</select></label>`).join('')}
            <div class="rcf-actions"><button type="button" class="button small" data-rcf-add></button><button type="button" class="button small secondary" data-rcf-close>${esc(T('Fermer'))}</button></div>`;
        const btn = wrap.querySelector('[data-rcf-add]');
        const count = () => { const n = wrap.querySelectorAll('input[type=checkbox]:checked').length; btn.textContent = n === 1 ? T('＋ Ajouter 1 personne') : T('＋ Ajouter {n} personnes', {n}); btn.disabled = !n; };
        wrap.addEventListener('change', count); count();
        wrap.querySelector('[data-rcf-close]').addEventListener('click', () => { wrap.hidden = true; wrap.innerHTML = ''; });
        btn.addEventListener('click', async () => {
            const rows = [...wrap.querySelectorAll('input[type=checkbox]:checked')].map(c => ({person_id: list[c.dataset.i].person_id, role: wrap.querySelector(`[data-i-role="${c.dataset.i}"]`).value}));
            btn.disabled = true;
            try { await submit(rows, list); } catch (e) { toast(e.message, 'error'); btn.disabled = false; }
        });
    }

    /** 📎 la citation du foyer : une source existante (le choix commun des sources) ou une nouvelle, puis page / qualité / note */
    function citeForm(box, cid, refresh) {
        const w = box.querySelector('.rcf-cite');
        w.hidden = false;
        let chosen = null;
        w.innerHTML = `<div class="rcf-cite-pick"><button type="button" class="button small secondary" data-rcf-reuse>📎 ${esc(T('Réutiliser une source existante'))}</button><span class="rcf-chosen"></span></div>
            <label>${esc(T('Ou une nouvelle source : titre'))}<input name="rcf_title" placeholder="${esc(T('Recensement de Sarlhac, 1906'))}"></label>
            <label>${esc(T('Dépôt'))}<input name="rcf_agency" placeholder="AD 19"></label>
            <label>${esc(T('Page, vue, cote'))}<input name="rcf_page" placeholder="6 M 412, p. 7, vue 9"></label>
            <label>${esc(T('Qualité'))}<select name="rcf_quality">${QUALITY.map(([v, l]) => `<option value="${v}">${esc(T(l))}</option>`).join('')}</select></label>
            <label>${esc(T('Ce qu’on y lit'))}<textarea name="rcf_note" rows="2"></textarea></label>
            <div class="rcf-actions"><button type="button" class="button small" data-rcf-cite-ok>${esc(T('Citer pour le foyer'))}</button><button type="button" class="button small secondary" data-rcf-cite-cancel>${esc(T('Annuler'))}</button></div>`;
        const v = n => w.querySelector(`[name="${n}"]`).value.trim();
        w.querySelector('[data-rcf-reuse]').addEventListener('click', async () => {
            const it = await window.LCNDA_PICKER?.openPicker?.({kind: 'source', title: T('Réutiliser une source existante')});
            if (!it || !it.id) return;
            chosen = it;
            w.querySelector('.rcf-chosen').innerHTML = `<span class="rcf-badge">✓ ${esc(it.title || '')}</span>`;
            w.querySelector('[name=rcf_title]').closest('label').hidden = true;
            w.querySelector('[name=rcf_agency]').closest('label').hidden = true;
        });
        w.querySelector('[data-rcf-cite-cancel]').addEventListener('click', () => { w.hidden = true; w.innerHTML = ''; });
        w.querySelector('[data-rcf-cite-ok]').addEventListener('click', async () => {
            const body = {op: 'census_source_add', census_id: cid, page: v('rcf_page'), quality: v('rcf_quality'), note: v('rcf_note')};
            if (chosen) body.source_id = chosen.id; else { body.title = v('rcf_title'); body.agency = v('rcf_agency'); }
            if (!chosen && !body.title) { toast(T('Choisis une source existante ou donne un titre.'), 'error'); return; }
            try {
                const r = await post(body);
                undoToast(T('Source citée pour le foyer'), {undo: async () => { const x = await post({op: 'undo', undo_id: r.undo_id}); await refresh(); return x; }});
                await refresh();
            } catch (e) { toast(e.message, 'error'); }
        });
    }

    /* la source du foyer sous chaque recensement de la fiche (bloc 🏠 Recensements, détails affichés) */
    function decorateCensusCard(root) {
        root.querySelectorAll('article.census-record:not([data-rcf])').forEach(art => {
            art.dataset.rcf = '1';
            const idEl = art.querySelector('[data-add-census-member],[data-edit-census],[data-manage-census-media],[data-view-census-media]');
            const id = idEl && (idEl.dataset.addCensusMember || idEl.dataset.editCensus || idEl.dataset.manageCensusMedia || idEl.dataset.viewCensusMedia);
            const rec = censusRecord(id);
            const src = rec?.sources || [];
            if (!src.length) return;
            const div = document.createElement('div'); div.className = 'rcf-card-src';
            div.innerHTML = src.map(s => `<span>📚 ${esc(s.title || T('Source sans titre'))}${s.page ? ` — ${esc(s.page)}` : ''} <small>${esc(T('source du foyer'))}</small></span>`).join('');
            (art.querySelector('.census-household') || art.lastElementChild).insertAdjacentElement('beforebegin', div);
        });
        // la frise de la fiche (recensements affichés parmi les événements) : le rôle de la personne et la source du foyer
        const pid = Number(S().currentPerson?.person?.id) || 0;
        root.querySelectorAll('.event-row-census:not([data-rcf])').forEach(row => {
            row.dataset.rcf = '1';
            const rec = censusRecord(row.querySelector('[data-edit-census]')?.dataset.editCensus);
            if (!rec) return;
            const me = (rec.members || []).find(m => Number(m.person_id) === pid);
            const head = (rec.members || []).find(m => m.role === 'head' && Number(m.person_id) !== pid);
            const role = me?.role && ROLES[me.role] && me.role !== 'other' ? T(ROLES[me.role]) : (me?.household_position || '');
            const bits = [role ? `🏠 ${esc(role)}${me?.age_text ? `, ${esc(me.age_text)}` : ''}${head && ['servant', 'lodger'].includes(me?.role) ? ` · ${esc(T('chez {name}', {name: head.person_name || head.display_name || ''}))}` : ''}` : '', ...(rec.sources || []).map(s => `📚 ${esc(s.title || T('Source sans titre'))}`)].filter(Boolean);
            if (!bits.length) return;
            const div = document.createElement('div'); div.className = 'rcf-card-src rcf-row-role';
            div.innerHTML = bits.map(b => `<span>${b}</span>`).join('');
            row.querySelector('.event-content')?.appendChild(div);
        });
    }

    /* ═════════════ 👥 D. les événements partagés ═════════════ */
    const eventsById = () => { const m = new Map(); (S().currentPerson?.events || []).forEach(e => m.set(Number(e.id), e)); return m; };
    function decorateEvents(root) {
        const pid = Number(S().currentPerson?.person?.id) || 0;
        if (!pid) return;
        const evs = eventsById();
        root.querySelectorAll('.event-row[data-event-id]:not([data-evp])').forEach(row => {
            const e = evs.get(Number(row.dataset.eventId));
            if (!e) return;
            row.dataset.evp = '1';
            const editable = !!row.querySelector('[data-edit-event]') && !readOnly();
            const shared = (e.participants || []).length > 0;
            const owner = Number(e.evp_owner_id || e.person_id) || 0;
            const content = row.querySelector('.event-content');
            if (shared && content) {
                const others = e.participants.filter(p => Number(p.person_id) !== pid);
                const link = (id, name, role) => `<button type="button" class="table-link" data-open-person="${id}">${esc(name)}</button>${role ? ` <small>(${esc(T(role))})</small>` : ''}`;
                const line = document.createElement('div'); line.className = 'evp-line';
                line.innerHTML = owner !== pid
                    ? `👥 ${esc(T('Événement partagé de'))} ${link(owner, e.evp_owner_name || T('Sans nom'), '')}${e.evp_role_label ? ` · ${esc(T('rôle : {r}', {r: T(e.evp_role_label)}))}` : ''}${others.length ? ` · ${esc(T('avec'))} ${others.map(p => link(p.person_id, p.name, p.role_label)).join(', ')}` : ''}`
                    : `👥 ${esc(T('Avec'))} ${others.map(p => link(p.person_id, p.name, p.role_label)).join(', ')} <small>${esc(T('modifié une fois pour les {n}', {n: e.evp_count || others.length + 1}))}</small>`;
                const head = content.querySelector('.item-title-row');
                (head || content.firstElementChild)?.insertAdjacentElement('afterend', line);
                line.querySelectorAll('[data-open-person]').forEach(b => b.addEventListener('click', ev => { ev.stopPropagation(); A().selectPerson?.(Number(b.dataset.openPerson)); }));
            }
            if (editable && e.scope !== 'family' && !Number(e.family_id) && !PERSONAL.has(String(e.gedcom_tag || '').toUpperCase())) {
                const actions = row.querySelector('.inline-actions');
                if (actions && !actions.querySelector('[data-evp-open]')) {
                    const b = document.createElement('button');
                    b.type = 'button'; b.className = 'icon-button small evp-btn'; b.dataset.evpOpen = String(e.id);
                    b.title = T('👥 Participants'); b.setAttribute('aria-label', T('Participants')); b.textContent = shared ? `👥${e.evp_count || ''}` : '👥';
                    b.addEventListener('click', () => participantsDialog(Number(e.id)));
                    actions.insertBefore(b, actions.querySelector('[data-edit-event]') || null);
                }
            }
        });
    }

    /* 🗑 sur la fiche d'un participant : retirer cette personne seulement (l'événement reste aux autres) */
    document.addEventListener('click', async ev => {
        const b = ev.target.closest?.('[data-delete-event]');
        if (!b) return;
        const pid = Number(S().currentPerson?.person?.id) || 0;
        const e = eventsById().get(Number(b.dataset.deleteEvent));
        if (!e || !pid || !(e.participants || []).some(p => Number(p.person_id) === pid) || Number(e.evp_owner_id || e.person_id) === pid) return;
        ev.preventDefault(); ev.stopImmediatePropagation();
        try {
            const r = await post({op: 'leave', event_id: e.id, person_id: pid});
            await reloadPerson();
            undoToast(T('Retiré(e) de l’événement « {t} » (il reste sur la fiche de {name})', {t: e.type_label || '', name: e.evp_owner_name || T('Sans nom')}), {undo: undoOf(r.undo_id)});
        } catch (er) { toast(er.message, 'error'); }
    }, true);

    /** la fenêtre « 👥 Participants » d'un événement : on la modifie une fois, l'événement apparaît sur chaque fiche */
    async function participantsDialog(eventId) {
        let data;
        try { data = await get({event_id: eventId}); } catch (e) { toast(e.message, 'error'); return; }
        if (data.event.not_shareable) { toast(T(data.event.not_shareable), 'error'); return; }
        const rows = data.participants.map(p => ({...p}));
        const d = document.createElement('dialog'); d.className = 'modal small-modal evp-dialog';
        const ev = data.event;
        d.innerHTML = `<form method="dialog"><div class="modal-head"><div><span class="eyebrow">${esc(T('ÉVÉNEMENT PARTAGÉ'))}</span><h2>👥 ${esc(T(ev.type_label || ''))}${ev.date_text ? ` · ${esc(ev.date_text)}` : ''}</h2></div><button class="icon-button" type="button" data-evp-x aria-label="${esc(T('Fermer'))}">×</button></div>
            <p class="rcf-muted">${esc([ev.title, ev.place_name].filter(Boolean).join(' — '))}</p>
            <p class="rcf-muted">${esc(T('Un seul événement : modifié une fois, il apparaît sur la fiche de chaque participant, avec ses sources citées une fois.'))}</p>
            <div class="rcf-table-wrap"><table class="rcf-table"><thead><tr><th>${esc(T('Participant'))}</th><th>${esc(T('Rôle'))}</th><th></th></tr></thead><tbody></tbody></table></div>
            <div class="rcf-actions"><button type="button" class="button small secondary" data-evp-add>＋ ${esc(T('Participant'))}</button><button type="button" class="button small secondary" data-evp-suggest>👪 ${esc(T('Ajouter tout le foyer'))}</button></div>
            <div class="rcf-suggest" hidden></div>
            <div class="modal-actions"><span class="spacer"></span><button type="button" class="button secondary" data-evp-x>${esc(T('Annuler'))}</button><button type="submit" class="button">${esc(T('Enregistrer'))}</button></div></form>`;
        document.body.appendChild(d);
        d.dataset.ownClose = '1';
        const tbody = d.querySelector('tbody');
        const draw = () => {
            tbody.innerHTML = `<tr class="is-owner"><td><strong>${esc(ev.owner_name || T('Sans nom'))}</strong></td><td>${esc(T('Principal'))}</td><td></td></tr>` + rows.map((p, i) => `<tr><td>${esc(p.name)}</td><td><select data-row-role="${i}" aria-label="${esc(T('Rôle'))}">${roleOptions(p.role)}</select></td><td><button type="button" class="icon-button small" data-row-del="${i}" title="${esc(T('Retirer'))}" aria-label="${esc(T('Retirer'))}">✕</button></td></tr>`).join('');
        };
        draw();
        tbody.addEventListener('change', e => { const i = e.target.dataset.rowRole; if (i != null) rows[i].role = e.target.value; });
        tbody.addEventListener('click', e => { const b = e.target.closest('[data-row-del]'); if (b) { rows.splice(Number(b.dataset.rowDel), 1); draw(); } });
        const close = () => { d.close(); };
        d.addEventListener('close', () => d.remove());
        d.querySelectorAll('[data-evp-x]').forEach(b => b.addEventListener('click', close));
        d.querySelector('[data-evp-add]').addEventListener('click', async () => {
            const it = await window.LCNDA_PICKER?.openPicker?.({kind: 'person', title: T('Ajouter un participant')});
            if (!it || !it.id || it.free) return;
            if (Number(it.id) === Number(ev.owner_id) || rows.some(r => Number(r.person_id) === Number(it.id))) { toast(T('Déjà dans cet événement.')); return; }
            rows.push({person_id: Number(it.id), name: it.title || T('Sans nom'), role: 'other'}); draw();
        });
        d.querySelector('[data-evp-suggest]').addEventListener('click', async () => {
            try {
                const s = await get({op: 'suggest', event_id: eventId});
                const list = s.suggestions.filter(p => !rows.some(r => Number(r.person_id) === Number(p.person_id)));
                householdChecklist(d.querySelector('.rcf-suggest'), list, ev.year, ev.owner_name, async picked => {
                    picked.forEach(p => { const src = list.find(x => x.person_id === p.person_id); rows.push({person_id: p.person_id, name: src?.name || T('Sans nom'), role: p.role}); });
                    const w = d.querySelector('.rcf-suggest'); w.hidden = true; w.innerHTML = ''; draw();
                });
            } catch (e) { toast(e.message, 'error'); }
        });
        d.querySelector('form').addEventListener('submit', async e => {
            e.preventDefault();
            try {
                const r = await post({op: 'save', event_id: eventId, participants: rows.map(p => ({person_id: p.person_id, role: p.role}))});
                close();
                if (r.unchanged) return;
                const n = (r.count || 0) + 1;
                await reloadPerson();
                undoToast(T('Participants enregistrés : l’événement apparaît sur {n} fiches', {n}), {undo: undoOf(r.undo_id)});
            } catch (er) { toast(er.message, 'error'); }
        });
        d.showModal();
    }

    /* ═════════════ « Ajouter un événement » : guider vers le foyer ═════════════ */
    function watchEventDialog() {
        const d = document.getElementById('event-dialog'), form = document.getElementById('event-form');
        if (!d || !form) { setTimeout(watchEventDialog, 400); return; }
        const hint = () => {
            let box = form.querySelector('.rcf-event-hint');
            const typeId = Number(form.elements.event_type_id?.value) || 0;
            const type = (S().bootstrap?.eventTypes || []).find(t => Number(t.id) === typeId);
            const tag = String(type?.gedcom_tag || '').toUpperCase();
            const isNew = !form.elements.id.value;
            if (!(tag === 'CENS' && isNew) && !(tag === 'RESI')) { if (box) box.hidden = true; return; }
            if (!box) {
                box = document.createElement('div'); box.className = 'rcf-event-hint span-2';
                form.elements.event_type_id.closest('label').insertAdjacentElement('afterend', box);
            }
            box.hidden = false;
            if (tag === 'CENS') {
                box.innerHTML = `🏠 ${esc(T('Un recensement concerne tout le foyer.'))} <button type="button" class="button small" data-rcf-go>↪ ${esc(T('Le saisir dans 🏠 Recensements'))}</button><small>${esc(T('Un seul recensement, ses membres et leur rôle, la source citée une fois : visible sur la fiche de chacun.'))}</small>`;
                box.querySelector('[data-rcf-go]').addEventListener('click', () => {
                    const y = Number((form.elements.date_text.value.match(/\b(1[6-9]\d\d|20\d\d)\b/) || [])[1]) || 0;
                    d.close();
                    const tiles = [...document.querySelectorAll('[data-edit-census-year]')];
                    const tile = tiles.find(t => Number(t.dataset.editCensusYear) === y) || tiles.reduce((best, t) => (!best || Math.abs(Number(t.dataset.editCensusYear) - y) < Math.abs(Number(best.dataset.editCensusYear) - y) ? t : best), null);
                    if (tile && y) tile.click();
                    else (tile?.closest('.card') || tile)?.scrollIntoView({block: 'center', behavior: 'smooth'});
                    if (!tile) toast(T('Le bloc 🏠 Recensements est sur la fiche de la personne.'));
                });
            } else {
                box.innerHTML = `👥 ${esc(T('Un domicile commun ? Après l’enregistrement, le bouton 👥 de la ligne ajoute les autres personnes (conjoint, enfants…) : un seul événement, sur la fiche de chacun.'))}`;
            }
        };
        new MutationObserver(() => { if (d.open) setTimeout(hint, 0); }).observe(d, {attributes: true, attributeFilter: ['open']});
        form.addEventListener('change', e => { if (e.target.name === 'event_type_id') hint(); });
    }

    /* la fiche se redessine souvent : on repasse sur ce qui est nouveau */
    let queued = false;
    const scan = () => { queued = false; const ws = document.getElementById('workspace') || document.body; decorateEvents(ws); decorateCensusCard(ws); };
    new MutationObserver(() => { if (!queued) { queued = true; requestAnimationFrame(scan); } }).observe(document.documentElement, {childList: true, subtree: true});
    const start = () => { watchCensusDialogs(); watchEventDialog(); scan(); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
    ext.evp = {participantsDialog, decorateEvents};
    ext.censusFoyer = {panel: censusPanel, decorateCensusCard};
})();
