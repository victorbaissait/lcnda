/* LCNDA — 📍 Lieux : la précision d'un lieu et 📍 Quel « Saint-Martin » ? (maquette validée : docs/design/lieux-precision-ocr-homonymes.html).
 *  Serveur : lib/lieux_precision.php (lieux_precision, lieux_homonymes ; écritures lieux_precision_set / _place / _undo).
 *  · Le petit outil commun (ext.lieuxPrecision) : les 7 niveaux, leur rayon d'incertitude (km), les niveaux enregistrés (lus une fois,
 *    gardés en mémoire), une zone en pointillés (SVG), « à N km près ». Utilisé par la Carte (ici, par LCNDA_EXT.mapAfterDraw), la Carte
 *    à dessiner (lieux-carte-libre.js, source « clo-genea »), et les cartes des diagrammes (heritage-diagram-loin-de.js : kit.prec,
 *    heritage-diagram-plus-proche.js). Un lieu sans précision enregistrée est dessiné comme avant. Département / pays : pas de faux
 *    point, la liste sous la carte.
 *  · La précision se règle sur la fiche du lieu (Monographie : partie « 📍 Ce qu'on sait de ce lieu ») et dans l'événement, sous le
 *    choix du lieu. L'app PROPOSE une valeur (« écrit comme une paroisse ») : rien n'est enregistré sans un clic ; ↶ Annuler.
 *  · 📍 Quel « Saint-Martin » ? : sous le choix du lieu d'un événement, et dans 📍 Lieux à placer (« Plusieurs communes ») : les communes
 *    de ce nom sur une petite carte et en liste, classées d'après la distance aux autres lieux de la famille à ±30 ans ; on choisit
 *    (jamais choisi tout seul).
 *  Mode consultation : on regarde seulement. Rien ne part sur Internet. Textes : assets/i18n/src/lieux-precision.tsv.
 *  Style : assets/css/lieux-precision.css. Essai : tests/test-lieux-precision.js.
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? String(v[k]) : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const kiosk = () => document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST || document.documentElement.classList.contains('base-readonly');
    const toast = (m, k) => { try { (A().toast || console.info)(m, k); } catch (_) {} };
    const api = (a, q = {}, o) => A().api(a, q, o);
    const post = (a, body) => api(a, {}, {method: 'POST', body});
    const fmt = n => { try { return Number(n).toLocaleString(window.LCNDA_I18N?.locale?.() || 'fr-FR', {maximumFractionDigits: 1}); } catch (_) { return String(n); } };

    /* ═════════════ Le petit outil commun ═════════════ */
    const LEVELS = [['exact', '📌', 'L’endroit exact'], ['hameau', '🏘', 'Le hameau ou le lieu-dit'], ['paroisse', '⛪', 'La paroisse seulement'], ['commune', '🏛', 'La commune seulement'],
        ['canton', '🗂', 'Le canton seulement'], ['departement', '🗺', 'Le département seulement'], ['pays', '🌍', 'Le pays seulement']];
    const KM = {exact: 0, hameau: .5, paroisse: 4, commune: 4, canton: 12, departement: null, pays: null};
    const WHY = {parish: 'écrit comme une paroisse', canton: 'écrit comme un canton', dept: 'seulement un département', country: 'seulement un pays', hamlet: 'écrit comme un hameau ou un lieu-dit',
        address: 'une adresse avec un numéro', approx: 'position approchée', name: 'un nom de commune', none: ''};
    const labelOf = l => { const x = LEVELS.find(y => y[0] === l); return x ? `${x[1]} ${T(x[2])}` : T('Pas encore dit'); };
    const isListed = l => l === 'departement' || l === 'pays';
    const isZone = l => KM[l] > 0;
    const radiusKm = l => (KM[l] > 0 ? KM[l] : 0);
    /** « à N km près » (0 : rien) ; deux lieux : les deux incertitudes s'ajoutent */
    const nearText = km => (km > 0 ? T('à {n} km près', {n: fmt(km)}) : '');
    const pairKm = (a, b) => radiusKm(a) + radiusKm(b);
    const cache = new Map(); // id → niveau ('' = rien d'enregistré)
    let inflight = null;
    /** les niveaux ENREGISTRÉS de ces lieux → Map(id → niveau) (une lecture, puis en mémoire) */
    async function levels(ids) {
        const want = [...new Set((ids || []).map(Number).filter(x => x > 0))];
        const need = want.filter(i => !cache.has(i));
        for (let i = 0; i < need.length; i += 1500) {
            const chunk = need.slice(i, i + 1500);
            try { const r = await api('lieux_precision', {ids: chunk.join(',')}); chunk.forEach(id => cache.set(id, String(r?.levels?.[id] || ''))); }
            catch (_) { chunk.forEach(id => cache.set(id, '')); }
        }
        return new Map(want.map(i => [i, cache.get(i) || '']));
    }
    const levelNow = id => cache.get(Number(id));
    const forget = id => { if (id == null) cache.clear(); else cache.delete(Number(id)); };
    /** une zone d'incertitude en pointillés (SVG) ; r en pixels ; col : couleur du trait */
    function zoneSvg(x, y, r, {level = '', label = '', col = 'currentColor', cls = ''} = {}) {
        if (!Number.isFinite(x) || !Number.isFinite(y)) return '';
        const rr = Math.max(5, r);
        return `<g class="lpr-zone${cls ? ' ' + cls : ''}" data-lpr-level="${esc(level)}"><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${rr.toFixed(1)}" fill="${esc(col)}" fill-opacity=".1" stroke="${esc(col)}" stroke-width="1.6" stroke-dasharray="5 4"/>${label ? `<title>${esc(label)}</title>` : ''}</g>`;
    }
    /** les pixels d'un km à une latitude donnée, sur une projection pr (pr.p(lon, lat) → [x, y]) */
    const pxPerKm = (pr, lon, lat) => { const a = pr.p(lon, lat), b = pr.p(lon, lat + 1 / 111.195); return Math.hypot(b[0] - a[0], b[1] - a[1]); };
    /** « Pas dessinés : connus seulement au département ou au pays » */
    function listedHtml(rows) {
        if (!rows.length) return '';
        return `<div class="lpr-listed" data-lpr-listed><b>${esc(T('Pas dessinés sur la carte : connus seulement au département ou au pays'))}</b><ul>${rows.slice(0, 60).map(r => `<li>${esc(labelOf(r.level).split(' ')[0])} ${esc(r.name)}${r.n ? ` <small>${esc(T('{n} événement(s)', {n: r.n}))}</small>` : ''}</li>`).join('')}</ul>${rows.length > 60 ? `<p class="muted">${esc(T('et {n} autres', {n: rows.length - 60}))}</p>` : ''}</div>`;
    }
    const core = {LEVELS, KM, WHY, labelOf, isListed, isZone, radiusKm, nearText, pairKm, levels, levelNow, forget, zoneSvg, pxPerKm, listedHtml};

    /* ═════════════ 🗺 La Carte (app-carte.js) : par LCNDA_EXT.mapAfterDraw ═════════════ */
    let carteToken = 0;
    function carteAfterDraw(d) {
        const stage = document.getElementById('map-stage'); if (!stage || !d || A().state?.module !== 'carte') return;
        const st = A().state, pts = st.mapPoints || [];
        const ids = [...new Set([...pts.map(p => Number(p.place_id)), ...(d.groups || []).map(g => Number(g.place_id))].filter(x => x > 0))];
        const missing = ids.filter(i => !cache.has(i));
        if (missing.length) { const tk = ++carteToken; levels(missing).then(() => { if (tk === carteToken && st.mapLastDraw) carteAfterDraw(st.mapLastDraw); }); }
        let svg = stage.querySelector('svg.lpr-layer');
        const zones = (d.groups || []).filter(g => isZone(cache.get(Number(g.place_id)) || ''));
        const usePrecise = g => (st.mapLocationMode === 'precise' || st.mapLocationMode === 'combined') && g.precise_lat != null; // un point précis de l'événement : pas de zone
        let h = '';
        const ppk = lat => 256 * Math.pow(2, d.z) / (40075.016686 * Math.cos(lat * Math.PI / 180));
        zones.forEach(g => { if (usePrecise(g)) return; const lv = cache.get(Number(g.place_id)); h += zoneSvg(g._x, g._y, radiusKm(lv) * ppk(Number(g.latitude)), {level: lv, label: `${g.name || g.place_name || ''} — ${labelOf(lv)}`, cls: 'lpr-zone-carte'}); });
        if (h && !svg) { svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('class', 'lpr-layer'); svg.setAttribute('aria-hidden', 'true'); stage.insertBefore(svg, document.getElementById('map-overlay')); }
        if (svg) { svg.setAttribute('viewBox', `0 0 ${d.width} ${d.height}`); svg.innerHTML = h; }
        // les marqueurs : flous (dans leur zone), ou cachés (département, pays)
        stage.querySelectorAll('[data-map-group]').forEach(b => { const g = (d.groups || []).find(x => d.gKey(x) === String(b.dataset.mapGroup)); const lv = g ? cache.get(Number(g.place_id)) || '' : '';
            b.classList.toggle('lpr-vague', !!g && isZone(lv) && !usePrecise(g)); b.classList.toggle('lpr-hidden', !!g && isListed(lv)); });
        // la liste sous la carte
        const by = new Map(); pts.forEach(p => { const lv = cache.get(Number(p.place_id)) || ''; if (!isListed(lv)) return; const k = Number(p.place_id); const r = by.get(k) || {name: [p.name, p.county].filter(Boolean)[0] || p.place_name || '', level: lv, n: 0}; r.n++; by.set(k, r); });
        let box = document.querySelector('[data-lpr-listed]');
        const html = listedHtml([...by.values()].sort((a, b) => b.n - a.n));
        if (!html) { box?.remove(); return; }
        if (!box) { stage.insertAdjacentHTML('afterend', html); } else box.outerHTML = html;
    }
    (ext.mapAfterDraw = ext.mapAfterDraw || []).push(carteAfterDraw);

    /* ═════════════ Le choix de la précision (fiche du lieu, événement) ═════════════ */
    function chooserHtml(p, {compact = false} = {}) {
        const lv = p.level || '', g = p.guess || {}, ro = kiosk();
        const opts = [`<option value=""${lv ? '' : ' selected'}>${esc(T('Pas encore dit (dessiné comme avant)'))}</option>`, ...LEVELS.map(([v, ic, l]) => `<option value="${v}"${v === lv ? ' selected' : ''}>${ic} ${esc(T(l))}</option>`)].join('');
        const prop = !lv && g.level ? `<p class="lpr-guess">${esc(T('L’app propose : {l}', {l: labelOf(g.level)}))}${g.why && WHY[g.why] ? ` <small>(${esc(T(WHY[g.why]))})</small>` : ''}${ro ? '' : ` <button type="button" class="button small" data-lpr-take="${esc(g.level)}">✓ ${esc(T('Mettre cette précision'))}</button>`}</p>` : '';
        return `<div class="lpr-chooser${compact ? ' is-compact' : ''}" data-lpr-place="${Number(p.id)}"><label class="lpr-lab"><span>📍 ${esc(T('Ce qu’on sait de ce lieu'))}</span><select data-lpr-sel${ro ? ' disabled' : ''}>${opts}</select></label>${prop}
            ${compact ? '' : `<p class="lpr-pc"><b>✓</b> ${esc(T('la carte ne ment plus sur ce qu’on sait'))} · <i>✗</i> ${esc(T('à renseigner pour les anciens lieux (l’app propose une valeur d’après la façon dont le lieu est écrit)'))}</p>`}</div>`;
    }
    async function saveLevel(id, level, onDone) {
        if (kiosk()) return toast(T('Mode consultation : rien ne peut être modifié.'));
        try {
            const r = (await post('lieux_precision_set', {id, level})).result || {}; const before = r.before || {id, level: ''};
            forget(id); cache.set(Number(id), level); onDone?.(level);
            A().undoToast?.(T('Précision du lieu : {l}', {l: labelOf(level)}), {undo: async () => { await post('lieux_precision_set', {id, level: before.level || ''}); cache.set(Number(id), before.level || ''); onDone?.(before.level || ''); redrawMaps(); },
                redo: async () => { await post('lieux_precision_set', {id, level}); cache.set(Number(id), level); onDone?.(level); redrawMaps(); }});
            redrawMaps();
        } catch (e) { toast(e.message || String(e), 'error'); }
    }
    const redrawMaps = () => { if (A().state?.module === 'carte' && A().state.mapLastDraw) carteAfterDraw(A().state.mapLastDraw); };
    function bindChooser(box, p, ref = {el: box}) {
        // ref.el : le choix affiché en ce moment (↶ Annuler, plus tard, repeint celui-là, pas un ancien sorti de la page)
        const repaint = lv => { p.level = lv; const cur = ref.el; if (!cur?.isConnected) return; const n = document.createElement('div'); n.innerHTML = chooserHtml(p, {compact: cur.classList.contains('is-compact')}); const nb = n.firstElementChild; cur.replaceWith(nb); ref.el = nb; bindChooser(nb, p, ref); };
        box.querySelector('[data-lpr-sel]')?.addEventListener('change', e => saveLevel(p.id, e.target.value, repaint));
        box.querySelector('[data-lpr-take]')?.addEventListener('click', e => saveLevel(p.id, e.currentTarget.dataset.lprTake, repaint));
    }
    async function placeInfo(id) { const r = await api('lieux_precision', {id}); return r.place; }

    // la fiche du lieu (Monographie de commune) : sa partie
    (ext.monographSections = ext.monographSections || []).push({id: 'precision', icon: '📍', label: 'Ce qu’on sait de ce lieu (précision)', group: 'Le lieu', defaultOn: true,
        render: async (place, host) => { if (!Number(place?.id) || Number(place.id) < 0) return false; const p = await placeInfo(Number(place.id)); if (!p) return false;
            host.innerHTML = chooserHtml(p); bindChooser(host.firstElementChild, p); return true; }});

    /* ═════════════ 📍 Quel « Saint-Martin » ? ═════════════ */
    /** la petite carte : les communes (numérotées) et les lieux de la famille (points) */
    function homoMap(r, sel) {
        const C = r.candidates || [], F = r.family || [], W = 360, H = 220, pad = 22;
        const all = [...C.map(c => [c.lat, c.lon]), ...F]; if (!all.length) return '';
        let s = Math.min(...all.map(p => p[0])), n = Math.max(...all.map(p => p[0])), w = Math.min(...all.map(p => p[1])), e = Math.max(...all.map(p => p[1]));
        if (n - s < .2) { s -= .1; n += .1; } if (e - w < .2) { w -= .1; e += .1; }
        const k = Math.cos((s + n) / 2 * Math.PI / 180), sx = (W - 2 * pad) / ((e - w) * k), sy = (H - 2 * pad) / (n - s), sc = Math.min(sx, sy);
        const ox = (W - (e - w) * k * sc) / 2, oy = (H - (n - s) * sc) / 2, P = (lat, lon) => [ox + (lon - w) * k * sc, oy + (n - lat) * sc];
        const fam = F.map(([la, lo]) => { const [x, y] = P(la, lo); return `<circle class="lpr-hfam" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.5"/>`; }).join('');
        const cs = C.map((c, i) => { const [x, y] = P(c.lat, c.lon); return `<g class="lpr-hc${i === sel ? ' is-on' : ''}" data-lpr-hi="${i}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><rect x="-9" y="-9" width="18" height="18"/><text y="4" text-anchor="middle">${i + 1}</text><title>${esc(c.label)}</title></g>`; }).join('');
        return `<svg class="lpr-hmap" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(T('Les lieux de ce nom et les lieux de la famille'))}">${fam}${cs}</svg><p class="lpr-hleg"><span class="lpr-hdot"></span> ${esc(T('lieux de la famille'))}${r.span ? ` ${esc(r.span[0])}–${esc(r.span[1])}` : ''}</p>`;
    }
    function homoListHtml(r, sel) {
        const C = r.candidates || [];
        return `<ol class="lpr-hres">${C.map((c, i) => `<li class="${i === sel ? 'is-on' : ''}" data-lpr-hi="${i}" tabindex="0" role="button" aria-pressed="${i === sel}"><span class="lpr-hbar" style="width:${Math.max(2, Math.round(c.prob * .7))}px"></span><span class="lpr-hn"><b>${i + 1}.</b> ${esc(c.label)}${c.km != null ? ` <small>· ${esc(T('à {km} km des autres actes', {km: fmt(c.km)}))}</small>` : ''}</span><small class="lpr-hp">${esc(c.prob)} %</small></li>`).join('')}</ol>`;
    }
    /** le panneau : {r, onChoose(c), close} → élément */
    function homoPanel(r, {onChoose, title = ''} = {}) {
        let sel = 0; const box = document.createElement('section'); box.className = 'lpr-homo'; box.setAttribute('aria-label', title || T('Quel « {n} » ?', {n: r.name}));
        const why = r.n_acts ? T('Classés d’après la distance aux autres lieux de la famille entre {a} et {b} ({n} actes). C’est toi qui choisis.', {a: r.span?.[0] ?? '?', b: r.span?.[1] ?? '?', n: r.n_acts})
            : T('Pas d’autre lieu de la famille à cette époque : ils sont tous aussi probables. C’est toi qui choisis.');
        const paint = () => {
            box.innerHTML = `<header class="lpr-hh"><h4>📍 ${esc(title || T('Quel « {n} » ?', {n: r.name}))}</h4><button type="button" class="button small secondary" data-lpr-hx aria-label="${esc(T('Fermer'))}">×</button></header>
                <p class="lpr-hwhy">${esc(why)}</p><div class="lpr-htwo"><div>${homoMap(r, sel)}</div><div>${homoListHtml(r, sel)}
                ${kiosk() ? '' : `<p><button type="button" class="button small" data-lpr-hok>✓ ${esc(T('Choisir ce lieu'))}</button></p>`}
                <p class="lpr-pc"><b>✓</b> ${esc(T('évite de placer un ancêtre dans le mauvais village'))} · <i>✗</i> ${esc(T('une probabilité, pas une preuve'))}</p></div></div>`;
        };
        paint();
        box.addEventListener('click', e => {
            const hi = e.target.closest('[data-lpr-hi]'); if (hi) { sel = Number(hi.dataset.lprHi); paint(); box.querySelector(`li[data-lpr-hi="${sel}"]`)?.focus(); return; }
            if (e.target.closest('[data-lpr-hx]')) { box.remove(); return; }
            if (e.target.closest('[data-lpr-hok]')) { const c = (r.candidates || [])[sel]; if (c) onChoose?.(c, box); }
        });
        box.addEventListener('keydown', e => { const li = e.target.closest('li[data-lpr-hi]'); if (li && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); li.click(); } });
        return box;
    }
    const yearIn = s => { const m = String(s || '').match(/\b(1[0-9]{3}|20[0-9]{2})\b/); return m ? Number(m[1]) : ''; };

    /* ── dans l'événement : sous le choix du lieu ── */
    const evSeq = new WeakMap();
    async function eventPlace(form, item) {
        const host = form.querySelector('[data-place-picker]'); if (!host) return;
        let slot = form.querySelector('[data-lpr-ev]');
        if (!slot) { slot = document.createElement('div'); slot.className = 'lpr-ev'; slot.dataset.lprEv = '1'; host.after(slot); }
        const seq = (evSeq.get(form) || 0) + 1; evSeq.set(form, seq);
        slot.innerHTML = '';
        if (!item || (!item.id && !item.title)) return;
        const name = String(item.free ? item.title : (item.name || item.title || '')).split(',')[0].replace(/\s*\([^)]*\)\s*$/, '').trim();
        const id = Number(item.id) > 0 && !item.free ? Number(item.id) : 0;
        const el = form.elements, q = {name, event_id: Number(el.id?.value) || '', person_id: Number(el.person_id?.value) || '', family_id: Number(el.family_id?.value) || '', year: yearIn(el.date_text?.value)};
        const [p, r] = await Promise.all([id ? placeInfo(id).catch(() => null) : null, name.length >= 2 ? api('lieux_homonymes', q).catch(() => null) : null]);
        if (evSeq.get(form) !== seq) return;
        let h = '';
        const others = (r?.candidates || []);
        if (others.length > 1) h += `<p class="lpr-hask">📍 ${esc(T('{n} lieux s’appellent « {name} » : lequel ?', {n: others.length, name: r.name}))} <button type="button" class="button small secondary" data-lpr-homo-open>${esc(T('Voir sur la carte…'))}</button></p>`;
        slot.innerHTML = (p ? chooserHtml(p, {compact: true}) : '') + h;
        if (p) bindChooser(slot.querySelector('.lpr-chooser'), p);
        slot.querySelector('[data-lpr-homo-open]')?.addEventListener('click', () => {
            slot.querySelector('.lpr-homo')?.remove();
            const panel = homoPanel(r, {onChoose: c => chooseForEvent(form, c, panel)}); slot.appendChild(panel); panel.querySelector('li.is-on')?.focus();
        });
    }
    function chooseForEvent(form, c, panel) {
        const field = form.querySelector('[data-place-picker] .pk'); if (!field) return;
        const prev = {id: Number(field.querySelector(':scope > input[type=hidden]')?.value || 0) || 0, name: form.elements.place_name?.value || '', country: form.elements.country?.value || ''};
        const item = c.place_id ? {id: c.place_id, kind: 'place', title: c.name, name: c.name, group: 'base', meta: c.where || '', short: c.where || '', country: 'France', place_name: c.label} : {id: 0, free: true, kind: 'place', title: c.label, name: c.label};
        const apply = it => { window.LCNDA_PICKER?.pickerSet?.(field, it.free ? `txt:${it.title}` : it); if (form.elements.place_name) form.elements.place_name.value = it.free ? it.title : it.name; if (!it.free && form.elements.country && !form.elements.country.value) form.elements.country.value = 'France';
            field.dispatchEvent(new CustomEvent('picker-change', {bubbles: true, detail: {name: 'place_id', kind: 'place', item: it, lpr: true}})); };
        apply(item); panel?.remove();
        A().undoToast?.(T('Lieu choisi : {l}', {l: c.label}), {undo: () => { if (prev.id) apply({id: prev.id, kind: 'place', title: prev.name, name: prev.name}); else apply({free: true, title: prev.name, name: prev.name}); }, redo: () => apply(item)});
    }
    document.addEventListener('picker-change', e => {
        const form = e.target.closest?.('#event-form'); if (!form || !e.target.closest('[data-place-picker]')) return;
        eventPlace(form, e.detail?.item || null).catch(() => {});
    });
    // à l'ouverture d'un événement déjà rangé : la précision de son lieu
    const watchEventDialog = () => { const dlg = document.getElementById('event-dialog'); if (!dlg) return false;
        new MutationObserver(() => { if (!dlg.open) return; const form = dlg.querySelector('#event-form'); if (!form) return; form.querySelector('[data-lpr-ev]')?.replaceChildren();
            setTimeout(() => { const id = Number(form.querySelector('[data-place-picker] .pk > input[type=hidden]')?.value || 0); if (id > 0) eventPlace(form, {id, name: (form.elements.place_name?.value || '').split(',')[0]}).catch(() => {}); }, 150); })
            .observe(dlg, {attributes: true, attributeFilter: ['open']});
        return true; };
    if (!watchEventDialog()) document.addEventListener('DOMContentLoaded', watchEventDialog, {once: true});

    /* ── 📍 Lieux à placer : « Plusieurs communes » → Quel « … » ? ── */
    document.addEventListener('click', async e => {
        const b = e.target.closest?.('[data-lpr-homo]'); if (!b) return; e.preventDefault();
        const art = b.closest('[data-lap-id]'), id = Number(b.dataset.lprHomo), name = b.dataset.lprName || '';
        art?.querySelector('.lpr-homo')?.remove();
        try {
            const r = await api('lieux_homonymes', {name, place_id: id});
            if (!(r.candidates || []).length) return toast(T('Aucune commune de ce nom dans le référentiel livré.'));
            const panel = homoPanel(r, {onChoose: async c => {
                if (kiosk()) return toast(T('Mode consultation : rien ne peut être modifié.'));
                try {
                    const items = [{id, lat: c.lat, lon: c.lon, insee: c.insee || '', dept: c.dept || '', approx: false}];
                    const res = (await post('lieux_place', {items, what: 'all'})).result || {}; const before = res.before || [];
                    panel.remove(); await ext.lieuxAPlacer?.reload?.();
                    A().undoToast?.(T('« {a} » placé : {b}', {a: name, b: c.label}), {undo: async () => { await post('lieux_undo', {items: before}); await ext.lieuxAPlacer?.reload?.(); }, redo: async () => { await post('lieux_place', {items, what: 'all'}); await ext.lieuxAPlacer?.reload?.(); }});
                } catch (x) { toast(x.message || String(x), 'error'); }
            }});
            (art || b.parentElement).appendChild(panel); panel.querySelector('li.is-on')?.focus();
        } catch (x) { toast(x.message || String(x), 'error'); }
    });

    ext.lieuxPrecision = {...core, chooserHtml, homoPanel, homoMap, eventPlace, carteAfterDraw, _cache: cache};
})();
