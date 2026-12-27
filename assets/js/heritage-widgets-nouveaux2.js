/* LCNDA — 🧩 Douze nouveaux widgets du tableau de bord (maquette docs/design/widgets-partout.html, section 8 « Encore 24 idées »,
 * 1re moitié ; l'autre moitié est dans heritage-widgets-nouveaux3.js). Style : assets/css/widgets-nouveaux2.css ; textes :
 * assets/i18n/src/widgets-nouveaux2.tsv ; serveur en lecture seule : lib/widgets_nouveaux2.php (GET api.php?action=widgets_nouveaux2&w=…).
 * Chacun n'est qu'une fenêtre sur un outil qui existe déjà (rien n'est recopié ni inventé), avec « ↗ » vers cet outil :
 *  🏘 wn2_village     Le village du jour : Listes → 🏘️ Fiche d'un village (villages_list, par widgets_nouveaux2&w=village : en consultation, comptée sans les vivants) ; ↗ la fiche du village.
 *  ✍️ wn2_signature   La signature du jour : les zones « signature » des médias (Listes → Signatures) et l'acte où elle se trouve.
 *  💌 wn2_lettre      Une lettre de famille : une correspondance des médias (lettre, carte, télégramme : media.correspondence_type)
 *                     ou une lettre du mois gardée (Listes → 💌 Lettres de famille, family_letters ; jamais en consultation).
 *  🏠 wn2_maison      Une maison de famille (Listes → 🏠 Maisons de famille : le plan, le lieu, les époques, les habitants).
 *  ⛪ wn2_edifice     Un édifice de la famille (🏰⛪ Fiches des édifices) et les actes qui s'y sont passés.
 *  🛠 wn2_metier      Le métier d'un ancêtre : un métier de l'arbre et ce qu'il voulait dire (🛠️ Métiers anciens, trades_list par widgets_nouveaux2&w=metier : en consultation, sans les vivants).
 *  🎨 wn2_oeuvre      Une œuvre de la famille (Listes → 🎨 Tout ce qui a été créé ou vécu).
 *  🧑‍🤝‍🧑 wn2_cousin  Le cousin du jour : une personne éloignée et son lien avec la personne de départ (« 🧭 Ton lien avec cette personne »,
 *                     pa_blood_link) ; ⚖️ Comparer ouvre « Lien entre deux personnes » (onglet Comparaison).
 *  🌍 wn2_histoire    Ce jour-là dans l'histoire : le jour exact des « Grands événements et dates » (« Le monde autour », monde-autour.json
 *                     et l8c-dates de heritage-lot8-monde-village.js) et qui de la famille vivait alors.
 *  🌾 wn2_mois        Ce mois-ci, autrefois : les travaux, la saison et le dicton du mois de « 📔 L'almanach de l'année » (Trésors,
 *                     ext.L28d.almanac, dictons de l10-jours), les fêtes (tm-fetes) et les foires (l8c-foires) du mois.
 *  🪦 wn2_sepultures  Sépultures à visiter : les tombes notées (Sépultures de la fiche) avec la Toussaint ou un anniversaire de décès.
 *  📚 wn2_lire        À lire, à voir : Listes → 📰 Revues, livres et documentaires (ce qui n'est pas encore lu ni vu) ; pas en consultation.
 * Les fiches confidentielles n'y sont jamais ; en consultation et pour un invité, ni les vivants (le serveur les retire).
 */
(() => {
    'use strict';
    const A = () => window.LCNDA_APP;
    const UI = () => window.LCNDA_UI || {};
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    ext.dashboard = ext.dashboard || {};
    ext.dashboardConfig = ext.dashboardConfig || {};
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const kiosk = () => !!(document.body?.classList.contains('is-kiosk') || window.LCNDA_GUEST);
    const ro = () => kiosk() || document.documentElement.classList.contains('base-readonly');
    const wapi = (w, q = {}) => A().api('widgets_nouveaux2', {w, day: todayIso(), ...q});
    const loc = () => { try { return globalThis.LCNDA_I18N?.intlLocale?.() || 'fr-FR'; } catch (_) { return 'fr-FR'; } };
    const nf = n => Number(n || 0).toLocaleString(loc());
    const todayIso = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
    /** « 3 personnes » accordé selon la langue (formes « =mot » du .tsv ; le polonais a trois formes) */
    const plural = (n, one, many) => { const o = one.replace(/^\{n\} /, ''), m = many.replace(/^\{n\} /, ''); return window.LCNDA_I18N?.plural ? window.LCNDA_I18N.plural(n, o, m) : `${nf(n)} ${n > 1 ? m : o}`; };
    const empty = (text, o = {}) => (A().empty ? A().empty(text, o) : `<p class="muted">${esc(text)}</p>`);
    const skel = n => (UI().skeleton ? UI().skeleton(n) : '');
    const openPerson = id => { if (!id) return; if (A().openPersonById) A().openPersonById(Number(id)); else { A().state.currentPersonId = Number(id); A().setModule('personnes'); } };
    const openList = type => { A().state.listType = type; A().setModule('listes'); };
    const lock = text => `<p class="wn2-lock">🔒 ${esc(text)}</p>`;
    const life = p => (p && (p.by || p.dy) ? `${p.by ?? '?'} – ${p.dy ?? ''}`.trim() : '');
    const longDate = iso => { try { const [y, m, d] = String(iso).split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString(loc(), {day: 'numeric', month: 'long', year: 'numeric'}); } catch (_) { return iso; } };
    const dayMonth = iso => { try { const [, m, d] = String(iso).split('-').map(Number); return new Date(2000, m - 1, d).toLocaleDateString(loc(), {day: 'numeric', month: 'long'}); } catch (_) { return iso; } };
    /** un numéro stable pour un texte (FNV-1a) : « du jour » = le même toute la journée */
    const hash = s => { let h = 0x811c9dc5; for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; } return h; };
    const toLayout = (title, lines) => (ext.i36a?.toLayout ? ext.i36a.toLayout(title, null, lines) : A().toast?.(i18n('L’atelier de mise en page n’est pas disponible ici.'), 'error'));
    const layoutBtn = '<button type="button" class="button small secondary" data-wn2-layout title="' + esc(i18n('📐 Améliorer dans l’atelier de mise en page')) + '">📐</button>';
    const reroll = () => `<button type="button" class="button small secondary" data-wn2-reroll title="${esc(i18n('Un autre pour aujourd’hui'))}">↻ ${esc(i18n('Un autre'))}</button>`;

    /* ═════════ le cadre commun : la carte tout de suite, le contenu quand les données arrivent ═════════ */
    const setSmall = (box, text) => { const h = box.closest('.card')?.querySelector('.card-title h3'); if (!h) return; let c = h.querySelector('small'); if (!c) { c = document.createElement('small'); h.append(' ', c); } c.textContent = text; };
    const widget = (key, title, fill, actions = '') => ({render: (index, w, span) => {
        const id = 'wn2-' + Math.random().toString(36).slice(2, 9);
        setTimeout(() => { const box = document.getElementById(id); if (!box || box.dataset.on) return; box.dataset.on = '1'; run(box, w); }, 0);
        const run = async (box, wd) => { try { await fill(box, wd, () => { box.innerHTML = skel(2); return run(box, wd); }); } catch (e) { box.innerHTML = empty(e?.message || String(e), {icon: '⛔'}); } };
        return A().card(index, i18n(title), '', `<div class="wn2-w" id="${id}" data-wn2="${esc(key)}">${skel(3)}</div>`, span, actions);
    }});
    /** un réglage changé dans le widget lui-même (↻) est gardé dans le widget, comme le crayon ✎ (pas en consultation) */
    function saveCfg(widget, patch) {
        Object.assign(widget.config = widget.config || {}, patch);
        if (ro()) return;
        try { const s = A().dashboardBlockSettings(), w = (s.widgets || []).find(x => x.id === widget.id); if (w) { w.config = {...(w.config || {}), ...patch}; A().saveDashboardBlockSettings(s); } } catch (_) {}
    }
    /** ↻ : le suivant pour aujourd'hui (le compte repart à zéro le lendemain) */
    const skipOf = w => (w?.config?.skipDay === todayIso() ? Number(w.config.skip) || 0 : 0);
    const bindReroll = (box, w, again) => box.querySelector('[data-wn2-reroll]')?.addEventListener('click', () => { saveCfg(w, {skipDay: todayIso(), skip: skipOf(w) + 1}); again(); });
    const layoutOn = (box, title, lines) => { const b = box.closest('.card')?.querySelector('[data-wn2-layout]'); if (b && !b.dataset.on) { b.dataset.on = '1'; b.addEventListener('click', () => toLayout(title, lines())); } };
    /** les clics communs : une fiche, une liste */
    const bindCommon = box => { if (box.dataset.wn2Bound) return; box.dataset.wn2Bound = '1'; box.addEventListener('click', e => { // une seule fois par boîte : ↻ redessine dans la même boîte (sinon une fiche s'ouvrait 2, 3… fois)
        const p = e.target.closest('[data-wn2-person]'); if (p) { openPerson(p.dataset.wn2Person); return; }
        const l = e.target.closest('[data-wn2-list]'); if (l) openList(l.dataset.wn2List);
    }); };
    const personBtn = p => (p ? `<button type="button" class="link-button" data-wn2-person="${Number(p.id)}">${esc(p.name)}</button>${life(p) ? ` <small class="muted">${esc(life(p))}</small>` : ''}` : '');
    const pick = (list, salt, w) => (list.length ? list[(hash(`lcnda-${salt}|${todayIso()}`) + skipOf(w)) % list.length] : null);

    /* ═════════ 🏘 Le village du jour ═════════ */
    const vilCfg = w => ({min: 1, ...(w?.config || {})});
    ext.dashboard.wn2_village = widget('wn2_village', '🏘 Le village du jour', async (box, w, again) => {
        const c = vilCfg(w), r = await wapi('village'), all = (r.villages || []).filter(v => v.persons >= Math.max(1, Number(c.min) || 1)).sort((a, b) => String(a.key).localeCompare(String(b.key)));
        const v = pick(all, 'village', w);
        if (!v) { box.innerHTML = empty((r.villages || []).length ? i18n('Aucune commune ne convient : baisse le nombre de personnes (crayon ✎).') : i18n('Aucune commune dans l’arbre pour l’instant.'), {icon: '🏘', hint: i18n('Les lieux des événements et des recensements apparaissent ici.'), action: {label: i18n('🏘 Fiche d’un village'), attrs: 'data-wn2-list="villages"'}}); bindCommon(box); return; }
        const span = v.from || v.to ? `${v.from ?? '?'} – ${v.to ?? '?'}` : '';
        const where = [v.name, v.county].filter(Boolean);
        layoutOn(box, i18n('🏘 Le village du jour'), () => [where.join(', '), plural(v.persons, '{n} personne de la famille', '{n} personnes de la famille'), span, plural(v.events, '{n} événement', '{n} événements')].filter(Boolean));
        box.innerHTML = `<div class="wn2-card"><p class="wn2-big">${esc(v.name)}${v.county ? ` <small class="muted">(${esc(v.county)})</small>` : ''}</p>
            <p><b>${esc(plural(v.persons, '{n} personne de la famille', '{n} personnes de la famille'))}</b>${span ? ` · ${esc(span)}` : ''}</p>
            <ul class="wn2-chips"><li>📅 ${esc(plural(v.events, '{n} événement', '{n} événements'))}</li>${v.census ? `<li>🏠 ${esc(plural(v.census, '{n} recensement', '{n} recensements'))}</li>` : ''}${v.places > 1 ? `<li>📍 ${esc(plural(v.places, '{n} lieu', '{n} lieux'))}</li>` : ''}</ul>
            <div class="wn2-actions"><button type="button" class="button small" data-wn2-village="${esc(v.key)}">↗ ${esc(i18n('Fiche du village'))}</button>${all.length > 1 ? reroll() : ''}</div>
            ${all.length > 1 ? `<p class="muted wn2-note">${esc(i18n('Une commune chaque jour parmi {n}.', {n: nf(all.length)}))}</p>` : ''}</div>`;
        bindReroll(box, w, again); bindCommon(box);
        box.querySelector('[data-wn2-village]')?.addEventListener('click', e => { const st = A().state; st.hVillage = e.currentTarget.dataset.wn2Village; st.listType = 'villages'; A().setModule('listes'); });
    }, layoutBtn);
    ext.dashboardConfig.wn2_village = {
        html: w => { const c = vilCfg(w); return `<fieldset class="wn2-cfg"><legend>${esc(i18n('Le village du jour'))}</legend>
            <label>${esc(i18n('Seulement les communes où ont vécu au moins'))}<select data-wn2c="min">${[1, 2, 5, 10, 20].map(n => `<option value="${n}" ${Number(c.min) === n ? 'selected' : ''}>${esc(plural(n, '{n} personne', '{n} personnes'))}</option>`).join('')}</select></label>
            <span class="pc muted">${esc(i18n('✓ les grands villages de la famille d’abord · ✗ les hameaux d’un seul acte ne passent plus'))}</span></fieldset>`; },
        read: ed => ({min: Number(ed.querySelector('[data-wn2c=min]')?.value) || 1}),
    };

    /* ═════════ ✍️ La signature du jour ═════════ */
    /** la zone encadrée de l'image (en % de l'image), sans la déformer : la boîte prend la forme de la zone quand l'image est chargée */
    const crop = it => `<div class="wn2-sig" data-wn2-sig style="aspect-ratio:4/1"><img src="media/${encodeURIComponent(it.filename)}" alt="${esc(i18n('Signature de {name}', {name: it.person?.name || ''}))}" loading="lazy"
        style="left:${-it.x / it.w * 100}%;top:${-it.y / it.h * 100}%;width:${100 / it.w * 100}%;height:${100 / it.h * 100}%"></div>`;
    ext.dashboard.wn2_signature = widget('wn2_signature', '✍️ La signature du jour', async (box, w, again) => {
        const r = await wapi('signature', {skip: skipOf(w)}), it = r.item;
        if (!it) { box.innerHTML = empty(i18n('Aucune signature relevée pour l’instant.'), {icon: '✍️', hint: i18n('Ouvre l’image d’un acte et clique « ＋ Identifier une signature ».'), action: {label: i18n('✍️ Les signatures'), attrs: 'data-wn2-list="signatures"'}}); bindCommon(box); return; }
        box.innerHTML = `${crop(it)}<p class="wn2-line">${personBtn(it.person)}</p>
            ${it.act || it.date_text ? `<p class="muted">${esc([it.act, it.date_text, it.ref].filter(Boolean).join(' · '))}</p>` : ''}
            <div class="wn2-actions"><button type="button" class="button small" data-wn2-act>🖼 ${esc(i18n('L’acte'))}</button><button type="button" class="button small secondary" data-wn2-list="signatures">✍️ ${esc(i18n('Toutes les signatures'))}</button>${r.total > 1 ? reroll() : ''}</div>`;
        const img = box.querySelector('[data-wn2-sig] img');
        img?.addEventListener('load', () => { const k = (it.w * img.naturalWidth) / Math.max(1, it.h * img.naturalHeight); if (k > 0 && Number.isFinite(k)) img.parentElement.style.aspectRatio = String(Math.max(1.2, Math.min(8, k))); });
        bindReroll(box, w, again); bindCommon(box);
        box.querySelector('[data-wn2-act]').addEventListener('click', () => A().openLightbox?.([{id: it.media_id, filename: it.filename, thumbnail: it.filename, media_type: 'image', title: it.act}], 0, true));
    });

    /* ═════════ 💌 Une lettre de famille au hasard ═════════ */
    const LET = [['corr', '✉️', 'Les lettres, cartes et télégrammes des médias'], ['mois', '💌', 'Les lettres du mois gardées (Lettres de famille)']];
    const letCfg = w => { const k = w?.config?.kinds; return Array.isArray(k) && k.length ? k : LET.map(x => x[0]); };
    const CTYPE = {lettre: ['✉️', 'Lettre'], carte_postale: ['📮', 'Carte postale'], telegramme: ['📠', 'Télégramme'], carte_voeux: ['🎉', 'Carte de vœux'], faire_part: ['📜', 'Faire-part'], autre: ['✉️', 'Correspondance']};
    ext.dashboard.wn2_lettre = widget('wn2_lettre', '💌 Une lettre de famille', async (box, w, again) => {
        const kinds = letCfg(w), r = await wapi('lettre', {kinds: kinds.join(','), skip: skipOf(w)}), L = r.letter;
        if (!L) { box.innerHTML = empty(i18n('Aucune lettre de famille pour l’instant.'), {icon: '💌', hint: i18n('Une lettre ancienne : dans un média, choisis « Correspondance ». Une lettre du mois : ✨ Trésors → 💌 Lettre de famille → 💾 Garder.'), action: {label: i18n('💌 Les lettres de famille'), attrs: 'data-wn2-list="family_letters"'}}); bindCommon(box); return; }
        let head, who = '', act = '';
        if (L.kind === 'mois') {
            head = `<p class="wn2-line"><span aria-hidden="true">💌</span> <b>${esc(L.title || i18n('Lettre de famille'))}</b></p><p class="muted">${esc([L.month, L.number ? i18n('n° {n}', {n: L.number}) : ''].filter(Boolean).join(' · '))}</p>`;
            act = `<button type="button" class="button small" data-wn2-list="family_letters">💌 ${esc(i18n('Les lettres de famille'))}</button>`;
        } else {
            const [ic, lab] = CTYPE[L.type] || (String(L.type).startsWith('custom:') ? ['✉️', String(L.type).slice(7)] : CTYPE.autre);
            head = `<p class="wn2-line"><span aria-hidden="true">${ic}</span> <b>${esc(L.title || i18n(lab))}</b></p><p class="muted">${esc([L.date_text, i18n(lab)].filter(Boolean).join(' · '))}</p>`;
            const a = (L.people || []).map(p => personBtn({...p, by: null, dy: null})).join(', '), b = (L.correspondents || []).map(c => (c.id ? personBtn({id: c.id, name: c.name}) : esc(c.name))).join(', ');
            who = a || b ? `<p class="wn2-line">${a || esc(i18n('Quelqu’un de la famille'))}${b ? ` <span aria-hidden="true">↔</span> ${b}` : ''}</p>` : '';
            act = `<button type="button" class="button small" data-wn2-read>📄 ${esc(i18n('Lire la lettre'))}</button>`;
        }
        layoutOn(box, i18n('💌 Une lettre de famille'), () => [box.querySelector('.wn2-line b')?.textContent || '', box.querySelector('.muted')?.textContent || '', L.lines ? `« ${L.lines}… »` : ''].filter(Boolean));
        box.innerHTML = `<article class="wn2-card">${head}${who}${L.lines ? `<blockquote class="wn2-quote">« ${esc(L.lines)}${L.lines.length >= 250 ? '…' : ''} »</blockquote>` : ''}
            <div class="wn2-actions">${act}${r.total > 1 ? reroll() : ''}</div></article>`;
        bindReroll(box, w, again); bindCommon(box);
        box.querySelector('[data-wn2-read]')?.addEventListener('click', () => A().openLightbox?.([{id: L.id, filename: L.filename, thumbnail: L.thumbnail, media_type: L.media_type, title: L.title}], 0, true));
    }, layoutBtn);
    ext.dashboardConfig.wn2_lettre = {
        html: w => { const on = letCfg(w); return `<fieldset class="wn2-cfg"><legend>${esc(i18n('Quelles lettres'))}</legend>${LET.map(([k, ic, t]) => `<label class="checkbox-line"><input type="checkbox" data-wn2c-let value="${k}" ${on.includes(k) ? 'checked' : ''}> ${ic} ${esc(i18n(t))}</label>`).join('')}
            <span class="pc muted">${esc(i18n('Les lettres du mois nomment les vivants : jamais en consultation.'))}</span></fieldset>`; },
        read: ed => { const v = [...ed.querySelectorAll('[data-wn2c-let]:checked')].map(x => x.value); return {kinds: v.length ? v : LET.map(x => x[0])}; },
    };

    /* ═════════ 🏠 Une maison de famille ═════════ */
    ext.dashboard.wn2_maison = widget('wn2_maison', '🏠 Une maison de famille', async (box, w, again) => {
        const r = await wapi('maison', {skip: skipOf(w)}), h = r.house;
        if (!h) { box.innerHTML = empty(i18n('Aucune maison de famille pour l’instant.'), {icon: '🏠', hint: i18n('Dessine le plan d’une maison dans Listes → 🏠 Maisons de famille.'), action: {label: i18n('🏠 Maisons de famille'), attrs: 'data-wn2-list="houses"'}}); bindCommon(box); return; }
        const span = h.from || h.to ? i18n('de {a} à {b}', {a: h.from ?? '?', b: h.to ?? '?'}) : '';
        box.innerHTML = `<article class="wn2-house">${h.thumb ? `<button type="button" class="wn2-thumb" data-wn2-house="${h.id}" title="${esc(i18n('Ouvrir le plan'))}"><img src="${esc(h.thumb)}" alt="${esc(i18n('Le plan de {name}', {name: h.name}))}"></button>` : '<span class="wn2-thumb wn2-ico" aria-hidden="true">🏠</span>'}
            <div class="wn2-house-txt"><p class="wn2-line"><b>${esc(h.name || i18n('Maison de famille'))}</b></p>
            <p class="muted">${esc([h.place, h.period].filter(Boolean).join(' · ') || i18n('Lieu à préciser'))}</p>
            <p>${esc([plural(h.floors, '{n} étage', '{n} étages'), plural(h.rooms, '{n} pièce', '{n} pièces')].join(' · '))}</p>
            ${h.people.length ? `<p class="wn2-line">${esc(plural(h.people_count, '{n} habitant', '{n} habitants'))}${span ? ` · ${esc(span)}` : ''} : ${h.people.map(p => personBtn(p)).join(', ')}${h.people_count > h.people.length ? ' …' : ''}</p>` : `<p class="muted">${esc(i18n('Personne n’y est encore rattaché.'))}</p>`}</div></article>
            <div class="wn2-actions">${ro() ? '' : `<button type="button" class="button small" data-wn2-house="${h.id}">🏠 ${esc(i18n('Ouvrir la maison'))}</button>`}<button type="button" class="button small secondary" data-wn2-list="houses">${esc(i18n('Toutes les maisons'))}</button>${r.total > 1 ? reroll() : ''}</div>`;
        bindReroll(box, w, again); bindCommon(box);
        box.querySelectorAll('[data-wn2-house]').forEach(b => b.addEventListener('click', () => (ro() || !ext.openHouse ? openList('houses') : ext.openHouse({id: h.id}))));
    });

    /* ═════════ ⛪ Un édifice de la famille ═════════ */
    ext.dashboard.wn2_edifice = widget('wn2_edifice', '⛪ Un édifice de la famille', async (box, w, again) => {
        const r = await wapi('edifice', {skip: skipOf(w)}), s = r.site;
        if (!s) { box.innerHTML = empty(i18n('Aucune fiche d’édifice pour l’instant.'), {icon: '⛪', hint: i18n('Sur la fiche d’un village : « 🏰⛪ Les édifices de la commune » → « ＋ Faire une fiche ».'), action: {label: i18n('🏘 Fiche d’un village'), attrs: 'data-wn2-list="villages"'}}); bindCommon(box); return; }
        const built = s.built_from || s.built_to ? [s.built_from, s.built_to].filter(Boolean).join(' – ') : '';
        layoutOn(box, i18n('⛪ Un édifice de la famille'), () => [`${i18n(s.kind_label, {ctx: 'édifice'})} · ${s.name}`, [s.commune, s.county].filter(Boolean).join(', '), ...s.acts.map(a => `${a.label} : ${a.n}`)]);
        box.innerHTML = `<div class="wn2-card"><p class="muted">${esc(i18n(s.kind_label, {ctx: 'édifice'}))}${built ? ` · ${esc(built)}` : ''}</p><p class="wn2-big">${esc(s.name)}</p>
            <p>📍 ${esc([s.commune, s.county].filter(Boolean).join(', ') || i18n('Commune à préciser'))}${s.patron_saint ? ` · ${esc(i18n('saint patron : {s}', {s: s.patron_saint}))}` : ''}</p>
            ${s.acts.length ? `<ul class="wn2-chips">${s.acts.map(a => `<li><b>${nf(a.n)}</b> ${esc(a.label)}</li>`).join('')}</ul>` : `${window.LCNDA_APP.empty(i18n('Aucun acte de la famille relié à cet édifice pour l’instant.'))}`}
            ${s.people ? `<p class="muted">${esc(plural(s.people, '{n} personne notée (seigneur, curé…)', '{n} personnes notées (seigneurs, curés…)'))}</p>` : ''}
            <div class="wn2-actions"><button type="button" class="button small" data-wn2-site>↗ ${esc(i18n('La fiche de l’édifice'))}</button>${r.total > 1 ? reroll() : ''}</div></div>`;
        bindReroll(box, w, again); bindCommon(box);
        box.querySelector('[data-wn2-site]').addEventListener('click', () => ext.ficheEdifice?.open ? ext.ficheEdifice.open(s.id) : openList('villages'));
    }, layoutBtn);

    /* ═════════ 🛠 Le métier d'un ancêtre ═════════ */
    ext.dashboard.wn2_metier = widget('wn2_metier', '🛠 Le métier d’un ancêtre', async (box, w, again) => {
        const r = await wapi('metier'), all = (r.trades || []).filter(t => t.people > 0).sort((a, b) => String(a.key).localeCompare(String(b.key)));
        const t = pick(all, 'metier', w);
        if (!t) { box.innerHTML = empty(i18n('Aucun métier noté dans l’arbre pour l’instant.'), {icon: '🛠', hint: i18n('Note le métier sur la fiche (Identité → Métier), dans un événement « Profession » ou un recensement.'), action: {label: i18n('🛠 Métiers anciens'), attrs: 'data-wn2-list="old_trades"'}}); bindCommon(box); return; }
        const dom = (r.domains || {})[t.domain], domLabel = typeof dom === 'string' ? dom : dom?.label || '';
        layoutOn(box, i18n('🛠 Le métier d’un ancêtre'), () => [t.name, t.desc, plural(t.people, '{n} personne de la famille', '{n} personnes de la famille')].filter(Boolean));
        box.innerHTML = `<div class="wn2-card"><p class="wn2-big">${esc(t.name)}${t.fem ? ` <small class="muted">/ ${esc(t.fem)}</small>` : ''}</p>
            ${domLabel ? `<p class="muted">${esc(domLabel)}</p>` : ''}<p>${esc(t.desc || '')}</p>
            <p><b>${esc(plural(t.people, '{n} personne de la famille', '{n} personnes de la famille'))}</b></p>
            ${(t.variants || []).length ? `<p class="muted wn2-note">${esc(i18n('Aussi écrit : {list}', {list: t.variants.slice(0, 5).join(', ')}))}</p>` : ''}
            <div class="wn2-actions"><button type="button" class="button small" data-wn2-trade>↗ ${esc(i18n('La fiche du métier'))}</button>${all.length > 1 ? reroll() : ''}</div>
            ${r.credit || r.licence ? `<p class="muted wn2-note">${esc([i18n('Dictionnaire des métiers anciens'), r.licence].filter(Boolean).join(' · '))}</p>` : ''}</div>`;
        bindReroll(box, w, again); bindCommon(box);
        box.querySelector('[data-wn2-trade]').addEventListener('click', () => (ext.oldTrade?.open ? ext.oldTrade.open(t.name, {key: t.key}) : openList('old_trades')));
    }, layoutBtn);

    /* ═════════ 🎨 Une œuvre de la famille ═════════ */
    ext.dashboard.wn2_oeuvre = widget('wn2_oeuvre', '🎨 Une œuvre de la famille', async (box, w, again) => {
        const r = await wapi('oeuvre', {skip: skipOf(w)}), it = r.item;
        if (!it) { box.innerHTML = empty(i18n('Aucune création notée pour l’instant.'), {icon: '🎨', hint: i18n('Un tableau, un morceau, un livre, une recette… : sur la page d’une personne, ou dans Listes → 🎨 Créations et carrières.'), action: {label: i18n('🎨 Tout ce qui a été créé ou vécu'), attrs: 'data-wn2-list="creations_all"'}}); bindCommon(box); return; }
        box.innerHTML = `<article class="wn2-house">${it.thumb ? `<button type="button" class="wn2-thumb" data-wn2-item><img src="${esc(it.thumb)}" alt=""></button>` : `<span class="wn2-thumb wn2-ico" aria-hidden="true">${esc(it.icon || '🎨')}</span>`}
            <div class="wn2-house-txt"><p class="muted">${esc(it.kind_label)}</p><p class="wn2-line"><b>${esc(it.title)}</b></p>
            <p class="muted">${esc([it.date_text || it.year, it.place].filter(Boolean).join(' · '))}</p>${it.owner ? `<p>${personBtn(it.owner)}</p>` : ''}</div></article>
            <div class="wn2-actions"><button type="button" class="button small" data-wn2-item>↗ ${esc(i18n('Ouvrir la fiche'))}</button><button type="button" class="button small secondary" data-wn2-list="creations_all">${esc(i18n('Tout ce qui a été créé'))}</button>${r.total > 1 ? reroll() : ''}</div>`;
        bindReroll(box, w, again); bindCommon(box);
        box.querySelectorAll('[data-wn2-item]').forEach(b => b.addEventListener('click', () => { const art = window.LCNDA_ART; if (art?.openItem) art.openItem(it.id); else if (ext.artistCatalog?.openItem) ext.artistCatalog.openItem(it.id); else openList('creations_all'); }));
    });

    /* ═════════ 🧑‍🤝‍🧑 Le cousin du jour ═════════ */
    const COUS = [['cousin', 'Cousins germains et plus loin'], ['issu', 'Cousins issus de germains et plus loin'], ['all', 'Toute la parenté (oncles, neveux…)']];
    const cousCfg = w => ({min: 'cousin', ...(w?.config || {})});
    ext.dashboard.wn2_cousin = widget('wn2_cousin', '🧑‍🤝‍🧑 Le cousin du jour', async (box, w, again) => {
        const c = cousCfg(w), r = await wapi('cousin', {min: c.min, skip: skipOf(w)}), p = r.person;
        if (!r.root) { box.innerHTML = empty(i18n('Choisis d’abord la personne de départ (toi) dans l’arbre.'), {icon: '🧑‍🤝‍🧑'}); return; }
        if (!p) { box.innerHTML = empty(r.all ? i18n('Personne d’aussi éloigné : choisis « Toute la parenté » avec le crayon ✎.') : i18n('Aucun cousin dans l’arbre pour l’instant : il faut des frères et sœurs de tes ancêtres et leurs descendants.'), {icon: '🧑‍🤝‍🧑'}); return; }
        const sentence = i18n('{label} de {root}', {label: r.label, root: r.root.name});
        layoutOn(box, i18n('🧑‍🤝‍🧑 Le cousin du jour'), () => [`${p.name} ${life(p)}`.trim(), sentence, r.via ? i18n('par {name}', {name: r.via.name}) : '', r.common.length ? i18n('Ancêtre commun : {names}', {names: r.common.map(x => x.name).join(' & ')}) : ''].filter(Boolean));
        box.innerHTML = `<div class="wn2-card"><p class="wn2-big"><button type="button" class="link-button" data-wn2-person="${p.id}">${esc(p.name)}</button></p>${life(p) ? `<p class="muted">${esc(life(p))}</p>` : ''}
            <p class="wn2-kin">${esc(sentence.charAt(0).toUpperCase() + sentence.slice(1))}${r.via ? `, ${esc(i18n('par {name}', {name: r.via.name}))}` : ''}.</p>
            ${r.common.length ? `<p class="muted">${esc(i18n('Ancêtre commun :'))} ${r.common.map(x => personBtn(x)).join(' & ')}</p>` : ''}
            <div class="wn2-actions"><button type="button" class="button small" data-wn2-compare>⚖️ ${esc(i18n('Comparer'))}</button>${r.total > 1 ? reroll() : ''}</div>
            ${r.total > 1 ? `<p class="muted wn2-note">${esc(i18n('Un cousin chaque jour parmi {n}.', {n: nf(r.total)}))}</p>` : ''}</div>`;
        bindReroll(box, w, again); bindCommon(box);
        box.querySelector('[data-wn2-compare]').addEventListener('click', () => { const st = A().state; st.comparison = {left: r.root.id, right: p.id, leftName: r.root.name, rightName: p.name, query: '', extra: []}; st.comparisonMode = 'personnes'; A().persistUiState?.(); A().setModule('comparaison'); });
    }, layoutBtn);
    ext.dashboardConfig.wn2_cousin = {
        html: w => { const c = cousCfg(w); return `<fieldset class="wn2-cfg"><legend>${esc(i18n('Le cousin du jour'))}</legend>${COUS.map(([k, t]) => `<label class="checkbox-line"><input type="radio" name="wn2c-cous" data-wn2c-cous value="${k}" ${c.min === k ? 'checked' : ''}> ${esc(i18n(t))}</label>`).join('')}
            <span class="pc muted">${esc(i18n('Le lien est compté depuis la personne de départ de l’arbre.'))}</span></fieldset>`; },
        read: ed => ({min: ed.querySelector('[data-wn2c-cous]:checked')?.value || 'cousin'}),
    };

    /* ═════════ 🌍 Ce jour-là dans l'histoire ═════════ */
    const mdOf = iso => String(iso).slice(5, 10);
    /** les jours dans l'année : écart entre deux « MM-JJ », de 0 à 182 */
    const dayGap = (a, b) => { const n = s => { const [m, d] = s.split('-').map(Number); return Math.round((Date.UTC(2001, m - 1, d) - Date.UTC(2001, 0, 1)) / 864e5); }; const x = Math.abs(n(a) - n(b)); return Math.min(x, 365 - x); };
    ext.dashboard.wn2_histoire = widget('wn2_histoire', '🌍 Ce jour-là dans l’histoire', async (box, w, again) => {
        const L8 = ext.lot8MondeVillage;
        const go = '<button type="button" class="button small secondary" data-wn2-data>🌍 ' + esc(i18n('Grands événements et dates')) + '</button>';
        if (!L8?.load) { box.innerHTML = empty(i18n('Les données « Grands événements et dates » ne sont pas là.'), {icon: '🌍'}) + `<div class="wn2-actions">${go}</div>`; bindData(box); return; }
        if (L8.settings && L8.settings().dates === false) { box.innerHTML = empty(i18n('Les jours célèbres sont éteints dans Réglages → 🎡 Le monde du village.'), {icon: '🌍'}) + `<div class="wn2-actions"><button type="button" class="button small" data-wn2-l8set>⚙️ ${esc(i18n('Les rallumer'))}</button></div>`; box.querySelector('[data-wn2-l8set]').addEventListener('click', () => L8.openSettings?.()); return; }
        const D = await L8.load('dates').catch(() => null), rows = (D?.rows || []).filter(x => /^\d{4}-\d\d-\d\d$/.test(x.d) && x.ev);
        if (!rows.length) { box.innerHTML = empty(i18n('Les données « Grands événements et dates » ne sont pas installées.'), {icon: '🌍', hint: i18n('Elles viennent avec l’app : Listes → Données → 🌍 Grands événements et dates.')}) + `<div class="wn2-actions">${go}</div>`; bindData(box); return; }
        const md = mdOf(todayIso());
        const sorted = rows.map(x => ({...x, gap: dayGap(mdOf(x.d), md)})).sort((a, b) => a.gap - b.gap || a.d.localeCompare(b.d));
        const same = sorted.filter(x => x.gap === 0), list = same.length ? same : sorted;
        const x = list[skipOf(w) % list.length], y = Number(x.d.slice(0, 4));
        const what = x.w === 'debut' ? i18n('{t} (le début)', {t: x.ev.title}) : x.w === 'fin' ? i18n('{t} (la fin)', {t: x.ev.title}) : x.ev.title;
        const fam = await wapi('vivaient', {year: y}).catch(() => null);
        const famTxt = fam ? (fam.count ? plural(fam.count, '{n} personne de la famille vivait alors', '{n} personnes de la famille vivaient alors') : i18n('Personne de la famille n’est daté de ce temps-là.')) : '';
        layoutOn(box, i18n('🌍 Ce jour-là dans l’histoire'), () => [`${longDate(x.d)} : ${what}`, x.ev.desc || '', famTxt].filter(Boolean));
        box.innerHTML = `<div class="wn2-card">${same.length ? '' : `<p class="muted">${esc(i18n('Rien de connu un {day} : le plus proche.', {day: dayMonth(todayIso())}))}</p>`}
            <p class="wn2-big">${esc(longDate(x.d))}</p><p class="wn2-line"><b>${esc(what)}</b></p>${x.ev.desc ? `<p>${esc(x.ev.desc)}</p>` : ''}
            ${fam ? `<p class="wn2-fam">👪 ${esc(famTxt)}${fam.people?.length ? ` : ${fam.people.map(p => `${personBtn({...p, by: null, dy: null})}${p.age != null ? ` <small class="muted">(${esc(i18n('{n} ans', {n: String(p.age)}))})</small>` : ''}`).join(', ')}${fam.count > fam.people.length ? ' …' : ''}` : ''}</p>` : ''}
            <div class="wn2-actions">${go}${list.length > 1 ? reroll() : ''}</div>
            <p class="muted wn2-note">${esc(i18n('Source : « Le monde autour » et Wikidata (CC0), données livrées avec l’app.'))}${fam?.count && kiosk() ? ' ' + esc(i18n('🔒 Mode consultation : sans les vivants.')) : ''}</p></div>`;
        bindReroll(box, w, again); bindCommon(box); bindData(box);
    }, layoutBtn);
    function bindData(box) { box.querySelector('[data-wn2-data]')?.addEventListener('click', () => { const st = A().state; if (ext.lists?.world_events) { st.listType = 'world_events'; A().setModule('listes'); } else { st.listType = 'donnees'; A().setModule('listes'); } }); }

    /* ═════════ 🌾 Ce mois-ci, autrefois ═════════ */
    ext.dashboard.wn2_mois = widget('wn2_mois', '🌾 Ce mois-ci, autrefois', async box => {
        const Z = ext.L28d, T = ext.tresors?.T;
        if (!Z?.almanac || !T?.tree) { box.innerHTML = empty(i18n('« 📔 L’almanach de l’année » n’est pas disponible ici.'), {icon: '🌾'}); return; }
        const now = new Date(), m = now.getMonth() + 1, y = now.getFullYear();
        const tr = await T.tree(), D = await Z.almanac(T, tr, y, 0), M = D.months?.[m - 1];
        if (!M) { box.innerHTML = empty(i18n('Rien pour ce mois dans l’almanach.'), {icon: '🌾'}); return; }
        const monthWord = new Date(2000, m - 1, 1).toLocaleDateString('fr-FR', {month: 'long'}).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
        const fold = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
        const [FE, FO] = await Promise.all([Z.data('tm-fetes.json.gz'), D.FO ? Promise.resolve(D.FO) : Z.data('l8c-foires.json.gz?v=1')]);
        const rowsOf = f => (f?.rows || []).map(r => (Array.isArray(r) ? Object.fromEntries((f.keys || f.fields || []).map((k, i) => [k, r[i]])) : r));
        const fetes = rowsOf(FE).filter(r => r.day && new RegExp(`\\b${monthWord}\\b`).test(fold(r.day))).slice(0, 4);
        const foires = rowsOf(FO).filter(r => r.sentence && new RegExp(`(mois d['e] ?|en |de )${monthWord}\\b`).test(fold(r.sentence))).slice(0, 4);
        layoutOn(box, i18n('🌾 Ce mois-ci, autrefois'), () => [M.label, M.work, M.season, M.dicton?.text ? `« ${M.dicton.text} »` : '', ...fetes.map(f => `${f.n} (${f.day})`), ...foires.map(f => f.n)].filter(Boolean));
        box.innerHTML = `<div class="wn2-card"><p class="wn2-big">${esc(M.label)}</p>
            <p class="wn2-row"><span aria-hidden="true">🌾</span><span><b>${esc(i18n('Les travaux'))}</b> · ${esc(M.work)}</span></p>
            ${M.season ? `<p class="wn2-row"><span aria-hidden="true">🌗</span><span>${esc(M.season)}</span></p>` : ''}
            ${M.dicton?.text ? `<blockquote class="wn2-quote">« ${esc(M.dicton.text)} »${M.dicton.day ? ` <small class="muted">— ${esc(M.dicton.day)}</small>` : ''}</blockquote>` : ''}
            ${fetes.length ? `<p class="wn2-row"><span aria-hidden="true">🎉</span><span><b>${esc(i18n('Les fêtes'))}</b> · ${esc(fetes.map(f => `${f.n} (${f.day}${f.where ? ', ' + f.where : ''})`).join(' ; '))}</span></p>` : ''}
            ${foires.length ? `<p class="wn2-row"><span aria-hidden="true">🐄</span><span><b>${esc(i18n('Les foires'))}</b> · ${esc(foires.map(f => f.commune ? `${f.n} (${f.commune})` : f.n).join(' ; '))}</span></p>` : ''}
            <div class="wn2-actions"><button type="button" class="button small" data-wn2-alma>📔 ${esc(i18n('L’almanach de l’année'))}</button></div>
            <p class="muted wn2-note">${esc(i18n('D’après « 📔 L’almanach de l’année » (Trésors) : les dictons de Wikipédia (CC BY-SA), les fêtes et les foires de Wikidata (CC0), livrés avec l’app.'))}</p></div>`;
        box.querySelector('[data-wn2-alma]').addEventListener('click', () => ext.tresors?.open?.('almanach-annee'));
    }, layoutBtn);

    /* ═════════ 🪦 Sépultures à visiter ═════════ */
    const DAYS = [7, 15, 30, 60, 90];
    const sepCfg = w => ({days: 30, ...(w?.config || {})});
    const inDays = n => (n === 0 ? i18n('aujourd’hui') : n === 1 ? i18n('demain') : i18n('dans {n} jours', {n: nf(n)}));
    ext.dashboard.wn2_sepultures = widget('wn2_sepultures', '🪦 Sépultures à visiter', async (box, w) => {
        const c = sepCfg(w), r = await wapi('sepultures', {days: c.days});
        const map = '<button type="button" class="button small secondary" data-wn2-map>🗺 ' + esc(i18n('La carte des sépultures')) + '</button>';
        if (!r.total) { box.innerHTML = empty(i18n('Aucune sépulture notée pour l’instant.'), {icon: '🪦', hint: i18n('Sur la page d’une personne, bloc « Sépulture » : le cimetière, l’emplacement, les photos de la tombe.')}); return; }
        const tous = r.toussaint <= r.days, graves = tous ? r.all : r.soon;
        setSmall(box, graves.length ? `(${nf(graves.length)})` : '');
        const line = g => {
            const ann = g.people.filter(p => p.anniversary && p.anniversary.days <= r.days).sort((a, b) => a.anniversary.days - b.anniversary.days);
            return `<li class="wn2-grave"><p class="wn2-line"><b>${esc(g.cemetery || i18n('Cimetière'))}</b>${g.city ? ` · ${esc(g.city)}` : ''}${g.plan ? ` <small class="muted">(${esc(g.plan)})</small>` : ''}</p>
                <p>${g.people.map(p => personBtn(p)).join(', ')}</p>
                ${ann.map(p => `<p class="wn2-ann">🕯 ${esc(i18n('{name} : {n} ans de sa mort, {when}', {name: p.name, n: nf(p.anniversary.years), when: inDays(p.anniversary.days)}))}</p>`).join('')}</li>`;
        };
        layoutOn(box, i18n('🪦 Sépultures à visiter'), () => [tous ? i18n('Toussaint {when}', {when: inDays(r.toussaint)}) : '', ...graves.map(g => `${g.cemetery}${g.city ? ', ' + g.city : ''} : ${g.people.map(p => p.name).join(', ')}`)].filter(Boolean));
        box.innerHTML = `${tous ? `<p class="wn2-big">🕯 ${esc(i18n('Toussaint {when}', {when: inDays(r.toussaint)}))}</p>` : ''}
            ${graves.length ? `<ul class="wn2-graves">${graves.slice(0, Math.max(1, Number(w.limit) || 6)).map(line).join('')}</ul>` : empty(i18n('Ni Toussaint ni anniversaire de décès dans les {n} prochains jours (Toussaint {when}).', {n: r.days, when: inDays(r.toussaint)}), {icon: '🪦'})}
            <div class="wn2-actions">${map}</div>${kiosk() ? `<p class="muted wn2-note">${esc(i18n('🔒 Mode consultation : sans les vivants.'))}</p>` : ''}`;
        bindCommon(box);
        box.querySelector('[data-wn2-map]').addEventListener('click', () => { const st = A().state; st.mapMode = 'cemetery'; A().persistUiState?.(); A().setModule('carte'); });
    }, layoutBtn);
    ext.dashboardConfig.wn2_sepultures = {
        html: w => { const c = sepCfg(w); return `<fieldset class="wn2-cfg"><legend>${esc(i18n('Sépultures à visiter'))}</legend>
            <label>${esc(i18n('Prévenir à l’avance de'))}<select data-wn2c="days">${DAYS.map(n => `<option value="${n}" ${Number(c.days) === n ? 'selected' : ''}>${esc(plural(n, '{n} jour', '{n} jours'))}</option>`).join('')}</select></label>
            <span class="pc muted">${esc(i18n('✓ le temps de prévoir la visite · ✗ plus la durée est longue, plus la liste l’est aussi'))}</span></fieldset>`; },
        read: ed => ({days: Number(ed.querySelector('[data-wn2c=days]')?.value) || 30}),
    };

    /* ═════════ 📚 À lire, à voir ═════════ */
    const FAM = {revue: 'Revue', livre: 'Livre', doc: 'Documentaire', podcast: 'Podcast'};
    ext.dashboard.wn2_lire = widget('wn2_lire', '📚 À lire, à voir', async (box, w) => {
        if (kiosk()) { box.innerHTML = lock(i18n('Pas en consultation ni pour un invité : c’est ta liste à toi.')); return; }
        const r = await wapi('lire', {limit: Math.max(1, Math.min(20, Number(w.limit) || 5))}), items = r.items || [];
        setSmall(box, r.total ? `(${nf(r.total)})` : '');
        if (!items.length) { box.innerHTML = empty(r.all ? i18n('Tout est lu et vu : bravo !') : i18n('Aucun livre, aucune revue ni aucun documentaire dans ta liste pour l’instant.'), {icon: '📚', action: {label: i18n('📚 Revues, livres et documentaires'), attrs: 'data-wn2-list="periodicals"'}}); bindCommon(box); return; }
        const name = it => [it.periodical, it.number ? i18n('n° {n}', {n: it.number}) : '', it.title].filter(Boolean).join(' · ') || i18n('Sans titre');
        const [first, ...rest] = items;
        box.innerHTML = `<div class="wn2-card"><p class="muted">${esc(first.icon)} ${esc(i18n(FAM[first.family] || 'Revue'))}${first.have ? '' : ` · ${esc(i18n('à trouver'))}`}</p>
            <p class="wn2-line"><button type="button" class="link-button wn2-strong" data-wn2-issue="${first.id}">${esc(name(first))}</button></p>
            <p class="muted">${esc([first.creators, first.date_text, first.priority ? '🔥'.repeat(Math.min(3, first.priority)) : ''].filter(Boolean).join(' · '))}</p>
            ${rest.length ? `<p class="muted">${esc(i18n('Ensuite :'))}</p><ul class="wn2-list">${rest.map(it => `<li><span aria-hidden="true">${esc(it.icon)}</span> <button type="button" class="link-button" data-wn2-issue="${it.id}">${esc(name(it))}</button></li>`).join('')}</ul>` : ''}
            <div class="wn2-actions"><button type="button" class="button small secondary" data-wn2-list="periodicals">📚 ${esc(i18n('Toute la liste'))}</button></div></div>`;
        bindCommon(box);
        box.querySelectorAll('[data-wn2-issue]').forEach(b => b.addEventListener('click', () => (ext.openPeriodicalIssue ? ext.openPeriodicalIssue(Number(b.dataset.wn2Issue)) : openList('periodicals'))));
    });

    /* ═════════ au catalogue des widgets ═════════ */
    const WIDGETS = [
        ['wn2_village', '🏘 Le village du jour', '6', 0, 'places', 'Une commune de ton arbre chaque jour : combien de personnes de la famille y ont vécu, de quand à quand ; ↗ la fiche du village, ↻ pour une autre.'],
        ['wn2_signature', '✍️ La signature du jour', '6', 0, 'treasures', 'La signature d’un ancêtre, prise dans tes signatures relevées, avec l’acte où elle se trouve ; ↻ pour une autre.'],
        ['wn2_lettre', '💌 Une lettre de famille au hasard', '6', 0, 'treasures', 'Une lettre ancienne de tes médias (qui écrit à qui, la date, les premières lignes) ou une lettre du mois gardée.'],
        ['wn2_maison', '🏠 Une maison de famille', '6', 0, 'treasures', 'Une de tes Maisons de famille : le plan, le lieu, les époques, qui y a vécu.'],
        ['wn2_edifice', '⛪ Un édifice de la famille', '6', 0, 'places', 'Une église, une chapelle, un château de tes Fiches des édifices, et les actes de la famille qui s’y sont passés.'],
        ['wn2_metier', '🛠 Le métier d’un ancêtre', '6', 0, 'family', 'Un métier de ton arbre et ce qu’il voulait dire, d’après les Métiers anciens ; ↻ pour un autre.'],
        ['wn2_oeuvre', '🎨 Une œuvre de la famille', '6', 0, 'treasures', 'Une création au hasard : un tableau, un morceau, un livre, une recette… (Tout ce qui a été créé ou vécu).'],
        ['wn2_cousin', '🧑‍🤝‍🧑 Le cousin du jour', '6', 0, 'family', 'Une personne éloignée de ton arbre et votre lien de parenté, en une phrase ; ⚖️ Comparer ouvre le lien entre vous deux.'],
        ['wn2_histoire', '🌍 Ce jour-là dans l’histoire', '6', 0, 'dates', 'Un grand événement de ce jour (Grands événements et dates) et qui de la famille vivait alors.'],
        ['wn2_mois', '🌾 Ce mois-ci, autrefois', '6', 0, 'dates', 'Les travaux, la saison, le dicton, les fêtes et les foires de ce mois, d’après « L’almanach de l’année ».'],
        ['wn2_sepultures', '🪦 Sépultures à visiter', '6', 6, 'dates', 'Les tombes notées, avec la Toussaint ou un anniversaire de décès qui approche ; la durée se règle avec le crayon ✎.'],
        ['wn2_lire', '📚 À lire, à voir', '6', 5, 'tools', 'Le prochain livre, la prochaine revue ou le prochain documentaire de ta liste « Revues, livres et documentaires ». Jamais en consultation.']];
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
    ext.widgetsNouveaux2 = {WIDGETS, hash, dayGap}; // pour les essais (tests/test-widgets-nouveaux2.js)
})();
