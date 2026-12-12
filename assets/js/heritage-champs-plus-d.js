/* LCNDA — 🧩 Sortes de champs communes (lot D) pour les blocs faits soi-même, déclarées dans le registre window.LCNDA_FIELDS
 * (heritage-champs-registre.js ; serveur : lib/champs_plus.php).
 *   36 🔁 Groupe de champs répétable : des lignes (＋ ajouter, 🗑 retirer, ↑ ↓ ranger, ↶ Annuler), chacune avec ses sous-champs de n'importe
 *      quelle sorte à remplir (jamais un groupe dans un groupe, ni une note privée). Chaque sous-champ est dessiné, lu et affiché par sa
 *      propre sorte ; le serveur nettoie chaque valeur, vérifie « obligatoire », le format attendu et l'affichage conditionnel de chaque ligne,
 *      et fait le texte simple (champs_plus_register('group')).
 *   37 🕓 Dates de saisie et de modification : rien à remplir ; l'app les notait déjà pour chaque ligne d'un bloc
 *      (custom_block_entries.created_at / updated_at, existait déjà) : ce champ les montre.
 *   Les réglages communs 38 (🔒 verrouillé une fois validé), 39 (🎨 couleur selon la valeur) et 40 (format attendu) sont dans le registre.
 * Essais : tests/test-champs-plus-d.js */
(() => {
    'use strict';
    const F = window.LCNDA_FIELDS; if (!F) return;
    const {esc, T, arr, obj} = F;
    const A = () => window.LCNDA_APP || {};
    const undo = (msg, back, again) => { if (A().undoToast) A().undoToast(msg, {undo: back, redo: again}); else A().toast?.(msg); };
    const mini = (attrs, txt, title) => `<button type="button" class="icon-button" ${attrs} title="${esc(title)}" aria-label="${esc(title)}">${txt}</button>`;

    /* ═════════ 36 🔁 Groupe de champs répétable ═════════ */
    const NO_SUB = ['group', 'media', 'person_info', 'map', 'journey', 'widget', 'stat', 'auto', 'privnote'];
    const subOk = t => { const d = F.get(t); return !!d && !NO_SUB.includes(t) && d.fillable !== false && !d.noGroup && !d.private; };
    const subsOf = f => { let s = f?.sub; if (typeof s === 'string') { try { s = JSON.parse(s); } catch (_) { s = []; } } return arr(s).filter(x => x && x.key && subOk(x.type)); };
    const rid = () => 'r' + Math.random().toString(36).slice(2, 10).replace(/[^a-z0-9]/g, '0');
    const okId = v => /^[a-z0-9]{3,16}$/.test(String(v || ''));
    /** les sous-champs d'une ligne, avec des clés à elle (les noms et les boutons radio d'une ligne ne touchent jamais une autre) */
    const synth = (f, id, subs) => subs.map(s => ({...s, key: `${f.key}__${id}__${s.key}`, condKey: s.condKey ? `${f.key}__${id}__${s.condKey}` : '', _sk: s.key}));
    const rowName = f => String(f.rowName || '').trim() || T('Ligne');
    function rowHtml(f, subs, row, i, ctx) {
        const id = okId(row?._id) ? row._id : rid(), sf = synth(f, id, subs);
        const data = {}, people = {};
        sf.forEach(x => { if (row && x._sk in row) data[x.key] = row[x._sk]; if (row?._people?.[x._sk]) people[x.key] = row._people[x._sk]; });
        const entry = {id: row ? 1 : 0, data, people, media: [], labels: []};
        const inner = sf.map(x => F.inputHtml(x, row ? row[x._sk] : undefined, {...ctx, entry, fields: sf})).join('');
        return `<li class="h-gp-row" data-gp-row="${esc(id)}" data-fx-scope><div class="h-gp-rowhead"><strong class="h-gp-n">${esc(rowName(f))} <span data-gp-n>${i + 1}</span></strong>
            <span class="h-row-actions">${mini('data-gp-up', '↑', T('Monter'))}${mini('data-gp-down', '↓', T('Descendre'))}${mini('data-gp-del', '🗑', T('Retirer cette ligne'))}</span></div><div class="form-grid">${inner}</div></li>`;
    }
    const renumber = list => { const rows = [...list.children]; rows.forEach((li, i) => { const n = li.querySelector('[data-gp-n]'); if (n) n.textContent = i + 1; const up = li.querySelector('[data-gp-up]'), dn = li.querySelector('[data-gp-down]'); if (up) up.disabled = !i; if (dn) dn.disabled = i === rows.length - 1; }); };
    const fireChange = el => el?.dispatchEvent(new Event('fx-change', {bubbles: true}));
    const rowsOf = v => arr(v).filter(r => r && typeof r === 'object');

    /* l'Éditeur de blocs : les sous-champs (nom, sorte, réglages de la sorte, obligatoire, format, affichage), ↑ ↓ 🗑 ↶ */
    // fusion des doublons : la palette ne montre que la tête d'une famille ; si la tête ne va pas dans un groupe (📎 Médias et fichiers),
    // la première de ses sortes qui y va la remplace, et le réglage de la famille (data-gs-variant) change ensuite la sorte du sous-champ
    const subPick = d => (subOk(d.type) ? d.type : (F.familyOf?.(d.type)?.[2] || []).map(v => v[0]).find(subOk) || '');
    const typeOptions = () => F.arrange().map(c => { const ts = c.types.map(t => [t.def, subPick(t.def)]).filter(x => x[1]); return ts.length ? `<optgroup label="${esc(c.icon)} ${esc(c.name)}">${ts.map(([d, k]) => `<option value="${esc(k)}">${esc(d.icon)} ${esc(T(d.label))}</option>`).join('')}</optgroup>` : ''; }).join('');
    const lockOf = box => { try { return obj(JSON.parse(box?.dataset.gsLock || '{}')); } catch (_) { return {}; } };
    function subRowHtml(s, i, subs, lock = {}) {
        const R = F.def(s.type);
        const variant = F.variantHtml ? F.variantHtml(s, {attr: 'data-gs-variant', locked: lock[s.key] === s.type, ok: subOk}) : '';
        let extra = ''; try { extra = String(R.editorHtml(s, {fields: subs}) || '').replace(/\bdata-be=/g, 'data-gsbe='); } catch (e) { console.warn(e); }
        const others = subs.filter(x => x.key !== s.key);
        const req = R.requirable && R.fillable !== false ? `<label class="checkbox-line"><input type="checkbox" data-gsbe="required" ${s.required ? 'checked' : ''}> ${esc(T('Obligatoire'))}</label>` : '';
        const fmt = F.formatable(s) ? `<label>${esc(T('Format attendu'))}<select data-gsbe="fmt">${F.FMTS.map(([k, l]) => `<option value="${k}" ${(s.fmt || '') === k ? 'selected' : ''}>${esc(T(l))}</option>`).join('')}</select></label>
            <label data-gs-maskwrap ${s.fmt === 'mask' ? '' : 'hidden'}>${esc(T('Mon format'))} <small>(${esc(T('9 = un chiffre, A = une lettre, * = l’un ou l’autre'))})</small><input data-gsbe="mask" value="${esc(s.mask || '')}" maxlength="40" placeholder="AA-999"></label>` : '';
        const cond = others.length ? `<label>${esc(T('Afficher ce champ'))}<select data-gsbe="condKey"><option value="">${esc(T('toujours'))}</option>${others.map(o => `<option value="${esc(o.key)}" ${s.condKey === o.key ? 'selected' : ''}>${esc(T('seulement si « {name} »…', {name: o.label}))}</option>`).join('')}</select></label>
            <label data-gs-condmore ${s.condKey ? '' : 'hidden'}>…<select data-gsbe="condOp">${F.COND_OPS.map(([k, l]) => `<option value="${k}" ${(s.condOp || 'filled') === k ? 'selected' : ''}>${esc(T(l))}</option>`).join('')}</select></label>
            <label data-gs-condmore ${s.condKey ? '' : 'hidden'}>${esc(T('Valeur'))} <small>(${esc(T('pour « vaut »'))})</small><input data-gsbe="condVal" value="${esc(s.condVal || '')}"></label>` : '';
        return `<li class="h-gs-row" data-gs-row data-key="${esc(s.key)}" data-type="${esc(s.type)}"><div class="h-gs-head"><span class="h-gs-ico" aria-hidden="true">${esc(R.icon)}</span><input data-gs-label value="${esc(s.label)}" maxlength="80" aria-label="${esc(T('Nom du sous-champ'))}"><small class="muted">${esc(T(R.label))}</small>
            <span class="h-row-actions">${mini('data-gs-up', '↑', T('Monter'))}${mini('data-gs-down', '↓', T('Descendre'))}${mini('data-gs-del', '🗑', T('Retirer ce sous-champ'))}</span></div><div class="form-grid">${variant}${extra}${req}${fmt}${cond}${F.subSettingsExtra ? F.subSettingsExtra(s, subs) : ''}</div></li>`; // G : 🔗 lié à… (heritage-champs-toutfaits.js)
    }
    const gsRead = box => {
        const prev = Object.fromEntries(subsOf({sub: box.querySelector('[data-be="sub"]')?.value || '[]'}).map(s => [s.key, s]));
        return [...box.querySelectorAll('[data-gs-row]')].map(li => {
            const type = li.dataset.type, s = {...(prev[li.dataset.key] || {}), key: li.dataset.key, type, label: li.querySelector('[data-gs-label]').value.trim() || T(F.def(type).label)};
            li.querySelectorAll('[data-gsbe]').forEach(el => { const k = el.dataset.gsbe; if (k === 'options') s.options = el.value.split('\n').map(x => x.trim()).filter(Boolean); else if (el.type === 'checkbox') s[k] = el.checked; else s[k] = el.value; });
            return s;
        });
    };
    const gsPut = (box, subs) => { const h = box.querySelector('[data-be="sub"]'); if (!h) return; h.value = JSON.stringify(subs); h.dispatchEvent(new Event('input', {bubbles: true})); };
    const gsDraw = (box, subs) => { const lock = lockOf(box); box.querySelector('[data-gs-list]').innerHTML = subs.map((x, i) => subRowHtml(x, i, subs, lock)).join(''); box.querySelector('[data-gs-none]').hidden = !!subs.length; gsPut(box, subs); };
    document.addEventListener('click', e => {
        const box = e.target.closest?.('[data-gs]'); if (!box) return;
        const subs = gsRead(box);
        if (e.target.closest('[data-gs-add]')) {
            const type = box.querySelector('[data-gs-addtype]').value, R = F.get(type); if (!R || !subOk(type)) return;
            subs.push({key: 's' + Math.random().toString(36).slice(2, 8).replace(/[^a-z0-9]/g, '0'), type, label: T(R.label), help: '', options: type === 'select' ? [T('Choix 1'), T('Choix 2')] : [], required: false, ...(R.defaults?.() || {})});
            gsDraw(box, subs); box.querySelector('[data-gs-row]:last-child [data-gs-label]')?.select(); return;
        }
        const li = e.target.closest('[data-gs-row]'); if (!li) return;
        const i = [...li.parentElement.children].indexOf(li);
        if (e.target.closest('[data-gs-del]')) {
            const gone = subs.splice(i, 1)[0]; gsDraw(box, subs);
            undo(T('Sous-champ « {name} » retiré.', {name: gone.label}), () => { const now = gsRead(box); now.splice(i, 0, gone); gsDraw(box, now); }, () => { const now = gsRead(box).filter(x => x.key !== gone.key); gsDraw(box, now); });
        } else if (e.target.closest('[data-gs-up]') && i > 0) { [subs[i - 1], subs[i]] = [subs[i], subs[i - 1]]; gsDraw(box, subs); }
        else if (e.target.closest('[data-gs-down]') && i < subs.length - 1) { [subs[i + 1], subs[i]] = [subs[i], subs[i + 1]]; gsDraw(box, subs); }
    });
    document.addEventListener('input', e => { const box = e.target.closest?.('[data-gs]'); if (box && !e.target.matches('[data-be]') && e.target.closest('[data-gs-row]')) gsPut(box, gsRead(box)); });
    document.addEventListener('change', e => {
        const box = e.target.closest?.('[data-gs]'); if (!box || e.target.matches('[data-be]')) return;
        const li = e.target.closest('[data-gs-row]'); if (!li) return;
        if (e.target.matches('[data-gs-variant]')) { // fusion des doublons : le réglage change la sorte du sous-champ (jamais un sous-champ déjà rempli)
            const subs = gsRead(box), i = [...li.parentElement.children].indexOf(li); if (lockOf(box)[subs[i]?.key] === subs[i]?.type) return;
            if (F.switchType(subs[i], F.variantPick(e.target))) gsDraw(box, subs); return;
        }
        if (e.target.matches('[data-gsbe="condKey"]')) li.querySelectorAll('[data-gs-condmore]').forEach(x => { x.hidden = !e.target.value; });
        if (e.target.matches('[data-gsbe="fmt"]')) { const w = li.querySelector('[data-gs-maskwrap]'); if (w) w.hidden = e.target.value !== 'mask'; }
        if (e.target.matches('[data-gs-label]')) gsDraw(box, gsRead(box)); // les noms dans « seulement si… » des autres sous-champs
        else gsPut(box, gsRead(box));
    });

    F.register({type: 'group', icon: '🔁', label: 'Groupe de champs répétable', help: 'Des lignes à ajouter autant qu’il faut, chacune avec ses champs (enfants, témoins, biens…)', cat: 'text', full: true,
        defaults: () => ({sub: [{key: 's' + Math.random().toString(36).slice(2, 8).replace(/[^a-z0-9]/g, '0'), type: 'text', label: T('Nom'), help: '', options: [], required: false},
            {key: 's' + Math.random().toString(36).slice(2, 8).replace(/[^a-z0-9]/g, '0'), type: 'date', label: T('Date'), help: '', options: [], required: false}], rowName: ''}),
        editorHtml: (f, ctx = {}) => {
            const subs = subsOf(f), sv = ctx.saved?.type === 'group' ? Object.fromEntries(subsOf(ctx.saved).map(x => [x.key, x.type])) : {}; // sous-champs déjà remplis : leur sorte ne change plus
            return `<div class="span-2 h-gs" data-gs data-gs-lock="${esc(JSON.stringify(sv))}"><span class="pk-lab">🔁 ${esc(T('Les champs de chaque ligne'))}</span><input type="hidden" data-be="sub" value="${esc(JSON.stringify(subs))}">
                <p class="muted" data-gs-none ${subs.length ? 'hidden' : ''}>${esc(T('Aucun sous-champ : ajoute-en au moins un.'))}</p><ol class="h-gs-list" data-gs-list>${subs.map((x, i) => subRowHtml(x, i, subs, sv)).join('')}</ol>
                <div class="h-gs-add"><label>${esc(T('Ajouter un sous-champ'))}<select data-gs-addtype>${typeOptions()}</select></label><button type="button" class="button small" data-gs-add>＋ ${esc(T('Ajouter'))}</button></div></div>
                <label>${esc(T('Nom d’une ligne'))} <small>(${esc(T('facultatif'))})</small><input data-be="rowName" value="${esc(f.rowName || '')}" maxlength="40" placeholder="${esc(T('Enfant, témoin, bien…'))}"></label>`;
        },
        valueEditorHtml: (f, v, ctx) => {
            const subs = subsOf(f);
            if (!subs.length) return `<p class="muted">${esc(T('Ajoute des sous-champs dans l’Éditeur de blocs.'))}</p>`;
            return `<div class="h-gp" data-gp><ol class="h-gp-rows" data-gp-rows>${rowsOf(v).map((r, i) => rowHtml(f, subs, r, i, ctx)).join('')}</ol>
                <p class="h-gp-add"><button type="button" class="button small secondary" data-gp-add>＋ ${esc(T('Ajouter : {name}', {name: rowName(f).toLowerCase()}))}</button></p></div>`;
        },
        bind: (box, f, ctx) => {
            const list = box.querySelector('[data-gp-rows]'); if (!list) return;
            const subs = subsOf(f), bindRow = li => F.bindForm(li, synth(f, li.dataset.gpRow, subs), {...ctx, entry: {id: 0, data: {}}});
            [...list.children].forEach(bindRow); renumber(list);
            const changed = () => { renumber(list); fireChange(list); };
            box.querySelector('[data-gp-add]')?.addEventListener('click', () => {
                list.insertAdjacentHTML('beforeend', rowHtml(f, subs, null, list.children.length, ctx)); const li = list.lastElementChild; bindRow(li); changed();
                li.querySelector('input:not([type=hidden]), select, textarea, [contenteditable]')?.focus();
            });
            list.addEventListener('click', e => {
                const li = e.target.closest('[data-gp-row]'); if (!li || li.parentElement !== list) return;
                const rows = [...list.children], i = rows.indexOf(li);
                if (e.target.closest('[data-gp-del]')) {
                    li.remove(); changed();
                    undo(T('Ligne {n} retirée.', {n: i + 1}), () => { list.insertBefore(li, list.children[i] || null); changed(); }, () => { li.remove(); changed(); });
                } else if (e.target.closest('[data-gp-up]') && i > 0) {
                    list.insertBefore(li, rows[i - 1]); changed();
                    undo(T('Ligne {n} montée.', {n: i + 1}), () => { list.insertBefore(li, list.children[i + 1] || null); changed(); }, () => { list.insertBefore(li, list.children[i - 1]); changed(); });
                } else if (e.target.closest('[data-gp-down]') && i < rows.length - 1) {
                    list.insertBefore(rows[i + 1], li); changed();
                    undo(T('Ligne {n} descendue.', {n: i + 1}), () => { list.insertBefore(li, list.children[i]); changed(); }, () => { list.insertBefore(list.children[i + 1], li); changed(); });
                }
            });
        },
        readValue: (box, f, ctx) => {
            const subs = subsOf(f), list = box.querySelector('[data-gp-rows]'); if (!list) return undefined;
            return [...list.children].map(li => {
                const id = li.dataset.gpRow, sf = synth(f, id, subs), r = F.readAll(li, sf, ctx), row = {_id: id};
                sf.forEach(x => { if (x.key in r.data) row[x._sk] = r.data[x.key]; });
                return row;
            }).filter(row => subs.some(s => s.key in row && !F.isEmpty(s, row[s.key])));
        },
        renderHtml: (f, v, ctx) => {
            const subs = subsOf(f), rows = rowsOf(v); if (!rows.length || !subs.length) return '';
            const items = rows.map(r => {
                const entry = {id: ctx.entry?.id, data: r, people: obj(r._people)};
                const cells = subs.filter(s => F.condOk(s, r, subs)).map(s => { const h = F.valueHtml(s, r[s.key], {...ctx, entry, data: r, fields: subs}); return h ? `<div class="h-gp-cell"><dt>${esc(s.label)}</dt><dd>${h}</dd></div>` : ''; }).join('');
                return cells ? `<li><dl class="h-gp-dl">${cells}</dl></li>` : '';
            }).join('');
            return items ? `<ol class="h-gp-view">${items}</ol>` : '';
        },
        toText: (f, v) => {
            const subs = subsOf(f);
            return rowsOf(v).map((r, i) => {
                const entry = {data: r, people: obj(r._people)};
                const parts = subs.filter(s => F.condOk(s, r, subs)).map(s => { const t = F.text(s, r[s.key], {entry, data: r, fields: subs}); return t ? `${s.label} : ${t}` : ''; }).filter(Boolean);
                return parts.length ? `${i + 1}. ${parts.join(', ')}` : '';
            }).filter(Boolean).join(' ; ');
        },
        isEmpty: (f, v) => !rowsOf(v).length,
        noGroup: true,
    });

    /* ═════════ 37 🕓 Dates de saisie et de modification ═════════ */
    function stamps(f, e, withHtml) {
        const c = e?.created_at, u = e?.updated_at, time = f.time !== false, show = f.show || 'both';
        const ct = F.stampText(c, time), ut = F.stampText(u, time);
        const parts = [];
        if (ct && show !== 'updated') parts.push(['✍️', T('Saisie le {date}', {date: ct})]);
        if (ut && show !== 'created' && (show === 'updated' || ut !== ct)) parts.push(['✎', T('Modifiée le {date}', {date: ut})]);
        if (!withHtml) return parts.map(p => p[1]).join(' · ');
        return parts.length ? `<span class="h-fx-stamps">${parts.map(([i, t]) => `<span><span aria-hidden="true">${i}</span> ${esc(t)}</span>`).join('')}</span>` : '';
    }
    F.register({type: 'stamps', icon: '🕓', label: 'Dates de saisie et de modification', help: 'Notées toutes seules : quand la ligne a été remplie, puis changée', cat: 'dates', fillable: false, noHelp: true,
        defaults: () => ({show: 'both', time: true}),
        editorHtml: f => `<p class="muted span-2">🕓 ${esc(T('Rien à remplir : l’app note toute seule quand la ligne a été remplie, puis changée.'))}</p>
            <label>${esc(T('Montrer'))}<select data-be="show">${[['both', 'les deux dates'], ['created', 'la date de saisie'], ['updated', 'la date de modification']].map(([k, l]) => `<option value="${k}" ${(f.show || 'both') === k ? 'selected' : ''}>${esc(T(l))}</option>`).join('')}</select></label>
            <label class="checkbox-line"><input type="checkbox" data-be="time" ${f.time !== false ? 'checked' : ''}> ${esc(T('avec l’heure'))}</label>`,
        valueEditorHtml: (f, v, ctx) => `<p class="muted h-fx-stampsin">🕓 ${Number(ctx.entry?.id) && ctx.entry?.created_at ? esc(stamps(f, ctx.entry, false)) : esc(T('Notées toutes seules à l’enregistrement.'))}</p>`,
        readValue: () => undefined,
        renderHtml: (f, v, ctx) => stamps(f, ctx.entry, true),
        toText: (f, v, ctx) => stamps(f, ctx?.entry, false),
        isEmpty: () => true,
    });
})();
