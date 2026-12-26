/* LCNDA — 🧩 Dix nouveaux widgets du tableau de bord (maquette docs/design/widgets-partout.html, section 7 ; style
 * assets/css/widgets-nouveaux.css ; textes assets/i18n/src/widgets-nouveaux.tsv ; serveur en lecture seule : lib/widgets_nouveaux.php,
 * GET api.php?action=widgets_nouveaux&w=…). Chacun reprend une fonction qui existe déjà, rien n'est recopié ni inventé :
 *  🏆 wn_records   Records de la famille : l'arbre des Trésors (ext.tresors.T.tree, tresor_tree) et les records déjà calculés par
 *                  « 🏆 Les records de la famille » (ext.L21b.records : la plus longue vie, le plus jeune marié), plus la plus grande
 *                  fratrie, le plus âgé au mariage et le plus grand écart d'âge dans un couple ; « vérifier » ouvre la fiche.
 *  🔤 wn_nom_jour  Le nom de famille du jour : les regroupements de Listes → 🔤 Noms de famille (lp_fold_name), un nom par jour (↻ un autre).
 *  📍 wn_pres      Ancêtres près d'ici : un lieu du sélecteur de lieux (ou « ma commune » : ta ville de 📮 Mes courriers), un rayon ;
 *                  les naissances, mariages et décès de « Tout autour d'un lieu » (al_data), du plus proche au plus loin.
 *  🎞 wn_souvenir  Un son, une vidéo ou un document au hasard (comme « Image au hasard ») ; lecture seulement sur un clic.
 *  🧾 wn_journal   Les dernières entrées du 🗓 Journal des recherches (GET research_journal) ; « ＋ Noter » = « ＋ Nouveau dépouillement ».
 *  🎉 wn_cousinade La prochaine cousinade (lib/cousinade.php : réponses ; cousinade_plan : tâches) ; jamais en consultation.
 *  💶 wn_budget    Le Budget de recherche du mois (table research_budget, par catégorie) ; le « prévu » est un réglage du widget.
 *  📦 wn_colis     Les colis : à envoyer (le brouillon de app-colis.js), envoyés et reçus (colis_carnet), arrivés (colis_inbox) ;
 *                  jamais pour un invité ni en consultation.
 *  ⏳ wn_rebours   Le compte à rebours du bureau (heritage-desk-widgets.js : même date, localStorage « genealogie-desk-countdown »,
 *                  ext.deskWidgets.toIso pour lire la date tapée), ou une date à lui.
 *  📖 wn_livre     Mon livre de famille (Atelier de mise en page, layout_documents) : pages faites, chapitres vides, cadres sans photo.
 * Les fiches confidentielles n'y sont jamais ; en consultation et pour un invité, ni les vivants (le serveur les retire).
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
    const kiosk = () => !!(document.body?.classList.contains('is-kiosk') || window.LCNDA_GUEST);
    const ro = () => kiosk() || document.documentElement.classList.contains('base-readonly');
    const wapi = (w, q = {}) => A().api('widgets_nouveaux', {w, ...q});
    const loc = () => { try { return window.LCNDA_I18N?.intlLocale?.() || 'fr-FR'; } catch (_) { return 'fr-FR'; } };
    const nf = n => Number(n || 0).toLocaleString(loc());
    const money = (n, cur = 'EUR') => { try { return Number(n || 0).toLocaleString(loc(), {style: 'currency', currency: cur || 'EUR', maximumFractionDigits: 2}); } catch (_) { return `${nf(n)} €`; } };
    const todayIso = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
    const plural = (n, one, many) => i18n(n > 1 ? many : one, {n: nf(n)});
    const empty = (text, o = {}) => (A().empty ? A().empty(text, o) : `<p class="muted">${esc(text)}</p>`);
    const openPerson = id => { if (!id) return; if (A().openPersonById) A().openPersonById(Number(id)); else { A().state.currentPersonId = Number(id); A().setModule('personnes'); } };
    const lock = text => `<p class="wn-lock">🔒 ${esc(text)}</p>`;
    const toLayout = (title, lines) => (ext.i36a?.toLayout ? ext.i36a.toLayout(title, null, lines) : A().toast?.(i18n('L’atelier de mise en page n’est pas disponible ici.'), 'error'));
    const layoutBtn = '<button type="button" class="button small secondary" data-wn-layout title="' + esc(i18n('📐 Améliorer dans l’atelier de mise en page')) + '">📐</button>';

    /* ═════════ le cadre commun : la carte tout de suite, le contenu quand les données arrivent ═════════ */
    const setSmall = (box, text) => { const h = box.closest('.card')?.querySelector('.card-title h3'); if (!h) return; let c = h.querySelector('small'); if (!c) { c = document.createElement('small'); h.append(' ', c); } c.textContent = text; };
    const widget = (key, title, fill, actions = '') => ({render: (index, w, span) => {
        const id = 'wn-' + Math.random().toString(36).slice(2, 9);
        setTimeout(() => { const box = document.getElementById(id); if (!box || box.dataset.on) return; box.dataset.on = '1'; run(box, w); }, 0);
        const run = async (box, wd) => { try { await fill(box, wd, () => run(box, wd)); } catch (e) { box.innerHTML = empty(e?.message || String(e), {icon: '⛔'}); } };
        return A().card(index, i18n(title), '', `<div class="wn-w" id="${id}" data-wn="${esc(key)}">${UI().skeleton ? UI().skeleton(3) : ''}</div>`, span, typeof actions === 'function' ? actions(w) : actions);
    }});
    /** un réglage changé dans le widget lui-même (↻ du nom du jour) est gardé dans le widget, comme le crayon ✎ */
    function saveCfg(widget, patch) {
        Object.assign(widget.config = widget.config || {}, patch);
        if (ro()) return;
        try { const s = A().dashboardBlockSettings(), w = (s.widgets || []).find(x => x.id === widget.id); if (w) { w.config = {...(w.config || {}), ...patch}; A().saveDashboardBlockSettings(s); } } catch (_) {}
    }
    const layoutOn = (box, title, lines) => { const b = box.closest('.card')?.querySelector('[data-wn-layout]'); if (b && !b.dataset.on) { b.dataset.on = '1'; b.addEventListener('click', () => toLayout(title, lines())); } };

    /* ═════════ 🏆 Records de la famille ═════════ */
    const REC = [['life', '🎂', 'La plus longue vie'], ['siblings', '👨‍👩‍👧‍👦', 'La plus grande fratrie'], ['young', '🌱', 'Le plus jeune marié ou la plus jeune mariée'],
        ['old', '🕰', 'Le plus âgé ou la plus âgée au mariage'], ['gap', '↔', 'Le plus grand écart d’âge dans un couple']];
    const recCfg = w => { const on = w?.config?.records; return Array.isArray(on) && on.length ? on : REC.map(r => r[0]); };
    function records(T, tr) {
        const safe = ext.L21?.safe || (p => !!p && !p.living && !p.priv && !p.sh);
        const name = p => T.name(p), life = p => T.life(p);
        const out = {};
        const old = ext.L21b?.records ? ext.L21b.records(T, tr) : []; // 🏆 les records des Trésors (heritage-tresors-lot21b.js)
        const doyen = old.find(r => r.k === 'doyen'), jeune = old.find(r => r.k === 'jeune');
        if (doyen) out.life = {value: doyen.value, who: doyen.who, text: `${name(doyen.who[0])} · ${life(doyen.who[0])}`};
        else { let b = null; tr.people.filter(safe).forEach(p => { if (p.by && p.dy && (!b || p.dy - p.by > b.v)) b = {p, v: p.dy - p.by}; }); if (b) out.life = {value: i18n('{n} ans', {n: String(b.v)}), who: [b.p], text: `${name(b.p)} · ${life(b.p)}`}; }
        if (jeune) out.young = {value: jeune.value, who: jeune.who, text: name(jeune.who[0])};
        let sib = null; tr.families.forEach(f => { const n = (f.children || []).length, ps = [f.a, f.b].map(id => tr.byId.get(id)).filter(safe); if (n > 1 && ps.length && (!sib || n > sib.n)) sib = {n, ps}; });
        if (sib) out.siblings = {value: plural(sib.n, '{n} enfant', '{n} enfants'), who: sib.ps, text: i18n('Les enfants de {names}', {names: T.and(sib.ps.map(name))})};
        let older = null, gap = null;
        tr.families.forEach(f => {
            const a = tr.byId.get(f.a), b = tr.byId.get(f.b);
            if (f.my) [a, b].filter(q => safe(q) && q.by && f.my - q.by >= 12 && f.my - q.by < 100).forEach(q => { if (!older || f.my - q.by > older.v) older = {p: q, v: f.my - q.by, y: f.my}; });
            if (safe(a) && safe(b) && a.by && b.by) { const v = Math.abs(a.by - b.by); if (v > 0 && v < 70 && (!gap || v > gap.v)) gap = {a, b, v}; }
        });
        if (!out.young) { let y = null; tr.families.forEach(f => { if (!f.my) return; [f.a, f.b].map(id => tr.byId.get(id)).filter(q => safe(q) && q.by && f.my - q.by > 10).forEach(q => { if (!y || f.my - q.by < y.v) y = {p: q, v: f.my - q.by}; }); }); if (y) out.young = {value: i18n('{n} ans', {n: String(y.v)}), who: [y.p], text: name(y.p)}; }
        if (older) out.old = {value: i18n('{n} ans', {n: String(older.v)}), who: [older.p], text: `${name(older.p)} · ${older.y}`};
        if (gap) out.gap = {value: i18n('{n} ans', {n: String(gap.v)}), who: [gap.a, gap.b], text: `${name(gap.a)} (${gap.a.by}) & ${name(gap.b)} (${gap.b.by})`};
        return out;
    }
    ext.dashboard.wn_records = widget('wn_records', '🏆 Records de la famille', async (box, w) => {
        const T = ext.tresors?.T;
        if (!T?.tree) { box.innerHTML = empty(i18n('Les records ne sont pas disponibles ici.'), {icon: '🏆'}); return; }
        const tr = await T.tree(), got = records(T, tr), on = recCfg(w);
        const rows = REC.filter(([k]) => on.includes(k) && got[k]);
        layoutOn(box, i18n('🏆 Records de la famille'), () => rows.map(([k, , t]) => `${i18n(t)} : ${got[k].value} — ${got[k].text}`));
        box.innerHTML = rows.length ? `<ul class="wn-rec">${rows.map(([k, ic, t]) => `<li class="wn-rec-row" data-wn-rec="${k}"><span class="wn-rec-ico" aria-hidden="true">${ic}</span>
                <span class="wn-rec-txt"><small class="muted">${esc(i18n(t))}</small><b>${esc(got[k].value)}</b><span>${esc(got[k].text)}</span></span>
                <span class="wn-rec-go">${got[k].who.map(p => `<button type="button" class="link-button" data-wn-person="${Number(p.id)}" title="${esc(i18n('Ouvrir la fiche de {name}', {name: T.name(p)}))}">↗ ${esc(got[k].who.length > 1 ? i18n('vérifier : {name}', {name: p.first || T.name(p)}) : i18n('vérifier'))}</button>`).join(' ')}</span></li>`).join('')}</ul>
            <p class="muted wn-note">${esc(i18n('D’après les dates des fiches, sans les vivants ni les fiches confidentielles : un record faux vient souvent d’une date fausse.'))}</p>`
            : empty(i18n('Pas encore assez de dates dans l’arbre pour des records.'), {icon: '🏆', hint: i18n('Il faut des naissances, des décès et des mariages datés.')});
        box.addEventListener('click', e => { const b = e.target.closest('[data-wn-person]'); if (b) openPerson(b.dataset.wnPerson); });
    }, layoutBtn);
    ext.dashboardConfig.wn_records = {
        html: w => { const on = recCfg(w); return `<fieldset class="wn-cfg"><legend>${esc(i18n('Les records à montrer'))}</legend>${REC.map(([k, ic, t]) => `<label class="checkbox-line"><input type="checkbox" data-wnc-rec value="${k}" ${on.includes(k) ? 'checked' : ''}> ${ic} ${esc(i18n(t))}</label>`).join('')}</fieldset>`; },
        read: ed => { const v = [...ed.querySelectorAll('[data-wnc-rec]:checked')].map(x => x.value); return {records: v.length ? v : REC.map(r => r[0])}; },
    };

    /* ═════════ 🔤 Le nom de famille du jour ═════════ */
    const nomCfg = w => ({min: 2, exclude: '', skip: 0, skipDay: '', ...(w?.config || {})});
    ext.dashboard.wn_nom_jour = widget('wn_nom_jour', '🔤 Le nom de famille du jour', async (box, w, again) => {
        const c = nomCfg(w), day = todayIso(), skip = c.skipDay === day ? Number(c.skip) || 0 : 0;
        const r = await wapi('nom', {day, skip, min: c.min, ex: c.exclude});
        const n = r.name;
        if (!n) {
            box.innerHTML = empty(r.all ? i18n('Aucun nom ne convient : baisse le nombre de porteurs ou retire des noms exclus (crayon ✎).') : i18n('Aucun nom de famille dans l’arbre pour l’instant.'), {icon: '🔤'});
            return;
        }
        const span = n.from || n.to ? `${n.from ?? '?'} – ${n.to ?? '?'}` : '';
        const other = [...(n.spellings || []), ...(n.variants || [])];
        layoutOn(box, i18n('🔤 Le nom de famille du jour'), () => [n.name, plural(n.count, '{n} personne', '{n} personnes'), (n.places || []).join(', '), span, other.length ? i18n('Variantes : {list}', {list: other.join(', ')}) : ''].filter(Boolean));
        box.innerHTML = `<div class="wn-nom"><p class="wn-nom-big">${esc(n.name)}</p>
            <p class="wn-nom-line"><b>${esc(plural(n.count, '{n} personne', '{n} personnes'))}</b>${span ? ` · ${esc(span)}` : ''}</p>
            ${(n.places || []).length ? `<p class="wn-nom-line">📍 ${esc(n.places.join(', '))}</p>` : ''}
            ${other.length ? `<p class="wn-nom-line muted">${esc(i18n('Variantes : {list}', {list: other.join(', ')}))}</p>` : ''}
            <div class="wn-actions"><button type="button" class="button small secondary" data-wn-reroll title="${esc(i18n('Un autre nom pour aujourd’hui'))}">↻ ${esc(i18n('Un autre'))}</button>
            <button type="button" class="button small secondary" data-wn-names>🔤 ${esc(i18n('Tous les noms'))}</button></div>
            ${r.total > 1 ? `<p class="muted wn-note">${esc(i18n('Un nom chaque jour parmi {n}.', {n: nf(r.total)}))}</p>` : ''}</div>`;
        box.querySelector('[data-wn-reroll]').addEventListener('click', () => { saveCfg(w, {skipDay: day, skip: skip + 1}); box.innerHTML = UI().skeleton ? UI().skeleton(2) : ''; again(); });
        box.querySelector('[data-wn-names]').addEventListener('click', () => { A().state.listType = 'surnames_list'; A().setModule('listes'); });
    }, layoutBtn);
    ext.dashboardConfig.wn_nom_jour = {
        html: w => { const c = nomCfg(w); return `<fieldset class="wn-cfg"><legend>${esc(i18n('Le nom de famille du jour'))}</legend>
            <label>${esc(i18n('Seulement les noms portés par au moins'))}<select data-wnc="min">${[1, 2, 3, 5, 10].map(n => `<option value="${n}" ${Number(c.min) === n ? 'selected' : ''}>${esc(plural(n, '{n} personne', '{n} personnes'))}</option>`).join('')}</select></label>
            <span class="pc muted">${esc(i18n('✓ les grands noms d’abord · ✗ les petites branches ne passent plus'))}</span>
            <label>${esc(i18n('Noms à ne jamais montrer (séparés par des virgules)'))}<input type="text" data-wnc="exclude" maxlength="1000" value="${esc(c.exclude)}" placeholder="MAZAUD, DURAND"></label></fieldset>`; },
        read: ed => ({min: Number(ed.querySelector('[data-wnc=min]')?.value) || 1, exclude: String(ed.querySelector('[data-wnc=exclude]')?.value || '').slice(0, 1000)}),
    };

    /* ═════════ 📍 Ancêtres près d'ici ═════════ */
    const KM = [5, 10, 20, 30, 50, 100];
    const presCfg = w => ({place: 0, placeName: '', mine: false, km: 20, ...(w?.config || {})});
    /** « ma commune » : ta ville réglée dans 📮 Mes courriers (heritage-courriers-actes.js) */
    const myCity = () => { try { const v = JSON.parse(localStorage.getItem('genealogie-courriers-lettres') || '{}'); return String(v?.sender?.city || '').trim().slice(0, 120); } catch (_) { return ''; } };
    const KIND_IC = {births: '👶', marriages: '💍', deaths: '✝'};
    const kmTxt = k => `${k < 10 ? String(Math.round(k * 10) / 10).replace('.', ',') : nf(Math.round(k))} km`;
    ext.dashboard.wn_pres = widget('wn_pres', '📍 Ancêtres près d’ici', async (box, w) => {
        const c = presCfg(w), city = c.mine ? myCity() : '';
        if (!c.place && !city) { box.innerHTML = empty(c.mine ? i18n('Ta commune n’est pas connue : écris ta ville dans 📮 Demander l’acte → ⚙️, ou choisis un lieu avec le crayon ✎.') : i18n('Choisis un lieu et un rayon avec le crayon ✎ (ou « ma commune »).'), {icon: '📍'}); return; }
        const r = await wapi('pres', c.place && !c.mine ? {place_id: c.place, km: c.km} : {city, km: c.km});
        const where = r.center?.name || city || c.placeName;
        setSmall(box, r.total ? `(${nf(r.people || 0)})` : '');
        const note = `<p class="muted wn-note">${esc(i18n('Seulement les lieux placés sur la carte.'))}${r.unplaced ? ' ' + esc(plural(r.unplaced, '{n} lieu de l’arbre n’a pas encore de coordonnées.', '{n} lieux de l’arbre n’ont pas encore de coordonnées.')) : ''}</p>`;
        if (r.reason === 'city_unknown') { box.innerHTML = empty(i18n('« {city} » n’est pas un lieu placé sur la carte dans ta généalogie.', {city}), {icon: '📍', hint: i18n('Choisis un lieu avec le crayon ✎.')}); return; }
        if (r.reason === 'no_coords') { box.innerHTML = empty(i18n('{place} n’est pas encore placé sur la carte : ajoute ses coordonnées dans Listes → Lieux.', {place: where}), {icon: '📍'}); return; }
        const items = r.items || [], limit = Math.max(1, Number(w.limit) || 8);
        layoutOn(box, i18n('Autour de {place}, {km} km', {place: where, km: c.km}), () => items.slice(0, 60).map(it => `${KIND_IC[it.k] || '•'} ${it.t}${it.y ? ' · ' + it.y : ''} · ${it.pl} · ${kmTxt(it.km)}`));
        box.innerHTML = `<p class="wn-pres-head"><b>${esc(i18n('Autour de {place}, {km} km', {place: where, km: c.km}))}</b>${r.total ? ` · ${esc(plural(r.people || 0, '{n} personne', '{n} personnes'))}` : ''}</p>`
            + (items.length ? `<ul class="wn-pres">${items.slice(0, limit).map(it => `<li class="wn-pres-row"><span aria-hidden="true">${KIND_IC[it.k] || '•'}</span>
                <span class="wn-pres-txt"><button type="button" class="link-button" data-wn-person="${Number(it.p)}">${esc(it.t)}</button> <small class="muted">${esc([it.y, it.pl].filter(Boolean).join(' · '))}</small></span>
                <span class="wn-km">${esc(kmTxt(it.km))}</span></li>`).join('')}</ul>${items.length > limit ? `<p class="muted wn-note">${esc(plural(items.length - limit, '… et {n} autre plus loin.', '… et {n} autres plus loin.'))}</p>` : ''}`
                : empty(i18n('Personne de la famille n’est né, ne s’est marié ni n’est mort à moins de {km} km de {place}.', {km: c.km, place: where}), {icon: '📍'}))
            + note + (r.kiosk ? `<p class="muted wn-note">${esc(i18n('🔒 Mode consultation : sans les vivants.'))}</p>` : '');
        box.addEventListener('click', e => { const b = e.target.closest('[data-wn-person]'); if (b) openPerson(b.dataset.wnPerson); });
    }, layoutBtn);
    ext.dashboardConfig.wn_pres = {
        html: w => { const c = presCfg(w), city = myCity();
            return `<fieldset class="wn-cfg"><legend>${esc(i18n('Ancêtres près d’ici'))}</legend>
                <div data-wnc-place><span class="pk-lab">${esc(i18n('Le lieu'))}</span>${P().pickerField?.({name: 'wnc_place', hiddenName: false, kind: 'place', value: c.place ? {id: Number(c.place), title: c.placeName || ''} : null}) || ''}
                <input type="hidden" data-wnc="place" value="${Number(c.place) || ''}"><input type="hidden" data-wnc="placeName" value="${esc(c.placeName || '')}"></div>
                <label class="checkbox-line"><input type="checkbox" data-wnc="mine" ${c.mine ? 'checked' : ''} ${city ? '' : 'disabled'}> ${esc(city ? i18n('Ma commune : {city}', {city}) : i18n('Ma commune (pas encore connue : 📮 Demander l’acte → ⚙️ Ta ville)'))}</label>
                <label>${esc(i18n('Rayon'))}<select data-wnc="km">${KM.map(k => `<option value="${k}" ${Number(c.km) === k ? 'selected' : ''}>${k} km</option>`).join('')}</select></label>
                <span class="pc muted">${esc(i18n('✓ prépare une sortie sur le terrain · ✗ seulement les lieux placés sur la carte'))}</span></fieldset>`; },
        read: ed => ({place: Number(ed.querySelector('[data-wnc=place]')?.value) || 0, placeName: ed.querySelector('[data-wnc=placeName]')?.value || '', mine: !!ed.querySelector('[data-wnc=mine]')?.checked, km: Number(ed.querySelector('[data-wnc=km]')?.value) || 20}),
    };
    document.addEventListener('picker-change', e => { const box = e.target.closest?.('[data-wnc-place]'); if (!box) return; const it = e.detail?.item; box.querySelector('[data-wnc=place]').value = it && !it.free ? Number(it.id) || '' : ''; box.querySelector('[data-wnc=placeName]').value = it && !it.free ? it.title || '' : ''; });

    /* ═════════ 🎞 Un souvenir au hasard : son, vidéo ou document ═════════ */
    const SOUV = [['audio', '🎧', 'Les sons'], ['video', '🎬', 'Les vidéos'], ['document', '📄', 'Les documents']];
    const souvCfg = w => { const k = w?.config?.kinds; return Array.isArray(k) && k.length ? k : SOUV.map(s => s[0]); };
    const dur = s => (s ? `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')}` : '');
    ext.dashboard.wn_souvenir = widget('wn_souvenir', '🎞 Un souvenir au hasard', async (box, w, again) => {
        const kinds = souvCfg(w), r = await wapi('souvenir', {kinds: kinds.join(','), seed: Math.floor(Math.random() * 1e9) + 1}), m = r.media;
        if (!m) { box.innerHTML = empty(i18n('Aucun son, aucune vidéo ni aucun document dans tes médias pour l’instant.'), {icon: '🎞', hint: i18n('Ajoute-les dans Listes → Médias, Audios ou Vidéos.')}); return; }
        const ic = {audio: '🎧', video: '🎬', document: '📄'}[m.kind] || '📄';
        const play = m.kind === 'audio' ? i18n('▶ Écouter') : m.kind === 'video' ? i18n('▶ Regarder') : i18n('📄 Ouvrir');
        box.innerHTML = `<article class="wn-souv"><p class="wn-souv-title"><span aria-hidden="true">${ic}</span> <b>${esc(m.title)}</b></p>
            <p class="muted">${esc([m.date_text, dur(m.duration), m.person].filter(Boolean).join(' · '))}</p>${m.description ? `<p class="wn-souv-desc">${esc(m.description)}</p>` : ''}
            <div class="wn-souv-player" data-wn-player></div>
            <div class="wn-actions"><button type="button" class="button small" data-wn-play>${esc(play)}</button><button type="button" class="button small secondary" data-wn-reroll>↻ ${esc(i18n('Un autre'))}</button>
            ${m.person_id ? `<button type="button" class="button small secondary" data-wn-person="${Number(m.person_id)}">↗ ${esc(i18n('La fiche'))}</button>` : ''}</div></article>`;
        box.onclick = e => { // onclick (pas addEventListener) : ↻ redessine dans la même boîte, un seul écouteur à la fois (sinon ↻ relançait 2, 4, 8… lectures et ▶ jouait aussi les souvenirs d'avant)
            if (e.target.closest('[data-wn-reroll]')) { box.innerHTML = UI().skeleton ? UI().skeleton(2) : ''; again(); return; }
            const pb = e.target.closest('[data-wn-person]'); if (pb) { openPerson(pb.dataset.wnPerson); return; }
            if (!e.target.closest('[data-wn-play]')) return;
            const src = `media/${encodeURIComponent(m.filename)}`, host = box.querySelector('[data-wn-player]');
            if (m.kind === 'audio' || m.kind === 'video') { // la lecture ne démarre que sur ce clic
                host.innerHTML = ''; const el = document.createElement(m.kind); el.controls = true; el.preload = 'metadata'; el.src = src; el.className = 'wn-media'; host.appendChild(el); el.play?.().catch(() => {});
            } else if (A().openLightbox) A().openLightbox([{...m}], 0, true);
            else window.open(src, '_blank', 'noopener');
        };
    });
    ext.dashboardConfig.wn_souvenir = {
        html: w => { const on = souvCfg(w); return `<fieldset class="wn-cfg"><legend>${esc(i18n('Quelles sortes de souvenirs'))}</legend>${SOUV.map(([k, ic, t]) => `<label class="checkbox-line"><input type="checkbox" data-wnc-kind value="${k}" ${on.includes(k) ? 'checked' : ''}> ${ic} ${esc(i18n(t))}</label>`).join('')}</fieldset>`; },
        read: ed => { const v = [...ed.querySelectorAll('[data-wnc-kind]:checked')].map(x => x.value); return {kinds: v.length ? v : SOUV.map(s => s[0])}; },
    };

    /* ═════════ 🧾 Journal des recherches : dernières notes ═════════ */
    ext.dashboard.wn_journal = widget('wn_journal', '🧾 Journal des recherches', async box => {
        const r = await A().api('research_journal', {limit: 5}), rows = (r.rows || []).slice(0, 5), J = ext.journal || {};
        setSmall(box, r.total ? `(${nf(r.total)})` : '');
        const add = ro() ? '' : `<div class="wn-actions"><button type="button" class="button small" data-rj-new-digest>＋ ${esc(i18n('Noter'))}</button></div>`;
        box.innerHTML = (rows.length ? `<ul class="wn-jr">${rows.map(x => `<li class="wn-jr-row"><span aria-hidden="true">${(J.KINDS?.[x.kind] || ['•'])[0]}</span>
                <span class="wn-jr-txt"><button type="button" class="link-button" data-rj-open="${esc(JSON.stringify(x.open || {}))}">${esc(x.title || i18n('Sans titre'))}</button>
                <small class="muted">${esc([x.cote, x.service, J.whenShort ? J.whenShort(x.date) : String(x.date || '').slice(0, 10)].filter(Boolean).join(' · '))}</small></span>
                <span>${x.result && J.badge ? J.badge(x.result) : ''}</span></li>`).join('')}</ul>`
            : empty(i18n('Rien de noté dans le Journal des recherches pour l’instant.'), {icon: '🧾', hint: i18n('Tes dépouillements, visites d’archives, pistes et battues s’afficheront ici.')})) + add;
    });

    /* ═════════ 🎉 Prochaine cousinade ═════════ */
    const MONTHS = ['janv', 'fevr', 'mars', 'avr', 'mai', 'juin', 'juil', 'aout', 'sept', 'oct', 'nov', 'dec'];
    /** la date d'un texte libre (« samedi 14 juillet 2027 », « 14/07/2027 », « 2027-07-14 ») : celle du widget de bureau d'abord */
    function dateOf(text) {
        const raw = String(text || '').trim(); if (!raw) return '';
        const D = ext.deskWidgets?.toIso; if (D) { const v = D(raw); if (v) return v; }
        const s = raw.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
        let m, y, mo, d;
        if ((m = /(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s))) [y, mo, d] = [+m[1], +m[2], +m[3]];
        else if ((m = /(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/.exec(s))) [d, mo, y] = [+m[1], +m[2], +m[3]];
        else if ((m = /(1er|\d{1,2})\s+([a-z]+)\.?\s+(\d{4})/.exec(s))) { d = m[1] === '1er' ? 1 : +m[1]; mo = MONTHS.findIndex(x => m[2].startsWith(x.slice(0, m[2].startsWith('juil') ? 4 : 3))) + 1; y = +m[3]; } // 4 lettres pour « juil » : sur 3, juin passerait devant
        if (!y || !mo || !d) return '';
        const dt = new Date(y, mo - 1, d); return dt.getMonth() === mo - 1 && dt.getDate() === d ? `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}` : '';
    }
    const daysTo = iso => { const [y, m, d] = iso.split('-').map(Number), [a, b, c] = todayIso().split('-').map(Number); return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(a, b - 1, c)) / 864e5); };
    const longDate = iso => { try { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString(loc(), {day: 'numeric', month: 'long', year: 'numeric'}); } catch (_) { return iso; } };
    const countdownText = n => (n === 0 ? i18n('C’est aujourd’hui !') : n === 1 ? i18n('Demain') : n > 0 ? i18n('Dans {n} jours', {n: nf(n)}) : n === -1 ? i18n('C’était hier') : i18n('C’était il y a {n} jours', {n: nf(-n)}));
    ext.dashboard.wn_cousinade = widget('wn_cousinade', '🎉 Prochaine cousinade', async box => {
        if (kiosk()) { box.innerHTML = lock(i18n('Pas en consultation : une cousinade contient les adresses des vivants.')); return; }
        const r = await wapi('cousinade'), list = (r.items || []).map(c => ({...c, iso: dateOf(c.date_text)}));
        const today = todayIso(), next = list.filter(c => c.iso && c.iso >= today).sort((a, b) => a.iso.localeCompare(b.iso))[0] || list.find(c => !c.iso);
        if (!next) {
            box.innerHTML = empty(list.length ? i18n('Aucune cousinade à venir : la dernière est passée.') : i18n('Aucune cousinade en préparation.'), {icon: '🎉', action: {label: i18n('🎉 Organiser une cousinade'), attrs: 'data-wn-cous-open="0"'}});
        } else {
            const n = next.iso ? daysTo(next.iso) : null, t = next.tasks || {all: 0, left: 0, next: []};
            box.innerHTML = `<div class="wn-cous"><p class="wn-cous-title"><b>${esc(next.title || i18n('Cousinade'))}</b>${next.place_text ? ` <small class="muted">· ${esc(next.place_text)}</small>` : ''}</p>
                <p class="wn-big">${n !== null ? esc(countdownText(n)) : esc(i18n('Date pas encore fixée'))}</p>${next.iso ? `<p class="muted">${esc(longDate(next.iso))}</p>` : next.date_text ? `<p class="muted">${esc(next.date_text)}</p>` : ''}
                <ul class="wn-chips"><li>✓ ${esc(plural(next.yes, '{n} oui', '{n} oui'))}</li><li>⏳ ${esc(plural(next.waiting, '{n} sans réponse', '{n} sans réponse'))}</li><li>✉️ ${esc(plural(next.invited, '{n} invité', '{n} invités'))}</li>
                <li>✅ ${esc(t.all ? plural(t.left, '{n} tâche restante', '{n} tâches restantes') : i18n('Aucune tâche notée'))}</li></ul>
                ${t.next?.length ? `<ul class="wn-tasks">${t.next.map(x => `<li>☐ ${esc(x)}</li>`).join('')}</ul>` : ''}
                <div class="wn-actions"><button type="button" class="button small" data-wn-cous-open="${Number(next.id)}">↗ ${esc(i18n('Ouvrir la cousinade'))}</button></div></div>`;
        }
        box.addEventListener('click', e => { const b = e.target.closest('[data-wn-cous-open]'); if (b) ext.cousinade?.open ? ext.cousinade.open(Number(b.dataset.wnCousOpen) || 0) : (A().state.listType = 'cousinades', A().setModule('listes')); });
    });

    /* ═════════ 💶 Budget de recherche du mois ═════════ */
    const budCfg = w => ({planned: 0, ...(w?.config || {})});
    const monthName = ym => { try { const [y, m] = ym.split('-').map(Number); return new Date(y, m - 1, 1).toLocaleDateString(loc(), {month: 'long', year: 'numeric'}); } catch (_) { return ym; } };
    ext.dashboard.wn_budget = widget('wn_budget', '💶 Budget de recherche du mois', async (box, w) => {
        const c = budCfg(w), month = todayIso().slice(0, 7), r = await wapi('budget', {month}), cur = r.currency || 'EUR', planned = Math.max(0, Number(c.planned) || 0);
        const pct = planned ? Math.min(100, Math.round(r.total / planned * 100)) : 0, over = planned && r.total > planned;
        const head = `<p class="wn-big">${esc(planned ? i18n('{spent} sur {planned}', {spent: money(r.total, cur), planned: money(planned, cur)}) : money(r.total, cur))}</p>
            <p class="muted">${esc(monthName(month))}${planned ? '' : ' · ' + esc(i18n('prévu : pas encore réglé (crayon ✎)'))}</p>
            ${planned ? `<div class="wn-bar${over ? ' is-over' : ''}" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-label="${esc(i18n('Dépensé sur prévu'))}"><span style="width:${pct}%"></span></div>
            <p class="${over ? 'wn-warn' : 'muted'}">${esc(over ? i18n('Dépassé de {m}', {m: money(r.total - planned, cur)}) : i18n('Reste {m}', {m: money(planned - r.total, cur)}))}</p>` : ''}`;
        box.innerHTML = r.lines ? `${head}<ul class="wn-bud">${r.by.map(b => `<li><span>${esc(i18n(b.label))}</span><b>${esc(money(b.sum, cur))}</b></li>`).join('')}</ul>
                <div class="wn-actions"><button type="button" class="button small secondary" data-wn-budget>💶 ${esc(i18n('Le Budget de recherche'))}</button></div>`
            : `${planned ? head : ''}${empty(i18n('Aucune dépense notée en {month}.', {month: monthName(month)}), {icon: '💶', hint: r.all_lines ? '' : i18n('Note tes actes payants, abonnements et déplacements dans Listes → 💶 Budget de recherche.'), action: {label: i18n('💶 Le Budget de recherche'), attrs: 'data-wn-budget'}})}`;
        box.addEventListener('click', e => { if (e.target.closest('[data-wn-budget]')) { A().state.listType = 'research_budget'; A().setModule('listes'); } });
    });
    ext.dashboardConfig.wn_budget = {
        html: w => { const c = budCfg(w); return `<fieldset class="wn-cfg"><legend>${esc(i18n('Budget de recherche du mois'))}</legend>
            <label>${esc(i18n('Prévu chaque mois'))}<input type="number" min="0" step="1" data-wnc="planned" value="${Number(c.planned) || ''}" placeholder="60"></label>
            <span class="pc muted">${esc(i18n('✓ évite les mauvaises surprises · ✗ seulement si tu notes tes dépenses'))}</span></fieldset>`; },
        read: ed => ({planned: Math.max(0, Number(ed.querySelector('[data-wnc=planned]')?.value) || 0)}),
    };

    /* ═════════ 📦 Colis en cours ═════════ */
    const colisDraft = () => { try { const d = JSON.parse(localStorage.getItem('genealogie-colis') || '{}')?.draft; return d && Array.isArray(d.src) ? d.src.length + (Array.isArray(d.extras) ? d.extras.length : 0) : 0; } catch (_) { return 0; } };
    ext.dashboard.wn_colis = widget('wn_colis', '📦 Colis en cours', async box => {
        if (kiosk() || document.documentElement.classList.contains('base-readonly')) { box.innerHTML = lock(i18n('Pas en consultation ni pour un invité : les colis sont ton travail.')); return; }
        const [carnet, inbox] = await Promise.all([A().api('colis_carnet').catch(() => null), A().api('colis_inbox').catch(() => null)]);
        const draft = colisDraft(), st = carnet?.stats || {sent: 0, recv: 0}, arrived = Number(inbox?.new) || 0;
        const last = (carnet?.entries || []).filter(x => x.state !== 'undone').slice(0, 3);
        if (!draft && !st.sent && !st.recv && !arrived) { box.innerHTML = empty(i18n('Aucun colis préparé, envoyé ni reçu pour l’instant.'), {icon: '📦', hint: i18n('« 📦 Mettre dans un colis » se trouve dans le ⋯ d’un album, d’un recueil ou d’une fiche.'), action: {label: i18n('📦 Les colis'), attrs: 'data-wn-colis'}}); }
        else {
            box.innerHTML = `<ul class="wn-chips wn-colis-chips"><li><b>${nf(draft)}</b> ${esc(i18n(draft > 1 ? 'choses à envoyer' : 'chose à envoyer'))}</li><li><b>${nf(st.sent)}</b> ${esc(i18n(st.sent > 1 ? 'envoyés' : 'envoyé'))}</li><li><b>${nf(st.recv)}</b> ${esc(i18n(st.recv > 1 ? 'reçus' : 'reçu'))}</li>${arrived ? `<li class="is-new"><b>${nf(arrived)}</b> ${esc(i18n(arrived > 1 ? 'arrivés, pas encore ouverts' : 'arrivé, pas encore ouvert'))}</li>` : ''}</ul>
                ${last.length ? `<ul class="wn-colis">${last.map(x => `<li>${x.dir === 'sent' ? '📤' : '📥'} <span>${esc(x.peer || '—')}</span> <small class="muted">${esc(String(x.at || '').slice(0, 10))}${x.files ? ' · ' + esc(plural(x.files, '{n} fichier', '{n} fichiers')) : ''}</small></li>`).join('')}</ul>` : ''}
                <div class="wn-actions"><button type="button" class="button small" data-wn-colis>📦 ${esc(i18n('Ouvrir les colis'))}</button></div>`;
        }
        box.addEventListener('click', e => { if (e.target.closest('[data-wn-colis]')) ext.colis?.openPage ? ext.colis.openPage() : (A().state.maintenanceTab = 'colis', A().setModule('maintenance')); });
    });

    /* ═════════ ⏳ Compte à rebours (le même que celui du bureau) ═════════ */
    const CD_KEY = 'genealogie-desk-countdown'; // heritage-desk-widgets.js : la date réglée pour le widget de bureau
    const cdRead = () => { try { const o = JSON.parse(localStorage.getItem(CD_KEY) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (_) { return {}; } };
    const toIso = raw => (ext.deskWidgets?.toIso ? ext.deskWidgets.toIso(raw) : dateOf(raw));
    const reCfg = w => ({own: false, label: '', date: '', ...(w?.config || {})});
    const reWhat = w => { const c = reCfg(w); return c.own ? {label: c.label, date: toIso(c.date) || '', raw: c.date} : {label: cdRead().label || '', date: cdRead().date || '', raw: cdRead().date || ''}; };
    ext.dashboard.wn_rebours = widget('wn_rebours', '⏳ Compte à rebours', async (box, w) => {
        const c = reCfg(w), x = reWhat(w);
        if (!x.date) { box.innerHTML = empty(x.raw ? i18n('Je ne comprends pas cette date : écris par exemple « 14 juillet 2027 » ou « 14/07/2027 ».') : i18n('Aucune date réglée : choisis-la avec le crayon ✎.'), {icon: '⏳'}); return; }
        const n = daysTo(x.date);
        box.innerHTML = `<div class="wn-reb"><p class="wn-reb-label">${esc(x.label || i18n('Le grand jour'))}</p><p class="wn-big">${esc(countdownText(n))}</p><p class="muted">${esc(longDate(x.date))}</p>
            ${c.own ? '' : `<p class="muted wn-note">${esc(i18n('La même date que le compte à rebours du bureau.'))}</p>`}</div>`;
    });
    ext.dashboardConfig.wn_rebours = {
        html: w => { const c = reCfg(w), d = cdRead(), lab = c.own ? c.label : d.label || '', date = c.own ? c.date : d.date || '';
            return `<fieldset class="wn-cfg"><legend>${esc(i18n('Compte à rebours'))}</legend>
                <label class="checkbox-line"><input type="radio" name="wnc-own" data-wnc-own value="0" ${c.own ? '' : 'checked'}> ${esc(i18n('La même date que le widget du bureau'))} <small class="muted">${esc(i18n('✓ une seule date à tenir · ✗ changer l’une change l’autre'))}</small></label>
                <label class="checkbox-line"><input type="radio" name="wnc-own" data-wnc-own value="1" ${c.own ? 'checked' : ''}> ${esc(i18n('Une date à ce widget'))} <small class="muted">${esc(i18n('✓ plusieurs comptes à rebours · ✗ une date de plus à tenir'))}</small></label>
                <label>${esc(i18n('Quoi'))}<input type="text" data-wnc="label" maxlength="60" value="${esc(lab)}" placeholder="${esc(i18n('La cousinade'))}"></label>
                <label>${esc(i18n('Le'))}<input type="text" data-wnc="date" maxlength="40" value="${esc(date)}" placeholder="14/07/2027"></label></fieldset>`; },
        read: ed => {
            const own = ed.querySelector('[data-wnc-own]:checked')?.value === '1', label = String(ed.querySelector('[data-wnc=label]')?.value || '').trim().slice(0, 60), raw = String(ed.querySelector('[data-wnc=date]')?.value || '').trim().slice(0, 40);
            if (!own && !ro()) { const iso = toIso(raw); if (iso || !raw) { try { localStorage.setItem(CD_KEY, JSON.stringify({...cdRead(), label, date: iso})); } catch (_) {} } } // la date du bureau, comme sa fenêtre la garde
            return own ? {own: true, label, date: raw} : {own: false};
        },
    };

    /* ═════════ 📖 Mon livre de famille : où j'en suis ═════════ */
    const bookCfg = w => ({book: 0, ...(w?.config || {})});
    ext.dashboard.wn_livre = widget('wn_livre', '📖 Mon livre de famille', async (box, w) => {
        const r = await wapi('livre', {id: Number(bookCfg(w).book) || 0}), b = r.book;
        if (!b) { box.innerHTML = empty(i18n('Aucun livre de famille dans l’atelier de mise en page pour l’instant.'), {icon: '📖', action: ro() ? null : {label: i18n('📐 Ouvrir l’atelier de mise en page'), attrs: 'data-wn-studio'}}); }
        else {
            const pct = b.pages ? Math.round(b.pages_done / b.pages * 100) : 0;
            box.innerHTML = `<div class="wn-book"><p class="wn-cous-title"><b>${esc(b.name || i18n('Sans titre'))}</b></p>
                <p class="wn-big">${esc(plural(b.pages, '{n} page', '{n} pages'))}</p>
                <div class="wn-bar" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-label="${esc(i18n('Pages faites'))}"><span style="width:${pct}%"></span></div>
                <ul class="wn-chips"><li>✓ ${esc(plural(b.pages_done, '{n} page faite', '{n} pages faites'))}</li><li>${b.empty_count ? '⚠' : '✓'} ${esc(plural(b.empty_count, '{n} chapitre vide', '{n} chapitres vides'))}</li><li>${b.empty_frames ? '🖼' : '✓'} ${esc(plural(b.empty_frames, '{n} photo à trouver', '{n} photos à trouver'))}</li></ul>
                ${b.empty_count ? `<p class="muted wn-note">${esc(i18n('Chapitres vides : {list}', {list: b.empty_chapters.map(c => `${c.title} (p. ${c.page})`).join(', ')}))}</p>` : ''}
                ${b.empty_frames ? `<p class="muted wn-note">${esc(i18n('Cadres sans photo : pages {list}', {list: [...new Set(b.missing.map(m => m.page))].join(', ')}))}</p>` : ''}
                ${b.chapters ? '' : `<p class="muted wn-note">${esc(i18n('Aucun titre de chapitre (style « Chapitre ») dans ce livre.'))}</p>`}
                <div class="wn-actions">${ro() ? '' : `<button type="button" class="button small" data-wn-book="${Number(b.id)}">📐 ${esc(i18n('Ouvrir le livre'))}</button>`}</div></div>`;
        }
        box.addEventListener('click', e => { const o = e.target.closest('[data-wn-book]'); if (o) { ext.openLayoutDoc?.(Number(o.dataset.wnBook)).catch?.(err => A().toast(err.message, 'error')); return; } if (e.target.closest('[data-wn-studio]')) ext.openLayoutStudio?.(); });
    });
    ext.dashboardConfig.wn_livre = {
        html: w => { const c = bookCfg(w), id = 'wnc-book-' + Math.random().toString(36).slice(2, 8);
            setTimeout(async () => { const sel = document.getElementById(id); if (!sel) return; try { const r = await wapi('livre', {id: Number(c.book) || 0}); sel.innerHTML = `<option value="0">${esc(i18n('Le dernier modifié'))}</option>${(r.books || []).map(b => `<option value="${b.id}" ${Number(c.book) === b.id ? 'selected' : ''}>${esc(b.name || i18n('Sans titre'))}</option>`).join('')}`; } catch (_) {} }, 0);
            return `<fieldset class="wn-cfg"><legend>${esc(i18n('Mon livre de famille'))}</legend><label>${esc(i18n('Quel livre'))}<select data-wnc="book" id="${id}"><option value="${Number(c.book) || 0}">${esc(i18n('Le dernier modifié'))}</option></select></label></fieldset>`; },
        read: ed => ({book: Number(ed.querySelector('[data-wnc=book]')?.value) || 0}),
    };

    /* ═════════ au catalogue des widgets ═════════ */
    const WIDGETS = [
        ['wn_records', '🏆 Records de la famille', '6', 5, 'family', 'La plus longue vie, la plus grande fratrie, le plus jeune marié, le plus âgé au mariage, le plus grand écart d’âge dans un couple ; « vérifier » ouvre la fiche. Sans les vivants ni les fiches confidentielles.'],
        ['wn_nom_jour', '🔤 Le nom de famille du jour', '6', 0, 'family', 'Un nom de ton arbre chaque jour : combien le portent, où, de quand à quand, ses variantes ; ↻ pour un autre. Réglages : noms à exclure, nombre de porteurs.'],
        ['wn_pres', '📍 Ancêtres près d’ici', '6', 8, 'places', 'Un lieu (ou ta commune) et un rayon : ceux qui y sont nés, se sont mariés ou sont morts, du plus proche au plus loin. Seulement les lieux placés sur la carte.'],
        ['wn_souvenir', '🎞 Un souvenir au hasard', '6', 0, 'media', 'Comme « Image au hasard », pour tes sons, tes vidéos et tes documents ; la lecture ne démarre que sur un clic.'],
        ['wn_journal', '🧾 Journal des recherches : dernières notes', '6', 5, 'tools', 'Les 5 dernières entrées du Journal des recherches, et « ＋ Noter » sans quitter le tableau de bord.'],
        ['wn_cousinade', '🎉 Prochaine cousinade', '6', 0, 'dates', 'Le compte à rebours, les réponses reçues et les tâches qui restent, pris dans l’outil Cousinade. Jamais en consultation.'],
        ['wn_budget', '💶 Budget de recherche du mois', '6', 0, 'tools', 'Ce qui est dépensé ce mois-ci, par catégorie, depuis le Budget de recherche ; le prévu se règle avec le crayon ✎.'],
        ['wn_colis', '📦 Colis en cours', '6', 0, 'tools', 'Les colis à envoyer, envoyés et reçus. Jamais montré aux invités ni en consultation.'],
        ['wn_rebours', '⏳ Compte à rebours', '4', 0, 'dates', 'Les jours avant une date : la même que le compte à rebours du bureau, ou une date à lui.'],
        ['wn_livre', '📖 Mon livre de famille : où j’en suis', '6', 0, 'treasures', 'Les pages faites, les chapitres vides et les photos à trouver d’un livre de l’atelier de mise en page.']];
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
    ext.widgetsNouveaux = {WIDGETS, records, dateOf, myCity}; // pour les essais (tests/test-widgets-nouveaux.js)
})();
