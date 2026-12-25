/* LCNDA — ✈️ 🚆 Qui arrive quand ? (maquette validée : docs/design/suivi-vols-trains.html, sections 1 et 2).
 * Suivre les avions et les trains de la famille sur une carte, avec des données ouvertes :
 *  · dans la Cousinade : 🗂 Organisation → « ✈️ 🚆 Qui arrive quand ? » (un vol ou un train et sa date par invité ou par groupe) ;
 *  · ailleurs : le carré ✈️ de la barre du haut (groupe Outils, caché au départ) et le widget « ✈️ Vols et trains suivis ».
 * Le tableau (pas encore parti / à l'heure / retard / arrivé), la carte (le moteur de petite carte de l'app : ext.miniMap, fond
 * choisi dans Réglages ; fond hors ligne pour la consultation), un message dans l'app à l'arrivée, la liste imprimable « qui aller
 * chercher à la gare, et quand », et « 📐 Améliorer dans l'atelier de mise en page ».
 * Tout passe par le serveur (lib/vols_trains.php) : la page ne joint aucun site. Seul le numéro du vol part vers la source
 * (adsb.lol, ODbL) ; pour les trains SNCF (ODbL), le flux entier est lu sur l'ordinateur. Jamais un nom, jamais l'immatriculation.
 * Quand : le jour du voyage, pendant que la page est ouverte (défaut), toutes les 1 à 5 minutes ; ou seulement sur ↻.
 * Invités, consultation, kiosque : le tableau sans les noms, sur le fond hors ligne ; ni ajout, ni ↻, ni connexion.
 * Réglage (suit les défauts du site) : genealogie-vols-trains {when: 'day'|'click', every: 1…5, sncf: true}.
 * Les calculs sont aussi chargés par Node (tests/test-vols-trains-cles.js) : module.exports = CORE.
 */
(function (root) {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    /* ═════ calculs sans écran ═════ */
    const STATES = {wait: ['⏳', 'pas encore parti', 'grey'], air: ['✈️', 'en vol', 'blue'], ontime: ['✓', 'à l’heure', 'green'], late: ['⚠️', 'retard', 'yellow'],
        arrived: ['🏁', 'arrivé', 'green'], unknown: ['📡', 'pas de signal', 'grey'], link: ['↗', 'voir la page du train', 'grey'], canceled: ['⛔', SENS('supprimé', 'cancelled'), 'red']};
    const AIRLINES = {AF: 'AFR', KL: 'KLM', LH: 'DLH', BA: 'BAW', AC: 'ACA', TS: 'TSC', U2: 'EZY', FR: 'RYR', IB: 'IBE', VY: 'VLG', LX: 'SWR', SN: 'BEL', TO: 'TVF', AT: 'RAM', TU: 'TAR', AH: 'DAH', DL: 'DAL', UA: 'UAL', AA: 'AAL', EK: 'UAE', QR: 'QTR', TK: 'THY', AZ: 'ITY', SK: 'SAS', OS: 'AUA', TP: 'TAP', LO: 'LOT', EI: 'EIN', W6: 'WZZ', AR: 'ARG', LA: 'LAN', JJ: 'TAM', BF: 'FBU', SS: 'CRL', XK: 'CCM', HV: 'TRA', V7: 'VOE', WS: 'WJA', TX: 'FWI', UX: 'AEA', A3: 'AEE', SU: 'AFL', ET: 'ETH', KQ: 'KQA', SV: 'SVA', EY: 'ETD', MS: 'MSR', SQ: 'SIA', CX: 'CPA', JL: 'JAL', NH: 'ANA', QF: 'QFA', NZ: 'ANZ', HF: 'VRE'};
    /** « AF 347 » → « AFR347 » (le même calcul que vt_callsign, lib/vols_trains.php) */
    function callsign(num) {
        const n = String(num || '').toUpperCase().replace(/[\s-]+/g, '');
        let m = /^([A-Z]{3})(\d{1,4}[A-Z]?)$/.exec(n); if (m) return m[1] + m[2];
        m = /^([A-Z0-9]{2})(\d{1,4}[A-Z]?)$/.exec(n); if (m && AIRLINES[m[1]]) return AIRLINES[m[1]] + m[2].replace(/^0+/, '');
        return '';
    }
    const trainNo = num => { const n = String(num || '').replace(/\D+/g, ''); return n.length >= 2 && n.length <= 6 ? n.replace(/^0+/, '') : ''; };
    /** l'état à afficher : [icône, texte, couleur, retard en minutes] */
    function stateOf(it) {
        const s = it.status || {}, st = STATES[s.state] ? s.state : (it.day && it.day > today() ? 'wait' : 'unknown');
        return {key: st, icon: STATES[st][0], label: STATES[st][1], kind: STATES[st][2], delay: Number(s.delay) > 0 ? Number(s.delay) : 0};
    }
    const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
    /** l'heure d'arrivée à retenir : l'estimée, sinon la prévue */
    const arrivalOf = it => (it.status?.eta || it.status?.planned || it.arr_time || '');
    /** la liste « qui aller chercher, et quand » : par jour puis par heure d'arrivée, les arrivés à la fin */
    function pickupList(items) {
        return [...(items || [])].sort((a, b) => String(a.day).localeCompare(String(b.day)) || (stateOf(a).key === 'arrived') - (stateOf(b).key === 'arrived') || String(arrivalOf(a)).localeCompare(String(arrivalOf(b))) || a.id - b.id);
    }
    /** le message à l'arrivée : « Les LACOMBE ont atterri à 14 h 02 » */
    function arrivalText(it, at, tr = (s, v) => s.replace(/\{(\w+)\}/g, (m, k) => v[k])) {
        const h = String(at || '').replace(':', ' h ');
        const who = String(it.who || '').trim();
        if (it.kind === 'vol') return who ? tr('{who} : atterri à {h}.', {who, h}) : tr('Le vol {n} a atterri à {h}.', {n: it.num, h});
        return who ? tr('{who} : arrivé en gare à {h}.', {who, h}) : tr('Le train {n} est arrivé à {h}.', {n: it.num, h});
    }
    const clampEvery = v => Math.max(1, Math.min(5, Math.round(Number(v) || 2)));
    const CORE = {STATES, callsign, trainNo, stateOf, pickupList, arrivalText, arrivalOf, clampEvery, AIRLINES};
    if (typeof module === 'object' && module.exports) module.exports = CORE;
    if (!root || typeof root.document === 'undefined') return;

    /* ═════ l'écran ═════ */
    const document = root.document;
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {}, A = () => root.LCNDA_APP || {}, UI = () => root.LCNDA_UI || {}, C = () => root.LCNDA_COUSINADE;
    const tr = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (m, k) => A().toast?.(m, k);
    const ro = () => !!(document.body?.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly') || root.LCNDA_GUEST);
    const KEY = 'genealogie-vols-trains';
    const pref = () => { try { const o = JSON.parse(localStorage.getItem(KEY) || '{}'); return {when: o.when === 'click' ? 'click' : 'day', every: clampEvery(o.every ?? 2), sncf: o.sncf !== false}; } catch (_) { return {when: 'day', every: 2, sncf: true}; } };
    const setPref = patch => { try { localStorage.setItem(KEY, JSON.stringify({...pref(), ...patch})); } catch (_) {} };
    const get = (q = {}) => A().api('vols_trains', q);
    const post = body => A().api('vols_trains_write', {}, {method: 'POST', body}).then(r => r?.result ?? r);
    const link = (u, l) => (UI().extLink ? UI().extLink(u, l) : `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">↗ ${esc(l)}</a>`);
    const badge = (t, k) => (UI().badge ? UI().badge(t, k) : `<span class="badge ${esc(k)}">${esc(t)}</span>`);

    /** un « hôte » : un endroit qui montre le suivi (onglet de la Cousinade, panneau du carré, widget) */
    const hosts = new Set();
    let data = {items: [], ro: false, sncf: {installed: false}, attribution: {}}, timer = 0, busy = false;
    const trips = h => (h.cousinade != null ? data.items.filter(x => x.cousinade_id === h.cousinade) : data.items);
    async function reload() { try { data = await get(); } catch (e) { data = {...data, error: e.message}; } paintAll(); }
    function paintAll() { for (const h of [...hosts]) { if (!h.el.isConnected) { hosts.delete(h); continue; } paint(h); } schedule(); }

    /** ↻ : seulement le jour du voyage, seulement si quelqu'un regarde (une page ouverte, l'onglet visible) */
    function schedule() {
        clearTimeout(timer); timer = 0;
        if (ro() || data.ro || !hosts.size || pref().when !== 'day' || document.hidden) return;
        if (!data.items.some(x => x.day === today())) return;
        timer = setTimeout(() => refresh(false), pref().every * 60000);
    }
    async function refresh(manual = true) {
        if (ro() || data.ro || busy) return; // invité, consultation, kiosque : aucune connexion
        const yest = (() => { const d = new Date(Date.now() - 86400000); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; })();
        const ids = data.items.filter(x => x.day === today() || x.day === yest && x.status && !['arrived', 'canceled'].includes(x.status.state)).map(x => x.id); // le jour du voyage (et la nuit d’après) seulement
        if (!ids.length) { if (manual) toast(tr('Rien à suivre aujourd’hui : le suivi ne se fait que le jour du voyage.')); return; }
        busy = true; hosts.forEach(h => h.el.querySelector('[data-vt-refresh]')?.setAttribute('aria-busy', 'true'));
        let r; try { r = await post({op: 'refresh', ids, every: pref().every * 60, sncf: pref().sncf}); } catch (e) { busy = false; if (manual) toast(e.message, 'error'); schedule(); return; }
        busy = false; data.adsb_stop = r.adsb_stop || '';
        (r.items || []).forEach(u => { const it = data.items.find(x => x.id === u.id); if (!it) return; it.status = u.status; it.arrived_at = u.arrived_at; if (u.arrived_now) arrived(it, u.arrived_at); });
        if (manual && r.errors?.length) toast(r.errors[0].message, 'error');
        paintAll();
    }
    function arrived(it, at) {
        const msg = arrivalText(it, at, tr); toast(`${it.kind === 'vol' ? '🛬' : '🚉'} ${msg}`, 'success');
        if (ro() || data.ro) return; // invité, consultation, kiosque : rien ne part
        // 📱 un message sur le téléphone (ntfy, 🔌 Services avec ma clé) : « anon » sans aucun nom, seulement le n° et l'heure
        const pids = [...new Set([...hosts].flatMap(h => (h.guests || []).filter(g => (it.guest_ids || []).includes(g.id) && g.person_id).map(g => Number(g.person_id))))];
        try { document.dispatchEvent(new CustomEvent('lcnda:notifier', {detail: {event: it.kind === 'vol' ? 'vol' : 'train', anon: arrivalText({kind: it.kind, num: it.num, who: ''}, at, tr), named: msg, person_ids: pids}})); } catch (_) {}
    }
    document.addEventListener('visibilitychange', () => { if (!document.hidden && hosts.size && pref().when === 'day' && !ro() && !data.ro) refresh(false); else schedule(); });

    /* ── le dessin ── */
    function rowHtml(it, h) {
        const s = stateOf(it), st = it.status || {};
        const route = [st.from || it.dep_name, st.to || it.arr_name].filter(Boolean).join(' → ');
        const when = [arrivalOf(it) && `${st.eta && st.planned && st.eta !== st.planned ? `<s class="muted">${esc(st.planned)}</s> ` : ''}<b>${esc(arrivalOf(it))}</b>`, it.day !== today() ? `<small class="muted">${esc(it.day.split('-').reverse().join('/'))}</small>` : ''].filter(Boolean).join(' ');
        const lbl = s.key === 'late' ? `+${s.delay} min` : tr(s.label, {ctx: 'voyage'});
        const extra = st.note === 'old' ? tr('dernière position connue à {h}', {h: st.pos?.seen || ''}) : st.note === 'nosignal' ? tr('pas captée pour l’instant (au sol, ou au-dessus de l’océan)') : st.note === 'guess' ? tr('plus captée : sans doute arrivée') : st.note === 'nogtfs' ? tr('horaires SNCF pas encore téléchargés') : st.note === 'notfound' ? tr('ce train ne roule pas ce jour-là dans les horaires SNCF') : st.pos?.between ? tr('entre {a} et {b}', {a: st.pos.between[0], b: st.pos.between[1]}) : '';
        return `<tr data-vt-row="${it.id}"><td>${it.who ? esc(it.who) : '<span class="muted">—</span>'}${it.people ? ` <small class="muted">(${it.people})</small>` : ''}</td>
            <td>${it.kind === 'vol' ? '✈️' : '🚆'} <b>${esc(it.num)}</b></td><td>${esc(route) || '<span class="muted">—</span>'}</td><td>${when || '<span class="muted">—</span>'}</td>
            <td>${badge(`${s.icon} ${lbl}`, s.kind)}${extra ? `<br><small class="muted">${esc(extra)}</small>` : ''}${s.key === 'link' && st.link ? `<br>${link(st.link, tr('↗ Page publique du train'))}` : ''}</td>
            <td class="vt-acts">${h.ro ? '' : `<button type="button" class="icon-button small" data-vt-edit="${it.id}" title="${esc(tr('Modifier'))}" aria-label="${esc(tr('Modifier'))}">✎</button><button type="button" class="icon-button small danger" data-vt-del="${it.id}" title="${esc(tr('Retirer'))}" aria-label="${esc(tr('Retirer'))}">🗑</button>`}</td></tr>`;
    }
    function mapHtml(list, h) {
        const points = [], paths = [];
        list.forEach(it => {
            const st = it.status || {}, s = stateOf(it), col = {green: '#1b7f3b', yellow: '#b26b00', red: '#b3261e', blue: '#2f5dff', grey: '#666'}[s.kind];
            const grp = String(it.id), grpLabel = `${it.kind === 'vol' ? '✈️' : '🚆'} ${it.num || ''}${h.ro || !it.who ? '' : ' · ' + it.who}`.trim(); // ⊞ Comparer : un trajet par case
            if (Array.isArray(st.line) && st.line.length > 1) paths.push({coords: st.line, color: col, width: 3, opacity: .7, grp, grpLabel});
            else if (Number.isFinite(it.dep_lat) && Number.isFinite(it.arr_lat)) paths.push({coords: [[it.dep_lat, it.dep_lon], [it.arr_lat, it.arr_lon]], color: col, width: 2, dashed: true, opacity: .6, grp, grpLabel});
            if (Number.isFinite(it.arr_lat)) points.push({lat: it.arr_lat, lon: it.arr_lon, label: it.arr_name || tr('Arrivée'), color: '#111', r: 5, grp, grpLabel});
            if (st.pos && Number.isFinite(st.pos.lat)) points.push({lat: st.pos.lat, lon: st.pos.lon, label: `${it.kind === 'vol' ? '✈️' : '🚆'} ${it.num}${h.ro ? '' : ' · ' + (it.who || '')} · ${st.pos.seen || ''}`, color: col, n: it.kind === 'vol' ? '✈' : '🚆', showLabel: list.length <= 6, grp, grpLabel});
        });
        if (!ext.miniMap) return '';
        return ext.miniMap(points, paths, {height: 320, emptyText: tr('Rien à placer sur la carte pour l’instant : la position arrive le jour du voyage.'), ...(h.ro ? {bg: 'offline'} : {}), compare: {kind: 'vols-trains', title: tr('Vols et trains')}});
    }
    function paint(h) {
        const list = trips(h), p = pref(), r = h.ro = ro() || data.ro;
        const att = [list.some(x => x.kind === 'vol') && data.attribution?.adsb && link('https://www.adsb.lol/', data.attribution.adsb + ' ↗'), list.some(x => x.kind === 'train') && data.attribution?.sncf && link('https://transport.data.gouv.fr/datasets/horaires-sncf', data.attribution.sncf + ' ↗')].filter(Boolean).join(' · ');
        const compact = h.compact;
        h.el.innerHTML = `<div class="vt">
            ${compact ? '' : `<p class="muted vt-lead">${esc(tr('Seul le numéro du vol ou du train part vers la source, jamais un nom. Mise à jour seulement le jour du voyage.'))}</p>`}
            <div class="vt-bar">${r ? '' : `<button type="button" class="button small" data-vt-add>＋ ${esc(tr('Ajouter un vol ou un train'))}</button><button type="button" class="button small secondary" data-vt-refresh title="${esc(tr('Mettre à jour maintenant'))}">↻ ${esc(tr('Mettre à jour'))}</button>`}
                <span class="spacer"></span>${list.length ? `<button type="button" class="button small secondary" data-vt-print>🖨 ${esc(tr('Qui aller chercher, et quand'))}</button>` : ''}${!compact && list.length && ext.carres?.toLayout ? `<button type="button" class="button small secondary" data-vt-layout>📐 ${esc(tr('Améliorer dans l’atelier de mise en page'))}</button>` : ''}</div>
            ${!r && data.adsb_stop && list.some(x => x.kind === 'vol') ? `<p class="vt-stop" role="status">⏳ ${esc(data.adsb_stop)}</p>` : ''}
            ${list.length ? `<div class="vt-tablewrap"><table class="data-table vt-table"><thead><tr><th scope="col">${esc(tr('Qui'))}</th><th scope="col">${esc(tr('Voyage'))}</th><th scope="col">${esc(tr('Trajet'))}</th><th scope="col">${esc(tr('Arrivée'))}</th><th scope="col">${esc(tr('État'))}</th><th scope="col"><span class="sr-only">${esc(tr('Actions'))}</span></th></tr></thead>
                <tbody>${pickupList(list).map(it => rowHtml(it, h)).join('')}</tbody></table></div>
                <div class="vt-map">${mapHtml(list, h)}</div>${att ? `<p class="vt-attr muted">${att}</p>` : ''}`
            : (A().empty ? A().empty(tr(r ? 'Aucun voyage suivi.' : 'Aucun voyage suivi : ajoute le numéro d’un vol ou d’un train et sa date.'), {icon: '✈️'}) : '')}
            ${r || compact ? '' : `<fieldset class="vt-when"><legend>${esc(tr('Quand suivre ?'))}</legend>
                <label class="checkbox-line"><input type="radio" name="vt-when-${h.id}" value="day" data-vt-when${p.when === 'day' ? ' checked' : ''}> ${esc(tr('Le jour du voyage seulement, quand la page est ouverte'))} <small class="muted">${esc(tr('✓ juste ce qu’il faut · ✗ —'))}</small></label>
                <label class="checkbox-line"><input type="radio" name="vt-when-${h.id}" value="click" data-vt-when${p.when === 'click' ? ' checked' : ''}> ${esc(tr('Seulement quand je clique ↻'))} <small class="muted">${esc(tr('✓ aucune connexion sans toi · ✗ il faut y penser'))}</small></label>
                <details class="vt-adv"><summary>⚙️ ${esc(tr('Réglages avancés'))} ▸</summary>
                    <label>${esc(tr('Toutes les'))} <select data-vt-every>${[1, 2, 3, 4, 5].map(n => `<option value="${n}"${p.every === n ? ' selected' : ''}>${n} min</option>`).join('')}</select> <small class="muted">${esc(tr('✓ plus frais · ✗ plus de demandes à la source'))}</small></label>
                    <label class="checkbox-line"><input type="checkbox" data-vt-sncf${p.sncf ? ' checked' : ''}> ${esc(tr('Trains en France : le temps réel de la SNCF (licence ODbL)'))} <small class="muted">${esc(tr('✓ retards et position estimée · ✗ sinon, un lien vers la page du train'))}</small></label>
                    <p>${data.sncf?.installed ? `${esc(tr('Horaires SNCF téléchargés le {d} ({mo} Mo).', {d: data.sncf.date, mo: Math.round(data.sncf.size / 1048576)}))} <button type="button" class="button small secondary" data-vt-gtfs="install">↻ ${esc(tr('Mettre à jour'))}</button> <button type="button" class="button small secondary danger" data-vt-gtfs="remove">🗑 ${esc(tr('Retirer'))}</button>`
                        : `${esc(tr('Pour les trains : les horaires SNCF (un gros fichier, téléchargé une fois dans le dossier des données).'))} <button type="button" class="button small secondary" data-vt-gtfs="install">⤓ ${esc(tr('Télécharger les horaires SNCF'))}</button>`}</p>
                    <p><button type="button" class="button small secondary" data-mes-cles-open="adsblol">🔑 ${esc(tr('Mes clés'))}</button> <small class="muted">${esc(tr('pour une source qui demande une clé'))}</small></p></details></fieldset>`}</div>`;
    }

    /* ── ajouter, modifier, retirer ── */
    function guestOpts(h, sel) {
        const G = (h.guests || []).filter(g => g.invited !== false);
        return G.length ? `<fieldset class="vt-guests"><legend>${esc(tr('Qui voyage (invités de la cousinade)'))}</legend><div class="vt-checks">${G.map(g => `<label class="checkbox-line"><input type="checkbox" name="g" value="${g.id}"${sel.has(g.id) ? ' checked' : ''}> ${esc(C()?.fullName ? C().fullName(g) : `${g.first_name || ''} ${g.last_name || ''}`)}</label>`).join('')}</div></fieldset>` : '';
    }
    function whoOf(h, ids) {
        const G = (h.guests || []).filter(g => ids.includes(g.id)); if (!G.length) return {who: '', people: 0};
        const n = G.reduce((a, g) => a + (Number(g.people_count) > 0 ? Number(g.people_count) : 1), 0), last = new Set(G.map(g => String(g.last_name || '').toUpperCase()));
        const who = G.length > 1 && last.size === 1 ? tr('Famille {n}', {n: [...last][0]}) : G.map(g => (C()?.fullName ? C().fullName(g) : `${g.first_name || ''} ${g.last_name || ''}`).trim()).join(', ');
        return {who: who.slice(0, 160), people: n};
    }
    function openEdit(h, it = null) {
        if (h.ro || ro()) return;
        const v = it || {kind: 'vol', day: today()}, sel = new Set(v.guest_ids || []);
        ext.openDialog({eyebrow: tr('✈️ 🚆 QUI ARRIVE QUAND ?'), title: it ? tr('Modifier le voyage') : tr('Ajouter un vol ou un train'), submitLabel: it ? tr('Enregistrer') : tr('Ajouter'),
            body: `<div class="vt-form">
                <div class="segmented" role="radiogroup" aria-label="${esc(tr('Vol ou train'))}"><label><input type="radio" name="kind" value="vol"${v.kind === 'vol' ? ' checked' : ''}> ✈️ ${esc(tr('Vol'))}</label><label><input type="radio" name="kind" value="train"${v.kind === 'train' ? ' checked' : ''}> 🚆 ${esc(tr('Train (France)'))}</label></div>
                <div class="vt-2"><label>${esc(tr('Numéro'))}<input name="num" maxlength="12" required value="${esc(v.num || '')}" placeholder="${esc(tr('AF 347 ou 6611'))}" autocomplete="off"></label><label>${esc(tr('Date du voyage'))}<input type="date" name="day" required value="${esc(v.day || today())}"></label></div>
                ${guestOpts(h, sel)}
                <label>${esc(tr('Qui (texte libre)'))}<input name="who" maxlength="160" value="${esc(v.who || '')}" placeholder="${esc(tr('Famille LACOMBE'))}"></label>
                <div class="vt-2"><label>${esc(tr('Départ (ville, gare ou code d’aéroport)'))}<input name="dep_name" maxlength="120" value="${esc(v.dep_name || '')}" placeholder="YUL"></label><label>${esc(tr('Arrivée'))}<input name="arr_name" maxlength="120" value="${esc(v.arr_name || '')}" placeholder="CDG"></label></div>
                <div class="vt-2"><label>${esc(tr('Heure de départ prévue'))}<input data-ui-time name="dep_time" value="${esc(v.dep_time || '')}"></label><label>${esc(tr('Heure d’arrivée prévue'))}<input data-ui-time name="arr_time" value="${esc(v.arr_time || '')}"></label></div>
                <p class="ui-hint">${esc(tr('Heures de chez toi. Pour un vol, la source ne donne que la position : départ et arrivée se tapent ici (un code d’aéroport comme CDG ou YUL place le point). Pour un train SNCF, les horaires viennent de la SNCF.'))}</p>
                <label>${esc(tr('Note (qui va le chercher…)'))}<input name="note" maxlength="300" value="${esc(v.note || '')}"></label></div>`,
            onSubmit: async form => {
                const val = n => form.querySelector(`[name=${n}]`)?.value || '';
                const ids = [...form.querySelectorAll('[name=g]:checked')].map(x => Number(x.value));
                const auto = whoOf(h, ids);
                const body = {op: 'save', id: it?.id || 0, cousinade_id: h.cousinade || 0, kind: form.querySelector('[name=kind]:checked')?.value || 'vol', num: val('num'), day: val('day'),
                    guest_ids: ids, who: val('who') || auto.who, people: auto.people || it?.people || 0, dep_name: val('dep_name'), arr_name: val('arr_name'), dep_time: val('dep_time'), arr_time: val('arr_time'), note: val('note')};
                let r; try { r = await post(body); } catch (e) { UI().fail ? UI().fail(form.querySelector('[name=num]'), e.message) : toast(e.message, 'error'); return false; }
                await reload();
                if (r.created) A().undoToast?.(tr('Voyage ajouté : {n}', {n: body.num}), {undo: async () => { await post({op: 'delete', ids: [r.id]}); reload(); }});
                else toast(tr('Voyage enregistré.'), 'success');
                if (body.day === today() && pref().when === 'day') refresh(false);
                return true;
            }});
    }
    async function remove(id) {
        const it = data.items.find(x => x.id === id);
        try { await post({op: 'delete', ids: [id]}); } catch (e) { toast(e.message, 'error'); return; }
        await reload();
        A().undoToast?.(tr('Voyage retiré : {n}', {n: it?.num || ''}), {undo: async () => { await post({op: 'restore', ids: [id]}); reload(); }});
    }
    async function gtfs(op) {
        toast(op === 'install' ? tr('Téléchargement des horaires SNCF… (une ou deux minutes)') : tr('Horaires SNCF retirés.'));
        try { await post({op: op === 'install' ? 'sncf_install' : 'sncf_remove'}); } catch (e) { toast(e.message, 'error'); return; }
        if (op === 'install') toast(tr('Horaires SNCF prêts.'), 'success');
        await reload();
    }
    /** « Source : … (ODbL) » sur ce qui sort de l'écran (feuille imprimée, mise en page), selon les voyages */
    const sourcesOf = list => [list.some(x => x.kind === 'vol') && (data.attribution?.adsb || 'Source : adsb.lol (ODbL)'), list.some(x => x.kind === 'train') && (data.attribution?.sncf || 'Source : SNCF Voyageurs, Horaires SNCF (ODbL), transport.data.gouv.fr')].filter(Boolean).join(' · ');
    function printPickup(h) {
        const list = pickupList(trips(h)), r = h.ro;
        const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${esc(tr('Qui aller chercher, et quand'))}</title><style>body{font-family:Georgia,serif;color:#111}table{border-collapse:collapse;width:100%;font-size:11pt}th,td{border:1px solid #999;padding:5px 7px;text-align:left;vertical-align:top}th{background:#eef2f8}h1{font-size:17pt;margin:0 0 4px}.box{display:inline-block;width:14px;height:14px;border:1.5px solid #333}</style></head><body>
            <h1>🚉 ${esc(tr('Qui aller chercher, et quand'))}</h1><p>${esc(tr('État au {d}', {d: new Date().toLocaleString('fr-FR')}))}</p>
            <table><thead><tr><th>✓</th><th>${esc(tr('Jour'))}</th><th>${esc(tr('Arrivée'))}</th><th>${esc(tr('Où'))}</th><th>${esc(tr('Qui'))}</th><th>${esc(tr('Voyage'))}</th><th>${esc(tr('État'))}</th><th>${esc(tr('Note'))}</th></tr></thead><tbody>
            ${list.map(it => { const s = stateOf(it); return `<tr><td><span class="box"></span></td><td>${esc(it.day.split('-').reverse().join('/'))}</td><td><b>${esc(arrivalOf(it))}</b></td><td>${esc(it.status?.to || it.arr_name)}</td><td>${r ? '' : esc(it.who)}${it.people ? ` (${it.people})` : ''}</td><td>${it.kind === 'vol' ? '✈️' : '🚆'} ${esc(it.num)}</td><td>${esc(s.key === 'late' ? `+${s.delay} min` : tr(s.label, {ctx: 'voyage'}))}</td><td>${r ? '' : esc(it.note)}</td></tr>`; }).join('')}</tbody></table><p style="font-size:9pt">${esc(sourcesOf(list))}</p></body></html>`;
        if (UI().openPrintDialog) UI().openPrintDialog({title: tr('Qui aller chercher, et quand'), key: 'vols-trains-accueil', zone: tr('Accueil des invités'), photos: false, margin: 12, html: () => html});
        else { const w = root.open('', '_blank'); if (w) { w.document.write(html); w.document.close(); w.print(); } } // secours
    }
    function layout(h) {
        const list = pickupList(trips(h));
        const W = 600, H = 98 + list.length * 28;
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="#fff"/><text x="20" y="36" font-family="Georgia" font-size="22" font-weight="700">${esc(tr('Qui arrive quand ?'))}</text>${list.map((it, i) => `<text x="20" y="${72 + i * 28}" font-family="Georgia" font-size="16">${esc(`${arrivalOf(it)}  ${it.kind === 'vol' ? '✈' : '🚆'} ${it.num}  ${it.status?.to || it.arr_name || ''}  ${h.ro ? '' : it.who || ''}`)}</text>`).join('')}<text x="20" y="${H - 14}" font-family="Georgia" font-size="10">${esc(sourcesOf(list))}</text></svg>`;
        ext.carres?.toLayout?.(tr('Qui arrive quand ?'), svg, list.map(it => `${it.day} ${arrivalOf(it)} · ${it.num} · ${it.status?.to || it.arr_name || ''}`).concat(sourcesOf(list)));
    }

    /** monter le suivi dans un élément : {cousinade: id|null, guests, compact} */
    let seq = 0;
    function mount(el, {cousinade = null, guests = [], compact = false} = {}) {
        const h = {id: ++seq, el, cousinade, guests, compact, ro: ro()};
        hosts.forEach(x => { if (!x.el.isConnected) hosts.delete(x); }); hosts.add(h); // (une page quittée ne reste pas en mémoire)
        el.innerHTML = UI().spinner ? UI().spinner(tr('Lecture des voyages…')) : '…';
        el.addEventListener('click', e => {
            const t = e.target;
            if (t.closest('[data-vt-add]')) return openEdit(h);
            if (t.closest('[data-vt-refresh]')) return refresh(true);
            if (t.closest('[data-vt-print]')) return printPickup(h);
            if (t.closest('[data-vt-layout]')) return layout(h);
            const ed = t.closest('[data-vt-edit]'); if (ed) return openEdit(h, data.items.find(x => x.id === Number(ed.dataset.vtEdit)));
            const del = t.closest('[data-vt-del]'); if (del) return remove(Number(del.dataset.vtDel));
            const g = t.closest('[data-vt-gtfs]'); if (g) return gtfs(g.dataset.vtGtfs);
        });
        el.addEventListener('change', e => {
            const t = e.target, was = pref();
            if (t.matches('[data-vt-when]')) { setPref({when: t.value}); A().undoToast?.(tr('Suivi : {w}', {w: t.value === 'day' ? tr('le jour du voyage, page ouverte') : tr('seulement sur ↻')}), {undo: () => { setPref({when: was.when}); paintAll(); }}); schedule(); if (t.value === 'day') refresh(false); }
            else if (t.matches('[data-vt-every]')) { setPref({every: clampEvery(t.value)}); schedule(); }
            else if (t.matches('[data-vt-sncf]')) { setPref({sncf: t.checked}); }
        });
        reload().then(() => { if (pref().when === 'day' && !ro() && !data.ro) refresh(false); });
        return h;
    }

    /* ═════ 1. la Cousinade : 🗂 Organisation → « ✈️ 🚆 Qui arrive quand ? » ═════ */
    ext.cousinadeSubs = ext.cousinadeSubs || [];
    if (!ext.cousinadeSubs.some(x => x.key === 'travel')) ext.cousinadeSubs.push({key: 'travel', label: '✈️ 🚆 Qui arrive quand ?', view: (sb, d) => { sb.innerHTML = '<div data-vt-cous></div>'; mount(sb.querySelector('[data-vt-cous]'), {cousinade: d.id, guests: d.guests || []}); }});

    /* ═════ 2. le carré ✈️ (Outils, caché au départ) ═════ */
    const regCarre = () => {
        const K = ext.carres; if (!K?.reg) return false;
        K.reg({id: 'volstrains', icon: '✈️', label: 'Vols et trains suivis', tip: 'Vols et trains suivis : qui arrive quand, sur une carte (le jour du voyage)', group: 'Outils', pop: true,
            badge: async () => { try { const r = await get(); return (r.items || []).filter(x => x.day === today() && x.status?.state !== 'arrived').length; } catch (_) { return 0; } },
            go: a => { const p = K.pop(a, {title: `✈️ ${esc(tr('Vols et trains suivis'))}`, wide: true, body: '<div data-vt-pop></div>'}); mount(p.el.querySelector('[data-vt-pop]'), {compact: true}); }});
        return true;
    };
    if (!regCarre()) document.addEventListener('DOMContentLoaded', regCarre, {once: true});

    /* ═════ 3. le widget « ✈️ Vols et trains suivis » (famille : lieux) ═════ */
    ext.dashboard = ext.dashboard || {};
    ext.widgetFamilies = Object.assign(ext.widgetFamilies || {}, {vt_suivis: 'places'});
    ext.dashboard.vt_suivis = {render: (index, w, span) => {
        const id = 'vt-w-' + Math.random().toString(36).slice(2, 9);
        setTimeout(() => { const el = document.getElementById(id); if (el && !el.dataset.on) { el.dataset.on = '1'; mount(el, {compact: true}); } }, 0);
        return A().card(index, tr('✈️ Vols et trains suivis'), '', `<div id="${id}" class="vt-w"></div>`, span, '');
    }};
    function registerWidget() {
        const app = A(); if (!app?.defaultDashboardBlocks) return false;
        if (!app.defaultDashboardBlocks.some(x => x[0] === 'vt_suivis')) app.defaultDashboardBlocks.push(['vt_suivis', '✈️ Vols et trains suivis']);
        if (app.defaultDashboardBlockSpans) app.defaultDashboardBlockSpans.vt_suivis = '6';
        if (app.dashboardWidgetInfo) app.dashboardWidgetInfo.vt_suivis = 'Les vols et les trains suivis (cousinade ou tout voyage) : à l’heure, en retard, arrivés, sur une carte. Mise à jour le jour du voyage seulement ; en consultation, sans les noms.';
        return true;
    }
    if (!registerWidget()) document.addEventListener('DOMContentLoaded', registerWidget, {once: true});

    /** l'écran principal (onglet « ✈️ Vols et trains », outil volstrains de heritage-shortcuts.js) : tous les voyages suivis */
    function open() {
        if (!ext.openDialog) { toast(tr('Vols et trains suivis')); return null; }
        return ext.openDialog({eyebrow: tr('✈️ 🚆 QUI ARRIVE QUAND ?'), title: tr('✈️ Vols et trains suivis'), wide: true, submitLabel: tr('Fermer'), onSubmit: () => true,
            body: '<div data-vt-main></div>', onOpen: d => { const el = d.querySelector('[data-vt-main]'); if (el) mount(el, {}); }});
    }
    ext.volsTrains = {mount, open, refresh, reload, CORE};
    if (!document.getElementById('vt-css')) { const st = document.createElement('style'); st.id = 'vt-css'; st.textContent = `
.vt{display:grid;gap:10px}.vt-bar{display:flex;flex-wrap:wrap;gap:6px;align-items:center}.vt-bar .spacer{flex:1}.vt-tablewrap{overflow-x:auto;max-width:100%}
.vt-table td,.vt-table th{vertical-align:top}.vt-acts{white-space:nowrap}.vt-attr{font-size:.85em}.vt-stop{margin:0;border:2px solid var(--ink,#111);box-shadow:4px 4px 0 var(--blue,#2f5dff);padding:8px 12px}.vt-when{border:2px solid var(--ink,#111);padding:8px;display:grid;gap:6px;min-width:0}
.vt-form{display:grid;gap:8px}.vt-form label{display:grid;gap:4px}.vt-form .segmented label{display:inline-flex;gap:4px;align-items:center}.vt-2{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.vt-checks{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:2px 10px;max-height:180px;overflow:auto}.vt-guests{border:1px solid var(--line,#c9ced8);padding:6px}
@media (max-width:560px){.vt-2{grid-template-columns:1fr}.vt-table{font-size:.9em}}
`; document.head.appendChild(st); }
})(typeof window !== 'undefined' ? window : null);
