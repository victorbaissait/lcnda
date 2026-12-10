/* LCNDA — 🧰 Données → les données ouvertes de l'Insee (serveur : lib/insee_donnees.php ; Licence Ouverte 2.0, « Source : Insee »).
 *  · 👶 Prénoms de France, un par un : la liste de tous les prénoms du pack « Prénoms d'ici et d'ailleurs » (total des naissances,
 *    rang, année record, départements où il fut le plus donné) ; 📅 « en l'an X » donne le nombre et le rang de cette année-là ;
 *    un clic ouvre la courbe déjà là (heritage-prenoms-pays.js). La page du serveur ne renvoie qu'une page de lignes : rapide.
 *  · 🏛 Historique des communes depuis 1943 (Code officiel géographique) : chercher une commune par son nom d'aujourd'hui ou
 *    d'avant → ses noms, chaque fusion, commune nouvelle, rétablissement, changement de code, et la commune d'aujourd'hui.
 *    (Le même fichier sert déjà au choix des lieux, « anc. « … » », et au contrôle « commune qui n'existait pas » : lib/commune_histoire.php.)
 *  · 👶⚰️ Naissances et décès par commune (2008 → 2025) : courbe + tableau.  · ⏳ Espérance de vie par département (depuis 1975).
 *  · 🔤 Noms de famille : le fichier de l'Insee existe (1891 → 2000) mais n'est pas dans l'app : un lien ↗ seulement.
 *  · Fiche d'un village : une ligne « 🏛 Son histoire depuis 1943 · 👶⚰️ Naissances et décès » (rangée dans « Organiser la fiche »).
 * Tout est lu sur l'ordinateur (fichiers livrés, pack installé) : rien ne part sur Internet ; seuls les liens ↗ ouvrent une page.
 * Lecture seule, marche en consultation. Essai : tests/test-insee-donnees.js
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const nf = (n, d = 0) => (n == null || n === '' || !Number.isFinite(Number(n)) ? '—' : Number(n).toLocaleString('fr-FR', {maximumFractionDigits: d, minimumFractionDigits: d}));
    const api = (a, q) => A().api(a, q);
    const toast = (m, k) => A().toast?.(m, k);
    const LIC = 'Licence Ouverte 2.0 (Etalab)', LIC_URL = 'https://www.insee.fr/fr/information/2008466';
    const U = {prenoms: 'https://www.insee.fr/fr/statistiques/8205621', cog: 'https://www.insee.fr/fr/information/8740222', ec: 'https://www.insee.fr/fr/statistiques/1893255',
        ecd: 'https://www.insee.fr/fr/statistiques/1893253', ev: 'https://www.insee.fr/fr/statistiques/8999023', noms: 'https://www.insee.fr/fr/statistiques/3536630'};
    const link = (u, txt) => (u ? `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(txt)} ↗</a>` : '');
    const srcHtml = s => `<p class="ins-src"><small>${esc(T('Source : Insee'))} — ${esc(String(s.nom || '').replace(/^Insee(,| —)\s*/, ''))}${s.date ? ` (${esc(s.date)})` : ''} · ${link(s.url, T('le jeu de données'))}${s.url_deces ? ` · ${link(s.url_deces, T('les décès'))}` : ''} · ${link(s.licence_url || LIC_URL, s.licence || LIC)}${s.search ? ` · ${link(s.search, T('chercher sur le site de l’Insee'))}` : ''}${s.note ? `<br>${esc(T(s.note))}` : ''}</small></p>`;

    /* ═════════════ une fenêtre (Fermer seulement : rien n'est modifié) ═════════════ */
    function box(eyebrow, title, body) {
        const d = document.createElement('dialog'); d.className = 'modal modal-l ins-dialog';
        d.innerHTML = `<form method="dialog"><div class="modal-head"><div><span class="eyebrow">${esc(eyebrow)}</span><h2>${esc(title)}</h2></div><button class="icon-button" aria-label="${esc(T('Fermer'))}">×</button></div><div class="ins-body">${body}</div><div class="modal-actions"><span class="spacer"></span><button class="button secondary">${esc(T('Fermer'))}</button></div></form>`;
        document.body.appendChild(d); d.addEventListener('close', () => d.remove()); d.showModal();
        return d;
    }
    const COLORS = ['var(--ppx-c2, #2a6fdb)', 'var(--ppx-c1, #cc4700)', 'var(--ppx-c3, #2e8b57)', 'var(--ppx-c4, #8e44ad)'];
    /** courbes : series = [{label, points: [[année, valeur]…], dash}] */
    function chart(series, label, fmtY = v => nf(v)) {
        const all = series.flatMap(s => s.points.filter(p => p[1] != null)); if (!all.length) return '';
        const W = 640, H = 230, L = 46, R = 12, Tp = 12, B = 26;
        const x0 = Math.min(...all.map(p => p[0])), x1 = Math.max(...all.map(p => p[0]));
        let y0 = Math.min(...all.map(p => p[1])), y1 = Math.max(...all.map(p => p[1]));
        if (y0 >= 0 && y0 / Math.max(1, y1) < 0.6) y0 = 0; if (y1 === y0) y1 = y0 + 1;
        const step = [0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000].find(s => (y1 - y0) / s <= 5) || 20000;
        y0 = Math.floor(y0 / step) * step;
        const x = v => L + (v - x0) / Math.max(1, x1 - x0) * (W - L - R), y = v => Tp + (1 - (v - y0) / (y1 - y0)) * (H - Tp - B);
        let g = '';
        for (let v = y0; v <= y1 + 1e-9; v += step) g += `<line x1="${L}" x2="${W - R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" class="ppx-grid"/><text x="${L - 6}" y="${(y(v) + 4).toFixed(1)}" text-anchor="end" class="ppx-ax">${esc(fmtY(v))}</text>`;
        const dec = x1 - x0 > 30 ? 10 : x1 - x0 > 12 ? 5 : 2;
        for (let v = Math.ceil(x0 / dec) * dec; v <= x1; v += dec) g += `<text x="${x(v).toFixed(1)}" y="${H - 8}" text-anchor="middle" class="ppx-ax">${v}</text>`;
        series.forEach((s, i) => {
            const pts = s.points.filter(p => p[1] != null);
            g += `<polyline points="${pts.map(p => `${x(p[0]).toFixed(1)},${y(p[1]).toFixed(1)}`).join(' ')}" fill="none" stroke="${COLORS[i % 4]}" stroke-width="${s.dash ? 1.5 : 2.2}"${s.dash ? ' stroke-dasharray="5 3"' : ''}/>`;
            if (pts.length < 30) pts.forEach(p => { g += `<circle cx="${x(p[0]).toFixed(1)}" cy="${y(p[1]).toFixed(1)}" r="2.6" fill="${COLORS[i % 4]}"><title>${esc(`${s.label}, ${p[0]} : ${fmtY(p[1])}`)}</title></circle>`; });
        });
        const legend = `<ul class="ppx-legend ins-legend">${series.map((s, i) => `<li><span class="ppx-key" style="background:${COLORS[i % 4]}${s.dash ? ';opacity:.6' : ''}"></span>${esc(s.label)}</li>`).join('')}</ul>`;
        return `<svg class="ppx-chart ins-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">${g}</svg>${legend}`;
    }
    const table = (heads, rows) => `<div class="data-table-wrap ins-table"><table class="data-table"><thead><tr>${heads.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((c, i) => `<td${i ? ' class="num"' : ''}>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    const dateFr = iso => { const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/); if (!m) return ''; return m[2] === '01' && m[3] === '01' ? T('1er janvier {y}', {y: m[1]}) : `${m[3]}/${m[2]}/${m[1]}`; };

    /* ═════════════ 🏛 l'histoire d'une commune ═════════════ */
    async function openCommune(q) {
        let d; try { d = await api('insee_cog_history', q); } catch (e) { return toast(e.message, 'error'); }
        if (!d.found) {
            if (d.choices?.length) {
                const b = box('🏛 ' + T('HISTORIQUE DES COMMUNES'), T('Plusieurs communes portent ce nom'), `<ul class="ins-choices">${d.choices.map(c => `<li><button type="button" class="link-button" data-ins-commune="${esc(c.code)}">${esc(c.name)} (${esc(c.dep)}) — ${esc(c.code)}</button>${c.to ? ` <small>${esc(T('jusqu’en {y}', {y: c.to.slice(0, 4)}))}</small>` : ''}</li>`).join('')}</ul>`);
                return b;
            }
            return toast(T('Commune introuvable dans l’historique des communes (depuis 1943).'), 'error');
        }
        const nowLine = d.now.same ? T('C’est une commune d’aujourd’hui.') : T('Aujourd’hui : {name} (code {code}).', {name: d.now.name, code: d.now.code});
        const names = d.names.map(n => `<li><b>${esc(n.name)}</b> — ${n.from <= '1943-01-01' ? esc(T('déjà en 1943')) : esc(T('depuis le {d}', {d: dateFr(n.from)}))}${n.to ? ` → ${esc(T('jusqu’au {d}', {d: dateFr(n.to)}))}` : ` → ${esc(T('aujourd’hui'))}`}</li>`).join('');
        const who = p => `${esc(p.name)} <small>(${esc(T(p.type_label))}, ${esc(p.code)})</small>`;
        const evs = d.events.map(e => `<li class="ins-ev ins-ev-${esc(e.side)}"><span class="ins-date">${esc(dateFr(e.date))}</span><span class="ins-what"><b>${esc(T(e.label))}</b><br>${who(e.av)} → ${who(e.ap)}${e.ap.code !== d.code ? ` <button type="button" class="link-button" data-ins-commune="${esc(e.ap.code)}">${esc(T('voir'))}</button>` : e.av.code !== d.code ? ` <button type="button" class="link-button" data-ins-commune="${esc(e.av.code)}">${esc(T('voir'))}</button>` : ''}</span></li>`).join('');
        const body = `<p class="ins-now">${esc(nowLine)}${!d.now.same && d.now.code !== d.code ? ` <button type="button" class="link-button" data-ins-commune="${esc(d.now.code)}">${esc(T('voir son histoire'))}</button>` : ''}</p>
            <h3>${esc(T('Ses noms'))}</h3><ul class="ins-names">${names}</ul>
            <h3>${esc(T('Ce qui lui est arrivé'))}</h3>${evs ? `<ol class="ins-timeline">${evs}</ol>` : `<p>${esc(T('Aucun changement depuis 1943.'))}</p>`}
            ${d.ec ? `<p><button type="button" class="button secondary" data-ins-ec="${esc(d.code)}">👶⚰️ ${esc(T('Naissances et décès (2008 → 2025)'))}</button></p>` : ''}
            ${srcHtml(d.source)}`;
        return box('🏛 ' + T('HISTORIQUE DES COMMUNES'), `${d.names[d.names.length - 1].name} (${d.code})`, body);
    }

    /* ═════════════ 👶⚰️ naissances et décès d'une commune ═════════════ */
    async function openEtatCivil(code) {
        let d; try { d = await api('insee_ec_commune', {code}); } catch (e) { return toast(e.message, 'error'); }
        if (!d.found) return toast(T('Pas de chiffres pour cette commune.'), 'error');
        const pts = arr => d.years.map((y, i) => [y, arr?.[i] ?? null]);
        const rows = d.years.map((y, i) => [String(y), nf(d.naissances?.[i]), nf(d.deces?.[i]), d.naissances?.[i] != null && d.deces?.[i] != null ? nf(d.naissances[i] - d.deces[i]) : '—']).reverse();
        const body = `${d.moved ? `<p class="ins-note">${esc(T('{old} n’existe plus : chiffres de la commune d’aujourd’hui, {name}.', {old: d.asked, name: d.moved.name}))}</p>` : ''}
            <p class="ppx-sub">${esc(T('Naissances (domicile de la mère) et décès (domicile de la personne), chaque année.'))}</p>
            ${chart([{label: T('Naissances'), points: pts(d.naissances)}, {label: T('Décès'), points: pts(d.deces)}], T('Naissances et décès par année'))}
            ${table([T('Année'), T('Naissances'), T('Décès'), T('Solde')], rows)}${srcHtml(d.source)}`;
        return box('👶⚰️ ' + T('NAISSANCES ET DÉCÈS'), `${d.name} (${d.code})`, body);
    }

    /* ═════════════ ⏳ espérance de vie d'un département ═════════════ */
    async function openEv(code) {
        let d; try { d = await api('insee_ev_dep', {code}); } catch (e) { return toast(e.message, 'error'); }
        if (!d.found) return toast(T('Pas de chiffres pour ce département.'), 'error');
        const yr = v => `${nf(v, 1)} ${T('ans')}`;
        const body = `<p class="ppx-sub">${esc(T('Espérance de vie à la naissance, en années (la dernière année est provisoire).'))}</p>
            ${chart([{label: T('Femmes'), points: d.rows.map(r => [r[0], r[3]])}, {label: T('Hommes'), points: d.rows.map(r => [r[0], r[4]])},
                {label: T('Femmes, France'), points: d.france.map(r => [r[0], r[1]]), dash: true}, {label: T('Hommes, France'), points: d.france.map(r => [r[0], r[2]]), dash: true}], T('Espérance de vie par année'), v => nf(v))}
            ${table([T('Année'), T('Femmes'), T('Hommes'), T('Décès'), T('Mortalité (‰)')], d.rows.slice().reverse().map(r => [String(r[0]), yr(r[3]), yr(r[4]), nf(r[1]), nf(r[2], 1)]))}${srcHtml(d.source)}`;
        return box('⏳ ' + T('ESPÉRANCE DE VIE'), `${d.name} (${d.code})`, body);
    }

    /* ═════════════ 🔤 noms de famille : pas intégrés, un lien ═════════════ */
    function openNoms() {
        return box('🔤 ' + T('NOMS DE FAMILLE'), T('Noms de famille (Insee, 1891 → 2000)'), `<p>${esc(T('L’Insee publie un « Fichier des noms » : les noms de famille des personnes nées en France, par décennie de naissance (1891 → 2000), en France et par département, pour les noms donnés au moins 30 fois. Il est sur insee.fr, sous la Licence Ouverte 2.0 du site.'))}</p>
            <p>${esc(T('Il n’est pas encore dans l’app : rien n’est montré ici, seulement le lien. Le fichier ne contient pas ta famille : seulement des nombres de naissances par nom.'))}</p>
            <p>${link(U.noms, T('Fichier des noms (Insee, mai 2018)'))} · ${link(LIC_URL, LIC)}</p>`);
    }

    document.addEventListener('click', e => {
        const c = e.target.closest?.('[data-ins-commune]'); if (c) { e.preventDefault(); c.closest('dialog')?.close(); openCommune({code: c.dataset.insCommune}); return; }
        const b = e.target.closest?.('[data-ins-ec]'); if (b) { e.preventDefault(); b.closest('dialog')?.close(); openEtatCivil(b.dataset.insEc); }
    });

    /* ═════════════ les listes de 🧰 Données (moteur : app-listes-donnees.js) ═════════════ */
    const ldQuery = src => async query => { const r = await api('ld_query', {src, query: JSON.stringify(query || {})}); return {rows: r.rows || [], total: r.total || 0, more: !!r.more}; };
    const ldFacet = src => async (key, query) => (await api('ld_facet', {src, key, query: JSON.stringify(query || {})})).values || [];
    let st = null, stAt = 0;
    const installed = async src => { if (!st || Date.now() - stAt > 15000) { stAt = Date.now(); const p = st = api('ld_status').catch(e => { if (st === p) st = null; throw e; }); } const r = await st; if (r.errors?.[src]) throw new Error(r.errors[src]); return !!r.installed?.[src]; };
    const pack = (src, o) => ({...o, query: ldQuery(src), facet: ldFacet(src), installed: () => installed(src)});
    const DEPS = ['01', '02', '03', '04', '05', '06', '07', '08', '09', ...Array.from({length: 86}, (_, i) => String(i + 10)).filter(c => c !== '20'), '2A', '2B', '971', '972', '973', '974', '976'];
    (ext.dataLists = ext.dataLists || []).push(
        pack('insee_prenoms', {id: 'insee_prenoms', icon: '👶', label: 'Prénoms de France, un par un (Insee)', group: 'La personne', theme: 'noms', source: 'Insee, Fichier des prénoms (Licence Ouverte 2.0)', sourceUrl: U.prenoms,
            fields: [{key: 'name', label: 'Prénom', type: 'text'}, {key: 'sex', label: 'Sexe', type: 'enum', values: ['fille', 'garçon']}, {key: 'total', label: 'Naissances (toutes années)', type: 'number'},
                {key: 'rank', label: 'Rang (toutes années)', type: 'number'}, {key: 'n_year', label: 'Naissances l’année choisie', type: 'number'}, {key: 'rank_year', label: 'Rang l’année choisie', type: 'number'},
                {key: 'peak', label: 'Année record', type: 'year'}, {key: 'peak_n', label: 'Naissances l’année record', type: 'number'}, {key: 'first', label: 'Première année', type: 'year'}, {key: 'last', label: 'Dernière année', type: 'year'},
                {key: 'deps', label: 'Départements où il fut le plus donné', type: 'text'}, {key: 'dep1', label: 'Premier département', type: 'enum'}],
            hideCols: ['peak_n', 'first', 'last', 'dep1'], defaultSort: ['total', 'desc'], cards: true,
            period: r => [r.first, r.last],
            painted: () => { const pg = document.querySelector('#workspace .ld-page') || document.querySelector('.ld-page'), res = pg?.querySelector('[data-ld-results]'); if (res && !pg.querySelector('.ins-hint')) res.insertAdjacentHTML('beforebegin', `<p class="ins-hint"><small>${esc(T('📅 Période → « en l’an » : le nombre de naissances et le rang de cette année-là. Un clic sur un prénom : sa courbe.'))}</small></p>`); },
            install: host => (ext.prenomsPays?.panel && host ? ext.prenomsPays.panel(host) : toast(T('Installe le pack depuis Statistiques → Prénoms.'))),
            open: r => ext.prenomsPays?.openCurve?.({name: r.name, key: String(r.name || '').toUpperCase(), sex: r.sex === 'garçon' ? 1 : 2, zones: String(r.zones || '').split(',').map(Number).filter(Boolean), year: r.year || r.peak})}),
        pack('insee_cog', {id: 'insee_cog', icon: '🏛', label: 'Historique des communes depuis 1943 (Insee, COG)', group: 'Le lieu', theme: 'lieux', source: 'Insee, Code officiel géographique 2026 (Licence Ouverte 2.0)', sourceUrl: U.cog,
            fields: [{key: 'name', label: 'Nom de la commune', type: 'place'}, {key: 'status', label: 'Ce nom est', type: 'enum', values: ['commune d’aujourd’hui', 'ancien nom', 'ancienne commune']},
                {key: 'from', label: 'Depuis', type: 'year'}, {key: 'to', label: 'Jusqu’en', type: 'year'}, {key: 'now', label: 'Commune d’aujourd’hui', type: 'text'}, {key: 'code', label: 'Code Insee', type: 'text'},
                {key: 'dep', label: 'Département', type: 'enum', values: DEPS}, {key: 'events', label: 'Changements', type: 'number'}],
            period: r => [r.from, r.to ?? new Date().getFullYear()], geo: r => (r.lat != null ? [r.lat, r.lon] : null), open: r => openCommune({code: r.code})}),
        pack('insee_ec', {id: 'insee_ec', icon: '👶', label: 'Naissances et décès par commune, 2008 → 2025 (Insee)', group: 'Le lieu', theme: 'lieux', source: 'Insee, état civil (Licence Ouverte 2.0)', sourceUrl: U.ec,
            fields: [{key: 'commune', label: 'Commune', type: 'place'}, {key: 'code', label: 'Code Insee', type: 'text'}, {key: 'dep', label: 'Département', type: 'enum', values: DEPS},
                {key: 'n_last', label: 'Naissances en 2025', type: 'number'}, {key: 'd_last', label: 'Décès en 2025', type: 'number'}, {key: 'n_total', label: 'Naissances 2008 → 2025', type: 'number'},
                {key: 'd_total', label: 'Décès 2008 → 2025', type: 'number'}, {key: 'solde', label: 'Solde naturel 2008 → 2025', type: 'number'}],
            geo: r => (r.lat != null ? [r.lat, r.lon] : null), open: r => openEtatCivil(r.code)}),
        pack('insee_ev', {id: 'insee_ev', icon: '⏳', label: 'Espérance de vie par département, depuis 1975 (Insee)', group: 'Le monde', theme: 'prix', source: 'Insee, DEP4 (Licence Ouverte 2.0)', sourceUrl: U.ev,
            fields: [{key: 'dep', label: 'Département', type: 'enum'}, {key: 'code', label: 'Code', type: 'text'}, {key: 'year', label: 'Année', type: 'year'}, {key: 'ev_f', label: 'Femmes', unit: 'années', type: 'number'},
                {key: 'ev_h', label: 'Hommes', unit: 'années', type: 'number'}, {key: 'ecart', label: 'Écart femmes − hommes', type: 'number'}, {key: 'deces', label: 'Décès', type: 'number'}, {key: 'taux', label: 'Mortalité (‰)', type: 'number'}],
            period: r => [r.year, r.year], defaultSort: ['year', 'desc'], open: r => openEv(r.code)}),
        {id: 'link_insee_noms', icon: '🔤', label: 'Noms de famille (Insee, 1891 → 2000) : lien seulement', group: 'La personne', theme: 'noms', online: true, source: 'Insee, Fichier des noms (Licence Ouverte 2.0)', sourceUrl: U.noms, link: () => openNoms()});

    /* ═════════════ la fiche d'un village : une ligne ═════════════ */
    (ext.villageSectionDefs = ext.villageSectionDefs || []).push({id: 'ins_place', host: '[data-ins-host]', icon: '🏛', label: 'Histoire de la commune (Insee)', group: 'Données téléchargées'});
    function decorate() {
        const v = document.querySelector('#workspace .h-village:not([data-ins])'); if (!v) return;
        v.dataset.ins = '1';
        const head = v.querySelector('.page-header p, header p')?.textContent || '';
        const code = (head.match(/INSEE\s+(\d[\dAB]\d{3})/) || [])[1]; if (!code) return;
        const anchor = v.querySelector('.h-village-stats');
        const html = `<p class="ins-village" data-ins-host><span aria-hidden="true">🏛</span> <button type="button" class="link-button" data-ins-commune="${esc(code)}">${esc(T('Son histoire depuis 1943'))}</button> · <button type="button" class="link-button" data-ins-ec="${esc(code)}">👶⚰️ ${esc(T('Naissances et décès'))}</button> <small>${esc(T('Source : Insee'))}</small></p>`;
        if (anchor) anchor.insertAdjacentHTML('afterend', html); else v.insertAdjacentHTML('beforeend', html);
    }
    let pending = 0;
    new MutationObserver(() => { if (pending) return; pending = requestAnimationFrame(() => { pending = 0; try { decorate(); } catch (e) { console.error(e); } }); }).observe(document.documentElement, {childList: true, subtree: true});

    ext.inseeDonnees = {openCommune, openEtatCivil, openEv, openNoms};
})();
