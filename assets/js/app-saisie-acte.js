/* LCNDA — 🧾 « Saisir depuis l'acte » et la suite des sources partagées (maquette approuvée « Un acte, une source : tous les
 * faits qu'on y lit », partie E) :
 *  - « 🧾 » sous chaque citation de la fiche (à côté de « ↪ Utiliser aussi pour… »), sur la ligne d'un mariage, d'une naissance,
 *    d'un baptême, d'un décès, d'une sépulture, et dans la fenêtre d'un recensement 🏠 : une grille. Une ligne par personne de
 *    l'acte (époux, parents, témoins, membres du foyer ; « ＋ une personne » : choisie ou créée), une colonne par ce qu'on lit
 *    d'habitude sur un acte (Profession, Domicile, Âge, Signature, Naissance — lieu, date estimée —, Note libre). Un seul
 *    « ✓ Enregistrer » : chaque fait créé (ou cité s'il existe), avec la même citation ; un domicile commun proposé en un seul
 *    événement partagé ; un seul « ↶ Annuler » ;
 *  - 🖼 « Image de l'acte » dans la fenêtre de source (la citation) : une image déjà reliée (source, acte, autres citations) ou
 *    choisie ; la vignette sous la citation de la fiche ;
 *  - « ↪ Transformer en recensement du foyer » sur un événement Recensement ; « 👥 Partager avec… » sur un domicile (le même
 *    domicile saisi sur la fiche d'un proche y est réuni). Chacun avec « ↶ Annuler ».
 * Serveur : lib/saisie_acte.php (sacte_get / sacte_post). Rien de tout cela en consultation ni sur un appareil invité.
 * Essai : tests/test-sources-partagees-e.js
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
    const get = (q = {}) => A().api('sacte_get', q);
    const post = async body => { const r = await A().api('sacte_post', {}, {method: 'POST', body}); return r?.result ?? r ?? {}; };
    const reloadPerson = async () => { const id = S().currentPersonId; if (id && A().selectPerson) await A().selectPerson(id); };
    const fold = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
    const nFaits = n => (n === 1 ? T('1 fait') : T('{n} faits', {n}));
    const ACT_TAGS = new Set(['MARR', 'MARB', 'MARC', 'MARL', 'MARS', 'ENGA', 'BIRT', 'CHR', 'BAPM', 'DEAT', 'BURI', 'CREM']);
    const COLS = [['job', '🔨', 'Profession'], ['residence', '🏠', 'Domicile'], ['age', '🎂', 'Âge'], ['signature', '✍️', 'Signature'], ['birth', '👶', 'Naissance'], ['note', '📝', 'Note libre']];
    const ROLE_FR = {spouse: 'époux', principal: 'principal', parent: 'parent', witness: 'témoin', member: 'membre du foyer', participant: 'participant'};

    /* ═════════════ 🧾 la grille ═════════════ */
    const roleText = p => {
        const f = /^f/i.test(p.gender);
        if (p.role === 'parent') return f ? T('mère de {name}', {name: p.of}) : T('père de {name}', {name: p.of});
        if (p.role === 'spouse' && p.of) return T('conjoint de {name}', {name: p.of});
        if (p.role === 'spouse') return f ? T('épouse') : T('époux');
        if (p.role === 'principal') return p.role_label === 'défunt' ? (f ? T('défunte') : T('défunt')) : p.role_label === 'enfant' ? T('enfant') : '';
        return p.role_label ? T(p.role_label) : T(ROLE_FR[p.role] || '');
    };
    const existingBadge = (ex, k) => {
        const e = ex?.[k];
        if (!e) return '';
        return `<small class="sacte-ex${e.cited ? ' is-cited' : ''}" title="${esc(e.cited ? T('déjà cité avec cet acte') : T('existe déjà : la citation y sera ajoutée'))}">${e.cited ? '✓ ' + esc(T('cité')) : '↪ ' + esc(T('existe'))}</small>`;
    };

    async function openGrid(q, extra = {}) {
        if (readOnly()) return;
        let d;
        try { d = await get({op: 'grid', ...q}); } catch (e) { toast(e.message, 'error'); return; }
        const act = d.act || {};
        let rows = d.people.map(p => ({...p, init: {}}));
        let chosenSource = null;
        const cellHtml = (p, i) => {
            const dis = p.locked ? ' disabled' : '';
            const ex = p.existing || {};
            const val = k => esc(ex[k]?.value ?? p.prefill?.[k] ?? '');
            const lab = k => esc(T(COLS.find(c => c[0] === k)[2]));
            const birth = p.birth ? `<small class="sacte-known">${esc(T('connue : {x}', {x: [p.birth.date, p.birth.place].filter(Boolean).join(', ') || '?'}))}${p.birth.cited ? ' ✓' : ''}</small>` : '';
            const sig = p.signed === 1 ? 'yes' : p.signed === 0 ? 'no' : '';
            return `<div class="sacte-cell" data-col="job"><span class="sacte-lab">🔨 ${lab('job')}</span><input type="text" data-k="job" value="${val('job')}" placeholder="${esc(p.hint?.job || T('cultivateur…'))}" maxlength="300" aria-label="${lab('job')} — ${esc(p.name)}"${dis}>${existingBadge(ex, 'job')}</div>
                <div class="sacte-cell" data-col="residence"><span class="sacte-lab">🏠 ${lab('residence')}</span><input type="text" data-k="residence" value="${val('residence')}" placeholder="${esc(p.hint?.residence || T('lieu, adresse'))}" maxlength="300" aria-label="${lab('residence')} — ${esc(p.name)}"${dis}>${existingBadge(ex, 'residence')}</div>
                <div class="sacte-cell" data-col="age"><span class="sacte-lab">🎂 ${lab('age')}</span><input type="text" data-k="age" value="${val('age')}" placeholder="${esc(p.hint?.age ? '≈ ' + p.hint.age : T('ex. 21 ans'))}" maxlength="40" aria-label="${lab('age')} — ${esc(p.name)}"${dis}>${existingBadge(ex, 'age')}</div>
                <div class="sacte-cell" data-col="signature"><span class="sacte-lab">✍️ ${lab('signature')}</span><select data-k="signature" aria-label="${lab('signature')} — ${esc(p.name)}"${dis}><option value="">—</option><option value="yes"${sig === 'yes' ? ' selected' : ''}>${esc(T('a signé'))}</option><option value="no"${sig === 'no' ? ' selected' : ''}>${esc(T('ne signe pas'))}</option></select></div>
                <div class="sacte-cell sacte-birth" data-col="birth"><span class="sacte-lab">👶 ${lab('birth')}</span><input type="text" data-k="birth_place" placeholder="${esc(T('lieu'))}" maxlength="200" aria-label="${esc(T('Lieu de naissance'))} — ${esc(p.name)}"${dis}><input type="text" data-k="birth_date" placeholder="${esc(T('date (ou estimée)'))}" maxlength="120" aria-label="${esc(T('Date de naissance'))} — ${esc(p.name)}"${dis}>${birth}</div>
                <div class="sacte-cell" data-col="note"><span class="sacte-lab">📝 ${lab('note')}</span><input type="text" data-k="note" placeholder="${esc(T('ce qu’on y lit'))}" maxlength="4000" aria-label="${lab('note')} — ${esc(p.name)}"${dis}></div>`;
        };
        const rowHtml = (p, i) => `<div class="sacte-row${p.locked ? ' is-locked' : ''}" data-row="${i}" role="row"><div class="sacte-who"><b>${esc(p.name)}</b>${roleText(p) ? `<small>${esc(roleText(p))}</small>` : ''}${p.locked ? `<small>🔒 ${esc(T('fiche verrouillée'))}</small>` : ''}${p.isNew ? `<small class="sacte-new">${esc(T('nouvelle fiche'))}</small>` : ''}${p.added ? `<button type="button" class="icon-button small" data-sacte-drop="${i}" title="${esc(T('Retirer cette ligne'))}" aria-label="${esc(T('Retirer cette ligne'))}">✕</button>` : ''}</div><div class="sacte-cells">${cellHtml(p, i)}</div></div>`;
        const roles = Object.entries(d.roles || {});
        const srcBlock = d.source
            ? `<div class="sacte-src">📚 <b>${esc(d.source.title || T('Source sans titre'))}</b>${d.source.reference || d.source.page ? ` — <span>${esc(d.source.reference || d.source.page)}</span>` : ''}<small>${esc(T('Chaque fait enregistré ici cite cette source, avec la même référence.'))}</small></div>`
            : `<div class="sacte-src is-missing"><p>${esc(T('Cet acte n’a pas encore de source citée : choisis-la, elle sera citée sur l’acte et sur chaque fait.'))}</p>
                <div class="sacte-src-pick"><button type="button" class="button small secondary" data-sacte-src-pick>📎 ${esc(T('Réutiliser une source existante'))}</button><span data-sacte-src-chosen></span></div>
                <label>${esc(T('Ou une nouvelle source : titre'))}<input type="text" data-sacte-src-title maxlength="500"></label>
                <label>${esc(T('Page, vue, n° d’acte'))}<input type="text" data-sacte-src-page maxlength="500"></label></div>`;
        const actLine = [T(act.label || ''), act.date, act.place].filter(Boolean).join(' · ');
        // 📜 depuis l'Atelier de transcription : le texte transcrit, à lire à côté de la grille (repliable)
        const txText = String(extra.text || '').trim();
        const txBlock = txText ? `<details class="sacte-tx" open><summary>📜 ${esc(T('Le texte transcrit'))}</summary><div class="sacte-tx-text" tabindex="0" role="region" aria-label="${esc(T('Le texte transcrit'))}">${esc(txText.slice(0, 50000))}</div></details>` : '';
        const body = `<p class="form-help">${esc(actLine)}</p>${srcBlock}${txBlock}
            <div class="sacte-grid" role="table" aria-label="${esc(T('Les gens de l’acte et ce qu’on y lit'))}"><div class="sacte-head" role="row" aria-hidden="true"><span>${esc(T('Personne'))}</span>${COLS.map(c => `<span>${c[1]} ${esc(T(c[2]))}</span>`).join('')}</div><div class="sacte-rows"></div></div>
            <div class="sacte-shared" hidden></div>
            <div class="sacte-add"><button type="button" class="button small secondary" data-sacte-add>＋ ${esc(T('une personne'))}</button>
                <div class="sacte-add-form" hidden><div class="sacte-add-pick"><button type="button" class="button small secondary" data-sacte-pick>🔍 ${esc(T('Choisir une fiche'))}</button></div>
                <p class="sacte-or">${esc(T('ou une nouvelle fiche :'))}</p>
                <div class="sacte-add-new"><label>${esc(T('Prénom'))}<input type="text" data-sacte-new-first maxlength="120"></label><label>${esc(T('Nom', {ctx: 'surname'}))}<input type="text" data-sacte-new-last maxlength="120"></label>
                <label>${esc(T('Sexe'))}<select data-sacte-new-gender><option value="">—</option><option value="male">${esc(T('Homme'))}</option><option value="female">${esc(T('Femme'))}</option></select></label>
                <label>${esc(T('Dans l’acte'))}<select data-sacte-new-role>${roles.map(([k, l]) => `<option value="${esc(k)}">${esc(T(l))}</option>`).join('')}<option value="other">${esc(T('non relié à l’acte'))}</option></select></label>
                <button type="button" class="button small" data-sacte-new-ok>＋ ${esc(T('Ajouter cette personne'))}</button></div></div></div>
            <p class="muted">${esc(T('Une case vide n’enregistre rien. Un fait qui existe déjà reçoit seulement la citation. Tout se défait avec « ↶ Annuler ».'))}</p>`;
        let dlg = null;
        const draw = () => {
            const box = dlg.querySelector('.sacte-rows');
            box.innerHTML = rows.length ? rows.map(rowHtml).join('') : `<p class="muted">${esc(T('Personne sur cet acte pour l’instant : ajoute-les avec « ＋ une personne ».'))}</p>`;
            rows.forEach((p, i) => { const r = box.querySelector(`[data-row="${i}"]`); if (!r) return; Object.entries(p.values || {}).forEach(([k, v]) => { const el = r.querySelector(`[data-k="${k}"]`); if (el) el.value = v; }); });
            rows.forEach((p, i) => { if (!p.init || !Object.keys(p.init).length) p.init = readRow(i); });
            shared();
        };
        const readRow = i => { const r = dlg.querySelector(`[data-row="${i}"]`); const v = {}; r?.querySelectorAll('[data-k]').forEach(el => { v[el.dataset.k] = el.value.trim(); }); return v; };
        const keep = () => rows.forEach((p, i) => { p.values = readRow(i); });
        let sharedOff = new Set();
        const groups = () => {
            const by = new Map();
            rows.forEach((p, i) => { if (p.locked) return; const v = fold(readRow(i).residence); if (v) { if (!by.has(v)) by.set(v, []); by.get(v).push(i); } });
            return [...by.entries()].filter(([, ix]) => ix.length >= 2);
        };
        const shared = () => {
            const box = dlg.querySelector('.sacte-shared');
            const g = groups();
            box.hidden = !g.length;
            box.innerHTML = g.map(([k, ix]) => `<label class="sacte-share"><input type="checkbox" data-sacte-share="${esc(k)}"${sharedOff.has(k) ? '' : ' checked'}><span>👥 ${esc(T('Même domicile pour {names} : un seul domicile partagé', {names: ix.map(i => rows[i].name).join(', ')}))}<small>${esc(T('modifié une fois, sur la fiche de chacun, la source citée une fois'))}</small></span></label>`).join('');
        };
        const refresh = () => { const b = dlg?.querySelector('[type=submit]'); if (!b) return; const n = payloadRows().length; b.textContent = n ? T('✓ Enregistrer ({n})', {n: nFaits(countCells())}) : T('✓ Enregistrer'); b.disabled = !n; };
        const countCells = () => payloadRows().reduce((a, r) => a + Object.entries(r.cells).filter(([k, v]) => v && k !== 'birth_date').length, 0);
        const payloadRows = () => rows.map((p, i) => {
            const v = readRow(i), cells = {};
            ['job', 'residence', 'age', 'birth_place', 'birth_date', 'note'].forEach(k => { if (v[k]) cells[k] = v[k]; });
            if (v.signature && v.signature !== (p.init?.signature || '')) cells.signature = v.signature;
            if (!Object.keys(cells).length && !p.added) return null;
            if (p.locked) return null;
            return {i, person_id: p.person_id || 0, ...(p.isNew ? {new: p.newData} : {}), role: p.addRole || '', cells};
        }).filter(Boolean);
        const addRow = p => { keep(); rows.push(p); draw(); refresh(); dlg.querySelector('.sacte-rows').lastElementChild?.querySelector('input')?.focus(); };
        dlg = ext.openDialog?.({eyebrow: T('🧾 SAISIR DEPUIS L’ACTE'), title: d.source?.title || d.tx?.title || T(act.label || 'Acte'), wide: true, submitLabel: T('✓ Enregistrer'), body,
            onOpen: dl => {
                dl.classList.add('sacte-dialog');
                dl.addEventListener('input', e => { if (e.target.closest('[data-row]')) { if (e.target.dataset.k === 'residence') shared(); refresh(); } });
                dl.addEventListener('change', e => { const s = e.target.closest('[data-sacte-share]'); if (s) { if (s.checked) sharedOff.delete(s.dataset.sacteShare); else sharedOff.add(s.dataset.sacteShare); } refresh(); });
                dl.addEventListener('click', async e => {
                    const drop = e.target.closest('[data-sacte-drop]');
                    if (drop) { keep(); rows.splice(Number(drop.dataset.sacteDrop), 1); draw(); refresh(); return; }
                    if (e.target.closest('[data-sacte-add]')) { const f = dl.querySelector('.sacte-add-form'); f.hidden = !f.hidden; if (!f.hidden) f.querySelector('[data-sacte-new-first]').focus(); return; }
                    if (e.target.closest('[data-sacte-pick]')) {
                        const it = await window.LCNDA_PICKER?.openPicker?.({kind: 'person', title: T('Ajouter une personne de l’acte'), allowCreate: false});
                        if (!it || !it.id || it.free) return;
                        if (rows.some(r => Number(r.person_id) === Number(it.id))) { toast(T('Déjà dans la grille.')); return; }
                        const role = dl.querySelector('[data-sacte-new-role]').value;
                        addRow({person_id: Number(it.id), name: it.title || T('Sans nom'), gender: it.gender || '', role: 'added', role_label: role === 'other' ? '' : (d.roles?.[role] || ''), added: true, addRole: role, existing: {}, hint: {}, prefill: {}, init: {}});
                        return;
                    }
                    if (e.target.closest('[data-sacte-new-ok]')) {
                        const first = dl.querySelector('[data-sacte-new-first]').value.trim(), last = dl.querySelector('[data-sacte-new-last]').value.trim();
                        if (!first && !last) { const inp = dl.querySelector('[data-sacte-new-first]'); if (window.LCNDA_UI?.fail) window.LCNDA_UI.fail(inp, T('Indique au moins un prénom ou un nom.')); else toast(T('Indique au moins un prénom ou un nom.'), 'error'); return; }
                        const gender = dl.querySelector('[data-sacte-new-gender]').value, role = dl.querySelector('[data-sacte-new-role]').value;
                        addRow({person_id: 0, isNew: true, newData: {first_name: first, last_name: last, gender}, name: [first, last].filter(Boolean).join(' '), gender, role: 'added', role_label: role === 'other' ? '' : (d.roles?.[role] || ''), added: true, addRole: role, existing: {}, hint: {}, prefill: {}, init: {}});
                        dl.querySelector('[data-sacte-new-first]').value = ''; dl.querySelector('[data-sacte-new-last]').value = '';
                        return;
                    }
                    if (e.target.closest('[data-sacte-src-pick]')) {
                        const it = await window.LCNDA_PICKER?.openPicker?.({kind: 'source', title: T('Réutiliser une source existante')});
                        if (!it || !it.id) return;
                        chosenSource = it;
                        dl.querySelector('[data-sacte-src-chosen]').innerHTML = `<span class="sacte-chosen">✓ ${esc(it.title || '')}</span>`;
                        dl.querySelector('[data-sacte-src-title]').closest('label').hidden = true;
                    }
                });
                dl.querySelector('.sacte-add-form').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); dl.querySelector('[data-sacte-new-ok]').click(); } });
            },
            onSubmit: async f => {
                const list = payloadRows();
                if (!list.length) { toast(T('Remplis au moins une case.'), 'error'); return false; }
                const body = {op: 'save', act: q, rows: list.map(({i, ...r}) => r)};
                const index = new Map(list.map((r, k) => [r.i, k]));
                body.shared = groups().filter(([k]) => !sharedOff.has(k)).map(([, ix]) => ({rows: ix.filter(i => index.has(i)).map(i => index.get(i))})).filter(g => g.rows.length >= 2);
                if (!d.source) {
                    const title = f.querySelector('[data-sacte-src-title]')?.value.trim() || '', page = f.querySelector('[data-sacte-src-page]')?.value.trim() || '';
                    if (!chosenSource && !title) { const inp = f.querySelector('[data-sacte-src-title]'); if (window.LCNDA_UI?.fail && inp) window.LCNDA_UI.fail(inp, T('Choisis d’abord la source de l’acte (ou donne son titre).')); else toast(T('Choisis d’abord la source de l’acte (ou donne son titre).'), 'error'); return false; }
                    body.citation = chosenSource ? {source_id: chosenSource.id, page} : {title, page};
                }
                const r = await post(body);
                await reloadPerson();
                const n = (r.created || 0) + (r.cited || 0) + (r.updated || 0) + (r.notes || 0);
                const what = n ? T('{n} saisis depuis l’acte', {n: nFaits(n)}) : T('Rien de nouveau : tout était déjà cité.');
                undoToast(what + (r.shared ? ' · ' + T('domicile partagé avec {n}', {n: r.shared}) : ''), {undo: async () => { const x = await post({op: 'undo', token: r.undo}); await reloadPerson(); return x; }});
                ext.saisieActe.last = r;
            }});
        if (!dlg) return;
        draw(); refresh();
        return dlg;
    }

    /* ═════════════ 🖼 l'image de l'acte dans la fenêtre de source ═════════════ */
    let mediaSeq = 0;
    async function mediaField(dialog) {
        const form = dialog.querySelector('form');
        if (!form) return;
        let lab = form.querySelector('.sacte-media-field');
        if (!lab) {
            lab = document.createElement('div'); lab.className = 'sacte-media-field span-2';
            lab.innerHTML = `<label>${esc(T('Image de l’acte'))}<select name="citation_media_id"><option value="">${esc(T('Aucune'))}</option></select></label><span class="sacte-media-thumb" aria-hidden="true"></span>
                <span class="sacte-media-acts"><button type="button" class="button small secondary" data-sacte-media-pick>🖼 ${esc(T('Choisir une image…'))}</button><button type="button" class="button small secondary" data-sacte-media-upload>⤒ ${esc(T('Envoyer un fichier'))}</button><input type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden data-sacte-media-file aria-label="${esc(T('Envoyer un fichier'))}"><button type="button" class="button small secondary" data-sacte-media-undo hidden>↶ ${esc(T('Annuler'))}</button></span>`;
            const after = form.querySelector('.sp-quality') || form.elements.page?.closest('label');
            if (after) after.insertAdjacentElement('afterend', lab); else form.querySelector('.form-grid')?.appendChild(lab);
            const sel = lab.querySelector('select');
            sel.addEventListener('change', () => { remember(lab); thumbOf(lab); });
            lab.querySelector('[data-sacte-media-pick]').addEventListener('click', async () => {
                const it = await ext.pickImage?.({eyebrow: T('IMAGE DE L’ACTE'), title: T('Choisir l’image de l’acte'), filters: false});
                if (!it || !it.id) return;
                remember(lab);
                addOption(sel, {id: it.id, title: it.title || it.filename || '', thumb: it.thumbnail || it.filename ? 'media/' + encodeURIComponent(it.thumbnail || it.filename) : ''});
                sel.value = String(it.id); thumbOf(lab);
            });
            const file = lab.querySelector('[data-sacte-media-file]');
            lab.querySelector('[data-sacte-media-upload]').addEventListener('click', () => {
                if (readOnly()) return;
                if (!sourceIdOf(dialog)) { toast(T('Enregistre d’abord la source : l’image y sera reliée.'), 'error'); return; }
                file.value = ''; file.click();
            });
            file.addEventListener('change', () => { const f = file.files?.[0]; file.value = ''; if (f) uploadImage(dialog, lab, f); });
            lab.querySelector('[data-sacte-media-undo]').addEventListener('click', () => undoMedia(dialog, lab));
        }
        lab._sacte = null; lab.querySelector('[data-sacte-media-undo]').hidden = true;
        lab.hidden = readOnly();
        const sel = lab.querySelector('select');
        const seq = ++mediaSeq;
        const linkId = Number(form.elements.link_id?.value) || 0, sourceId = Number(form.elements.source_id?.value || form.elements.id?.value) || 0;
        const eventId = form.elements.entity_type?.value === 'event' ? Number(form.elements.event_id?.value) || 0 : 0;
        sel.innerHTML = `<option value="">${esc(T('Aucune'))}</option>`; sel.dataset.sacteNow = ''; thumbOf(lab);
        if (!linkId && !sourceId && !eventId) return;
        let r; try { r = await get({op: 'media', link_id: linkId, source_id: sourceId, event_id: eventId}); } catch (_) { return; }
        if (seq !== mediaSeq) return;
        (r.items || []).forEach(it => addOption(sel, it));
        sel.value = r.current ? String(r.current) : '';
        sel.dataset.sacteNow = sel.value;
        thumbOf(lab);
    }
    /* ⤒ Envoyer un fichier : le même envoi que les Médias (upload.php : jeton CSRF, consultation et invité refusés, formats et
     * tailles vérifiés), relié à la source ; « ↶ Annuler » retire le choix, et le média s'il vient de cet envoi. */
    const sourceIdOf = dialog => { const f = dialog.querySelector('form'); return Number(f?.elements.source_id?.value || f?.elements.id?.value || dialog.querySelector('[data-sp-chosen-id]')?.dataset.spChosenId) || 0; };
    function remember(lab) {
        const sel = lab.querySelector('select');
        if (!lab._sacte) lab._sacte = {prev: sel.dataset.sacteNow ?? sel.value, created: 0};
        sel.dataset.sacteNow = sel.value;
        lab.querySelector('[data-sacte-media-undo]').hidden = false;
    }
    async function uploadImage(dialog, lab, f) {
        const sid = sourceIdOf(dialog), sel = lab.querySelector('select'), btn = lab.querySelector('[data-sacte-media-upload]');
        const tooBig = A().mediaLimits?.fileError?.(f, 'image');
        if (tooBig) { toast(tooBig, 'error'); return; }
        const fd = new FormData();
        fd.append('source_id', String(sid)); fd.append('title', f.name.replace(/\.[^.]+$/, '')); fd.append('files[]', f, f.name); fd.append('csrf', S().csrf || '');
        btn.disabled = true;
        try {
            const r = await fetch('upload.php', {method: 'POST', body: fd, headers: {'X-CSRF-Token': S().csrf || ''}});
            const j = await r.json().catch(() => ({error: T('Réponse illisible du serveur')}));
            if (!r.ok || j.error) throw new Error(j.error || T('Envoi impossible'));
            const id = Number((j.media || [])[0]) || 0;
            if (!id) throw new Error(T('Envoi impossible'));
            const was = lab._sacte?.created || 0;
            remember(lab);
            lab._sacte.created = id;
            if (was && was !== id) post({op: 'media_drop', media_id: was, source_id: sid}).catch(() => {});
            let it = null; try { it = ((await get({op: 'media', source_id: sid})).items || []).find(x => Number(x.id) === id); } catch (_) {}
            addOption(sel, it || {id, title: f.name, thumb: ''});
            sel.value = String(id); sel.dataset.sacteNow = sel.value; thumbOf(lab);
            toast(T('Image envoyée et reliée à la source.'));
        } catch (e) { toast(e.message, 'error'); }
        finally { btn.disabled = false; }
    }
    async function undoMedia(dialog, lab) {
        const st = lab._sacte, sel = lab.querySelector('select');
        lab._sacte = null; lab.querySelector('[data-sacte-media-undo]').hidden = true;
        if (!st) return;
        sel.value = st.prev || ''; if (sel.value !== (st.prev || '')) sel.value = '';
        sel.dataset.sacteNow = sel.value; thumbOf(lab);
        if (!st.created) return;
        sel.querySelector(`option[value="${st.created}"]`)?.remove();
        try { await post({op: 'media_drop', media_id: st.created, source_id: sourceIdOf(dialog)}); ext.mediaChanged?.({action: 'delete', ids: [st.created]}); }
        catch (e) { toast(e.message, 'error'); }
    }
    const WHY = {source: 'déjà reliée à la source', citation: 'image d’une autre citation', event: 'image de l’événement', census: 'image du recensement', current: 'image de cette citation'};
    function addOption(sel, it) {
        if (sel.querySelector(`option[value="${Number(it.id)}"]`)) return;
        const o = document.createElement('option'); o.value = String(it.id); o.dataset.thumb = it.thumb || '';
        o.textContent = `🖼 ${it.title || T('Image sans titre')}${it.why && WHY[it.why] ? ' — ' + T(WHY[it.why]) : ''}`;
        sel.appendChild(o);
    }
    function thumbOf(lab) {
        const o = lab.querySelector('select').selectedOptions[0], box = lab.querySelector('.sacte-media-thumb');
        box.innerHTML = o?.dataset.thumb ? `<img src="${esc(o.dataset.thumb)}" alt="" loading="lazy">` : '';
    }
    function watchSourceDialog() {
        const d = document.getElementById('source-dialog');
        if (!d) { setTimeout(watchSourceDialog, 400); return; }
        new MutationObserver(() => { if (d.open) setTimeout(() => mediaField(d), 0); }).observe(d, {attributes: true, attributeFilter: ['open']});
        // « 📎 Réutiliser » : une source choisie apporte ses images
        new MutationObserver(() => { if (d.open && d.querySelector('[data-sp-chosen-id]')?.dataset.sacteSeen !== '1') { const c = d.querySelector('[data-sp-chosen-id]'); if (c) { c.dataset.sacteSeen = '1'; mediaField(d); } } }).observe(d, {childList: true, subtree: true});
    }

    /* ═════════════ la fiche : boutons et vignettes ═════════════ */
    const sourcesByLink = () => { const m = new Map(); (S().currentPerson?.sources || []).forEach(s => { if (s.link_id) m.set(Number(s.link_id), s); }); return m; };
    function decorate(root) {
        const ro = readOnly();
        const byLink = sourcesByLink();
        root.querySelectorAll('.source-item [data-edit-source][data-source-link]:not([data-sacte])').forEach(edit => {
            edit.dataset.sacte = '1';
            const link = Number(edit.dataset.sourceLink) || 0, item = edit.closest('.source-item');
            if (!link || !item) return;
            if (!ro && !item.querySelector('[data-sacte-link]')) edit.insertAdjacentHTML('beforebegin', `<button type="button" class="icon-button small sacte-btn" data-sacte-link="${link}" title="${esc(T('🧾 Saisir depuis l’acte'))}" aria-label="${esc(T('Saisir depuis l’acte'))}">🧾</button>`);
        });
        root.querySelectorAll('.source-item:not([data-sacte-thumb])').forEach(item => {
            item.dataset.sacteThumb = '1';
            const link = Number(item.querySelector('[data-source-link]')?.dataset.sourceLink || item.querySelector('[data-cite-link]')?.dataset.citeLink) || 0;
            const m = byLink.get(link)?.citation_media;
            if (!m || !m.thumb) return;
            const b = document.createElement('button');
            b.type = 'button'; b.className = 'sacte-cite-thumb'; b.title = T('🖼 Image de l’acte : {t}', {t: m.title || ''}); b.setAttribute('aria-label', T('Voir l’image de l’acte'));
            b.innerHTML = `<img src="${esc(m.thumb)}" alt="" loading="lazy">`;
            b.addEventListener('click', ev => { ev.stopPropagation(); if (A().openLightbox && m.filename) A().openLightbox([{id: m.id, filename: m.filename, thumbnail: m.thumbnail, media_type: m.media_type || 'image', title: m.title}], 0); else window.open(m.thumb, '_blank', 'noopener'); });
            (item.querySelector('.src-head h4') || item.firstElementChild)?.insertAdjacentElement('afterend', b);
        });
        if (ro) return;
        const pid = Number(S().currentPerson?.person?.id) || 0;
        const evs = new Map((S().currentPerson?.events || []).map(e => [Number(e.id), e]));
        root.querySelectorAll('.event-row[data-event-id]:not([data-sacte])').forEach(row => {
            const e = evs.get(Number(row.dataset.eventId));
            const actions = row.querySelector('.inline-actions');
            if (!e || !actions || !row.querySelector('[data-edit-event]')) return;
            row.dataset.sacte = '1';
            const tag = String(e.gedcom_tag || '').toUpperCase();
            const btn = (attr, icon, title, label) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'icon-button small sacte-btn'; b.setAttribute(attr, String(e.id)); b.title = title; b.setAttribute('aria-label', label); b.textContent = icon; actions.insertBefore(b, actions.querySelector('[data-edit-event]')); };
            if (ACT_TAGS.has(tag)) btn('data-sacte-event', '🧾', T('🧾 Saisir depuis l’acte'), T('Saisir depuis l’acte'));
            if (tag === 'CENS') btn('data-sacte-census-from', '🏠', T('↪ Transformer en recensement du foyer'), T('Transformer en recensement du foyer'));
            const owner = Number(e.evp_owner_id || e.person_id) || 0;
            if (tag === 'RESI' && e.scope !== 'family' && !Number(e.family_id) && owner === pid) btn('data-sacte-share', '👥＋', T('👥 Partager avec…'), T('Partager avec…'));
        });
        // 📜 l'Atelier de transcription : « 🧾 Saisir depuis l'acte » à l'étape « Ajouter à la généalogie »
        root.querySelectorAll('dialog.h-tx-dlg [data-tx-pane="add"]:not([data-sacte])').forEach(pane => {
            pane.dataset.sacte = '1';
            const b = document.createElement('button'); b.type = 'button'; b.className = 'sacte-tx-btn'; b.dataset.sacteTx = '1';
            b.title = T('Les gens de l’acte et ce qu’on y lit, avec la même source'); b.textContent = '🧾 ' + T('Saisir depuis l’acte');
            const at = pane.querySelector('.h-tx-addbtn');
            if (at) at.insertAdjacentElement('afterend', b); else pane.prepend(b);
        });
        // 🏠 la fenêtre d'un recensement : « 🧾 Saisir depuis l'acte » sous le foyer
        root.querySelectorAll('.rcf-panel[data-census-id]').forEach(panel => {
            const cid = Number(panel.dataset.censusId) || 0;
            if (!cid || panel.querySelector('[data-sacte-census]') || !panel.querySelector('.rcf-table')) return;
            const b = document.createElement('button'); b.type = 'button'; b.className = 'button small secondary sacte-census-btn'; b.dataset.sacteCensus = String(cid);
            b.textContent = '🧾 ' + T('Saisir depuis l’acte');
            (panel.querySelector('[data-rcf-suggest]') || panel.lastElementChild).insertAdjacentElement('beforebegin', b);
        });
    }
    let queued = false;
    new MutationObserver(() => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; decorate(document); }); } }).observe(document.documentElement, {childList: true, subtree: true});
    document.addEventListener('click', async e => {
        const t = e.target.closest?.('[data-sacte-tx],[data-sacte-link],[data-sacte-event],[data-sacte-census],[data-sacte-census-from],[data-sacte-share]');
        if (!t || readOnly()) return;
        e.preventDefault(); e.stopPropagation();
        if (t.dataset.sacteTx) return fromTranscription(t.closest('dialog.h-tx-dlg'));
        if (t.dataset.sacteLink) return openGrid({link_id: Number(t.dataset.sacteLink)});
        if (t.dataset.sacteEvent) return openGrid({event_id: Number(t.dataset.sacteEvent)});
        if (t.dataset.sacteCensus) return openGrid({census_id: Number(t.dataset.sacteCensus)});
        if (t.dataset.sacteCensusFrom) return censusFromEvent(Number(t.dataset.sacteCensusFrom));
        if (t.dataset.sacteShare) return shareDialog(Number(t.dataset.sacteShare));
    }, true);

    /* ═════════════ ↪ Recensement → foyer ; 👥 Partager avec… ═════════════ */
    /** 📜 la transcription ouverte : son image mène à l'acte (citation, événement, recensement) ou à la source ; sinon la source est demandée */
    function fromTranscription(dlg) {
        const tx = dlg?.txApi?.get?.() || {};
        const val = k => dlg?.querySelector(`[data-tx="${k}"]`)?.value ?? tx[k] ?? '';
        return openGrid({tx: 1, transcription_id: Number(tx.id) || 0, media_id: Number(tx.media_id) || 0, date_text: val('date_text'), place: val('place')},
            {text: dlg?.querySelector('[data-tx-body]')?.value ?? tx.body ?? ''});
    }

    async function censusFromEvent(eventId) {
        try {
            const r = await post({op: 'census_from_event', event_id: eventId});
            await reloadPerson();
            undoToast(T('Recensement {y} : transformé en recensement du foyer ({n} personnes)', {y: r.year, n: r.members}), {undo: async () => { const x = await post({op: 'undo_log', undo_id: r.undo_id}); await reloadPerson(); return x; }});
        } catch (er) { toast(er.message, 'error'); }
    }
    async function shareDialog(eventId) {
        let d; try { d = await get({op: 'share', event_id: eventId}); } catch (er) { toast(er.message, 'error'); return; }
        if (d.not_shareable) { toast(T(d.not_shareable), 'error'); return; }
        const roles = d.roles || {};
        const ev = d.event;
        const ageText = a => (a == null ? '' : a < 2 ? T('{n} an', {n: a}) : T('{n} ans', {n: a}));
        const body = `<p class="form-help">${esc([T(ev.type_label || ''), ev.date, ev.place].filter(Boolean).join(' · '))}</p>
            <p class="form-help">${esc(T('Un seul domicile : modifié une fois, il apparaît sur la fiche de chacun, avec ses sources citées une fois. Le même domicile déjà saisi sur la fiche d’un proche y est réuni (ses citations suivent).'))}</p>
            ${d.people.length ? `<div class="sacte-share-list">${d.people.map((p, i) => `<label class="rcf-check"><input type="checkbox" data-i="${i}"${p.checked ? ' checked' : ''}><span><strong>${esc(p.name)}</strong>${p.age != null ? ` <small>${esc(ageText(p.age))}</small>` : ''}${p.same ? ` <em class="sacte-same">${esc(T('même domicile déjà saisi ({d}) : réuni', {d: p.same.date || '?'}))}</em>` : p.hint ? ` <em>${esc(T(p.hint))}</em>` : ''}</span><select data-i-role="${i}" aria-label="${esc(T('Rôle'))}">${Object.entries(roles).map(([k, l]) => `<option value="${esc(k)}"${k === p.role ? ' selected' : ''}>${esc(T(l))}</option>`).join('')}</select></label>`).join('')}</div>`
            : `<p class="muted">${esc(T('Personne d’autre à proposer d’après l’arbre.'))}</p>`}`;
        ext.openDialog?.({eyebrow: T('👥 PARTAGER AVEC…'), title: T('{t} de {name}', {t: T(ev.type_label || ''), name: ev.owner}), body, submitLabel: T('👥 Partager'),
            onOpen: dl => dl.classList.add('sacte-share-dialog'),
            onSubmit: async f => {
                const people = [...f.querySelectorAll('input[type=checkbox][data-i]:checked')].map(c => { const p = d.people[Number(c.dataset.i)]; return {person_id: p.person_id, role: f.querySelector(`[data-i-role="${c.dataset.i}"]`).value, merge_event_id: p.same?.event_id || 0}; });
                if (!people.length) { toast(T('Coche au moins une personne.'), 'error'); return false; }
                const r = await post({op: 'resi_share', event_id: eventId, people});
                await reloadPerson();
                undoToast(T('Domicile partagé avec {n} personnes', {n: r.added}) + (r.merged ? ' · ' + T('{n} doublons réunis', {n: r.merged}) : ''), {undo: async () => { const x = await post({op: 'undo_log', undo_id: r.undo_id}); await reloadPerson(); return x; }});
            }});
    }

    const start = () => { watchSourceDialog(); decorate(document); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
    ext.saisieActe = {openGrid, fromTranscription, censusFromEvent, shareDialog, mediaField, last: null};
})();
