/* LCNDA — 🧩 Sortes de champs « 👤 Personnes et liens » (17 à 22) pour les blocs faits soi-même, déclarées dans le registre window.LCNDA_FIELDS
 * (heritage-champs-registre.js ; serveur : lib/champs_plus_liens.php). Tout se choisit avec le menu de choix commun (window.LCNDA_PICKER).
 *   17 👥 Plusieurs personnes, chacune avec son rôle (★ principales, ☆ autres ; un nom sans fiche est permis)
 *   18 🔗 Relation entre deux personnes (« Pierre MAZAUD — parrain ou marraine de — Jeanne LACOMBE »)
 *   19 📅 Un événement de la fiche (ses événements et ceux de ses couples)
 *   20 📚 Une source de la base, avec la page ou la cote
 *   21 🏛 Une cote d'archives : service (menu commun des services d'archives, ou écrit à la main), série, numéro, lien vers l'image ↗
 *   22 🧭 Un lien vers un autre élément de l'app : enquête, fiche, trésor, panier, carte (Mes cartes, cartes anciennes, cartes de photos)
 * Rien que des numéros sont gardés : les noms et les titres sont relus par le serveur à l'affichage (jamais « #12 »). 🔒 En consultation
 * (kiosque, invité du réseau, site familial) le serveur remplace une personne vivante ou une fiche confidentielle par « Personne vivante »
 * / « Fiche confidentielle » (id 0) : ni l'affichage ni le texte simple ne la nomment. Essais : tests/test-champs-plus-2.js */
(() => {
    'use strict';
    const F = window.LCNDA_FIELDS; if (!F) return;
    const {esc, T, obj, arr} = F;
    const A = () => window.LCNDA_APP || {};
    const ext = () => window.LCNDA_EXT || {};
    const P = () => window.LCNDA_PICKER || null;
    const val = (box, name) => box.querySelector(`[name="${name}"]`);
    const num = v => Number(v) || 0;
    const json = s => { try { return JSON.parse(s || 'null'); } catch (_) { return null; } };
    const pickHtml = o => (P()?.pickerField ? P().pickerField(o) : `<input type="hidden" name="${esc(o.name)}" value=""><small class="muted">${esc(T('Le menu de choix n’est pas chargé.'))}</small>`);
    const sub = t => `<span class="pk-lab h-fx-sublab">${esc(T(t))}</span>`;

    /* ═════════ une personne (relue par le serveur : {id, n, y} · {txt} · {id: 0, n, hid | gone}) ═════════ */
    const refPick = r => { const o = obj(r); if (num(o.id) > 0) return o.n ? {id: num(o.id), title: o.n, kind: 'person', short: o.y || ''} : num(o.id); if (o.txt) return `txt:${o.txt}`; return null; };
    const refRead = s => { const v = String(s ?? '').trim(); if (/^\d+$/.test(v) && num(v) > 0) return {id: num(v)}; if (v.startsWith('txt:') && v.slice(4).trim()) return {txt: v.slice(4).trim().slice(0, 80)}; return null; };
    const refEmpty = r => { const o = obj(r); return !(num(o.id) > 0 || o.txt || o.n); };
    function refHtml(r) {
        const o = obj(r);
        if (o.hid || o.gone) return `<span class="h-fx-hid">${o.hid ? '🔒' : '⚠'} ${esc(T(o.n || 'Personne vivante'))}</span>`;
        if (num(o.id) > 0) return `<button type="button" class="table-link" data-h-person="${num(o.id)}">${esc(o.n || T('une fiche de la base'))}</button>${o.y ? ` <small class="muted">(${esc(o.y)})</small>` : ''}`;
        if (o.txt) return `${esc(o.txt)} <small class="muted">(${esc(T('sans fiche'))})</small>`;
        return '';
    }
    function refText(r) {
        const o = obj(r);
        if (o.hid || o.gone) return T(o.n || 'Personne vivante');
        if (num(o.id) > 0) return `${o.n || T('une fiche de la base')}${o.y ? ` (${o.y})` : ''}`;
        return o.txt || '';
    }
    const hidHtml = o => `<span class="h-fx-hid">${o.hid ? '🔒' : '⚠'} ${esc(T(o.n))}</span>`;

    /* ═════════ 17 👥 Plusieurs personnes avec un rôle ═════════ */
    const ROLES = ['témoin', 'parrain', 'marraine', 'déclarant', 'officier', 'voisin', 'employeur', 'autre'];
    const peopleOf = v => arr(Array.isArray(v) ? v : obj(v).people).filter(x => x && typeof x === 'object');
    F.register({type: 'people', icon: '👥', label: 'Plusieurs personnes avec un rôle', help: 'Témoins, parrains, voisins d’un acte : chacun avec son rôle', cat: 'people', full: true,
        defaults: () => ({options: ROLES.slice()}),
        editorHtml: f => `<label class="span-2">${esc(T('Rôles proposés'))} <small>(${esc(T('un par ligne ; un autre mot reste possible'))})</small><textarea rows="3" data-be="options">${esc(arr(f.options).join('\n'))}</textarea></label>`,
        valueEditorHtml: (f, v, c) => {
            const people = peopleOf(v).filter(x => !x.hid && !x.gone).map(x => { const it = refPick(x); if (!it) return null; const base = typeof it === 'object' ? it : num(it) ? {id: num(it), kind: 'person'} : {txt: String(it).slice(4)}; return {...base, role: x.role || '', primary: !!x.p}; }).filter(Boolean);
            return `<div class="h-fx-people-in">${pickHtml({name: c.name, kind: 'person', allowFree: true, roles: {main: false, roleList: arr(f.options).length ? arr(f.options) : ROLES, zones: {primary: [T('Personnes principales'), T('au cœur de l’acte')], secondary: [T('Autres personnes'), T('témoins, voisins, parrains…')]}}, value: {people}})}</div>`;
        },
        readValue: (box, f, c) => {
            const el = val(box, c.name); if (!el) return undefined;
            const o = json(el.value) || {}, list = [...(o.main ? [{...(typeof o.main === 'object' ? o.main : {id: o.main}), primary: true}] : []), ...arr(o.people)];
            return list.map(p => { const r = num(p.id) > 0 ? {id: num(p.id)} : (p.txt || p.title) ? {txt: String(p.txt || p.title).slice(0, 80)} : null; return r && {...r, role: String(p.role || '').slice(0, 40), p: !!(p.primary || p.p)}; }).filter(Boolean);
        },
        isEmpty: (f, v) => !peopleOf(v).length,
        renderHtml: (f, v) => {
            const list = peopleOf(v).slice().sort((a, b) => Number(!!b.p) - Number(!!a.p)); if (!list.length) return '';
            return `<ul class="h-fx-people">${list.map(x => `<li>${x.p ? '<span class="h-fx-star1" aria-hidden="true">★</span> ' : ''}${refHtml(x)}${x.role ? ` <span class="h-fx-role">${esc(x.role)}</span>` : ''}</li>`).join('')}</ul>`;
        },
        toText: (f, v) => peopleOf(v).slice().sort((a, b) => Number(!!b.p) - Number(!!a.p)).map(x => `${refText(x)}${x.role ? `, ${x.role}` : ''}`).filter(Boolean).join(' ; ')});

    /* ═════════ 18 🔗 Relation entre deux personnes ═════════ */
    const RELS = ['parrain ou marraine de', 'filleul ou filleule de', 'témoin de', 'tuteur de', 'conjoint de', 'parent de', 'enfant de', 'frère ou sœur de', 'cousin ou cousine de',
        'oncle ou tante de', 'neveu ou nièce de', 'employeur de', 'employé de', 'voisin de', 'associé de', 'ami de', 'créancier de', 'débiteur de'];
    const relWord = s => { const x = String(s || ''); const k = RELS.find(r => r === x); return k ? T(k) : x; };
    F.register({type: 'relation', icon: '🔗', label: 'Relation entre deux personnes', help: 'Parrain de, témoin de, associé de… entre deux personnes de la base (ou sans fiche)', cat: 'people', full: true,
        valueEditorHtml: (f, v, c) => {
            const o = obj(v), rel = String(o.rel || ''), known = !rel || RELS.includes(rel);
            return `<div class="h-fx-rel">${sub('Première personne')}${pickHtml({name: `${c.name}_a`, kind: 'person', allowFree: true, value: refPick(o.a)})}
                <span class="h-fx-pair"><select name="${c.name}_rel" aria-label="${esc(T('La relation'))}"><option value="">${esc(T('— la relation —'))}</option>${RELS.map(r => `<option value="${esc(r)}" ${rel === r ? 'selected' : ''}>${esc(T(r))}</option>`).join('')}<option value="_" ${known ? '' : 'selected'}>${esc(T('Autre…'))}</option></select>
                <input name="${c.name}_relx" value="${esc(known ? '' : rel)}" placeholder="${esc(T('associé en affaires de'))}" aria-label="${esc(T('Autre relation'))}" ${known ? 'hidden' : ''}></span>
                ${sub('Deuxième personne')}${pickHtml({name: `${c.name}_b`, kind: 'person', allowFree: true, value: refPick(o.b)})}</div>`;
        },
        bind: (box, f, c) => { const s = val(box, `${c.name}_rel`), x = val(box, `${c.name}_relx`); s?.addEventListener('change', () => { if (x) { x.hidden = s.value !== '_'; if (!x.hidden) x.focus(); } }); },
        readValue: (box, f, c) => {
            const a = val(box, `${c.name}_a`); if (!a) return undefined;
            const s = val(box, `${c.name}_rel`)?.value || '', rel = s === '_' ? (val(box, `${c.name}_relx`)?.value || '').trim().slice(0, 60) : s;
            return {a: refRead(a.value), b: refRead(val(box, `${c.name}_b`)?.value), rel};
        },
        isEmpty: (f, v) => refEmpty(obj(v).a) && refEmpty(obj(v).b),
        renderHtml: (f, v) => { const o = obj(v); if (refEmpty(o.a) && refEmpty(o.b)) return ''; return `<span class="h-fx-relv">${refHtml(o.a) || '<span class="muted">?</span>'} <span class="h-fx-relw">→ ${esc(relWord(o.rel) || T('lié à'))} →</span> ${refHtml(o.b) || '<span class="muted">?</span>'}</span>`; },
        toText: (f, v) => { const o = obj(v); if (refEmpty(o.a) && refEmpty(o.b)) return ''; return [refText(o.a) || '?', relWord(o.rel) || T('lié à'), refText(o.b) || '?'].join(' — '); }});

    /* ═════════ 19 📅 Un événement de la fiche ═════════ */
    const pidOf = c => num(c?.entry?.person_id) || num(A().state?.currentPersonId) || 0;
    const eventLine = o => [o.d, o.pl].filter(Boolean).join(' · ');
    F.register({type: 'event', icon: '📅', label: 'Un événement de la fiche', help: 'Choisir sa naissance, son mariage, un recensement… parmi les événements de la fiche', cat: 'people',
        valueEditorHtml: (f, v, c) => {
            const o = obj(v), pid = pidOf(c), cur = num(o.id) > 0 ? (o.t ? {id: num(o.id), title: o.t, kind: 'event', meta: eventLine(o)} : num(o.id)) : null;
            return pickHtml({name: c.name, kind: 'event', value: cur, placeholder: T('Naissance, mariage, année…'), ...(pid ? {filter: {person_id: pid}} : {})});
        },
        readValue: (box, f, c) => { const el = val(box, c.name); if (!el) return undefined; return {id: num(el.value) || ''}; },
        isEmpty: (f, v) => !(num(obj(v).id) > 0 || obj(v).n),
        renderHtml: (f, v) => { const o = obj(v); if (o.hid || o.gone) return hidHtml(o); if (!(num(o.id) > 0)) return ''; const l = eventLine(o); return `<span class="h-fx-ev">📅 <strong>${esc(o.t || T('Événement'))}</strong>${l ? ` <span class="muted">— ${esc(l)}</span>` : ''}</span>`; },
        toText: (f, v) => { const o = obj(v); if (o.hid || o.gone) return T(o.n); if (!(num(o.id) > 0)) return ''; return [o.t || T('Événement'), o.d, o.pl].filter(Boolean).join(', '); }});

    /* ═════════ 20 📚 Une source de la base + page ou cote ═════════ */
    F.register({type: 'sourceref', icon: '📚', label: 'Une source de la base', help: 'Une source déjà rangée dans la base, avec la page, le folio ou la cote', cat: 'people', full: true,
        valueEditorHtml: (f, v, c) => {
            const o = obj(v), cur = num(o.id) > 0 ? (o.t ? {id: num(o.id), title: o.t, kind: 'source'} : num(o.id)) : null;
            return `<div class="h-fx-src">${pickHtml({name: c.name, kind: 'source', value: cur})}<label class="h-fx-sub">${esc(T('Page, folio ou cote'))}<input name="${c.name}_page" value="${esc(o.page || '')}" placeholder="${esc(T('p. 12, f° 3 v°, acte n° 45'))}"></label></div>`;
        },
        readValue: (box, f, c) => { const el = val(box, c.name); if (!el) return undefined; return {id: num(el.value) || '', page: (val(box, `${c.name}_page`)?.value || '').trim().slice(0, 120)}; },
        isEmpty: (f, v) => !(num(obj(v).id) > 0 || obj(v).page || obj(v).n),
        renderHtml: (f, v) => { const o = obj(v); const head = o.gone ? hidHtml(o) : num(o.id) > 0 ? `📚 <strong>${esc(o.t || T('Source sans titre'))}</strong>${o.au ? ` <span class="muted">— ${esc(o.au)}</span>` : ''}` : ''; if (!head && !o.page) return ''; return `<span class="h-fx-srcv">${head}${o.page ? `${head ? ', ' : ''}<span class="h-fx-page">${esc(o.page)}</span>` : ''}</span>`; },
        toText: (f, v) => { const o = obj(v); return [o.gone ? T(o.n) : num(o.id) > 0 ? (o.t || T('Source sans titre')) : '', o.page].filter(Boolean).join(', '); }});

    /* ═════════ 21 🏛 Cote d'archives (service, série, numéro, lien vers l'image) ═════════ */
    const httpOk = u => /^https?:\/\/[^\s<>"]+$/i.test(String(u || ''));
    const svcPick = r => { const o = obj(r); if (num(o.id) > 0) return o.n ? {id: num(o.id), title: o.n, kind: 'archive_service', short: o.short || ''} : num(o.id); if (o.txt) return `txt:${o.txt}`; return null; };
    const svcText = r => { const o = obj(r); if (o.gone) return T(o.n); return num(o.id) > 0 ? (o.n || '') : (o.txt || ''); };
    F.register({type: 'archref', icon: '🏛', label: 'Cote d’archives', help: 'Le service d’archives, la série, le numéro et le lien vers l’image en ligne', cat: 'people', full: true,
        valueEditorHtml: (f, v, c) => { const o = obj(v); return `<div class="h-fx-arch">${sub('Service d’archives')}${pickHtml({name: `${c.name}_svc`, kind: 'archive_service', allowFree: true, value: svcPick(o.svc)})}
            <span class="h-fx-pair"><label class="h-fx-sub">${esc(T('Série'))}<input name="${c.name}_series" value="${esc(o.series || '')}" placeholder="3 E"></label><label class="h-fx-sub">${esc(T('Numéro, cote'))}<input name="${c.name}_num" value="${esc(o.num || '')}" placeholder="3 E 245"></label></span>
            <label class="h-fx-sub">${esc(T('Lien vers l’image'))} <small>(${esc(T('facultatif'))})</small><input type="url" name="${c.name}_url" value="${esc(o.url || '')}" placeholder="https://"></label></div>`; },
        readValue: (box, f, c) => { const s = val(box, `${c.name}_svc`); if (!s) return undefined; const g = k => (val(box, `${c.name}_${k}`)?.value || '').trim(); return {svc: refRead(s.value), series: g('series').slice(0, 60), num: g('num').slice(0, 80), url: httpOk(g('url')) ? g('url') : ''}; },
        isEmpty: (f, v) => { const o = obj(v); return refEmpty(o.svc) && !o.series && !o.num && !o.url; },
        renderHtml: (f, v) => {
            const o = obj(v), s = svcText(o.svc), parts = [];
            if (s) parts.push(o.svc?.gone ? hidHtml(o.svc) : `🏛 <strong>${esc(s)}</strong>`);
            if (o.series) parts.push(`${esc(T('série'))} ${esc(o.series)}`);
            if (o.num) parts.push(`<span class="h-fx-page">${esc(o.num)}</span>`);
            if (httpOk(o.url)) parts.push(`<a href="${esc(o.url)}" target="_blank" rel="noopener noreferrer">${esc(T('l’image'))} ↗</a>`);
            return parts.join(' · ');
        },
        toText: (f, v) => { const o = obj(v); return [svcText(o.svc), o.series ? `${T('série')} ${o.series}` : '', o.num, httpOk(o.url) ? o.url : ''].filter(Boolean).join(', '); }});

    /* ═════════ 22 🧭 Lien vers un autre élément de l'app ═════════ */
    const KINDS = [['investigation', '🔍', 'Enquête'], ['sheet', '📒', 'Fiche'], ['tresor', '✨', 'Trésor'], ['basket', '🧺', 'Panier'], ['custommap', '🗺', 'Carte (Mes cartes)'], ['oldmap', '🗺️', 'Carte ancienne'], ['photomap', '📸', 'Carte de photos']];
    const kindOf = k => KINDS.find(x => x[0] === k) || null;
    const kindsFor = f => (kindOf(f.kinds) ? [f.kinds] : KINDS.map(x => x[0]));
    function openApp(k, id) {
        const app = A(), s = app.state || {}, go = (mod, set) => { Object.assign(s, set || {}); app.persistUiState?.(); app.setModule?.(mod); };
        document.querySelectorAll('dialog[open]').forEach(d => { if (d.querySelector('[data-fx-app]')) d.close(); });
        if (k === 'investigation') return go('enquetes', {enquetesTab: 'enquetes', currentBattueId: 0, currentInvestigationId: id, investigationFolderId: 0});
        if (k === 'tresor') return ext().tresors?.open?.(document.querySelector(`[data-fx-app="tresor:${id}"]`)?.dataset.fxTk || '');
        if (k === 'basket') { try { localStorage.setItem('genealogie-paniers-ouvert', JSON.stringify({t: 'b', id})); } catch (_) {} return go('paniers'); }
        if (k === 'custommap' && ext().mesCartes?.open) return ext().mesCartes.open(id);
        if (k === 'photomap') { s.mapMode = 'photos'; window.LCNDA_PHOTOMAPS?.setCurrent?.(id); return go('carte'); }
        if (ext().shortcuts?.canOpen?.(k)) return ext().shortcuts.openTarget(`${k}:${id}`, {});
        if (k === 'sheet') return go('fiches', {ficheId: id});
        return app.toast?.(T('Ouvre-le depuis son onglet.'));
    }
    document.addEventListener('click', e => { const b = e.target.closest?.('[data-fx-app]'); if (!b) return; e.preventDefault(); const [k, id] = b.dataset.fxApp.split(':'); if (num(id) > 0) openApp(k, num(id)); });
    F.register({type: 'applink', icon: '🧭', label: 'Lien vers un élément de l’app', help: 'Une enquête, une fiche, un trésor, un panier ou une carte de l’app', cat: 'people',
        defaults: () => ({kinds: 'all'}),
        editorHtml: f => `<label>${esc(T('Sortes proposées'))}<select data-be="kinds"><option value="all">${esc(T('Toutes'))}</option>${KINDS.map(([k, ic, l]) => `<option value="${k}" ${f.kinds === k ? 'selected' : ''}>${ic} ${esc(T(l))}</option>`).join('')}</select></label>`,
        valueEditorHtml: (f, v, c) => {
            const o = obj(v), ks = kindsFor(f), ok = ks.includes(o.k) && num(o.id) > 0, cur = ok ? (o.t ? {id: num(o.id), title: o.t, kind: o.k, tkind: o.tk || ''} : {id: num(o.id), kind: o.k, title: ''}) : null;
            return `<div class="h-fx-app"><input type="hidden" name="${c.name}_k" value="${esc(ok ? o.k : ks.length === 1 ? ks[0] : '')}">${pickHtml({name: c.name, kind: ks.join(','), value: cur, placeholder: T('Chercher une enquête, une fiche, un trésor, un panier, une carte…')})}</div>`;
        },
        bind: (box, f, c) => box.addEventListener('picker-change', e => { const k = val(box, `${c.name}_k`), it = e.detail?.item; if (k) k.value = it?.kind || (kindsFor(f).length === 1 ? kindsFor(f)[0] : ''); }),
        readValue: (box, f, c) => { const el = val(box, c.name); if (!el) return undefined; const id = num(el.value), k = val(box, `${c.name}_k`)?.value || ''; return id > 0 && kindOf(k) ? {k, id} : {k: '', id: ''}; },
        isEmpty: (f, v) => !(num(obj(v).id) > 0 || obj(v).n),
        renderHtml: (f, v) => {
            const o = obj(v), kd = kindOf(o.k); if (o.hid || o.gone) return hidHtml(o); if (!kd || !(num(o.id) > 0)) return '';
            return `<button type="button" class="table-link" data-fx-app="${esc(o.k)}:${num(o.id)}"${o.tk ? ` data-fx-tk="${esc(o.tk)}"` : ''}>${esc(o.ic || kd[1])} ${esc(o.t || T(kd[2]))}</button> <small class="muted">${esc(T(kd[2]))} ↗</small>`;
        },
        toText: (f, v) => { const o = obj(v), kd = kindOf(o.k); if (o.hid || o.gone) return T(o.n); if (!kd || !(num(o.id) > 0)) return ''; return `${o.t || T(kd[2])} (${T(kd[2]).toLowerCase()})`; }});
})();
