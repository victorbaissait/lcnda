/* LCNDA — 👁 Les blocs de la fiche se cachent et s'ajoutent depuis la fiche elle-même (personnes et animaux).
 *  Maquette validée : « Blocs de la fiche : les cacher et les ajouter directement ». Mode d'emploi : FAQ (heritage-more.js).
 *  1. Le ⋯ de chaque bloc (📌 du tableau de bord, app-tableau-de-bord.js ; sur une fiche d'animal, un ⋯ posé ici) reçoit
 *     « 👁 Ne plus afficher ce bloc… » juste avant « ⚙ Réorganiser ce menu… » (ligne rangeable comme les autres, app-menus.js, clé « fbd-hide »).
 *     Elle ouvre un petit choix : « Sur toutes les fiches » (proposé en premier) / « Sur la fiche de <nom> seulement » ; le dernier choix est
 *     retenu (« genealogie-fiche-blocs-portee ») ; le bloc disparaît, « ↶ Annuler » le remet.
 *  1 bis. Juste avant : « 📏 Taille de ce bloc… » (clé « fbd-size ») : la largeur 1, ¾, ⅔, ½, ⅓, ¼ (les « widths » des réglages des fiches,
 *     qui existaient déjà), aperçu sur la fiche même, « Sur toutes les fiches » / « Sur la fiche de <nom> seulement » (choix retenu), « ↶ Annuler ».
 *  2. En bas de la fiche : « ＋ Ajouter un bloc » → la fenêtre commune des blocs (dialog.blk-pick, la 🔍 de heritage-blocs-communs.js) :
 *     « Cachés sur cette fiche » (caché partout / caché ici seulement), « Pas encore utilisés » (et ⭐ Mes blocs de l'Éditeur de blocs
 *     pour une personne) ; en bas « Ajouter : sur toutes les fiches | sur cette fiche seulement ». Un clic remet le bloc à sa place d'avant
 *     (caché) ou en bas de la fiche (jamais utilisé), avec « ↶ Annuler ».
 *  Rien de neuf n'est gardé à part : tout passe par les réglages des fiches (app.js : personBlockSettings / savePersonBlockSettings ;
 *  « genealogie-person-blocks », « genealogie-animal-blocks », exception « genealogie-person-blocks-<id> » avec son point bleu
 *  « Rangement propre à cette fiche », app-sections.js). Réglages → Apparence montre la même chose.
 *  Consultation (kiosque), base en lecture seule, invités : ni la ligne, ni le bouton.
 *  Essais : tests/test-fiche-blocs-direct.js */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const UI = () => window.LCNDA_UI || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const RO = () => document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly') || !!window.LCNDA_GUEST;
    const PREF = 'genealogie-fiche-blocs-portee'; // {hide: 'all' | 'here', add: 'all' | 'here', size: 'all' | 'here'}
    const EXC = pid => `genealogie-person-blocks-${Number(pid)}`;
    const EMOJI = /^((?:\p{Extended_Pictographic}|\p{Regional_Indicator})(?:[️‍⃣]|\p{Extended_Pictographic}|\p{Emoji_Modifier})*)\s*/u;
    // les blocs cachés au départ (app.js : personBlockSettings ; ANIMAL_BLOCKS0.hidden) : tant qu'ils sont cachés, ils sont « pas encore utilisés »
    const UNUSED0 = {human: ['family_objects', 'family_memories'], animal: ['web_search', 'family_objects', 'family_memories', 'correspondance', 'census', 'maternity', 'signatures', 'military', 'voter', 'booklets', 'pets']};
    const ICON = {identity: '🪪', web_search: '🔎', family_objects: '🏺', family_memories: '💭', events: '📅', ascendants: '🌳', descendants: '🌿', media: '🖼️', correspondance: '✉️', memories: '🗣️', notes: '📝', census: '📋', sources: '📚', refs: '🔗', maternity: '🤱', investigations: '🕵️', signatures: '✍️', event_map: '🗺️', completion: '📊', bio: '📖', military: '🎖️', cemetery: '🪦', artistic_works: '🎨', voyages: '🚢', placements: '🧒', heraldry: '🛡️', poilu: '🪖', probate: '⚖️', family_papers_block: '📜', languages: '🗣️', resistance: '✊', voter: '🗳️', booklets: '📘', boards: '🖼️', pets: '🐾', custom_blocks: '⭐', mentions: '💬', recueils: '📚', person_exports: '📤'};
    const DESC = {identity: 'Nom, prénoms, dates et état civil.', web_search: 'Les sites où chercher cette personne en ligne.', family_objects: 'Les objets transmis dans la famille.',
        family_memories: 'Ce que la famille raconte et se rappelle.', events: 'Naissance, mariage, décès et tous les autres événements.', ascendants: 'Parents, grands-parents et plus haut.',
        descendants: 'Enfants, petits-enfants et plus bas.', media: 'Photos, actes et documents liés.', correspondance: 'Les lettres envoyées et reçues.', memories: 'Témoignages et souvenirs recueillis.',
        notes: 'Les notes libres de la fiche.', census: 'Les recensements où la personne apparaît.', sources: 'Les sources et citations de la fiche.', refs: 'Liens vers d’autres sites et bases.',
        investigations: 'Les enquêtes ouvertes sur cette personne.', event_map: 'Tous ses lieux sur une carte.', completion: 'Ce qui est rempli et ce qui manque.', bio: 'Un récit de sa vie écrit tout seul.',
        military: 'Service militaire, campagnes, matricules.', cemetery: 'Sépulture, tombe et cimetière.', custom_blocks: 'Les blocs faits soi-même dans l’Éditeur de blocs.', mentions: 'Les documents qui le ou la citent.'};
    const lsRaw = k => { try { return localStorage.getItem(k); } catch (_) { return null; } };
    const lsPut = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (_) {} };
    const pref = what => { try { return (JSON.parse(lsRaw(PREF) || '{}') || {})[what] === 'here' ? 'here' : 'all'; } catch (_) { return 'all'; } };
    const setPref = (what, v) => { let o = {}; try { o = JSON.parse(lsRaw(PREF) || '{}') || {}; } catch (_) {} o[what] = v === 'here' ? 'here' : 'all'; lsPut(PREF, JSON.stringify(o)); };
    const hasExc = pid => !!Number(pid) && lsRaw(EXC(pid)) !== null;

    /** la fiche ouverte : {p, pid, kind, name} (rien hors de la fiche d'une personne ou d'un animal) */
    function cur() {
        const st = A().state || {}, p = st.currentPerson?.person;
        if (!p || !Number(p.id) || st.module !== 'personnes' || !document.querySelector('#workspace .person-page')) return null;
        return {p, pid: Number(p.id), kind: p.kind === 'animal' ? 'animal' : 'human', name: A().personName?.(p) || ''};
    }
    /** le nom d'un bloc (traduit), son icône à part */
    function info(key, kind) {
        let raw = (A().defaultPersonBlocks || []).find(r => r[0] === key)?.[1] || key;
        if (kind === 'animal' || /^animal/.test(key)) raw = raw.replace(/^(\S+) Animal : (.)/, (_, ic, c) => `${ic} ${c.toUpperCase()}`);
        const tr = window.LCNDA_I18N?.translateText?.(raw) ?? T(raw);
        const m = String(tr).match(EMOJI), name = m ? String(tr).slice(m[0].length) : String(tr);
        return {icon: m ? m[1] : ICON[key] || '🧩', name: name.replace(/\s*\((?:éditeur de blocs|block editor)\)\s*$/i, '') || key, desc: DESC[key] ? T(DESC[key]) : ''};
    }
    const settings = (pid, kind) => A().personBlockSettings(Number(pid) || 0, kind);
    const save = (s, pid, kind) => A().savePersonBlockSettings(s, Number(pid) || 0, kind);
    /** change un bloc : caché / montré, et (jamais utilisé) mis en bas de la fiche ; « all » = toutes les fiches (+ l'exception de celle-ci s'il y en a une) */
    function change(c, key, hide, scope, toEnd = false) {
        const one = pid => {
            const s = settings(pid, c.kind);
            s.hidden = hide ? [...new Set([...s.hidden, key])] : s.hidden.filter(k => k !== key);
            if (toEnd) s.order = [...s.order.filter(k => k !== key), key];
            save(s, pid, c.kind);
        };
        if (scope === 'here') one(c.pid);
        else { one(0); if (hasExc(c.pid)) one(c.pid); }
    }
    const keysOf = c => [A().blockBaseKey?.(c.kind) || (c.kind === 'animal' ? 'genealogie-animal-blocks' : 'genealogie-person-blocks'), EXC(c.pid)];
    const redraw = () => { try { A().rerenderPerson?.(); } catch (e) { console.error(e); } };
    /** un changement des réglages des fiches avec « ↶ Annuler » / « ↷ Rétablir » ; msg peut dépendre de la fiche redessinée */
    function undoable(c, fn, msg, extra = null) {
        const keys = keysOf(c), read = () => keys.map(lsRaw), write = (to, from) => read().forEach((v, i) => lsPut(keys[i], window.LCNDA_UI.undoOnlyRaw(v, from[i], to[i]))); // ce qui a suivi reste (app-ui.js)
        const before = read(); fn(); const after = read(); redraw();
        const text = typeof msg === 'function' ? msg() : msg;
        return A().undoToast?.(text, {undo: async () => { write(before, after); await extra?.undo?.(); redraw(); }, redo: async () => { write(after, before); await extra?.redo?.(); redraw(); }});
    }

    /* ═════════ 1. « 👁 Ne plus afficher ce bloc… » ═════════ */
    function hide(c, key, scope) {
        const {name} = info(key, c.kind);
        undoable(c, () => change(c, key, true, scope), scope === 'here' ? T('« {b} » est caché sur la fiche de {name}.', {b: name, name: c.name}) : T('« {b} » est caché sur toutes les fiches.', {b: name}));
    }
    const opt = (v, on, title, sub) => `<label class="fbd-opt${on ? ' is-on' : ''}"><input type="radio" name="fbd-scope" value="${v}"${on ? ' checked' : ''}><span><b>${esc(title)}</b><small>${esc(sub)}</small></span></label>`;
    function askHide(key) {
        const c = cur(); if (!c || RO() || !ext.openDialog) return;
        const {name} = info(key, c.kind), here = pref('hide') === 'here';
        ext.openDialog({eyebrow: T('BLOC DE LA FICHE'), title: T('👁 Ne plus afficher « {b} »', {b: name}), submitLabel: T('Ne plus l’afficher'),
            body: `<div class="fbd-opts" role="radiogroup" aria-label="${esc(T('Où ne plus l’afficher ?'))}">${opt('all', !here, T('Sur toutes les fiches'), c.kind === 'animal' ? T('Le bloc disparaît de toutes les fiches d’animaux.') : T('Le bloc disparaît de toutes les fiches de personnes.'))}${opt('here', here, T('Sur la fiche de {name} seulement', {name: c.name}), T('Les autres fiches gardent le bloc. Un point bleu le rappelle.'))}</div>`,
            onOpen: d => { d.classList.add('fbd-dlg'); d.dataset.fbdHide = key; d.addEventListener('change', e => { if (e.target.name === 'fbd-scope') d.querySelectorAll('.fbd-opt').forEach(l => l.classList.toggle('is-on', l.contains(e.target))); }); },
            onSubmit: form => { const scope = form.querySelector('[name="fbd-scope"]:checked')?.value === 'here' ? 'here' : 'all'; setPref('hide', scope); const c2 = cur(); if (c2 && c2.pid === c.pid) hide(c2, key, scope); return true; }});
    }
    /* ═════════ 1 bis. « 📏 Taille de ce bloc… » : la largeur qui existait déjà (Réglages → Apparence, ⚙️ Ranger les sections), depuis la fiche ═════════ */
    const SIZES = [['12', '1', 'toute'], ['9', '¾', ''], ['8', '⅔', ''], ['6', '½', ''], ['4', '⅓', ''], ['3', '¼', '']];
    const sizeName = v => ({12: T('toute la largeur'), 9: T('¾ largeur'), 8: T('⅔ largeur'), 6: T('½ largeur'), 4: T('⅓ largeur'), 3: T('¼ largeur')})[v] || v;
    const blockEl = key => document.querySelector(`#workspace .person-page [data-pblock="${CSS.escape(key)}"]`);
    const spanOf = el => (String(el?.className || '').match(/\bspan-(\d+)\b/) || [])[1] || '12';
    const setSpan = (el, v) => { if (el) el.className = String(el.className).replace(/\bspan-\d+\b/, `span-${v}`); };
    function resize(c, key, v, scope) {
        const {name} = info(key, c.kind);
        undoable(c, () => {
            const one = pid => { const s = settings(pid, c.kind); s.widths = {...(s.widths || {}), [key]: v}; save(s, pid, c.kind); };
            if (scope === 'here') one(c.pid); else { one(0); if (hasExc(c.pid)) one(c.pid); }
        }, scope === 'here' ? T('📏 « {b} » : {w} sur la fiche de {name}.', {b: name, w: sizeName(v), name: c.name}) : T('📏 « {b} » : {w} sur toutes les fiches.', {b: name, w: sizeName(v)}));
    }
    function askSize(key) {
        const c = cur(); if (!c || RO() || !ext.openDialog) return;
        const {name} = info(key, c.kind), here = pref('size') === 'here', el = blockEl(key), was = spanOf(el);
        let pick = was, done = false;
        const wbtn = ([v, nu, sub]) => `<button type="button" class="fbd-w${v === was ? ' is-on' : ''}" data-fbd-w="${v}" aria-pressed="${v === was}" title="${esc(sizeName(v))}"><b>${esc(nu)}${sub ? ` · ${esc(T(sub))}` : ''}</b><i style="width:${Math.round(Number(v) / 12 * 100)}%"></i></button>`;
        ext.openDialog({eyebrow: T('BLOC DE LA FICHE'), title: T('📏 Taille de « {b} »', {b: name}), submitLabel: T('Appliquer'),
            body: `<p class="fbd-lab"><b>${esc(T('Largeur'))}</b> <small class="muted">${esc(T('(la fiche change tout de suite, pour voir)'))}</small></p><div class="fbd-ws" role="group" aria-label="${esc(T('Largeur'))}">${SIZES.map(wbtn).join('')}</div>
                <p class="fbd-lab"><b>${esc(T('Où ?'))}</b></p><div class="fbd-opts" role="radiogroup" aria-label="${esc(T('Où ?'))}">${opt('all', !here, T('Sur toutes les fiches'), (c.kind === 'animal' ? T('Le bloc a cette taille sur toutes les fiches d’animaux.') : T('Le bloc a cette taille sur toutes les fiches de personnes.')) + ' ' + T('✓ une seule fois pour tout · ✗ change aussi les fiches bien rangées'))}${opt('here', here, T('Sur la fiche de {name} seulement', {name: c.name}), T('Les autres fiches gardent leur taille. Un point bleu le rappelle.') + ' ' + T('✓ une fiche à part, sans rien toucher ailleurs · ✗ à refaire fiche par fiche'))}</div>`,
            onOpen: d => {
                d.classList.add('fbd-dlg'); d.dataset.fbdSize = key;
                d.addEventListener('change', e => { if (e.target.name === 'fbd-scope') d.querySelectorAll('.fbd-opt').forEach(l => l.classList.toggle('is-on', l.contains(e.target))); });
                d.querySelectorAll('[data-fbd-w]').forEach(b => b.addEventListener('click', () => {
                    pick = b.dataset.fbdW; d.querySelectorAll('[data-fbd-w]').forEach(x => { x.classList.toggle('is-on', x === b); x.setAttribute('aria-pressed', String(x === b)); });
                    setSpan(blockEl(key), pick); // l'aperçu, sur la fiche même
                }));
                d.addEventListener('close', () => { if (!done) setSpan(blockEl(key), was); }); // Annuler : la fiche reprend sa taille
            },
            onSubmit: form => {
                const scope = form.querySelector('[name="fbd-scope"]:checked')?.value === 'here' ? 'here' : 'all'; setPref('size', scope); done = true;
                const c2 = cur(); if (c2 && c2.pid === c.pid) { if (pick === was && scope === 'all' && !hasExc(c.pid)) return true; resize(c2, key, pick, scope); }
                return true;
            }});
    }
    // la ligne, dans le ⋯ d'un bloc : posée au dernier moment (après « Cadre… »), juste avant « ⚙ Réorganiser ce menu… » (UI.menus.apply)
    let pending = null;
    const MORE = '[data-pin-block], [data-fbd-more]';
    window.addEventListener('click', e => { const b = e.target.closest?.(MORE); if (!b || !b.closest('#workspace .person-page [data-pblock]')) return; pending = b; setTimeout(() => { if (pending === b) pending = null; }, 0); }, true);
    function hookMenus() {
        const M = UI().menus; if (!M?.apply || M.apply.__fbd) return !!M?.apply;
        const orig = M.apply;
        M.apply = function (rows, o) {
            const b = pending; pending = null;
            try {
                if (b && b.isConnected && Array.isArray(rows) && !RO() && cur()) {
                    const key = b.closest('[data-pblock]')?.dataset.pblock;
                    if (key) rows = [...rows, {icon: '📏', label: T('Taille de ce bloc…'), help: T('Toute la largeur, la moitié, un tiers… · sur toutes les fiches ou seulement celle-ci'), key: 'fbd-size', run: () => askSize(key)}, {icon: '👁', label: T('Ne plus afficher ce bloc…'), help: T('Sur toutes les fiches ou seulement sur celle-ci'), key: 'fbd-hide', run: () => askHide(key)}];
                }
            } catch (e) { console.error(e); }
            return orig.call(this, rows, o);
        };
        M.apply.__fbd = true;
        return true;
    }
    // le ⋯ d'un bloc qui n'en a pas (fiche d'animal : le 📌 du tableau de bord n'y est pas)
    document.addEventListener('click', e => {
        const b = e.target.closest?.('[data-fbd-more]'); if (!b) return;
        e.preventDefault(); e.stopPropagation();
        const c = cur(), key = b.dataset.fbdMore; if (!c || !key) return;
        UI().menuAt?.(b, [], {title: info(key, c.kind).name});
    });

    /* ═════════ 2. « ＋ Ajouter un bloc » ═════════ */
    let lastKeys = null; // les blocs que la fiche sait dessiner (app.js → LCNDA_SECTIONS.renderSheet), pour ne proposer que ceux-là
    function hookSections() {
        const S = window.LCNDA_SECTIONS; if (!S?.renderSheet || S.renderSheet.__fbd) return !!S?.renderSheet;
        const orig = S.renderSheet;
        S.renderSheet = function (personId, kind, renderers, o = {}) { if (!o?.preview) { try { lastKeys = {pid: Number(personId) || 0, keys: Object.keys(renderers || {})}; } catch (_) {} } return orig.apply(this, arguments); };
        S.renderSheet.__fbd = true;
        return true;
    }
    /** les cartes de la fenêtre : [{id, group, icon, name, desc, tag}] */
    function candidates(c) {
        const s = settings(c.pid, c.kind), base = settings(0, c.kind), animals = A().ANIMAL_BLOCKS || [];
        const known = lastKeys && lastKeys.pid === c.pid ? new Set(lastKeys.keys) : null;
        const secHidden = (() => { try { const S = window.LCNDA_SECTIONS, m = S.model(c.kind, c.pid); return new Set(m.order.filter(k => m.sections.some(x => x.id === m.assign[k] && x.hidden))); } catch (_) { return new Set(); } })();
        const out = [];
        const cad = c.kind === 'human' && !!ext.cadastreRelier?.canAdd(A().state?.currentPerson); // 🗺 aucune parcelle : la carte ouvre l'ajout (heritage-cadastre-relier.js)
        if (cad) out.push({id: 'cad:parcels', group: 'unused', icon: '🗺', name: info('parcels', c.kind).name, desc: T('Les terres et maisons de cette personne, avec leur contour.'), tag: ''});
        const fis = c.kind === 'human' && !(A().state?.currentPerson?.fisc?.list || []).some(x => Number(x.on)) && !!ext.fiscDeces?.canAdd(A().state?.currentPerson); // 🧾 aucune ligne : la carte ouvre la fenêtre (heritage-blocs-fisc.js)
        if (fis) out.push({id: 'fis:add', group: 'unused', icon: '🧾', name: info('fisc', c.kind).name, desc: T('Ce que dit la table des décès du bureau : les pistes à fermer, celles à ouvrir.'), tag: ''});
        const apa = c.kind === 'human' && !!ext.archivesParlent?.canAdd(A().state?.currentPerson); // 🗃 toujours là : une ligne d'archive de plus (app-archives-parlent.js)
        if (apa) out.push({id: 'apa:add', group: 'unused', icon: '🗃', name: info('archives_parlent', c.kind).name, desc: T('Recopie une ligne d’archive : ce qu’elle prouve, ce qu’elle ferme, où aller ensuite.'), tag: ''});
        s.order.forEach(k => {
            if ((cad && k === 'parcels') || (fis && k === 'fisc') || (apa && k === 'archives_parlent' && !(A().state?.currentPerson?.archives || []).length)) return;
            if (!s.hidden.includes(k) || (known && !known.has(k)) || (c.kind === 'human' && animals.includes(k)) || secHidden.has(k)) return;
            const i = info(k, c.kind), unused = UNUSED0[c.kind].includes(k);
            out.push({id: 'k:' + k, key: k, group: unused ? 'unused' : 'hidden', icon: i.icon, name: i.name, desc: i.desc, tag: unused ? '' : base.hidden.includes(k) ? T('caché partout') : T('caché ici seulement')});
        });
        if (c.kind === 'human') { // ⭐ les blocs de l'Éditeur de blocs pas encore sur la fiche ; les 🧩 blocs de l'app faits avec lui (heritage-blocs-personne-plus.js)
            const defs = Array.isArray(A().state?.currentPerson?.heritage?.custom_blocks) ? A().state.currentPerson.heritage.custom_blocks : [];
            const shown = b => b.display === 'always' || (b.entries || []).length || (b.display === 'flag' && b.flagged);
            defs.filter(b => !b.builtin && !shown(b) && (b.display === 'flag' || b.display === 'filled')).forEach(b => out.push({id: 'mine:' + b.id, group: 'mine', icon: b.icon || '⭐', name: b.name, desc: b.description || (b.fields || []).map(f => f.label).filter(Boolean).slice(0, 5).join(', '), tag: ''}));
            const B = ext.bpp;
            if (B?.CATALOGUE) B.CATALOGUE.filter(cat => B.allowed(cat, c.p) && !defs.some(b => b.builtin === cat.key && shown(b))).forEach(cat => out.push({id: 'bpp:' + cat.key, group: 'unused', icon: cat.icon || '🧩', name: T(cat.name), desc: cat.desc ? T(cat.desc) : '', tag: ''}));
        }
        return out;
    }
    const cardHtml = x => `<button type="button" class="h-template blk-pick-card fbd-card" data-blk-lib-card data-fbd-pick="${esc(x.id)}"><span class="blk-pick-ico" aria-hidden="true">${esc(x.icon)}</span><strong>${esc(x.name)}</strong>${x.desc ? `<small>${esc(x.desc)}</small>` : ''}${x.tag ? `<span class="fbd-tag">${esc(x.tag)}</span>` : ''}</button>`;
    function openAdd() {
        const c = cur(); if (!c || RO() || !ext.openDialog) return;
        const list = candidates(c), L = ext.blocsCommuns;
        const grp = (g, title) => { const xs = list.filter(x => x.group === g); return xs.length ? `<details class="blk-lib-grp" data-blk-lib-grp="${g}" open><summary><h3>${esc(title)}</h3></summary><div class="h-templates blk-pick-grid">${xs.map(cardHtml).join('')}</div></details>` : ''; };
        const groups = grp('hidden', T('Cachés sur cette fiche')) + grp('unused', T('Pas encore utilisés')) + grp('mine', `⭐ ${T('Mes blocs')}`);
        const scope0 = pref('add');
        const dlg = ext.openDialog({eyebrow: c.kind === 'animal' ? T('FICHE D’ANIMAL') : T('FICHE DE PERSONNE'), title: T('＋ Ajouter un bloc à la fiche'), wide: true, submitLabel: 'Fermer', onSubmit: () => true,
            body: `${L?.libSearchHtml ? L.libSearchHtml() : ''}${groups || (A().empty ? A().empty(T('Tous les blocs sont déjà sur la fiche.'), {icon: '✅'}) : `<p class="muted">${esc(T('Tous les blocs sont déjà sur la fiche.'))}</p>`)}`,
            onOpen: d => {
                d.classList.add('blk-pick', 'fbd-add-dlg'); // 🧩 la fenêtre commune des blocs (assets/css/blocs-fenetres.css)
                L?.libSearch?.(d);
                const acts = d.querySelector('.modal-actions');
                const seg = UI().segmented ? UI().segmented({label: T('Ajouter'), cls: 'fbd-seg', items: [{on: scope0 === 'all', attrs: 'data-fbd-scope="all"', html: esc(T('sur toutes les fiches'))}, {on: scope0 === 'here', attrs: 'data-fbd-scope="here"', html: esc(T('sur cette fiche seulement'))}]}) : '';
                acts?.insertAdjacentHTML('afterbegin', `<div class="fbd-scope"><span>${esc(T('Ajouter :'))}</span>${seg}</div>`);
                d.addEventListener('click', e => {
                    const sb = e.target.closest('[data-fbd-scope]'); if (sb) { e.preventDefault(); UI().segPick?.(sb); setPref('add', sb.dataset.fbdScope); return; }
                    const card = e.target.closest('[data-fbd-pick]'); if (!card) return;
                    e.preventDefault();
                    const scope = d.querySelector('[data-fbd-scope].is-active')?.dataset.fbdScope === 'here' ? 'here' : 'all';
                    const x = list.find(y => y.id === card.dataset.fbdPick); d.close(); if (x) add(x, scope);
                });
                setTimeout(() => { try { d.querySelector('[data-blk-lib-q]')?.focus({preventScroll: true}); } catch (_) {} }, 30);
            }});
        return dlg;
    }
    const post = (action, body) => A().api(action, {}, {method: 'POST', body});
    async function add(x, scope) {
        const c = cur(); if (!c) return;
        if (x.id === 'cad:parcels') { // le bloc apparaît avec sa première parcelle ; s'il était caché, il est remis (et « ↶ Annuler » le recache)
            const was = settings(c.pid, c.kind).hidden.includes('parcels');
            ext.cadastreRelier.openAdd({person: {id: c.pid, title: c.name}, onLink: () => { if (was) change(c, 'parcels', false, scope); }, onUnlink: () => { if (was) change(c, 'parcels', true, scope); }});
            return;
        }
        if (x.id === 'fis:add') { // le bloc apparaît avec sa première ligne
            const was = settings(c.pid, c.kind).hidden.includes('fisc');
            ext.fiscDeces.openAdd({id: c.pid, onAdd: () => { if (was) change(c, 'fisc', false, scope); }, onUndo: () => { if (was) change(c, 'fisc', true, scope); }});
            return;
        }
        if (x.id === 'apa:add') { // idem : la fenêtre, puis le bloc avec sa première lecture
            const was = settings(c.pid, c.kind).hidden.includes('archives_parlent');
            ext.archivesParlent.open({person: c.pid, onSave: () => { if (was) change(c, 'archives_parlent', false, scope); }});
            return;
        }
        if (x.key) {
            const shownAfter = () => !!document.querySelector(`#workspace .person-page [data-pblock="${CSS.escape(x.key)}"]:not([hidden]), #workspace .person-page [data-ss-part="${CSS.escape(x.key)}"]`); // 🩺 Soins : une partie de « Santé »
            undoable(c, () => change(c, x.key, false, scope, x.group === 'unused'), () => {
                const ok = shownAfter(); if (ok) window.LCNDA_SECTIONS?.revealBlock?.(x.key === 'animal_care' && !blockEl(x.key) ? 'animal_health' : x.key);
                const where = scope === 'here' ? T('sur la fiche de {name}', {name: c.name}) : T('sur toutes les fiches');
                return ok ? T('« {b} » ajouté {where}.', {b: x.name, where}) : T('« {b} » ajouté {where} : il apparaîtra dès qu’il aura quelque chose à montrer.', {b: x.name, where});
            });
            return;
        }
        // ⭐ / 🧩 : le bloc « Mes blocs » de la fiche doit être visible (là où on a choisi)
        const needs = settings(c.pid, c.kind).hidden.includes('custom_blocks');
        if (x.id.startsWith('bpp:')) { if (needs) change(c, 'custom_blocks', false, scope); try { await ext.bpp.add(c.pid, x.id.slice(4)); } catch (e) { A().toast?.(e.message, 'error'); } return; }
        const id = Number(x.id.slice(5)), def = (A().state?.currentPerson?.heritage?.custom_blocks || []).find(b => Number(b.id) === id); if (!def) return;
        if (def.display === 'filled') { if (needs) undoable(c, () => change(c, 'custom_blocks', false, scope), T('« {b} » ajouté {where}.', {b: info('custom_blocks', c.kind).name, where: scope === 'here' ? T('sur la fiche de {name}', {name: c.name}) : T('sur toutes les fiches')})); ext.customBlockEntry?.(id, 0); return; }
        const keys = keysOf(c), before = keys.map(lsRaw);
        try { if (needs) change(c, 'custom_blocks', false, scope); await post('set_custom_block_flag', {person_id: c.pid, block_id: id, on: 1}); }
        catch (e) { keys.forEach((k, i) => lsPut(k, before[i])); A().toast?.(e.message, 'error'); return; }
        const after = keys.map(lsRaw), refresh = async () => { document.dispatchEvent(new CustomEvent('lcnda-mes-blocs-changed')); await ext.refreshView?.(); };
        await refresh();
        A().undoToast?.(T('« {b} » ajouté sur la fiche de {name}.', {b: def.name, name: c.name}), {
            undo: async () => { await post('set_custom_block_flag', {person_id: c.pid, block_id: id, on: 0}); keys.forEach((k, i) => lsPut(k, window.LCNDA_UI.undoOnlyRaw(lsRaw(k), after[i], before[i]))); await refresh(); },
            redo: async () => { await post('set_custom_block_flag', {person_id: c.pid, block_id: id, on: 1}); keys.forEach((k, i) => lsPut(k, window.LCNDA_UI.undoOnlyRaw(lsRaw(k), before[i], after[i]))); await refresh(); }});
    }

    /* ═════════ sur la fiche : le ⋯ qui manque, le bouton en bas ═════════ */
    function decorate(detail) {
        const page = document.querySelector('#workspace .person-page'); if (!page || !detail?.person?.id) return;
        /* par les enfants directs, pas querySelectorAll : quand des blocs arrivent en défilant, app-fiche-lazy.js rappelle ext.afterPerson en ne
         * laissant voir aux querySelector QUE ces blocs-là ; l'ancienne ligne restait alors invisible ici et une de plus s'ajoutait à chaque arrivée */
        [...page.children].forEach(x => { if (x.hasAttribute('data-fbd-addrow')) x.remove(); });
        if (RO()) return;
        page.querySelectorAll('[data-pblock]').forEach(card => {
            const head = card.querySelector(':scope > .card-head'); if (!head || head.querySelector(MORE)) return;
            head.insertAdjacentHTML('beforeend', `<button type="button" class="icon-action dash-pin-more fbd-more" data-fbd-more="${esc(card.dataset.pblock)}" title="${esc(T('Plus d’actions'))}" aria-label="${esc(T('Plus d’actions'))}">⋯</button>`);
        });
        page.insertAdjacentHTML('beforeend', `<div class="fbd-addrow" data-fbd-addrow><button type="button" class="fbd-add" data-fbd-add-open>＋ ${esc(T('Ajouter un bloc'))}</button></div>`);
    }
    (ext.afterPerson = ext.afterPerson || []).push(detail => { try { hookMenus(); hookSections(); decorate(detail); } catch (e) { console.error(e); } });
    document.addEventListener('click', e => { if (e.target.closest?.('[data-fbd-add-open]')) { e.preventDefault(); openAdd(); } });
    hookMenus(); hookSections();
    document.addEventListener('DOMContentLoaded', () => { hookMenus(); hookSections(); }, {once: true});

    ext.ficheBlocs = {askHide, openAdd, candidates: () => { const c = cur(); return c ? candidates(c) : []; }, hide: (key, scope) => { const c = cur(); if (c) hide(c, key, scope); }};
})();
