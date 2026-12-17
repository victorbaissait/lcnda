/* LCNDA — 📚 Un registre entier, et un peu plus (maquette docs/design/atelier-registre-et-plus.html, choix « conseillé ») :
 *  📈 1 · Atelier → Fichier → « 📚 Registre entier… » → onglet « 📈 Statistiques » : baptêmes, mariages, sépultures par année, mois par
 *         mois et par mois de l'année, d'après les actes transcrits (leur sorte et leur date) ; les pics de sépultures (une année au
 *         moins 2 fois l'habitude, ou un mois au moins 3 fois) et l'événement connu de « 🌍 Le monde autour » au même moment, en France ou
 *         dans le département du registre (jamais inventé) ; « 👁 Voir les actes », « ✎ Noter dans le registre », « ✕ Pas ça ».
 *  📈 1 bis · Recueil → 📋 Résumé → 💡 « 📈 Courbes et pics » : la même fenêtre, calculée sur les pages du recueil (openStats).
 *  🗺 2 · « 🧭 Ce que l'app a trouvé » → 📍 Lieux → « Liste | 🗺 Carte » : la petite carte de l'app en ◐ noir et blanc (contours livrés
 *         avec l'app, aucune tuile, rien ne part sur Internet), une épingle numérotée par lieu, la distance depuis le lieu de l'acte,
 *         « 📍 Placer… » pour un lieu pas trouvé (le choix de lieu commun) ; un clic sur une épingle montre le mot dans le texte (et l'inverse).
 *  📒 3 · Outils → « 📒 Répertoire des notaires… » : les actes notariés rangés par notaire (même nom + même commune ; « ⤵ Fusionner » à la
 *         main), par date et par nature ; le gabarit « Ligne de répertoire » (sorte « Répertoire de notaire ») : une ligne du gabarit par
 *         ligne de la page, « ⇣ Remplir d'après la ligne de texte », « 🔗 Relier » à la minute transcrite.
 *  📋 4 · Le relevé d'un registre entier : heritage-atelier-plus2.js (openReleve, « est-il prêt ? », ordre, colonne « Relu »).
 * Réglages : « genealogie-atelier-registre » (couleurs des courbes, Liste ou Carte, ordre du relevé) — gardés aussi avec la base.
 * Serveur : lib/atelier_registre.php. Consultation et appareil invité : lecture seule. Essai : tests/test-atelier-registre.js.
 */
(() => {
    'use strict';
    const i18n = (s, v) => { const I = window.LCNDA_I18N; if (v) v = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, typeof x === 'number' ? String(x) : x])); return I ? I.t(s, v) : (v ? String(s).replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m)) : s); };
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP;
    const UI = () => window.LCNDA_UI || {};
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (...a) => A().toast(...a);
    const undo = (msg, o) => (A().undoToast || A().toast)(msg, o);
    const get = q => A().api('atelier_actes', q);
    const post = b => A().api('atelier_actes_write', {}, {method: 'POST', body: b}).then(r => r?.result ?? r);
    const ro = () => !!(document.body?.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly'));
    const plural = (n, one, many) => (A()?.plural ? A().plural(n, one, many) : `${n} ${n > 1 ? many || one + 's' : one}`);
    const nf = n => (window.LCNDA_I18N?.fmtNumber ? window.LCNDA_I18N.fmtNumber(n) : Number(n).toLocaleString('fr-FR'));
    const lang = () => window.LCNDA_I18N?.locale?.() || window.LCNDA_I18N?.lang || 'fr-FR';
    const monthName = (m, style = 'long') => { try { return new Date(2001, m - 1, 1).toLocaleString(lang(), {month: style}); } catch (_) { return String(m); } };
    const narrow = () => window.matchMedia?.('(max-width: 600px)').matches;

    /* ─── réglages (une clé « genealogie-* », gardée aussi avec la base : SITE_DEFAULT_KEYS) ─── */
    const KEY = 'genealogie-atelier-registre';
    const pref = () => { try { const o = JSON.parse(localStorage.getItem(KEY) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (_) { return {}; } };
    const setPref = patch => { try { localStorage.setItem(KEY, JSON.stringify({...pref(), ...patch})); } catch (_) {} };
    const DEF_COLORS = {b: '#055dff', m: '#6929c4', s: '#555555', peak: '#e8590c'};
    const colors = () => { const c = pref().colors || {}; const ok = v => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v); return Object.fromEntries(Object.entries(DEF_COLORS).map(([k, v]) => [k, ok(c[k]) ? c[k] : v])); };
    const SER = [['b', 'Baptêmes'], ['m', 'Mariages'], ['s', 'Sépultures']];
    const placesView = () => (pref().placesView === 'map' ? 'map' : 'list');
    const setPlacesView = v => setPref({placesView: v === 'map' ? 'map' : 'list'});

    /* ═════════ 📈 les dessins (SVG) ═════════ */
    let W = 760; const H = 290, PL = 40, PR = 12, PT = 26, PB = 34; // W : 420 sur un téléphone (le dessin garde des textes lisibles)
    const yTicks = max => { const step = max <= 5 ? 1 : max <= 12 ? 2 : max <= 30 ? 5 : max <= 60 ? 10 : max <= 150 ? 25 : max <= 300 ? 50 : 100; const out = []; for (let v = 0; v <= max; v += step) out.push(v); return out; };
    const axisY = max => yTicks(max).map(v => { const y = PT + (H - PT - PB) * (1 - v / max); return `<line x1="${PL}" x2="${W - PR}" y1="${y.toFixed(1)}" y2="${y.toFixed(1)}" class="atr-grid"/><text x="${PL - 6}" y="${(y + 4).toFixed(1)}" text-anchor="end" class="atr-tick">${v}</text>`; }).join('');
    const svgOpen = (label, h = H) => `<svg class="atr-chart" viewBox="0 0 ${W} ${h}" role="img" aria-label="${esc(label)}" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg">`;
    const val = (o, k) => (o && o[k]) || 0;

    /** par année : une courbe par sorte, les années sans acte hachurées, les pics en orange */
    function yearSvg(d, C) {
        const [y0, y1] = d.years, n = y1 - y0 + 1, by = d.by_year || {};
        const max = Math.max(4, ...Object.values(by).flatMap(k => SER.map(([s]) => val(k, s))));
        const x = y => PL + (n <= 1 ? (W - PL - PR) / 2 : (W - PL - PR) * (y - y0) / (n - 1)), yy = v => PT + (H - PT - PB) * (1 - v / max);
        const step = n <= 12 ? 1 : n <= 30 ? 2 : n <= 60 ? 5 : n <= 150 ? 10 : 25;
        const peaks = new Set((d.peaks || []).map(p => p.year));
        const gaps = (d.gaps || []).map(([a, b]) => { const xa = x(a) - (n > 1 ? (W - PL - PR) / (n - 1) / 2 : 6), xb = x(b) + (n > 1 ? (W - PL - PR) / (n - 1) / 2 : 6);
            return `<rect x="${xa.toFixed(1)}" y="${PT}" width="${Math.max(2, xb - xa).toFixed(1)}" height="${H - PT - PB}" class="atr-gap" fill="url(#atr-hatch)"><title>${esc(a === b ? i18n('{y} : aucun acte', {y: String(a)}) : i18n('{a}-{b} : aucun acte', {a: String(a), b: String(b)}))}</title></rect><text x="${((xa + xb) / 2).toFixed(1)}" y="${PT + 12}" text-anchor="middle" class="atr-gap-t">${esc(i18n('aucun acte ({y})', {y: a === b ? String(a) : `${a}-${b}`}))}</text>`; }).join('');
        // une courbe coupée aux années sans acte
        const lines = SER.map(([s]) => { let path = '', up = false; for (let y = y0; y <= y1; y++) { const k = by[y]; if (!k) { up = false; continue; } path += `${up ? 'L' : 'M'}${x(y).toFixed(1)} ${yy(val(k, s)).toFixed(1)} `; up = true; } return `<path d="${path}" fill="none" stroke="${C[s]}" stroke-width="2.5" stroke-linejoin="round" class="atr-line atr-s-${s}"/>`; }).join('');
        const dots = Object.keys(by).map(Number).map(y => { const k = by[y], pk = peaks.has(y);
            const tip = i18n('{y} : {b} baptêmes, {m} mariages, {s} sépultures', {y: String(y), b: val(k, 'b'), m: val(k, 'm'), s: val(k, 's')});
            return `<g class="atr-pt${pk ? ' is-peak' : ''}" data-atr-year="${y}" tabindex="0" role="button" aria-label="${esc(tip)}"><title>${esc(tip)}</title><rect x="${(x(y) - 7).toFixed(1)}" y="${PT}" width="14" height="${H - PT - PB}" class="atr-hit"/>${SER.map(([s]) => `<circle cx="${x(y).toFixed(1)}" cy="${yy(val(k, s)).toFixed(1)}" r="${pk && s === 's' ? 5.5 : 3}" fill="${pk && s === 's' ? C.peak : C[s]}"/>`).join('')}${pk ? `<text x="${x(y).toFixed(1)}" y="${(yy(val(k, 's')) - 10).toFixed(1)}" text-anchor="middle" class="atr-peak-t" fill="${C.peak}">${y}</text>` : ''}</g>`; }).join('');
        const xl = []; for (let y = Math.ceil(y0 / step) * step; y <= y1; y += step) xl.push(`<text x="${x(y).toFixed(1)}" y="${H - PB + 16}" text-anchor="middle" class="atr-tick">${y}</text>`);
        if (!xl.length || n <= 1) xl.push(`<text x="${x(y0).toFixed(1)}" y="${H - PB + 16}" text-anchor="middle" class="atr-tick">${y0}</text>`);
        return `${svgOpen(i18n('Actes par année, de {a} à {b}', {a: String(y0), b: String(y1)}))}<defs><pattern id="atr-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" class="atr-hatch-bg"/><line x1="0" y1="0" x2="0" y2="6" class="atr-hatch-l" stroke-width="2"/></pattern></defs>${axisY(max)}${gaps}${lines}${dots}${xl.join('')}</svg>`;
    }
    /** mois par mois (une fenêtre de mois) : les sépultures en barres (les mois au moins 3 fois l'habitude en orange), baptêmes et mariages en lignes */
    function monthSvg(d, C, from, to) {
        const months = []; for (let y = from; y <= to; y++) for (let m = 1; m <= 12; m++) months.push([y, m]);
        const bm = d.by_month || {}, key = (y, m) => `${y}-${String(m).padStart(2, '0')}`;
        const max = Math.max(3, ...months.map(([y, m]) => Math.max(...SER.map(([s]) => val(bm[key(y, m)], s)))));
        const n = months.length, bw = (W - PL - PR) / n, x = i => PL + bw * i + bw / 2, yy = v => PT + (H - PT - PB) * (1 - v / max);
        const pk = new Set((d.month_peaks || []).map(p => p.ym));
        const bars = months.map(([y, m], i) => { const k = bm[key(y, m)], v = val(k, 's'), hot = pk.has(key(y, m)), tip = i18n('{m} {y} : {b} baptêmes, {mm} mariages, {s} sépultures', {m: monthName(m), y: String(y), b: val(k, 'b'), mm: val(k, 'm'), s: v});
            return `<g class="atr-bar${hot ? ' is-peak' : ''}" data-atr-ym="${key(y, m)}" tabindex="0" role="button" aria-label="${esc(tip)}"><title>${esc(tip)}</title><rect x="${(x(i) - bw / 2).toFixed(1)}" y="${PT}" width="${bw.toFixed(1)}" height="${H - PT - PB}" class="atr-hit"/><rect x="${(x(i) - bw * .38).toFixed(1)}" y="${yy(v).toFixed(1)}" width="${(bw * .76).toFixed(1)}" height="${(H - PB - yy(v)).toFixed(1)}" fill="${hot ? C.peak : C.s}"/></g>`; }).join('');
        const line = s => `<path d="${months.map(([y, m], i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${yy(val(bm[key(y, m)], s)).toFixed(1)}`).join(' ')}" fill="none" stroke="${C[s]}" stroke-width="2" class="atr-line atr-s-${s}" pointer-events="none"/>`;
        const xl = months.map(([y, m], i) => (m === 1 ? `<text x="${(x(i) - bw / 2 + 2).toFixed(1)}" y="${H - PB + 16}" class="atr-tick">${y}</text><line x1="${(x(i) - bw / 2).toFixed(1)}" x2="${(x(i) - bw / 2).toFixed(1)}" y1="${PT}" y2="${H - PB + 4}" class="atr-grid"/>` : '')).join('');
        return `${svgOpen(i18n('Mois par mois, de {a} à {b}', {a: String(from), b: String(to)}))}${axisY(max)}${bars}${line('b')}${line('m')}${xl}</svg>`;
    }
    /** mois de l'année (tous les ans ensemble) : trois barres par mois */
    function moySvg(d, C) {
        const mo = d.moy || {}, max = Math.max(3, ...Array.from({length: 12}, (_, i) => Math.max(...SER.map(([s]) => val(mo[i + 1], s)))));
        const gw = (W - PL - PR) / 12, bw = gw * .26, yy = v => PT + (H - PT - PB) * (1 - v / max);
        const g = Array.from({length: 12}, (_, i) => { const k = mo[i + 1]; return `<g><title>${esc(`${monthName(i + 1)} : ${SER.map(([s, l]) => `${val(k, s)} ${i18n(l).toLowerCase()}`).join(', ')}`)}</title>${SER.map(([s], j) => { const v = val(k, s), x0 = PL + gw * i + gw * .1 + bw * j; return `<rect x="${x0.toFixed(1)}" y="${yy(v).toFixed(1)}" width="${(bw - 1).toFixed(1)}" height="${(H - PB - yy(v)).toFixed(1)}" fill="${C[s]}"/>`; }).join('')}<text x="${(PL + gw * i + gw / 2).toFixed(1)}" y="${H - PB + 16}" text-anchor="middle" class="atr-tick">${esc(monthName(i + 1, 'short'))}</text></g>`; }).join('');
        return `${svgOpen(i18n('Mois de l’année (tous les ans ensemble)'))}${axisY(max)}${g}</svg>`;
    }
    /** un dessin autonome (couleurs écrites, fond blanc) pour l'image et l'atelier de mise en page */
    function standalone(svgEl, title) {
        const c = svgEl.cloneNode(true); const vb = (c.getAttribute('viewBox') || `0 0 ${W} ${H}`).split(/\s+/).map(Number);
        c.setAttribute('width', String(vb[2] * 2)); c.setAttribute('height', String(vb[3] * 2 + 60)); c.setAttribute('viewBox', `0 -30 ${vb[2]} ${vb[3] + 30}`);
        const style = '.atr-grid{stroke:#ddd;stroke-width:1}.atr-tick{font:11px Helvetica,Arial,sans-serif;fill:#333}.atr-hit{fill:transparent}.atr-gap{stroke:#999;stroke-dasharray:3 3}.atr-hatch-bg{fill:#f1f1f1}.atr-hatch-l{stroke:#9aa0a8}.atr-gap-t{font:10px Helvetica,Arial,sans-serif;fill:#555}.atr-peak-t{font:bold 11px Helvetica,Arial,sans-serif}.atr-title{font:bold 15px Helvetica,Arial,sans-serif;fill:#111}';
        c.insertAdjacentHTML('afterbegin', `<rect x="0" y="-30" width="${vb[2]}" height="${vb[3] + 30}" fill="#fff"/><style>${style}</style><text x="${PL}" y="-10" class="atr-title">${esc(title)}</text>`);
        c.removeAttribute('class');
        return new XMLSerializer().serializeToString(c);
    }
    const svgToPng = svg => new Promise((ok, ko) => { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = im.naturalWidth || 1520; c.height = im.naturalHeight || 620; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height); ok(c.toDataURL('image/png')); }; im.onerror = () => ko(new Error(i18n('Image illisible.'))); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });
    /** 📐 Améliorer dans l'atelier de mise en page : l'image dans un cadre, le titre et la légende en blocs de texte (comme la maison, heritage-house-v5b.js) */
    async function toLayout(svg, title, caption = '') {
        const K = ext.layoutKit; if (!K?.openEditor) { toast(i18n('L’atelier de mise en page n’est pas disponible ici.'), 'error'); return false; }
        try {
            const src = await svgToPng(svg);
            const th = (K.THEMES || [])[0], doc = K.themeDoc(th, K.defaults?.().size); doc.title = title; const master = doc.pages?.[0]?.master || 'A'; doc.pages = [];
            const pg = {id: K.nid('p'), master, items: []}; doc.pages.push(pg); const b = K.box(doc, 0), h = Math.min(b.h - 40, b.w * .5);
            pg.items.push(K.textItem({x: b.x, y: b.y, w: b.w, h: 14, html: `<p data-ps="ps-chapter">${esc(title)}</p>`, name: i18n('Titre')}));
            pg.items.push(K.shapeItem('frame', {x: b.x, y: b.y + 18, w: b.w, h, src, fit: 'fit', fill: 'none', stroke: {c: 'none', w: 0}, name: title}));
            pg.items.push(K.textItem({x: b.x, y: b.y + 22 + h, w: b.w, h: 30, html: `<p data-ps="ps-caption">${esc(caption)}</p>`, name: i18n('Légende')}));
            await K.openEditor({id: 0, name: String(title).slice(0, 160), doc}); return true;
        } catch (e) { toast(e.message || String(e), 'error'); return false; }
    }
    const download = (href, name) => { const a = document.createElement('a'); a.href = href; a.download = name; document.body.appendChild(a); a.click(); a.remove(); };
    const fileName = (s, d) => (A().safeExportFilename ? A().safeExportFilename(s, d) : d);

    /* ═════════ 📈 le panneau « Statistiques » (fenêtre du registre ou d'un recueil) ═════════ */
    const ratioText = r => Math.max(2, Math.floor(r || 0));
    /** q : {act_id, media_id} ou {recueil} ; o : {plug, dlg, focus (une année)} */
    async function statsPane(el, q, o = {}) {
        el.classList.add('atr-pane'); el.innerHTML = UI().spinner ? UI().spinner(i18n('Calcul…')) : '…';
        let d; try { d = await get({op: 'stats', ...q}); } catch (e) { el.innerHTML = UI().notice ? UI().notice('error', e.message) : `<p>${esc(e.message)}</p>`; return null; }
        const st = {mode: o.focus ? 'month' : 'year', from: 0, d};
        const C = colors();
        const readonly = ro() || d.readonly;
        const span = () => { const [y0, y1] = st.d.years; const w = narrow() ? 2 : 3; if (y1 - y0 + 1 <= (narrow() ? 2 : 5)) return [y0, y1]; const f = Math.min(Math.max(y0, st.from || y0), y1 - w + 1); return [f, f + w - 1]; };
        if (o.focus) st.from = o.focus - 1;
        const openAct = id => { if (o.plug) { o.dlg?.close(); o.plug.switchTo({id}); } else { o.dlg?.close(); ext.openActTranscriber?.({id}); } };
        function peakHtml(p, i) {
            const ev = p.events || [], icon = ev[0]?.icon || '📈';
            const head = p.by_year ? i18n('{y} : {n} sépultures, {k} fois plus que d’habitude ({u} par an).', {y: String(p.year), n: p.n, k: ratioText(p.ratio), u: nf(p.usual)})
                : i18n('{y} : un mois au moins 3 fois plus chargé en sépultures que d’habitude.', {y: String(p.year)});
            const next = p.by_year && p.next >= p.usual * 1.5 ? ` ${i18n('{y} : encore {n}.', {y: String(p.year + 1), n: p.next})}` : '';
            const best = p.best && p.best.months >= 1 ? `<p>${esc(p.best.months > 1 ? i18n('Le plus fort : {a} à {b} {y} ({n} sépultures en {m} mois).', {a: monthName(p.best.from), b: monthName(p.best.to), y: String(p.year), n: p.best.n, m: p.best.months}) : i18n('Le plus fort : {a} {y} ({n} sépultures).', {a: monthName(p.best.from), y: String(p.year), n: p.best.n}))}</p>` : '';
            const evs = ev.length ? `<p class="atr-ev-h">${esc(i18n('Au même moment, d’après l’app :'))}</p><ul class="atr-evs">${ev.map(e => `<li data-atr-ev="${esc(e.id)}">${esc(e.icon)} <b data-i18n-off>${esc(e.title)}</b> · <span data-i18n-off>${esc(e.scope === 'France' ? i18n('France') : e.scope)}</span>${e.quand ? ` · <i data-i18n-off>« ${esc(e.quand)} »</i>` : ''}${e.url ? ` ${UI().extLink ? UI().extLink(e.url, UI().siteName?.(e.url) || '') : ''}` : ''}${readonly ? '' : ` <button type="button" class="link-button" data-atr-no="${i}:${esc(e.id)}">✕ ${esc(i18n('Pas ça'))}</button>`}</li>`).join('')}</ul>
                    <p class="muted">${esc(i18n('C’est une piste, pas une preuve : à vérifier dans les actes.'))}</p>`
                : `<p class="muted">${esc(i18n('Aucun événement connu de l’app en {y} près d’ici.', {y: String(p.year)}))}</p>${readonly ? '' : `<p><button type="button" class="button small secondary" data-atr-own="${p.year}">＋ ${esc(i18n('Noter un événement à moi'))}</button></p>`}`;
            const notes = (p.notes || []).map(nt => `<p class="atr-note">✎ <span data-i18n-off>${esc(nt.text)}</span>${readonly ? '' : ` <button type="button" class="link-button" data-atr-delnote="${nt.id}">${esc(i18n('Retirer'))}</button>`}</p>`).join('');
            return `<article class="atr-alert" data-atr-peak="${p.year}"><span class="atr-alert-ico" aria-hidden="true">${esc(icon)}</span><div><p><b>${esc(head)}</b>${esc(next)}</p>${evs}${best}${notes}
                <div class="atr-acts"><button type="button" class="button small secondary" data-atr-see="${p.year}">👁 ${esc(i18n('Voir les {n} actes', {n: p.n}))}</button><button type="button" class="button small secondary" data-atr-month="${p.year}">📅 ${esc(i18n('Mois par mois'))}</button>${readonly ? '' : `<button type="button" class="button small secondary" data-atr-note="${p.year}">✎ ${esc(i18n('Noter dans le registre'))}</button>`}</div></div></article>`;
        }
        function tableHtml() {
            const D = st.d, by = D.by_year || {}, pk = new Map((D.peaks || []).map(p => [p.year, p])), notes = D.notes || {};
            if (!D.years.length) return '';
            const rows = []; for (let y = D.years[0]; y <= D.years[1]; y++) {
                const k = by[y], p = pk.get(y), rem = [p?.events?.[0] ? `${p.events[0].icon} ${p.events[0].title}` : p ? `📈 ${i18n('pic de sépultures')}` : '', ...(notes[y] || []).map(x => x.text), !k ? `⚠️ ${i18n('lacune ?')}` : ''].filter(Boolean).join(' ; ');
                rows.push(`<tr${p ? ' class="is-peak"' : ''}><th scope="row">${y}</th>${k ? SER.map(([s]) => `<td>${val(k, s)}</td>`).join('') : `<td colspan="3" class="muted">${esc(i18n('aucun acte'))}</td>`}<td data-i18n-off>${esc(rem)}</td></tr>`);
            }
            return `<details class="atr-table"><summary>${esc(i18n('Les chiffres en tableau (pour un lecteur d’écran, et pour vérifier)'))}</summary><div class="atr-tablewrap"><table><thead><tr><th scope="col">${esc(i18n('Année'))}</th>${SER.map(([, l]) => `<th scope="col">${esc(i18n(l))}</th>`).join('')}<th scope="col">${esc(i18n('Remarque'))}</th></tr></thead><tbody>${rows.join('')}</tbody></table></div></details>`;
        }
        function chartHtml() {
            const D = st.d; W = narrow() ? 420 : 760;
            if (st.mode === 'moy') return moySvg(D, C);
            if (st.mode === 'month') { const [a, b] = span(); return `<div class="atr-nav"><button type="button" class="icon-button" data-atr-nav="-1" aria-label="${esc(i18n('Plus tôt'))}"${a <= D.years[0] ? ' disabled' : ''}>◀</button><span>${a === b ? a : `${a}–${b}`}</span><button type="button" class="icon-button" data-atr-nav="1" aria-label="${esc(i18n('Plus tard'))}"${b >= D.years[1] ? ' disabled' : ''}>▶</button></div>${monthSvg(D, C, a, b)}`; }
            return yearSvg(D, C);
        }
        const lentHint = () => { const mo = st.d.moy || {}, tot = Object.values(mo).reduce((a, k) => a + val(k, 'm'), 0), clos = val(mo[3], 'm') + val(mo[12], 'm');
            return st.mode === 'moy' && tot >= 20 && clos <= tot * .05 ? `<p class="muted">${esc(i18n('Peu ou pas de mariages en mars et en décembre : le Carême et l’Avent (les temps clos).'))}</p>` : ''; };
        function paint() {
            const D = st.d, T = D.totals || {};
            if (!D.acts || !D.years.length) { el.innerHTML = A().empty ? A().empty(i18n('Pas encore de courbe : transcris des actes datés de ce registre (baptêmes, mariages, sépultures), l’app les compte ici.'), {icon: '📈'}) : ''; return; }
            const look = (D.peaks || []).length;
            el.innerHTML = `<div class="atr-sum">${SER.map(([s]) => `<span class="atr-chip"><i style="background:${C[s]}"></i>${esc(i18n(SER.find(x => x[0] === s)[1]))} <b>${esc(nf(val(T, s)))}</b></span>`).join('')}
                <span class="atr-chip">${esc(plural(D.acts, 'acte transcrit', 'actes transcrits'))}</span>${look ? `<span class="atr-chip is-peak">${esc(plural(look, 'année à regarder', 'années à regarder'))}</span>` : ''}</div>
                <div class="atr-tools">${UI().segmented ? UI().segmented({label: i18n('Façon de compter'), items: [['year', i18n('Par année'), i18n('Par année')], ['month', i18n('Mois par mois'), i18n('Mois')], ['moy', i18n('Mois de l’année'), i18n('Saisons')]].map(([k, l, sh]) => ({on: st.mode === k, attrs: `data-atr-mode="${k}"`, html: `<span class="atr-long">${esc(l)}</span><span class="atr-short">${esc(sh)}</span>`}))}) : ''}
                    <span class="spacer"></span><button type="button" class="button small secondary" data-atr-export>⤓ ${esc(i18n('Image ou tableur'))}</button>${ext.layoutKit ? `<button type="button" class="button small secondary" data-atr-layout>📐 ${esc(i18n('Améliorer dans l’atelier de mise en page'))}</button>` : ''}${readonly ? '' : `<button type="button" class="icon-button" data-atr-colors title="${esc(i18n('Couleurs des courbes'))}" aria-label="${esc(i18n('Couleurs des courbes'))}">🎨</button>`}</div>
                <p class="atr-legend">${SER.map(([s, l]) => `<span><i style="background:${C[s]}"></i>${esc(i18n(l))}</span>`).join('')}${st.mode !== 'moy' ? `<span><i style="background:${C.peak}"></i>${esc(st.mode === 'month' ? i18n('mois au moins 3 fois au-dessus de l’habitude') : i18n('pic de sépultures'))}</span>` : ''}</p>
                <div class="atr-chartbox" data-atr-chart>${chartHtml()}</div><p class="atr-bubble muted" data-atr-bubble role="status" aria-live="polite"></p>${lentHint()}
                ${st.mode === 'month' ? `<p class="muted">${esc(i18n('Un clic sur une barre montre ses actes.'))}</p>` : ''}
                ${D.nodate ? `<p class="muted">${esc(i18n('Hors des courbes : {x}.', {x: plural(D.nodate, 'acte sans date lisible', 'actes sans date lisible')}))}</p>` : ''}
                <div class="atr-alerts">${(D.peaks || []).map(peakHtml).join('')}</div>${tableHtml()}`;
        }
        paint();
        const reload = async () => { try { st.d = await get({op: 'stats', ...q}); paint(); } catch (e) { toast(e.message, 'error'); } };
        const regQ = () => ({...(q.recueil ? {recueil: q.recueil} : {act_id: q.act_id || 0, media_id: q.media_id || 0})});
        el.addEventListener('click', async e => {
            const b = e.target.closest('button, [data-atr-year], [data-atr-ym]'); if (!b || !el.contains(b)) return; const ds = b.dataset;
            if (ds.atrMode) { st.mode = ds.atrMode; if (st.mode === 'month' && !st.from) st.from = (st.d.peaks?.[0]?.year || st.d.years[0]) - 1; paint(); return; } // mois par mois : d'abord autour du premier pic
            if (ds.atrNav) { const [a] = span(); st.from = a + Number(ds.atrNav) * (narrow() ? 2 : 3); paint(); return; }
            if (ds.atrYear) { const y = Number(ds.atrYear), k = st.d.by_year[y]; el.querySelector('[data-atr-bubble]').textContent = i18n('{y} : {b} baptêmes, {m} mariages, {s} sépultures', {y: String(y), b: val(k, 'b'), m: val(k, 'm'), s: val(k, 's')}); if (e.detail >= 2 || e.type === 'click' && b.classList.contains('is-peak')) { /* rien de plus */ } return; }
            if (ds.atrYm) { const [y, m] = ds.atrYm.split('-').map(Number); showActs({...regQ(), year: y, month: m}, i18n('{m} {y}', {m: monthName(m), y: String(y)}), openAct); return; }
            if (ds.atrSee) { const y = Number(ds.atrSee); showActs({...regQ(), year: y, series: 's'}, i18n('Sépultures de {y}', {y: String(y)}), openAct); return; }
            if (ds.atrMonth) { st.mode = 'month'; st.from = Number(ds.atrMonth) - 1; paint(); el.querySelector('[data-atr-chart]')?.scrollIntoView({block: 'nearest'}); return; }
            if (ds.atrNote) { noteDialog(Number(ds.atrNote)); return; }
            if (ds.atrDelnote) { try { const r = await post({op: 'mark_delete', id: Number(ds.atrDelnote)}); await reload(); undo(i18n('Remarque retirée'), {undo: async () => { await post({op: 'mark', ...regQ(), year: r.row.year, kind: 'note', text: r.row.text}); await reload(); }}); } catch (er) { toast(er.message, 'error'); } return; }
            if (ds.atrNo) { const [i, id] = [Number(ds.atrNo.split(':')[0]), ds.atrNo.slice(ds.atrNo.indexOf(':') + 1)], p = st.d.peaks[i]; if (!p) return;
                try { const r = await post({op: 'mark', ...regQ(), year: p.year, kind: 'no', event_id: id}); await reload(); undo(i18n('Événement écarté pour {y}', {y: String(p.year)}), {undo: async () => { await post({op: 'mark_delete', id: r.id}); await reload(); }}); } catch (er) { toast(er.message, 'error'); } return; }
            if (ds.atrOwn) { const y = Number(ds.atrOwn); if (ext.world?.editEvent) ext.world.editEvent({from_year: y, to_year: y, reach: 'commune', category: 'épidémie'}, reload, {crisis: true}); return; }
            if ('atrExport' in ds) { exportMenu(b); return; }
            if ('atrLayout' in ds) { const s = el.querySelector('[data-atr-chart] svg'); if (s) toLayout(standalone(s, chartTitle()), chartTitle(), legendText()); return; }
            if ('atrColors' in ds) { colorsDialog(() => { Object.assign(C, colors()); paint(); }); }
        });
        el.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('[data-atr-year], [data-atr-ym]')) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', {bubbles: true})); } });
        const chartTitle = () => `${st.d.title || i18n('Registre')} · ${st.mode === 'moy' ? i18n('Mois de l’année (tous les ans ensemble)') : st.mode === 'month' ? i18n('Mois par mois') : i18n('Par année')}`;
        const legendText = () => SER.map(([s, l]) => `${i18n(l)} : ${nf(val(st.d.totals, s))}`).join(' · ');
        function exportMenu(anchor) {
            const items = [{icon: '🖼', label: i18n('Image (PNG)'), run: async () => { const s = el.querySelector('[data-atr-chart] svg'); if (!s) return; try { download(await svgToPng(standalone(s, chartTitle())), `${fileName(chartTitle(), 'statistiques')}.png`); } catch (er) { toast(er.message, 'error'); } }},
                {icon: '✒️', label: i18n('Dessin (SVG)'), run: () => { const s = el.querySelector('[data-atr-chart] svg'); if (!s) return; const u = URL.createObjectURL(new Blob([standalone(s, chartTitle())], {type: 'image/svg+xml'})); download(u, `${fileName(chartTitle(), 'statistiques')}.svg`); setTimeout(() => URL.revokeObjectURL(u), 3000); }},
                {icon: '🧾', label: i18n('Tableur (les chiffres par année et par mois)…'), run: () => UI().exportRows?.({title: i18n('Statistiques du registre'), name: `${i18n('Statistiques du registre')} - ${st.d.title || ''}`.trim(), rows: async () => {
                    const D = st.d, out = [[i18n('Année'), i18n('Mois'), ...SER.map(([, l]) => i18n(l)), i18n('Remarque')]];
                    for (let y = D.years[0]; y <= D.years[1]; y++) { const k = D.by_year[y], p = (D.peaks || []).find(x => x.year === y); out.push([y, '', ...SER.map(([s]) => (k ? val(k, s) : '')), [p?.events?.[0]?.title || (p ? i18n('pic de sépultures') : ''), ...((D.notes || {})[y] || []).map(x => x.text), !k ? i18n('lacune ?') : ''].filter(Boolean).join(' ; ')]);
                        for (let m = 1; m <= 12; m++) { const km = D.by_month[`${y}-${String(m).padStart(2, '0')}`]; if (km) out.push([y, monthName(m), ...SER.map(([s]) => val(km, s)), '']); } }
                    return out; }})}];
            if (ro()) items.splice(2, 1); // en consultation : pas d'export de données
            UI().menuAt?.(anchor, items, {title: i18n('Image ou tableur')});
        }
        function noteDialog(y) {
            const p = (st.d.peaks || []).find(x => x.year === y), dflt = p?.events?.[0] ? `${y}, ${p.events[0].title}` : `${y}, `;
            ext.openDialog({eyebrow: i18n('REGISTRE'), title: `✎ ${i18n('Noter dans le registre')}`, submitLabel: i18n('Enregistrer'),
                body: `<label class="atr-f"><span>${esc(i18n('La remarque (gardée avec ce registre)'))}</span><input name="t" maxlength="300" value="${esc(dflt)}"></label>`,
                onSubmit: async f => {
                    const t = f.querySelector('[name=t]').value.trim(); if (!t) { UI().fail?.(f.querySelector('[name=t]'), i18n('Écris la remarque.')); return false; }
                    let r; try { r = await post({op: 'mark', ...regQ(), year: y, kind: 'note', text: t}); } catch (er) { toast(er.message, 'error'); return false; }
                    await reload(); undo(i18n('Noté dans le registre : « {t} »', {t}), {icon: '✎', undo: async () => { await post({op: 'mark_delete', id: r.id}); await reload(); }});
                }});
        }
        return {reload, state: st};
    }
    /** les actes d'une année ou d'un mois : une petite fenêtre, un clic rouvre l'acte dans l'Atelier */
    async function showActs(q, title, openAct) {
        let r; try { r = await get({op: 'acts', ...q}); } catch (e) { return toast(e.message, 'error'); }
        const KL = ext.txGabarit?.KIND_NAME || {};
        const dg = ext.openDialog({eyebrow: i18n('REGISTRE'), title: `👁 ${title}`, submitLabel: i18n('Fermer'),
            body: r.items.length ? `<p class="muted">${esc(plural(r.items.length, 'acte', 'actes'))}</p><ul class="atr-actlist">${r.items.map(a => `<li><button type="button" class="link-button" data-atr-open="${a.id}"${a.hidden ? ' disabled' : ''}><span data-i18n-off>${esc(a.title)}</span></button> <small class="muted"><span data-i18n-off>${esc(a.date_text)}</span> · ${esc(i18n(KL[a.kind] || 'Acte'))}</small></li>`).join('')}</ul>` : (A().empty ? A().empty(i18n('Aucun acte.'), {icon: '📜'}) : ''),
            onSubmit: () => true});
        dg.classList.add('atr-dlg');
        dg.addEventListener('click', e => { const b = e.target.closest('[data-atr-open]'); if (!b || b.disabled) return; dg.close(); openAct(Number(b.dataset.atrOpen)); });
        return dg;
    }
    /** 🎨 les couleurs des courbes : le choix de couleur commun (UI.colorField) */
    function colorsDialog(after) {
        const C = colors();
        const dg = ext.openDialog({eyebrow: i18n('STATISTIQUES'), title: `🎨 ${i18n('Couleurs des courbes')}`, submitLabel: i18n('Enregistrer'),
            body: `<div class="atr-colors">${[...SER, ['peak', 'Pics']].map(([k, l]) => `<div class="atr-color"><span>${esc(i18n(l))}</span><span data-atr-cslot="${k}"></span></div>`).join('')}</div><p><button type="button" class="link-button" data-atr-creset>${esc(i18n('Remettre les couleurs de départ'))}</button></p>`,
            onOpen: d0 => { d0.querySelectorAll('[data-atr-cslot]').forEach(slot => { const f = UI().colorField?.({value: C[slot.dataset.atrCslot], compact: true}); if (f) { f.dataset.atrCk = slot.dataset.atrCslot; slot.appendChild(f); } });
                d0.querySelector('[data-atr-creset]').addEventListener('click', () => { const before = pref().colors; setPref({colors: {}}); d0.close(); after(); undo(i18n('Couleurs remises comme au départ'), {undo: () => { setPref({colors: before || {}}); after(); }}); }); },
            onSubmit: f => { const before = pref().colors || {}, out = {}; f.querySelectorAll('[data-atr-ck]').forEach(x => { const v = x.input?.value || x.querySelector('input')?.value; if (/^#[0-9a-f]{6}$/i.test(v || '')) out[x.dataset.atrCk] = v.toLowerCase(); });
                setPref({colors: out}); after(); undo(i18n('Couleurs des courbes enregistrées'), {undo: () => { setPref({colors: before}); after(); }}); }});
        dg.classList.add('atr-dlg');
    }
    /** 📈 1 bis : la fenêtre des courbes d'un recueil (la même que l'onglet de l'Atelier) */
    function openStats(q) {
        const dg = ext.openDialog({eyebrow: i18n('RECUEIL'), title: `📈 ${i18n('Courbes et pics')}`, submitLabel: i18n('Fermer'), wide: true,
            body: `${q.title ? `<p><b data-i18n-off>${esc(q.title)}</b></p>` : ''}<div data-atr-stats></div>`, onSubmit: () => true});
        dg.classList.add('atr-dlg', 'tx4b-dlg');
        statsPane(dg.querySelector('[data-atr-stats]'), q.recueil ? {recueil: q.recueil} : {act_id: q.act_id || 0, media_id: q.media_id || 0}, {dlg: dg, focus: q.focus || 0});
        return dg;
    }

    /* ═════════ 🗺 2 · la carte des lieux de l'acte ═════════ */
    const km = (a, b) => { const R = 6371, r = x => x * Math.PI / 180, dl = r(b.lat - a.lat), dn = r(b.lon - a.lon); const h = Math.sin(dl / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dn / 2) ** 2; return 2 * R * Math.asin(Math.min(1, Math.sqrt(h))); };
    const lineOf = (text, s) => (s >= 0 ? String(text || '').slice(0, s).split('\n').length : 0);
    const plugs = new Set();
    const plugOf = el => [...plugs].find(p => p.dlg?.isConnected && p.dlg.contains(el)) || null;
    /** monte la carte dans el ; c : {places (richFind), text, actPlace, whereOf, title} */
    async function mountPlacesMap(el, c) {
        const places = (c.places || []).filter(p => p.name).slice(0, 40);
        el.innerHTML = UI().spinner ? UI().spinner(i18n('Calcul…'), {inline: true}) : '…';
        let r; try { r = await get({op: 'places', names: places.map(p => p.name).join('|'), act_place: c.actPlace || ''}); } catch (e) { el.textContent = e.message; return; }
        if (!el.isConnected) return;
        const P = r.places || {}, act = r.act && Number.isFinite(r.act.lat) && r.act.lat !== null ? r.act : null;
        let n = 0; const rows = places.map(p => { const m = P[p.name]; const ok = m && m.lat !== null && m.lon !== null && Number.isFinite(m.lat) && Number.isFinite(m.lon);
            const isAct = act && m && m.id === act.id; return {p, m, ok, n: ok ? ++n : 0, isAct, dist: ok && act && !isAct ? Math.round(km(act, m)) : null}; });
        const C = colors();
        const points = rows.filter(x => x.ok).map(x => ({lat: x.m.lat, lon: x.m.lon, n: String(x.n), label: `${x.n}. ${x.p.name}${x.dist !== null ? ` · ${x.dist} km` : ''}`, color: x.isAct ? C.peak : '#0b57d0', key: `atr${x.n}`, r: 10}));
        const lnk = x => (x.p.s >= 0 ? ` data-tx-goto="${x.p.s}:${x.p.e}"` : '');
        const where = x => (x.p.s >= 0 ? (c.whereOf?.(x.p.s, x.p.e) || `<button type="button" class="link-button"${lnk(x)}>${esc(i18n('l. {n}', {n: lineOf(c.text, x.p.s)}))}</button>`) : '');
        const readonly = ro() || r.readonly;
        el.innerHTML = `${points.length && ext.miniMap ? `<div class="atr-map" data-atr-map>${ext.miniMap(points, [], {height: 300, nb: true, cluster: false})}</div>` : `<p class="muted">${esc(i18n('Aucun lieu de l’acte n’a de position dans les lieux de la base.'))}</p>`}
            <ol class="atr-pins">${rows.map((x, i) => `<li class="atr-pin${x.ok ? '' : ' is-unknown'}" data-atr-pin="${x.n || ''}" data-atr-pi="${i}"><span class="atr-pin-n${x.isAct ? ' is-act' : ''}" aria-hidden="true">${x.ok ? x.n : '?'}</span>
                <span class="atr-pin-b"><button type="button" class="link-button"${lnk(x)}><b data-i18n-off>${esc(x.p.name)}</b></button> <small class="muted">${x.isAct ? esc(i18n('lieu de l’acte')) : x.dist !== null ? esc(i18n('{n} km', {n: x.dist})) : !x.m ? esc(i18n('pas trouvé dans les lieux de la base')) : !x.ok ? esc(i18n('dans la base, sans position')) : ''}</small> ${where(x)}</span>
                ${!readonly && (!x.m || !x.ok || x.m.alias) ? `<button type="button" class="button small secondary" data-atr-place="${i}">📍 ${esc(i18n('Placer…'))}</button>` : ''}</li>`).join('')}</ol>
            ${points.length ? `<p class="muted atr-map-foot">${esc(i18n('Fond ◐ noir et blanc livré avec l’app : rien n’est cherché en ligne.'))} ${ext.layoutKit ? `<button type="button" class="link-button" data-atr-maplayout>📐 ${esc(i18n('Améliorer dans l’atelier de mise en page'))}</button>` : ''}</p>` : ''}`;
        const stage = el.querySelector('.person-map-stage');
        const pick = nn => { el.querySelectorAll('.atr-pin.is-on').forEach(x => x.classList.remove('is-on')); el.querySelectorAll('.h-map-point.is-on').forEach(x => x.classList.remove('is-on')); if (!nn) return; el.querySelector(`.atr-pin[data-atr-pin="${nn}"]`)?.classList.add('is-on'); el.querySelector(`.h-map-point[data-mm-key="atr${nn}"]`)?.classList.add('is-on'); };
        stage?.addEventListener('click', e => { const g = e.target.closest?.('.h-map-point[data-mm-key]'); if (!g) return; const nn = g.dataset.mmKey.slice(3); pick(nn); el.querySelector(`.atr-pin[data-atr-pin="${nn}"] [data-tx-goto]`)?.click(); });
        el.addEventListener('click', async e => {
            const pin = e.target.closest('.atr-pin'); if (pin && pin.dataset.atrPin) pick(pin.dataset.atrPin);
            const b = e.target.closest('[data-atr-place]');
            if (b) { const x = rows[Number(b.dataset.atrPlace)]; if (!x) return; const P2 = window.LCNDA_PICKER || A(); const it = await P2.openPicker?.({kind: 'place', title: i18n('Où est « {x} » ?', {x: x.p.name})}); if (!it) return;
                let res; try { res = await post({op: 'place_alias', name: x.p.name, place_id: it.id}); } catch (er) { toast(er.message, 'error'); return; }
                mountPlacesMap(el, c); undo(i18n('« {x} » placé', {x: x.p.name}), {icon: '📍', undo: async () => { await post({op: 'place_alias', name: x.p.name, place_id: res.prev || 0}); if (el.isConnected) mountPlacesMap(el, c); }}); return; }
            if (e.target.closest('[data-atr-maplayout]')) { const svg = mapSvg(stage); if (svg) toLayout(svg, i18n('Les lieux de l’acte'), rows.filter(x => x.ok).map(x => `${x.n}. ${x.p.name}${x.dist !== null ? ` (${x.dist} km)` : ''}`).join(' · ')); }
        });
        // l'inverse : le curseur dans le texte sur un lieu → son épingle
        const plug = plugOf(el), area = plug?.area;
        if (area && !area._atrPin) {
            area._atrPin = true;
            const onCaret = () => { const box = plug.dlg.querySelector('[data-tf-map]'); if (!box || !box._atr) return; const at = area.selectionStart; const hit = box._atr.rows.find(x => x.ok && x.p.s >= 0 && at >= x.p.s && at <= x.p.e); box._atr.pick(hit ? String(hit.n) : ''); };
            area.addEventListener('click', onCaret); area.addEventListener('keyup', onCaret);
        }
        el._atr = {rows, pick};
    }
    /** la carte en un dessin autonome : les contours (◐) et les épingles, dans la taille de la carte */
    function mapSvg(stage) {
        if (!stage) return '';
        const w = Math.round(stage.clientWidth) || 600, h = Math.round(stage.clientHeight) || 300;
        const parts = [...stage.querySelectorAll(':scope > svg')].map(s => { const c = s.cloneNode(true); c.setAttribute('x', '0'); c.setAttribute('y', '0'); c.setAttribute('width', String(w)); c.setAttribute('height', String(h)); c.style.color = '#111'; c.setAttribute('color', '#111'); return new XMLSerializer().serializeToString(c); });
        const style = '.mm-nb-world,.mm-nb-reg,.mm-nb-dep,.mm-nb-com{fill:none;stroke:#111;stroke-width:.6}.mm-nb-com{stroke-width:.3;opacity:.55}.mm-nb-town text,.h-map-label{font:11px Helvetica,Arial,sans-serif;fill:#111}.mm-nb-town circle{fill:#111}';
        return `<svg xmlns="http://www.w3.org/2000/svg" width="${w * 2}" height="${h * 2}" viewBox="0 0 ${w} ${h}"><style>${style}</style><rect width="${w}" height="${h}" fill="#fff"/>${parts.join('')}</svg>`;
    }

    /* ═════════ 📒 3 A · le répertoire des notaires ═════════ */
    const STATE = {relu: ['✓', 'relu'], arelire: ['👁', 'à relire'], encours: ['◑', 'en cours'], afaire: ['◔', 'à faire'], rep: ['📒', 'd’après le répertoire, minute pas transcrite']};
    async function openNotaires(plug = null) {
        let D; try { D = await get({op: 'notaires'}); } catch (e) { return toast(e.message, 'error'); }
        const st = {sel: D.notaries[0]?.key || (D.unknown.length ? '' : null), nature: '', q: '', sort: 'date'};
        const readonly = ro() || D.readonly;
        const openAct = id => { dg.close(); if (plug) plug.switchTo({id}); else ext.openActTranscriber?.({id}); };
        const dg = ext.openDialog({eyebrow: i18n('ATELIER'), title: `📒 ${i18n('Répertoire des notaires')}`, submitLabel: i18n('Fermer'), wide: true, body: '<div class="atr-not" data-atr-not></div>', onSubmit: () => true});
        dg.classList.add('atr-dlg', 'tx4b-dlg');
        const box = dg.querySelector('[data-atr-not]');
        const cur = () => (st.sel === '' ? {key: '', name: i18n('Notaire pas trouvé'), acts: D.unknown, natures: {}} : D.notaries.find(g => g.key === st.sel) || null);
        const rowsOf = g => { const f = txt => String(txt || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); const qq = f(st.q);
            let L = (g?.acts || []).filter(a => (!st.nature || a.nature === st.nature) && (!qq || f(`${a.date} ${a.nature} ${a.parties} ${a.prix} ${a.cote} ${a.title || ''}`).includes(qq)));
            if (st.sort === 'nature') L = [...L].sort((a, b) => a.nature.localeCompare(b.nature) || a.sort.localeCompare(b.sort)); else if (st.sort === 'recent') L = [...L].reverse();
            return L; };
        function paint() {
            const g = cur();
            if (!D.notaries.length && !D.unknown.length) { box.innerHTML = A().empty ? A().empty(i18n('Aucun acte notarié transcrit pour l’instant : choisis la sorte « Acte notarié » (ou « Répertoire de notaire ») dans l’Atelier, l’app les range ici, notaire par notaire.'), {icon: '📒'}) : ''; return; }
            const nat = g ? Object.entries(g.natures || {}) : [];
            const L = rowsOf(g);
            box.innerHTML = `<div class="atr-not-grid"><ul class="atr-not-list" role="list">${D.notaries.map(n => `<li><button type="button" class="atr-not-item${n.key === st.sel ? ' is-on' : ''}" data-atr-nsel="${esc(n.key)}"><b data-i18n-off>${esc(n.name ? i18n('Me {x}', {x: n.name}) : '?')}</b><small data-i18n-off>${esc([n.place, n.from ? (n.from === n.to ? n.from : `${n.from}-${n.to}`) : ''].filter(Boolean).join(' · '))}</small><small>${esc(plural(n.count, 'acte', 'actes'))}${n.names.length > 1 ? ` · ${esc(i18n('écrit de {n} façons', {n: n.names.length}))}` : ''}</small></button></li>`).join('')}
                    ${D.unknown.length ? `<li><button type="button" class="atr-not-item is-unknown${st.sel === '' ? ' is-on' : ''}" data-atr-nsel=""><b>${esc(i18n('Notaire pas trouvé'))}</b><small>${esc(plural(D.unknown.length, 'acte', 'actes'))} : ${esc(i18n('à compléter'))}</small></button></li>` : ''}</ul>
                <section class="atr-not-main">${g ? `<header class="atr-not-h"><h3 data-i18n-off>${esc(g.key ? i18n('Me {x}', {x: g.name}) : g.name)}</h3>${g.names?.length > 1 ? `<small class="muted">${esc(i18n('aussi écrit :'))} <span data-i18n-off>${esc(g.names.filter(x => x !== g.name).join(', '))}</span></small>` : ''}
                    ${g.key && !readonly && D.notaries.length > 1 ? `<button type="button" class="button small secondary" data-atr-merge>⤵ ${esc(i18n('Fusionner'))}</button>` : ''}</header>
                    <div class="atr-not-bar"><input type="search" class="atr-not-q" data-atr-nq value="${esc(st.q)}" placeholder="${esc(i18n('Chercher'))}" aria-label="${esc(i18n('Chercher'))}">
                    <label class="atr-not-sort">${esc(i18n('Trier :'))} <select data-atr-nsort>${[['date', i18n('Date')], ['recent', i18n('les plus récents')], ['nature', i18n('Nature')]].map(([k, l]) => `<option value="${k}"${st.sort === k ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
                    ${ro() ? '' : `<button type="button" class="button small secondary" data-atr-nexport>⤓ ${esc(i18n('Tableur'))}</button>`}</div>
                    ${nat.length ? `<div class="ui-filters atr-not-nat" role="toolbar" aria-label="${esc(i18n('Nature'))}"><button type="button" class="${st.nature ? '' : 'is-active'}" data-atr-nat="">${esc(i18n('Tout ({n})', {n: g.count}))}</button>${nat.map(([k, n]) => `<button type="button" class="${st.nature === k ? 'is-active' : ''}" data-atr-nat="${esc(k)}">${esc(i18n(k))} (${n})</button>`).join('')}</div>` : ''}
                    <div class="atr-tablewrap"><table class="atr-not-t"><thead><tr><th scope="col">${esc(i18n('Date'))}</th><th scope="col">${esc(i18n('Nature'))}</th><th scope="col">${esc(i18n('Parties'))}</th><th scope="col">${esc(i18n('Prix'))}</th><th scope="col">${esc(i18n('Cote · vue'))}</th><th scope="col">${esc(i18n('État'))}</th></tr></thead>
                    <tbody>${L.map(a => `<tr class="atr-not-row${a.rep ? ' is-rep' : ''}" data-atr-nopen="${a.id}" tabindex="0"><td data-i18n-off>${esc(a.date)}</td><td>${esc(a.nature ? i18n(a.nature) : '')}</td><td data-i18n-off>${a.hidden ? `<i class="muted">${esc(i18n('Personne masquée'))}</i>` : esc(a.parties)}</td><td data-i18n-off>${esc(a.prix)}</td><td data-i18n-off>${esc([a.cote, a.vue].filter(Boolean).join(' · '))}</td><td>${esc(STATE[a.state]?.[0] || '')} ${esc(i18n(STATE[a.state]?.[1] || ''))}</td></tr>`).join('') || `<tr><td colspan="6" class="muted">${esc(i18n('Aucun acte ne correspond.'))}</td></tr>`}</tbody></table></div>
                    <p class="muted">${esc(i18n('Un clic sur une ligne rouvre l’acte dans l’Atelier. Les cases viennent du gabarit « Acte notarié » (notaire, sorte, parties, prix). Une personne vivante ou confidentielle reste masquée.'))}</p>` : ''}</section></div>`;
        }
        paint();
        const reload = async () => { try { D = await get({op: 'notaires'}); if (st.sel && !D.notaries.some(g => g.key === st.sel)) st.sel = D.notaries[0]?.key ?? ''; paint(); } catch (e) { toast(e.message, 'error'); } };
        box.addEventListener('input', e => { if (e.target.matches('[data-atr-nq]')) { st.q = e.target.value; const pos = e.target.selectionStart; paint(); const q2 = box.querySelector('[data-atr-nq]'); q2?.focus(); try { q2?.setSelectionRange(pos, pos); } catch (_) {} } });
        box.addEventListener('change', e => { if (e.target.matches('[data-atr-nsort]')) { st.sort = e.target.value; paint(); } });
        box.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('[data-atr-nopen]')) openAct(Number(e.target.dataset.atrNopen)); });
        box.addEventListener('click', async e => {
            const t = e.target;
            const s = t.closest('[data-atr-nsel]'); if (s) { st.sel = s.dataset.atrNsel; st.nature = ''; paint(); return; }
            const n = t.closest('[data-atr-nat]'); if (n) { st.nature = n.dataset.atrNat; paint(); return; }
            const r = t.closest('[data-atr-nopen]'); if (r) { openAct(Number(r.dataset.atrNopen)); return; }
            if (t.closest('[data-atr-nexport]')) { const g = cur(); UI().exportRows?.({title: i18n('Répertoire des notaires'), name: `${i18n('Répertoire des notaires')} - ${g?.name || ''}`.trim(), rows: async () => [[i18n('Notaire'), i18n('Date'), i18n('Nature'), i18n('Parties'), i18n('Prix'), i18n('Cote', {ctx: 'archives'}), i18n('N° de vue'), i18n('État')], ...rowsOf(g).map(a => [g.name, a.date, a.nature ? i18n(a.nature) : '', a.hidden ? i18n('Personne masquée') : a.parties, a.prix, a.cote, a.vue, i18n(STATE[a.state]?.[1] || '')])]}); return; }
            if (t.closest('[data-atr-merge]')) {
                const g = cur(); if (!g) return;
                const others = D.notaries.filter(x => x.key !== g.key);
                UI().menuAt?.(t.closest('[data-atr-merge]'), others.map(o => ({icon: '⤵', label: i18n('Avec Me {x} ({p})', {x: o.name, p: o.place || '?'}), run: async () => {
                    let res; try { res = await post({op: 'notary_merge', from: g.key, into: o.key}); } catch (er) { toast(er.message, 'error'); return; }
                    st.sel = o.key; await reload();
                    undo(i18n('Notaires fusionnés : Me {a} et Me {b}', {a: g.name, b: o.name}), {icon: '⤵', undo: async () => { await post({op: 'notary_merge', from: g.key, into: res.prev || ''}); st.sel = g.key; await reload(); }});
                }})), {title: i18n('Fusionner avec…')});
            }
        });
        return dg;
    }

    /* ═════════ 📒 3 B · le gabarit « Ligne de répertoire » ═════════ */
    const LF = [['num', 'N° d’ordre'], ['date', 'Date'], ['nature', 'Nature'], ['parties', 'Parties'], ['droit', 'Droit perçu'], ['renvoi', 'Renvoi minute']];
    const NAT_RX = /\b(vente|contrat de mariage|testament|bail(?: à ferme)?|partage|inventaire|quittance|obligation|donation|procuration|cession|échange|transaction|constitution de rente|accord)\b/i;
    /** une ligne de texte de répertoire → ses cases (ce qu'on y lit ; rien d'inventé) */
    function parseLine(t, findDates) {
        const s = String(t || '').trim(), out = {};
        const num = s.match(/^\s*(?:n[°o]\s*)?(\d{1,5})\b[.)\s-]*/i); if (num) out.num = num[1];
        const d = findDates?.(s)?.[0]; if (d?.label) out.date = d.label; else { const m = s.match(/\b\d{1,2}(?:er)?\s+(?:janv|févr|fevr|mars|avr|mai|juin|juil|août|aout|sept|oct|nov|déc|dec|7bre|8bre|9bre|xbre|10bre)[a-zéû.]*\s+\d{4}\b/i); if (m) out.date = m[0]; }
        const n = s.match(NAT_RX); if (n) out.nature = n[1].charAt(0).toUpperCase() + n[1].slice(1).toLowerCase();
        const dr = s.match(/\b\d+\s*(?:livres?|l\.|£)(?:\s*\d+\s*(?:sols?|s\.))?(?:\s*\d+\s*(?:deniers?|d\.))?/i); if (dr) out.droit = dr[0];
        const rv = s.match(/\b(?:f[°o]|folio)\s*\d+\s*(?:r[°o]|v[°o])?/i); if (rv) out.renvoi = rv[0];
        const names = s.match(/\b(?:[A-ZÀ-Ý][a-zà-ÿ'’-]+\s+)?[A-ZÀ-Ý]{2,}[A-ZÀ-Ý'’-]*\b/g); if (names) out.parties = [...new Set(names.map(x => x.trim()))].slice(0, 6).join(', ');
        return out;
    }
    /** les lignes de la page (le texte de l'acte), sans les lignes vides */
    const textLines = text => String(text || '').split('\n').map((l, i) => ({t: i + 1, s: l})).filter(x => x.s.trim());
    function renderLines(box, o) {
        const plug = plugOf(box); if (!plug) return;
        const T = plug.t, readonly = ro();
        const gab = () => { if (!T.data.gabarit || T.data.gabarit.kind !== 'repertoire') T.data.gabarit = {kind: 'repertoire', fields: {}}; T.data.gabarit.lines = Array.isArray(T.data.gabarit.lines) ? T.data.gabarit.lines : []; return T.data.gabarit; };
        const lines = () => (T.data.gabarit?.kind === 'repertoire' && Array.isArray(T.data.gabarit.lines) ? T.data.gabarit.lines : []);
        const wrap = document.createElement('div'); wrap.className = 'atr-rep'; wrap.dataset.atrRep = '';
        const paint = () => {
            const L = lines();
            wrap.innerHTML = `<div class="atr-rep-h"><b>📒 ${esc(i18n('Lignes de la page'))}</b> <small class="muted">${esc(plural(L.length, 'ligne', 'lignes'))}</small><span class="spacer"></span>${readonly ? '' : `<button type="button" class="button small secondary" data-rep-fillall title="${esc(i18n('Une ligne du gabarit par ligne de la page, sans écraser une case vérifiée'))}">⇣ ${esc(i18n('Remplir d’après le texte'))}</button>`}</div>
                ${L.map((l, i) => `<fieldset class="atr-rep-line" data-rep-i="${i}"><legend>${esc(i18n('Ligne de répertoire · ligne {n} de la page', {n: l.t || i + 1}))}</legend>
                    <div class="atr-rep-grid">${LF.map(([k, lab]) => { const ok = (l.ok || []).includes(k); return `<label class="atr-rep-k" for="rep-${i}-${k}">${esc(i18n(lab))}</label><input id="rep-${i}-${k}" class="h-gab-v ${!l[k] ? 'is-empty' : ok ? 'is-ok' : 'is-auto'}" data-rep-f="${k}" value="${esc(l[k] || '')}" placeholder="${esc(i18n('à remplir'))}" spellcheck="false" autocomplete="off"${readonly ? ' readonly' : ''}>
                        <span class="atr-rep-a">${ok ? `<span class="h-gab-ok" title="${esc(i18n('Vérifié'))}">✓</span>` : readonly ? '' : `<button type="button" class="icon-button small" data-rep-ok="${k}" ${l[k] ? '' : 'disabled'} title="${esc(i18n('Vérifié'))}" aria-label="${esc(i18n('Vérifié'))}">✓</button>`}</span>`; }).join('')}</div>
                    <div class="atr-rep-link" data-rep-link>${l.link ? `🔗 ${esc(i18n('Reliée à la minute transcrite'))} <button type="button" class="link-button" data-rep-openmin="${l.link}">↗ ${esc(i18n('Ouvrir'))}</button>${readonly ? '' : ` <button type="button" class="link-button" data-rep-unlink>${esc(i18n('Délier'))}</button>`}` : ''}</div>
                    ${readonly ? '' : `<div class="atr-rep-acts"><button type="button" class="button small secondary" data-rep-fill>⇣ ${esc(i18n('Remplir d’après la ligne de texte'))}</button>${l.t ? ` <button type="button" class="link-button" data-rep-goto>${esc(i18n('l. {n}', {n: l.t}))}</button>` : ''}<button type="button" class="icon-button small" data-rep-del title="${esc(i18n('Retirer cette ligne'))}" aria-label="${esc(i18n('Retirer cette ligne'))}">×</button></div>`}</fieldset>`).join('') || `<p class="muted">${esc(i18n('Une page de répertoire = un acte ; chaque ligne de la page devient une ligne du gabarit (numéro, date, nature, parties, droit, renvoi).'))}</p>`}
                ${readonly ? '' : `<p><button type="button" class="button small" data-rep-add>＋ ${esc(i18n('Ligne suivante'))}</button></p>`}`;
            L.forEach((l, i) => { if (!l.link && l.date) matchLine(i); });
        };
        const snap = () => JSON.parse(JSON.stringify(lines()));
        const restore = v => { gab().lines = JSON.parse(JSON.stringify(v)); plug.touch(); paint(); };
        const fillOne = (l, text) => { const got = parseLine(text, plug.findDates); LF.forEach(([k]) => { if ((l.ok || []).includes(k) || (l.own || []).includes?.(k)) return; if (got[k]) l[k] = got[k]; }); return l; };
        const matchCache = new Map();
        async function matchLine(i) {
            const l = lines()[i]; if (!l || l.link) return;
            const k = `${l.date}|${l.parties || ''}`; let r = matchCache.get(k);
            if (!r) { try { r = await get({op: 'rep_match', act_id: T.id || 0, date: l.date || '', parties: l.parties || ''}); } catch (_) { r = {items: []}; } matchCache.set(k, r); }
            const slot = wrap.querySelector(`[data-rep-i="${i}"] [data-rep-link]`); if (!slot || !r.items.length) return;
            const m = r.items[0];
            slot.innerHTML = `🔗 ${esc(i18n('Minute déjà transcrite ?'))} <span data-i18n-off>${esc(m.title)}, ${esc(m.date)}${m.cote || m.vue ? ` (${esc([m.cote, m.vue ? i18n('vue {n}', {n: m.vue}) : ''].filter(Boolean).join(', '))})` : ''}</span>${readonly ? '' : ` <button type="button" class="button small" data-rep-relier="${m.id}">${esc(i18n('Relier'))}</button>`}`;
        }
        wrap.addEventListener('input', e => { const f = e.target.closest('[data-rep-f]'); if (!f) return; const i = Number(f.closest('[data-rep-i]').dataset.repI), l = gab().lines[i]; if (!l) return;
            const k = f.dataset.repF; l[k] = f.value.slice(0, 300); l.ok = (l.ok || []).filter(x => x !== k); plug.touch(); f.classList.toggle('is-empty', !f.value); });
        wrap.addEventListener('keydown', e => { const f = e.target.closest('[data-rep-f]'); if (f && e.key === 'Enter') { e.preventDefault(); f.closest('.atr-rep-grid').querySelector(`[data-rep-ok="${f.dataset.repF}"]`)?.click(); } });
        wrap.addEventListener('click', async e => {
            const b = e.target.closest('button'); if (!b || readonly && !b.dataset.repOpenmin) return; e.stopPropagation();
            const fs = b.closest('[data-rep-i]'), i = fs ? Number(fs.dataset.repI) : -1, G = gab(), l = G.lines[i];
            if ('repAdd' in b.dataset) { const before = snap(), TL = textLines(plug.area.value), lastT = G.lines.reduce((m, x) => Math.max(m, x.t || 0), 0), nx = TL.find(x => x.t > lastT);
                G.lines.push(nx ? fillOne({t: nx.t}, nx.s) : {}); plug.touch(); paint(); wrap.querySelector(`[data-rep-i="${G.lines.length - 1}"] input`)?.focus();
                undo(i18n('Ligne ajoutée'), {undo: () => restore(before)}); return; }
            if ('repFillall' in b.dataset) { const before = snap(), TL = textLines(plug.area.value); if (!TL.length) return toast(i18n('Le texte est vide : lis ou écris d’abord la page.'), 'error');
                TL.forEach(x => { let l2 = G.lines.find(y => y.t === x.t); if (!l2) { l2 = {t: x.t}; G.lines.push(l2); } fillOne(l2, x.s); });
                G.lines.sort((a, c) => (a.t || 1e9) - (c.t || 1e9)); plug.touch(); paint();
                undo(i18n('{n} lignes remplies d’après le texte', {n: TL.length}), {icon: '📒', undo: () => restore(before)}); return; }
            if (!l) return;
            if (b.dataset.repOk) { if (!l[b.dataset.repOk]) return; l.ok = [...new Set([...(l.ok || []), b.dataset.repOk])]; plug.touch(); paint(); return; }
            if ('repFill' in b.dataset) { const TL = textLines(plug.area.value), x = l.t ? TL.find(y => y.t === l.t) : TL[i]; if (!x) return toast(i18n('Pas de ligne de texte en face.'), 'error'); const before = snap(); l.t = x.t; fillOne(l, x.s); plug.touch(); paint(); undo(i18n('Ligne remplie d’après le texte'), {undo: () => restore(before)}); return; }
            if ('repGoto' in b.dataset) { const all = plug.area.value.split('\n'); let s = 0; for (let k = 0; k < (l.t || 1) - 1; k++) s += all[k].length + 1; plug.gotoRange(s, s + (all[(l.t || 1) - 1] || '').length); return; }
            if ('repDel' in b.dataset) { const before = snap(); G.lines.splice(i, 1); plug.touch(); paint(); undo(i18n('Ligne retirée'), {undo: () => restore(before)}); return; }
            if (b.dataset.repRelier) { const before = snap(); l.link = Number(b.dataset.repRelier); plug.touch(); paint(); undo(i18n('Ligne reliée à la minute'), {icon: '🔗', undo: () => restore(before)}); return; }
            if ('repUnlink' in b.dataset) { const before = snap(); delete l.link; plug.touch(); paint(); undo(i18n('Ligne déliée'), {undo: () => restore(before)}); return; }
            if (b.dataset.repOpenmin) { plug.switchTo({id: Number(b.dataset.repOpenmin)}); }
        });
        box.appendChild(wrap); paint();
    }

    /* ═════════ dans l'Atelier ═════════ */
    ext.txPlugins = ext.txPlugins || [];
    ext.txPlugins.push(plug => { plugs.add(plug); plug.dlg?.addEventListener('close', () => plugs.delete(plug)); for (const p of plugs) if (!p.dlg?.isConnected) plugs.delete(p); });
    ext.txMenus = ext.txMenus || [];
    ext.txMenus.push((menu, plug) => {
        if (menu === 'Outils') return [{icon: '📒', label: `${i18n('Répertoire des notaires')}…`, run: () => openNotaires(plug)}];
        if (menu === 'Fichier' && plug._v4b?.reg?.register && ext.txV4b?.openRegister) return [{icon: '📈', label: `${i18n('Statistiques du registre')}…`, run: () => ext.txV4b.openRegister(plug, {tab: 'stats'})}];
        return [];
    });
    ext.txRepertoire = {kinds: ['repertoire'], renderLines, parseLine};
    ext.atelierRegistre = {statsPane, openStats, showActs, mountPlacesMap, placesView, setPlacesView, openNotaires, parseLine, colors, KEY,
        svg: {year: yearSvg, month: monthSvg, moy: moySvg}};
})();
