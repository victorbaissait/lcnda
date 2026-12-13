/* LCNDA — 🧩 « Cette personne était… » : la LISTE PROPOSÉE par la fenêtre « 🧩 Profils… » d'une fiche, réglée une fois pour toutes.
 *
 *  Réglages → Apparence → Fiches personnes et animaux → « Liste « Cette personne était… » (profils et blocs proposés) » :
 *   - chaque profil (et chaque bloc ajouté) : proposé ou non (case), son ordre (glisser ⠿, ↑ ↓, Alt + ↑ / ↓), ★ favori (en haut de
 *     la fenêtre), « Nouvelle fiche » (coché d'office sur une fiche créée) ;
 *   - « Ajouter à la liste » : un bloc de la fiche (🗳️ Cartes d'électeur, ✊ Résistant, 🎖️ Poilu…, les cases de « Blocs à afficher
 *     sur la fiche ») ou un de « Mes blocs » à cocher fait pour les personnes ; coché dans la fenêtre, il s'affiche sur la fiche ;
 *   - « ↺ Revenir au réglage d'origine ». Chaque changement est gardé tout de suite, avec « ↶ Annuler » (undoLocalChange).
 *  Rien n'est jamais effacé : une fiche qui a un profil ou un bloc caché le garde, le montre, et la fenêtre l'affiche encore
 *  (« caché dans la liste ») tant qu'il est coché. Mode consultation et appareils invités : lecture seule.
 *
 *  Réglage : localStorage['genealogie-person-picker'] (copié dans la base comme tous les « genealogie-* », lib/settings.php) =
 *   {order: [ids], hidden: [ids], defaults: [ids], pins: [ids], extra: [ids des blocs ajoutés]} ; id = « p:<profil> »,
 *   « b:show_…_block » (case de la fiche) ou « c:<id> » (Mes blocs). Pas d'ordre gardé = les groupes de toujours, de A à Z.
 *  La fenêtre (heritage-profils.js, PF.openChooser) lit PF.pick.layout ; les blocs cochés partent avec set_profiles (flags) ou
 *  set_custom_block_flag (lib/profils.php, lib/heritage_more.php).
 */
(() => {
    'use strict';
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m))); // 🌐 app-i18n.js
    const ART = window.LCNDA_ART, PF = ART?.PF; if (!ART?.define || !PF) return;
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP, UI = () => window.LCNDA_UI || {};
    const esc = ART.util.esc;
    const KEY = 'genealogie-person-picker', BOX = 'pf-picker-config';
    const kiosk = () => document.body.classList.contains('is-kiosk');
    /** les cases « Blocs à afficher sur la fiche » (Identité) qu'on peut proposer aussi ici : [colonne, icône, nom, ce qu'il y a dedans] */
    const FLAGS = [
        ['show_voyage_block', '🚢', 'Départs / émigration', 'voyage, port, navire, destination'],
        ['show_placement_block', '👶', 'Enfant placé', 'nourrice, hospice, Assistance publique'],
        ['show_heraldry_block', '🛡️', 'Noblesse / blason', 'armoiries, devise, titre'],
        ['show_poilu_block', '🎖️', 'Poilu 14-18', 'régiments, blessures, journaux de marche'],
        ['show_resistance_block', '✊', 'Résistant', 'réseau, nom de guerre, arrestation, parcours'],
        ['show_voter_block', '🗳️', 'Cartes d’électeur', 'cartes, bureau de vote, dates des votes'],
        ['show_language_block', '🗣️', 'Langues', 'langues parlées par la personne'],
    ];

    /* ═════════ Le réglage ═════════ */
    const ids = v => (Array.isArray(v) ? [...new Set(v.filter(x => typeof x === 'string' && /^(p|b|c):[A-Za-z0-9_]{1,60}$/.test(x)))] : []);
    function cfg() {
        let v = null; try { v = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (_) { v = null; }
        if (!v || typeof v !== 'object' || Array.isArray(v)) v = {};
        return {order: ids(v.order), hidden: ids(v.hidden), defaults: ids(v.defaults), pins: ids(v.pins), extra: ids(v.extra).filter(x => !x.startsWith('p:'))};
    }
    const blank = c => !c.order.length && !c.hidden.length && !c.defaults.length && !c.pins.length && !c.extra.length;
    function write(c) { try { if (blank(c)) localStorage.removeItem(KEY); else localStorage.setItem(KEY, JSON.stringify(c)); } catch (_) {} }

    /* ═════════ Le catalogue : profils, cases de la fiche, Mes blocs ═════════ */
    let CB = null, cbAt = 0;
    async function loadCB(force = false) {
        if (CB && !force && Date.now() - cbAt < 60000) return CB;
        try { const r = await A().api('custom_blocks_defs'); cbAt = Date.now();
            CB = (r.blocks || []).filter(b => b.display === 'flag' && (!Array.isArray(b.targets) || b.targets.includes('person')))
                .map(b => ({id: `c:${Number(b.id)}`, kind: 'cblock', key: Number(b.id), label: String(b.name || ''), icon: b.icon || '🧩', desc: String(b.description || '').slice(0, 80), group: 'blocks'}));
        } catch (_) { CB = CB || []; }
        return CB;
    }
    const flagHidden = k => { try { return (ext.flagSettings?.().hidden || []).includes(k); } catch (_) { return false; } }; // « Proposé » décoché dans « Blocs à afficher sur demande »
    const flagEntries = () => FLAGS.map(([k, icon, label, desc]) => ({id: `b:${k}`, kind: 'flag', key: k, label: i18n(label), icon, desc: i18n(desc), group: 'blocks'}));
    const profEntries = () => PF.all().map(p => ({id: `p:${p.key}`, kind: 'profile', key: p.key, label: p.label, icon: p.icon, color: p.color, desc: p.desc, group: p.group, user: !!p.user}));
    const catalog = () => [...profEntries(), ...flagEntries(), ...(CB || [])];
    const groupIdx = g => { const i = PF.GROUPS.findIndex(x => x[0] === g); return i < 0 ? 99 : i; };
    /** l'ordre de départ : les profils par groupe puis de A à Z, puis les blocs */
    const defaultOrder = list => [...list].sort((a, b) => (a.kind === 'profile' ? 0 : 1) - (b.kind === 'profile' ? 0 : 1) || (a.kind === 'profile' && b.kind === 'profile' ? groupIdx(a.group) - groupIdx(b.group) || a.label.localeCompare(b.label, 'fr') : 0));
    /** les lignes de la liste (Réglages), dans l'ordre : tous les profils + les blocs ajoutés */
    function listed(c = cfg()) {
        const all = catalog().filter(e => e.kind === 'profile' || c.extra.includes(e.id)), byId = new Map(all.map(e => [e.id, e]));
        const def = defaultOrder(all).map(e => e.id);
        const ord = c.order.length ? [...c.order.filter(i => byId.has(i)), ...def.filter(i => !c.order.includes(i))] : def;
        return ord.map(i => byId.get(i));
    }
    const groupName = e => (e.kind === 'flag' ? i18n('Bloc de la fiche') : e.kind === 'cblock' ? i18n('Mon bloc') : i18n((PF.GROUPS.find(g => g[0] === e.group) || [, 'Autres profils'])[1]));

    /** la disposition de la fenêtre « 🧩 Profils de … » : ★ favoris en haut ; l'ordre choisi (une seule liste) ou les groupes de toujours */
    function layout({match = () => true, on = () => false} = {}) {
        const c = cfg();
        const show = listed(c).filter(e => !c.hidden.includes(e.id) || on(e)).map(e => ({...e, masked: c.hidden.includes(e.id), pin: c.pins.includes(e.id)})).filter(match);
        const top = show.filter(e => e.pin && !e.masked), rest = show.filter(e => !(e.pin && !e.masked)), out = [];
        if (top.length) out.push({key: 'pins', label: i18n('★ Favoris'), cls: 'is-pins', items: top});
        if (c.order.length) out.push({key: 'order', label: i18n('Dans l’ordre choisi'), items: rest});
        else { PF.GROUPS.forEach(([g, gl]) => out.push({key: g, label: gl, mine: g === 'mine', items: rest.filter(e => e.kind === 'profile' && e.group === g)})); out.push({key: 'blocks', label: i18n('Blocs de la fiche'), items: rest.filter(e => e.kind !== 'profile')}); }
        return out;
    }
    const labelOf = id => { const e = catalog().find(x => x.id === id); return e ? e.label : id; };
    /** « ⚙ Régler… » : Réglages → Fiches personnes et animaux, sur l'onglet « Sections et blocs » (là où est la liste), le cadre mis en évidence */
    const openSettings = () => { const st = A().state; if (!st) return; st.regATab = {...(st.regATab || {}), design_sheets: 'Sections et blocs'};
        if (window.LCNDA_SECTIONS?.openSheetsPage) window.LCNDA_SECTIONS.openSheetsPage(BOX); else { st.maintenanceTab = 'design_sheets'; A().setModule?.('maintenance'); } };
    PF.pick = {KEY, cfg, write, catalog, listed, layout, labelOf, openSettings, ready: () => loadCB(), FLAGS};

    /* ═════════ Réglages → Fiches personnes : la liste ═════════ */
    const rowHtml = (e, i, c, ro) => {
        const hid = c.hidden.includes(e.id), pin = c.pins.includes(e.id), def = c.defaults.includes(e.id), dis = ro ? 'disabled' : '';
        return `<div class="order-row has-visibility pfc-row${hid ? ' is-off' : ''}" data-order-key="${esc(e.id)}"><span class="order-grip" ${ro ? '' : 'draggable="true"'} aria-hidden="true">⠿</span><span class="order-number">${String(i + 1).padStart(2, '0')}</span>
            <label class="order-visible" title="${esc(i18n('Proposé dans la fenêtre « 🧩 Profils… »'))}"><input type="checkbox" data-pfc-show aria-label="${esc(i18n('Proposer « {nm} »', {nm: i18n(e.label)}))}" ${hid ? '' : 'checked'} ${dis}></label>
            <span class="pfc-name"><span class="pfc-ic" aria-hidden="true" style="--pf:${esc(e.kind === 'profile' ? PF.color(e.key) : '#6b7280')}">${esc(e.icon)}</span><b>${esc(e.label)}<small class="muted">${esc(groupName(e))}${hid ? ` · ${esc(i18n('caché'))}` : ''}</small></b></span>
            <span class="pfc-acts"><button type="button" class="icon-button small pfc-pin${pin ? ' is-on' : ''}" data-pfc-pin aria-pressed="${pin}" title="${esc(i18n('Favori : en haut de la fenêtre'))}" aria-label="${esc(i18n('Favori « {nm} »', {nm: i18n(e.label)}))}" ${dis}>${pin ? '★' : '☆'}</button>
                <label class="pfc-def" title="${esc(i18n('Coché d’office sur une nouvelle fiche'))}"><input type="checkbox" data-pfc-def aria-label="${esc(i18n('« {nm} » coché d’office sur une nouvelle fiche', {nm: i18n(e.label)}))}" ${def ? 'checked' : ''} ${dis || (hid ? 'disabled' : '')}><span>Nouvelle fiche</span></label>
                <button type="button" class="icon-button small" data-pfc-move="-1" title="Monter" aria-label="Monter" ${dis}>↑</button><button type="button" class="icon-button small" data-pfc-move="1" title="Descendre" aria-label="Descendre" ${dis}>↓</button>
                ${e.kind === 'profile' ? '' : `<button type="button" class="icon-button small" data-pfc-drop title="${esc(i18n('Retirer de la liste (rien n’est effacé sur les fiches)'))}" aria-label="${esc(i18n('Retirer « {nm} » de la liste', {nm: e.label}))}" ${dis}>✕</button>`}</span></div>`;
    };
    function panelHtml() {
        const c = cfg(), ro = kiosk(), L = listed(c);
        const addable = [...flagEntries().filter(e => !flagHidden(e.key)), ...(CB || [])].filter(e => !c.extra.includes(e.id));
        const n = L.filter(e => !c.hidden.includes(e.id)).length;
        return `<section class="person-block-config pfc-box" id="${BOX}"><header><span class="eyebrow">FICHES PERSONNES</span><h3>Liste « Cette personne était… » (profils et blocs proposés)</h3><p>Ce que propose la fenêtre « 🧩 Profils… » d’une fiche (Identité → « Blocs à afficher sur la fiche »). Décoche pour ne plus proposer ; glisse ⠿ (ou Alt + ↑ / ↓) pour changer l’ordre ; ☆ met en haut, dans les favoris ; « Nouvelle fiche » le coche d’office sur une fiche créée. Une fiche qui a déjà un profil ou un bloc caché le garde et le montre. C’est gardé tout de suite.</p></header>
            ${ro ? '<div class="ui-notice ui-notice-info"><span class="ui-notice-ic" aria-hidden="true">🔒</span><span>Mode consultation : rien ne peut être modifié.</span></div>' : ''}
            <div class="design-order-grid block-grid pfc-grid"><section class="maintenance-panel order-editor block-order-editor pfc-main"><div class="item-title-row"><h3>Ordre et choix</h3><small class="muted" data-pfc-count>${esc(i18n('{n} proposés sur {t}', {n, t: L.length}))}</small></div>
                <div class="order-list block-order-list pfc-list" id="pfc-order" data-ord-off data-dnd-off aria-label="${esc(i18n('Profils et blocs proposés'))}">${L.map((e, i) => rowHtml(e, i, c, ro)).join('')}</div>
                ${ro ? '' : `<div class="page-actions action-zone"><button class="button small secondary" type="button" data-pfc-reset ${blank(c) ? 'disabled' : ''} title="${esc(i18n('Tous les profils proposés, par groupe, de A à Z ; aucun bloc ajouté, aucun favori, rien coché d’office'))}">↺ Revenir au réglage d’origine</button></div>`}
            </section>
            <section class="maintenance-panel order-editor block-order-editor pfc-side"><div class="item-title-row"><h3>Ajouter à la liste</h3></div>
                <p class="muted">Un bloc de la fiche (Cartes d’électeur, Résistant, Poilu…) ou un de « Mes blocs » à cocher fait pour les personnes : coché dans la fenêtre, il s’affiche sur la fiche.</p>
                ${ro ? '' : `<div class="pfc-add">${addable.length ? `<label>Bloc<select data-pfc-addsel aria-label="${esc(i18n('Bloc à ajouter à la liste'))}">${addable.map(e => `<option value="${esc(e.id)}">${esc(`${e.icon} ${e.label}`)}${e.kind === 'cblock' ? ` (${esc(i18n('mon bloc'))})` : ''}</option>`).join('')}</select></label><button type="button" class="button small" data-pfc-add>＋ Ajouter</button>` : '<p class="muted">Tous les blocs sont déjà dans la liste.</p>'}</div>
                <div class="pfc-add"><button type="button" class="button small secondary" data-pfc-newprof>＋ Créer un profil…</button></div>`}
                <p class="muted pfc-note">Les profils que tu crées s’ajoutent tout seuls à la liste. Les blocs de « Mes blocs » : Réglages → 🧩 Éditeur de blocs (« à cocher sur la fiche », pour les personnes).</p>
            </section></div></section>`;
    }
    const after = () => { redraw(); ext.refreshView?.(); };
    /** un changement : gardé tout de suite, « ↶ Annuler » remet l'avant */
    const change = (msg, fn) => { const c = cfg(); fn(c); if (A().undoLocalChange) A().undoLocalChange(msg, [KEY], () => write(c), () => after()); else { write(c); A().toast?.('✓ Enregistré'); } redraw(); };
    function redraw(focusSel = '') {
        const box = document.getElementById(BOX); if (!box) return;
        box.outerHTML = panelHtml(); bind();
        const fresh = document.getElementById(BOX); UI().scan?.(fresh);
        if (focusSel) fresh.querySelector(focusSel)?.focus();
    }
    function move(id, dir) {
        const L = listed().map(e => e.id), i = L.indexOf(id), j = i + dir; if (i < 0 || j < 0 || j >= L.length) return false;
        L.splice(j, 0, L.splice(i, 1)[0]);
        change(i18n('« {nm} » déplacé dans la liste « Cette personne était… »', {nm: labelOf(id)}), c => { c.order = L; });
        return true;
    }
    function bind() {
        const box = document.getElementById(BOX); if (!box || box.dataset.pfcBound) return; box.dataset.pfcBound = '1';
        if (kiosk()) return; // lecture seule
        const list = box.querySelector('#pfc-order');
        if (list && A().setupDragOrder) A().setupDragOrder(list);
        list?.addEventListener('drop', e => e.preventDefault());
        list?.addEventListener('dragend', () => setTimeout(() => { const L = [...list.querySelectorAll('.order-row')].map(r => r.dataset.orderKey), old = listed().map(e => e.id); if (L.join() !== old.join()) change(i18n('Ordre de la liste « Cette personne était… » changé'), c => { c.order = L; }); }, 0));
        list?.addEventListener('keydown', e => {
            if (!e.altKey || !['ArrowUp', 'ArrowDown'].includes(e.key)) return; const row = e.target.closest('.order-row'); if (!row) return;
            e.preventDefault(); const id = row.dataset.orderKey, d = e.key === 'ArrowUp' ? -1 : 1;
            if (move(id, d)) document.querySelector(`#pfc-order [data-order-key="${CSS.escape(id)}"] [data-pfc-move="${d}"]`)?.focus();
        });
        box.addEventListener('change', e => {
            const row = e.target.closest('.order-row'), id = row?.dataset.orderKey, nm = id ? labelOf(id) : '';
            if (e.target.matches('[data-pfc-show]')) { const on = e.target.checked; change(i18n(on ? '« {nm} » proposé dans « Cette personne était… »' : '« {nm} » caché dans « Cette personne était… » (rien n’est effacé)', {nm}), c => { c.hidden = on ? c.hidden.filter(x => x !== id) : [...c.hidden, id]; }); document.querySelector(`#pfc-order [data-order-key="${CSS.escape(id)}"] [data-pfc-show]`)?.focus(); return; }
            if (e.target.matches('[data-pfc-def]')) { const on = e.target.checked; change(i18n(on ? '« {nm} » coché d’office sur une nouvelle fiche' : '« {nm} » n’est plus coché d’office', {nm}), c => { c.defaults = on ? [...c.defaults, id] : c.defaults.filter(x => x !== id); }); document.querySelector(`#pfc-order [data-order-key="${CSS.escape(id)}"] [data-pfc-def]`)?.focus(); }
        });
        box.addEventListener('click', async e => {
            const b = e.target.closest('button'); if (!b || b.disabled) return;
            const row = b.closest('.order-row'), id = row?.dataset.orderKey, nm = id ? labelOf(id) : '';
            if (b.matches('[data-pfc-move]')) { const d = Number(b.dataset.pfcMove); if (move(id, d)) document.querySelector(`#pfc-order [data-order-key="${CSS.escape(id)}"] [data-pfc-move="${d}"]`)?.focus(); return; }
            if (b.matches('[data-pfc-pin]')) { const on = b.getAttribute('aria-pressed') !== 'true'; change(i18n(on ? '« {nm} » mis dans les favoris' : '« {nm} » retiré des favoris', {nm}), c => { c.pins = on ? [...c.pins, id] : c.pins.filter(x => x !== id); }); document.querySelector(`#pfc-order [data-order-key="${CSS.escape(id)}"] [data-pfc-pin]`)?.focus(); return; }
            if (b.matches('[data-pfc-drop]')) { change(i18n('« {nm} » retiré de la liste « Cette personne était… »', {nm}), c => { c.extra = c.extra.filter(x => x !== id); ['order', 'hidden', 'defaults', 'pins'].forEach(k => { c[k] = c[k].filter(x => x !== id); }); }); return; }
            if (b.matches('[data-pfc-add]')) { const v = box.querySelector('[data-pfc-addsel]')?.value; if (!v) return; change(i18n('« {nm} » ajouté à la liste « Cette personne était… »', {nm: labelOf(v)}), c => { c.extra = [...c.extra, v]; }); document.querySelector(`#pfc-order [data-order-key="${CSS.escape(v)}"]`)?.scrollIntoView?.({block: 'nearest'}); return; }
            if (b.matches('[data-pfc-newprof]')) { const k = await PF.openWizard?.({}); if (k) redraw(); return; }
            if (b.matches('[data-pfc-reset]')) { if (A().undoLocalChange) A().undoLocalChange(i18n('Liste « Cette personne était… » remise au réglage d’origine'), [KEY], () => write({order: [], hidden: [], defaults: [], pins: [], extra: []}), () => after()); else write({order: [], hidden: [], defaults: [], pins: [], extra: []}); redraw(); }
        });
    }
    ext.designPanels = ext.designPanels || [];
    ext.designPanels.push(() => {
        if (!CB) loadCB().then(() => { if (document.getElementById(BOX)) redraw(); }); // « Mes blocs » arrivent un peu après
        setTimeout(bind, 0);
        return panelHtml();
    });
    // la page des Réglages redessinée sans passer par designPanels : rebrancher
    ext.afterDesign = ext.afterDesign || [];
    ext.afterDesign.push(() => bind());

    /* ═════════ Une nouvelle fiche : ce qui est coché d'office ═════════ */
    ext.afterNewPersonForm = ext.afterNewPersonForm || [];
    ext.afterNewPersonForm.push(form => {
        form.querySelector('[data-pfn-row]')?.remove();
        const c = cfg(); if (!c.defaults.length) return;
        const wanted = listed(c).filter(e => c.defaults.includes(e.id) && !c.hidden.includes(e.id));
        // les cases de la fiche : cochées ici même (elles partent avec la fiche)
        wanted.filter(e => e.kind === 'flag').forEach(e => { const i = form.elements[e.key]; if (i && i.type === 'checkbox') i.checked = true; });
        const art = form.querySelector('#person-is-artist');
        if (wanted.some(e => e.id === 'p:artist') && art && !art.checked) { art.checked = true; art.dispatchEvent(new Event('change', {bubbles: true})); }
        const rest = wanted.filter(e => e.kind === 'cblock' || (e.kind === 'profile' && e.key !== 'artist'));
        if (!rest.length) return;
        const line = form.querySelector('#person-artist-line'); if (!line) return;
        const row = document.createElement('div'); row.className = 'checkbox-line pf-formrow pfn-row'; row.dataset.pfFormrow = '1'; row.dataset.pfnRow = '1';
        row.innerHTML = `<span class="pf-fr-l">🧩 Cette personne était…</span><span class="pfn-list">${rest.map(e => `<label class="pfn-ck" style="--pf:${esc(e.kind === 'profile' ? PF.color(e.key) : '#6b7280')}"><input type="checkbox" data-pfn="${esc(e.id)}" checked> ${esc(e.icon)} ${esc(e.label)}</label>`).join('')}</span><small class="muted">${esc(i18n('cochés d’office (Réglages)'))}</small>`;
        line.after(row);
        const sync = () => { row.hidden = form.querySelector('[name=kind]:checked')?.value === 'animal'; };
        form.querySelectorAll('[name=kind]').forEach(r => r.addEventListener('change', sync)); sync();
    });
    ext.afterPersonSave = ext.afterPersonSave || [];
    ext.afterPersonSave.push(async (saved, form) => {
        const row = form.querySelector('[data-pfn-row]'), pid = Number(saved?.id); if (!row || !pid) return;
        const on = row.hidden ? [] : [...row.querySelectorAll('[data-pfn]:checked')].map(i => i.dataset.pfn);
        row.remove(); // une seule fois, pour cette fiche-là
        const profs = on.filter(x => x.startsWith('p:')).map(x => x.slice(2)), cbs = on.filter(x => x.startsWith('c:')).map(x => Number(x.slice(2)));
        if (profs.length) { const meta = k => ({key: k, label: ART.profiles[k]?.label || k, icon: ART.profiles[k]?.icon || ''}); await ART.write('set_profiles', {person_id: pid, on: profs.map(meta), off: []}); }
        for (const b of cbs) { try { await A().api('set_custom_block_flag', {}, {method: 'POST', body: {person_id: pid, block_id: b, on: 1}}); } catch (er) { A().toast?.(er.message, 'error'); } }
    });
})();
