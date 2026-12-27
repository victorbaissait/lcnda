/* LCNDA — 🗓 Ce qui a changé entre deux dates (maquette docs/design/ce-qui-manque.html, « Garder et transmettre » ; serveur :
 * lib/journal_periode.php, GET jp_changes). En haut de Réglages → Journal des modifications : « du … au … » (raccourcis : ce mois-ci,
 * le mois dernier, cette année), « 🔒 Sans les vivants » coché au départ (toujours en consultation), la liste regroupée par
 * personne (ou par jour, ⚙️ Réglages avancés ▸), « 🖨 Imprimer / PDF » (la fenêtre d'impression de l'app) et « ⤓ CSV » — pour la
 * lettre aux cousins. Lecture seule. Branché par app-maintenance.js (renderChanges) : LCNDA_EXT.journalPeriode.mount(page).
 */
(() => {
    'use strict';
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const A = () => window.LCNDA_APP || {};
    const UI = () => window.LCNDA_UI || {};
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (m, k) => A().toast?.(m, k);
    const notice = (k, t) => (UI().notice ? UI().notice(k, t) : `<p>${esc(t)}</p>`);
    const kiosk = () => document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly');
    const loc = () => document.documentElement.lang || 'fr-FR';
    const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const dayText = s => { const d = new Date(String(s).slice(0, 10) + 'T12:00:00'); return isNaN(d) ? String(s) : d.toLocaleDateString(loc(), {day: 'numeric', month: 'long', year: 'numeric'}); };
    const whenText = s => { const d = new Date(String(s).replace(' ', 'T') + 'Z'); return isNaN(d) ? String(s) : d.toLocaleString(loc(), {day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'}); };
    let mem = {}; // {from, to, noLiving, group, open} : gardé le temps de la séance (rien d'écrit)
    const prefs = () => mem;
    const savePrefs = v => { mem = {...v}; };
    const ranges = () => { const n = new Date(); return {month: [new Date(n.getFullYear(), n.getMonth(), 1), n], last: [new Date(n.getFullYear(), n.getMonth() - 1, 1), new Date(n.getFullYear(), n.getMonth(), 0)], year: [new Date(n.getFullYear(), 0, 1), n]}; };

    let data = null;
    const lines = g => g.rows.map(r => `<li><span class="jp-when">${esc(whenText(r.when))}</span> <b>${esc(r.action_label)}</b> · ${esc(r.summary || r.label)}${r.label && r.summary && !r.summary.includes(r.label) ? ` <span class="muted">(${esc(r.label)})</span>` : ''}</li>`).join('');
    function groupsOf(d, by) {
        if (by === 'day') {
            const m = new Map();
            [...d.groups.flatMap(g => g.rows.map(r => ({...r, who: g.name}))), ...d.others].sort((a, b) => String(a.when).localeCompare(String(b.when)))
                .forEach(r => { const k = window.LCNDA_I18N.jourIci(r.when); if (!m.has(k)) m.set(k, {name: dayText(k), rows: []}); m.get(k).rows.push({...r, summary: r.who ? `${r.who} — ${r.summary || r.label}` : r.summary}); });
            return [...m.values()];
        }
        return [...d.groups, ...(d.others.length ? [{name: T('Autres changements (lieux, sources, réglages…)'), rows: d.others}] : [])];
    }
    function resultHtml(d, by) {
        if (!d) return '';
        const head = T('Du {a} au {b} : {n} modifications, {p} personnes.', {a: dayText(d.from), b: dayText(d.to), n: d.count, p: d.persons});
        const gs = groupsOf(d, by);
        return `<p class="jp-sum"><b>${esc(head)}</b>${d.left_out ? ` <span class="muted">${esc(T('{n} lignes laissées de côté (personnes vivantes ou confidentielles).', {n: d.left_out}))}</span>` : ''}</p>
            ${d.truncated ? notice('warn', T('Beaucoup de modifications : seules les 5 000 premières sont montrées. Choisis une période plus courte.')) : ''}
            ${gs.length ? `<div class="page-actions"><button type="button" class="button small" data-jp-print>🖨 ${esc(T('Imprimer / PDF'))}</button><button type="button" class="button small secondary" data-jp-csv>⤓ ${esc(T('Exporter en CSV'))}</button></div>
            <div class="jp-groups">${gs.map(g => `<details class="jp-group" open><summary><b>${esc(g.name)}</b> <span class="muted">(${g.rows.length})</span></summary><ul>${lines(g)}</ul></details>`).join('')}</div>`
            : `<p class="empty-line">🕘 ${esc(T('Rien n’a changé pendant cette période.'))}</p>`}`;
    }
    function printDoc(d, by) {
        const gs = groupsOf(d, by);
        return `<!doctype html><html lang="${esc(loc())}"><head><meta charset="utf-8"><title>${esc(T('Ce qui a changé du {a} au {b}', {a: dayText(d.from), b: dayText(d.to)}))}</title><style>@page{size:A4;margin:16mm}body{font:12px/1.45 system-ui,sans-serif;color:#111}h1{font-size:18px;margin:0 0 4px}h2{font-size:14px;margin:12px 0 4px;border-bottom:1px solid #111}ul{margin:0;padding-left:16px}li{margin:2px 0}.w{color:#555}</style></head><body>
            <h1>🗓 ${esc(T('Ce qui a changé du {a} au {b}', {a: dayText(d.from), b: dayText(d.to)}))}</h1><p class="w">${esc(T('{n} modifications, {p} personnes.', {n: d.count, p: d.persons}))}${d.no_living ? ' ' + esc(T('Sans les personnes vivantes ni les fiches confidentielles.')) : ''}</p>
            ${gs.map(g => `<h2>${esc(g.name)}</h2><ul>${g.rows.map(r => `<li><span class="w">${esc(whenText(r.when))}</span> — ${esc(r.action_label)} : ${esc(r.summary || r.label)}</li>`).join('')}</ul>`).join('')}</body></html>`;
    }
    function csv(d) {
        const q = v => `"${String(A().csvSafe ? A().csvSafe(v) : (v ?? '')).replace(/"/g, '""')}"`; // pas de formule glissée dans un tableur
        const rows = [[T('Personne'), T('Quand'), T('Action'), T('Ce qui a changé'), T('Élément')]];
        d.groups.forEach(g => g.rows.forEach(r => rows.push([g.name, r.when, r.action_label, r.summary, r.label])));
        d.others.forEach(r => rows.push(['', r.when, r.action_label, r.summary, r.label]));
        const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + rows.map(r => r.map(q).join(';')).join('\r\n')], {type: 'text/csv;charset=utf-8'}));
        a.download = `modifications-${d.from}-${d.to}.csv`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    }

    function mount(page) {
        if (!page || page.querySelector('[data-jp]')) return;
        const p = prefs(), r = ranges();
        const from = /^\d{4}-\d{2}-\d{2}$/.test(p.from || '') ? p.from : iso(r.month[0]), to = /^\d{4}-\d{2}-\d{2}$/.test(p.to || '') ? p.to : iso(r.month[1]);
        const noLiving = kiosk() || p.noLiving !== false, by = p.group === 'day' ? 'day' : 'person';
        const box = document.createElement('section');
        box.className = 'maintenance-panel jp-box'; box.dataset.jp = '';
        box.innerHTML = `<details class="jp-open"${p.open ? ' open' : ''}><summary><h3>🗓 ${esc(T('Ce qui a changé entre deux dates'))}</h3></summary>
            <p class="ui-hint">${esc(T('Une liste à imprimer ou à envoyer, regroupée par personne : pour la lettre aux cousins.'))}</p>
            <div class="jp-row"><label class="jp-f"><span>${esc(T('Du'))}</span><input type="date" data-jp-from value="${esc(from)}"></label><label class="jp-f"><span>${esc(T('au'))}</span><input type="date" data-jp-to value="${esc(to)}"></label>
                <button type="button" class="button" data-jp-go>${esc(T('Voir'))}</button></div>
            <div class="jp-quick"><button type="button" class="button small secondary" data-jp-range="month">${esc(T('Ce mois-ci'))}</button><button type="button" class="button small secondary" data-jp-range="last">${esc(T('Le mois dernier'))}</button><button type="button" class="button small secondary" data-jp-range="year">${esc(T('Cette année'))}</button></div>
            <label class="ui-toggle"><input type="checkbox" data-jp-living${noLiving ? ' checked' : ''}${kiosk() ? ' disabled' : ''}><i></i>🔒 ${esc(T('Sans les vivants (conseillé pour ce qui sort)'))}</label>
            <p class="ui-hint"><span class="tm-plus">✓ ${esc(T('la liste peut partir chez les cousins'))}</span> · <span class="tm-minus">✗ ${esc(T('ce qui touche une personne vivante est laissé de côté'))}</span></p>
            <details class="jp-adv"><summary>⚙️ ${esc(T('Réglages avancés ▸'))}</summary>
                <label class="checkbox-line"><input type="radio" name="jp-by" value="person" data-jp-by${by === 'person' ? ' checked' : ''}> ${esc(T('Regrouper par personne'))}</label>
                <label class="checkbox-line"><input type="radio" name="jp-by" value="day" data-jp-by${by === 'day' ? ' checked' : ''}> ${esc(T('Regrouper par jour'))}</label></details>
            <div class="jp-res" data-jp-res aria-live="polite"></div></details>`;
        const header = page.querySelector('.page-header, header');
        if (header) header.after(box); else page.prepend(box);
        const $ = s => box.querySelector(s);
        const st = () => ({from: $('[data-jp-from]').value, to: $('[data-jp-to]').value, noLiving: $('[data-jp-living]').checked, group: box.querySelector('[data-jp-by]:checked')?.value || 'person', open: $('.jp-open').open});
        const run = async () => {
            const s = st(); savePrefs(s);
            const res = $('[data-jp-res]'); res.innerHTML = UI().spinner ? UI().spinner(T('Lecture du journal…')) : esc(T('Lecture du journal…'));
            try { data = await A().api('jp_changes', {from: s.from, to: s.to, no_living: s.noLiving ? '1' : '0'}); res.innerHTML = resultHtml(data, s.group); }
            catch (e) { res.innerHTML = notice('error', e.message); }
        };
        box.addEventListener('click', e => {
            const t = e.target.closest('button'); if (!t) return;
            if (t.matches('[data-jp-go]')) run();
            else if (t.matches('[data-jp-range]')) { const [a, b] = ranges()[t.dataset.jpRange]; $('[data-jp-from]').value = iso(a); $('[data-jp-to]').value = iso(b); run(); }
            else if (t.matches('[data-jp-print]') && data) { if (UI().printDocument) UI().printDocument(printDoc(data, st().group), {title: T('Ce qui a changé')}); }
            else if (t.matches('[data-jp-csv]') && data) { csv(data); toast(T('⤓ CSV prêt.')); }
        });
        box.addEventListener('change', e => { if (e.target.matches('[data-jp-living]')) run(); else if (e.target.matches('[data-jp-by]')) { savePrefs(st()); if (data) $('[data-jp-res]').innerHTML = resultHtml(data, st().group); } });
        $('.jp-open').addEventListener('toggle', () => { savePrefs(st()); if ($('.jp-open').open && !data) run(); });
        if (p.open) run();
    }
    ext.journalPeriode = {mount};
})();
