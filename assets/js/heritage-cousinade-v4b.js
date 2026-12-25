/* LCNDA — 🎉 Cousinade, outils en plus (v4b) : l'onglet « 🗂 Organisation » d'une cousinade (heritage-cousinade.js l'appelle).
 *  💶 98  Budget : recettes et dépenses, ce qui reste à partager, la part par foyer (ou par personne) ;
 *  🕘 99  Programme de la journée (un ou plusieurs jours), à imprimer ou copier ;
 *  ✅ 100 Tâches : qui fait quoi, pour quand, fait ou pas ;
 *  🗳 101 Sondage de date : des dates proposées, une réponse par foyer (oui, peut-être, non), la meilleure choisie d'un clic ;
 *  🚗 102 Covoiturage (conducteur, d'où, places, passagers) et 🛏 hébergement (chez qui, lits, qui dort où) ;
 *  🗺 103 Carte des invités : la VILLE de chaque foyer, placée hors ligne, sur le fond hors ligne de l'app (jamais un serveur de
 *         tuiles extérieur, jamais Overpass) ; la distance jusqu'au lieu de la cousinade ;
 *  💭 104 Questionnaire souvenirs : les questions (à imprimer ou copier), les réponses notées, choisies pour le livret ;
 *  📖 105 Livret de la cousinade : couverture, programme, branches et invités, souvenirs, photos — à imprimer, ou
 *         « 📐 Améliorer dans l'atelier de mise en page ».
 * Rien n'est envoyé par l'app (pas de courriel automatique) : on copie un texte ou on fabrique un fichier, à partager soi-même.
 * Coordonnées des invités (adresse, téléphone, courriel) : données privées de vivants — tout ce qui en contient le dit (🔒) et
 * ne les met qu'à la demande. Mode consultation / appareil invité : rien (le serveur refuse : lib/cousinade_v4b.php).
 * Réglages : localStorage « genealogie-cousinade-v4b » (sous-onglet, part par foyer ou par personne, parties du livret).
 * Les calculs sont aussi chargés par Node (tests/test-outils-v4b.js) : module.exports = CORE.
 */
(function (root) {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    /* ═════════ calculs sans écran ═════════ */
    const num = v => { const f = typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(/\s/g, '').replace(',', '.')); return Number.isFinite(f) ? f : 0; };
    /** le budget : {inc, out, rest (à partager), units, share, byCat: [[cat, montant]]} — units : foyers ou personnes qui viennent */
    function budget(items, units) {
        let inc = 0, out = 0; const cat = new Map();
        (items || []).forEach(it => { const d = it.data || it, a = Math.max(0, num(d.amount)); if (d.dir === 'in') inc += a; else { out += a; const k = String(d.cat || '').trim() || '—'; cat.set(k, (cat.get(k) || 0) + a); } });
        const rest = Math.round((out - inc) * 100) / 100, u = Math.max(0, Math.floor(num(units)));
        return {inc: Math.round(inc * 100) / 100, out: Math.round(out * 100) / 100, rest, units: u, share: u > 0 && rest > 0 ? Math.ceil(rest / u * 100) / 100 : 0, byCat: [...cat].sort((a, b) => b[1] - a[1])};
    }
    /** combien de foyers et de personnes viennent (réponse « oui ») ; sans réponse encore : les invités */
    function comingUnits(guests, foyersOf) {
        const yes = (guests || []).filter(g => g.invited && g.answer === 'yes'), base = yes.length ? yes : (guests || []).filter(g => g.invited);
        const keys = new Set(base.map(g => String(g.foyer || '').trim() || 'g' + g.id));
        const persons = yes.length ? yes.reduce((n, g) => n + (Number(g.people_count) > 0 ? Number(g.people_count) : 1), 0) : base.length;
        return {foyers: typeof foyersOf === 'function' ? foyersOf(base) : keys.size, persons, answered: yes.length > 0};
    }
    const money = v => (Math.round(num(v) * 100) / 100).toLocaleString('fr-FR', {minimumFractionDigits: 2, maximumFractionDigits: 2}) + ' €';
    /** le programme dans l'ordre : jour, puis heure (les éléments sans heure à la fin du jour) */
    const progSort = items => [...(items || [])].sort((a, b) => (num(a.data.day) || 1) - (num(b.data.day) || 1) || String(a.data.time || '99').localeCompare(String(b.data.time || '99')) || a.position - b.position || a.id - b.id);
    /** le sondage : pour chaque date, oui / peut-être / non, et la meilleure (oui = 2, peut-être = 1) — foyers : les clés qui comptent */
    function pollTally(opts, foyerKeys) {
        const keys = new Set(foyerKeys || []);
        const rows = (opts || []).map(o => { const v = o.data.votes || {}; const c = {y: 0, m: 0, n: 0}; Object.entries(v).forEach(([k, x]) => { if ((!keys.size || keys.has(k)) && c[x] != null) c[x]++; }); return {id: o.id, label: o.data.label, ...c, score: c.y * 2 + c.m}; });
        const top = rows.reduce((m, r) => Math.max(m, r.score), 0);
        return rows.map(r => ({...r, best: top > 0 && r.score === top}));
    }
    const nextVote = v => ({'': 'y', y: 'm', m: 'n', n: ''})[v || ''];
    /** covoiturage et hébergement : places en tout, prises, libres ; qui vient (oui) sans place ni voiture notée */
    function rideStats(rides, lodges, guests) {
        let seats = 0, taken = 0, beds = 0, sleeping = 0; const placed = new Set(), housed = new Set();
        (rides || []).forEach(r => { const d = r.data; seats += Math.max(0, num(d.seats)); taken += (d.passengers || []).length; if (d.driver) placed.add(Number(d.driver)); (d.passengers || []).forEach(x => placed.add(Number(x))); });
        (lodges || []).forEach(l => { const d = l.data; beds += Math.max(0, num(d.beds)); sleeping += (d.guests || []).length; (d.guests || []).forEach(x => housed.add(Number(x))); if (d.host) housed.add(Number(d.host)); });
        const coming = (guests || []).filter(g => g.invited && g.answer === 'yes');
        return {seats, taken, free: Math.max(0, seats - taken), over: Math.max(0, taken - seats), beds, sleeping, freeBeds: Math.max(0, beds - sleeping), noRide: coming.filter(g => !placed.has(g.id)).map(g => g.id), notHoused: coming.filter(g => !housed.has(g.id)).map(g => g.id)};
    }
    /** la carte : projection Web Mercator (pixels du monde à un zoom) et le zoom qui fait tout tenir */
    const TILE = 256;
    const project = (lat, lon, z) => { const n = TILE * 2 ** z, la = Math.max(-85, Math.min(85, lat)) * Math.PI / 180; return {x: (lon + 180) / 360 * n, y: (1 - Math.log(Math.tan(la) + 1 / Math.cos(la)) / Math.PI) / 2 * n}; };
    function fitView(points, w, h, {min = 3, max = 12} = {}) {
        const P = (points || []).filter(p => Number.isFinite(p.lat) && Number.isFinite(p.lon));
        if (!P.length) return {z: 5, lat: 46.6, lon: 2.4};
        const lat = P.reduce((a, p) => a + p.lat, 0) / P.length, lon = P.reduce((a, p) => a + p.lon, 0) / P.length;
        for (let z = max; z >= min; z--) { const q = P.map(p => project(p.lat, p.lon, z)), xs = q.map(p => p.x), ys = q.map(p => p.y); if (Math.max(...xs) - Math.min(...xs) <= w - 60 && Math.max(...ys) - Math.min(...ys) <= h - 60) { const c = {x: (Math.max(...xs) + Math.min(...xs)) / 2, y: (Math.max(...ys) + Math.min(...ys)) / 2}; return {z, ...unproject(c.x, c.y, z)}; } }
        return {z: min, lat, lon};
    }
    function unproject(x, y, z) { const n = TILE * 2 ** z, lon = x / n * 360 - 180, m = Math.PI * (1 - 2 * y / n); return {lat: 180 / Math.PI * Math.atan(Math.sinh(m)), lon}; }
    const km = (a, b) => { const R = 6371, r = x => x * Math.PI / 180, dLa = r(b.lat - a.lat), dLo = r(b.lon - a.lon), s = Math.sin(dLa / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLo / 2) ** 2; return 2 * R * Math.asin(Math.min(1, Math.sqrt(s))); };
    /** les points d'une même ville réunis : [{city, lat, lon, ids}] */
    function groupPoints(points) { const m = new Map(); (points || []).forEach(p => { const k = `${p.lat},${p.lon}`; if (!m.has(k)) m.set(k, {city: p.city, lat: p.lat, lon: p.lon, ids: []}); m.get(k).ids.push(p.guest_id); }); return [...m.values()].sort((a, b) => b.ids.length - a.ids.length || String(a.city).localeCompare(String(b.city), 'fr')); }
    const DEFAULT_QUESTIONS = ['Quel est ton plus ancien souvenir de famille ?', 'Une personne de la famille qui t’a marqué, et pourquoi ?', 'Une recette, une chanson ou une expression de la famille ?', 'Un lieu où la famille se retrouvait ?', 'Une photo à partager le jour de la cousinade : qui, où, quand ?'];
    const CORE = {num, budget, comingUnits, money, progSort, pollTally, nextVote, rideStats, project, unproject, fitView, km, groupPoints, DEFAULT_QUESTIONS, TILE};
    if (typeof module === 'object' && module.exports) module.exports = CORE;
    if (!root || typeof root.document === 'undefined') return;

    /* ═════════ l'écran ═════════ */
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const A = () => root.LCNDA_APP, UI = () => root.LCNDA_UI, C = () => root.LCNDA_COUSINADE, I = () => ext.cousinadeInternals || {};
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const i18n = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const toast = (...a) => A().toast(...a);
    const ro = () => !!(root.document.body?.classList.contains('is-kiosk') || root.document.documentElement.classList.contains('base-readonly'));
    const get = (op, q = {}) => A().api('cousinade_v4b', {op, ...q});
    const post = body => A().api('cousinade_v4b_write', {}, {method: 'POST', body}).then(r => r?.result ?? r);
    const KEY = 'genealogie-cousinade-v4b';
    const pref = () => { try { const o = JSON.parse(localStorage.getItem(KEY) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (_) { return {}; } };
    const setPref = patch => { try { localStorage.setItem(KEY, JSON.stringify({...pref(), ...patch})); } catch (_) {} };
    const SUBS = [['budget', '💶 Budget'], ['prog', '🕘 Programme'], ['task', '✅ Tâches'], ['poll', '🗳 Sondage de date'], ['ride', '🚗 Covoiturage et hébergement'], ['map', '🗺 Carte des invités'], ['memory', '💭 Souvenirs'], ['book', '📖 Livret']];
    const PRIV = '🔒 Ce sont des données de personnes vivantes : ne partage ce fichier qu’avec ceux qui organisent.';
    let plan = {cid: 0, items: []};
    const of = kind => plan.items.filter(x => x.kind === kind);
    const gName = (d, id) => { const g = d.guests.find(x => x.id === Number(id)); return g ? C().fullName(g) : ''; };
    const guestsSorted = d => [...d.guests].filter(g => g.invited).sort((a, b) => C().fullName(a).localeCompare(C().fullName(b), 'fr'));
    async function load(d, force = false) { if (!force && plan.cid === d.id) return plan; const r = await get('plan', {id: d.id}); plan = {cid: d.id, items: r.items || []}; return plan; }
    function copy(text) {
        const done = () => toast(i18n('Texte copié : colle-le où tu veux (courriel, message…). Rien n’est envoyé par l’app.'), 'success');
        if (root.navigator?.clipboard?.writeText) return root.navigator.clipboard.writeText(text).then(done, () => fallback());
        fallback();
        function fallback() { const ta = root.document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0'; root.document.body.appendChild(ta); ta.select(); try { root.document.execCommand('copy'); done(); } catch (_) { toast(i18n('Copie impossible ici.'), 'error'); } ta.remove(); }
    }
    function download(name, text, type = 'text/csv;charset=utf-8') { const a = root.document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + text], {type})); a.download = name; root.document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
    const fileBase = d => (A().safeExportFilename ? A().safeExportFilename(d.title, 'cousinade') : 'cousinade');
    const csvOf = rows => rows.map(r => r.map(c => `"${String(root.LCNDA_APP?.csvSafe ? root.LCNDA_APP.csvSafe(c ?? '') : (/^[=+\-@\t\r]/.test(String(c ?? '')) ? "'" + (c ?? '') : (c ?? ''))).replace(/"/g, '""')}"`).join(';')).join('\r\n');

    /* ── enregistrer, supprimer, ↶ ── */
    async function saveItem(d, kind, data, id = 0, {msg = '', quiet = false} = {}) {
        let r; try { r = await post({op: 'item_save', cousinade_id: d.id, kind, id, data}); } catch (e) { toast(e.message, 'error'); return null; }
        await load(d, true); redraw();
        if (quiet) return r;
        if (r.created) A().undoToast(msg || i18n('Ajouté.'), {undo: async () => { await post({op: 'item_delete', cousinade_id: d.id, ids: [r.id]}); await load(d, true); redraw(); }});
        else A().undoToast(msg || i18n('Enregistré.'), {undo: async () => { await post({op: 'item_save', cousinade_id: d.id, kind, id: r.id, data: r.prev}); await load(d, true); redraw(); }});
        return r;
    }
    async function removeItem(d, id, msg) {
        let r; try { r = await post({op: 'item_delete', cousinade_id: d.id, ids: [id]}); } catch (e) { toast(e.message, 'error'); return; }
        await load(d, true); redraw();
        A().undoToast(msg || i18n('Supprimé.'), {undo: async () => { for (const tok of r.undo || []) await A().api('restore_project', {}, {method: 'POST', body: {undo: tok}}); await load(d, true); redraw(); }});
    }
    /** une petite fenêtre de saisie : fields = [{k, label, type, opts, ph, max}] */
    function editDialog(d, kind, title, fields, item = null, {msg = ''} = {}) {
        if (ro()) return;
        const v = item?.data || {};
        const guestOpts = cur => `<option value="0">—</option>${guestsSorted(d).map(g => `<option value="${g.id}"${Number(cur) === g.id ? ' selected' : ''}>${esc(C().fullName(g))}</option>`).join('')}`;
        const field = f => {
            const val = v[f.k] ?? f.def ?? '';
            if (f.type === 'guest') return `<label class="cv4-f"><span>${esc(i18n(f.label))}</span><select name="${f.k}">${guestOpts(val)}</select></label>`;
            if (f.type === 'guests') { const set = new Set((val || []).map(Number)); return `<fieldset class="cv4-f cv4-many"><legend>${esc(i18n(f.label))}</legend><div class="cv4-checks">${guestsSorted(d).map(g => `<label class="checkbox-line"><input type="checkbox" name="${f.k}" value="${g.id}"${set.has(g.id) ? ' checked' : ''}> ${esc(C().fullName(g))}</label>`).join('') || `${window.LCNDA_APP.empty(i18n('Aucun invité.'))}`}</div></fieldset>`; }
            if (f.type === 'select') return `<label class="cv4-f"><span>${esc(i18n(f.label))}</span><select name="${f.k}">${f.opts.map(([o, l]) => `<option value="${esc(o)}"${String(val) === String(o) ? ' selected' : ''}>${esc(i18n(l))}</option>`).join('')}</select></label>`;
            if (f.type === 'check') return `<label class="checkbox-line"><input type="checkbox" name="${f.k}"${val ? ' checked' : ''}> ${esc(i18n(f.label))}</label>`;
            if (f.type === 'textarea') return `<label class="cv4-f"><span>${esc(i18n(f.label))}</span><textarea name="${f.k}" rows="${f.rows || 3}" maxlength="${f.max || 600}">${esc(val)}</textarea></label>`;
            return `<label class="cv4-f"><span>${esc(i18n(f.label))}</span><input name="${f.k}" type="${f.type === 'number' ? 'number' : f.type === 'time' ? 'time' : 'text'}"${f.type === 'number' ? ` min="0" step="${f.step || 1}"${f.unit ? ` data-unit="${esc(f.unit)}"` : ''}` : ''} maxlength="${f.max || 160}" value="${esc(val)}" placeholder="${esc(f.ph ? i18n(f.ph) : '')}"></label>`;
        };
        ext.openDialog({eyebrow: i18n('🎉 COUSINADE'), title: i18n(title), submitLabel: item ? i18n('Enregistrer') : i18n('Ajouter'), body: `<div class="cv4-form">${fields.map(field).join('')}</div>`,
            onOpen: dg => { dg.classList.add('cv4-dlg'); setTimeout(() => dg.querySelector('input:not([type=checkbox]), textarea, select')?.focus(), 30); },
            onSubmit: async form => {
                const data = {...v};
                fields.forEach(f => {
                    if (f.type === 'guests') data[f.k] = [...form.querySelectorAll(`[name="${f.k}"]:checked`)].map(x => Number(x.value));
                    else if (f.type === 'check') data[f.k] = form.querySelector(`[name="${f.k}"]`).checked;
                    else if (f.type === 'guest' || f.type === 'number') data[f.k] = Number(form.querySelector(`[name="${f.k}"]`).value) || 0;
                    else data[f.k] = form.querySelector(`[name="${f.k}"]`).value;
                });
                const need = fields.find(f => f.required && !String(data[f.k] ?? '').trim());
                if (need) { toast(i18n('Remplis « {f} ».', {f: i18n(need.label)}), 'error'); return false; }
                return !!(await saveItem(d, kind, data, item?.id || 0, {msg}));
            }});
    }
    const rowBtns = (id, kind) => ro() ? '' : `<span class="cv4-rowbtns"><button type="button" class="icon-button small" data-cv4-edit="${id}" data-cv4-kind="${kind}" title="${esc(i18n('Modifier'))}" aria-label="${esc(i18n('Modifier'))}">✎</button><button type="button" class="icon-button small danger" data-cv4-del="${id}" title="${esc(i18n('Supprimer'))}" aria-label="${esc(i18n('Supprimer'))}">🗑</button></span>`;

    /* ── l'onglet ── */
    let host = null, curD = null;
    function redraw() { if (host?.isConnected && curD) draw(host, curD); }
    async function tab(body, d) {
        host = body; curD = d;
        // relu à chaque ouverture de l'onglet (un autre poste du réseau local, ou une autre fenêtre, a pu changer l'organisation)
        if (plan.cid !== d.id) body.innerHTML = UI().spinner(i18n('Lecture de l’organisation…'));
        try { await load(d, true); } catch (e) { body.innerHTML = UI().notice('error', e.message); return; }
        if (host !== body) return;
        draw(body, d);
    }
    function draw(body, d) {
        const more = (ext.cousinadeSubs || []).filter(x => x && x.key && typeof x.view === 'function'), all = [...SUBS, ...more.map(x => [x.key, x.label])]; // ✈️ 🚆 sous-onglets ajoutés par d’autres fichiers (heritage-vols-trains.js)
        let sub = pref().sub; if (!all.some(s => s[0] === sub)) sub = 'budget';
        body.innerHTML = `<div class="ui-filters cous-subs cv4-subs" role="tablist">${all.map(([k, l]) => `<button type="button" class="ui-chip${sub === k ? ' is-active' : ''}" role="tab" aria-selected="${sub === k}" data-cv4-sub="${k}">${esc(i18n(l))}</button>`).join('')}</div><div class="cv4-body" data-cv4-body></div>`;
        const sb = body.querySelector('[data-cv4-body]');
        const own = ({budget: vBudget, prog: vProg, task: vTask, poll: vPoll, ride: vRide, map: vMap, memory: vMemory, book: vBook})[sub];
        if (own) own(sb, d); else more.find(x => x.key === sub).view(sb, d, {ro: ro()});
    }

    /* 💶 98. Budget */
    const BUDGET_F = [{k: 'label', label: 'Quoi', required: true, ph: 'Location de la salle'}, {k: 'dir', label: 'Sorte', type: 'select', opts: [['out', 'Dépense'], ['in', SENS('Recette', 'income')]]}, {k: 'amount', label: 'Montant', type: 'number', step: '0.01', unit: '€'},
        {k: 'cat', label: 'Catégorie', ph: 'Repas, salle, décoration…'}, {k: 'who', label: 'Payé ou reçu par', ph: 'Paul MAZAUD'}, {k: 'paid', label: 'Déjà payé', type: 'check'}];
    function vBudget(sb, d) {
        const items = of('budget'), p = pref(), mode = p.share === 'person' ? 'person' : 'foyer';
        const u = comingUnits(d.guests, list => C().foyers(list, {all: true}).length), B = budget(items, mode === 'person' ? u.persons : u.foyers);
        sb.innerHTML = `<div class="cv4-cards">
                <div class="cv4-card"><small>${esc(i18n('Dépenses'))}</small><b>${esc(money(B.out))}</b></div>
                <div class="cv4-card"><small>${esc(i18n('Recettes', {ctx: 'income'}))}</small><b>${esc(money(B.inc))}</b></div>
                <div class="cv4-card"><small>${esc(i18n('Reste à partager'))}</small><b>${esc(money(Math.max(0, B.rest)))}</b></div>
                <div class="cv4-card is-main"><small>${esc(mode === 'person' ? i18n('Part par personne') : i18n('Part par foyer'))}</small><b data-cv4-share>${esc(money(B.share))}</b><small class="muted">${esc(i18n('{n} qui viennent', {n: B.units}))}${u.answered ? '' : ' · ' + esc(i18n('pas encore de réponse : les invités'))}</small></div></div>
            <div class="cv4-bar"><div class="segmented" role="group" aria-label="${esc(i18n('Partager'))}"><button type="button" class="${mode === 'foyer' ? 'is-active' : ''}" data-cv4-share-mode="foyer">${esc(i18n('par foyer'))}</button><button type="button" class="${mode === 'person' ? 'is-active' : ''}" data-cv4-share-mode="person">${esc(i18n('par personne'))}</button></div>
                <span class="spacer"></span>${ro() ? '' : `<button type="button" class="button" data-cv4-add="budget">＋ ${esc(i18n('Ajouter une ligne'))}</button>`}<button type="button" class="button secondary" data-cv4-csv="budget"${items.length ? '' : ' disabled'}>⤓ ${esc(i18n('Exporter en CSV'))}</button></div>
            ${items.length ? `<div class="cous-tablewrap"><table class="data-table cv4-table"><thead><tr><th scope="col">${esc(i18n('Quoi'))}</th><th scope="col">${esc(i18n('Catégorie'))}</th><th scope="col" class="cv4-r">${esc(i18n('Montant'))}</th><th scope="col">${esc(i18n('Payé ou reçu par'))}</th><th scope="col">${esc(i18n('Payé'))}</th><th scope="col"></th></tr></thead><tbody>
                ${items.map(it => `<tr><td>${it.data.dir === 'in' ? '<span class="cv4-in" aria-hidden="true">＋</span>' : '<span class="cv4-out" aria-hidden="true">−</span>'} ${esc(it.data.label)}</td><td>${esc(it.data.cat)}</td><td class="cv4-r">${esc(money(it.data.amount))}</td><td>${esc(it.data.who)}</td><td><input type="checkbox" data-cv4-toggle="${it.id}" data-cv4-field="paid"${it.data.paid ? ' checked' : ''}${ro() ? ' disabled' : ''} aria-label="${esc(i18n('Payé'))}"></td><td>${rowBtns(it.id, 'budget')}</td></tr>`).join('')}
                </tbody></table></div>${B.byCat.length > 1 ? `<p class="muted cv4-cats">${B.byCat.map(([k, a]) => `${esc(k)} : ${esc(money(a))}`).join(' · ')}</p>` : ''}` : `${window.LCNDA_APP.empty(i18n('Aucune ligne : ajoute la salle, le traiteur, les boissons… et ce que chacun a déjà donné.'))}`}`;
    }

    /* 🕘 99. Programme */
    const PROG_F = [{k: 'day', label: 'Jour', type: 'number', def: 1}, {k: 'time', label: 'Début', type: 'time'}, {k: 'end', label: 'Fin', type: 'time'}, {k: 'title', label: 'Quoi', required: true, ph: 'Apéritif dans le jardin'}, {k: 'place', label: 'Où', ph: 'Salle des fêtes'}, {k: 'note', label: 'Note', type: 'textarea'}];
    const progLine = it => `${it.data.time || '—'}${it.data.end ? '–' + it.data.end : ''}  ${it.data.title}${it.data.place ? ' (' + it.data.place + ')' : ''}`;
    function progText(d) { const L = progSort(of('prog')), days = new Set(L.map(x => x.data.day || 1)); let out = `${d.title}\n${[d.date_text, d.place_text].filter(Boolean).join(' · ')}\n`; let day = 0; L.forEach(it => { if (days.size > 1 && (it.data.day || 1) !== day) { day = it.data.day || 1; out += `\n${i18n('Jour {n}', {n: day})}\n`; } out += progLine(it) + '\n'; }); return out.trim() + '\n'; }
    function vProg(sb, d) {
        const L = progSort(of('prog')), multi = new Set(L.map(x => x.data.day || 1)).size > 1; let day = 0;
        sb.innerHTML = `<div class="cv4-bar"><span class="spacer"></span>${ro() ? '' : `<button type="button" class="button" data-cv4-add="prog">＋ ${esc(i18n('Ajouter un moment'))}</button>`}<button type="button" class="button secondary" data-cv4-print="prog"${L.length ? '' : ' disabled'}>🖨 ${esc(i18n('Imprimer'))}</button><button type="button" class="button secondary" data-cv4-copy="prog"${L.length ? '' : ' disabled'}>📋 ${esc(i18n('Copier le texte'))}</button></div>
            ${L.length ? `<ol class="cv4-prog">${L.map(it => { const h = multi && (it.data.day || 1) !== day ? `<li class="cv4-day">${esc(i18n('Jour {n}', {n: (day = it.data.day || 1)}))}</li>` : ''; return `${h}<li class="cv4-item"><b class="cv4-time">${esc(it.data.time || '—')}${it.data.end ? `<small>–${esc(it.data.end)}</small>` : ''}</b><span class="cv4-what"><b>${esc(it.data.title)}</b>${it.data.place ? `<small class="muted">📍 ${esc(it.data.place)}</small>` : ''}${it.data.note ? `<small>${esc(it.data.note)}</small>` : ''}</span>${rowBtns(it.id, 'prog')}</li>`; }).join('')}</ol>`
                : `${window.LCNDA_APP.empty(i18n('Aucun moment : accueil, repas, photo de groupe, jeux, visite…'))}`}`;
    }

    /* ✅ 100. Tâches */
    const TASK_F = [{k: 'title', label: 'Quoi faire', required: true, ph: 'Réserver la salle'}, {k: 'guest', label: 'Qui (un invité)', type: 'guest'}, {k: 'who', label: 'ou quelqu’un d’autre', ph: 'le traiteur'}, {k: 'due', label: 'Pour quand', ph: '15 mai'}, {k: 'note', label: 'Note', type: 'textarea'}, {k: 'done', label: 'Fait', type: 'check'}];
    function vTask(sb, d) {
        const all = of('task'), onlyTodo = !!pref().todoOnly, L = onlyTodo ? all.filter(x => !x.data.done) : all, done = all.filter(x => x.data.done).length;
        sb.innerHTML = `<div class="cv4-bar"><p class="cv4-big">${esc(i18n('{done} faites sur {n}', {done, n: all.length}))}</p><label class="checkbox-line"><input type="checkbox" data-cv4-todo${onlyTodo ? ' checked' : ''}> ${esc(i18n('Seulement ce qui reste à faire'))}</label><span class="spacer"></span>${ro() ? '' : `<button type="button" class="button" data-cv4-add="task">＋ ${esc(i18n('Ajouter une tâche'))}</button>`}<button type="button" class="button secondary" data-cv4-copy="task"${all.length ? '' : ' disabled'}>📋 ${esc(i18n('Copier le texte'))}</button></div>
            ${L.length ? `<ul class="cv4-tasks">${L.map(it => `<li class="cv4-item${it.data.done ? ' is-done' : ''}"><input type="checkbox" data-cv4-toggle="${it.id}" data-cv4-field="done"${it.data.done ? ' checked' : ''}${ro() ? ' disabled' : ''} aria-label="${esc(i18n('Fait'))}"><span class="cv4-what"><b>${esc(it.data.title)}</b><small class="muted">${esc([gName(d, it.data.guest) || it.data.who, it.data.due && i18n('pour le {d}', {d: it.data.due})].filter(Boolean).join(' · ') || i18n('personne encore'))}</small>${it.data.note ? `<small>${esc(it.data.note)}</small>` : ''}</span>${rowBtns(it.id, 'task')}</li>`).join('')}</ul>`
                : `<p class="muted">${esc(all.length ? i18n('Tout est fait !') : i18n('Aucune tâche : la salle, les invitations, le repas, les photos, le livret…'))}</p>`}`;
    }
    const taskText = d => of('task').map(it => `${it.data.done ? '☑' : '☐'} ${it.data.title}${gName(d, it.data.guest) || it.data.who ? ' — ' + (gName(d, it.data.guest) || it.data.who) : ''}${it.data.due ? ' (' + it.data.due + ')' : ''}`).join('\n') + '\n';

    /* 🗳 101. Sondage de date */
    const POLL_F = [{k: 'label', label: 'Date proposée', required: true, ph: 'samedi 14 août'}, {k: 'note', label: 'Note', ph: 'avec le dimanche'}];
    const VOTE = {y: ['✓', 'Oui', 'is-y'], m: ['~', 'Peut-être', 'is-m'], n: ['✗', 'Non', 'is-n'], '': ['·', 'Sans réponse', 'is-0']};
    function vPoll(sb, d) {
        const opts = of('poll'), fs = C().foyers(d.guests), T = pollTally(opts, fs.map(f => f.key));
        sb.innerHTML = `<div class="cv4-bar"><p class="muted">${esc(i18n('Une réponse par foyer. Clique une case : oui, peut-être, non.'))}</p><span class="spacer"></span>${ro() ? '' : `<button type="button" class="button" data-cv4-add="poll">＋ ${esc(i18n('Proposer une date'))}</button>`}<button type="button" class="button secondary" data-cv4-copy="poll"${opts.length ? '' : ' disabled'}>📋 ${esc(i18n('Copier le texte du sondage'))}</button></div>
            ${opts.length ? `<div class="cous-tablewrap"><table class="data-table cv4-poll"><thead><tr><th scope="col">${esc(i18n('Foyer'))}</th>${opts.map(o => `<th scope="col"><span class="cv4-plabel">${esc(o.data.label)}</span>${o.data.note ? `<small class="muted">${esc(o.data.note)}</small>` : ''}${rowBtns(o.id, 'poll')}</th>`).join('')}</tr></thead><tbody>
                ${fs.map(f => `<tr><th scope="row">${esc(f.name)}</th>${opts.map(o => { const v = (o.data.votes || {})[f.key] || '', V = VOTE[v]; return `<td><button type="button" class="cv4-vote ${V[2]}" data-cv4-vote="${o.id}" data-cv4-foyer="${esc(f.key)}" title="${esc(i18n(V[1]))}" aria-label="${esc(f.name)} · ${esc(o.data.label)} : ${esc(i18n(V[1]))}"${ro() ? ' disabled' : ''}>${V[0]}</button></td>`; }).join('')}</tr>`).join('')}
                </tbody><tfoot><tr><th scope="row">${esc(i18n('Total'))}</th>${T.map(r => `<td class="${r.best ? 'is-best' : ''}"><b>${r.y}</b> ✓ · ${r.m} ~ · ${r.n} ✗${r.best && !ro() ? `<br><button type="button" class="button small" data-cv4-pick="${r.id}">✓ ${esc(i18n('Choisir cette date'))}</button>` : ''}</td>`).join('')}</tr></tfoot></table></div>`
                : `<p class="muted">${esc(i18n('Propose deux ou trois dates, puis note la réponse de chaque foyer.'))}</p>`}`;
    }
    const pollText = d => `${d.title}\n${i18n('Quelle date te va le mieux ? Réponds oui, peut-être ou non pour chacune :')}\n${of('poll').map(o => `  • ${o.data.label}${o.data.note ? ' (' + o.data.note + ')' : ''}`).join('\n')}\n`;

    /* 🚗🛏 102. Covoiturage et hébergement */
    const RIDE_F = [{k: 'driver', label: 'Conducteur', type: 'guest'}, {k: 'from', label: 'Part de', ph: 'Tulle'}, {k: 'seats', label: 'Places libres', type: 'number', def: 3}, {k: 'when', label: 'Quand', ph: 'samedi 9 h'}, {k: 'passengers', label: 'Passagers', type: 'guests'}, {k: 'note', label: 'Note', type: 'textarea'}];
    const LODGE_F = [{k: 'host', label: 'Chez (un invité)', type: 'guest'}, {k: 'label', label: 'ou un lieu', ph: 'Gîte du Moulin'}, {k: 'beds', label: 'Couchages', type: 'number', def: 2}, {k: 'nights', label: 'Nuits', ph: 'vendredi et samedi'}, {k: 'guests', label: 'Qui dort là', type: 'guests'}, {k: 'note', label: 'Note', type: 'textarea'}];
    function vRide(sb, d) {
        const rides = of('ride'), lodges = of('lodge'), S = rideStats(rides, lodges, d.guests), names = ids => ids.map(x => gName(d, x)).filter(Boolean).join(', ');
        sb.innerHTML = `<div class="cv4-cards"><div class="cv4-card"><small>${esc(i18n('Places en voiture'))}</small><b>${S.taken} / ${S.seats}</b><small class="muted">${esc(i18n('{n} libres', {n: S.free}))}</small></div><div class="cv4-card"><small>${esc(i18n('Couchages'))}</small><b>${S.sleeping} / ${S.beds}</b><small class="muted">${esc(i18n('{n} libres', {n: S.freeBeds}))}</small></div></div>
            ${S.over ? UI().notice('warn', i18n('Plus de passagers que de places : {n} de trop.', {n: S.over})) : ''}
            <div class="cv4-bar"><span class="spacer"></span>${ro() ? '' : `<button type="button" class="button" data-cv4-add="ride">＋ ${esc(i18n('Une voiture'))}</button><button type="button" class="button" data-cv4-add="lodge">＋ ${esc(i18n('Un hébergement'))}</button>`}<button type="button" class="button secondary" data-cv4-copy="ride"${rides.length || lodges.length ? '' : ' disabled'}>📋 ${esc(i18n('Copier le récapitulatif…'))}</button></div>
            <div class="cv4-grid2"><section><h3 class="cv4-h">🚗 ${esc(i18n('Covoiturage'))}</h3>${rides.length ? rides.map(r => { const free = Math.max(0, (r.data.seats || 0) - (r.data.passengers || []).length); return `<article class="cv4-box"><header><b>${esc(gName(d, r.data.driver) || i18n('Conducteur à trouver'))}</b>${rowBtns(r.id, 'ride')}</header><p class="muted">${esc([r.data.from && i18n('part de {v}', {v: r.data.from}), r.data.when].filter(Boolean).join(' · '))}</p><p>${esc(i18n('Passagers'))} : ${esc(names(r.data.passengers || []) || '—')}</p><p>${UI().badge(i18n('{n} libres', {n: free}), free ? 'green' : 'grey')}</p>${r.data.note ? `<p class="muted">${esc(r.data.note)}</p>` : ''}</article>`; }).join('') : `${window.LCNDA_APP.empty(i18n('Aucune voiture notée.'))}`}</section>
                <section><h3 class="cv4-h">🛏 ${esc(i18n('Hébergement'))}</h3>${lodges.length ? lodges.map(l => `<article class="cv4-box"><header><b>${esc(gName(d, l.data.host) ? i18n('chez {nm}', {nm: gName(d, l.data.host)}) : (l.data.label || i18n('Hébergement')))}</b>${rowBtns(l.id, 'lodge')}</header><p class="muted">${esc([l.data.host && l.data.label, l.data.nights].filter(Boolean).join(' · '))}</p><p>${esc(i18n('Qui dort là'))} : ${esc(names(l.data.guests || []) || '—')}</p><p>${UI().badge(i18n('{n} libres', {n: Math.max(0, (l.data.beds || 0) - (l.data.guests || []).length)}), 'blue')}</p>${l.data.note ? `<p class="muted">${esc(l.data.note)}</p>` : ''}</article>`).join('') : `${window.LCNDA_APP.empty(i18n('Aucun hébergement noté.'))}`}</section></div>
            ${S.noRide.length ? `<details class="cv4-more"><summary>${esc(i18n('Viennent, sans voiture notée : {n}', {n: S.noRide.length}))}</summary><p>${esc(names(S.noRide))}</p></details>` : ''}`;
    }
    function rideCopy(d) {
        ext.openDialog({eyebrow: i18n('🎉 COUSINADE'), title: i18n('📋 Copier le récapitulatif'), submitLabel: i18n('📋 Copier'),
            body: `<p>${esc(i18n('Le texte du covoiturage et de l’hébergement, à coller dans un message.'))}</p>${UI().checkHtml(i18n('Avec les villes et les téléphones'), {checked: false, attrs: 'name="contacts"', sub: i18n(PRIV)})}`,
            onSubmit: form => {
                const withC = form.querySelector('[name=contacts]').checked, g = id => d.guests.find(x => x.id === Number(id)), nm = id => (g(id) ? C().fullName(g(id)) : ''), tel = id => (withC && g(id)?.phone ? ` (${g(id).phone})` : '');
                let out = `${d.title}\n\n${i18n('Covoiturage')}\n`;
                of('ride').forEach(r => { out += `• ${nm(r.data.driver) || i18n('Conducteur à trouver')}${tel(r.data.driver)}${withC && r.data.from ? ' — ' + i18n('part de {v}', {v: r.data.from}) : ''}${r.data.when ? ' — ' + r.data.when : ''} : ${(r.data.passengers || []).map(nm).filter(Boolean).join(', ') || '—'} (${i18n('{n} libres', {n: Math.max(0, (r.data.seats || 0) - (r.data.passengers || []).length)})})\n`; });
                out += `\n${i18n('Hébergement')}\n`;
                of('lodge').forEach(l => { out += `• ${nm(l.data.host) ? i18n('chez {nm}', {nm: nm(l.data.host)}) + tel(l.data.host) : l.data.label}${l.data.nights ? ' — ' + l.data.nights : ''} : ${(l.data.guests || []).map(nm).filter(Boolean).join(', ') || '—'}\n`; });
                copy(out);
            }});
    }

    /* 🗺 103. Carte des invités (hors ligne) */
    const tileUrl = (z, x, y) => (A().offlineTileUrl ? A().offlineTileUrl(z, x, y) : `api.php?action=offline_tile&z=${z}&x=${x}&y=${y}`);
    async function vMap(sb, d) {
        sb.innerHTML = `${UI().notice('info', i18n('🔒 Carte faite sur cet ordinateur, sur le fond hors ligne de l’app : seule la ville de chaque foyer sert (jamais la rue), et rien ne part sur Internet.'))}<div data-cv4-map>${UI().spinner(i18n('Placement des villes…'))}</div>`;
        let G; try { G = await get('geo', {id: d.id}); } catch (e) { sb.querySelector('[data-cv4-map]').innerHTML = UI().notice('error', e.message); return; }
        const box = sb.querySelector('[data-cv4-map]'); if (!box) return;
        const groups = groupPoints(G.points || []), br = I().branchesOf ? I().branchesOf(d) : [], colorOf = id => { const g = d.guests.find(x => x.id === id); const c = br.find(b => b.id === g?.branch_id)?.color; return /^#[0-9a-f]{3,8}$/i.test(String(c || '')) ? c : '#555'; }; // dans un style : une couleur, rien d’autre
        const venue = G.venue && Number.isFinite(G.venue.lat) ? G.venue : null;
        box.innerHTML = `<div class="cv4-map" data-cv4-mapview tabindex="0" aria-label="${esc(i18n('Carte des invités'))}"><div class="cv4-tiles" data-cv4-tiles></div><div class="cv4-zoom"><button type="button" class="icon-button small" data-cv4-z="1" aria-label="${esc(i18n('Zoom avant'))}">＋</button><button type="button" class="icon-button small" data-cv4-z="-1" aria-label="${esc(i18n('Zoom arrière'))}">−</button></div><small class="cv4-credit">${esc(i18n('Fond hors ligne de l’app'))}</small></div>
            ${groups.length ? `<div class="cous-tablewrap"><table class="data-table cv4-table"><thead><tr><th scope="col">${esc(i18n('Ville'))}</th><th scope="col">${esc(i18n('Invités'))}</th>${venue ? `<th scope="col" class="cv4-r">${esc(i18n('Jusqu’à la cousinade'))}</th>` : ''}</tr></thead><tbody>${groups.map(gp => `<tr><td>${esc(gp.city)}</td><td>${gp.ids.map(id => `<span class="cv4-pin-dot" style="--cv4-c:${esc(colorOf(id))}"></span>${esc(gName(d, id))}`).join('<br>')}</td>${venue ? `<td class="cv4-r">${esc(i18n('{n} km', {n: Math.round(km(gp, venue))}))}</td>` : ''}</tr>`).join('')}</tbody></table></div>` : `${window.LCNDA_APP.empty(i18n('Aucune ville connue : complète la ville des invités (onglet 👥 Invités).'))}`}
            ${G.missing ? `<p class="muted">${esc(i18n('{n} invités sans ville placée (ville absente, ou inconnue hors ligne).', {n: G.missing}))}</p>` : ''}`;
        const view = box.querySelector('[data-cv4-mapview]'), tiles = box.querySelector('[data-cv4-tiles]');
        const pts = [...groups, ...(venue ? [venue] : [])];
        let V = null;
        const paint = () => {
            const w = view.clientWidth || 600, h = view.clientHeight || 360; if (!V) V = fitView(pts, w, h);
            const c = project(V.lat, V.lon, V.z), x0 = c.x - w / 2, y0 = c.y - h / 2, n = 2 ** V.z; let html = '';
            for (let ty = Math.floor(y0 / TILE); ty <= Math.floor((y0 + h) / TILE); ty++) { if (ty < 0 || ty >= n) continue; for (let tx = Math.floor(x0 / TILE); tx <= Math.floor((x0 + w) / TILE); tx++) html += `<img class="cv4-tile" alt="" draggable="false" src="${esc(tileUrl(V.z, ((tx % n) + n) % n, ty))}" style="left:${Math.round(tx * TILE - x0)}px;top:${Math.round(ty * TILE - y0)}px">`; }
            groups.forEach(gp => { const p = project(gp.lat, gp.lon, V.z), r = Math.min(22, 8 + gp.ids.length * 2); html += `<span class="cv4-pin" style="left:${Math.round(p.x - x0)}px;top:${Math.round(p.y - y0)}px;--cv4-c:${esc(colorOf(gp.ids[0]))};--cv4-r:${r}px" title="${esc(gp.city)} : ${esc(gp.ids.map(id => gName(d, id)).join(', '))}">${gp.ids.length > 1 ? gp.ids.length : ''}</span>`; });
            if (venue) { const p = project(venue.lat, venue.lon, V.z); html += `<span class="cv4-venue" style="left:${Math.round(p.x - x0)}px;top:${Math.round(p.y - y0)}px" title="${esc(i18n('Lieu de la cousinade'))}">🎉</span>`; }
            tiles.innerHTML = html;
        };
        paint();
        view.querySelectorAll('[data-cv4-z]').forEach(b => b.addEventListener('click', () => { V.z = Math.max(2, Math.min(14, V.z + Number(b.dataset.cv4Z))); paint(); }));
        let drag = null;
        view.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; drag = {x: e.clientX, y: e.clientY, c: project(V.lat, V.lon, V.z)}; view.setPointerCapture?.(e.pointerId); });
        view.addEventListener('pointermove', e => { if (!drag) return; const u = unproject(drag.c.x - (e.clientX - drag.x), drag.c.y - (e.clientY - drag.y), V.z); V.lat = u.lat; V.lon = u.lon; paint(); });
        const stop = () => { drag = null; }; view.addEventListener('pointerup', stop); view.addEventListener('pointercancel', stop);
        view.addEventListener('keydown', e => { const k = {ArrowLeft: [-60, 0], ArrowRight: [60, 0], ArrowUp: [0, -60], ArrowDown: [0, 60]}[e.key]; if (k) { e.preventDefault(); const c = project(V.lat, V.lon, V.z), u = unproject(c.x + k[0], c.y + k[1], V.z); V.lat = u.lat; V.lon = u.lon; paint(); } else if (e.key === '+' || e.key === '-') { V.z = Math.max(2, Math.min(14, V.z + (e.key === '+' ? 1 : -1))); paint(); } });
    }

    /* 💭 104. Questionnaire souvenirs */
    const MQ_F = [{k: 'text', label: 'La question', required: true, max: 300}];
    function vMemory(sb, d) {
        const qs = of('mq'), ans = of('memory');
        sb.innerHTML = `<div class="cv4-bar"><h3 class="cv4-h">❓ ${esc(i18n('Les questions'))}</h3><span class="spacer"></span>${ro() ? '' : `<button type="button" class="button secondary" data-cv4-add="mq">＋ ${esc(i18n('Une question'))}</button>${qs.length ? '' : `<button type="button" class="button secondary" data-cv4-mqdef>＋ ${esc(i18n('Questions proposées'))}</button>`}`}<button type="button" class="button secondary" data-cv4-print="mq"${qs.length ? '' : ' disabled'}>🖨 ${esc(i18n('Imprimer le questionnaire'))}</button><button type="button" class="button secondary" data-cv4-copy="mq"${qs.length ? '' : ' disabled'}>📋 ${esc(i18n('Copier les questions'))}</button></div>
            ${qs.length ? `<ol class="cv4-qs">${qs.map(q => `<li class="cv4-item"><span class="cv4-what">${esc(q.data.text)}</span>${rowBtns(q.id, 'mq')}</li>`).join('')}</ol>` : `<p class="muted">${esc(i18n('Pose quelques questions aux invités : leurs réponses iront dans le livret.'))}</p>`}
            <div class="cv4-bar"><h3 class="cv4-h">💭 ${esc(i18n('Les réponses'))}</h3><span class="spacer"></span>${ro() ? '' : `<button type="button" class="button" data-cv4-add="memory"${qs.length ? '' : ' disabled'}>＋ ${esc(i18n('Noter une réponse'))}</button>`}</div>
            ${ans.length ? `<ul class="cv4-answers">${ans.map(a => `<li class="cv4-box"><header><b>${esc(gName(d, a.data.guest) || a.data.who || i18n('Anonyme'))}</b>${a.data.book ? UI().badge(i18n('dans le livret'), 'green') : ''}${rowBtns(a.id, 'memory')}</header><p class="muted">${esc(qs.find(q => q.id === a.data.q)?.data.text || a.data.question || '')}</p><p class="cv4-answer">${esc(a.data.answer)}</p></li>`).join('')}</ul>` : `${window.LCNDA_APP.empty(i18n('Aucune réponse notée.'))}`}`;
    }
    const memF = d => [{k: 'q', label: 'La question', type: 'select', opts: of('mq').map(q => [String(q.id), q.data.text])}, {k: 'guest', label: 'Qui répond (un invité)', type: 'guest'}, {k: 'who', label: 'ou quelqu’un d’autre', ph: 'tante Jeanne'}, {k: 'answer', label: 'La réponse', type: 'textarea', rows: 6, max: 6000, required: true}, {k: 'book', label: 'Dans le livret', type: 'check', def: true}];
    const mqText = d => `${d.title} — ${i18n('Questionnaire souvenirs')}\n\n${of('mq').map((q, i) => `${i + 1}. ${q.data.text}\n`).join('\n')}`;

    /* 📖 105. Livret */
    const BOOK_PARTS = [['cover', 'Couverture'], ['prog', 'Programme'], ['branches', 'Les branches et les invités'], ['memories', 'Souvenirs'], ['album', 'Photos de l’album']];
    const bookOpt = () => ({cover: true, prog: true, branches: true, memories: true, album: true, ...(pref().book || {})});
    function vBook(sb, d) {
        const o = bookOpt();
        sb.innerHTML = `<p>${esc(i18n('Un livret à offrir le jour de la cousinade : il reprend ce que tu as préparé ici. Les adresses, téléphones et courriels n’y sont jamais.'))}</p>
            <div class="cv4-checks cv4-bookparts">${BOOK_PARTS.map(([k, l]) => `<label class="checkbox-line"><input type="checkbox" data-cv4-bookpart="${k}"${o[k] ? ' checked' : ''}> ${esc(i18n(l))}</label>`).join('')}</div>
            <div class="cv4-bar"><button type="button" class="button" data-cv4-book="print">🖨 ${esc(i18n('Imprimer ou PDF'))}</button><button type="button" class="button secondary" data-cv4-book="layout">📐 ${esc(i18n('Améliorer dans l’atelier de mise en page'))}</button></div>
            <div class="cv4-bookprev" data-cv4-bookprev>${bookSections(d, o).map(s => `<section><h4>${esc(s.title)}</h4>${s.paras.slice(0, 6).map(p => `<p class="${p.head ? 'cv4-ph' : ''}">${esc(p.text)}</p>`).join('')}${s.paras.length > 6 ? `<p class="muted">…</p>` : ''}</section>`).join('')}</div>`;
    }
    /** les parties du livret : [{key, title, paras: [{text, head}]}] — jamais de coordonnées */
    function bookSections(d, o = bookOpt()) {
        const S = [];
        if (o.cover) S.push({key: 'cover', title: d.title, paras: [d.ancestor_name ? {text: i18n('Les descendants de {nm}', {nm: d.ancestor_name})} : null, d.date_text || d.place_text ? {text: [d.date_text, d.place_text].filter(Boolean).join(' · ')} : null].filter(Boolean)});
        if (o.prog && of('prog').length) { const L = progSort(of('prog')), multi = new Set(L.map(x => x.data.day || 1)).size > 1; let day = 0; const paras = []; L.forEach(it => { if (multi && (it.data.day || 1) !== day) { day = it.data.day || 1; paras.push({text: i18n('Jour {n}', {n: day}), head: true}); } paras.push({text: progLine(it)}); }); S.push({key: 'prog', title: i18n('Programme'), paras}); }
        if (o.branches) {
            const br = I().branchesOf ? I().branchesOf(d) : [], coming = d.guests.filter(g => g.invited && g.answer !== 'no'), paras = [];
            br.forEach(b => { const L = coming.filter(g => g.branch_id === b.id).map(g => C().fullName(g)); if (L.length) { paras.push({text: i18n('Branche {nm}', {nm: b.name}), head: true}); paras.push({text: L.join(', ')}); } });
            const none = coming.filter(g => !br.some(b => b.id === g.branch_id)).map(g => C().fullName(g)); if (none.length) { paras.push({text: i18n('Et aussi'), head: true}); paras.push({text: none.join(', ')}); }
            if (paras.length) S.push({key: 'branches', title: i18n('Les branches et les invités'), paras});
        }
        if (o.memories) { const qs = of('mq'), paras = []; qs.forEach(q => { const L = of('memory').filter(a => a.data.book && a.data.q === q.id && String(a.data.answer || '').trim()); if (L.length) { paras.push({text: q.data.text, head: true}); L.forEach(a => paras.push({text: `« ${a.data.answer} » — ${gName(d, a.data.guest) || a.data.who || i18n('Anonyme')}`})); } }); if (paras.length) S.push({key: 'memories', title: i18n('Souvenirs'), paras}); }
        if (o.album && (d.options?.album || []).length) S.push({key: 'album', title: i18n('Photos de l’album'), paras: (d.options.album || []).slice(0, 60).map(m => ({text: m.title || '', photo: m.filename}))});
        return S;
    }
    function bookHtml(d) {
        const S = bookSections(d), css = 'body{font-family:Georgia,serif;color:#111;line-height:1.45}h1{font-size:26pt;margin:30mm 0 6mm;text-align:center}.cover p{text-align:center;font-size:14pt}h2{font-size:16pt;border-bottom:1.5px solid #111;padding-bottom:3px;margin:9mm 0 3mm;page-break-after:avoid}h3{font-size:12pt;margin:5mm 0 1mm}section{page-break-before:always}section.cover{page-break-before:auto}.ph{display:inline-block;width:46%;margin:1%;vertical-align:top;text-align:center;font-size:9pt}.ph img{max-width:100%;max-height:70mm;border:1px solid #999}';
        const body = S.map(s => s.key === 'cover' ? `<section class="cover"><h1>${esc(s.title)}</h1>${s.paras.map(p => `<p>${esc(p.text)}</p>`).join('')}</section>`
            : `<section><h2>${esc(s.title)}</h2>${s.paras.map(p => p.photo ? `<figure class="ph"><img src="media/${esc(encodeURIComponent(p.photo))}" alt=""><figcaption>${esc(p.text)}</figcaption></figure>` : p.head ? `<h3>${esc(p.text)}</h3>` : `<p>${esc(p.text)}</p>`).join('')}</section>`).join('');
        return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${esc(d.title)}</title><style>${css}</style></head><body>${body}</body></html>`;
    }
    /** 📐 le livret posé dans un nouveau livre de la Mise en page : titres et textes en blocs modifiables */
    function bookToLayout(d) {
        const K = ext.layoutKit; if (!K?.openEditor) { toast(i18n('L’atelier de mise en page n’est pas disponible ici.'), 'error'); return null; }
        const S = bookSections(d), th = (K.THEMES || [])[0], doc = K.themeDoc(th, K.defaults?.().size); doc.title = d.title; const master = doc.pages?.[0]?.master || 'A'; doc.pages = [];
        K.baseStyles({titleFont: th?.titleFont, bodyFont: th?.bodyFont, bodySize: 11}).forEach(s => { if (!doc.paraStyles.some(x => x.id === s.id)) doc.paraStyles.push(s); });
        const cover = S.find(s => s.key === 'cover'), pg = {id: K.nid('p'), master, items: []}; doc.pages.push(pg); const b = K.box(doc, 0);
        pg.items.push(K.textItem({x: b.x, y: b.y + b.h * 0.3, w: b.w, h: 60, html: `<p data-ps="ps-chapter">${esc(cover ? cover.title : d.title)}</p>${(cover?.paras || []).map(p => `<p data-ps="ps-subtitle">${esc(p.text)}</p>`).join('')}`, name: i18n('Couverture')}));
        const paras = [];
        S.filter(s => s.key !== 'cover').forEach(s => { paras.push({ps: 'ps-chapter', text: s.title, html: esc(s.title)}); s.paras.forEach(p => { if (!p.photo) paras.push(p.head ? {ps: 'ps-head', text: p.text, html: esc(p.text)} : {ps: 'ps-body', text: p.text, html: esc(p.text)}); }); });
        if (paras.length) { const p2 = {id: K.nid('p'), master, items: []}; doc.pages.push(p2); K.flow(doc, paras, {first: p2}); }
        Promise.resolve(K.openEditor({id: 0, name: String(i18n('Livret — {nm}', {nm: d.title})).slice(0, 160), doc})).catch(e => toast(e.message, 'error'));
        toast(i18n('Le livret est posé dans un nouveau livre de la Mise en page : retouche-le, puis enregistre.'));
        return doc;
    }

    /* ── impressions ── */
    function printOf(d, what) {
        const css = 'body{font-family:Georgia,serif;color:#111}h1{font-size:18pt;margin:0 0 4px}p.sub{margin:0 0 12px;color:#444}ol{padding-left:0;list-style:none}li{padding:6px 0;border-bottom:1px solid #ccc}b.t{display:inline-block;min-width:90px}.q{margin:0 0 6px;font-weight:700}.lines{border-bottom:1px solid #999;height:9mm}';
        const head = `<h1>${esc(d.title)}</h1><p class="sub">${esc([d.date_text, d.place_text].filter(Boolean).join(' · '))}</p>`;
        const html = what === 'prog' ? `<h2>${esc(i18n('Programme'))}</h2><ol>${progSort(of('prog')).map(it => `<li><b class="t">${esc(it.data.time || '—')}${it.data.end ? '–' + esc(it.data.end) : ''}</b> ${esc(it.data.title)}${it.data.place ? ` — ${esc(it.data.place)}` : ''}${it.data.note ? `<br><small>${esc(it.data.note)}</small>` : ''}</li>`).join('')}</ol>`
            : `<h2>${esc(i18n('Questionnaire souvenirs'))}</h2><p>${esc(i18n('Ton nom :'))} ______________________________</p>${of('mq').map((q, i) => `<p class="q">${i + 1}. ${esc(q.data.text)}</p>${'<div class="lines"></div>'.repeat(4)}`).join('')}`;
        UI().openPrintDialog({title: what === 'prog' ? i18n('Programme — {nm}', {nm: d.title}) : i18n('Questionnaire — {nm}', {nm: d.title}), key: 'cousinade-v4b-' + what, photos: false, margin: 14,
            html: `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${esc(d.title)}</title><style>${css}</style></head><body>${head}${html}</body></html>`});
    }

    /* ── les clics ── */
    const FIELDS = {budget: [BUDGET_F, 'Une ligne du budget'], prog: [PROG_F, 'Un moment du programme'], task: [TASK_F, 'Une tâche'], poll: [POLL_F, 'Une date proposée'], ride: [RIDE_F, 'Une voiture'], lodge: [LODGE_F, 'Un hébergement'], mq: [MQ_F, 'Une question']};
    root.document.addEventListener('click', async e => {
        const t = e.target; if (!host?.isConnected || !host.contains(t) || !curD) return;
        const d = curD;
        const sub = t.closest('[data-cv4-sub]'); if (sub) { setPref({sub: sub.dataset.cv4Sub}); draw(host, d); return; }
        const add = t.closest('[data-cv4-add]'); if (add) { const k = add.dataset.cv4Add; if (k === 'memory') return editDialog(d, 'memory', 'Une réponse', memF(d)); const [F, title] = FIELDS[k]; return editDialog(d, k, title, F); }
        const ed = t.closest('[data-cv4-edit]'); if (ed) { const k = ed.dataset.cv4Kind, it = plan.items.find(x => x.id === Number(ed.dataset.cv4Edit)); if (!it) return; if (k === 'memory') return editDialog(d, 'memory', 'Une réponse', memF(d), {...it, data: {...it.data, q: String(it.data.q)}}); const [F, title] = FIELDS[k]; return editDialog(d, k, title, F, it); }
        const del = t.closest('[data-cv4-del]'); if (del) { const it = plan.items.find(x => x.id === Number(del.dataset.cv4Del)); if (it) removeItem(d, it.id, i18n('Supprimé : « {x} »', {x: it.data.label || it.data.title || it.data.text || gName(d, it.data.driver || it.data.host || it.data.guest) || '…'})); return; }
        const tg = t.closest('[data-cv4-toggle]'); if (tg) { const it = plan.items.find(x => x.id === Number(tg.dataset.cv4Toggle)), f = tg.dataset.cv4Field; if (it) saveItem(d, it.kind, {...it.data, [f]: tg.checked}, it.id, {msg: tg.checked ? i18n('Coché.') : i18n('Décoché.')}); return; }
        const sm = t.closest('[data-cv4-share-mode]'); if (sm) { setPref({share: sm.dataset.cv4ShareMode}); draw(host, d); return; }
        if (t.closest('[data-cv4-todo]')) { setPref({todoOnly: t.closest('[data-cv4-todo]').checked}); draw(host, d); return; }
        const vt = t.closest('[data-cv4-vote]'); if (vt) { const it = plan.items.find(x => x.id === Number(vt.dataset.cv4Vote)); if (!it) return; const k = vt.dataset.cv4Foyer, votes = {...(it.data.votes || {})}, nv = nextVote(votes[k]); if (nv) votes[k] = nv; else delete votes[k]; saveItem(d, 'poll', {...it.data, votes}, it.id, {msg: i18n('Réponse notée : {v}.', {v: i18n(VOTE[nv || ''][1])})}); return; }
        const pk = t.closest('[data-cv4-pick]'); if (pk) { const it = plan.items.find(x => x.id === Number(pk.dataset.cv4Pick)); if (!it) return; const prev = d.date_text || '';
            try { await I().post({op: 'save', id: d.id, date_text: it.data.label}); } catch (er) { toast(er.message, 'error'); return; }
            d.date_text = it.data.label; A().undoToast(i18n('Date de la cousinade : {d}', {d: it.data.label}), {undo: async () => { await I().post({op: 'save', id: d.id, date_text: prev}); d.date_text = prev; I().reload?.(); }}); I().reload?.(); return; }
        const cp = t.closest('[data-cv4-copy]'); if (cp) { const k = cp.dataset.cv4Copy; if (k === 'ride') return rideCopy(d); copy(k === 'prog' ? progText(d) : k === 'task' ? taskText(d) : k === 'poll' ? pollText(d) : mqText(d)); return; }
        const pr = t.closest('[data-cv4-print]'); if (pr) { printOf(d, pr.dataset.cv4Print); return; }
        const csv = t.closest('[data-cv4-csv]'); if (csv) { download(`${fileBase(d)}-budget.csv`, csvOf([[i18n('Quoi'), i18n('Sorte'), i18n('Catégorie'), i18n('Montant'), i18n('Payé ou reçu par'), i18n('Payé')], ...of('budget').map(it => [it.data.label, it.data.dir === 'in' ? i18n('Recette', {ctx: 'income'}) : i18n('Dépense'), it.data.cat, String(it.data.amount).replace('.', ','), it.data.who, it.data.paid ? i18n('oui') : i18n('non')])])); toast(i18n('Budget exporté.'), 'success'); return; }
        if (t.closest('[data-cv4-mqdef]')) { const ids = []; for (const q of DEFAULT_QUESTIONS) { const r = await post({op: 'item_save', cousinade_id: d.id, kind: 'mq', data: {text: i18n(q)}}).catch(er => { toast(er.message, 'error'); return null; }); if (r) ids.push(r.id); } await load(d, true); redraw();
            A().undoToast(i18n('Questions ajoutées.'), {undo: async () => { await post({op: 'item_delete', cousinade_id: d.id, ids}); await load(d, true); redraw(); }}); return; }
        const bp = t.closest('[data-cv4-bookpart]'); if (bp) { setPref({book: {...bookOpt(), [bp.dataset.cv4Bookpart]: bp.checked}}); draw(host, d); return; }
        const bk = t.closest('[data-cv4-book]'); if (bk) { if (bk.dataset.cv4Book === 'layout') bookToLayout(d); else UI().openPrintDialog({title: i18n('Livret — {nm}', {nm: d.title}), key: 'cousinade-livret', photos: true, margin: 14, html: bookHtml(d)}); }
    });

    ext.cousinadeV4b = {tab, bookSections, bookHtml, bookToLayout, load: d => load(d, true), get plan() { return plan; }};
})(typeof window !== 'undefined' ? window : null);
