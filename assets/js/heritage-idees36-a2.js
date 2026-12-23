/* LCNDA — 💡 36 idées nouvelles, lot « a » (2/2) — maquette docs/design/idees-par-onglet.html, cartes 19, 28, 29 et 30.
 *  🔎 Recherche → 👪 Une famille par ses prénoms : « Jean, Marie, Pierre, Anne » → les couples dont les enfants portent ces prénoms
 *    (« dans l'ordre », « d'autres enfants entre deux, c'est permis »). En consultation : les familles avec un vivant sont écartées (serveur).
 *  🧬 ADN → Placer un cousin : 🧷 Le lien colle-t-il ? — pour une correspondance déjà reliée à une fiche, le lien de l'arbre comparé
 *    aux cM partagés (fourchettes du Shared cM Project v4, déjà dans heritage-dna.js), une jauge, et un avertissement s'il est très improbable.
 *    Seulement sur les données déjà importées ; aucun test n'est conseillé.
 *  ⚖ Comparaison → 🌳 Branches et 🏘 Villages : deux branches (le père et la mère de la personne de départ d'abord) ou deux lieux
 *    côte à côte ; « 👉 La branche X a le plus besoin de travail ». Le choix reste le temps de la session (pas de réglage nouveau).
 *  Serveur : lib/idees36_a.php (i36a_family_names, i36a_branch, i36a_village). Aides : LCNDA_EXT.i36a (heritage-idees36-a.js).
 *  Essai : tests/test-idees36-a.js */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const UI = () => window.LCNDA_UI || {};
    const H = () => ext.i36a || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const kiosk = () => document.body.classList.contains('is-kiosk');
    const api = (a, q = {}) => A().api(a, q);
    const S = () => A().state || {};
    const lang = () => document.documentElement.lang || 'fr';
    const nf = n => Number(n || 0).toLocaleString(lang());
    const life = p => (p.by || p.dy ? ` (${[p.by || '?', p.dy || ''].join(' – ').replace(/ – $/, '')})` : '');

    /* ═════════ 👪 Une famille par ses prénoms ═════════ */
    const KIND = 'famille_prenoms';
    const fp = {names: '', order: true, gaps: true, data: null};
    const live = token => S().researchKind === KIND && token === S().workspaceToken;
    async function familyPage(token = ++S().workspaceToken) {
        if (!live(token)) return;
        const ws = document.getElementById('workspace'); if (!ws) return;
        const page = document.createElement('section'); page.className = 'page i36f-page';
        page.innerHTML = `${UI().pageHeader ? UI().pageHeader({where: T('Recherche'), icon: '👪', title: T('Retrouver une famille par ses prénoms'),
                help: esc(T('Tu connais les prénoms des enfants (un recensement, un testament) mais pas les parents ? Tape-les : les couples dont les enfants portent ces prénoms.')),
                actions: [`<button type="button" class="button secondary" data-i36f-print ${fp.data?.items?.length ? '' : 'disabled'}>🖨 ${esc(T('Imprimer…'))}</button>`]}) : ''}
            <form class="maintenance-panel i36f-form" data-i36f-form><div class="form-grid" style="padding:0">
                <label class="span-2">${esc(T('Les prénoms des enfants, séparés par des virgules'))}<input name="names" value="${esc(fp.names)}" placeholder="Jean, Marie, Pierre, Anne" autocomplete="off"></label>
                <label class="checkbox-line"><input type="checkbox" name="order" ${fp.order ? 'checked' : ''}> ${esc(T('dans l’ordre'))}</label>
                <label class="checkbox-line"><input type="checkbox" name="gaps" ${fp.gaps ? 'checked' : ''}> ${esc(T('d’autres enfants entre deux, c’est permis'))}</label>
            </div><div class="page-actions"><button class="button" type="submit">${esc(T('Chercher'))}</button></div></form>
            ${kiosk() ? `<p class="ui-hint">${esc(T('En consultation, les familles où vit encore quelqu’un ne sont pas montrées.'))}</p>` : ''}<div data-i36f-out></div>`;
        ws.replaceChildren(page);
        const form = page.querySelector('[data-i36f-form]'), out = page.querySelector('[data-i36f-out]');
        const draw = () => {
            const d = fp.data; if (!d) { out.innerHTML = A().emptyState ? A().emptyState({icon: '👪', text: T('Tape au moins deux prénoms.'), hint: T('Les prénoms sont comparés sans les accents et avec leurs formes proches (Jean-Baptiste ≈ Jean).')}) : ''; return; }
            if (d.hint) { out.innerHTML = A().empty ? A().empty(T(d.hint), {icon: '👪'}) : esc(T(d.hint)); return; }
            const items = d.items || [];
            out.innerHTML = items.length ? `<p class="muted">${esc(T('{n} famille(s) trouvée(s), les plus proches d’abord.', {n: nf(items.length)}))}</p><ul class="i36f-list">${items.map(f => `<li class="i36f-row">
                    <div class="i36f-couple">${f.parents.map(p => `<button type="button" class="link-button" data-i36-person="${p.id}"><b>${esc(p.name)}</b></button><small class="muted">${esc(life(p))}</small>`).join(' <span aria-hidden="true">×</span> ') || esc(T('Parents inconnus'))}
                        <span class="ui-badge${f.score === f.of ? ' is-ok' : ''}">${esc(T('{a} sur {b}', {a: String(f.score), b: String(f.of)}))}</span>${f.year || f.place ? ` <small class="muted">💍 ${esc([f.year, f.place].filter(Boolean).join(' · '))}</small>` : ''}</div>
                    <div class="i36f-kids">${f.children.map(k => `<button type="button" class="i36f-kid${k.hit ? ' is-hit' : ''}" data-i36-person="${k.id}">${esc(k.first)}${k.by ? ` ${k.by}` : ''}</button>`).join('')}</div></li>`).join('')}</ul>`
                : (A().empty ? A().empty(T('Aucune famille avec ces prénoms.'), {icon: '👪', hint: T('Essaie sans « dans l’ordre », ou avec moins de prénoms.')}) : '');
            page.querySelector('[data-i36f-print]')?.toggleAttribute('disabled', !items.length);
        };
        const run = async () => {
            const v = {names: form.elements.names.value, order: form.elements.order.checked ? 1 : 0, gaps: form.elements.gaps.checked ? 1 : 0};
            Object.assign(fp, {names: v.names, order: !!v.order, gaps: !!v.gaps});
            out.innerHTML = UI().spinner ? UI().spinner(T('Recherche dans l’arbre…')) : '';
            try { const d = await api('i36a_family_names', v); if (!live(token)) return; fp.data = d; } catch (e) { out.innerHTML = esc(e.message); return; }
            draw();
        };
        form.addEventListener('submit', e => { e.preventDefault(); run(); });
        page.addEventListener('click', e => {
            const p = e.target.closest('[data-i36-person]'); if (p) return A().openPersonById?.(Number(p.dataset.i36Person));
            if (e.target.closest('[data-i36f-print]') && fp.data?.items?.length) H().printDoc?.(T('Familles avec les enfants {x}', {x: (fp.data.want || []).join(', ')}),
                `<table><thead><tr><th>${esc(T('Couple'))}</th><th>${esc(T('Trouvés'))}</th><th>${esc(T('Enfants'))}</th></tr></thead><tbody>${fp.data.items.map(f => `<tr><td>${f.parents.map(p => esc(p.name + life(p))).join(' × ')}</td><td>${f.score} / ${f.of}</td><td>${f.children.map(k => (k.hit ? '<b>' : '') + esc(k.first + (k.by ? ' ' + k.by : '')) + (k.hit ? '</b>' : '')).join(', ')}</td></tr>`).join('')}</tbody></table>`);
        });
        draw();
    }
    function registerResearch() {
        if (!ext.researchPlus) ext.researchPlus = {};
        ext.researchPlus[KIND] = familyPage;
        if (Array.isArray(ext.researchPlusKinds) && !ext.researchPlusKinds.some(k => k[0] === KIND)) ext.researchPlusKinds.push([KIND, '👪 Une famille par ses prénoms']);
    }
    registerResearch(); // app-recherche-outils.js remplace ces deux objets en se chargeant : on se réinscrit après lui
    document.addEventListener('DOMContentLoaded', registerResearch, {once: true});

    /* ═════════ 🧷 Le lien colle-t-il ? (ADN → Placer un cousin) ═════════ */
    const HALF = {FS: 'HS', AU: 'HAU', '1C': 'H1C', '1C1R': 'H1C1R', '2C': 'H2C', '3C': 'H3C'};
    /** le code de la relation (Shared cM Project) depuis l'ancêtre commun : g générations au-dessus du testeur, u au-dessus de la correspondance */
    function relCode(g, u) {
        if (!(g >= 1) || !(u >= 0)) return '';
        if (u === 0) return ['', 'P', 'GP', 'GGP'][g] || '';
        const m = Math.min(g, u), r = Math.abs(g - u);
        if (m === 1) return ['FS', 'AU', 'GAU'][r] || '';
        if (m === 2) return ['1C', '1C1R', '1C2R'][r] || '';
        if (m === 3) return ['2C', '2C1R', '2C2R'][r] || '';
        if (m === 4) return ['3C', '3C1R'][r] || '';
        return r ? '' : m === 5 ? '4C' : m === 6 ? '5C' : '6C';
    }
    function gauge(cm, row, MAX = 1600) {
        const W = 420, x0 = 10, x1 = W - 10, X = v => x0 + Math.min(MAX, Math.max(0, v)) / MAX * (x1 - x0);
        const ticks = [0, 400, 800, 1200, 1600].map(v => `<text x="${X(v)}" y="52" text-anchor="middle" font-size="10" fill="#333">${v}</text>`).join('');
        return `<svg class="i36l-gauge" viewBox="0 0 ${W} 58" role="img" aria-label="${esc(T('{cm} cM sur une échelle de 0 à {max}', {cm: nf(Math.round(cm)), max: nf(MAX)}))}" xmlns="http://www.w3.org/2000/svg">
            <rect x="${x0}" y="14" width="${x1 - x0}" height="16" fill="#eef0f5" stroke="#000"/>${row ? `<rect x="${X(row[3])}" y="14" width="${Math.max(2, X(row[4]) - X(row[3]))}" height="16" fill="#9cc0ff" stroke="#000"/><line x1="${X(row[2])}" y1="12" x2="${X(row[2])}" y2="32" stroke="#055dff" stroke-width="2"/>` : ''}
            <path d="M${X(cm)} 10 l-6 -8 h12 z" fill="#000"/><line x1="${X(cm)}" y1="10" x2="${X(cm)}" y2="34" stroke="#000" stroke-width="2.5"/>${ticks}</svg>`;
    }
    function lienColle({m, link, cm, SCP, guess}) {
        if (!Array.isArray(link) || !link.length || !Array.isArray(SCP) || !(cm > 0)) return '';
        const f = link[0], code = relCode(Number(f.gen), Number(f.up));
        const couple = link.length >= 2 && (link[0].sosa >> 1) === (link[1].sosa >> 1);
        const rows = [SCP.find(r => r[1] === code), couple ? null : SCP.find(r => r[1] === HALF[code])].filter(Boolean);
        if (!rows.length) return `<div class="i36l" data-i36-lien><p class="muted">🧷 ${esc(T('Le lien de l’arbre est trop lointain pour le comparer aux cM.'))}</p></div>`;
        const main = rows[0], fits = rows.some(r => cm >= r[3] * 0.9 && cm <= r[4] * 1.05);
        const best = (typeof guess === 'function' ? guess(cm) : [])[0];
        const name = r => T(r[0]);
        const verdict = fits ? `<p class="i36l-ok">✓ ${esc(T('Le lien colle : {cm} cM est dans la fourchette.', {cm: nf(Math.round(cm))}))}</p>`
            : `<p class="i36l-warn">⚠ ${esc(T('Très improbable.'))} ${best ? esc(T('{cm} cM va mieux avec : {rel} (moyenne {avg} cM).', {cm: nf(Math.round(cm)), rel: best.name, avg: nf(best.avg)})) : ''} ${esc(T('Vérifie le lien dans l’arbre.'))}</p>`;
        return `<div class="i36l${fits ? '' : ' is-bad'}" data-i36-lien data-i36-lien-ok="${fits ? 1 : 0}"><div class="i36l-head"><b>🧷 ${esc(T('Le lien colle-t-il ?'))}</b>
                <button type="button" class="icon-button small" data-i36-lien-more aria-label="${esc(T('Plus d’actions'))}" title="${esc(T('Imprimer, atelier de mise en page'))}">⋯</button></div>
            <p>${esc(T('{cm} cM partagés · dans l’arbre : {rel}', {cm: nf(Math.round(cm)), rel: rows.map(name).join(T(' ou '))}))}</p>${gauge(cm, main)}
            <p class="muted i36l-range">${esc(T('Fourchette pour {rel} : {a} – {b} cM (Shared cM Project v4)', {rel: name(main), a: nf(main[3]), b: nf(main[4])}))}</p>${verdict}</div>`;
    }
    document.addEventListener('click', e => {
        const b = e.target.closest?.('[data-i36-lien-more]'); if (!b) return;
        const box = b.closest('[data-i36-lien]'), gauge0 = box?.querySelector('svg'), svg = gauge0 ? new XMLSerializer().serializeToString(gauge0) : '', lines = [...box.querySelectorAll('p')].map(p => p.textContent.trim());
        H().visualMenu?.(b, {id: 'idees36:lien-colle', title: () => T('Le lien colle-t-il ?'), svg: () => svg, lines: () => lines, html: () => `${svg}${lines.map(l => `<p>${esc(l)}</p>`).join('')}`});
    });
    ext.lienColle = {html: lienColle, relCode};

    /* ═════════ ⚖ Comparaison : 🌳 Branches · 🏘 Villages ═════════ */
    const cs = () => { const s = S(); s.cmp36 = s.cmp36 || {branches: [null, null], villages: [null, null], init: false}; return s.cmp36; };
    const toggleHtml = mode => `<button class="${mode === 'branches' ? 'is-active ' : ''}comparison-mode-btn" data-comparison-mode="branches">🌳 ${esc(T('Branches'))}</button><button class="${mode === 'villages' ? 'is-active ' : ''}comparison-mode-btn" data-comparison-mode="villages">🏘 ${esc(T('Villages'))}</button>`;
    function sidebar(mode, content, footer, headHtml, sig) {
        const c = cs(), kind = mode === 'branches' ? 'person' : 'place', list = c[mode];
        const pk = (i, label) => { const v = list[i]; return `<div class="pk-host"><span>${esc(label)}</span><div data-c36-pk="${i}">${window.LCNDA_PICKER?.pickerField({name: `c36_${i}`, kind, allowCreate: false, value: v?.id ? {id: v.id, title: v.name || '', kind} : null}) || ''}</div></div>`; };
        content.innerHTML = `${headHtml.replace(/<div class="section-label">💾[\s\S]*$/, '')}<div class="search-box comparison-pickers">${mode === 'branches' ? pk(0, T('Branche A (ses ancêtres)')) + pk(1, T('Branche B (ses ancêtres)')) : pk(0, T('Village A')) + pk(1, T('Village B'))}
            <button type="button" class="button small secondary cmp-swap-btn" data-c36-swap title="${esc(T('Inverser A et B'))}">⇄ ${esc(T('Inverser'))}</button></div>
            <p class="ui-hint">${esc(mode === 'branches' ? T('Au départ : le père et la mère de la personne de départ.') : T('Un village et ses lieux précis (« Valombre » et « Valombre, Corrèze ») sont comptés ensemble.'))}</p>`;
        footer.innerHTML = `<button class="button small secondary" type="button" data-c36-reset>↺ ${esc(T('Remettre comme au départ'))}</button>`;
        content.addEventListener('picker-change', e => {
            const host = e.target.closest('[data-c36-pk]'); if (!host) return;
            const it = e.detail?.item; list[Number(host.dataset.c36Pk)] = it ? {id: Number(it.id), name: it.title || it.name || ''} : null;
            render(mode);
        }, sig);
        content.addEventListener('click', e => { if (e.target.closest('[data-c36-swap]')) { list.reverse(); A().renderSidebar?.(); render(mode); } }, sig);
        footer.addEventListener('click', e => { if (e.target.closest('[data-c36-reset]')) { c[mode] = [null, null]; if (mode === 'branches') c.init = false; A().renderSidebar?.(); render(mode); } }, sig);
    }
    const ROWS_B = [['ancestors', 'Ancêtres connus', d => nf(d.ancestors)], ['generations', 'Générations', d => nf(d.generations)], ['sourced_pct', 'Avec une source', d => `${d.sourced_pct} %`],
        ['no_parents', 'Sans parents connus', d => nf(d.no_parents)], ['jobs', 'Métiers', d => d.jobs.join(', ') || '—'], ['places', 'Villages', d => nf(d.places)],
        ['surnames', 'Noms les plus vus', d => d.surnames.join(', ') || '—'], ['age', 'Âge moyen au décès', d => (d.age == null ? '—' : T('{n} ans', {n: String(d.age)}))]];
    const ROWS_V = [['persons', 'Personnes de ta généalogie', d => nf(d.persons)], ['ancestors', 'Dont tes ancêtres directs', d => nf(d.ancestors)], ['events', 'Événements', d => nf(d.events)],
        ['families', 'Familles', d => d.families.join(', ') || '—'], ['jobs', 'Métiers les plus vus', d => d.jobs.join(', ') || '—'],
        ['years', 'Années', d => (d.first ? `${d.first} – ${d.last}` : '—')], ['src', 'Registres que tu as vus', d => (d.src_first ? `${d.src_first} – ${d.src_last} (${nf(d.sourced)})` : T('aucun'))]];
    function table(mode, data) {
        const rows = mode === 'branches' ? ROWS_B : ROWS_V, head = data.map((d, i) => (d?.id ? esc(mode === 'branches' ? (d.last ? d.last.toUpperCase() : d.name) : d.name) : '—') + (i ? '' : ''));
        return `<table class="data-table i36c-table"><thead><tr><th></th><th>${head[0]}</th><th>${head[1]}</th></tr></thead><tbody>${rows.map(([k, l, f]) => `<tr data-i36c-row="${k}"><th scope="row">${esc(T(l))}</th>${data.map(d => `<td>${d?.id && !d.hidden ? esc(f(d)) : '—'}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
    }
    function verdict(mode, data) {
        if (mode !== 'branches' || !data[0]?.ancestors || !data[1]?.ancestors) return '';
        const [a, b] = data, w = a.sourced_pct === b.sourced_pct ? (a.no_parents / a.ancestors >= b.no_parents / b.ancestors ? a : b) : a.sourced_pct < b.sourced_pct ? a : b;
        return `<p class="i36c-verdict">👉 ${esc(T('La branche {x} a le plus besoin de travail ({p} % de fiches avec une source).', {x: w.last ? w.last.toUpperCase() : w.name, p: String(w.sourced_pct)}))}</p>`;
    }
    async function render(mode, token = ++S().workspaceToken) {
        const ws = document.getElementById('workspace'); if (!ws) return;
        const c = cs(), list = c[mode];
        if (!ws.querySelector('.i36c-page')) ws.innerHTML = `<section class="page i36c-page">${UI().spinner ? UI().spinner(T('Chargement de la comparaison…')) : ''}</section>`;
        let data;
        try {
            if (mode === 'branches' && !c.init && !list[0] && !list[1]) {
                c.init = true;
                const [f, m] = await Promise.all([api('i36a_branch', {side: '2'}), api('i36a_branch', {side: '3'})]);
                if (f.id) list[0] = {id: f.id, name: f.name}; if (m.id) list[1] = {id: m.id, name: m.name};
                data = [f, m]; if (f.id || m.id) A().renderSidebar?.();
            } else data = await Promise.all(list.map(v => (v?.id ? api(mode === 'branches' ? 'i36a_branch' : 'i36a_village', mode === 'branches' ? {id: v.id} : {place_id: v.id}) : Promise.resolve(null))));
        } catch (e) { ws.innerHTML = `<section class="page i36c-page">${A().empty ? A().empty(e.message, {icon: '⛔'}) : esc(e.message)}</section>`; return; }
        if (token !== S().workspaceToken || S().comparisonMode !== mode) return;
        const title = mode === 'branches' ? T('🌳 Deux branches côte à côte') : T('🏘 Deux villages d’origine côte à côte');
        const any = data.some(d => d?.id);
        ws.innerHTML = `<section class="page i36c-page" data-i36c="${mode}">${UI().pageHeader ? UI().pageHeader({where: T('Comparaison'), title,
                help: esc(mode === 'branches' ? T('Les ancêtres de deux personnes, côte à côte : combien, avec une source, leurs métiers et leurs villages. Pour voir quelle branche demande le plus de travail.') : T('Deux lieux d’origine côte à côte : les personnes de ta généalogie, les familles, les métiers, et les années des registres que tu as déjà vus.')),
                actions: any ? [`<button type="button" class="button secondary" data-i36c-more>⋯ ${esc(T('Imprimer, atelier'))}</button>`] : []}) : `<h2>${esc(title)}</h2>`}
            ${any ? `${table(mode, data)}${verdict(mode, data)}${data.some(d => d?.hidden) ? `<p class="ui-hint">${esc(T('En consultation, une personne vivante ou confidentielle n’est pas montrée.'))}</p>` : ''}`
                : (A().emptyState ? A().emptyState({icon: mode === 'branches' ? '🌳' : '🏘', text: mode === 'branches' ? T('Choisis deux personnes dans la colonne de gauche.') : T('Choisis deux lieux dans la colonne de gauche.'), hint: mode === 'branches' ? T('Chacune avec tous ses ancêtres.') : T('Un village, une paroisse, une ville.')}) : '')}</section>`;
        ws.querySelector('[data-i36c-more]')?.addEventListener('click', e => H().visualMenu?.(e.currentTarget, {id: 'idees36:comparaison', title: () => title.replace(/^\S+\s/, ''),
            svg: () => tableSvg(mode, data), html: () => table(mode, data) + verdict(mode, data).replace(/<p class="[^"]*">/, '<p>'),
            lines: () => [(verdict(mode, data).replace(/<[^>]+>/g, '') || '').trim()].filter(Boolean)}));
    }
    /** le tableau en dessin, pour l'atelier de mise en page */
    function tableSvg(mode, data) {
        const rows = mode === 'branches' ? ROWS_B : ROWS_V, W = 720, rh = 26, H0 = 30, Hh = H0 + rows.length * rh + 4;
        const cell = (x, y, t, b) => `<text x="${x}" y="${y}" font-size="12" ${b ? 'font-weight="700"' : ''} fill="#000">${esc(String(t).slice(0, 48))}</text>`;
        const name = d => (d?.id ? (mode === 'branches' ? (d.last ? d.last.toUpperCase() : d.name) : d.name) : '—');
        return `<svg viewBox="0 0 ${W} ${Hh}" xmlns="http://www.w3.org/2000/svg"><rect width="${W}" height="${Hh}" fill="#fff" stroke="#000"/>${cell(230, 20, name(data[0]), 1)}${cell(480, 20, name(data[1]), 1)}
            ${rows.map(([, l, f], i) => `<line x1="0" y1="${H0 + i * rh - 4}" x2="${W}" y2="${H0 + i * rh - 4}" stroke="#ccc"/>${cell(8, H0 + i * rh + 14, T(l), 1)}${data.map((d, j) => cell(230 + j * 250, H0 + i * rh + 14, d?.id && !d.hidden ? f(d) : '—')).join('')}`).join('')}</svg>`;
    }
    ext.cmp36 = {toggleHtml, sidebar, render};
})();
