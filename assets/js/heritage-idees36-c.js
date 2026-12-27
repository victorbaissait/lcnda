/* LCNDA — 💡 Idées par onglet (docs/design/idees-par-onglet.html), lot « c », 1/2 : Animaux, Suivi, Documents, Catalogue, Diagrammes.
 *  - 📝 n° 6 La feuille pour qui garde l'animal : sur la fiche d'un animal, « 🖨 » devient un petit menu (« La fiche entière » ·
 *    « 📝 Feuille de garde ») ; la feuille reprend les champs déjà remplis (Alimentation, Allergies, Santé, rappels à venir, Habitudes,
 *    Caractère, Vétérinaire), modifiables pour cette impression seulement (rien n'est enregistré), « Pour me joindre » à écrire à la main.
 *  - 🐦 n° 7 Les premières arrivées de l'année : un bloc du Suivi des animaux (sv_arrivals) — la date de la première observation de chaque
 *    espèce, année après année, une petite courbe, et « N jours plus tôt / plus tard qu'en … ».
 *  - 🎯 n° 8 La visite commentée d'un document : des zones posées sur l'image (une phrase chacune), puis ▶ : la vue zoome d'une zone à
 *    l'autre (lib/idees36_c.php, table doc_tours). En consultation : on regarde, on ne change rien.
 *  - 📅 n° 9 Dater une œuvre sans date : une fourchette proposée d'après les œuvres datées qui lui ressemblent (technique, dimensions,
 *    signature, lieu peint, série), avec la liste ; « Noter » écrit « entre … et … » (↶ Annuler), jamais tout seul.
 *  - 🔀 n° 10 Avant / après entre deux versions figées : deux diagrammes 📌 figés de la même sorte ; ce qui est apparu en vert, ce qui a
 *    disparu barré (prolonge « ↔ Deux diagrammes à curseur » de heritage-diagram-plus25.js, qui ne calcule rien).
 * Branché par de petits crochets : heritage-onglets-documents.js (ext.docTour), app-diagrammes-onglet.js (ext.diagDiff) ; le reste
 * s'accroche tout seul (ext.dashboard, ext.catPlus.afterItem, le clic sur [data-print-person]). Essais : tests/test-idees36-c.js.
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    for (const k of ['dashboard', 'dashboardConfig']) ext[k] = ext[k] || {};
    const A = () => window.LCNDA_APP, UI = () => window.LCNDA_UI || {}, ART = () => window.LCNDA_ART;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const kiosk = () => document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST;
    const toast = (m, k) => A()?.toast?.(m, k);
    const undoToast = (m, o) => (A()?.undoToast ? A().undoToast(m, o) : toast(m));
    const fold = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
    const base = () => location.href.replace(/[#?].*$/, '').replace(/[^/]*$/, '');
    const I36 = ext.idees36c = ext.idees36c || {};

    /** 📐 une image SVG dans l'atelier de mise en page (l'aide commune des Trésors : heritage-tresors.js, T.toLayout) */
    I36.toLayout = async (name, svg, title = '') => {
        const T = ext.tresors?.T;
        if (!T?.toLayout || !ext.layoutKit) { toast(i18n('L’atelier de mise en page n’est pas disponible ici.'), 'error'); return false; }
        const m = String(svg).match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/), w = 210, h = m ? Math.max(60, Math.min(297, Math.round(210 * Number(m[2]) / Number(m[1])))) : 297;
        return T.toLayout(name, 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg), {w, h, title});
    };
    I36.layoutBtn = attr => `<button type="button" class="button small secondary" ${attr}>📐 ${esc(i18n('Améliorer dans l’atelier de mise en page'))}</button>`;
    /** du texte qui passe à la ligne dans un SVG (pour l'atelier) */
    const svgLines = (txt, max = 70) => { const out = []; String(txt || '').split(/\n+/).forEach(par => { let line = ''; par.split(/\s+/).forEach(w => { if ((line + ' ' + w).trim().length > max) { out.push(line); line = w; } else line = (line + ' ' + w).trim(); }); if (line) out.push(line); }); return out; };

    /* ═════════ 📝 n° 6 La feuille pour qui garde l'animal ═════════ */
    let bypass = false;
    const SECS = [['food', '🍽', 'Repas'], ['allergies', '⚠️', 'Allergies, intolérances'], ['care', '💊', 'Soins en cours'], ['habits', '🎾', 'Habitudes'], ['fears', '⚡', 'Peurs'], ['character', '🐾', SENS('Caractère', 'temperament')], ['vet', '🩺', 'Vétérinaire']];
    I36.careData = detail => {
        const a = detail?.heritage?.animal || {}, d = a.data || {};
        const soon = (d.vaccines || []).filter(v => v.next && /^\d{4}-\d{2}-\d{2}/.test(String(v.next)) && String(v.next) >= today()).map(v => i18n('{what} : prochain le {date}', {what: v.vaccine || i18n('Traitement'), date: new Date(String(v.next).slice(0, 10) + 'T12:00:00').toLocaleDateString(window.LCNDA_I18N?.locale?.() || 'fr-FR')}));
        const name = detail?.person?.first_name || a.title || d.name || '';
        return {name, species: d.species || '', photo: a.media?.[0]?.filename || '',
            food: d.food || '', allergies: d.allergies || '', care: [d.medical || '', ...soon].filter(Boolean).join('\n'), habits: d.habits || '', fears: '', character: d.character || '', vet: [d.vet, d.insurance && i18n('Assurance : {x}', {x: d.insurance})].filter(Boolean).join('\n')};
    };
    I36.careHtml = (c, keep) => {
        const secs = SECS.filter(([k]) => keep[k] && String(c[k] || '').trim());
        return `<!doctype html><html lang="${esc(window.LCNDA_I18N?.lang || 'fr')}"><head><meta charset="utf-8"><title>${esc(i18n('Pour garder {nm}', {nm: c.name}))}</title><base href="${esc(base())}"><style>
            @page{size:A4;margin:14mm}body{font:13px/1.45 system-ui,sans-serif;color:#111;margin:0}h1{font-size:24px;margin:0 0 4px}.sub{color:#555;margin:0 0 12px}
            .hd{display:flex;gap:14px;align-items:center;border:2px solid #000;padding:10px;margin-bottom:12px}.hd img{width:90px;height:90px;object-fit:cover;border:1px solid #000}
            .s{border:1px solid #000;padding:8px 10px;margin:0 0 8px;break-inside:avoid}.s h2{font-size:14px;margin:0 0 4px}.s p{margin:0;white-space:pre-wrap}
            .ph .l{border-bottom:1px solid #999;height:26px}</style></head><body>
            <div class="hd">${c.photo ? `<img src="media/${encodeURIComponent(c.photo)}" alt="">` : ''}<div><h1>${esc(ext.speciesIcon ? ext.speciesIcon(c.species) : '🐾')} ${esc(i18n('Pour garder {nm}', {nm: c.name}))}</h1><p class="sub">${esc(i18n('Merci de t’en occuper ! Tout ce qu’il faut savoir est ici.'))}</p></div></div>
            ${secs.map(([k, ic, lab]) => `<div class="s"><h2>${ic} ${esc(i18n(lab))}</h2><p>${esc(c[k])}</p></div>`).join('')}
            <div class="s ph"><h2>📞 ${esc(i18n('Pour me joindre'))}</h2>${'<div class="l"></div>'.repeat(3)}</div></body></html>`;
    };
    const careSvg = (c, keep) => {
        const secs = SECS.filter(([k]) => keep[k] && String(c[k] || '').trim()); let y = 70; const parts = [];
        secs.forEach(([k, ic, lab]) => { const ls = svgLines(c[k], 78); parts.push(`<text x="40" y="${y}" font-size="17" font-weight="700">${esc(ic + ' ' + i18n(lab))}</text>`); y += 22; ls.forEach(l => { parts.push(`<text x="40" y="${y}" font-size="15">${esc(l)}</text>`); y += 20; }); y += 14; });
        parts.push(`<text x="40" y="${y}" font-size="17" font-weight="700">📞 ${esc(i18n('Pour me joindre'))}</text>`); y += 34; for (let i = 0; i < 3; i++) { parts.push(`<line x1="40" x2="760" y1="${y}" y2="${y}" stroke="#999"/>`); y += 30; }
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 ${y + 20}" font-family="system-ui,sans-serif"><rect width="800" height="${y + 20}" fill="#fff"/><text x="40" y="44" font-size="26" font-weight="700">${esc(i18n('Pour garder {nm}', {nm: c.name}))}</text>${parts.join('')}</svg>`;
    };
    I36.openCareSheet = detail => {
        const c = I36.careData(detail), od = ext.openDialog; if (!od) return;
        const row = ([k, ic, lab]) => `<label class="i36-care-row"><span class="i36-care-head"><input type="checkbox" data-i36-keep="${k}" ${String(c[k] || '').trim() || k === 'fears' ? 'checked' : ''}> ${ic} ${esc(i18n(lab))}</span><textarea name="${k}" rows="2" maxlength="1200" placeholder="${esc(k === 'fears' ? i18n('L’orage, l’aspirateur… et ce qui le rassure') : i18n('Rien d’écrit sur la fiche'))}">${esc(c[k])}</textarea></label>`;
        const read = dlg => { const v = {...c}, keep = {}; SECS.forEach(([k]) => { v[k] = dlg.querySelector(`[name="${k}"]`)?.value || ''; keep[k] = !!dlg.querySelector(`[data-i36-keep="${k}"]`)?.checked; }); return {v, keep}; };
        od({eyebrow: i18n('📝 FEUILLE DE GARDE'), title: i18n('Pour garder {nm}', {nm: c.name}), wide: true, submitLabel: i18n('🖨 Imprimer…'),
            body: `<div class="i36-care" data-i36-care><p class="muted">${esc(i18n('Une page à laisser au voisin ou à la famille pendant les vacances. Tout vient de la fiche ; ce que tu changes ici sert à cette feuille seulement (rien n’est enregistré). « Pour me joindre » s’écrit à la main.'))}</p>
                <div class="i36-care-grid">${SECS.map(row).join('')}</div><p>${I36.layoutBtn('data-i36-care-layout')}</p></div>`,
            onOpen: dlg => dlg.querySelector('[data-i36-care-layout]')?.addEventListener('click', () => { const {v, keep} = read(dlg); I36.toLayout(i18n('Pour garder {nm}', {nm: c.name}), careSvg(v, keep)); }),
            onSubmit: form => { const {v, keep} = read(form.closest('dialog')); UI().printDocument?.(I36.careHtml(v, keep), {key: 'idees36-garde', title: i18n('Pour garder {nm}', {nm: c.name})}); }});
    };
    document.addEventListener('click', e => {
        const b = e.target.closest?.('[data-print-person]'); if (!b || bypass) return;
        const st = A()?.state, det = st?.currentPerson;
        if (st?.currentPersonKind !== 'animal' || !det?.heritage?.animal || Number(det.person?.id) !== Number(b.dataset.printPerson)) return;
        e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
        UI().menuAt?.(b, [{icon: '🖨', label: i18n('La fiche entière'), run: () => { bypass = true; try { b.click(); } finally { bypass = false; } }},
            {icon: '📝', label: i18n('Feuille de garde'), help: i18n('Repas, soins, habitudes, vétérinaire : pour qui le garde'), run: () => I36.openCareSheet(det)}], {title: i18n('🖨 Imprimer')});
    }, true);

    /* ═════════ 🐦 n° 7 Les premières arrivées de l'année (bloc du Suivi) ═════════ */
    const doy = iso => { const d = new Date(iso.slice(0, 10) + 'T12:00:00'), y0 = new Date(iso.slice(0, 4) + '-01-01T12:00:00'); return Math.round((d - y0) / 864e5) + 1; };
    const shortDay = iso => new Date(iso.slice(0, 10) + 'T12:00:00').toLocaleDateString(window.LCNDA_I18N?.locale?.() || 'fr-FR', {day: 'numeric', month: 'short'});
    /** {species, years: {2024: '2024-03-25'…}} trié par nombre d'années */
    I36.arrivals = D => {
        const an = new Map((D?.animals || []).map(a => [a.id, a])), by = new Map();
        (D?.observations || []).forEach(o => {
            if (!o.pet_id || !/^\d{4}-\d{2}-\d{2}/.test(o.iso || '')) return;
            const a = an.get(o.pet_id); if (!a) return;
            const sp = String(a.taxon || ext.speciesLabel?.(a.species) || a.species || '').trim(); if (!sp) return;
            const y = o.iso.slice(0, 4), m = by.get(sp) || {species: sp, icon: ext.speciesIcon ? ext.speciesIcon(a.species) : '🐾', years: {}};
            if (!m.years[y] || o.iso.slice(0, 10) < m.years[y]) m.years[y] = o.iso.slice(0, 10); by.set(sp, m);
        });
        return [...by.values()].sort((a, b) => Object.keys(b.years).length - Object.keys(a.years).length || a.species.localeCompare(b.species, 'fr'));
    };
    /** « 14 jours plus tôt qu'en 2023 » : la dernière année comparée à la plus ancienne des années montrées */
    I36.arrivalTrend = (r, years) => {
        const ys = years.filter(y => r.years[y]); if (ys.length < 2) return null;
        const a = ys[0], b = ys[ys.length - 1], d = doy(r.years[b]) - doy(r.years[a]);
        return {from: a, to: b, days: d};
    };
    const spark = (r, years) => {
        const pts = years.map((y, i) => (r.years[y] ? [i, doy(r.years[y])] : null)).filter(Boolean); if (pts.length < 2) return '';
        const lo = Math.min(...pts.map(p => p[1])), hi = Math.max(...pts.map(p => p[1])), W = 90, H = 26, X = i => 4 + i * (W - 8) / Math.max(1, years.length - 1), Y = v => 4 + (hi === lo ? (H - 8) / 2 : (v - lo) / (hi - lo) * (H - 8));
        return `<svg class="i36-spark" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(i18n('Courbe des dates d’arrivée (plus haut : plus tôt)'))}"><polyline fill="none" stroke="currentColor" stroke-width="2" points="${pts.map(p => `${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join(' ')}"/>${pts.map(p => `<circle cx="${X(p[0]).toFixed(1)}" cy="${Y(p[1]).toFixed(1)}" r="2.5" fill="currentColor"/>`).join('')}</svg>`;
    };
    const trendText = (r, t) => !t ? '' : t.days === 0 ? i18n('{sp} : le même jour qu’en {y}.', {sp: r.species, y: t.from}) : i18n(t.days < 0 ? '{sp} : {n} jours plus tôt qu’en {y}.' : '{sp} : {n} jours plus tard qu’en {y}.', {sp: r.species, n: String(Math.abs(t.days)), y: t.from});
    I36.arrivalsSvg = (rows, years) => {
        const W = 760, H = 360, L = 60, R = 170, Tp = 40, B = 40, all = rows.flatMap(r => years.filter(y => r.years[y]).map(y => doy(r.years[y]))); if (!all.length) return '';
        const lo = Math.min(...all) - 3, hi = Math.max(...all) + 3, X = i => L + i * (W - L - R) / Math.max(1, years.length - 1), Y = v => Tp + (v - lo) / Math.max(1, hi - lo) * (H - Tp - B);
        const COL = ['#0066cc', '#d14d28', '#1a8a3a', '#8f6bd9', '#c79a00', '#00838f'];
        const lines = rows.slice(0, 6).map((r, k) => { const pts = years.map((y, i) => (r.years[y] ? [X(i), Y(doy(r.years[y]))] : null)).filter(Boolean); const c = COL[k % COL.length];
            return `<polyline fill="none" stroke="${c}" stroke-width="3" points="${pts.map(p => p.map(v => v.toFixed(1)).join(',')).join(' ')}"/>${pts.map(p => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="4" fill="${c}"/>`).join('')}<text x="${W - R + 14}" y="${Tp + 16 + k * 22}" font-size="14" fill="${c}">● ${esc(r.species)}</text>`; }).join('');
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" font-family="system-ui,sans-serif"><rect width="${W}" height="${H}" fill="#fff"/><text x="${L}" y="24" font-size="16" font-weight="700">${esc(i18n('🐦 Les premières arrivées de l’année'))}</text>${years.map((y, i) => `<text x="${X(i).toFixed(1)}" y="${H - 14}" font-size="13" text-anchor="middle">${y}</text>`).join('')}<text x="8" y="${Tp + 4}" font-size="11">${esc(i18n('plus tôt'))}</text><text x="8" y="${H - B}" font-size="11">${esc(i18n('plus tard'))}</text>${lines}</svg>`;
    };
    let lastArr = null;
    function registerArrivals() {
        const app = A(); if (!app?.defaultDashboardBlocks) return;
        if (!app.defaultDashboardBlocks.some(x => x[0] === 'sv_arrivals')) app.defaultDashboardBlocks.push(['sv_arrivals', '🐦 Premières arrivées de l’année']);
        if (app.defaultDashboardBlockSpans) app.defaultDashboardBlockSpans.sv_arrivals = '6';
        if (app.dashboardWidgetInfo) app.dashboardWidgetInfo.sv_arrivals = 'Pour chaque espèce, la date de la première observation de l’année, année après année, et une petite courbe : ça avance ou ça recule ?';
    }
    registerArrivals(); document.addEventListener('DOMContentLoaded', registerArrivals, {once: true});
    ext.dashboard.sv_arrivals = {load: () => (ext.suivi?.overview ? ext.suivi.overview().catch(() => null) : Promise.resolve(null)), render: (index, widget, span, D) => {
        const t = String(widget?.config?.title || '').trim() || i18n('🐦 Premières arrivées de l’année'), title = A().state.module === 'dashboard' ? `🐾 ${t}` : t;
        if (!D) return A().card(index, title, '', A().empty(i18n('Le suivi n’a pas pu se charger.'), {icon: '⚠️'}), span);
        const rows = I36.arrivals(D), years = [...new Set(rows.flatMap(r => Object.keys(r.years)))].sort().slice(-4);
        lastArr = {rows, years};
        if (!rows.length) return A().card(index, title, '', A().empty(i18n('Pas encore d’observation datée : la première de chaque année s’affichera ici.'), {icon: '🐦'}), span);
        const lim = Math.max(3, Number(widget.limit) || 8), top = rows[0], tr = I36.arrivalTrend(top, years);
        const body = `<div class="data-table-wrap"><table class="data-table i36-arr" data-i36-arrivals><thead><tr><th>${esc(i18n('Espèce'))}</th>${years.map(y => `<th>${y}</th>`).join('')}<th>${esc(i18n('Courbe'))}</th></tr></thead>
            <tbody>${rows.slice(0, lim).map(r => `<tr><td>${esc(r.icon)} ${esc(r.species)}</td>${years.map(y => `<td>${r.years[y] ? esc(shortDay(r.years[y])) : '—'}</td>`).join('')}<td>${spark(r, years)}</td></tr>`).join('')}</tbody></table></div>
            ${tr ? `<p class="i36-arr-trend" data-i36-trend>${tr.days < 0 ? '⏪' : tr.days > 0 ? '⏩' : '='} ${esc(trendText(top, tr))}</p>` : ''}<p class="muted i36-small">${esc(i18n('Plus la courbe monte, plus l’espèce arrive tôt.'))}</p>`;
        return A().card(index, title, `<span class="sv-per">${esc(A().plural ? A().plural(rows.length, i18n('espèce')) : rows.length)}</span>`, body, span, I36.layoutBtn('data-i36-arr-layout'));
    }};
    document.addEventListener('click', e => { if (!e.target.closest?.('[data-i36-arr-layout]') || !lastArr) return; e.preventDefault(); const svg = I36.arrivalsSvg(lastArr.rows, lastArr.years); if (svg) I36.toLayout(i18n('Premières arrivées de l’année'), svg); });

    /* ═════════ 🎯 n° 8 La visite commentée d'un document ═════════ */
    const tourGet = id => A().api('i36c', {op: 'tour', id});
    const tourSave = (id, zones) => A().api('i36c_write', {}, {method: 'POST', body: {op: 'tour_save', id, zones}});
    ext.docTour = {mount: async (ws, d, o = {}) => {
        if (!o.isImg || !d?.id) return;
        const fig = ws.querySelector('.ong-view'); if (!fig || fig.querySelector('[data-i36-tour]')) return;
        const box = document.createElement('div'); box.className = 'i36-tour-line'; box.dataset.i36Tour = String(d.id); fig.appendChild(box);
        let r = null; try { r = await tourGet(d.id); } catch (_) { r = {zones: []}; }
        if (!box.isConnected) return;
        const n = (r.zones || []).length;
        if (o.ro && !n) { box.remove(); return; }
        box.innerHTML = `<button type="button" class="button small secondary" data-i36-tour-open>🎯 ${esc(i18n('Visite commentée'))}${n ? ` <small>· ${esc(A().plural ? A().plural(n, i18n('zone')) : n)}</small>` : ''}</button>`;
        box.querySelector('[data-i36-tour-open]').addEventListener('click', () => I36.openTour(d, o.src, r.zones || [], !!o.ro, zs => { const b = box.querySelector('small'); const t = zs.length ? ` · ${A().plural ? A().plural(zs.length, i18n('zone')) : zs.length}` : ''; if (b) b.textContent = t; else if (t) box.querySelector('button').insertAdjacentHTML('beforeend', ` <small>${esc(t)}</small>`); }));
    }};
    I36.openTour = (d, src, zones0, ro, onChange) => {
        let zones = zones0.map(z => ({...z})), at = 0, play = false, timer = 0, mode = zones.length ? 'view' : 'edit', saveT = 0;
        const dlg = document.createElement('dialog'); dlg.className = 'modal i36-tour-dlg';
        dlg.innerHTML = `<div class="modal-head"><div><span class="eyebrow">🎯 ${esc(i18n('VISITE COMMENTÉE'))}</span><h2>${esc(d.title || i18n('Document'))}</h2></div><button type="button" class="icon-button" data-i36-x aria-label="${esc(i18n('Fermer'))}">×</button></div>
            <div class="i36-tour-body"><div class="i36-tour-stage" data-i36-stage><div class="i36-tour-canvas" data-i36-canvas><img src="${esc(src)}" alt="" draggable="false" data-i36-img><div class="i36-tour-zones" data-i36-zones></div></div></div>
            <p class="i36-tour-cap" data-i36-cap aria-live="polite"></p>
            <div class="i36-tour-bar"><button type="button" class="button small secondary" data-i36-prev aria-label="${esc(i18n('Zone précédente'))}">◀</button><output data-i36-pos></output><button type="button" class="button small secondary" data-i36-next aria-label="${esc(i18n('Zone suivante'))}">▶</button>
                <button type="button" class="button small" data-i36-play>${esc(i18n('▶ Lecture'))}</button><button type="button" class="button small secondary" data-i36-all>⤢ ${esc(i18n('Tout le document'))}</button><span class="spacer"></span>
                ${ro ? '' : `<button type="button" class="button small secondary" data-i36-mode>✎ ${esc(i18n('Poser les zones'))}</button>`}</div>
            <div class="i36-tour-edit" data-i36-edit hidden><p class="muted">${esc(i18n('Glisse sur l’image pour poser une zone (la signature, la mention en marge, le nom du parrain…), puis écris sa phrase. Tout est gardé tout de suite.'))}</p><ol class="i36-tour-list" data-i36-list></ol></div></div>`;
        document.body.appendChild(dlg);
        const $ = s => dlg.querySelector(s), stage = $('[data-i36-stage]'), canvas = $('[data-i36-canvas]'), img = $('[data-i36-img]');
        const persist = () => { if (ro) return; clearTimeout(saveT); saveT = setTimeout(() => tourSave(d.id, zones).then(() => onChange?.(zones)).catch(e => toast(e.message, 'error')), 350); };
        const fit = () => { const W = stage.clientWidth, H = stage.clientHeight, iw = img.naturalWidth || 1, ih = img.naturalHeight || 1; return {W, H, iw, ih, s: Math.min(W / iw, H / ih)}; };
        const view = (z, anim = true) => {
            const f = fit(); canvas.style.width = f.iw + 'px'; canvas.style.height = f.ih + 'px'; canvas.style.transition = anim ? 'transform .9s ease' : 'none';
            let s = f.s, cx = f.iw / 2, cy = f.ih / 2;
            if (z) { s = Math.min(f.W / (z.w * f.iw), f.H / (z.h * f.ih)) * 0.82; s = Math.min(s, f.s * 8); cx = (z.x + z.w / 2) * f.iw; cy = (z.y + z.h / 2) * f.ih; }
            canvas.style.transform = `translate(${(f.W / 2 - cx * s).toFixed(1)}px, ${(f.H / 2 - cy * s).toFixed(1)}px) scale(${s.toFixed(4)})`;
        };
        const paint = () => {
            $('[data-i36-zones]').innerHTML = zones.map((z, i) => `<div class="i36-zone${i === at && mode === 'view' ? ' is-on' : ''}" style="left:${z.x * 100}%;top:${z.y * 100}%;width:${z.w * 100}%;height:${z.h * 100}%"><b>${i + 1}</b></div>`).join('');
            $('[data-i36-pos]').textContent = zones.length ? `${at + 1} / ${zones.length}` : '0 / 0';
            $('[data-i36-cap]').textContent = zones.length ? (zones[at]?.text || '') : (ro ? '' : i18n('Pas encore de zone : « ✎ Poser les zones », puis glisse sur l’image.'));
            ['[data-i36-prev]', '[data-i36-next]', '[data-i36-play]'].forEach(s => { $(s).disabled = zones.length < 1; });
            $('[data-i36-play]').textContent = play ? i18n('⏸ Pause') : i18n('▶ Lecture');
            const ed = $('[data-i36-edit]'); ed.hidden = mode !== 'edit'; dlg.classList.toggle('is-editing', mode === 'edit');
            if ($('[data-i36-mode]')) $('[data-i36-mode]').textContent = mode === 'edit' ? i18n('👁 Regarder la visite') : `✎ ${i18n('Poser les zones')}`;
            if (mode === 'edit') $('[data-i36-list]').innerHTML = zones.map((z, i) => `<li data-i36-z="${i}"><span class="i36-zn">${i + 1}</span><textarea rows="2" maxlength="400" data-i36-text placeholder="${esc(i18n('Le parrain : Pierre DURAND, son oncle, boulanger.'))}">${esc(z.text)}</textarea><span class="i36-zbtns"><button type="button" class="icon-button small" data-i36-up aria-label="${esc(i18n('Monter'))}" ${i ? '' : 'disabled'}>↑</button><button type="button" class="icon-button small" data-i36-down aria-label="${esc(i18n('Descendre'))}" ${i < zones.length - 1 ? '' : 'disabled'}>↓</button><button type="button" class="icon-button small" data-i36-see aria-label="${esc(i18n('Voir la zone'))}">🎯</button><button type="button" class="icon-button small danger" data-i36-del aria-label="${esc(i18n('Retirer la zone'))}">🗑</button></span></li>`).join('') || `<li>${window.LCNDA_APP.empty(i18n('Aucune zone pour l’instant.'))}</li>`;
        };
        const go = i => { if (!zones.length) return; at = (i + zones.length) % zones.length; paint(); view(zones[at]); };
        const stop = () => { play = false; clearInterval(timer); paint(); };
        const start = () => { if (!zones.length) return; play = true; mode = 'view'; paint(); go(at); timer = setInterval(() => { if (!dlg.isConnected) return clearInterval(timer); if (at >= zones.length - 1) { stop(); view(null); return; } go(at + 1); }, 4200); };
        dlg.addEventListener('click', e => {
            const t = e.target;
            if (t.closest('[data-i36-x]')) return dlg.close();
            if (t.closest('[data-i36-prev]')) { stop(); return go(at - 1); }
            if (t.closest('[data-i36-next]')) { stop(); return go(at + 1); }
            if (t.closest('[data-i36-play]')) return play ? stop() : start();
            if (t.closest('[data-i36-all]')) { stop(); return view(null); }
            if (t.closest('[data-i36-mode]')) { stop(); mode = mode === 'edit' ? 'view' : 'edit'; paint(); return view(mode === 'view' && zones.length ? zones[at] : null, false); }
            const li = t.closest('[data-i36-z]'); if (!li) return; const i = Number(li.dataset.i36Z);
            if (t.closest('[data-i36-see]')) { at = i; return view(zones[i]); }
            if (t.closest('[data-i36-up]') && i > 0) { [zones[i - 1], zones[i]] = [zones[i], zones[i - 1]]; paint(); return persist(); }
            if (t.closest('[data-i36-down]') && i < zones.length - 1) { [zones[i + 1], zones[i]] = [zones[i], zones[i + 1]]; paint(); return persist(); }
            if (t.closest('[data-i36-del]')) { const was = zones[i]; zones.splice(i, 1); at = Math.min(at, Math.max(0, zones.length - 1)); paint(); persist();
                undoToast(i18n('Zone {n} retirée', {n: String(i + 1)}), {undo: () => { zones.splice(Math.min(i, zones.length), 0, was); if (dlg.isConnected) paint(); else tourSave(d.id, zones).then(() => onChange?.(zones)); persist(); }}); }
        });
        dlg.addEventListener('input', e => { const li = e.target.closest('[data-i36-z]'); if (!li || !e.target.matches('[data-i36-text]')) return; zones[Number(li.dataset.i36Z)].text = e.target.value; persist(); });
        // ✎ glisser sur l'image : une zone (fractions de l'image)
        let drag = null;
        canvas.addEventListener('pointerdown', e => { if (mode !== 'edit' || ro || zones.length >= 30) return; e.preventDefault(); const r = canvas.getBoundingClientRect(); drag = {r, x0: (e.clientX - r.left) / r.width, y0: (e.clientY - r.top) / r.height, el: document.createElement('div')}; drag.el.className = 'i36-zone is-new'; $('[data-i36-zones]').appendChild(drag.el); canvas.setPointerCapture?.(e.pointerId); });
        const rectOf = e => { const x1 = Math.max(0, Math.min(1, (e.clientX - drag.r.left) / drag.r.width)), y1 = Math.max(0, Math.min(1, (e.clientY - drag.r.top) / drag.r.height)); return {x: Math.min(drag.x0, x1), y: Math.min(drag.y0, y1), w: Math.abs(x1 - drag.x0), h: Math.abs(y1 - drag.y0)}; };
        canvas.addEventListener('pointermove', e => { if (!drag) return; const z = rectOf(e); Object.assign(drag.el.style, {left: z.x * 100 + '%', top: z.y * 100 + '%', width: z.w * 100 + '%', height: z.h * 100 + '%'}); });
        canvas.addEventListener('pointerup', e => { if (!drag) return; const z = rectOf(e); drag = null; if (z.w < 0.01 || z.h < 0.01) return paint(); zones.push({...z, text: ''}); at = zones.length - 1; paint(); persist(); dlg.querySelector(`[data-i36-z="${at}"] textarea`)?.focus(); });
        const onKey = e => { if (!dlg.open || e.target.matches?.('textarea')) return; if (e.key === 'ArrowRight') { stop(); go(at + 1); } else if (e.key === 'ArrowLeft') { stop(); go(at - 1); } else if (e.key === ' ') { e.preventDefault(); play ? stop() : start(); } };
        dlg.addEventListener('keydown', onKey);
        const ro2 = new ResizeObserver(() => view(mode === 'view' && zones.length && (play || at) ? zones[at] : null, false)); ro2.observe(stage);
        dlg.addEventListener('close', () => { clearInterval(timer); ro2.disconnect(); if (saveT) { clearTimeout(saveT); if (!ro) tourSave(d.id, zones).then(() => onChange?.(zones)).catch(() => {}); } dlg.remove(); });
        const ready = () => { paint(); view(null, false); };
        if (img.complete && img.naturalWidth) ready(); else img.addEventListener('load', ready, {once: true});
        dlg.showModal(); paint();
        I36._tour = {dlg, get zones() { return zones; }, go, start, stop, view}; // (essais)
        return dlg;
    };

    /* ═════════ 📅 n° 9 Dater une œuvre sans date (Catalogue raisonné) ═════════ */
    const yearOfIt = it => Number(it?.year) || Number(ART()?.util?.yearOf?.(it?.data?.date || '')) || 0;
    const words = s => new Set(fold(s).split(' ').filter(w => w.length >= 3));
    const num = v => { const n = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : null; };
    I36.lookAlikes = (store, it) => {
        const U = ART()?.util || {}, d = it.data || {}, out = [];
        const place = x => fold(U.placeTitle ? U.placeTitle(x) : (x?.title || x || ''));
        for (const w of store.of ? store.of('work') : []) {
            if (w.id === it.id) continue; const y = yearOfIt(w); if (!y) continue;
            const e = w.data || {}, why = []; let score = 0;
            if (fold(d.technique) && fold(d.technique) === fold(e.technique)) { score += 2; why.push(i18n('même technique')); }
            if (num(d.h) && num(d.w) && num(e.h) && num(e.w) && Math.abs(num(d.h) - num(e.h)) <= 2 && Math.abs(num(d.w) - num(e.w)) <= 2) { score += 2; why.push(i18n('mêmes dimensions')); }
            const s1 = words(d.signature), s2 = words(e.signature); if (s1.size && s2.size) { const inter = [...s1].filter(x => s2.has(x)).length; if (inter / Math.max(s1.size, s2.size) >= 0.5) { score += 1; why.push(i18n('même signature')); } }
            if (place(d.painted_at) && place(d.painted_at) === place(e.painted_at)) { score += 1; why.push(i18n('même lieu peint')); }
            if (fold(d.series) && fold(d.series) === fold(e.series)) { score += 2; why.push(i18n('même série')); }
            if (score >= 2) out.push({w, y, score, why});
        }
        out.sort((a, b) => b.score - a.score || a.y - b.y);
        const top = out.slice(0, 6); if (top.length < 2) return null;
        const ys = top.map(x => x.y);
        return {from: Math.min(...ys), to: Math.max(...ys), list: top.slice().sort((a, b) => a.y - b.y)};
    };
    const dims = e => (num(e.h) && num(e.w) ? `${e.h} × ${e.w}` : '');
    const hidden = new Set(); // « Non merci » : jusqu'au prochain chargement de la page
    I36.datingHtml = (store, it) => {
        if (it.kind !== 'work' || yearOfIt(it) || hidden.has(it.id)) return '';
        const p = I36.lookAlikes(store, it); if (!p) return '';
        const range = p.from === p.to ? i18n('vers {a}', {a: String(p.from)}) : i18n('entre {a} et {b}', {a: String(p.from), b: String(p.to)});
        return `<section class="card ong-sec i36-date" data-i36-dating="${it.id}"><h3>📅 ${esc(i18n('Dater une œuvre sans date'))}</h3>
            <p class="i36-date-big"><b>${esc(p.from === p.to ? i18n('Probablement vers {a}', {a: String(p.from)}) : i18n('Probablement entre {a} et {b}', {a: String(p.from), b: String(p.to)}))}</b> · ${esc(i18n('d’après {n} œuvres qui lui ressemblent', {n: String(p.list.length)}))}</p>
            <ul class="i36-date-list">${p.list.map(x => `<li><b>${x.y}</b> <button type="button" class="link-button" data-ong-item="${x.w.id}">« ${esc(x.w.title)} »</button> <small class="muted">${esc([x.w.data?.technique, dims(x.w.data || {}), ...x.why].filter(Boolean).join(' · '))}</small></li>`).join('')}</ul>
            <p class="muted i36-small">${esc(i18n('C’est une proposition : rien n’est écrit tant que tu ne choisis pas « Noter ».'))}</p>
            ${A().state.module === 'catalogue' && !(store.readonly || kiosk()) ? `<div class="page-actions"><button type="button" class="button small" data-i36-date-yes="${esc(range)}">${esc(i18n('Noter « {d} »', {d: range}))}</button><button type="button" class="button small secondary" data-i36-date-no>${esc(i18n('Non merci'))}</button></div>` : ''}</section>`;
    };
    function hookCatalogue() {
        const CP = ext.catPlus; if (!CP || CP.__i36) return; CP.__i36 = true;
        const prev = CP.afterItem;
        CP.afterItem = (ws, store, it) => {
            try { prev?.(ws, store, it); } catch (e) { console.error(e); }
            const html = I36.datingHtml(store, it); if (!html) return;
            const page = ws.querySelector('.ong-catpage'); if (!page) return;
            page.querySelector('.ong-arhost')?.insertAdjacentHTML('beforebegin', html);
            const sec = page.querySelector('[data-i36-dating]');
            sec.querySelector('[data-i36-date-no]')?.addEventListener('click', () => { hidden.add(it.id); sec.remove(); });
            sec.querySelector('[data-i36-date-yes]')?.addEventListener('click', e => { const v = e.currentTarget.dataset.i36DateYes;
                if (CP.change) CP.change(it, data => { data.date = v; }, i18n('Date notée : « {d} »', {d: v})); });
        };
    }
    hookCatalogue(); document.addEventListener('DOMContentLoaded', hookCatalogue, {once: true});

    /* ═════════ 🔀 n° 10 Avant / après entre deux versions figées ═════════ */
    const SKIP_KEYS = new Set(['o', 'live', 'kind', 'style', 'colors', 'palette', 'theme']);
    /** les « lignes » d'un diagramme figé : clé (le nom) → signature (tout le reste) ; sinon, les textes un à un */
    I36.specItems = spec => {
        const m = new Map(), keyOf = r => String(r.name ?? r.label ?? r.n ?? r.title ?? r.text ?? r.person ?? r.who ?? '').trim();
        const walk = (v, path) => {
            if (Array.isArray(v)) { v.forEach((r, i) => { if (r && typeof r === 'object' && !Array.isArray(r) && keyOf(r)) { const k = keyOf(r); m.set(k + (m.has(k) ? ` #${i}` : ''), JSON.stringify(r)); } else walk(r, path); }); return; }
            if (v && typeof v === 'object') { Object.entries(v).forEach(([k, x]) => { if (!(path === '' && SKIP_KEYS.has(k))) walk(x, path + '.' + k); }); return; }
            if (typeof v === 'string' && v.trim() && v.length <= 120 && !/^#?[0-9a-f]{3,8}$|^\d+([.,]\d+)?$/i.test(v.trim())) { const k = v.trim(); if (!m.has(k)) m.set(k, k); }
        };
        walk(spec || {}, '');
        return m;
    };
    I36.diff = (specA, specB) => {
        const a = I36.specItems(specA), b = I36.specItems(specB), added = [], removed = [], changed = [];
        b.forEach((sig, k) => { if (!a.has(k)) added.push(k); else if (a.get(k) !== sig) changed.push(k); });
        a.forEach((_, k) => { if (!b.has(k)) removed.push(k); });
        const clean = k => k.replace(/ #\d+$/, '');
        return {added: added.map(clean), removed: removed.map(clean), changed: changed.map(clean)};
    };
    /** colorier ce qui est apparu dans le dessin (les textes qui le nomment) */
    I36.markSvg = (svg, added) => {
        const host = document.createElement('div'); host.innerHTML = svg; const s = host.querySelector('svg'); if (!s) return {svg, n: 0};
        const set = new Set(added.map(x => fold(x)).filter(Boolean)); let n = 0;
        s.querySelectorAll('text').forEach(t => { const f = fold(t.textContent); if (f && [...set].some(x => x && (f === x || (x.length >= 4 && f.includes(x))))) { t.setAttribute('fill', '#1a8a3a'); t.setAttribute('font-weight', '700'); t.setAttribute('class', `${t.getAttribute('class') || ''} i36-added`.trim()); n++; } });
        return {svg: new XMLSerializer().serializeToString(s), n};
    };
    const isLiveD = d => !!d?.spec?.live;
    const dateOf = d => { const s = String(d.updated_at || d.created_at || ''); const t = s ? new Date(s.replace(' ', 'T') + (/Z|[+-]\d\d:?\d\d$/.test(s) ? '' : 'Z')) : null; return t && !isNaN(t) ? t.toLocaleDateString(window.LCNDA_I18N?.locale?.() || 'fr-FR', {day: 'numeric', month: 'short', year: 'numeric'}) : ''; };
    ext.diagDiff = {open: async d0 => {
        if (kiosk()) return;
        let all = []; try { all = (await A().api('diagrams')).diagrams || []; } catch (e) { return toast(e.message, 'error'); }
        const same = all.filter(x => !x.deleted_at && !isLiveD(x) && x.kind === d0.kind);
        if (same.length < 2) return toast(i18n('Il faut une autre version 📌 figée de ce diagramme (de la même sorte) pour comparer.'), 'error');
        same.sort((a, b) => String(a.updated_at || a.created_at).localeCompare(String(b.updated_at || b.created_at)));
        const other = same.filter(x => x.id !== d0.id), older = other.filter(x => String(x.updated_at || x.created_at) <= String(d0.updated_at || d0.created_at));
        let A0 = older.length ? older[older.length - 1] : d0, B0 = older.length ? d0 : other[0];
        const opt = sel => same.map(x => `<option value="${x.id}" ${x.id === sel.id ? 'selected' : ''}>📌 ${esc(x.name)}${dateOf(x) ? ` · ${esc(i18n('figée le {d}', {d: dateOf(x)}))}` : ''}</option>`).join('');
        const dlg = document.createElement('dialog'); dlg.className = 'modal i36-diff-dlg';
        dlg.innerHTML = `<div class="modal-head"><div><span class="eyebrow">🔀 ${esc(i18n('AVANT / APRÈS'))}</span><h2>${esc(d0.name)}</h2></div><button type="button" class="icon-button" data-i36-x aria-label="${esc(i18n('Fermer'))}">×</button></div>
            <div class="i36-diff-body"><div class="i36-diff-pick"><label>${esc(i18n('Avant'))}<select data-i36-a>${opt(A0)}</select></label><span aria-hidden="true">→</span><label>${esc(i18n('Après'))}<select data-i36-b>${opt(B0)}</select></label></div>
            <p class="i36-diff-sum" data-i36-sum></p><div class="i36-diff-svg" data-i36-svg></div><div class="i36-diff-lists" data-i36-lists></div>
            <div class="page-actions">${I36.layoutBtn('data-i36-diff-layout')}</div></div>`;
        document.body.appendChild(dlg); let lastSvg = '';
        const draw = async () => {
            const a = same.find(x => x.id === Number(dlg.querySelector('[data-i36-a]').value)), b = same.find(x => x.id === Number(dlg.querySelector('[data-i36-b]').value));
            const r = I36.diff(a.spec, b.spec), svg0 = (await ext.diagramSvg?.(b.id)) || '', mk = I36.markSvg(svg0, r.added); lastSvg = mk.svg;
            dlg.querySelector('[data-i36-sum]').innerHTML = a.id === b.id ? esc(i18n('Choisis deux versions différentes.')) : `<b class="i36-plus">＋ ${r.added.length}</b> ${esc(i18n('apparus'))} · <b class="i36-minus">− ${r.removed.length}</b> ${esc(i18n('disparus'))} · <b>✎ ${r.changed.length}</b> ${esc(i18n('modifiés'))}`;
            dlg.querySelector('[data-i36-svg]').innerHTML = mk.svg;
            const li = (arr, cls) => arr.slice(0, 200).map(x => `<li class="${cls}">${cls === 'is-rem' ? `<s>${esc(x)}</s>` : esc(x)}</li>`).join('');
            dlg.querySelector('[data-i36-lists]').innerHTML = a.id === b.id ? '' : `<section><h4>＋ ${esc(i18n('Ce qui est apparu'))}</h4><ul>${li(r.added, 'is-add') || `<li class="muted">${esc(i18n('Rien'))}</li>`}</ul></section><section><h4>− ${esc(i18n('Ce qui a disparu'))}</h4><ul>${li(r.removed, 'is-rem') || `<li class="muted">${esc(i18n('Rien'))}</li>`}</ul></section><section><h4>✎ ${esc(i18n('Ce qui a changé'))}</h4><ul>${li(r.changed, 'is-chg') || `<li class="muted">${esc(i18n('Rien'))}</li>`}</ul></section>`;
        };
        dlg.addEventListener('change', e => { if (e.target.matches('[data-i36-a],[data-i36-b]')) draw().catch(err => toast(err.message, 'error')); });
        dlg.addEventListener('click', e => { if (e.target.closest('[data-i36-x]')) dlg.close(); if (e.target.closest('[data-i36-diff-layout]') && lastSvg) I36.toLayout(i18n('Avant / après — {nm}', {nm: d0.name}), lastSvg.includes('xmlns=') ? lastSvg : lastSvg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"')); });
        dlg.addEventListener('close', () => dlg.remove());
        dlg.showModal(); await draw().catch(err => toast(err.message, 'error'));
        return dlg;
    }};
})();
