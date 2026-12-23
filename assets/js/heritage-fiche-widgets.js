/* LCNDA — 🧩 Des widgets sur la page d’une personne et sur la page d’une enquête (maquette docs/design/widgets-partout.html, section 3).
 *
 * Un bloc « 🧩 Widgets » :
 *  - fiche d’une personne : ext.personBlocks.fiche_widgets (rangé, élargi, masqué comme les autres blocs ; caché au départ :
 *    app.js personBlockSettings le met dans « hidden » tant qu’il n’a jamais été rangé) ;
 *  - page d’une enquête : ext.enqBlocsPlus (heritage-enquete-perso.js le range dans « Pour s’organiser », caché au départ : OFF0).
 * Les MÊMES widgets sur toutes les fiches (et les mêmes sur toutes les enquêtes), réglés une fois : localStorage
 * genealogie-fiche-widgets = {person: [widget…], investigation: [widget…]}, chaque widget comme au tableau de bord
 * {id, type, width, limit, config, cadre?} (dashboardNormalizeWidget).
 * Chaque widget se règle tout seul sur la personne ouverte (sur une enquête : sa personne principale) quand il le sait (PERSONAL) ;
 * les widgets à soi (cw_…) reçoivent ctx.personId (ext.renderCustomWidgetInto).
 * « ＋ Widget » ouvre la fenêtre commune « Choisir un widget » (ext.widgetPicker, heritage-widget-picker.js) ; sans elle, un simple
 * choix dans une liste. Seuls les widgets qui ont un sens ici sont proposés (allowed / why, plus bas).
 * Les graphiques posés avec « 📌 Le poser aussi sur… » restent dans le bloc « 📊 Diagrammes » (heritage-diagrams.js) : rien ne bouge.
 * 🔒 Mode consultation et invités : ni « ＋ Widget » ni ⋯ ; une fiche vivante ou confidentielle n’y montre aucun widget (le serveur
 * masque aussi ce que lisent les widgets : vis_shadow_for, lib/visibilite.php). Le rapport d’une enquête (export) ne les prend pas.
 */
(function () {
    'use strict';
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const A = () => window.LCNDA_APP || {};
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\'': '&#39;'}[c]));
    const KEY = 'genealogie-fiche-widgets', BLOCK = 'fiche_widgets', SCOPES = ['person', 'investigation'];
    const WIDTHS = [['12', '1'], ['6', '1/2'], ['4', '1/3'], ['3', '1/4'], ['8', '2/3'], ['9', '3/4']];
    const ro = () => document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST;

    /* ═════ le rangement ═════ */
    function store() {
        let v = null; try { v = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (_) { v = null; }
        const out = {person: [], investigation: []};
        if (v && typeof v === 'object') SCOPES.forEach(s => { if (Array.isArray(v[s])) out[s] = v[s].filter(w => w && typeof w === 'object' && /^[a-z0-9_]{2,40}$/i.test(String(w.type || '')) && String(w.id || '')); });
        return out;
    }
    function save(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (_) { A().toast?.(T('Réglage impossible à enregistrer dans ce navigateur.'), 'error'); } }
    const known = type => (A().defaultDashboardBlocks || []).some(b => b[0] === type);
    const cwDef = type => (/^cw_/.test(String(type)) ? ext.customWidgetDefs?.()?.[type] || null : null);
    const label = type => { const l = A().dashboardWidgetLabel ? A().dashboardWidgetLabel(type) : type; return T(l); };
    /** les widgets montrés dans un bloc : connus (un fichier éteint ou un widget à soi effacé : gardé, pas montré) et permis ici */
    const shownList = scope => store()[scope].filter(w => known(w.type) && allowed(w.type, scope));

    /* ═════ ce qui se règle tout seul sur la personne ouverte ═════ */
    const one = (c, pid) => ({...c, personMode: 'specific', personId: pid});
    const PERSONAL = {
        lineage_widget: one, // 🌳 Ascendants / descendants
        chosen_person: one, person_timeline: one, random_person_map: one, person_block: one, // 👤 Personne choisie, Timeline, Carte, Bloc de fiche
        web_search: one, family_objects_widget: one, family_memories_widget: one, // 🔎 🏺 💭 (enquête seulement : la fiche a déjà ces blocs)
        kinship_widget: (c, pid) => ({...c, personId: pid}), // 🔗 Lien entre deux personnes : « cette personne » et celle choisie
        tr_sky: (c, pid) => ({...c, person: pid}), // 🌌 Le ciel de naissance
        tr_aton: (c, pid) => ({...c, person: pid}), // 🎂 À ton âge…
        tout_sur: (c, pid) => ({...c, mode: 'person', person: pid}), // 🔎 Ce qui le/la concerne (enquête seulement : la fiche a déjà ce bloc)
    };
    /** la partie « De qui ? » de leurs réglages : enlevée (c’est la personne de la fiche) */
    const PERSON_PART = {tr_sky: '[data-trw-person]', tr_aton: '[data-trw-person]'};
    const NO_CFG = new Set(['tout_sur']); // ses seuls réglages disent de qui il parle
    /* 🌳 Ascendants / descendants : son crayon est dans le tableau de bord (app-tableau-de-bord.js) ; ici, les mêmes réglages en court */
    const LINEAGE_CFG = {
        html: w => { const c = w?.config || {}, dir = c.lineageDirection || 'desc', n = (k, d) => Number(c[k]) || d;
            const sel = (name, v) => `<select data-fw-lin="${name}">${[1, 2, 3, 4, 5, 6, 7, 8].map(i => `<option value="${i}" ${i === v ? 'selected' : ''}>${esc(A().generationLabel ? A().generationLabel(i, name === 'lineageAsc' ? 'asc' : 'desc') : String(i))}</option>`).join('')}</select>`;
            return `<fieldset class="fw-cfg"><legend>${esc(T('Ascendants / descendants'))}</legend><label>${esc(T('Montrer'))}<select data-fw-lin="lineageDirection">${[['desc', T('Descendants')], ['asc', T('Ascendants')], ['both', T('Ascendants et descendants')]].map(([k, l]) => `<option value="${k}" ${k === dir ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
                <label>${esc(T('Ascendants'))}${sel('lineageAsc', n('lineageAsc', 3))}</label><label>${esc(T('Descendants'))}${sel('lineageDesc', n('lineageDesc', 2))}</label></fieldset>`; },
        read: ed => { const v = k => ed.querySelector(`[data-fw-lin="${k}"]`)?.value; return {lineageDirection: ['asc', 'desc', 'both'].includes(v('lineageDirection')) ? v('lineageDirection') : 'desc', lineageAsc: Number(v('lineageAsc')) || 3, lineageDesc: Number(v('lineageDesc')) || 2}; },
    };
    /* 🔗 Lien entre deux personnes : la seconde personne (la première, c’est celle de la page) */
    const KINSHIP_CFG = {
        html: w => { const c = w?.config || {}, id = Number(c.personId2) || 0, P = window.LCNDA_PICKER;
            return `<fieldset class="fw-cfg"><legend>${esc(T('Lien entre deux personnes'))}</legend><div data-fw-kin><span class="pk-lab">${esc(T('Avec qui ?'))}</span>${P?.pickerField ? P.pickerField({name: '', hiddenName: false, kind: 'person', allowCreate: false, value: id ? {id, title: c.personName2 || '', kind: 'person'} : null}) : ''}<input type="hidden" data-fw-kin-id value="${id || ''}"><input type="hidden" data-fw-kin-name value="${esc(c.personName2 || '')}"></div></fieldset>`; },
        read: ed => ({personId2: Number(ed.querySelector('[data-fw-kin-id]')?.value) || 0, personName2: ed.querySelector('[data-fw-kin-name]')?.value || ''}),
    };
    document.addEventListener('picker-change', e => { const box = e.target.closest?.('[data-fw-kin]'); if (!box) return; const it = e.detail?.item, ok = it && !it.free && Number(it.id);
        box.querySelector('[data-fw-kin-id]').value = ok ? Number(it.id) : ''; box.querySelector('[data-fw-kin-name]').value = ok ? (it.title || it.name || '') : ''; });
    /* 🧱 Bloc de fiche personne : lequel (sur une enquête : de sa personne) */
    const BLOCK_CFG = {
        html: w => { const k = w?.config?.personBlockKey || 'identity', rows = (A().defaultPersonBlocks || []).filter(b => !(A().ANIMAL_BLOCKS || []).includes(b[0]) && b[0] !== BLOCK);
            return `<fieldset class="fw-cfg"><legend>${esc(T('Bloc de fiche personne'))}</legend><label>${esc(T('Quel bloc ?'))}<select data-fw-pblock>${rows.map(([key, l]) => `<option value="${esc(key)}" ${key === k ? 'selected' : ''}>${esc(T(l))}</option>`).join('')}</select></label></fieldset>`; },
        read: ed => ({personBlockKey: ed.querySelector('[data-fw-pblock]')?.value || 'identity'}),
    };
    const OWN_CFG = {lineage_widget: LINEAGE_CFG, kinship_widget: KINSHIP_CFG, person_block: BLOCK_CFG};
    const configOf = base => OWN_CFG[base] || (NO_CFG.has(base) ? null : ext.dashboardConfig?.[base] || null);

    /* ═════ ce qui est permis ici, et pourquoi pas ═════
     * - les widgets « de base » du tableau de bord sont dessinés à l’intérieur de son écran (app-tableau-de-bord.js, avec les données
     *   de api('dashboard') lues pour toute la page) : on ne peut pas les dessiner ailleurs ; seul « 🌳 Ascendants / descendants »
     *   a son dessin partagé (LCNDA_APP.dashboardLineageCard) ;
     * - ceux qui règlent ou surveillent la base (sauvegardes, contrôle, dossier Scans, mode simple…) n’ont rien à faire sur une fiche ;
     * - ceux qui écrivent dans la base depuis le widget (une date à remplir, un import GPS, des rappels à cocher) ;
     * - ceux du Suivi des animaux (leurs boutons ne marchent que dans le Suivi) ;
     * - sur une fiche : « 🔎 Ce qui le/la concerne » est déjà un bloc de la fiche. */
    const BASE_OK = new Set(['lineage_widget']);
    const ADMIN = new Set(['consistency_issues', 'db_growth', 'offsite_backup_widget', 'autobackup_widget', 'scan_inbox_widget', 'mode_simple_widget', 'donnees_widget', 'app_screen']);
    const WRITES = new Set(['next_action', 'daily_research', 'sv_import', 'recent_deletions']);
    const DASH_ONLY = new Set(['person_quiz', 'session_goal']); // ses boutons (le quiz) ou son seul réglage (l’objectif écrit) ne sont qu’au tableau de bord
    const ON_SHEET = new Set(['tout_sur', 'person_block', 'web_search', 'family_objects_widget', 'family_memories_widget']); // la fiche a déjà ce bloc
    function why(type, scope) {
        type = String(type || '');
        if (type === '__group' || !known(type)) return T('Ce widget n’existe pas ici.');
        const d = cwDef(type);
        if (/^cw_/.test(type)) { if (!d) return T('Ce widget n’existe plus.'); if (d.kind === 'app' && d.base) return why(d.base, scope); return ''; }
        if (/^sv_/.test(type)) return T('Un widget du Suivi des animaux : ses boutons ne marchent que dans le Suivi.');
        if (ADMIN.has(type)) return T('Il règle ou surveille toute la base : sa place est au tableau de bord.');
        if (WRITES.has(type)) return T('On y écrit dans la base : sa place est au tableau de bord.');
        if (scope === 'person' && ON_SHEET.has(type)) return T('La fiche montre déjà ce bloc.');
        if (!ext.dashboard?.[type] && !BASE_OK.has(type) && (!ext.renderOneWidget || DASH_ONLY.has(type))) return T('Il ne se dessine que dans le tableau de bord.');
        return '';
    }
    const allowed = (type, scope) => !why(type, scope);
    /** ⭐ conseillés : ceux qui se règlent sur la personne (et les miens, qui reçoivent la personne de la fiche) */
    function recommended(scope) {
        const own = (A().defaultDashboardBlocks || []).map(b => b[0]).filter(t => /^cw_/.test(t) && cwDef(t)?.kind !== 'app');
        return [...Object.keys(PERSONAL), ...own].filter(t => known(t) && allowed(t, scope));
    }

    /* ═════ le dessin ═════ */
    const hostHtml = (scope, ctx) => `<div class="fw-host" data-fw-host data-fw-scope="${scope}" data-fw-person="${Number(ctx.pid) || 0}" data-fw-inv="${Number(ctx.invId) || 0}" data-fw-name="${esc(ctx.name || '')}"></div>`;
    const ctxOf = host => ({scope: host.dataset.fwScope, pid: Number(host.dataset.fwPerson) || 0, invId: Number(host.dataset.fwInv) || 0, name: host.dataset.fwName || ''});
    const helpText = scope => (scope === 'person'
        ? T('Les mêmes widgets sur toutes les fiches : ceux qui le savent se règlent tout seuls sur la personne ouverte. Les graphiques posés avec « 📌 Le poser aussi sur… » sont dans le bloc « 📊 Diagrammes ».')
        : T('Les mêmes widgets sur toutes les enquêtes : ceux qui le savent se règlent tout seuls sur la personne de l’enquête. Les graphiques posés avec « 📌 Le poser aussi sur… » sont dans le bloc « 📊 Diagrammes ».'));
    const addTile = () => `<div class="fw-item fw-w-3 fw-add"><button type="button" class="button small" data-fw-add>${esc(T('＋ Widget'))}</button></div>`;
    const guestMem = new Map();
    /** invité / consultation : la personne de l’enquête est-elle vivante ou confidentielle ? (alors aucun widget) */
    async function guestHidden(pid) {
        if (!pid) return false;
        if (!guestMem.has(pid)) guestMem.set(pid, A().api('person', {id: pid}).then(d => hiddenPerson(d?.person)).catch(() => true));
        return guestMem.get(pid);
    }
    const hiddenPerson = p => !p || Number(p.is_private) === 1 || (p.living_status === 'living' && p.kind !== 'animal');

    async function widgetHtml(w, ctx, idx) {
        const d = cwDef(w.type), base = d && d.kind === 'app' && d.base ? d.base : w.type;
        if (PERSONAL[base] && !ctx.pid) return A().card(idx, label(w.type), '', A().empty(T('Cette enquête n’a pas encore de personne principale.'), {icon: '👤'}), 'span-12');
        const ww = {...w, type: base, config: PERSONAL[base] ? PERSONAL[base](w.config || {}, ctx.pid) : {...(w.config || {})}};
        let html;
        if (base === 'lineage_widget') { html = A().dashboardLineageCard(idx, ww, 'span-12', ctx.pid); setTimeout(() => A().fillLineageWidgets?.(), 0); }
        else if (!ext.dashboard?.[base] && ext.renderOneWidget) html = await ext.renderOneWidget(ww, {index: idx, span: 'span-12'}); // un widget de base (app-tableau-de-bord.js)
        else {
            const D = ext.dashboard?.[base]; if (!D) throw new Error(T('Ce widget n’existe plus.'));
            const data = D.load ? await D.load([ww]) : null;
            html = D.render(idx, ww, 'span-12', data);
        }
        return d ? (ext.dressWidget?.(d, html) || html) : html;
    }
    /** ⋯ dans l’en-tête du widget (pas en consultation) */
    function dress(item, w) {
        const c = item.querySelector('.card'); if (!c) return;
        c.classList.add('fw-card');
        const C = ext.cadres; if (C?.apply && w.cadre) { try { C.apply(c, w.cadre); } catch (_) {} }
        if (ro()) return;
        const head = c.querySelector('.card-head');
        const btn = `<button type="button" class="icon-action fw-more" data-fw-more="${esc(w.id)}" title="${esc(T('Plus d’actions'))}" aria-label="${esc(T('Plus d’actions'))}" aria-haspopup="menu">⋯</button>`;
        if (head) head.insertAdjacentHTML('beforeend', btn); else c.insertAdjacentHTML('afterbegin', `<div class="fw-tools">${btn}</div>`);
    }
    async function fill(host) {
        host.dataset.fwDone = '1';
        const tok = host._fwTok = (host._fwTok || 0) + 1, ctx = ctxOf(host), scope = ctx.scope;
        if (!SCOPES.includes(scope)) return;
        if (ro() && scope === 'investigation' && await guestHidden(ctx.pid)) { if (tok === host._fwTok) host.innerHTML = ''; return; }
        const list = shownList(scope);
        const intro = `<p class="fw-intro muted">${esc(list.length ? T('Les mêmes partout, réglés sur la page ouverte.') : scope === 'person' ? T('Pose ici des widgets : ils se règlent tout seuls sur la personne ouverte, et les mêmes se retrouvent sur toutes les fiches.') : T('Pose ici des widgets : ils se règlent tout seuls sur la personne de l’enquête, et les mêmes se retrouvent sur toutes les enquêtes.'))} <span data-help="${esc(helpText(scope))}"></span></p>`;
        if (!list.length) { host.innerHTML = ro() ? '' : `${intro}<div class="fw-grid">${addTile()}</div>`; window.LCNDA_UI?.scan?.(host); return; }
        host.innerHTML = `${ro() ? '' : intro}<div class="fw-grid">${list.map(w => `<div class="fw-item fw-w-${esc(WIDTHS.some(x => x[0] === String(w.width)) ? w.width : '6')}" data-fw-id="${esc(w.id)}" data-one-widget>${window.LCNDA_UI?.spinner ? window.LCNDA_UI.spinner(T('Chargement…')) : ''}</div>`).join('')}${ro() ? '' : addTile()}</div>`;
        window.LCNDA_UI?.scan?.(host);
        await Promise.all(list.map(async (w, i) => {
            const item = host.querySelector(`[data-fw-id="${CSS.escape(w.id)}"]`); if (!item) return;
            const idx = String(i + 1).padStart(2, '0');
            try {
                const d = cwDef(w.type);
                if (d && d.kind !== 'app') { await ext.renderCustomWidgetInto?.(item, w.type, {personId: ctx.pid || 0}); }
                else { const html = await widgetHtml(w, ctx, idx); if (tok !== host._fwTok) return; item.innerHTML = html; }
            } catch (error) {
                if (tok !== host._fwTok) return;
                item.innerHTML = A().card(idx, label(w.type), '', A().empty(T('Ce widget n’a pas pu se dessiner : {err}', {err: error.message || ''}), {icon: '⚠️'}), 'span-12');
            }
            if (tok === host._fwTok) dress(item, w);
        }));
    }
    // un bloc caché (enquête : les blocs masqués sont dans la page avec « hidden ») ne lit rien tant qu’il n’est pas montré
    const fillAll = () => document.querySelectorAll('[data-fw-host]:not([data-fw-done])').forEach(h => { if (!h.closest('[hidden]')) fill(h).catch(err => console.error(err)); });
    const refresh = scope => document.querySelectorAll(`[data-fw-host]${scope ? `[data-fw-scope="${scope}"]` : ''}`).forEach(h => { if (h.closest('[hidden]')) delete h.dataset.fwDone; else fill(h).catch(err => console.error(err)); });
    let fillT = 0;
    // un bloc qui arrive (fiche dessinée, bloc revenu de l’attente : app-fiche-lazy.js, page d’enquête) : rempli dans les 60 ms
    new MutationObserver(recs => {
        if (fillT || !recs.some(r => (r.type === 'attributes' ? r.target.nodeType === 1 && !r.target.hidden : [...r.addedNodes].some(n => n.nodeType === 1)))) return;
        fillT = setTimeout(() => { fillT = 0; if (document.querySelector('[data-fw-host]:not([data-fw-done])')) fillAll(); }, 60);
    }).observe(document.documentElement, {childList: true, subtree: true, attributes: true, attributeFilter: ['hidden']});

    /* ═════ les gestes ═════ */
    function change(scope, msg, fn) {
        const run = () => { const v = store(); fn(v[scope]); save(v); };
        if (A().undoLocalChange) A().undoLocalChange(msg, [KEY], run, () => refresh(scope)); else { run(); A().toast?.(msg); }
        refresh(scope);
    }
    function add(scope, type) {
        if (ro() || !allowed(type, scope)) return;
        const w = A().dashboardNormalizeWidget ? A().dashboardNormalizeWidget({type}) : {id: `${type}-${Date.now().toString(36)}`, type, width: '6', limit: 0, config: {}};
        if (!w) return;
        change(scope, T('✓ Widget ajouté'), list => list.push(w));
    }
    function openPicker(host) {
        if (ro()) return;
        const ctx = ctxOf(host), scope = ctx.scope;
        const what = scope === 'person' ? (ctx.name ? T('la page de {name}', {name: ctx.name}) : T('cette fiche')) : (ctx.name ? T('l’enquête « {name} »', {name: ctx.name}) : T('cette enquête'));
        const title = `${T('＋ Choisir un widget')} · ${T('pour : {what}', {what})}`;
        const P = ext.widgetPicker;
        if (P?.open) return P.open({where: scope, title: what, recommended: recommended(scope), allow: t => why(t, scope) || true, onPick: t => add(scope, t)});
        // la fenêtre commune n’est pas là : un simple choix dans une liste
        const rec = recommended(scope), all = (A().defaultDashboardBlocks || []).map(b => b[0]).filter(t => allowed(t, scope) && !rec.includes(t));
        const opt = t => `<option value="${esc(t)}">${esc(label(t))}</option>`;
        const body = `<label>${esc(T('Widget'))}<select name="fw_type" data-fw-pick>${rec.length ? `<optgroup label="${esc(T('⭐ Conseillés ici'))}">${rec.map(opt).join('')}</optgroup>` : ''}<optgroup label="${esc(T('Tous les autres'))}">${all.sort((a, b) => label(a).localeCompare(label(b))).map(opt).join('')}</optgroup></select></label>`;
        ext.openDialog?.({eyebrow: T('WIDGETS'), title, submitLabel: T('＋ Ajouter ici'), body, onSubmit: form => { const t = form.querySelector('[data-fw-pick]')?.value; if (t) add(scope, t); }});
    }
    const findW = (scope, id) => store()[scope].find(w => w.id === id) || null;
    function openSettings(scope, id) {
        const w = findW(scope, id); if (!w || ro()) return;
        const d = cwDef(w.type), base = d && d.kind === 'app' && d.base ? d.base : w.type, cfg = d && d.kind !== 'app' ? null : configOf(base);
        let cfgHtml = ''; try { cfgHtml = cfg ? cfg.html(w) : ''; } catch (_) { cfgHtml = ''; }
        const note = PERSONAL[base] ? `<p class="muted fw-note">👤 ${esc(scope === 'person' ? T('La personne : celle de la fiche ouverte (réglée toute seule).') : T('La personne : celle de l’enquête ouverte (réglée toute seule).'))}</p>` : '';
        const body = `<div class="fw-set"><span class="pk-lab">${esc(T('Largeur'))}</span><div class="block-widths" role="group" aria-label="${esc(T('Largeur'))}">${WIDTHS.map(([v, t]) => `<button type="button" data-fw-width="${v}" aria-pressed="${String(w.width || '6') === v}" title="${esc(T('Largeur {x}', {x: t}))}">${t}</button>`).join('')}</div>${note}${cfgHtml ? `<div data-fw-cfg>${cfgHtml}</div>` : ''}</div>`;
        ext.openDialog?.({eyebrow: T('WIDGET'), title: label(w.type), submitLabel: T('Enregistrer'), body,
            onOpen: dlg => {
                if (PERSON_PART[base]) dlg.querySelectorAll(`[data-fw-cfg] ${PERSON_PART[base]}`).forEach(el => el.remove());
                dlg.querySelectorAll('[data-fw-width]').forEach(b => b.addEventListener('click', () => dlg.querySelectorAll('[data-fw-width]').forEach(x => x.setAttribute('aria-pressed', String(x === b)))));
            },
            onSubmit: form => {
                const width = form.querySelector('[data-fw-width][aria-pressed="true"]')?.dataset.fwWidth || w.width || '6';
                let patch = {}; const ed = form.querySelector('[data-fw-cfg]'); if (cfg && ed) { try { patch = cfg.read(ed) || {}; } catch (_) { patch = {}; } }
                change(scope, T('Widget « {name} » réglé', {name: label(w.type)}), list => { const x = list.find(y => y.id === id); if (x) { x.width = width; x.config = {...(x.config || {}), ...patch}; } });
            }});
    }
    function remove(scope, id) {
        const w = findW(scope, id); if (!w || ro()) return;
        change(scope, T('Widget « {name} » retiré', {name: label(w.type)}), list => { const i = list.findIndex(x => x.id === id); if (i >= 0) list.splice(i, 1); });
    }
    function move(scope, id, dir) {
        change(scope, T('Widget déplacé'), list => { const i = list.findIndex(x => x.id === id), j = i + dir; if (i < 0 || j < 0 || j >= list.length) return; [list[i], list[j]] = [list[j], list[i]]; });
    }
    function cadre(scope, id, anchor, cardEl) {
        const C = ext.cadres, w = findW(scope, id); if (!C?.editor || !w || ro()) return;
        let before = null; try { before = localStorage.getItem(KEY); } catch (_) {}
        const put = st => { const v = store(), x = v[scope].find(y => y.id === id); if (!x) return; if (C.isEmpty(st)) delete x.cadre; else x.cadre = C.clean(st); save(v); };
        C.editor(anchor, w.cadre || {}, put, {title: label(w.type), preview: () => (cardEl ? [cardEl] : []),
            onClose: (st, changed) => {
                if (!changed) return; let later = null; try { later = localStorage.getItem(KEY); } catch (_) {}
                const write = (to, from) => { const raw = window.LCNDA_UI.undoOnlyRaw(localStorage.getItem(KEY), from, to); try { if (raw == null) localStorage.removeItem(KEY); else localStorage.setItem(KEY, raw); } catch (_) {} refresh(scope); }; // les widgets ajoutés depuis restent
                refresh(scope);
                A().undoToast?.(T('Cadre de « {name} » changé', {name: label(w.type)}), {undo: () => write(before, later), redo: () => write(later, before)});
            }});
    }
    function widgetMenu(btn) {
        const host = btn.closest('[data-fw-host]'); if (!host || ro()) return;
        const scope = host.dataset.fwScope, id = btn.dataset.fwMore, list = store()[scope], i = list.findIndex(x => x.id === id), w = list[i]; if (!w) return;
        const cardEl = btn.closest('.card');
        const items = [
            {icon: '✎', label: T('Régler'), run: () => openSettings(scope, id)},
            i > 0 ? {icon: '↑', label: T('Monter'), run: () => move(scope, id, -1)} : null,
            i < list.length - 1 ? {icon: '↓', label: T('Descendre'), run: () => move(scope, id, 1)} : null,
            ext.cadres?.editor ? {icon: '🖌', label: T('Cadre…'), run: () => cadre(scope, id, btn, cardEl)} : null,
            '-',
            {icon: '🗑', label: T('Retirer'), danger: true, run: () => remove(scope, id)},
        ].filter(x => x !== null);
        const UI = window.LCNDA_UI;
        if (UI?.menuAt) UI.menuAt(btn, items, {title: label(w.type)}); else openSettings(scope, id);
    }
    document.addEventListener('click', e => {
        const a = e.target.closest?.('[data-fw-add]'); if (a) { e.preventDefault(); const h = a.closest('[data-fw-host]'); if (h) openPicker(h); return; }
        const m = e.target.closest?.('[data-fw-more]'); if (m && m.closest('[data-fw-host]')) { e.preventDefault(); e.stopPropagation(); widgetMenu(m); }
    });
    // un formulaire d’un widget (pensé pour le tableau de bord) ne recharge jamais la page
    document.addEventListener('submit', e => { if (e.target.closest?.('[data-fw-host]') && !e.target.closest('dialog')) e.preventDefault(); }, true);

    /* ═════ 👤 le bloc de la fiche ═════ */
    ext.personBlocks = ext.personBlocks || {};
    ext.personBlocks[BLOCK] = (index, detail) => {
        const p = detail?.person; if (!p) return '';
        if (ro() && (hiddenPerson(p) || !shownList('person').length)) return ''; // 🔒 consultation, invités
        return A().card(index, T('🧩 Widgets'), '', hostHtml('person', {pid: p.id, name: A().personName ? A().personName(p) : ''}), 'span-12');
    };
    (ext.afterPerson = ext.afterPerson || []).push(() => fillAll());
    const LABEL = ['fiche_widgets', '🧩 Widgets'];
    function register() {
        const app = A(); const B = app.defaultPersonBlocks; if (!Array.isArray(B)) return false;
        if (!B.some(b => b[0] === BLOCK)) { const at = B.findIndex(b => b[0] === 'diagrams'); B.splice(at < 0 ? B.length : at + 1, 0, LABEL); }
        if (app.defaultPersonBlockSpans && !app.defaultPersonBlockSpans[BLOCK]) app.defaultPersonBlockSpans[BLOCK] = '12';
        return true;
    }
    register(); document.addEventListener('DOMContentLoaded', register, {once: true});

    /* ═════ 🔎 le bloc d’une enquête (heritage-enquete-perso.js, chargé après) ═════ */
    (ext.enqBlocsPlus = ext.enqBlocsPlus || []).push({
        MORE: [[BLOCK, '🧩', 'Widgets', 'Des widgets réglés tout seuls sur la personne de l’enquête, les mêmes sur toutes les enquêtes', '12', 'organize']],
        body: (key, e, ctx, o) => {
            if (key !== BLOCK) return null;
            if (o?.plain) return ''; // le rapport (export) : pas de widgets
            const inv = ctx?.inv || {};
            return hostHtml('investigation', {pid: Number(inv.person_id) || 0, invId: Number(inv.id) || 0, name: inv.title || ''});
        },
    });

    ext.ficheWidgets = {allowed, why, recommended, refresh, store, KEY};
})();
