/**
 * 🗺 👤 Relier une parcelle du cadastre à une personne (maquette validée : docs/design/parcelle-sur-la-fiche.html, parties 1 et 2).
 * Serveur : lib/cadastre.php (cadastre_lookup, cadastre_attach, cadastre_detach) ; styles : assets/css/cadastre.css (.cadr-…).
 *  1. Carte : dans la bulle d'une parcelle (trouvée ou de la liste), « 👤 La relier à… » : Sosa 1, les fiches ouvertes récemment, la
 *     recherche ; rôle, depuis, jusqu'à ; « ✓ Relier » (la parcelle est créée si elle manque).
 *  2. Fiche : « ＋ Ajouter un bloc » → « 🗺 Propriétaire de… (cadastre) » (app-fiche-blocs-direct.js), « ＋ Ajouter » du bloc, ou la ligne en
 *     pointillé (option « cadLine » des sections des fiches, app-sections.js) → la fenêtre : commune + numéro → la parcelle s'affiche
 *     toute seule → « ✓ La mettre » ; ou « 🗺 Cliquer sur la carte » (personne déjà choisie), « 🔗 Prendre dans ma liste ».
 *  « ↶ Annuler » défait la liaison, et la parcelle si ce geste l'a créée. Invités, consultation, base en lecture seule : rien de tout cela.
 * API : ext.cadastreRelier = {parseRef, canAdd, addButton, emptyLine, openAdd, bindPop, mapStart}. parseRef sert aussi dans Node (essais).
 */
(() => {
    'use strict';
    /** « AB 185 », « ab185 », « 0A 12 », « section AB n° 185 » → {section, numero} ; « 185 », « 0185 » → section vide ; « 12/45 » (Alsace-Moselle) ; sinon null */
    function parseRef(v) {
        const s = String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/PARCELLE|SECTION|NUMERO|N\s*[°º]/g, ' ').replace(/[^0-9A-Z]+/g, ' ').trim();
        const m = s.match(/^()(\d{1,4})$/) || s.match(/^([A-Z]{1,2}|\d[A-Z]) ?(\d{1,4})$/) || s.match(/^(\d{1,2}) (\d{1,4})$/);
        return m && Number(m[2]) ? {section: m[1], numero: String(Number(m[2]))} : null;
    }
    if (typeof module !== 'undefined' && module.exports) { module.exports = {parseRef}; return; }

    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP;
    const UI = () => window.LCNDA_UI;
    const P = () => window.LCNDA_PICKER || window.LCNDA_APP;
    const C = () => ext.cadastre;
    const S = () => A().state;
    const esc = v => A().escapeHtml(v ?? '');
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m))); // 🌐 app-i18n.js
    const RO = () => C().RO();
    const get = (action, params) => A().api(action, params);
    const post = async (action, body) => { const r = await A().api(action, {}, {method: 'POST', body}); return r.result || r; };
    const toast = (m, k) => A().toast(m, k);
    const OWNER = 'propriétaire';

    /* ═════════ Le geste : relier, « ↶ Annuler », « ↷ Rétablir » ═════════ */
    /** après un changement : la fiche, la liste ou la carte ouverte est redessinée */
    async function refresh(pid, reveal = false) {
        C().changed();
        const st = S();
        if (st.module === 'personnes') {
            if (Number(st.currentPersonId) !== Number(pid)) return;
            await A().selectPerson(pid, false);
            if (reveal) setTimeout(() => window.LCNDA_SECTIONS?.revealBlock?.('parcels'), 60);
        } else if (st.module === 'carte') { await C().reload(); A().drawMap?.(); } else if (st.module === 'listes' && st.listType === 'cadastre') await A().renderList?.();
    }
    /** body : {person_id, parcel_id | parcel, role, from, to} ; hooks : {onLink, onUnlink} (un bloc caché à remettre) */
    async function attach(body, {onLink = null, onUnlink = null, reveal = false} = {}) {
        let r = await post('cadastre_attach', body);
        const names = {p: r.title, n: r.person};
        if (r.already) { toast(T('{p} est déjà reliée à {n}.', names)); return r; }
        onLink?.();
        await refresh(body.person_id, reveal);
        A().undoToast(T('{p} reliée à {n}.', names), {icon: '▦',
            undo: async () => { await post('cadastre_detach', {parcel_id: r.parcel_id, person_id: r.person_id, created: r.created, updated_at: r.updated_at}); onUnlink?.(); await refresh(body.person_id); },
            redo: async () => { r = await post('cadastre_attach', body); onLink?.(); await refresh(body.person_id); }});
        return r;
    }
    const parcelBody = (it, placeId = 0) => ({insee: it.insee, commune_name: it.commune || '', commune_place_id: placeId, prefixe: it.prefixe, section: it.section, numero: it.numero, surface_m2: it.surface_m2, geometry: it.geometry, lat: it.lat, lon: it.lon});
    const detailsHtml = () => `<div class="cadr-f"><label>${esc(T('Rôle'))}<select data-cadr-role>${C().ROLES.map(r => `<option value="${esc(r)}"${r === OWNER ? ' selected' : ''}>${esc(T(r))}</option>`).join('')}</select></label>
        <label>${esc(T('Depuis (facultatif)'))}<input data-cadr-from data-ui-date="nocal" maxlength="60" autocomplete="off" placeholder="1834"></label><label>${esc(T('Jusqu’à (facultatif)'))}<input data-cadr-to data-ui-date="nocal" maxlength="60" autocomplete="off" placeholder="1872"></label></div>`;
    const detailsOf = root => ({role: root.querySelector('[data-cadr-role]').value, from: root.querySelector('[data-cadr-from]').value.trim(), to: root.querySelector('[data-cadr-to]').value.trim()});

    /* ═════════ 1. La Carte : « 👤 La relier à… » ═════════ */
    let mapFor = null; // {person: {id, title}, hooks, at} : la personne choisie sur sa fiche (« 🗺 Cliquer sur la carte »)
    const chosen = () => (mapFor && Date.now() - mapFor.at < 900000 ? mapFor : (mapFor = null));
    function mapStart(stage) {
        stage.querySelector('.cadr-for')?.remove();
        const f = chosen(); if (!f) return false;
        stage.insertAdjacentHTML('beforeend', `<div class="cadr-for" role="status"><span>${esc(T('👆 Clique sur la parcelle de {name}.', {name: f.person.title}))}</span><button type="button" class="icon-button small" data-cadr-forx aria-label="${esc(T('Fermer'))}">×</button></div>`);
        const bar = stage.querySelector('.cadr-for');
        ['pointerdown', 'pointerup', 'click'].forEach(k => bar.addEventListener(k, e => e.stopPropagation()));
        bar.querySelector('[data-cadr-forx]').addEventListener('click', stopFor);
        return true;
    }
    function stopFor() { mapFor = null; document.querySelector('.cadr-for')?.remove(); const b = document.querySelector('[data-cad-pick][aria-pressed="true"]'); b?.click(); }

    /** les personnes proposées : celle de la fiche d'où l'on vient, Sosa 1, puis les fiches ouvertes récemment (relues : ni animal, ni fiche supprimée) */
    async function people() {
        const first = Number(chosen()?.person.id) || 0, sosa = Number(S().bootstrap?.startPersonId) || 0;
        const recent = (A().dashboardRecentPeople?.() || []).map(x => Number(x.id));
        const ids = [...new Set([first, sosa, ...recent].filter(Boolean))].slice(0, 12); if (!ids.length) return [];
        const items = ((await get('picker_search', {kind: 'person', ids: ids.join(',')})).groups || []).flatMap(g => g.items || []);
        const by = new Map(items.filter(x => x.kind !== 'animal').map(x => [Number(x.id), x]));
        return ids.filter(id => by.has(id)).slice(0, 5).map(id => ({id, title: by.get(id).title, icon: id === sosa ? '⭐' : id === first ? '👤' : '🕘',
            sub: [id === first ? T('la fiche d’où tu viens') : '', id === sosa ? T('Sosa 1, ta personne de départ') : id === first ? '' : T('fiche ouverte il y a peu'), by.get(id).short].filter(Boolean).join(' · ')}));
    }
    /** target : {parcelId} (déjà dans la liste) ou {parcel} (lue en ligne) */
    function bindPop(el, target, {close, linked = null}) {
        const act = el.querySelector('.cad-pop-act'); if (!act || RO()) return;
        act.querySelectorAll('.button').forEach(b => b.classList.add('secondary'));
        act.insertAdjacentHTML('afterbegin', `<button type="button" class="button small" data-cadr-who>${esc(T('👤 La relier à…'))}</button>`);
        act.querySelector('[data-cadr-who]').addEventListener('click', () => whoPanel(el, act, target, {close, linked}));
        if (chosen()) whoPanel(el, act, target, {close, linked});
    }
    async function whoPanel(el, act, target, {close, linked}) {
        if (el.querySelector('.cadr-who')) return;
        act.hidden = true; el.classList.add('is-who');
        const box = document.createElement('div'); box.className = 'cadr-who'; act.after(box);
        box.innerHTML = UI().spinner('…');
        const fit = () => { const st = el.offsetParent; if (!st) return; el.style.left = `${Math.max(8, Math.min(el.offsetLeft, st.clientWidth - el.offsetWidth - 8))}px`; el.style.top = `${Math.max(8, Math.min(el.offsetTop, st.clientHeight - el.offsetHeight - 8))}px`; };
        let list = []; try { list = await people(); } catch (_) { /* la recherche reste là */ }
        if (!box.isConnected) return;
        let who = list[0]?.id || 0;
        box.innerHTML = `<b>${esc(T('👤 À qui ?'))}</b><div class="cadr-people">${list.map(x => `<button type="button" data-cadr-p="${x.id}" aria-pressed="${x.id === who}"><span aria-hidden="true">${x.icon}</span><b>${esc(x.title)}</b><small>${esc(x.sub)}</small></button>`).join('')}</div>
            <div class="cadr-other"><span class="pk-lab">${esc(list.length ? T('Une autre personne') : T('Chercher une personne'))}</span>${P().pickerField({name: 'cadr_person', hiddenName: false, kind: 'person', animals: false, inline: true})}</div>
            ${detailsHtml()}<div class="cad-pop-act"><button type="button" class="button small" data-cadr-link>${esc(T('✓ Relier'))}</button><button type="button" class="button small secondary" data-cadr-back>${esc(T('← Retour'))}</button></div>`;
        const mark = () => box.querySelectorAll('[data-cadr-p]').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.cadrP) === who)));
        fit();
        box.addEventListener('picker-change', e => { if (e.detail.name !== 'cadr_person') return; who = Number(e.detail.item?.id) || list[0]?.id || 0; mark(); fit(); });
        box.addEventListener('click', async e => {
            const b = e.target.closest('button'); if (!b) return;
            if (b.dataset.cadrP) {
                who = Number(b.dataset.cadrP); mark();
                box.querySelector('.cadr-other').lastElementChild.outerHTML = P().pickerField({name: 'cadr_person', hiddenName: false, kind: 'person', animals: false, inline: true});
            } else if (b.matches('[data-cadr-back]')) { box.remove(); act.hidden = false; el.classList.remove('is-who'); }
            else if (b.matches('[data-cadr-link]')) {
                if (!who) return toast(T('Choisis d’abord une personne.'), 'error');
                b.disabled = true;
                try {
                    const f = chosen(), mine = f && Number(f.person.id) === who;
                    const r = await attach({person_id: who, ...(target.parcelId ? {parcel_id: target.parcelId} : {parcel: parcelBody(target.parcel)}), ...detailsOf(box)}, mine ? f.hooks : {});
                    linked?.(); A().drawMap?.();
                    if (f) stopFor();
                    if (!el.isConnected) return;
                    target = {parcelId: r.parcel_id};
                    box.innerHTML = `<p class="cadr-ok">${esc(r.already ? T('{p} est déjà reliée à {n}.', {p: r.title, n: r.person}) : T('✓ Reliée à {n}.', {n: r.person}))}</p><div class="cad-pop-act"><button type="button" class="button small" data-cadr-sheet="${who}">${esc(T('↗ Ouvrir sa fiche'))}</button><button type="button" class="button small secondary" data-cadr-parcel="${r.parcel_id}">${esc(T('▦ Ouvrir la parcelle'))}</button></div>`;
                } catch (err) { b.disabled = false; toast(err.message, 'error'); }
            } else if (b.dataset.cadrSheet) { close(); A().openPersonById(Number(b.dataset.cadrSheet)); }
            else if (b.dataset.cadrParcel) { close(); C().open(Number(b.dataset.cadrParcel), {dialog: true}); }
        });
    }

    /* ═════════ 2. La fiche ═════════ */
    const usable = d => !!d?.person?.id && d.person.kind !== 'animal' && !Number(d.person.is_locked) && !RO();
    const canAdd = d => usable(d) && !(d.heritage?.parcels || []).length;
    const addButton = d => (usable(d) ? `<button type="button" class="button small secondary" data-cadr-add>＋ ${esc(T('Ajouter'))}</button>` : '');
    const emptyLine = d => (canAdd(d) && window.LCNDA_SECTIONS?.opts?.().cadLine ? `<section class="card cadr-line span-12"><div class="cadr-line-in"><span>🗺 ${esc(T('Aucune parcelle'))}</span><button type="button" class="button small secondary" data-cadr-add>＋ ${esc(T('Ajouter une parcelle'))}</button></div></section>` : '');
    document.addEventListener('click', e => {
        if (!e.target.closest?.('[data-cadr-add]')) return;
        const p = S()?.currentPerson?.person; if (!p || RO()) return;
        e.preventDefault(); openAdd({person: {id: Number(p.id), title: A().personName(p)}});
    });

    /** les communes proposées d'avance : où la personne a habité (la dernière d'abord), puis où elle est née */
    function placesOf(pid) {
        const d = S().currentPerson; if (Number(d?.person?.id) !== Number(pid)) return [];
        const ev = tags => (d.events || []).filter(e => tags.includes(e.gedcom_tag) && Number(e.place_id)).sort((a, b) => (Number(b.year) || 0) - (Number(a.year) || 0));
        const out = new Map();
        [...ev(['RESI', 'CENS']), ...ev(['BIRT']), ...ev(['BAPM', 'CHR'])].forEach(e => { if (!out.has(Number(e.place_id))) out.set(Number(e.place_id), {id: Number(e.place_id), title: e.place_name || ''}); });
        return [...out.values()].slice(0, 4);
    }
    /** la fenêtre « Ajouter une parcelle » ; onLink / onUnlink : ce qui suit la liaison (un bloc caché remis) */
    function openAdd({person, onLink = null, onUnlink = null}) {
        if (RO() || !ext.openDialog) return null;
        const hooks = {onLink, onUnlink, reveal: true}, places = placesOf(person.id), mine = new Set((Number(S().currentPerson?.person?.id) === Number(person.id) ? S().currentPerson.heritage?.parcels || [] : []).map(x => Number(x.id)));
        let commune = null, seq = 0, timer = 0, hits = [];
        const field = v => P().pickerField({name: 'cadr_commune', hiddenName: false, kind: 'place', value: v});
        const info = async pl => { const pi = await get('cadastre_place', {id: pl.id}); return {id: pl.id, title: pl.title || pi.name, insee: pi.insee || '', lat: pi.lat, lon: pi.lon}; };
        return ext.openDialog({eyebrow: T('CADASTRE'), title: T('🗺 Ajouter une parcelle à {name}', {name: person.title}), submitLabel: 'Fermer', onSubmit: () => true,
            body: `<div class="cadr"><div class="cadr-quick"><div class="cadr-f is-ref"><div><span class="pk-lab">${esc(T('Commune'))}</span><div data-cadr-com>${field(places[0] || null)}</div></div>
                    <label>${esc(T('Numéro'))}<input data-cadr-ref maxlength="40" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="${esc(T('AB 185 ou 185'))}"></label></div>
                ${places.length > 1 ? `<div class="cadr-chips">${places.map(p => `<button type="button" class="cad-secbtn" data-cadr-place="${p.id}">${esc(p.title)}</button>`).join('')}</div>` : ''}
                <div data-cadr-hits aria-live="polite"></div>
                <details class="cadr-more"><summary>${esc(T('Rôle et dates (facultatif)'))}</summary>${detailsHtml()}</details></div>
                <b>${esc(T('Ou bien'))}</b>
                <button type="button" class="cadr-way" data-cadr-map><b>${esc(T('🗺 Cliquer sur la carte'))}</b><small>${esc(T('la carte s’ouvre, sa fiche est déjà choisie'))}</small></button>
                <button type="button" class="cadr-way" data-cadr-list aria-expanded="false"><b>${esc(T('🔗 Prendre dans ma liste'))}</b><small>${esc(T('une parcelle que tu as déjà notée'))}</small></button>
                <div data-cadr-listbox hidden></div></div>`,
            onOpen: d => {
                d.classList.add('cadr-dlg');
                const box = d.querySelector('[data-cadr-hits]'), ref = d.querySelector('[data-cadr-ref]');
                const hint = t => { box.innerHTML = `<small class="muted">${esc(t)}</small>`; };
                const lineHtml = (it, i) => `<div class="cadr-hit">${C().shapeSvg(it.geometry, 46)}<div><b>${esc(it.title)}</b><small class="muted">${esc([it.prefixe && it.prefixe !== '000' ? T('préfixe {p}', {p: it.prefixe}) : '', it.commune, C().surfaceText(it.surface_m2), it.existing_id ? T('déjà dans ta liste') : ''].filter(Boolean).join(' · '))}</small></div>
                    ${mine.has(Number(it.existing_id)) ? `<span class="muted">${esc(T('✓ Déjà sur sa fiche'))}</span>` : `<button type="button" class="button small${hits.length > 1 ? ' secondary' : ''}" data-cadr-put="${i}">${esc(T('✓ La mettre'))}</button>`}</div>`;
                async function find() {
                    clearTimeout(timer); const n = ++seq, r = parseRef(ref.value); hits = [];
                    if (!ref.value.trim()) return hint(T('Écris le numéro : la parcelle s’affiche toute seule.'));
                    if (!r) return hint(T('Écris la section et le numéro (« AB 185 »), ou le numéro seul (« 185 »).'));
                    if (!commune) return hint(T('Choisis d’abord la commune.'));
                    if (!commune.insee) return; // le message est déjà là
                    box.innerHTML = UI().spinner(T('Je cherche dans le cadastre…'));
                    try {
                        const res = await get('cadastre_lookup', {mode: 'ref', insee: commune.insee, section: r.section, numero: r.numero});
                        if (n !== seq || !box.isConnected) return;
                        hits = res.parcels || [];
                        box.innerHTML = hits.length ? `${hits.length > 1 ? `<p><b>${esc(T('{n} parcelles portent ce numéro : laquelle ?', {n: hits.length}))}</b></p>` : ''}<div class="cadr-hits">${hits.map(lineHtml).join('')}</div>${res.more ? `<small class="muted">${esc(T('Il y en a peut-être d’autres : écris aussi la section.'))}</small>` : ''}`
                            : UI().notice('warn', T('Aucune parcelle avec ce numéro dans le cadastre d’aujourd’hui. Elle a pu être divisée ou renumérotée : cherche-la sur la carte.'));
                    } catch (e) { if (n === seq) box.innerHTML = UI().notice('error', e.message); }
                }
                async function setCommune(pl, all = [pl]) {
                    const n = ++seq; commune = null; if (!pl) return find();
                    for (const x of all) { let i; try { i = await info(x); } catch (_) { continue; } if (n !== seq) return; if (!commune || i.insee) commune = i; if (i.insee) break; }
                    if (all.length > 1 && commune && commune.id !== pl.id) d.querySelector('[data-cadr-com]').innerHTML = field({id: commune.id, title: commune.title}); // le premier lieu n'est pas une commune de France : le suivant
                    d.querySelectorAll('[data-cadr-place]').forEach(b => b.classList.toggle('is-on', Number(b.dataset.cadrPlace) === commune?.id));
                    if (commune && !commune.insee) { box.innerHTML = UI().notice('info', T('Ce lieu n’a pas de code de commune française (INSEE) : la recherche en ligne ne marche que pour les communes de France.')); return; }
                    find();
                }
                const put = async (b, body) => { if (b) b.disabled = true; try { await attach({person_id: person.id, ...body, ...detailsOf(d)}, hooks); d.close(); } catch (e) { if (b) b.disabled = false; toast(e.message, 'error'); } };
                ref.addEventListener('input', () => { seq++; clearTimeout(timer); timer = setTimeout(find, 550); });
                d.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input') && !e.target.closest('.pk')) { e.preventDefault(); if (e.target === ref) find(); } }); // Entrée ne ferme pas la fenêtre
                d.addEventListener('picker-change', e => {
                    const it = e.detail.item;
                    if (e.detail.name === 'cadr_commune') setCommune(it ? {id: Number(it.id), title: it.title} : null);
                    if (e.detail.name === 'cadr_parcel' && it) put(null, {parcel_id: Number(it.id)});
                });
                d.addEventListener('click', e => {
                    const b = e.target.closest('button'); if (!b) return;
                    if (b.dataset.cadrPut !== undefined) { const it = hits[Number(b.dataset.cadrPut)]; if (it) put(b, it.existing_id ? {parcel_id: it.existing_id} : {parcel: parcelBody(it, commune?.id)}); }
                    else if (b.dataset.cadrPlace) { const pl = places.find(x => x.id === Number(b.dataset.cadrPlace)); d.querySelector('[data-cadr-com]').innerHTML = field(pl); setCommune(pl); }
                    else if (b.matches('[data-cadr-map]')) {
                        mapFor = {person, hooks: {onLink, onUnlink}, at: Date.now()};
                        if (commune?.lat) { S().mapCenter = {lat: Number(commune.lat), lon: Number(commune.lon)}; S().mapZoom = 16; S().mapKeepCenter = true; }
                        S().cadLayer = true; d.close(); A().setModule('carte');
                    } else if (b.matches('[data-cadr-list]')) {
                        const l = d.querySelector('[data-cadr-listbox]'); l.hidden = !l.hidden; b.setAttribute('aria-expanded', String(!l.hidden));
                        if (!l.hidden) { l.innerHTML = P().pickerField({name: 'cadr_parcel', hiddenName: false, kind: 'parcel', allowCreate: false, inline: true, placeholder: T('Commune, section, numéro, lieu-dit…')}); setTimeout(() => l.querySelector('.pk-input')?.focus(), 30); }
                    }
                });
                if (places.length) setCommune(places[0], places); else find();
                setTimeout(() => (places.length ? ref : d.querySelector('[data-cadr-com] .pk-input'))?.focus(), 40);
            }});
    }

    ext.cadastreRelier = {parseRef, canAdd, addButton, emptyLine, openAdd, bindPop, mapStart};
})();
