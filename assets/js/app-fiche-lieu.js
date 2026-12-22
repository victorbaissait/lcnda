/* LCNDA — 📍 Fiche d'un lieu : qui est né, s'est marié, est mort ici, avec la frise.
 *  La page d'un lieu existait déjà : « Monographie de commune » (Graphiques → Lieux, app-graphiques.js), rangée à la carte par
 *  heritage-monographie-plus.js (« ⚙︎ Personnaliser »), avec le choix du lieu par le menu de choix unique (sorte « place »).
 *  Ce qui manquait, ajouté ici sans rien recopier :
 *   - la partie « 👥 Nés, mariés, morts ici » (registre LCNDA_EXT.monographSections, posée juste après « Actes rattachés ») :
 *     toutes les personnes du lieu rangées par sorte d'événement (naissances et baptêmes, mariages, décès et sépultures), et la
 *     frise (une ligne par sorte, un point par personne, de la première à la dernière année) ; un clic ouvre la fiche ;
 *     lib/fiche_lieu.php (flieu_people) : sans limite de 100 actes, jamais un vivant ni une fiche confidentielle en consultation ;
 *   - le nom d'un lieu se clique : dans les événements de la fiche d'une personne (le lieu devient un lien vers sa fiche) ;
 *     LCNDA_EXT.openPlace(id) ouvre la fiche d'un lieu (déjà appelé par d'autres écrans : diagrammes, enquête photo,
 *     traitement de texte, qui n'avaient jusque-là que leur repli).
 *  Textes : assets/i18n/src/notes-relecture-lieu.tsv. Style : assets/css/relecture-lieu.css. Essais : tests/test-fiche-lieu.js. */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const GROUPS = [['births', '👶', 'Naissances et baptêmes', 'Naissances'], ['marriages', '💍', 'Mariages', 'Mariages'], ['deaths', '✝', 'Décès et sépultures', 'Décès']];
    const FIRST = 30, STEP = 100, MAX_DOTS = 2000;

    /* ═════ ouvrir la fiche d'un lieu (la Monographie de commune, tout montré) ═════ */
    async function openPlace(id, name = '') {
        const app = A(), st = app.state; id = Number(id) || 0; if (!st || !id) return false;
        let pl = {id, name: String(name || ''), county: '', state: '', country: ''};
        try { const r = await app.api('flieu_place', {place_id: id}); if (r?.place) pl = r.place; } catch (_) {}
        st.graphMode = 'place_monograph';
        st.graphPlaceMonograph = {...(st.graphPlaceMonograph || {}), id: pl.id, name: pl.name, county: pl.county || '', state: pl.state || '', country: pl.country || '', latitude: null, longitude: null,
            yearFrom: '', yearTo: '', eventTypeId: 0, showEvents: true, showDigests: true, showBattues: true, showCemetery: true};
        app.persistUiState?.();
        await app.setModule?.('graphiques');
        return true;
    }
    if (!ext.openPlace) ext.openPlace = openPlace;

    /* ═════ la partie de la monographie ═════ */
    function who(row) { return row.people.map(p => `<button type="button" class="link-button" data-mp-person="${Number(p.id)}">${esc(p.name)}</button>`).join(` ${esc(T('et'))} `); }
    function listHtml(key, rows, shown) {
        if (!rows.length) return `<p class="fl-none">${esc(T('Personne de ta généalogie.'))}</p>`;
        const li = r => `<li>${who(r)} <small class="muted">${esc(r.date || (r.year ? String(r.year) : T('sans date')))}${r.tag === 'CHR' || r.tag === 'BAPM' ? ' · ' + esc(T('baptême')) : r.tag === 'BURI' || r.tag === 'CREM' ? ' · ' + esc(T('sépulture')) : ''}</small></li>`;
        const more = rows.length - shown;
        return `<ul class="fl-people">${rows.slice(0, shown).map(li).join('')}</ul>${more > 0 ? `<button type="button" class="button small secondary fl-more" data-fl-more="${key}">${esc(T('Voir les {n} suivants ↓', {n: Math.min(STEP, more)}))}</button>` : ''}`;
    }
    function friseHtml(d) {
        if (!d.span) return '';
        let [y0, y1] = d.span; if (y1 - y0 < 10) { y0 -= 5; y1 += 5; }
        const pc = y => ((y - y0) / (y1 - y0) * 100).toFixed(2);
        const span = y1 - y0, step = span > 300 ? 50 : span > 120 ? 25 : span > 40 ? 10 : 5;
        const ticks = []; for (let t = Math.ceil(y0 / step) * step; t <= y1; t += step) ticks.push(t);
        let dots = 0;
        const lanes = GROUPS.map(([k, icon, , short]) => {
            const seen = {};
            const pts = (d.groups[k] || []).filter(r => r.year).map(r => {
                if (dots++ > MAX_DOTS) return '';
                const n = seen[r.year] = (seen[r.year] || 0) + 1, dy = ((n - 1) % 5 - 2) * 4;
                const tip = `${r.people.map(p => p.name).join(` ${T('et')} `)} · ${r.date || r.year}`;
                return `<button type="button" class="fl-dot is-${k}" style="left:${pc(r.year)}%;margin-top:${dy}px" data-mp-person="${Number(r.people[0].id)}" title="${esc(tip)}" aria-label="${esc(tip)}"></button>`;
            }).join('');
            return `<div class="fl-lane is-${k}"><span class="fl-lane-t"><span aria-hidden="true">${icon}</span> ${esc(T(short))}</span><span class="fl-track">${pts}</span></div>`;
        }).join('');
        return `<figure class="fl-frise"><figcaption>${esc(T('La frise : un point par personne, de {a} à {b}', {a: String(d.span[0]), b: String(d.span[1])}))}</figcaption>
            <div class="fl-frise-body" role="group" aria-label="${esc(T('Frise des naissances, mariages et décès'))}">${lanes}
                <div class="fl-lane fl-ticks" aria-hidden="true"><span class="fl-lane-t"></span><span class="fl-track">${ticks.map(t => `<span class="fl-tick" style="left:${pc(t)}%">${t}</span>`).join('')}</span></div></div></figure>`;
    }
    function draw(host, d, shown) {
        const total = GROUPS.reduce((a, [k]) => a + (d.groups[k] || []).length, 0);
        host.innerHTML = `<p>${esc(T('{a} naissances ou baptêmes, {b} mariages, {c} décès ou sépultures ici.', {a: d.counts.births || 0, b: d.counts.marriages || 0, c: d.counts.deaths || 0}))}${d.more ? ' ' + esc(T('(les 5 000 premiers)')) : ''}
            ${ext.mapPlanche && d.place?.id ? `<button type="button" class="button small secondary fl-planche" data-mpl-place="${Number(d.place.id)}" data-mpl-name="${esc(d.place.name || '')}" title="${esc(T('Le lieu sur les fonds anciens, côte à côte, qui bougent ensemble'))}">${esc(T('⊞ Comparer'))}</button>` : ''}</p>
            ${friseHtml(d)}
            <div class="fl-cols">${GROUPS.map(([k, icon, label]) => `<section class="fl-col is-${k}"><h4><span aria-hidden="true">${icon}</span> ${esc(T(label))} <small>${(d.groups[k] || []).length}</small></h4>${listHtml(k, d.groups[k] || [], shown[k])}</section>`).join('')}</div>`;
        return total;
    }
    const section = {id: 'gens', icon: '👥', label: 'Nés, mariés, morts ici (avec la frise)', group: 'Ta famille', render: async (place, host, ctx) => {
        if (!Number(place?.id)) return false;
        const d = await A().api('flieu_people', {place_id: Number(place.id)});
        const shown = {births: FIRST, marriages: FIRST, deaths: FIRST};
        const total = draw(host, d, shown); if (!total) return false;
        host.classList.add('fl-host');
        host.addEventListener('click', e => { const b = e.target.closest('[data-fl-more]'); if (!b) return; shown[b.dataset.flMore] += STEP; draw(host, d, shown); host.querySelector(`[data-fl-more="${b.dataset.flMore}"]`)?.focus(); });
        ctx.count?.(total); ctx.source?.(T('ta généalogie'));
        return true;
    }};
    (ext.monographSections = ext.monographSections || []).push(section);

    /* ═════ un nom de lieu qui se clique : les événements de la fiche d'une personne ═════ */
    function decorate() {
        const det = A().state?.currentPerson, evs = det?.events; if (!Array.isArray(evs) || A().state?.module !== 'personnes') return;
        document.querySelectorAll('#workspace .event-row[data-event-id]:not([data-fl-done])').forEach(row => {
            row.dataset.flDone = '1';
            const ev = evs.find(e => Number(e.id) === Number(row.dataset.eventId)); if (!ev || !Number(ev.place_id) || !ev.place_name) return;
            const p = row.querySelector(':scope > .event-content > .item-title-row + p'); if (!p || !p.textContent.includes(ev.place_name) || p.querySelector('[data-fl-place]')) return;
            const b = document.createElement('button'); b.type = 'button'; b.className = 'link-button fl-place-link'; b.dataset.flPlace = String(Number(ev.place_id));
            b.title = T('La fiche du lieu : qui est né, s’est marié, est mort ici'); b.textContent = p.textContent;
            p.textContent = ''; p.appendChild(b);
        });
    }
    let pending = 0;
    const soon = () => { if (pending) return; pending = requestAnimationFrame(() => { pending = 0; decorate(); }); };
    (ext.afterPerson = ext.afterPerson || []).push(soon);
    const watch = () => { const ws = document.getElementById('workspace'); if (!ws) return false; new MutationObserver(soon).observe(ws, {childList: true, subtree: true}); return true; };
    if (!watch()) document.addEventListener('DOMContentLoaded', watch, {once: true});
    document.addEventListener('click', e => { const b = e.target.closest?.('[data-fl-place]'); if (!b) return; e.preventDefault(); e.stopPropagation(); openPlace(Number(b.dataset.flPlace)).catch(err => A().toast?.(err.message || String(err), 'error')); });

    ext.ficheLieu = {openPlace, section, decorate};
})();
