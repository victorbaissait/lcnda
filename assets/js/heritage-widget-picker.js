/**
 * ＋ Choisir un widget : UNE fenêtre pour ajouter un widget, où que ce soit (maquette docs/design/widgets-partout.html, section 1).
 * Tableau de bord, pages de Mes onglets, Suivi des animaux, éditeur de Mes onglets, Atelier ; la fiche d'une personne, une enquête et le
 * bureau l'appellent aussi. Recherche, familles (puces), aperçu (le texte du « i » et, quand c'est simple, le vrai widget), « ＋ Ajouter ici ».
 *
 *   LCNDA_EXT.widgetPicker.open({where, title, recommended, allow, onPick, extra})
 *     where       : 'dashboard' | 'tab' | 'atelier' | 'person' | 'investigation' | 'desk'
 *     title       : « ＋ Choisir un widget · pour : <title> »
 *     recommended : types mis dans « ⭐ Conseillés ici », et en premier
 *     allow(type) : true si le widget marche ici (par défaut : tout). Une chaîne non vide = pas permis, avec cette raison.
 *     onPick(type): appelé avec le type choisi
 *     extra       : [{type, label, icon, info, family?, replaces?}] des sortes propres à cet endroit (les 9 de l'Atelier), en tête de liste ;
 *                   replaces : un type du tableau de bord à ne pas montrer en double (« donnees » remplace « donnees_widget »)
 *   LCNDA_EXT.widgetPicker.family(type) → 'famille' | 'dates' | 'lieux' | 'medias' | 'tresors' | 'animaux' | 'controle' | 'outils' | 'mine'
 *     (d'abord LCNDA_EXT.widgetFamilies[type] en anglais : family, dates, places, media, treasures, animals, check, tools ; puis la table ci-dessous ; sinon Outils)
 *   LCNDA_EXT.widgetPicker.types()      → [{type, label, icon, family, info}] dans l'ordre de « 🧩 Bibliothèque des widgets », sans les cachés
 *
 * Lecture seule (invités, mode consultation, base en lecture seule) : la fenêtre ne s'ouvre pas. Rien n'est écrit ici : c'est onPick qui ajoute.
 */
(() => {
    'use strict';
    const A = () => window.LCNDA_APP;
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? v[k] : m)));
    const esc = v => (A()?.escapeHtml ? A().escapeHtml(v ?? '') : String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c])));
    const readOnly = () => !!(document.body?.classList.contains('is-kiosk') || window.LCNDA_GUEST || document.documentElement.classList.contains('base-readonly'));

    /* ─── Les familles : une table type → famille (tout type inconnu va dans 🛠 Outils) ─── */
    const FAMILIES = [['famille', '🌳', 'Famille'], ['dates', '📅', 'Dates'], ['lieux', '🗺', 'Lieux'], ['medias', '📷', 'Médias'], ['tresors', '✨', 'Trésors'], ['animaux', '🐾', 'Animaux'], ['controle', '✅', 'Contrôle'], ['outils', '🛠', 'Outils']];
    const TABLE = {
        famille: ['random_person', 'chosen_person', 'person_quiz', 'person_block', 'family_objects_widget', 'family_memories_widget', 'lineage_widget', 'kinship_widget', 'favorites', 'recent_people', 'pets_widget', 'placements_widget', 'heraldry_widget', 'poilus_widget', 'voyages_widget', 'cited_names_widget', 'tout_sur', 'fragile_widget'],
        dates: ['upcoming', 'today', 'saint_day', 'reminders', 'agenda_widget', 'daily_research', 'person_timeline', 'veille_deces', 'meteo_widget', 'clocks_widget', 'i36_ce_jour', 'i36_fermetures', 'session_goal'],
        lieux: ['map_overview', 'branch_map', 'random_person_map', 'places', 'places_to_complete', 'battue_towns', 'battues_priority', 'field_trips_widget', 'custommap_widget', 'photomap_widget', 'archive_favorites', 'archives_online'],
        medias: ['random_media', 'favorite_image', 'recent_media', 'media_unlinked', 'media_to_transcribe', 'media_to_identify', 'signatures_to_compare', 'scan_inbox_widget', 'recueils_todo', 'pin_outil'],
        controle: ['stats', 'research_progress', 'coverage', 'quick_stat', 'db_growth', 'sosa_progress', 'achievements', 'work', 'completion', 'consistency_issues', 'persons_without_sources', 'events_without_sources', 'events_without_media', 'couples_without_marriage', 'children_missing_parents', 'baptisms_without_sponsors', 'sosa_missing_near', 'duplicates', 'sources_to_check', 'reread_items', 'brick_walls', 'reliability_widget', 'doutes_widget', 'pistes_auto', 'i36_oubliees', 'research_suggestions', 'locked_people', 'recent_changes', 'recent_deletions', 'labels', 'branches_less_documented'],
        outils: ['app_screen', 'tab_note', 'tab_web', 'tab_fiche', 'web_search', 'saved_searches_widget', 'offsite_backup_widget', 'autobackup_widget', 'help_requests_widget', 'mode_simple_widget', 'long_goals', 'next_action', 'research_time', 'donnees_widget', 'calc_widget', 'succ_widget', 'arbres_en_ligne', 'je_veux_widget'],
    };
    const FAMILY_OF = {};
    Object.entries(TABLE).forEach(([f, list]) => list.forEach(t => { FAMILY_OF[t] = f; }));
    // familles déclarées par d'autres fichiers : LCNDA_EXT.widgetFamilies = {type: 'family'|'dates'|'places'|'media'|'treasures'|'animals'|'check'|'tools'}
    const DECLARED = {family: 'famille', dates: 'dates', places: 'lieux', media: 'medias', treasures: 'tresors', animals: 'animaux', check: 'controle', tools: 'outils', mine: 'mine'};
    FAMILIES.forEach(([k]) => { DECLARED[k] = k; });
    function family(type) {
        const t = String(type || ''), dec = ext.widgetFamilies?.[t];
        if (dec && DECLARED[dec]) return DECLARED[dec];
        if (t.startsWith('cw_')) return 'mine';
        if (t.startsWith('tr_')) return 'tresors';
        if (t.startsWith('sv_')) return 'animaux';
        return FAMILY_OF[t] || 'outils';
    }
    const famIcon = f => f === 'mine' ? '✏️' : (FAMILIES.find(x => x[0] === f) || [, '🛠'])[1];
    const famName = f => f === 'mine' ? i18n('un des miens') : i18n((FAMILIES.find(x => x[0] === f) || [, , 'Outils'])[2]);
    // l'émoji en tête du libellé (« 🎂 Dates à fêter ») devient l'icône ; sinon celle de la famille
    const EMOJI = /^((?:\p{Extended_Pictographic}|\p{Regional_Indicator})(?:\uFE0F|\u200D(?:\p{Extended_Pictographic})|\p{Emoji_Modifier})*)\s*/u;

    /** la liste ordonnée des widgets (ordre et cachés de « 🧩 Bibliothèque des widgets », comme la colonne du tableau de bord) */
    function types() {
        const app = A(); if (!app?.orderedDashboardWidgetTypes) return [];
        app.syncCustomDashboardWidgets?.();
        return app.orderedDashboardWidgetTypes(false).map(([type, , label]) => {
            const fam = family(type), raw = String(label || type), m = raw.match(EMOJI);
            return {type, label: m ? raw.slice(m[0].length) : raw, icon: m ? m[1] : famIcon(fam), family: fam, info: app.dashboardWidgetInfo?.[type] || (String(type).startsWith('cw_') ? i18n('Un widget que tu as créé dans l’Éditeur de widgets.') : '')};
        });
    }

    // aperçu : ces widgets-là ne se dessinent pas sans réglage (un écran, une page web, un dépôt de fichier, des sons…)
    const NO_PREVIEW = new Set(['app_screen', 'tab_web', 'tab_fiche', 'pin_outil', 'sv_import', 'mode_simple_widget', 'tr_ambiance', 'research_time']);
    const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const PREF = 'genealogie-widget-picker-all'; // « Tout montrer, même grisé » (une commodité de ce navigateur)
    const lsGet = () => { try { return localStorage.getItem(PREF) === '1'; } catch (_) { return false; } };
    const lsSet = v => { try { localStorage.setItem(PREF, v ? '1' : '0'); } catch (_) {} };

    function open({where = 'dashboard', title = '', recommended = [], allow = null, onPick = null, extra = []} = {}) {
        if (readOnly()) { A()?.toast?.(i18n('Mode consultation : rien ne peut être modifié.')); return null; }
        if (!ext.openDialog) { A()?.toast?.(i18n('La fenêtre n’est pas encore prête : réessaie dans un instant.'), 'error'); return null; }
        const rec = new Set((recommended || []).map(String));
        const extras = (Array.isArray(extra) ? extra : []).filter(x => x && x.type).map(x => ({type: String(x.type), label: String(x.label || x.type), icon: x.icon || '🧩', family: x.family || 'outils', info: String(x.info || ''), extra: true}));
        const seen = new Set([...extras.map(x => x.type), ...(Array.isArray(extra) ? extra : []).map(x => x?.replaces).filter(Boolean)]); // replaces : le widget du tableau de bord que cette sorte remplace ici
        let items = [...extras, ...types().filter(x => !seen.has(x.type))];
        // « ⭐ Conseillés ici » en premier, dans l'ordre donné ; puis le reste dans l'ordre de la Bibliothèque
        const order = [...rec];
        items = [...order.map(t => items.find(x => x.type === t)).filter(Boolean), ...items.filter(x => !rec.has(x.type))];
        items.forEach(x => {
            let ok = true, why = '';
            if (typeof allow === 'function') { try { const r = allow(x.type); if (typeof r === 'string' && r) { ok = false; why = r; } else ok = !!r; } catch (_) { ok = false; } }
            x.ok = ok; x.why = ok ? '' : (why || i18n('Ne marche pas à cet endroit.'));
            x.rec = rec.has(x.type);
            x.hay = norm(`${x.label} ${x.info} ${famName(x.family)} ${x.type.replace(/_/g, ' ')}`);
        });
        const fams = [['all', i18n('Tout')], ...(rec.size ? [['rec', i18n('⭐ Conseillés ici')]] : []), ['mine', i18n('✏️ Les miens')], ...FAMILIES.map(([k, ic, n]) => [k, `${ic} ${i18n(n)}`])];
        let fam = 'all', q = '', showAll = lsGet(), sel = '', token = 0;
        const body = `<div class="wpk" data-wpk>
            <input type="text" role="searchbox" class="wpk-search" data-wpk-q placeholder="${esc(i18n('🔍 Chercher un widget… (ex. anniversaire, carte, photo)'))}" aria-label="${esc(i18n('Chercher un widget'))}" autocomplete="off">
            <div class="wpk-chips" role="group" aria-label="${esc(i18n('Familles de widgets'))}">${fams.map(([k, l]) => `<button type="button" class="wpk-chip" data-wpk-fam="${k}" aria-pressed="${k === fam}">${esc(l)} <small data-wpk-n="${k}"></small></button>`).join('')}</div>
            <label class="checkbox-line wpk-all"><input type="checkbox" data-wpk-all ${showAll ? 'checked' : ''}> ${esc(i18n('Tout montrer, même grisé'))} <small class="muted">${esc(i18n('✓ on voit tout ce qui existe · ✗ une liste plus longue'))}</small></label>
            <div class="wpk-main"><div class="wpk-list" data-wpk-list role="list" aria-label="${esc(i18n('Widgets'))}"></div>
            <div class="wpk-prev" data-wpk-prev aria-live="polite"><p class="muted">${esc(i18n('Un clic sur un widget montre son aperçu ici, puis « ＋ Ajouter ici ».'))}</p></div></div>
            <p class="wpk-foot"><button type="button" class="button small secondary" data-wpk-create>${esc(i18n('✏️ Créer un widget'))}</button><span class="muted" data-wpk-count></span></p></div>`;
        const dlg = ext.openDialog({eyebrow: i18n('WIDGETS'), title: `${i18n('＋ Choisir un widget')}${title ? ` · ${i18n('pour : {what}', {what: title})}` : ''}`, wide: true, submitLabel: i18n('＋ Ajouter ici'), body,
            onSubmit: () => {
                const it = items.find(x => x.type === sel);
                if (!it) { A()?.toast?.(i18n('Choisis d’abord un widget dans la liste.')); return false; }
                if (!it.ok) { A()?.toast?.(it.why); return false; }
                setTimeout(() => { try { onPick?.(it.type); } catch (e) { A()?.toast?.(e.message, 'error'); } }, 0);
                return true;
            }});
        if (!dlg) return null;
        dlg.classList.add('wpk-dialog'); dlg.dataset.where = where;
        const $ = s => dlg.querySelector(s), list = $('[data-wpk-list]'), prev = $('[data-wpk-prev]'), submit = dlg.querySelector('[type=submit]');
        const visible = () => items.filter(x => (showAll || x.ok) && (!q || q.split(/\s+/).every(w => x.hay.includes(w))));
        const inFam = (x, f) => f === 'all' || (f === 'rec' ? x.rec : x.family === f);
        function draw() {
            const v = visible(), rows = v.filter(x => inFam(x, fam)), focused = list.contains(document.activeElement) ? document.activeElement.closest?.('[data-wpk-t]')?.dataset.wpkT : '';
            fams.forEach(([k]) => { const n = v.filter(x => inFam(x, k) && x.ok).length, el = dlg.querySelector(`[data-wpk-n="${k}"]`); if (el) el.textContent = n; const chip = el?.parentElement; if (chip) chip.hidden = k !== 'all' && k !== fam && !v.some(x => inFam(x, k)); });
            list.innerHTML = rows.length ? rows.map(x => `<button type="button" role="listitem" class="wpk-item${x.ok ? '' : ' is-off'}${x.type === sel ? ' is-sel' : ''}" data-wpk-t="${esc(x.type)}" aria-pressed="${x.type === sel}"${x.ok ? '' : ` aria-disabled="true"`}><span class="wpk-ic" aria-hidden="true">${esc(x.icon)}</span><b>${esc(i18n(x.label))}</b><em>${esc(x.ok ? (x.rec ? i18n('⭐ conseillé ici') : `${famIcon(x.family)} ${famName(x.family)}`) : x.why)}</em></button>`).join('')
                : `<p class="empty-line"><span class="empty-line-ico" aria-hidden="true">🔍</span><span class="empty-line-text">${esc(q ? i18n('Aucun widget ne correspond à « {q} ».', {q}) : i18n('Aucun widget dans cette famille ici.'))}${!showAll && items.some(x => !x.ok) ? ` ${esc(i18n('Coche « Tout montrer, même grisé » pour voir les autres.'))}` : ''}</span></p>`;
            if (focused) list.querySelector(`[data-wpk-t="${CSS.escape(focused)}"]`)?.focus(); // le clavier garde sa place quand la liste est redessinée
            $('[data-wpk-count]').textContent = i18n('{n} widgets', {n: rows.length});
            if (submit) submit.disabled = !items.find(x => x.type === sel && x.ok);
        }
        async function preview(type) {
            const x = items.find(i => i.type === type); if (!x) return;
            sel = type; draw();
            const me = ++token;
            prev.innerHTML = `<div class="wpk-prev-head"><span class="wpk-ic" aria-hidden="true">${esc(x.icon)}</span><div><h3>${esc(i18n(x.label))}</h3><small>${esc(`${famIcon(x.family)} ${famName(x.family)}`)}${x.rec ? ` · ${esc(i18n('⭐ conseillé ici'))}` : ''}</small></div></div>
                ${x.info ? `<p class="wpk-info">${esc(x.info)}</p>` : ''}${x.ok ? '' : `<p class="wpk-why">🚫 ${esc(x.why)}</p>`}
                ${x.ok && !x.extra && !NO_PREVIEW.has(x.type) && ext.renderOneWidget ? `<div class="wpk-render-wrap"><span class="wpk-render-lab">${esc(i18n('Aperçu'))}</span><div class="wpk-render" data-wpk-render inert>${window.LCNDA_UI?.spinner ? window.LCNDA_UI.spinner(i18n('Chargement…')) : '…'}</div></div>` : ''}
                ${x.ok ? `<button type="button" class="button wpk-add" data-wpk-add>${esc(i18n('＋ Ajouter ici'))}</button>` : ''}`;
            const box = prev.querySelector('[data-wpk-render]'); if (!box) return;
            try {
                const html = await Promise.race([ext.renderOneWidget({id: `wpk-${x.type}`, type: x.type, config: {}}, {index: '·', span: 'span-12'}), new Promise((_, rej) => setTimeout(() => rej(new Error('lent')), 8000))]);
                if (me !== token || !box.isConnected) return;
                box.innerHTML = html || `<p class="muted">${esc(i18n('Pas d’aperçu : ce widget se règle après l’ajout (✎).'))}</p>`;
                // pas de doublon d'identifiant avec la page, mais seulement au tour suivant : un widget retrouve d'abord sa boîte par son id
                // (setTimeout 0, posé pendant render) pour se remplir ; retirés tout de suite, l'aperçu restait en squelette
                setTimeout(() => box.querySelectorAll('[id]').forEach(el => el.removeAttribute('id')), 0);
            } catch (_) { if (me === token && box.isConnected) box.innerHTML = `<p class="muted">${esc(i18n('Pas d’aperçu pour l’instant : ce widget se montrera une fois ajouté.'))}</p>`; }
        }
        const pick = () => dlg.querySelector('form')?.requestSubmit?.();
        $('[data-wpk-q]').addEventListener('input', e => { q = norm(e.target.value).trim(); draw(); });
        $('[data-wpk-q]').addEventListener('keydown', e => {
            if (e.key === 'Enter') { e.preventDefault(); const first = list.querySelector('.wpk-item:not(.is-off)'); if (first) { const t = first.dataset.wpkT; preview(t); list.querySelector(`[data-wpk-t="${CSS.escape(t)}"]`)?.focus(); } }
            if (e.key === 'ArrowDown') { e.preventDefault(); list.querySelector('.wpk-item')?.focus(); }
        });
        dlg.querySelectorAll('[data-wpk-fam]').forEach(b => b.addEventListener('click', () => { fam = b.dataset.wpkFam; dlg.querySelectorAll('[data-wpk-fam]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); draw(); }));
        $('[data-wpk-all]').addEventListener('change', e => { showAll = e.target.checked; lsSet(showAll); draw(); });
        list.addEventListener('click', e => { const b = e.target.closest('[data-wpk-t]'); if (b) { preview(b.dataset.wpkT); if (window.matchMedia?.('(max-width: 700px)').matches) setTimeout(() => prev.scrollIntoView({block: 'nearest', behavior: 'smooth'}), 30); } });
        list.addEventListener('dblclick', e => { const b = e.target.closest('[data-wpk-t]'); if (b && !b.classList.contains('is-off')) { sel = b.dataset.wpkT; pick(); } });
        list.addEventListener('keydown', e => { // ↑ ↓ d'un widget à l'autre ; Entrée : l'aperçu (Entrée encore : l'ajouter)
            const b = e.target.closest('[data-wpk-t]'); if (!b) return;
            const all = [...list.querySelectorAll('[data-wpk-t]')], i = all.indexOf(b);
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); all[Math.max(0, Math.min(all.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))]?.focus(); }
            if (e.key === 'Enter' && b.dataset.wpkT === sel && !b.classList.contains('is-off')) { e.preventDefault(); pick(); }
        });
        prev.addEventListener('click', e => { if (e.target.closest('[data-wpk-add]')) pick(); });
        $('[data-wpk-create]').addEventListener('click', () => { dlg.close(); const st = A().state; st.maintenanceTab = 'widget_editor'; A().setModule('maintenance'); });
        draw();
        setTimeout(() => $('[data-wpk-q]')?.focus(), 30);
        return dlg;
    }

    ext.widgetPicker = {open, family, types, families: () => FAMILIES.map(([k, ic, n]) => ({key: k, icon: ic, label: i18n(n)}))};
})();
