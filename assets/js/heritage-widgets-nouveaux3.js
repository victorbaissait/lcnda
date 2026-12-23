/* LCNDA — 🧩 Nouveaux widgets du tableau de bord, 2ᵉ moitié de « Encore 24 idées » (maquette docs/design/widgets-partout.html,
 * section 8 ; textes assets/i18n/src/widgets-nouveaux3.tsv ; style : les classes wn-* de assets/css/widgets-nouveaux.css ; serveur en
 * lecture seule : lib/widgets_nouveaux3.php, GET api.php?action=widgets_nouveaux3&w=…). Chacun n'est qu'une fenêtre sur un outil qui
 * existe déjà, avec « ↗ » pour l'ouvrir ; rien n'est recopié ni inventé :
 *  🕵️ w3_enquetes      les enquêtes ouvertes et leur prochaine étape (🎯 « Ma prochaine action », sinon la première piste à explorer)
 *  🧾 w3_transcription la dernière transcription d'acte « En cours » (GET act_transcriptions_page) et « ▶ Reprendre » (ext.openActTranscriber)
 *  📬 w3_courriers     le Registre de courriers : envoyés sans réponse, depuis combien de jours
 *  🏛 w3_visite        la prochaine visite du Planificateur de visite d'archives : date, service, cotes
 *  🖼 w3_portraits     les ancêtres directs les plus proches (numéros Sosa) sans portrait
 *  📷 w3_lieux         les lieux des ancêtres directs sans aucune image, du plus proche au plus loin si « chez moi » est connu
 *  🔀 w3_variantes     les groupes de « 🧹 Harmoniser les variantes » (GET variant_groups)
 *  🧺 w3_panier        le panier en cours (GET cx_basket, le même que la pastille 🧺) et « ↗ Ouvrir le panier »
 *  🎙 w3_question      une question pas encore répondue des Questions aux proches (une par jour, ↻) ; « ✎ Noter la réponse » ouvre
 *                      le questionnaire et sa saisie « Coller une réponse » (heritage-questions.js)
 *  📂 w3_actes         les actes de naissance et de mariage qui deviennent communicables à tous cette année (recent_acts : 75 ans)
 *  🔓 w3_montrables    les fiches qui sortiront de la règle des vivants probables (gedcom_share_hidden), avec l'année
 *  🔗 w3_partages      les Partages temporaires des Trésors encore ouverts, et quand ils se ferment
 * Fiches confidentielles jamais ; en consultation et pour un invité, ni les vivants (le serveur les retire) ni les widgets
 * d'organisation personnelle (enquêtes, transcription, courriers, visite, variantes, panier, question, fiches bientôt montrables, partages).
 */
(() => {
    'use strict';
    const A = () => window.LCNDA_APP;
    const UI = () => window.LCNDA_UI || {};
    const P = () => window.LCNDA_PICKER || A();
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    ext.dashboard = ext.dashboard || {};
    ext.dashboardConfig = ext.dashboardConfig || {};
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const kiosk = () => !!(document.body?.classList.contains('is-kiosk') || window.LCNDA_GUEST || document.documentElement.classList.contains('base-readonly'));
    const wapi = (w, q = {}) => A().api('widgets_nouveaux3', {w, ...q});
    const loc = () => { try { return window.LCNDA_I18N?.intlLocale?.() || 'fr-FR'; } catch (_) { return 'fr-FR'; } };
    const nf = n => Number(n || 0).toLocaleString(loc());
    const todayIso = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
    const plural = (n, one, many) => i18n(n > 1 ? many : one, {n: nf(n)});
    const empty = (text, o = {}) => (A().empty ? A().empty(text, o) : `<p class="muted">${esc(text)}</p>`);
    const lock = text => `<p class="wn-lock">🔒 ${esc(text)}</p>`;
    const NOT_GUEST = 'Pas en consultation ni pour un invité : c’est ton organisation à toi.';
    const longDate = iso => { try { return new Date(iso + 'T12:00:00').toLocaleDateString(loc(), {day: 'numeric', month: 'long', year: 'numeric'}); } catch (_) { return iso; } };
    const dayMonth = iso => { try { return new Date(iso + 'T12:00:00').toLocaleDateString(loc(), {day: 'numeric', month: 'long'}); } catch (_) { return iso; } };
    const daysTo = iso => Math.round((new Date(iso + 'T12:00:00') - new Date(todayIso() + 'T12:00:00')) / 864e5);
    const years = p => (p.by || p.dy ? `${p.by ?? '?'}–${p.dy ?? ''}` : '');
    const openPerson = id => { if (!id) return; if (A().openPersonById) A().openPersonById(Number(id)); else { A().state.currentPersonId = Number(id); A().setModule('personnes'); } };
    const openList = (type, extra = {}) => { Object.assign(A().state, {listType: type, ...extra}); A().setModule('listes'); };
    const goBtn = (attr, label) => `<button type="button" class="button small secondary" ${attr}>↗ ${esc(i18n(label))}</button>`;
    const toLayout = (title, lines) => (ext.i36a?.toLayout ? ext.i36a.toLayout(title, null, lines) : A().toast?.(i18n('L’atelier de mise en page n’est pas disponible ici.'), 'error'));
    const layoutBtn = '<button type="button" class="button small secondary" data-wn-layout title="' + esc(i18n('📐 Améliorer dans l’atelier de mise en page')) + '">📐</button>';
    const layoutOn = (box, title, lines) => { const b = box.closest('.card')?.querySelector('[data-wn-layout]'); if (b && !b.dataset.on) { b.dataset.on = '1'; b.addEventListener('click', () => toLayout(title, lines())); } };
    const setSmall = (box, text) => { const h = box.closest('.card')?.querySelector('.card-title h3'); if (!h) return; let c = h.querySelector('small'); if (!c) { c = document.createElement('small'); h.append(' ', c); } c.textContent = text; };
    const limitOf = (w, d = 6) => Math.max(1, Math.min(30, Number(w?.limit) || d));

    /* ═════════ le cadre commun : la carte tout de suite, le contenu quand les données arrivent ═════════ */
    const widget = (key, title, fill, actions = '') => ({render: (index, w, span) => {
        const id = 'w3-' + Math.random().toString(36).slice(2, 9);
        const run = async (box, wd) => { try { await fill(box, wd, () => run(box, wd)); } catch (e) { box.innerHTML = empty(e?.message || String(e), {icon: '⛔'}); } };
        setTimeout(() => { const box = document.getElementById(id); if (!box || box.dataset.on) return; box.dataset.on = '1'; run(box, w); }, 0);
        return A().card(index, i18n(title), '', `<div class="wn-w" id="${id}" data-wn="${esc(key)}">${UI().skeleton ? UI().skeleton(3) : ''}</div>`, span, actions);
    }});
    /** un réglage changé dans le widget lui-même (↻) est gardé dans le widget, comme le crayon ✎ */
    function saveCfg(widget, patch) {
        Object.assign(widget.config = widget.config || {}, patch);
        if (kiosk()) return;
        try { const s = A().dashboardBlockSettings(), w = (s.widgets || []).find(x => x.id === widget.id); if (w) { w.config = {...(w.config || {}), ...patch}; A().saveDashboardBlockSettings(s); } } catch (_) {}
    }
    const row = (ic, main, sub, right = '', attrs = '') => `<li class="wn-pres-row"${attrs}><span aria-hidden="true">${ic}</span><span class="wn-pres-txt">${main}${sub ? `<small class="muted">${sub}</small>` : ''}</span>${right ? `<span class="wn-km">${right}</span>` : '<span></span>'}</li>`;

    /* ═════════ 🕵️ Mes enquêtes en cours ═════════ */
    const openInv = id => { Object.assign(A().state, {currentInvestigationId: Number(id), enquetesTab: 'enquetes'}); A().setModule('enquetes'); };
    ext.dashboard.w3_enquetes = widget('w3_enquetes', '🕵️ Mes enquêtes en cours', async (box, w) => {
        if (kiosk()) { box.innerHTML = lock(i18n(NOT_GUEST)); return; }
        const r = await wapi('enquetes', {limit: limitOf(w)});
        if (r.locked) { box.innerHTML = lock(i18n(NOT_GUEST)); return; }
        setSmall(box, r.total ? `(${nf(r.total)})` : '');
        box.innerHTML = r.items.length ? `<ul>${r.items.map(x => row('🕵️', `<button type="button" class="link-button" data-w3-inv="${x.id}"><b>${esc(x.title || i18n('Sans titre'))}</b></button>`,
            x.next ? `${x.next.kind === 'mine' ? '🎯' : '🧭'} ${esc(x.next.kind === 'mine' ? x.next.text : i18n('Explorer la piste « {t} »', {t: x.next.text}))}${x.next.date ? ` · ⏰ ${esc(dayMonth(x.next.date))}` : ''}` : esc(i18n('Pas encore de prochaine étape : ouvre l’enquête pour en choisir une.')),
            x.open_leads ? esc(plural(x.open_leads, '{n} piste', '{n} pistes')) : '')).join('')}</ul>
            ${r.total > r.items.length ? `<p class="muted wn-note">${esc(i18n('… et {n} de plus.', {n: nf(r.total - r.items.length)}))}</p>` : ''}
            <div class="wn-actions">${goBtn('data-w3-invs', 'Toutes les enquêtes')}</div>`
            : empty(i18n('Aucune enquête ouverte pour l’instant.'), {icon: '🕵️', action: {label: i18n('↗ Les enquêtes'), attrs: 'data-w3-invs'}});
        box.onclick = e => { const b = e.target.closest('[data-w3-inv]'); if (b) return openInv(b.dataset.w3Inv); if (e.target.closest('[data-w3-invs]')) { A().state.enquetesTab = 'enquetes'; A().setModule('enquetes'); } };
    });

    /* ═════════ 🧾 Transcription à reprendre ═════════ */
    ext.dashboard.w3_transcription = widget('w3_transcription', '🧾 Transcription à reprendre', async box => {
        if (kiosk()) { box.innerHTML = lock(i18n(NOT_GUEST)); return; }
        const r = await A().api('act_transcriptions_page', {status: 'doing', sort: 'recent', limit: 1});
        const t = (r.items || [])[0];
        if (!t) { box.innerHTML = empty(i18n('Aucune transcription d’acte en cours.'), {icon: '🧾', hint: i18n('Une transcription commencée et pas finie revient ici.'), action: {label: i18n('↗ Transcriptions d’actes'), attrs: 'data-w3-txl'}}); }
        else {
            const lines = String(t.excerpt || '').split('\n').map(s => s.trim()).filter(Boolean);
            const kind = ext.actKindLabel ? ext.actKindLabel(t.kind) : t.kind;
            box.innerHTML = `<p><b>${esc(t.title || kind || i18n('Sans titre'))}</b></p>
                <p class="muted">${esc([kind, t.date_text, t.place, t.source].filter(Boolean).join(' · '))}</p>
                <ul class="wn-chips"><li>✍️ ${esc(plural(Number(t.lines) || 0, '{n} ligne écrite', '{n} lignes écrites'))}</li>${Number(t.zones) ? `<li>▭ ${esc(plural(Number(t.zones), '{n} zone sur l’image', '{n} zones sur l’image'))}</li>` : ''}</ul>
                ${lines.length ? `<p class="wn-note muted">« ${esc(lines.slice(-2).join(' / ').slice(0, 160))} »</p>` : ''}
                ${r.total > 1 ? `<p class="muted wn-note">${esc(plural(r.total - 1, 'Encore {n} autre transcription en cours.', 'Encore {n} autres transcriptions en cours.'))}</p>` : ''}
                <div class="wn-actions"><button type="button" class="button small" data-w3-tx="${Number(t.id)}">▶ ${esc(i18n('Reprendre'))}</button>${goBtn('data-w3-txl', 'Transcriptions d’actes')}</div>`;
        }
        box.onclick = e => { const b = e.target.closest('[data-w3-tx]'); if (b) return ext.openActTranscriber ? ext.openActTranscriber({id: Number(b.dataset.w3Tx)}) : openList('act_transcriptions_list'); if (e.target.closest('[data-w3-txl]')) openList('act_transcriptions_list'); };
    });

    /* ═════════ 📬 Réponses attendues ═════════ */
    ext.dashboard.w3_courriers = widget('w3_courriers', '📬 Réponses attendues', async (box, w) => {
        if (kiosk()) { box.innerHTML = lock(i18n(NOT_GUEST)); return; }
        const r = await wapi('courriers', {limit: limitOf(w)});
        if (r.locked) { box.innerHTML = lock(i18n(NOT_GUEST)); return; }
        setSmall(box, r.total ? `(${nf(r.total)})` : '');
        box.innerHTML = r.items.length ? `<ul>${r.items.map(c => row('✉️', `<b>${esc(c.to || c.org || i18n('Destinataire ?'))}</b>`, `${esc(c.subject)}${c.late ? ` · <span class="wn-warn">${esc(i18n('à relancer'))}</span>` : ''}`,
            c.days == null ? '' : esc(c.days <= 0 ? i18n('aujourd’hui') : plural(c.days, '{n} jour', '{n} jours')))).join('')}</ul>
            ${r.total > r.items.length ? `<p class="muted wn-note">${esc(i18n('… et {n} de plus.', {n: nf(r.total - r.items.length)}))}</p>` : ''}
            <div class="wn-actions">${goBtn('data-w3-cour', 'Registre de courriers')}</div>`
            : empty(i18n('Aucun courrier en attente de réponse.'), {icon: '📬', action: {label: i18n('↗ Registre de courriers'), attrs: 'data-w3-cour'}});
        box.onclick = e => { if (e.target.closest('[data-w3-cour]')) openList('courriers'); };
    });

    /* ═════════ 🏛 Ma prochaine visite aux archives ═════════ */
    ext.dashboard.w3_visite = widget('w3_visite', '🏛 Ma prochaine visite aux archives', async box => {
        if (kiosk()) { box.innerHTML = lock(i18n(NOT_GUEST)); return; }
        const r = await wapi('visite'), v = r.visit;
        if (r.locked) { box.innerHTML = lock(i18n(NOT_GUEST)); return; }
        if (!v) { box.innerHTML = empty(i18n('Aucune visite d’archives prévue.'), {icon: '🏛', hint: r.undated ? plural(r.undated, '{n} visite préparée n’a pas encore de date.', '{n} visites préparées n’ont pas encore de date.') : '', action: {label: i18n('↗ Planificateur de visite d’archives'), attrs: 'data-w3-vis'}}); }
        else {
            const n = v.days;
            box.innerHTML = `<div class="wn-reb"><p class="wn-reb-label">${esc(v.center || v.title || i18n('Visite'))}</p><p class="wn-big">${esc(n === 0 ? i18n('Aujourd’hui') : n === 1 ? i18n('Demain') : i18n('Dans {n} jours', {n: nf(n)}))}</p><p class="muted">${esc(longDate(v.date))}</p></div>
                ${v.title && v.center ? `<p>${esc(v.title)}</p>` : ''}
                <p><b>${esc(plural(v.count, '{n} cote à voir', '{n} cotes à voir'))}</b>${v.checked ? ` · ${esc(plural(v.checked, '{n} déjà vue', '{n} déjà vues'))}` : ''}</p>
                ${v.cotes.length ? `<ul class="wn-chips">${v.cotes.map(c => `<li${c.checked ? ' class="muted"' : ''} title="${esc([c.title, c.place].filter(Boolean).join(' · '))}">${c.checked ? '✓ ' : ''}${esc(c.ref || c.title || '—')}</li>`).join('')}${v.count > v.cotes.length ? `<li>+${nf(v.count - v.cotes.length)}</li>` : ''}</ul>` : ''}
                ${v.hours ? `<p class="muted wn-note">🕘 ${esc(v.hours)}</p>` : ''}${v.closure ? `<p class="wn-warn wn-note">⚠ ${esc(v.closure)}</p>` : ''}
                ${r.later ? `<p class="muted wn-note">${esc(plural(r.later, 'Puis {n} autre visite prévue.', 'Puis {n} autres visites prévues.'))}</p>` : ''}
                <div class="wn-actions">${goBtn(`data-w3-vis="${Number(v.id)}"`, 'Ouvrir la visite')}</div>`;
        }
        box.onclick = e => { const b = e.target.closest('[data-w3-vis]'); if (b) openList('archive_visits', Number(b.dataset.w3Vis) ? {archiveVisitFocus: Number(b.dataset.w3Vis)} : {}); };
    });

    /* ═════════ 🖼 Portraits manquants ═════════ */
    const rootId = () => { try { return Number(A().sosaRootId?.()) || Number(localStorage.getItem('genealogie-sosa-root')) || 0; } catch (_) { return 0; } };
    ext.dashboard.w3_portraits = widget('w3_portraits', '🖼 Portraits manquants', async (box, w) => {
        const r = await wapi('portraits', {root: rootId() || undefined, limit: limitOf(w)});
        setSmall(box, r.total ? `(${nf(r.total)})` : '');
        if (!r.ancestors) { box.innerHTML = empty(i18n('Pas encore d’ancêtres directs dans l’arbre.'), {icon: '🖼', hint: i18n('Il faut une personne de départ et ses parents.')}); return; }
        if (!r.items.length) { box.innerHTML = empty(i18n('Tous tes ancêtres directs ont un portrait. Bravo !'), {icon: '🖼'}); return; }
        layoutOn(box, i18n('🖼 Portraits manquants'), () => r.items.map(p => `Sosa ${p.sosa} · ${p.name} ${years(p)}`));
        box.innerHTML = `<ul>${r.items.map(p => row('🖼', `<button type="button" class="link-button" data-w3-person="${p.id}"><b>${esc(p.name || '?')}</b></button>`, esc([years(p), i18n('génération {n}', {n: p.generation})].filter(Boolean).join(' · ')), esc(`Sosa ${p.sosa}`))).join('')}</ul>
            <p class="muted wn-note">${esc(i18n('{n} ancêtres directs sur {all} sans portrait.', {n: nf(r.total), all: nf(r.ancestors)}))}</p>`;
        box.onclick = e => { const b = e.target.closest('[data-w3-person]'); if (b) openPerson(b.dataset.w3Person); };
    }, layoutBtn);

    /* ═════════ 📷 Lieux à photographier ═════════ */
    /** « chez moi » : ta ville réglée dans 📮 Mes courriers (heritage-courriers-actes.js), comme « Ancêtres près d’ici » */
    const myCity = () => { try { const v = JSON.parse(localStorage.getItem('genealogie-courriers-lettres') || '{}'); return String(v?.sender?.city || '').trim().slice(0, 120); } catch (_) { return ''; } };
    const lieuxCfg = w => ({place: 0, placeName: '', mine: true, ...(w?.config || {})});
    const kmTxt = k => `${k < 10 ? String(Math.round(k * 10) / 10).replace('.', ',') : nf(Math.round(k))} km`;
    ext.dashboard.w3_lieux = widget('w3_lieux', '📷 Lieux à photographier', async (box, w) => {
        const c = lieuxCfg(w), city = c.mine && !c.place ? myCity() : '';
        const r = await wapi('lieux', {root: rootId() || undefined, limit: limitOf(w), place_id: c.place || undefined, city: city || undefined});
        setSmall(box, r.total ? `(${nf(r.total)})` : '');
        if (!r.items.length) { box.innerHTML = empty(i18n('Aucun lieu d’ancêtre direct sans image.'), {icon: '📷', hint: i18n('Les lieux viennent des naissances, mariages et décès de tes ancêtres directs.')}); return; }
        const head = r.center ? (r.near20 ? plural(r.near20, '{n} lieu à moins de 20 km de {c}', '{n} lieux à moins de 20 km de {c}').replace('{c}', () => r.center.name) : i18n('Du plus proche au plus loin de {c}', {c: r.center.name}))
            : (r.city_unknown ? i18n('« {city} » n’est pas un lieu placé sur la carte : les lieux sont rangés par ancêtre, du plus proche au plus lointain.', {city}) : i18n('Rangés par ancêtre, du plus proche au plus lointain (choisis « chez moi » avec le crayon ✎ pour les distances).'));
        layoutOn(box, i18n('📷 Lieux à photographier'), () => r.items.map(x => `${x.name}${x.county ? ` (${x.county})` : ''}${x.km != null ? ` — ${kmTxt(x.km)}` : ''}`));
        box.innerHTML = `<p class="muted wn-note">${esc(head)}</p><ul>${r.items.map(x => row('📷', `<button type="button" class="link-button" data-w3-place="${x.id}" data-name="${esc(x.name)}"><b>${esc(x.name)}</b>${x.county ? ` <small>(${esc(x.county)})</small>` : ''}</button>`,
            esc(`${plural(x.count, '{n} ancêtre', '{n} ancêtres')} : ${x.who.map(p => p.name).filter(Boolean).join(', ')}${x.count > x.who.length ? '…' : ''}`), x.km != null ? esc(kmTxt(x.km)) : esc(`Sosa ${x.sosa}`))).join('')}</ul>
            ${r.unplaced ? `<p class="muted wn-note">${esc(plural(r.unplaced, '{n} lieu n’a pas encore de coordonnées : il est à la fin.', '{n} lieux n’ont pas encore de coordonnées : ils sont à la fin.'))}</p>` : ''}`;
        box.onclick = e => { const b = e.target.closest('[data-w3-place]'); if (!b) return; const id = Number(b.dataset.w3Place); if (ext.shortcuts?.openTarget) ext.shortcuts.openTarget(`place:${id}`, {title: b.dataset.name, name: b.dataset.name}); };
    }, layoutBtn);
    ext.dashboardConfig.w3_lieux = {
        html: w => { const c = lieuxCfg(w), city = myCity();
            return `<fieldset class="wn-cfg"><legend>${esc(i18n('Chez moi'))}</legend>
                <label class="checkbox-line"><input type="checkbox" data-w3c="mine" ${c.mine ? 'checked' : ''} ${city ? '' : 'disabled'}> ${esc(city ? i18n('Ma commune : {city}', {city}) : i18n('Ma commune (pas encore connue : 📮 Demander l’acte → ⚙️ Ta ville)'))}</label>
                <div data-w3c-place><span class="pk-lab">${esc(i18n('Ou un lieu'))}</span>${P().pickerField?.({name: 'w3c_place', hiddenName: false, kind: 'place', value: c.place ? {id: Number(c.place), title: c.placeName || ''} : null}) || ''}
                <input type="hidden" data-w3c="place" value="${Number(c.place) || ''}"><input type="hidden" data-w3c="placeName" value="${esc(c.placeName || '')}"></div>
                <span class="pc muted">${esc(i18n('✓ prépare une sortie photo près de chez toi · ✗ seulement les lieux placés sur la carte ont une distance'))}</span></fieldset>`; },
        read: ed => ({place: Number(ed.querySelector('[data-w3c=place]')?.value) || 0, placeName: ed.querySelector('[data-w3c=placeName]')?.value || '', mine: !!ed.querySelector('[data-w3c=mine]')?.checked}),
    };
    document.addEventListener('picker-change', e => { const box = e.target.closest?.('[data-w3c-place]'); if (!box) return; const it = e.detail?.item; box.querySelector('[data-w3c=place]').value = it && !it.free ? Number(it.id) || '' : ''; box.querySelector('[data-w3c=placeName]').value = it && !it.free ? it.title || '' : ''; });

    /* ═════════ 🔀 Variantes à harmoniser ═════════ */
    const VAR_FIELDS = [['last_name', 'Noms de famille', '{n} fiche', '{n} fiches'], ['first_name', 'Prénoms', '{n} fiche', '{n} fiches'], ['place', 'Lieux', '{n} lieu', '{n} lieux'], ['occupation', 'Métiers', '{n} fois', '{n} fois']];
    const varCfg = w => { const f = w?.config?.fields; return Array.isArray(f) && f.length ? f : VAR_FIELDS.map(x => x[0]); };
    const openHarm = field => { A().state.hHarmField = field; A().state.maintenanceTab = 'harmonize'; A().setModule('maintenance'); };
    ext.dashboard.w3_variantes = widget('w3_variantes', '🔀 Variantes à harmoniser', async (box, w) => {
        if (kiosk()) { box.innerHTML = lock(i18n('Pas en consultation ni pour un invité : harmoniser modifie la base.')); return; }
        const on = VAR_FIELDS.filter(f => varCfg(w).includes(f[0]));
        const res = await Promise.all(on.map(f => A().api('variant_groups', {field: f[0]}).then(r => (r.groups || []).map(g => ({...g, field: f})), () => [])));
        const all = res.flat().sort((a, b) => b.total - a.total), count = {}; res.forEach((g, i) => { count[on[i][0]] = g.length; });
        setSmall(box, all.length ? `(${nf(all.length)})` : '');
        if (!all.length) { box.innerHTML = empty(i18n('Aucune variante à harmoniser : chaque nom s’écrit d’une seule façon.'), {icon: '✅', action: {label: i18n('↗ Harmoniser les variantes'), attrs: 'data-w3-harm="last_name"'}}); return; }
        const top = all.slice(0, limitOf(w, 5));
        box.innerHTML = `<ul class="wn-chips">${on.filter(f => count[f[0]]).map(f => `<li><button type="button" class="link-button" data-w3-harm="${f[0]}">${esc(i18n(f[1]))} : <b>${nf(count[f[0]])}</b></button></li>`).join('')}</ul>
            <ul>${top.map(g => row('🔀', `<button type="button" class="link-button" data-w3-harm="${g.field[0]}"><b>${esc(g.variants.slice(0, 4).map(v => v.value).join(' / '))}${g.variants.length > 4 ? ' …' : ''}</b></button>`,
            esc(`${i18n(g.field[1])} · ${i18n('proposé : {v}', {v: g.proposal})}`), esc(plural(g.total, g.field[2], g.field[3])))).join('')}</ul>
            <p class="muted wn-note">${esc(i18n('Rien n’est changé ici : « Harmoniser les variantes » te laisse choisir l’écriture à garder, avec ↶ Annuler.'))}</p>`;
        box.onclick = e => { const b = e.target.closest('[data-w3-harm]'); if (b) openHarm(b.dataset.w3Harm); };
    });
    ext.dashboardConfig.w3_variantes = {
        html: w => { const on = varCfg(w); return `<fieldset class="wn-cfg"><legend>${esc(i18n('Ce qu’il faut vérifier'))}</legend>${VAR_FIELDS.map(([k, l]) => `<label class="checkbox-line"><input type="checkbox" data-w3c-var value="${k}" ${on.includes(k) ? 'checked' : ''}> ${esc(i18n(l))}</label>`).join('')}
            <span class="pc muted">${esc(i18n('✓ tout d’un coup d’œil · ✗ plus long à calculer sur une très grosse base'))}</span></fieldset>`; },
        read: ed => { const v = [...ed.querySelectorAll('[data-w3c-var]:checked')].map(x => x.value); return {fields: v.length ? v : VAR_FIELDS.map(x => x[0])}; },
    };

    /* ═════════ 🧺 Mon panier ═════════ */
    const curBasket = () => { try { return Number(JSON.parse(localStorage.getItem('genealogie-connexions-panier') || '0')) || 0; } catch (_) { return 0; } };
    const KIND_PL = {person: ['{n} fiche', '{n} fiches'], act: ['{n} acte', '{n} actes'], media: ['{n} image', '{n} images'], event: ['{n} événement', '{n} événements'], source: ['{n} source', '{n} sources'], place: ['{n} lieu', '{n} lieux'], note: ['{n} note', '{n} notes']};
    ext.dashboard.w3_panier = widget('w3_panier', '🧺 Mon panier', async (box, w) => {
        if (kiosk()) { box.innerHTML = lock(i18n(NOT_GUEST)); return; }
        const r = await A().api('cx_basket', {basket_id: curBasket()});
        const items = r.items || [], b = (r.baskets || []).find(x => Number(x.id) === Number(r.basket_id)) || {};
        const K = ext.connexions?.KIND || {};
        setSmall(box, items.length ? `(${nf(items.length)})` : '');
        if (!items.length) { box.innerHTML = empty(i18n('Ton panier est vide.'), {icon: '🧺', hint: i18n('« 🧺 Mettre au panier » se trouve dans le ⋯ d’une fiche, d’un acte ou d’une image.'), action: {label: i18n('↗ Ouvrir le panier'), attrs: 'data-w3-basket'}}); }
        else {
            const by = {}; items.forEach(it => { by[it.kind] = (by[it.kind] || 0) + 1; });
            const chips = Object.entries(by).sort((a, b2) => b2[1] - a[1]).map(([k, n]) => `<li>${esc(K[k]?.[0] || '•')} ${esc(KIND_PL[k] ? plural(n, KIND_PL[k][0], KIND_PL[k][1]) : `${nf(n)} ${i18n(K[k]?.[1] || k)}`)}</li>`).join('');
            box.innerHTML = `${(r.baskets || []).length > 1 ? `<p><b>${esc(b.name || i18n('Mon panier'))}</b></p>` : ''}<ul class="wn-chips">${chips}</ul>
                <ul>${items.slice(-limitOf(w, 3)).reverse().map(it => row(esc(K[it.kind]?.[0] || '•'), esc(it.title || it.value || '—'), '')).join('')}</ul>
                <div class="wn-actions"><button type="button" class="button small" data-w3-basket>↗ ${esc(i18n('Ouvrir le panier'))}</button></div>`;
        }
        box.onclick = e => { if (!e.target.closest('[data-w3-basket]')) return; if (ext.connexions?.openBasketView) ext.connexions.openBasketView(); else A().setModule('paniers'); };
    });

    /* ═════════ 🎙 La question à poser aux proches ═════════ */
    const Q = () => window.LCNDA_QUESTIONS;
    async function noteAnswer(qid) {
        Q()?.openListPage?.({id: Number(qid)});
        for (let i = 0; i < 60; i++) { const b = document.querySelector('#workspace [data-qp-paste]'); if (b) { b.click(); return; } await new Promise(r => setTimeout(r, 100)); } // ✎ « Coller une réponse reçue » du questionnaire
    }
    ext.dashboard.w3_question = widget('w3_question', '🎙 La question à poser aux proches', async (box, w, again) => {
        if (kiosk()) { box.innerHTML = lock(i18n(NOT_GUEST)); return; }
        const c = w.config || {}, day = todayIso(), skip = c.skipDay === day ? Number(c.skip) || 0 : 0;
        const r = await wapi('question', {day, skip}), q = r.question;
        if (r.locked) { box.innerHTML = lock(i18n(NOT_GUEST)); return; }
        if (!q) { box.innerHTML = empty(r.questionnaires ? i18n('Toutes les questions préparées ont une réponse.') : i18n('Aucune question préparée pour tes proches.'), {icon: '🎙', action: {label: i18n('↗ Questions aux proches'), attrs: 'data-w3-qlist'}}); }
        else {
            box.innerHTML = `<p class="wn-reb-label">« ${esc(q.text)} »</p>
                <p class="muted">${esc([q.to ? i18n('Pour {who}', {who: q.to}) : '', q.title].filter(Boolean).join(' · '))}${q.status === 'sent' ? ` · ${esc(i18n('envoyée, sans réponse'))}` : ''}</p>
                <div class="wn-actions"><button type="button" class="button small" data-w3-qnote="${q.questionnaire}">✎ ${esc(i18n('Noter la réponse'))}</button>
                ${r.total > 1 ? `<button type="button" class="button small secondary" data-w3-qnext title="${esc(i18n('Une autre question pour aujourd’hui'))}">↻ ${esc(i18n('Une autre'))}</button>` : ''}${goBtn('data-w3-qlist', 'Questions aux proches')}</div>
                ${r.total > 1 ? `<p class="muted wn-note">${esc(i18n('Une question chaque jour parmi {n}.', {n: nf(r.total)}))}</p>` : ''}`;
        }
        box.onclick = e => {
            const n = e.target.closest('[data-w3-qnote]'); if (n) return noteAnswer(n.dataset.w3Qnote);
            if (e.target.closest('[data-w3-qnext]')) { saveCfg(w, {skipDay: day, skip: skip + 1}); box.innerHTML = UI().skeleton ? UI().skeleton(2) : ''; return again(); }
            if (e.target.closest('[data-w3-qlist]')) Q()?.openListPage ? Q().openListPage() : openList('family_questions');
        };
    });

    /* ═════════ 📂 Actes qui s'ouvrent cette année ═════════ */
    const ACT_KIND = {BIRT: 'Naissance', MARR: 'Mariage'};
    ext.dashboard.w3_actes = widget('w3_actes', '📂 Actes qui s’ouvrent cette année', async (box, w) => {
        const c = w.config || {}, year = new Date().getFullYear() + (c.next ? 1 : 0);
        const r = await wapi('actes', {year, limit: limitOf(w, 8)});
        setSmall(box, r.total ? `(${nf(r.total)})` : '');
        const note = `<p class="muted wn-note">${esc(i18n('D’après les délais légaux (75 ans après une naissance ou un mariage) et la date notée dans la fiche : vérifie auprès de la mairie ou des archives avant de demander.'))}</p>`;
        if (!r.items.length) { box.innerHTML = empty(i18n('Aucun acte de la famille ne devient consultable par tous en {y}.', {y: String(r.year)}), {icon: '📂'}) + note; return; }
        layoutOn(box, i18n('📂 Actes qui s’ouvrent en {y}', {y: String(r.year)}), () => r.items.map(a => `${i18n(ACT_KIND[a.tag])} — ${a.people.map(p => p.name).join(' & ')} (${a.date}) : ${longDate(a.open_at)}`));
        box.innerHTML = `<ul>${r.items.map(a => row(a.tag === 'MARR' ? '💍' : '👶', `<span>${a.people.map(p => `<button type="button" class="link-button" data-w3-person="${p.id}"><b>${esc(p.name)}</b></button>`).join(' & ')}</span>`,
            esc([`${i18n(ACT_KIND[a.tag])} (${a.date})`, a.place, a.open ? i18n('consultable depuis le {d}', {d: dayMonth(a.open_at)}) : i18n('consultable le {d}', {d: dayMonth(a.open_at)}), a.has_copy ? i18n('copie déjà là') : '', a.courrier ? i18n('déjà demandé') : ''].filter(Boolean).join(' · ')), a.open ? '✓' : '')).join('')}</ul>
            ${note}<div class="wn-actions">${goBtn('data-w3-acts', 'Actes à demander')}</div>`;
        box.onclick = e => { const b = e.target.closest('[data-w3-person]'); if (b) return openPerson(b.dataset.w3Person); if (e.target.closest('[data-w3-acts]')) openList('courriers'); };
    }, layoutBtn);
    ext.dashboardConfig.w3_actes = {
        html: w => `<fieldset class="wn-cfg"><legend>${esc(i18n('Quelle année'))}</legend>
            <label class="checkbox-line"><input type="radio" name="w3c-next" value="0" data-w3c-next ${w?.config?.next ? '' : 'checked'}> ${esc(i18n('Cette année'))}</label>
            <label class="checkbox-line"><input type="radio" name="w3c-next" value="1" data-w3c-next ${w?.config?.next ? 'checked' : ''}> ${esc(i18n('L’année prochaine'))} <small class="muted">${esc(i18n('✓ préparer ses demandes à l’avance · ✗ rien n’est encore ouvert'))}</small></label></fieldset>`,
        read: ed => ({next: ed.querySelector('[data-w3c-next]:checked')?.value === '1'}),
    };

    /* ═════════ 🔓 Fiches bientôt montrables ═════════ */
    const YRS = [1, 2, 5, 10];
    ext.dashboard.w3_montrables = widget('w3_montrables', '🔓 Fiches bientôt montrables', async (box, w) => {
        if (kiosk()) { box.innerHTML = lock(i18n(NOT_GUEST)); return; }
        const yrs = YRS.includes(Number(w.config?.years)) ? Number(w.config.years) : 5;
        const r = await wapi('montrables', {years: yrs, limit: limitOf(w)});
        if (r.locked) { box.innerHTML = lock(i18n(NOT_GUEST)); return; }
        setSmall(box, r.total ? `(${nf(r.total)})` : '');
        const note = `<p class="muted wn-note">${esc(i18n('La règle de l’app : sans décès noté, une fiche de moins de 100 ans est cachée aux invités, en consultation et dans les exports « Pour partager ». Une fiche marquée vivante ou confidentielle reste cachée.'))}</p>`;
        if (!r.items.length) { box.innerHTML = empty(plural(yrs, 'Aucune fiche ne sort de la règle des vivants probables d’ici {n} an.', 'Aucune fiche ne sort de la règle des vivants probables d’ici {n} ans.'), {icon: '🔓'}) + note; return; }
        box.innerHTML = `<ul class="wn-chips">${Object.entries(r.by_year).map(([y, n]) => `<li><b>${esc(plural(n, '{n} fiche', '{n} fiches'))}</b> ${esc(i18n('en {y}', {y}))}</li>`).join('')}</ul>
            <ul>${r.items.map(p => row('🔓', `<button type="button" class="link-button" data-w3-person="${p.id}"><b>${esc(p.name || '?')}</b></button>`, esc(years(p)), esc(String(p.year)))).join('')}</ul>${note}`;
        box.onclick = e => { const b = e.target.closest('[data-w3-person]'); if (b) openPerson(b.dataset.w3Person); };
    });
    ext.dashboardConfig.w3_montrables = {
        html: w => { const y = YRS.includes(Number(w?.config?.years)) ? Number(w.config.years) : 5; return `<fieldset class="wn-cfg"><legend>${esc(i18n('Fiches bientôt montrables'))}</legend>
            <label>${esc(i18n('Regarder sur'))}<select data-w3c="years">${YRS.map(n => `<option value="${n}" ${n === y ? 'selected' : ''}>${esc(plural(n, '{n} an', '{n} ans'))}</option>`).join('')}</select></label></fieldset>`; },
        read: ed => ({years: Number(ed.querySelector('[data-w3c=years]')?.value) || 5}),
    };

    /* ═════════ 🔗 Partages qui expirent bientôt ═════════ */
    ext.dashboard.w3_partages = widget('w3_partages', '🔗 Partages qui expirent bientôt', async (box, w) => {
        if (kiosk()) { box.innerHTML = lock(i18n(NOT_GUEST)); return; }
        const list = (await A().api('tresors', {kind: 'share'})).items || [], td = todayIso();
        const live = list.filter(s => String(s.open_at || '').slice(0, 10) >= td).sort((a, b) => String(a.open_at).localeCompare(String(b.open_at)));
        setSmall(box, live.length ? `(${nf(live.length)})` : '');
        if (!live.length) { box.innerHTML = empty(i18n('Aucun partage temporaire encore ouvert.'), {icon: '🔗', action: {label: i18n('↗ Partages temporaires'), attrs: 'data-w3-shares'}}); }
        else {
            const n0 = daysTo(String(live[0].open_at).slice(0, 10));
            box.innerHTML = `<p><b>${esc(plural(live.length, '{n} partage ouvert', '{n} partages ouverts'))}</b> · ${esc(n0 === 0 ? i18n('le premier se ferme aujourd’hui') : plural(n0, 'le premier se ferme dans {n} jour', 'le premier se ferme dans {n} jours'))}</p>
                <ul>${live.slice(0, limitOf(w, 5)).map(s => { const n = daysTo(String(s.open_at).slice(0, 10)); return row(s.data?.locked ? '🔒' : '🔗', `<b>${esc(s.title || i18n('Sans titre'))}</b>`, esc(i18n('jusqu’au {d}', {d: longDate(String(s.open_at).slice(0, 10))})),
                    n <= 7 ? `<span class="wn-warn">${esc(n === 0 ? i18n('aujourd’hui') : plural(n, '{n} jour', '{n} jours'))}</span>` : esc(plural(n, '{n} jour', '{n} jours'))); }).join('')}</ul>
                <div class="wn-actions">${goBtn('data-w3-shares', 'Partages temporaires')}</div>`;
        }
        box.onclick = e => { if (e.target.closest('[data-w3-shares]')) openList('tr_shares'); };
    });

    /* ═════════ au catalogue des widgets ═════════ */
    const WIDGETS = [
        ['w3_enquetes', '🕵️ Mes enquêtes en cours', '6', 6, 'tools', 'Chaque enquête ouverte avec sa prochaine étape : « Ma prochaine action » si tu l’as choisie, sinon la première piste à explorer. Jamais pour un invité ni en consultation.'],
        ['w3_transcription', '🧾 Transcription à reprendre', '6', 0, 'tools', 'La dernière transcription d’acte laissée en cours, ce qui est déjà écrit, et « ▶ Reprendre ». Jamais pour un invité ni en consultation.'],
        ['w3_courriers', '📬 Réponses attendues', '6', 6, 'tools', 'Les courriers du Registre de courriers envoyés sans réponse, avec le nombre de jours d’attente. Jamais pour un invité ni en consultation.'],
        ['w3_visite', '🏛 Ma prochaine visite aux archives', '6', 0, 'tools', 'La date, le service et les cotes à voir, pris dans le Planificateur de visite d’archives. Jamais pour un invité ni en consultation.'],
        ['w3_portraits', '🖼 Portraits manquants', '6', 6, 'media', 'Tes ancêtres directs les plus proches (numéros Sosa) qui n’ont pas encore de portrait.'],
        ['w3_lieux', '📷 Lieux à photographier', '6', 6, 'places', 'Les lieux de tes ancêtres directs sans aucune image, du plus proche de chez toi au plus loin (✎ : ta commune ou un lieu).'],
        ['w3_variantes', '🔀 Variantes à harmoniser', '6', 5, 'check', 'Les noms, prénoms, lieux et métiers écrits de plusieurs façons, à réunir avec « Harmoniser les variantes ». Rien n’est changé ici.'],
        ['w3_panier', '🧺 Mon panier', '4', 3, 'tools', 'Ce qu’il y a dans ton panier, et « ↗ Ouvrir le panier ». Jamais pour un invité ni en consultation.'],
        ['w3_question', '🎙 La question à poser aux proches', '6', 0, 'family', 'Une question pas encore répondue de « Questions aux proches », une par jour (↻ pour une autre), et « ✎ Noter la réponse ».'],
        ['w3_actes', '📂 Actes qui s’ouvrent cette année', '6', 8, 'dates', 'Les actes de naissance et de mariage de ta famille qui deviennent consultables par tous cette année, d’après les délais légaux (75 ans).'],
        ['w3_montrables', '🔓 Fiches bientôt montrables', '6', 6, 'check', 'Les fiches qui sortiront de la règle « peut-être vivant » et pourront être montrées aux invités, avec l’année. Jamais pour un invité ni en consultation.'],
        ['w3_partages', '🔗 Partages qui expirent bientôt', '6', 5, 'treasures', 'Tes Partages temporaires encore ouverts, et dans combien de jours chacun se ferme. Jamais pour un invité ni en consultation.']];
    ext.widgetFamilies = Object.assign(ext.widgetFamilies || {}, Object.fromEntries(WIDGETS.map(x => [x[0], x[4]])));
    function registerWidgets() {
        const app = A(); if (!app?.defaultDashboardBlocks) return false;
        WIDGETS.forEach(([k, l, span, limit, , info]) => {
            if (!app.defaultDashboardBlocks.some(x => x[0] === k)) app.defaultDashboardBlocks.push([k, l]);
            if (app.defaultDashboardBlockSpans) app.defaultDashboardBlockSpans[k] = span;
            if (limit && app.defaultDashboardBlockLimits) app.defaultDashboardBlockLimits[k] = limit;
            if (app.dashboardWidgetInfo) app.dashboardWidgetInfo[k] = info;
        });
        return true;
    }
    if (!registerWidgets()) document.addEventListener('DOMContentLoaded', registerWidgets, {once: true});
    ext.widgetsNouveaux3 = {WIDGETS, myCity}; // pour les essais (tests/test-widgets-nouveaux3.js)
})();
