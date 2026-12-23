/* LCNDA — 🪆 Lieux emboîtés, avec des dates : une partie de la fiche d'un lieu (la Monographie de commune, registre
 * LCNDA_EXT.monographSections). « Fait partie de… » avec l'époque, « Contient… », le chemin du lieu jusqu'en haut à une année
 * donnée (chaque niveau se clique : on descend ou on remonte de lieu en lieu), « ＋ Fait partie de… », « ＋ Contient… » et
 * « 🪄 Proposer » (département et pays écrits dans le lieu, historique INSEE des fusions, GOV s'il est installé et le lieu relié),
 * une case ✓ par ligne. Tout revient avec « ↶ Annuler ». Consultation et invités : lecture seule.
 * Serveur : lib/lieux_emboites.php. Textes : assets/i18n/src/manques-lieux.tsv. Style : assets/css/manques-lieux.css.
 * Essai : tests/test-manques-lieux.js. */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const get = (a, q) => A().api(a, q);
    const post = (a, body) => A().api(a, {}, {method: 'POST', body}).then(r => r?.result ?? r);
    const toast = (...a) => A().toast?.(...a);
    const undoToast = (m, o) => (A().undoToast ? A().undoToast(m, o) : toast(m));
    const ro = () => !!(document.body?.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly') || window.LCNDA_GUEST);
    const KIND = {lieu_dit: 'lieu-dit', paroisse: 'paroisse', commune: 'commune', canton: 'canton', arrondissement: 'arrondissement', departement: 'département', province: 'province', region: 'région', pays: 'pays', autre: 'autre'};
    const ORIGIN = {dept: 'département écrit dans le lieu', pays: 'pays écrit dans le lieu', insee: 'historique INSEE', gov: 'GOV'};
    const yr = d => String(d || '').slice(0, 4);
    const dfr = d => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(d || '')); return m ? `${m[3]}/${m[2]}/${m[1]}` : String(d || ''); };
    function period(f, t) {
        if (f && t) return T('de {a} à {b}', {a: dfr(f), b: dfr(t)});
        if (f) return T('depuis {a}', {a: dfr(f)});
        if (t) return T('jusqu’en {b}', {b: dfr(t)});
        return T('toujours');
    }
    const kindTxt = k => (k ? T(KIND[k] || k) : '');
    const placeBtn = p => (p ? `<button type="button" class="link-button" data-lemb-open="${Number(p.id)}" title="${esc(T('Ouvrir la fiche de ce lieu'))}">${esc(p.name || T('Sans nom'))}</button>` : esc(T('Lieu supprimé')));

    function lineHtml(l, dir) {
        return `<li class="lemb-li${l.now ? '' : ' is-past'}" data-lemb-link="${Number(l.id)}">${placeBtn(l.place)}${l.kind && dir === 'up' ? ` <small class="lemb-kind">${esc(kindTxt(l.kind))}</small>` : ''}
            <small class="muted">· ${esc(period(l.from, l.to))}${l.origin && ORIGIN[l.origin] ? ` · ${esc(T(ORIGIN[l.origin]))}` : ''}</small>${l.note ? ` <small class="muted">— ${esc(l.note)}</small>` : ''}
            ${ro() ? '' : `<button type="button" class="lemb-x" data-lemb-del="${Number(l.id)}" title="${esc(T('Retirer ce rattachement'))}" aria-label="${esc(T('Retirer ce rattachement'))}">✕</button>`}</li>`;
    }
    function draw(host, place, d) {
        const chain = d.chain || [];
        host.innerHTML = `<div class="lemb">
            <nav class="lemb-chain" aria-label="${esc(T('De ce lieu jusqu’en haut'))}"><span aria-hidden="true">🪆</span> <b>${esc(d.place.name)}</b>${chain.map(c => ` <span class="lemb-sep" aria-hidden="true">⊂</span> <button type="button" class="link-button" data-lemb-open="${Number(c.id)}">${esc(c.name)}</button>${c.kind ? ` <small class="lemb-kind">${esc(kindTxt(c.kind))}</small>` : ''}`).join('')}
                <label class="lemb-year">${esc(T('en', {ctx: 'lemb'}))} <input type="text" inputmode="numeric" maxlength="4" size="5" data-lemb-year value="${esc(d.year ?? '')}" placeholder="${esc(T('aujourd’hui'))}"></label></nav>
            <div class="lemb-cols">
                <section><h4>${esc(T('Fait partie de…'))}</h4>${d.parents.length ? `<ul class="lemb-ul">${d.parents.map(l => lineHtml(l, 'up')).join('')}</ul>` : `<p class="muted">${esc(T('Rattaché à rien pour l’instant.'))}</p>`}</section>
                <section><h4>${esc(T('Contient…'))}</h4>${d.children.length ? `<ul class="lemb-ul">${d.children.map(l => lineHtml(l, 'down')).join('')}</ul>` : `${window.LCNDA_APP.empty(T('Aucun lieu dedans pour l’instant.'))}`}</section>
            </div>
            ${ro() ? '' : `<div class="lemb-actions"><button type="button" class="button small" data-lemb-suggest>🪄 ${esc(T('Proposer', {ctx: 'diagramme'}))}</button>
                <button type="button" class="button small secondary" data-lemb-add="up">＋ ${esc(T('Fait partie de…'))}</button>
                <button type="button" class="button small secondary" data-lemb-add="down">＋ ${esc(T('Contient…'))}</button></div><div data-lemb-form hidden></div>`}
            <p class="muted lemb-help">${esc(T('Les lignes grisées ne valent pas à cette année. Exemple : une commune fusionnée est dans sa commune nouvelle depuis la date de la fusion.'))}</p></div>`;
    }
    function formHtml(dir) {
        return `<form class="lemb-form" data-lemb-dir="${dir}">
            <label>${esc(dir === 'up' ? T('Le lieu qui le contient') : T('Le lieu qui est dedans'))} <input name="name" required maxlength="200" autocomplete="off" placeholder="${esc(dir === 'up' ? 'Naves' : 'La Borie')}"></label>
            <label>${esc(T('Sorte de lieu'))} <select name="kind">${Object.entries(KIND).map(([k, v]) => `<option value="${k}" ${k === (dir === 'up' ? 'commune' : 'lieu_dit') ? 'selected' : ''}>${esc(T(v))}</option>`).join('')}</select></label>
            <details class="lemb-adv"><summary>⚙️ ${esc(T('Réglages avancés'))} ▸</summary>
                <p class="muted"><small>✓ ${esc(T('une commune fusionnée, la Savoie avant 1860 : le bon rattachement à la bonne date'))} · ✗ ${esc(T('deux dates de plus à chercher'))}</small></p>
                <label>${esc(T('Depuis'))} <input name="from" maxlength="10" size="10" placeholder="1860"></label>
                <label>${esc(T('Jusqu’à'))} <input name="to" maxlength="10" size="10" placeholder="14/06/1860"></label>
                <label class="lemb-wide">${esc(T('Note'))} <input name="note" maxlength="300"></label></details>
            <div class="lemb-form-btns"><button type="submit" class="button small">${esc(T('Rattacher'))}</button> <button type="button" class="button small secondary" data-lemb-cancel>${esc(T('Fermer'))}</button></div></form>`;
    }

    async function render(place, host, ctx, year = null) {
        const id = Number(place?.id); if (!id) return false;
        let d; try { d = await get('lemb_place', {place_id: id, ...(year ? {year} : {})}); } catch (_) { return false; }
        if (ro() && !d.parents.length && !d.children.length) return false;
        draw(host, place, d);
        ctx?.count?.(d.parents.length + d.children.length || '');
        const again = y => render(place, host, ctx, y);
        host.querySelectorAll('[data-lemb-open]').forEach(b => b.addEventListener('click', () => ext.openPlace?.(Number(b.dataset.lembOpen))));
        host.querySelector('[data-lemb-year]')?.addEventListener('change', e => { const y = String(e.target.value || '').trim(); again(/^\d{3,4}$/.test(y) ? y : null); });
        host.querySelectorAll('[data-lemb-del]').forEach(b => b.addEventListener('click', async () => {
            let r; try { r = await post('lemb_delete', {id: Number(b.dataset.lembDel)}); } catch (e) { return toast(e.message, 'error'); }
            await again(year);
            let back = r.row;
            undoToast(T('Rattachement retiré.'), {undo: async () => { const x = await post('lemb_restore', {row: back}); back = {...back, id: x.id}; await again(year); },
                redo: async () => { await post('lemb_delete', {id: back.id}); await again(year); }});
        }));
        host.querySelectorAll('[data-lemb-add]').forEach(b => b.addEventListener('click', () => {
            const box = host.querySelector('[data-lemb-form]'); box.hidden = false; box.innerHTML = formHtml(b.dataset.lembAdd);
            const f = box.querySelector('form'); f.elements.name.focus();
            box.querySelector('[data-lemb-cancel]').addEventListener('click', () => { box.hidden = true; box.innerHTML = ''; });
            f.addEventListener('submit', async e => {
                e.preventDefault();
                const v = Object.fromEntries(new FormData(f));
                let r; try { r = await post('lemb_add', {place_id: id, dir: f.dataset.lembDir, parent: {name: v.name, county: '', country: ''}, kind: v.kind, from: v.from, to: v.to, note: v.note}); } catch (err) { return toast(err.message, 'error'); }
                await again(year);
                undoToast(T('🪆 Rattaché.'), {undo: async () => { await post('lemb_undo_many', {ids: [r.id], places: r.places || []}); await again(year); }});
            });
        }));
        host.querySelector('[data-lemb-suggest]')?.addEventListener('click', () => suggest(id, () => again(year)));
        return true;
    }

    async function suggest(id, reload) {
        let s; try { s = await get('lemb_suggest', {place_id: id}); } catch (e) { return toast(e.message, 'error'); }
        if (!s.rows?.length) return toast(T('Rien à proposer : l’app ne sait rien de plus sur ce lieu (département, fusions de communes, GOV).'));
        ext.openDialog({eyebrow: '🪄', title: T('Proposer des rattachements pour « {n} »', {n: s.place.name}), submitLabel: T('Rattacher ce qui est coché'),
            body: `<div class="lemb-dlg"><p class="muted">${esc(T('D’après ce que l’app sait déjà. Rien n’est enregistré sans toi : décoche ce qui ne va pas.'))}</p>
                <ul class="lemb-sug">${s.rows.map(r => `<li><label><input type="checkbox" name="lemb_row" value="${esc(r.key)}" checked>
                    <span>${r.dir === 'up' ? `${esc(s.place.name)} <b>⊂</b> ${esc(r.other?.name || r.name)}` : `${esc(r.other?.name || r.name)} <b>⊂</b> ${esc(s.place.name)}`} <small class="lemb-kind">${esc(kindTxt(r.kind))}</small>
                    <small class="muted">· ${esc(period(r.from, r.to))}${r.other ? '' : ` · ${esc(T('lieu créé'))}`}</small><br><small class="muted">${esc(r.why)}</small></span></label></li>`).join('')}</ul></div>`,
            onSubmit: async form => {
                const keep = new Set([...form.querySelectorAll('[name=lemb_row]:checked')].map(x => x.value));
                const rows = s.rows.filter(r => keep.has(r.key)).map(r => ({dir: r.dir, parent_id: r.other_id || 0, parent: {name: r.name, county: r.county, country: r.country}, kind: r.kind, from: r.from, to: r.to, origin: r.origin}));
                if (!rows.length) return true;
                const res = await post('lemb_add_many', {place_id: id, rows});
                await reload();
                undoToast(T('🪆 {n} rattachement(s) ajouté(s).', {n: String(res.ids.length)}), {undo: async () => { await post('lemb_undo_many', res); await reload(); }});
                return true;
            }});
    }

    const section = {id: 'lieux_emboites', icon: '🪆', label: 'Fait partie de… et contient (avec les dates)', group: 'Le lieu', defaultOn: true, render: (place, host, ctx) => render(place, host, ctx)};
    (ext.monographSections = ext.monographSections || []).push(section);
    ext.lieuxEmboites = {render, suggest, section};
})();
