/**
 * 🪟 Widgets sur le bureau (PC, Mac, Linux).
 *  - ⋯ (ou clic droit) de chaque widget du tableau de bord, du Suivi et des onglets à soi → « 🪟 Mettre sur le bureau », pour tous ceux
 *    qui se lisent sans rien modifier (DENY : ceux où l'on saisit restent dans l'app) et les widgets à soi (cw_*). Pas pour les
 *    invités ni le mode consultation.
 *  - « 🪟 Widgets sur le bureau… » en bas de la colonne du tableau de bord : les 5 sortes à part (Ce jour-là, Un ancêtre, Photo du jour,
 *    Compte à rebours, Calculette : page faite par PHP, lib/desk_widgets.php), les widgets du tableau de bord posés (＋ Choisir un widget…,
 *    avec la fenêtre commune LCNDA_EXT.widgetPicker si elle est là) et les ⚙️ Réglages avancés (démarrer avec l'ordinateur, actualiser,
 *    transparence, cadre).
 * Application de bureau (Electron) : une petite fenêtre sans cadre, en lecture seule (window.lcnda.desktopWidgets, electron/preload.js →
 * electron/main.js → electron/desk-widgets.js) ; un widget du tableau de bord y est dessiné par l'app elle-même dans la vue « un seul
 * widget » (heritage-desk-view.js). Navigateur : seules les 5 sortes à part se téléchargent en fichier .html autonome (données figées,
 * sans personne vivante) ; pour les autres, l'interface dit que c'est l'application de bureau qui les pose sur le bureau.
 */
(() => {
    'use strict';
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? v[k] : m)));
    const A = () => window.LCNDA_APP;
    const UI = () => window.LCNDA_UI;
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const esc = v => (A()?.escapeHtml ? A().escapeHtml(v ?? '') : String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c])));
    const toast = (...a) => A().toast(...a);
    const KINDS = {
        today: ['📅', 'Ce jour-là', 'Les anniversaires du jour et des 7 jours qui viennent, et ce qui s’est passé ce jour-là dans ta famille.'],
        ancestor: ['🌳', 'Un ancêtre', 'Un de tes ancêtres, un nouveau chaque jour (↻ pour en voir un autre) : son portrait, ses dates, ses lieux.'],
        photo: ['📷', 'Photo du jour', 'Une photo de tes médias, une nouvelle chaque jour.'],
        countdown: ['⏳', 'Compte à rebours', 'Les jours qui restent avant une date : la cousinade, un anniversaire, un voyage aux archives…'],
        calc: ['🧮', 'Calculette', 'La calculette de l’app (fractions, pourcentages, dates des actes, unités…) toujours à portée de main.'],
    };
    // les widgets du tableau de bord qui ont leur widget de bureau
    const FROM_DASH = {today: 'today', upcoming: 'today', saint_day: 'today', random_person: 'ancestor', chosen_person: 'ancestor', random_media: 'photo', favorite_image: 'photo', calc_widget: 'calc'};
    // les widgets où l'on saisit ou qui montrent une autre page : ils restent dans l'app (la Calculette passe par sa sorte à part)
    const DENY = new Set(['tab_note', 'tab_web', 'tab_fiche', 'app_screen', 'reminders', 'next_action', 'session_goal', 'research_time', 'web_search', 'calc_widget', 'scan_inbox_widget', 'mode_simple_widget', 'autobackup_widget', 'offsite_backup_widget', 'pin_outil', 'je_veux_widget', 'sv_find', 'sv_import']);
    // « ⭐ Conseillés ici » dans la fenêtre de choix
    const RECOMMENDED = ['today', 'upcoming', 'random_person', 'random_media', 'favorite_image', 'saint_day', 'clocks_widget', 'stats', 'long_goals', 'sosa_progress', 'meteo_widget', 'tr_mine'];
    const desk = () => window.lcnda?.desktopWidgets || null;
    const deskDash = () => (desk()?.openDash ? desk() : null); // une application de bureau qui sait poser les widgets du tableau de bord
    const IN_DESK_VIEW = !!window.LCNDA_DESK_VIEW; // cette page EST la petite fenêtre d'un widget (heritage-desk-view.js)
    const readOnlyHere = () => IN_DESK_VIEW || !!window.LCNDA_GUEST || !!document.body?.classList.contains('is-kiosk');
    const typeLabel = type => { const row = (A()?.defaultDashboardBlocks || []).find(x => x[0] === type); return row ? i18n(row[1]) : type; };
    /** une sorte de widget du tableau de bord qui peut aller sur le bureau */
    function canDesk(type) {
        type = String(type || '');
        if (!type || type === '__group' || DENY.has(type)) return false;
        if (type.startsWith('cw_')) { const d = ext.customWidgetDefs?.()?.[type]; return !d || d.kind !== 'app' || !DENY.has(d.base); }
        return (A()?.defaultDashboardBlocks || []).some(x => x[0] === type);
    }
    /** les widgets posés quelque part (tableau de bord, Suivi, onglets à soi) : pour retrouver ses réglages d'après sa sorte */
    function storedWidgets() {
        const out = [], read = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (_) { return null; } };
        for (const k of ['genealogie-dashboard-blocks', 'genealogie-suivi-blocks']) { const v = read(k); if (!v || typeof v !== 'object') continue; (Array.isArray(v.pages) ? v.pages : []).forEach(p => Array.isArray(p?.widgets) && out.push(...p.widgets)); if (Array.isArray(v.widgets)) out.push(...v.widgets); }
        const tabs = read('genealogie-custom-tabs'); if (Array.isArray(tabs)) tabs.forEach(t => Array.isArray(t?.widgets) && out.push(...t.widgets));
        return out.filter(w => w && typeof w === 'object' && w.type && w.type !== '__group');
    }
    const specOf = w => ({id: String(w.id), type: String(w.type), cfg: w.config && typeof w.config === 'object' ? w.config : {}, limit: Number(w.limit) || 0, title: typeLabel(w.type)});
    const newId = type => `desk-${type.replace(/[^a-z0-9_]/g, '')}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`.slice(0, 80);
    /** « 🪟 Mettre sur le bureau » d'un widget (l'objet du tableau de bord, ou {type} seul) */
    async function putOnDesk(w) {
        if (!w || readOnlyHere()) return;
        const type = String(w.type || '');
        const D = deskDash();
        if (D && canDesk(type)) {
            const spec = specOf(w.id ? w : {...w, id: newId(type)});
            const r = await D.openDash(spec, {}); if (!r?.ok) throw new Error(r?.error || i18n('Le widget n’a pas pu s’ouvrir.'));
            A().undoToast ? A().undoToast(i18n('🪟 « {name} » est sur le bureau.', {name: spec.title}), {undo: async () => { await D.closeDash(spec.id); }}) : toast(i18n('🪟 « {name} » est sur le bureau.', {name: spec.title}), 'success');
            return;
        }
        if (FROM_DASH[type]) return openDialog(FROM_DASH[type]); // une des 5 sortes à part (fenêtre ou fichier .html)
        browserOnly(type);
    }
    /** dans un navigateur : ce widget-là ne se télécharge pas, c'est l'application de bureau qui le pose sur le bureau */
    function browserOnly(type) {
        ext.openDialog({eyebrow: i18n('TABLEAU DE BORD'), title: '🪟 ' + i18n('Mettre sur le bureau'), submitLabel: i18n('Fermer'),
            body: `${UI().notice?.('info', i18n('« {name} » se pose sur le bureau avec l’application de bureau LCNDA (PC, Mac, Linux) : une petite fenêtre à part, toujours à jour, en lecture seule.', {name: typeLabel(type)})) || ''}
                <p class="muted">${esc(i18n('Dans un navigateur, seuls Ce jour-là, Un ancêtre, Photo du jour, Compte à rebours et Calculette se téléchargent en fichier .html à garder ouvert dans un onglet (sans personne vivante).'))}</p>
                <div class="dw-acts"><button type="button" class="button small secondary" data-dw-goall>🪟 ${esc(i18n('Widgets sur le bureau…'))}</button></div>`,
            onOpen: dg => dg.addEventListener('click', e => { if (e.target.closest('[data-dw-goall]')) { e.preventDefault(); dg.close(); openDialog(''); } }), onSubmit: () => {}});
    }
    const MONTHS = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre'];
    /** « 14 juillet 2027 », « 14/07/2027 », « 2027-07-14 » → « 2027-07-14 » ('' si on ne comprend pas) */
    const toIso = raw => {
        const s = String(raw || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim().replace(/^le\s+/, '').replace(/\s+/g, ' ');
        let m, y, mo, d;
        if ((m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s))) [y, mo, d] = [+m[1], +m[2], +m[3]];
        else if ((m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(s))) [d, mo, y] = [+m[1], +m[2], +m[3]];
        else if ((m = /^(1er|\d{1,2}) ([a-z]+)\.? (\d{4})$/.exec(s))) { d = m[1] === '1er' ? 1 : +m[1]; mo = MONTHS.findIndex(x => x.startsWith(m[2].slice(0, m[2].startsWith('juil') ? 4 : 3))) + 1; y = +m[3]; } // 4 lettres pour « juil » : sur 3, juin passerait devant
        if (!y || !mo || !d) return '';
        const dt = new Date(y, mo - 1, d); return dt.getMonth() === mo - 1 && dt.getDate() === d ? `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}` : '';
    };
    const isoLabel = iso => { const [y, m, d] = iso.split('-').map(Number); return `${d === 1 ? '1er' : d} ${['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'][m - 1]} ${y}`; };
    const CD_KEY = 'genealogie-desk-countdown';
    const cdRead = () => { try { const o = JSON.parse(localStorage.getItem(CD_KEY) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (_) { return {}; } };
    const cdWrite = o => { try { localStorage.setItem(CD_KEY, JSON.stringify(o)); } catch (_) {} };

    async function fileFor(kind, opts = {}) {
        const url = new URL('api.php', location.href); url.searchParams.set('action', 'desk_widget_file'); url.searchParams.set('kind', kind);
        if (opts.label) url.searchParams.set('label', opts.label); if (opts.date) url.searchParams.set('date', opts.date);
        const r = await fetch(url, {credentials: 'same-origin'});
        if (!r.ok || !/html/.test(r.headers.get('content-type') || '')) { const j = await r.json().catch(() => ({})); throw new Error(j.error || i18n('Le widget n’a pas pu être fabriqué.')); }
        const blob = await r.blob(), a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = `widget-${kind}.html`; document.body.appendChild(a); a.click();
        setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
        toast(i18n('Widget prêt : {file}. Ouvre-le d’un double-clic et garde l’onglet ouvert (ou épingle-le) : il change tout seul chaque jour.', {file: `widget-${kind}.html`}), 'success');
    }

    /** la fenêtre « 🪟 Widgets sur le bureau » ; focus = la sorte à mettre en avant */
    async function openDialog(focus = '') {
        const D = desk();
        let state = {widgets: {}, autostart: false, platform: ''};
        if (D) { try { state = await D.list() || state; } catch (_) {} }
        const cd = {label: cdRead().label || i18n('La cousinade'), date: cdRead().date || ''};
        const os = {darwin: 'Mac', win32: 'Windows', linux: 'Linux'}[state.platform] || i18n('ton ordinateur');
        const card = k => {
            const [ic, name, hint] = KINDS[k], w = state.widgets?.[k] || {}, on = !!w.open;
            const cdFields = k === 'countdown' ? `<div class="form-grid one-column dw-count"><label>${i18n('Quoi')}<input type="text" data-dw-cd="label" maxlength="60" value="${esc(cd.label)}"></label><label>${i18n('Le')}<input type="text" data-dw-cd="date" data-ui-date="nocal" value="${esc(cd.date ? isoLabel(cd.date) : '')}" placeholder="${esc(i18n('14 juillet 2027'))}"></label></div>` : '';
            const acts = D
                ? `<label class="ui-toggle"><input type="checkbox" data-dw-top="${k}"${w.onTop ? ' checked' : ''}><i></i>${i18n('Toujours au-dessus')}</label><div class="dw-acts">${on ? `<button type="button" class="button small secondary" data-dw-close="${k}">${i18n('× Retirer du bureau')}</button><button type="button" class="button small secondary" data-dw-open="${k}">${i18n('↻ Remettre à jour')}</button>` : `<button type="button" class="button small" data-dw-open="${k}">🪟 ${i18n('Mettre sur le bureau')}</button>`}</div>`
                : `<div class="dw-acts"><button type="button" class="button small" data-dw-file="${k}">${i18n('⤓ Télécharger le widget (.html)')}</button></div>`;
            return `<div class="dw-kind${on ? ' is-open' : ''}${focus === k ? ' is-focus' : ''}" data-dw-kind="${k}"><h4>${ic} ${esc(i18n(name))}</h4><p>${esc(i18n(hint))}</p>${cdFields}${acts}</div>`;
        };
        const DD = D?.openDash ? D : null;
        const prefs = {refresh: '1h', opacity: 0, cadreMode: 'same', cadre: {}, ...(state.prefs || {})};
        const SIZES = [['small', i18n('Petite')], ['medium', i18n('Moyenne', {ctx: 'medium'})], ['large', i18n('Grande')]];
        const dashRow = w => `<div class="dw-dash${w.open ? ' is-open' : ''}" data-dw-dash="${esc(w.id)}"><b>${esc(w.title || typeLabel(w.type))}</b><small>${esc(w.open ? i18n('Sur le bureau') : i18n('Pas sur le bureau'))}</small>
            <div class="dw-acts">${w.open ? `<button type="button" class="button small secondary" data-dw-dclose="${esc(w.id)}">${esc(i18n('✕ Retirer du bureau'))}</button>` : `<button type="button" class="button small" data-dw-dopen="${esc(w.id)}">🪟 ${esc(i18n('Remettre sur le bureau'))}</button>`}
            <label class="ui-toggle"><input type="checkbox" data-dw-dtop="${esc(w.id)}"${w.onTop ? ' checked' : ''}><i></i>${esc(i18n('📌 Toujours au-dessus'))}</label>
            <label class="dw-size">${esc(i18n('Taille'))} <select data-dw-dsize="${esc(w.id)}">${SIZES.map(([k, l]) => `<option value="${k}"${(w.size || 'medium') === k ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
            <button type="button" class="button small secondary" data-dw-dforget="${esc(w.id)}" title="${esc(i18n('Le retirer aussi de cette liste'))}">${esc(i18n('Oublier'))}</button></div></div>`;
        const dashHtml = () => DD
            ? `${(state.dash || []).length ? `<div class="dw-dashes">${state.dash.map(dashRow).join('')}</div>` : `${window.LCNDA_APP.empty(i18n('Aucun pour l’instant. Ouvre le ⋯ d’un widget du tableau de bord → 🪟 Mettre sur le bureau, ou choisis-en un ici.'))}`}
               <div class="dw-acts"><button type="button" class="button small" data-dw-pick>＋ ${esc(i18n('Choisir un widget…'))}</button></div><div data-dw-pickbox hidden></div>`
            : UI().notice?.('info', i18n('Les autres widgets du tableau de bord (Stats, Horloges du monde, tes widgets à toi…) se posent sur le bureau avec l’application de bureau LCNDA : dans un navigateur, ils ne se téléchargent pas en fichier.')) || '';
        const radio = (name, val, label, pc, cur) => `<label class="dw-opt"><input type="radio" name="${name}" value="${val}"${cur === val ? ' checked' : ''}><span><b>${esc(label)}</b><small>${esc(pc)}</small></span></label>`;
        const advHtml = () => DD ? `<details class="dw-adv"><summary>⚙️ ${esc(i18n('Réglages avancés'))} ▸</summary>
            <div class="dw-auto"><label class="ui-toggle"><input type="checkbox" data-dw-auto${state.autostart ? ' checked' : ''}><i></i>${esc(i18n('Démarrer avec l’ordinateur (les widgets s’ouvrent seuls, sans la grande fenêtre)'))}</label></div>
            <fieldset class="dw-field"><legend>${esc(i18n('Actualiser les widgets'))}</legend>
            ${radio('dw-refresh', '15m', i18n('Toutes les 15 minutes'), i18n('✓ toujours à jour · ✗ l’ordinateur travaille un peu plus'), prefs.refresh)}
            ${radio('dw-refresh', '1h', i18n('Toutes les heures (conseillé)'), i18n('✓ à jour sans y penser · ✗ un ajout de la dernière heure peut manquer'), prefs.refresh)}
            ${radio('dw-refresh', '1d', i18n('Chaque jour'), i18n('✓ très léger · ✗ les changements du jour attendent demain'), prefs.refresh)}
            ${radio('dw-refresh', 'manual', i18n('Seulement quand je clique ↻'), i18n('✓ rien ne bouge tout seul · ✗ il faut y penser'), prefs.refresh)}</fieldset>
            <label class="dw-field">${esc(i18n('Transparence de la petite fenêtre'))} <span data-dw-opv>${prefs.opacity} %</span><input type="range" min="0" max="40" step="5" value="${prefs.opacity}" data-dw-opacity></label>
            <fieldset class="dw-field"><legend>🖼 ${esc(i18n('Cadre'))}</legend>
            ${radio('dw-cadre', 'same', i18n('Le même que sur le tableau de bord (conseillé)'), i18n('✓ le widget se reconnaît d’un coup d’œil · ✗ un cadre épais prend de la place dans une petite fenêtre'), prefs.cadreMode)}
            ${radio('dw-cadre', 'own', i18n('Un autre pour le bureau'), i18n('✓ un cadre fin, discret sur le fond d’écran · ✗ un réglage de plus'), prefs.cadreMode)}
            <div class="dw-acts"><button type="button" class="button small secondary" data-dw-cadre${prefs.cadreMode === 'own' && ext.cadres ? '' : ' hidden'}>🖌 ${esc(i18n('Choisir le cadre du bureau…'))}</button></div></fieldset></details>` : '';
        const intro = D
            ? UI().notice?.('info', i18n('Les widgets se posent sur le bureau de {os}, dans une petite fenêtre sans cadre : glisse-la par son titre, elle retient sa place. Lecture seule : rien ne s’y modifie. Clic droit sur un widget : toujours au-dessus, ouvrir LCNDA, fermer.', {os})) || ''
            : UI().notice?.('warn', i18n('Tu utilises LCNDA dans un navigateur : les vrais widgets de bureau (petite fenêtre sans cadre, toujours au-dessus, au démarrage de l’ordinateur) demandent l’application de bureau LCNDA (PC, Mac, Linux). À la place, télécharge le widget : un fichier .html autonome, à ouvrir d’un double-clic et à garder dans un onglet ; sans personne vivante ni fiche confidentielle.')) || '';
        ext.openDialog({eyebrow: i18n('TABLEAU DE BORD'), title: '🪟 ' + i18n('Widgets sur le bureau'), wide: true, submitLabel: i18n('Fermer'),
            body: `${intro}<h3 class="dw-h">${esc(i18n('Les widgets à part'))}</h3><div class="dw-kinds">${Object.keys(KINDS).map(card).join('')}</div>
                <h3 class="dw-h">${esc(i18n('Les widgets du tableau de bord'))}</h3><div data-dw-dashbox>${dashHtml()}</div>
                ${D && !DD ? `<div class="dw-auto"><label class="ui-toggle"><input type="checkbox" data-dw-auto${state.autostart ? ' checked' : ''}><i></i>${i18n('Démarrer avec l’ordinateur (les widgets s’ouvrent seuls, sans la grande fenêtre)')}</label></div>` : advHtml()}`,
            onOpen: dg => {
                const repaint = async () => { if (D) { try { state = await D.list() || state; } catch (_) {} } dg.querySelector('.dw-kinds').innerHTML = Object.keys(KINDS).map(card).join(''); const db = dg.querySelector('[data-dw-dashbox]'); if (db) db.innerHTML = dashHtml(); UI()?.scan?.(dg); };
                const dashOf = id => (state.dash || []).find(x => x.id === id);
                const savePrefs = async patch => { Object.assign(prefs, patch); const r = await DD.setPrefs(prefs); if (r?.ok && r.prefs) Object.assign(prefs, r.prefs); state.prefs = {...prefs}; };
                const pick = () => {
                    const onPick = async x => { const type = typeof x === 'string' ? x : x?.type; if (!canDesk(type)) return; const live = storedWidgets().find(w => w.type === type); try { await putOnDesk(live || {type}); } catch (err) { toast(err.message, 'error'); } repaint(); };
                    if (ext.widgetPicker?.open) return ext.widgetPicker.open({where: 'desk', title: '🪟 ' + i18n('le bureau de l’ordinateur'), recommended: RECOMMENDED.filter(canDesk), allow: t => canDesk(t) || i18n('On y écrit ou on y choisit : il reste dans l’app.'), onPick});
                    // sans la fenêtre commune : une liste simple
                    const box = dg.querySelector('[data-dw-pickbox]'); if (!box) return;
                    const types = (A()?.orderedDashboardWidgetTypes?.(false) || (A()?.defaultDashboardBlocks || []).map(x => x[0])).map(t => (Array.isArray(t) ? t[0] : t)).filter(canDesk);
                    box.hidden = false;
                    box.innerHTML = `<div class="dw-pick"><label>${esc(i18n('Widget'))} <select data-dw-picksel>${types.map(t => `<option value="${esc(t)}">${esc(typeLabel(t))}</option>`).join('')}</select></label><button type="button" class="button small" data-dw-pickgo>🪟 ${esc(i18n('Mettre sur le bureau'))}</button></div>`;
                    box.querySelector('[data-dw-pickgo]').addEventListener('click', () => onPick(box.querySelector('[data-dw-picksel]').value));
                };
                dg.addEventListener('click', async e => {
                    const b = e.target.closest('button'); if (!b || !DD) return;
                    try {
                        if (b.matches('[data-dw-pick]')) { e.preventDefault(); return pick(); }
                        if (b.dataset.dwDopen) { e.preventDefault(); const r = await DD.reopenDash(b.dataset.dwDopen); if (!r?.ok) throw new Error(r?.error || i18n('Le widget n’a pas pu s’ouvrir.')); return repaint(); }
                        if (b.dataset.dwDclose) { e.preventDefault(); const id = b.dataset.dwDclose, w = dashOf(id); await DD.closeDash(id); A().undoToast ? A().undoToast(i18n('« {name} » retiré du bureau', {name: w?.title || ''}), {undo: async () => { await DD.reopenDash(id); repaint(); }}) : toast(i18n('Retiré du bureau.')); return repaint(); }
                        if (b.dataset.dwDforget) { e.preventDefault(); const id = b.dataset.dwDforget, w = dashOf(id); const r = await DD.forgetDash(id); const was = r?.was; A().undoToast ? A().undoToast(i18n('« {name} » oublié', {name: w?.title || ''}), {undo: async () => { if (was?.dash) { await DD.openDash(was.dash, {onTop: was.onTop, size: was.size}); if (!w?.open) await DD.closeDash(was.dash.id); } repaint(); }}) : toast(i18n('Oublié.')); return repaint(); }
                        if (b.matches('[data-dw-cadre]') && ext.cadres?.editor) { e.preventDefault(); ext.cadres.editor(b, prefs.cadre || {}, st => { savePrefs({cadreMode: 'own', cadre: ext.cadres.clean ? ext.cadres.clean(st) : st}); }, {title: i18n('Cadre des widgets sur le bureau'), sides: false}); }
                    } catch (err) { toast(err.message, 'error'); }
                });
                dg.addEventListener('change', async e => {
                    const t = e.target; if (!DD) return;
                    if (t.dataset.dwDtop) { await DD.setDash(t.dataset.dwDtop, {onTop: t.checked, size: dashOf(t.dataset.dwDtop)?.size || ''}); return repaint(); }
                    if (t.dataset.dwDsize) { await DD.setDash(t.dataset.dwDsize, {onTop: !!dashOf(t.dataset.dwDsize)?.onTop, size: t.value}); return repaint(); }
                    if (t.name === 'dw-refresh') return savePrefs({refresh: t.value});
                    if (t.name === 'dw-cadre') { dg.querySelector('[data-dw-cadre]')?.toggleAttribute('hidden', t.value !== 'own' || !ext.cadres); return savePrefs({cadreMode: t.value}); }
                    if (t.matches('[data-dw-opacity]')) return savePrefs({opacity: Number(t.value) || 0});
                });
                dg.addEventListener('input', e => { if (e.target.matches?.('[data-dw-opacity]')) { const v = dg.querySelector('[data-dw-opv]'); if (v) v.textContent = `${e.target.value} %`; } });
                const cdOpts = () => { const label = dg.querySelector('[data-dw-cd="label"]')?.value.trim().slice(0, 60) || i18n('La cousinade'); const raw = dg.querySelector('[data-dw-cd="date"]')?.value || ''; const date = toIso(raw); return {label, date, raw}; };
                const optsFor = k => { const o = {onTop: !!dg.querySelector(`[data-dw-top="${k}"]`)?.checked}; if (k === 'countdown') { const c = cdOpts(); o.label = c.label; o.date = c.date; } return o; };
                dg.addEventListener('click', async e => {
                    const b = e.target.closest('button'); if (!b) return;
                    try {
                        if (b.dataset.dwOpen || b.dataset.dwFile) {
                            const k = b.dataset.dwOpen || b.dataset.dwFile;
                            if (k === 'countdown') { const c = cdOpts(); if (!c.date) { const f = dg.querySelector('[data-dw-cd="date"]'); return UI()?.fail ? UI().fail(f, c.raw ? i18n('⛔ Je ne comprends pas cette date : écris par exemple « 14 juillet 2027 » ou « 14/07/2027 ».') : i18n('⛔ Donne la date du compte à rebours.')) : toast(i18n('Donne la date.'), 'error'); } cdWrite({label: c.label, date: c.date}); }
                            if (b.dataset.dwFile) return fileFor(k, optsFor(k));
                            const r = await D.open(k, optsFor(k)); if (!r?.ok) throw new Error(r?.error || i18n('Le widget n’a pas pu s’ouvrir.'));
                            toast(i18n('{icon} « {name} » est sur le bureau.', {icon: KINDS[k][0], name: i18n(KINDS[k][1])}), 'success'); return repaint();
                        }
                        if (b.dataset.dwClose) { const k = b.dataset.dwClose; await D.close(k); A().undoToast ? A().undoToast(i18n('« {name} » retiré du bureau', {name: i18n(KINDS[k][1])}), {undo: async () => { await D.open(k, optsFor(k)); repaint(); }}) : toast(i18n('Retiré du bureau.')); return repaint(); }
                    } catch (err) { toast(err.message, 'error'); }
                });
                dg.addEventListener('change', async e => {
                    const t = e.target;
                    if (t.dataset.dwTop && D) { const k = t.dataset.dwTop; if (state.widgets?.[k]?.open) { await D.open(k, optsFor(k)); repaint(); } else { await D.set?.(k, {onTop: t.checked}); } return; }
                    if (t.matches('[data-dw-auto]') && D) { const r = await D.autostart(t.checked); if (!r?.ok) { t.checked = !t.checked; return toast(r?.error || i18n('Ce réglage n’a pas pu être changé sur cet ordinateur.'), 'error'); } toast(t.checked ? i18n('Les widgets démarreront avec l’ordinateur.') : i18n('Les widgets ne démarreront plus avec l’ordinateur.'), 'success'); }
                });
                if (focus) setTimeout(() => dg.querySelector(`[data-dw-kind="${focus}"]`)?.scrollIntoView({block: 'nearest'}), 50);
            }, onSubmit: () => {}});
    }
    ext.deskWidgets = {open: openDialog, toIso, KINDS, FROM_DASH, DENY, canDesk, putOnDesk, fileFor};

    /* le bouton 🪟 sur les widgets du tableau de bord, et l'entrée en bas de sa colonne (sans toucher app-tableau-de-bord.js) */
    /* « 🪟 Mettre sur le bureau » dans le ⋯ (et le clic droit) de chaque widget qui le peut : le menu de l'app (UI.menuAt / UI.contextMenu)
       reçoit une ligne de plus quand il vient d'un widget du tableau de bord (comme heritage-cadres-pages.js), sans toucher app-tableau-de-bord.js */
    const widgetOf = from => {
        const card = from instanceof Element ? from.closest('#workspace [data-dashboard-widget]') : null; if (!card) return null;
        const id = card.dataset.dashboardWidget;
        return (A()?.dashboardBlockSettings?.()?.widgets || []).find(x => x.id === id) || (card.dataset.widgetType ? {id, type: card.dataset.widgetType} : null);
    };
    const deskItem = w => ({icon: '🪟', label: i18n('Mettre sur le bureau'), help: deskDash() ? i18n('Une petite fenêtre à part, en lecture seule, sur le bureau de l’ordinateur') : FROM_DASH[w.type] ? i18n('Un fichier .html autonome, sans personne vivante') : i18n('Avec l’application de bureau LCNDA'), run: () => putOnDesk(w).catch(err => toast(err.message, 'error'))});
    const augment = (items, from) => {
        if (!Array.isArray(items) || readOnlyHere() || items.some(it => it && it.icon === '🪟')) return items;
        if (!items.some(it => it && (it.icon === '✎' || it.icon === '⚙️' || it.icon === '⚙'))) return items; // le menu d'un widget (Régler…), pas un autre menu de la page
        const w = widgetOf(from); if (!w || !(canDesk(w.type) || FROM_DASH[w.type])) return items;
        const i = items.findIndex(it => it === '-'); const out = [...items]; out.splice(i < 0 ? out.length : i, 0, deskItem(w)); return out;
    };
    let lastCtx = null;
    document.addEventListener('contextmenu', e => { lastCtx = {el: e.target, t: Date.now()}; }, true);
    const wrapMenus = () => {
        const U = UI(); if (!U || IN_DESK_VIEW) return;
        if (U.menuAt && !U.menuAt.__desk) { const orig = U.menuAt; U.menuAt = function (anchor, items, opts) { try { const ctx = !(anchor instanceof Element) && lastCtx && Date.now() - lastCtx.t < 1000; items = augment(items, anchor instanceof Element ? anchor : ctx ? lastCtx.el : null); } catch (err) { console.error(err); } return orig.call(this, anchor, items, opts); }; U.menuAt.__desk = true; }
        if (U.contextMenu && !U.contextMenu.__desk) { const orig = U.contextMenu; U.contextMenu = function (e, items, o) { try { items = augment(items, e?.target); } catch (err) { console.error(err); } return orig.call(this, e, items, o); }; U.contextMenu.__desk = true; }
    };
    const decorate = () => {
        if (IN_DESK_VIEW) return;
        wrapMenus();
        // 🧮 la calculette flottante de l'app : « 🪟 Mettre sur le bureau »
        const ch = document.querySelector('#calculette .cm-head');
        if (ch && !ch.querySelector('[data-dw-put]')) { const b = document.createElement('button'); b.type = 'button'; b.className = 'icon-button small cm-ib'; b.dataset.dwPut = 'calc'; b.title = desk() ? i18n('🪟 Mettre la calculette sur le bureau (une petite fenêtre à part)') : i18n('🪟 Mettre la calculette sur le bureau (un fichier .html autonome)'); b.setAttribute('aria-label', i18n('Mettre sur le bureau')); b.textContent = '🪟'; const x = ch.querySelector('[data-cm-close]'); if (x) x.before(b); else ch.appendChild(b); }
        const foot = readOnlyHere() ? null : document.querySelector('.dashboard-footer-actions');
        if (foot && !foot.querySelector('[data-dw-all]')) { const b = document.createElement('button'); b.type = 'button'; b.className = 'button small secondary'; b.dataset.dwAll = '1'; b.textContent = '🪟 ' + i18n('Widgets sur le bureau…'); b.title = i18n('Ce jour-là, un ancêtre, la photo du jour, un compte à rebours, la calculette, et les widgets du tableau de bord : sur le bureau de l’ordinateur'); foot.appendChild(b); }
    };
    // ⏳ 🧰 Petits outils → Compte à rebours (app-outils-b.js) : « jusqu'à une date » lit la date comme ce widget et y renvoie
    Object.assign(ext.deskWidgets, {openDialog, isoLabel}); // ajouté à l'objet de la ligne 99 (open, toIso, KINDS…), sans le remplacer
    // « ↗ Ouvrir dans l'app » depuis la petite fenêtre d'un widget (electron/main.js → openInMainApp) : la grande fenêtre va à cet endroit
    if (!IN_DESK_VIEW) try { window.lcnda?.onCommand?.(cmd => {
        if (!String(cmd).startsWith('desk-open:')) return; const h = String(cmd).slice(10);
        if (!/^#[A-Za-z0-9_\-/]{0,100}$/.test(h)) return;
        if (location.hash === h) { const m = /^#personnes\/(\d+)/.exec(h); if (m) { A().state.currentPersonId = Number(m[1]); A().setModule('personnes'); } else A().setModule('dashboard'); } else location.hash = h;
    }); } catch (_) {}
    let raf = 0;
    if (!IN_DESK_VIEW) new MutationObserver(() => { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; decorate(); }); }).observe(document.body, {childList: true, subtree: true});
    document.addEventListener('click', e => {
        const b = e.target.closest?.('[data-dw-put], [data-dw-all]'); if (!b) return;
        e.preventDefault(); e.stopPropagation(); openDialog(b.dataset.dwPut || '');
    }, true);
})();
