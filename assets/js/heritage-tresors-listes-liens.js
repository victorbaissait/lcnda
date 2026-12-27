/**
 * ✨ Trésors ↔ 📋 Listes (lot 32, maquette docs/design/tresors-plus-12-listes.html — les choix « conseillé » de chaque « À décider ») :
 *  · « même chose » : le trésor et la liste montrent les MÊMES données (la table de la liste est la seule source) ;
 *    bandeau « 📋 Même chose que la liste : … ↗ » en haut du trésor et « ✨ Aussi dans les Trésors : … ↗ » en haut de la liste ;
 *  · « proche » / « partiel » : seulement les bandeaux (« 📋 Il y a aussi une liste : … ↗ ») ; les trésors qui lisent les Données :
 *    « 📋 Voir les données ↗ » ; une ligne, repliable ▴ (réglage « genealogie-tresors-liens ») ;
 *  · « 📋 Mettre dans la liste ? » : une fois, ligne par ligne, avec un aperçu ; rien n'est effacé (l'ancien reste 30 jours) ; ↶ Annuler ;
 *    ce qui était gardé sur cet ordinateur ne part dans la base qu'après le clic, et jamais s'il nomme un vivant ;
 *  · deux versions d'une même chose (modifiée ailleurs entre-temps) : « Ta version / L'autre version / Garder les deux » ;
 *  · 🌿 remèdes, 💬 phrases cultes, 🧭 valeurs : de nouvelles sortes de la Mémoire familiale (T.items / T.save / T.removeUndo les y lisent et écrivent) ;
 *  · 🏛️ le carnet de visite aux archives écrit dans le Planificateur de visite d'archives (ext.tresorLinks.archives) ;
 *  · la nouvelle liste 🪦 Sépultures (le module Cimetière + les visites notées dans le carnet de visite au cimetière).
 * Consultation et invités : lecture seule des deux côtés ; les listes privées (santé, vivants, cousinades…) n'y sont pas proposées.
 * Serveur : lib/tresors_listes.php (api.php?action=tresor_listes / tresor_listes_write).
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    ext.lists = ext.lists || {};
    const A = () => window.LCNDA_APP;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const kiosk = () => document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST;
    const ro = () => kiosk() || !!ext.L21?.ro?.();
    const T = () => ext.tresors?.T;
    const post = (action, body) => A().api(action, {}, {method: 'POST', body});

    /* ═════════ Les paires (l'inventaire de la maquette, plus ce lot) : [trésor, liste, sorte] — m même chose · p proche · x partiel · d données ═════════ */
    const PAIRS = [
        ['recettes', 'family_memories', 'm'], ['chansons', 'family_memories', 'm'], ['sens', 'family_memories', 'm'], ['dictionnaire-famille', 'family_memories', 'm'], ['surnoms', 'family_memories', 'm'],
        ['lettres', 'tr_letters', 'm'], ['bougie', 'tr_candles', 'm'], ['partage', 'tr_shares', 'm'], ['passeport-lieux', 'tr_stamps', 'm'], ['actes-manquants', 'tr_gaps', 'm'],
        ['passeports', 'passports', 'm'], ['gazette', 'gazettes', 'm'], ['lettre-famille', 'family_letters', 'm'], ['questionnaire', 'family_questions', 'm'], ['objets-famille', 'family_objects', 'm'],
        ['maisons', 'houses', 'm'], ['maison-famille', 'houses', 'm'], ['rappels', 'reminders', 'm'], ['message-entraide', 'help_requests', 'm'], ['carnet-archives', 'archive_visits', 'm'],
        ['arbre-animaux', 'pets', 'm'], ['langues-famille', 'languages', 'm'], ['sante-ancetres', 'health_family', 'm'], ['atlas-ecoles', 'creations_school', 'm'], ['signatures', 'signatures', 'm'],
        ['livre-actes', 'act_transcriptions_list', 'm'], ['annuaire-famille', 'living_contacts', 'm'], ['calendrier-famille', 'genea_calendar', 'm'], ['voyage-objet', 'family_objects', 'm'], ['qr-objets', 'family_objects', 'm'],
        ['entretien', 'audios', 'p'], ['mur-des-voix', 'audios', 'p'], ['galerie-ecritures', 'signatures', 'p'], ['en-service', 'census', 'p'], ['avez-vous-ce-document', 'family_papers', 'p'],
        ['bibliotheque-famille', 'family_objects', 'p'], ['musee-famille', 'family_objects', 'p'], ['musee-famille', 'family_papers', 'p'], ['kit-cousinade', 'cousinades', 'p'], ['plan-table-cousins', 'cousinades', 'p'],
        ['carnet-explorateur', 'villages', 'p'], ['carnet-explorateur', 'field_trips', 'p'], ['maisons-natales', 'field_trips', 'p'], ['village-chiffres', 'villages', 'p'], ['monument-famille', 'poilus_list', 'p'],
        ['nourrices', 'placements_list', 'p'], ['orphelins-famille', 'placements_list', 'p'], ['dots-contrats', 'probate', 'p'], ['dots-contrats', 'successions', 'p'], ['testaments', 'successions', 'p'],
        ['inventaire-illustre', 'probate', 'p'], ['metiers-lignee', 'occupations', 'p'], ['metiers-disparus', 'old_trades', 'p'], ['noces-carnet', 'families_list', 'p'], ['livre-noms', 'surnames_list', 'p'],
        ['defi-5-generations', 'sosa', 'p'], ['parrainage-recherche', 'research_journal', 'p'], ['pays-famille', 'pays_chiffres', 'p'], ['ce-qu-il-a-traverse', 'historical_context', 'p'], ['une-du-jour', 'world_events', 'p'],
        ['anniversaires-ronds', 'genea_calendar', 'p'], ['calendrier-perpetuel', 'genea_calendar', 'p'], ['valise-emigrant', 'voyages_list', 'p'],
        ['fetes-famille', 'cousinades', 'x'], ['carnet-cimetiere', 'field_trips', 'x'], ['carnet-route', 'grands_mouvements', 'x'], ['trouvailles-annee', 'research_journal', 'x'], ['mur-enigmes', 'fragile_branches', 'x'],
        ['racines-profondes', 'closed_branches', 'x'], ['arbre-parrains', 'cited_names', 'x'], ['blason', 'coats_of_arms', 'x'], ['carte-postale', 'postcards', 'x'], ['ciel', 'lune_eclipses', 'x'],
        ['hier-aujourdhui', 'old_maps', 'x'], ['refaire-photo', 'place_images', 'x'],
        // lot 32 : les nouvelles sortes de la Mémoire familiale, la liste 🪦 Sépultures, et les nouveaux trésors
        ['remedes', 'family_memories', 'm'], ['qui-a-dit', 'family_memories', 'm'], ['valeurs-famille', 'family_memories', 'm'], ['carnet-cimetiere', 'sepultures', 'm'],
        ['carnet-genealogiste', 'research_journal', 'm'], ['budget-cousinade', 'cousinades', 'm'], ['voyage-sources', 'field_trips', 'm'], ['classer-papiers', 'family_papers', 'm'],
        ['numeriser-albums', 'family_papers', 'm'], ['livret-ceremonie', 'press_ads', 'p'], ['voyage-sources', 'courriers', 'p'], ['si-je-ne-suis-plus-la', 'research_journal', 'p'],
    ];
    const DATA = {'potager-autrefois': ['tf_potager'], 'animaux-ferme': ['tr_races'], 'dictee-certificat': ['ti_ecole'], 'survivre-1850': ['l8a_budgets'], 'quiz-gentiles': ['tm_noms'], 'blind-test': ['l9a_chansons'],
        'tubes-epoque': ['wikidata_chansons'], 'prenoms-bebe': ['tr_prenoms'], 'prenom-origine': ['tr_prenoms'], herbier: ['l9a_fleurs', 'tq_arbres'], 'rues-nom': ['cc_rues', 'ln2_rues'], 'village-chiffres': ['hist_communes'],
        'jeux-autrefois': ['td_jeux'], 'menu-noces': ['cc_plats'], 'vieux-mots': ['tm_mots', 'tx_mots_latin'], 'dater-photo': ['et_photos', 'epg_reperes'], 'defile-mode': ['et_mode'], 'prix-des-choses': ['prix_europe'],
        'juste-prix': ['prix_europe'], 'almanach-annee': ['l10r_dictons', 'l8c_foires'], 'monument-famille': ['pm_monuments', 'tn_monuments'], 'berceau-nom': ['l10t_nom'], coincidences: ['l8c_dates'], 'intrus-epoque': ['et_nouveautes', 'l9a_marques']};
    Object.entries(DATA).forEach(([k, ls]) => ls.forEach(l => PAIRS.push([k, 'data_' + l, 'd'])));
    /** jamais proposées en consultation ni à un invité (des vivants, de la santé, des cousins) */
    const PRIVATE = new Set(['health_family', 'living_contacts', 'cousinades', 'family_questions', 'help_requests', 'tr_shares', 'tr_letters', 'courriers', 'reminders']);
    const NO_KIOSK_TR = new Set(['si-je-ne-suis-plus-la', 'budget-cousinade', 'annuaire-famille', 'partage', 'sante-ancetres']);
    const listLabel = key => (A()?.defaultListTypes || []).find(x => x[0] === key)?.[2] || '';
    const feat = key => (ext.tresorFeatures || []).find(f => f.key === key);
    /** les paires qui existent vraiment ici (la liste est connue, le trésor aussi), sans le privé en consultation */
    const live = () => PAIRS.filter(([t, l]) => feat(t) && listLabel(l) && !(kiosk() && (PRIVATE.has(l) || NO_KIOSK_TR.has(t))));
    const N = s => s;
    const KIND_TXT = {m: N('Même chose que la liste'), p: N('Il y a aussi une liste'), x: N('Il y a aussi une liste'), d: N('Voir les données')};

    /* ═════════ réglages : le bandeau replié (réglages du site) ; ce qui a été mis dans la liste (sur cet ordinateur) ═════════ */
    const P_KEY = 'genealogie-tresors-liens', ICI = 'genealogie-tresors-liens-ici';
    const getJ = k => { try { return JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch (_) { return {}; } };
    const setJ = (k, o) => { try { localStorage.setItem(k, JSON.stringify(o)); } catch (_) {} };
    const folded = () => !!getJ(P_KEY).fold;
    const setFolded = v => { if (!kiosk()) setJ(P_KEY, {...getJ(P_KEY), fold: !!v}); };
    const moved = (k, v) => { if (kiosk()) return; const o = getJ(ICI); o.moved = {...(o.moved || {}), [k]: v}; setJ(ICI, o); };

    const CSS = `.h-tl-band{display:flex;align-items:center;gap:8px;min-width:0;max-width:100%;border:2px solid var(--ink,#111);background:var(--card-bg,#fff);color:inherit;box-shadow:var(--shadow-small,3px 3px 0 #2a7de1);padding:4px 8px;margin:0 0 12px;border-radius:0;font-size:14px}
.h-tl-band .h-tl-in{flex:1 1 auto;min-width:0;overflow-x:auto;white-space:nowrap;scrollbar-width:thin}
.h-tl-band button.h-tl-a{font:inherit;font-weight:700;background:none;border:0;padding:2px 0;color:var(--blue,#2a7de1);cursor:pointer;text-decoration:underline;white-space:nowrap}
.h-tl-band .h-tl-sep{opacity:.6;margin:0 6px}
.h-tl-band .h-tl-fold{font:inherit;font-weight:800;border:2px solid var(--ink,#111);background:transparent;color:inherit;min-width:32px;min-height:28px;cursor:pointer;border-radius:0;flex:0 0 auto}
.h-tl-band .h-tl-move{flex:0 0 auto;white-space:nowrap}
.h-tl-band.is-folded .h-tl-in .h-tl-full{display:none}
.h-tl-band:not(.is-folded) .h-tl-short{display:none}
.h-tl-prev{list-style:none;margin:0;padding:0;display:grid;gap:6px;max-height:50vh;overflow:auto}
.h-tl-prev li{border:2px solid var(--ink,#111);padding:6px 8px;display:flex;gap:8px;align-items:flex-start;min-width:0;overflow-wrap:anywhere}
.h-tl-prev li.is-off{opacity:.55}
.h-tl-two{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:10px;margin:0 0 10px}
.h-tl-two>div{border:2px solid var(--ink,#111);padding:8px;min-width:0;overflow-wrap:anywhere;white-space:pre-wrap}
.h-tl-two h4{margin:0 0 6px;white-space:normal}
.h-tl-picks{display:flex;flex-wrap:wrap;gap:8px}
@media (max-width:700px){.h-tl-band .h-tl-in{white-space:normal;overflow:visible;overflow-wrap:anywhere}.h-tl-band button.h-tl-a{white-space:normal;text-align:left}}`;
    const css = () => { if (document.getElementById('h-tl-css')) return; const st = document.createElement('style'); st.id = 'h-tl-css'; st.textContent = CSS; document.head.appendChild(st); };

    /* ═════════ ouvrir une liste (les Données par leur moteur) ═════════ */
    const openList = key => {
        if (key.startsWith('data_') && ext.dataListsEngine?.open) return ext.dataListsEngine.open(key.slice(5));
        const a = A(); a.state.listType = key; a.persistUiState?.(); a.setModule('listes');
    };

    /* ═════════ « 📋 Mettre dans la liste ? » : ce qui peut passer dans la liste, ligne par ligne ═════════ */
    const MEM_KIND = {remedes: 'remedy', 'qui-a-dit': 'quote', 'valeurs-famille': 'value'};
    const MOVERS = {};
    Object.entries(MEM_KIND).forEach(([key, kind]) => {
        MOVERS[key] = {
            async find(Tr) { const tr = await Tr.tree(), rows = await (Tr._tlItems0 || Tr.items)(kind).catch(() => []);
                return rows.filter(x => Number(x.id) > 0 && !x.data?._moved).map(x => { const p = x.person_id && tr.byId.get(Number(x.person_id));
                    return {id: x.id, text: [x.title || x.data?.value || i18n('Sans titre'), p ? Tr.name(p) : ''].filter(Boolean).join(' · ')}; }); },
            async run(Tr, ids) { const r = await post('tresor_listes_write', {op: 'mem_adopt', ids}), pairs = r?.pairs || r?.result?.pairs || [];
                return {n: pairs.length, undo: () => post('tresor_listes_write', {op: 'mem_unadopt', pairs})}; },
        };
    });
    MOVERS['carnet-archives'] = {
        async find(Tr) { const L = ext.L29f; if (!L?.data) return []; const mine = L.data('carnet').items || {}, keys = Object.keys(mine).filter(k => !mine[k]?._id && (mine[k]?.cote || mine[k]?.vu)); if (!keys.length) return [];
            const tr = await Tr.tree(), g = await L.get(Tr, 'gaps', {gen: '10'}).catch(() => ({})), byKey = new Map((g.items || []).map(it => [it.key, it])), arch = new Map((g.archives || []).map(a => [a.key, a.label]));
            // jamais un vivant ni une fiche confidentielle : la ligne reste sur cet ordinateur
            return keys.map(k => { const it = byKey.get(k), p = it && tr.byId.get(Number(it.person_id)); if (!it || !p || !ext.L21?.safe?.(p)) return null;
                const title = `${L.gapKind ? L.gapKind(it.kind) : ''} · ${Tr.name(p)}`;
                return {id: k, text: `${title}${mine[k].cote ? ' — ' + i18n('cote {ref}', {ref: mine[k].cote}) : ''}${mine[k].vu ? ' — ' + i18n('vu') : ''}`, meta: {key: k, title, place: it.place || '', depot: arch.get(it.archive) || it.archive || ''}}; }).filter(Boolean); },
        async run(Tr, ids, rows) { const L = ext.L29f, d = L.data('carnet'), items = d.items || {}, done = [];
            for (const r of rows.filter(x => ids.includes(x.id))) { const m = items[r.id]; if (!m) continue; await archives.put(m, r.meta); done.push(r.id); }
            L.setData('carnet', {...d, items});
            return {n: done.length, undo: async () => { const dd = L.data('carnet'), its = dd.items || {};
                for (const k of done) { const m = its[k]; if (m?._id) { await A().api('delete_archive_visit_item', {}, {method: 'POST', body: {id: m._id}}).catch(() => {}); delete m._id; delete m._visit; } }
                L.setData('carnet', {...dd, items: its}); }}; },
    };
    async function moveDialog(key, page) {
        const Tr = T(), mv = MOVERS[key]; if (!Tr || !mv || ro()) return;
        let rows = []; try { rows = await mv.find(Tr); } catch (err) { A().toast(err.message || String(err), 'error'); return; }
        if (!rows.length) { A().toast(i18n('Tout est déjà dans la liste.'), 'success'); return; }
        const pl = (PAIRS.find(p => p[0] === key && p[2] === 'm') || [])[1], label = i18n(listLabel(pl) || '');
        ext.openDialog({eyebrow: i18n('TRÉSORS ↔ LISTES'), title: i18n('📋 Mettre dans la liste ?'), submitLabel: i18n('📋 Mettre dans la liste'), wide: true,
            body: `<p>${esc(i18n('Ces lignes iront dans la liste « {list} ». Rien n’est effacé : l’ancienne version reste encore 30 jours, et ↶ Annuler remet tout comme avant.', {list: label}))}</p>
                <ul class="h-tl-prev" data-tl-prev>${rows.map(r => `<li><label class="checkbox-line"><input type="checkbox" name="tl_row" value="${esc(r.id)}" checked> ${esc(r.text)}</label></li>`).join('')}</ul>`,
            onOpen: d => d.addEventListener('change', e => { const li = e.target.closest('li'); if (li) li.classList.toggle('is-off', !e.target.checked); }),
            onSubmit: async form => {
                const ids = [...form.querySelectorAll('[name=tl_row]:checked')].map(x => (rows.find(r => String(r.id) === x.value) || {}).id).filter(x => x != null);
                if (!ids.length) { A().toast(i18n('Coche au moins une ligne.'), 'error'); return false; }
                try { const r = await mv.run(Tr, ids, rows); moved(key, new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10));
                    const again = () => { if (document.querySelector(`[data-tr-page="${key}"]`)) ext.tresors.open(key); };
                    A().undoToast(i18n('{n} ligne(s) mise(s) dans la liste « {list} ».', {n: String(r.n), list: label}), {undo: async () => { await r.undo(); again(); }}); again();
                } catch (err) { A().toast(err.message || String(err), 'error'); return false; }
                return true;
            }});
    }

    /* ═════════ le bandeau du trésor (au-dessus de la page) ═════════ */
    function trBand(page, key) {
        if (!page || page.querySelector(':scope > [data-tl-band]')) return;
        const mine = live().filter(p => p[0] === key); if (!mine.length) return;
        css();
        const by = k => mine.filter(p => (k === 'p' ? p[2] === 'p' || p[2] === 'x' : p[2] === k));
        const parts = ['m', 'p', 'd'].map(k => { const ls = by(k); if (!ls.length) return '';
            return `${esc(i18n(KIND_TXT[k]))} : ${[...new Set(ls.map(p => p[1]))].map(l => `<button type="button" class="h-tl-a" data-tl-list="${esc(l)}">${esc(i18n(listLabel(l)))} ↗</button>`).join('<span class="h-tl-sep">·</span>')}`; }).filter(Boolean);
        const band = document.createElement('div'); band.className = 'h-tl-band h-tr-noprint' + (folded() ? ' is-folded' : ''); band.dataset.tlBand = key; band.setAttribute('role', 'note');
        const short = i18n('📋 {n} liste(s) liée(s)', {n: String(new Set(mine.map(p => p[1])).size)});
        band.innerHTML = `<span class="h-tl-in"><span class="h-tl-full">📋 ${parts.join('<span class="h-tl-sep">│</span>')}</span><span class="h-tl-short">${esc(short)}</span></span>
            <span data-tl-move-slot></span><button type="button" class="h-tl-fold" data-tl-fold aria-expanded="${!folded()}" title="${esc(i18n('Replier / déplier'))}">${folded() ? '▾' : '▴'}</button>`;
        const body = page.querySelector('[data-tr-body]'); if (body) body.before(band); else page.appendChild(band);
        if (MOVERS[key] && !ro()) MOVERS[key].find(T()).then(rows => { if (!rows.length || !band.isConnected) return;
            band.querySelector('[data-tl-move-slot]').innerHTML = `<button type="button" class="button small h-tl-move" data-tl-move="${esc(key)}" title="${esc(i18n('{n} ligne(s) gardée(s) ici seulement', {n: String(rows.length)}))}">${esc(i18n('📋 Mettre dans la liste ?'))}</button>`; }).catch(() => {});
    }
    const wrapPageTools = () => { const pt = ext.tresorPageTools; if (!pt || pt._tl) return false; const w = (page, key) => { try { pt(page, key); } finally { try { trBand(page, key); } catch (e) { console.error(e); } } }; w._tl = true; ext.tresorPageTools = w; return true; };
    if (!wrapPageTools()) document.addEventListener('DOMContentLoaded', wrapPageTools, {once: true});
    setTimeout(wrapPageTools, 0);

    /* ═════════ le bandeau de la liste : « ✨ Aussi dans les Trésors » ═════════ */
    function listBand() {
        const a = A(), ws = a?.$?.('#workspace'); if (!ws || a.state.module !== 'listes') return;
        const type = a.state.listType, head = ws.querySelector(':scope > section .page-header, :scope > .page .page-header'); if (!head) return;
        const old = ws.querySelector('[data-tl-lband]'); if (old && old.dataset.tlLband === type) return; old?.remove();
        const trs = [...new Set(live().filter(p => p[1] === type).map(p => p[0]))]; if (!trs.length) return;
        css();
        const band = document.createElement('div'); band.className = 'h-tl-band' + (folded() ? ' is-folded' : ''); band.dataset.tlLband = type; band.setAttribute('role', 'note');
        band.innerHTML = `<span class="h-tl-in"><span class="h-tl-full">✨ ${esc(i18n('Aussi dans les Trésors'))} : ${trs.map(k => { const f = feat(k); return `<button type="button" class="h-tl-a" data-tl-tr="${esc(k)}">${esc(f.icon)} ${esc(i18n(f.title))} ↗</button>`; }).join('<span class="h-tl-sep">·</span>')}</span>
            <span class="h-tl-short">${esc(i18n('✨ {n} trésor(s) lié(s)', {n: String(trs.length)}))}</span></span><button type="button" class="h-tl-fold" data-tl-fold aria-expanded="${!folded()}" title="${esc(i18n('Replier / déplier'))}">${folded() ? '▾' : '▴'}</button>`;
        head.after(band);
    }
    let raf = 0;
    const watch = () => { const ws = A()?.$?.('#workspace'); if (!ws || ws._tl) return !!ws; ws._tl = true;
        new MutationObserver(() => { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; try { listBand(); } catch (e) { console.error(e); } }); }).observe(ws, {childList: true, subtree: true}); return true; };
    if (!watch()) document.addEventListener('DOMContentLoaded', () => { watch(); listBand(); }, {once: true});

    document.addEventListener('click', e => {
        const l = e.target.closest?.('[data-tl-list]'); if (l) { e.preventDefault(); openList(l.dataset.tlList); return; }
        const t = e.target.closest?.('[data-tl-tr]'); if (t) { e.preventDefault(); ext.tresors?.open(t.dataset.tlTr); return; }
        const f = e.target.closest?.('[data-tl-fold]'); if (f) { const b = f.closest('.h-tl-band'), v = !b.classList.contains('is-folded'); setFolded(v);
            document.querySelectorAll('.h-tl-band').forEach(x => { x.classList.toggle('is-folded', v); const fb = x.querySelector('[data-tl-fold]'); fb.textContent = v ? '▾' : '▴'; fb.setAttribute('aria-expanded', String(!v)); }); return; }
        const m = e.target.closest?.('[data-tl-move]'); if (m) moveDialog(m.dataset.tlMove, m.closest('.h-tr-page'));
    });

    /* ═════════ deux versions : « Ta version / L'autre version / Garder les deux » ═════════ */
    /** fields : [[clé, libellé]] ; rend 'mine' | 'other' | 'both' | null (fermé) */
    const conflict = ({mine, other, fields, what = ''}) => new Promise(res => { let done = false;
        const show = o => fields.map(([k, l]) => (o?.[k] ? `<b>${esc(l)}</b> : ${esc(o[k])}` : '')).filter(Boolean).join('\n');
        ext.openDialog({eyebrow: i18n('TRÉSORS ↔ LISTES'), title: i18n('Deux versions de « {what} »', {what}), submitLabel: i18n('Fermer'), wide: true,
            body: `<p>${esc(i18n('Elle a été modifiée ailleurs (dans la liste, ou sur un autre écran) pendant que tu l’écrivais. Laquelle garder ?'))}</p>
                <div class="h-tl-two"><div><h4>${esc(i18n('Ta version'))}</h4>${show(mine)}</div><div><h4>${esc(i18n('L’autre version'))}</h4>${show(other)}</div></div>
                <div class="h-tl-picks"><button type="button" class="button" data-tl-pick="mine">${esc(i18n('Ta version'))}</button><button type="button" class="button secondary" data-tl-pick="other">${esc(i18n('L’autre version'))}</button><button type="button" class="button secondary" data-tl-pick="both">${esc(i18n('Garder les deux'))}</button></div>`,
            onOpen: d => { css(); d.addEventListener('click', e => { const b = e.target.closest('[data-tl-pick]'); if (!b) return; done = true; res(b.dataset.tlPick); d.close(); }); d.addEventListener('close', () => { if (!done) res(null); }, {once: true}); },
            onSubmit: () => true});
    });

    /* ═════════ 🌿 💬 🧭 dans la Mémoire familiale : T.items / T.save / T.removeUndo (ids négatifs = « m12 ») ═════════ */
    const MEM = new Set(Object.values(MEM_KIND));
    const wrapT = () => { const Tr = T(); if (!Tr || Tr._tl32) return !!Tr; Tr._tl32 = true;
        const items0 = Tr.items, save0 = Tr.save, rm0 = Tr.removeUndo.bind(Tr); Tr._tlItems0 = items0;
        Tr.items = async (kind, pid = 0) => { if (!MEM.has(kind)) return items0(kind, pid);
            const [old, mem] = await Promise.all([items0(kind, pid).catch(() => []), Tr.api('tresor_memories', {kind, ...(pid ? {person_id: pid} : {})}).then(r => r.items || []).catch(() => [])]);
            return [...mem.map(m => ({...m, id: -Number(m.mid), person_id: m.person_id ?? (Number(m.data?.from) || null)})), ...old.filter(x => !x.data?._moved)]; };
        Tr.save = item => { if (!MEM.has(item?.kind) || Number(item.id) > 0) return save0(item);
            const data = {...(item.data || {})}; if (item.person_id && !data.from) data.from = String(item.person_id);
            const it = {...item, data}; if (Number(item.id) < 0) it.id = 'm' + -Number(item.id); else delete it.id;
            return Tr.post('tresor_memory_write', {op: 'save', item: it}).then(r => { const id = (r?.result || r)?.id; return {...r, id: /^m\d+$/.test(String(id)) ? -Number(String(id).slice(1)) : id}; }); };
        Tr.removeUndo = (id, o = {}) => (Number(id) < 0 ? rm0('m' + -Number(id), {...o, mem: true}) : rm0(id, o));
        return true; };
    if (!wrapT()) document.addEventListener('DOMContentLoaded', wrapT, {once: true});
    setTimeout(wrapT, 0);

    /* ═════════ 🏛️ le carnet de visite aux archives ↔ le Planificateur de visite d'archives ═════════ */
    const TAG = '#carnet ';
    let plansP = null;
    const plans = (force = false) => { if (!plansP || force) plansP = A().api('archive_visit_plans').then(r => r.plans || []).catch(e => { plansP = null; throw e; }); return plansP; };
    const archives = {
        /** ce que la liste sait (prioritaire) + ce qui n'est encore que sur cet ordinateur */
        async load(local) { const items = {...(local?.items || {})}, ps = await plans(true);
            ps.forEach(pl => (pl.items || []).forEach(it => { const m = /#carnet (\S+)/.exec(String(it.notes || '')); if (!m) return;
                items[m[1]] = {...(items[m[1]] || {}), cote: it.archive_reference === '?' ? '' : String(it.archive_reference || ''), vu: !!Number(it.checked), _id: Number(it.id), _visit: Number(it.visit_id), _t: it.title, _pl: it.place_label}; }));
            return {items}; },
        /** écrit une ligne (la crée au besoin, dans la feuille de mission du dépôt) */
        async put(m, meta = {}) {
            if (ro()) return;
            if (!m._id) {
                const depot = String(meta.depot || '').trim() || i18n('Archives'); let pl = (await plans()).find(p => p.archive_center === depot && String(p.notes || '').includes('#carnet'));
                if (!pl) { const r = await post('save_archive_visit_plan', {archive_center: depot, title: i18n('🏛️ Carnet de visite — {depot}', {depot}), notes: '#carnet'}); pl = {id: (r?.result || r).id, archive_center: depot, notes: '#carnet', items: []}; plansP = null; }
                m._visit = pl.id; m._t = meta.title || ''; m._pl = meta.place || ''; m._k = meta.key;
            }
            const r = await post('save_archive_visit_item', {id: m._id || 0, visit_id: m._visit, archive_reference: m.cote || '?', title: m._t || '', place_label: m._pl || '', notes: TAG + (m._k || meta.key || ''), checked: m.vu ? 1 : 0});
            m._id = (r?.result || r).id || m._id; plansP = null;
        },
    };

    /* ═════════ 🪦 la liste « Sépultures » (le module Cimetière + les inhumations notées + les visites du carnet) ═════════ */
    const SEP = ['sepultures', '37i', N('🪦 Sépultures')];
    const register = () => { const L = A()?.defaultListTypes; if (Array.isArray(L) && !L.some(x => x[0] === SEP[0])) { const i = L.findIndex(x => x[0] === 'tr_gaps'); L.splice(i < 0 ? L.length : i + 1, 0, SEP); } };
    // (les listes connues d'app-listes.js n'ont pas « sepultures » : elle passe par ext.listHandler, enchaîné à celui d'avant)
    const handler = () => { const prev = ext.listHandler; if (prev?._tl) return; const h = type => (type === SEP[0] ? (tok => ext.lists.sepultures(tok)) : prev?.(type) || null); h._tl = true; ext.listHandler = h;
        const g = (ext.listGroupDefaults || []).find(x => x[0] === 'g_tresors'); if (g && Array.isArray(g[3]) && !g[3].includes(SEP[0])) g[3].push(SEP[0]); };
    register(); handler(); document.addEventListener('DOMContentLoaded', () => { register(); handler(); setTimeout(handler, 0); }, {once: true});
    ext.lists.sepultures = async token => {
        const a = A(), S = a.state, ws = a.$('#workspace'), ok = () => token === S.workspaceToken && S.module === 'listes', Tr = T(), Y = ext.L27b, UI = window.LCNDA_UI;
        if (!Tr || !Y?.graves) { ws.innerHTML = `<section class="page">${a.empty(i18n('Les Trésors n’ont pas pu se charger.'))}</section>`; return; }
        let tr, g, visits = new Map();
        try { [tr, g] = await Promise.all([Tr.tree(), Y.get(Tr, 'graves')]); if (!kiosk()) visits = new Map(((await Y.get(Tr, 'visits')).rows || []).map(v => [v.grave_key, v])); }
        catch (err) { if (ok()) ws.innerHTML = `<section class="page">${a.empty(err.message || i18n('La liste n’a pas pu être lue.'))}</section>`; return; }
        if (!ok()) return;
        const list = Y.graves(Tr, tr, g.rows || []).map(o => ({...o, v: visits.get(o.key) || {}})), H = ext.tresorListHelpers || {}, cmp = H.cmpTxt || ((x, y) => String(x).localeCompare(String(y), 'fr'));
        const who = o => o.who.map(p => Tr.name(p)).join(', ');
        const head = UI.pageHeader({icon: '🪦', title: i18n('Sépultures'), help: i18n('Les tombes connues des ancêtres disparus : celles du module Cimetière et les inhumations notées sur les fiches, avec les visites notées dans le carnet de visite au cimetière.'),
            primary: `<button type="button" class="button" data-tl-tr="carnet-cimetiere">${esc(i18n('🪦 Ouvrir le carnet de visite'))}</button>`});
        ext.tresorListBar({ws, head, key: 'sepultures', items: list, noun: [i18n('sépulture'), i18n('sépultures')], fem: true,
            search: {placeholder: i18n('Chercher… (nom, cimetière, commune)'), text: o => [who(o), o.where, o.plan, o.v.note].join(' ')},
            filters: [{id: 'photo', label: i18n('Photo'), type: 'check', options: [['yes', i18n('📷 Photo prise')], ['no', i18n('Photo à prendre')]], test: (o, v) => v.some(k => (k === 'yes') === !!(o.photo || o.v.photo))}],
            sorts: [['az', i18n('A → Z'), (x, y) => cmp(who(x), who(y))], ['place', i18n('Par cimetière'), (x, y) => cmp(x.where, y.where)]],
            cols: [{label: i18n('Qui'), key: 'who', val: who, sort: ['az', 'az']}, {label: i18n('Où'), key: 'where', val: o => o.where}, {label: i18n('Emplacement', {ctx: 'plot'}), key: 'plan', val: o => o.plan || ''}, {label: i18n('État'), key: 'state', val: o => o.state || ''},
                {label: i18n('Photo'), key: 'photo', val: o => (o.photo || o.v.photo ? 1 : 0)}, {label: i18n('Fleuri le'), key: 'fl', val: o => o.v.flowered || ''}],
            row: o => `<tr><td>${o.who.map(p => `<button type="button" class="table-link" data-h-person="${p.id}">${esc(Tr.name(p))}</button>`).join(', ')}</td><td>${esc(o.where || '')}</td><td>${esc(o.plan || '')}</td><td>${esc(o.state || '')}</td>
                <td>${o.photo || o.v.photo ? '📷' : '—'}</td><td>${o.v.flowered ? esc(Tr.dateFr(o.v.flowered)) : ''}</td><td><button type="button" class="button small secondary" data-tl-tr="carnet-cimetiere">${esc(i18n('Ouvrir'))}</button></td></tr>`,
            empty: {icon: '🪦', text: i18n('Aucune sépulture connue pour un ancêtre disparu.'), hint: i18n('Note les tombes dans le module Cimetière, ou ajoute une inhumation avec son lieu sur la fiche.')}});
    };

    ext.tresorLinks = {PAIRS, live, openList, conflict, archives, moveDialog, trBand, listBand, post};
})();
