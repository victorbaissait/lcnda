/* LCNDA — 🧩 Tableaux, la suite B (maquette docs/design/tableaux-plus.html, cartes 4-5, 12-17). L'éditeur ouvert : ext.boardsInternals.current
 * (.v4a et .plusB, donnés par heritage-boards.js) ; serveur : lib/boards_plus_b.php (actions bpb_…).
 *   4 🧵 fil qui calcule : un fil rouge entre deux fiches posées propose d'abord la vraie parenté (calculée dans l'arbre), le chemin sous le fil ;
 *   5 🔍 points communs entre les fiches posées (témoin, parrain, maison ; lieu, date, métier à cocher) : proposés en pointillé, ✓ ou ✗ ;
 *  12 🗂 huit modèles de plus (frise d'une vie, cousins, hypothèses pour / contre avec poids, photo, migrations, plan de recherche, homonymes, puzzle) ;
 *  13 ⚙️ gestionnaire des modèles (créer, modifier, « modifié » + ↺, dupliquer, cacher, supprimer avec ↶, exporter / importer) ; mes modèles dans la généalogie ;
 *  14 🎤 notes pour moi et minutes par étape, vue présentateur (étape, suivante, notes, minuteur), minuteur dans la barre ◀ ▶ ;
 *  15 🎞 « Envoyer vers Présentation » : une diapo par étape (ou par cadre), les notes deviennent celles des diapos ;
 *  16 ↗ verser les notes ❓ et les lignes ☐ dans l'enquête du tableau (on choisit, rien n'est versé deux fois) ;
 *  17 🔔 la fiche posée a changé dans l'arbre : voir avant / maintenant, mettre à jour (↶), ou ne plus prévenir.
 * Rien en consultation (kiosque, invités du réseau) ni sur un tableau verrouillé ; rien ne part sur Internet.
 * Réglages perso : clé « genealogie-tableaux-plus-b ». Essai : tests/test-boards-plus-b.js
 */
(function () {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const UI = () => window.LCNDA_UI || {};
    const i18n = (s, v) => { const w = v && Object.fromEntries(Object.entries(v).map(([k, x]) => [k, typeof x === 'number' ? String(x) : x])); return window.LCNDA_I18N ? window.LCNDA_I18N.t(s, w) : String(s).replace(/\{(\w+)\}/g, (m, k) => (w && w[k] != null ? w[k] : m)); };
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (m, k) => A().toast?.(m, k);
    const plural = (n, w, m) => (A().plural ? A().plural(n, w, m) : `${n} ${w}`);
    const api = (a, q = {}) => A().api(a, q);
    const post = (a, body) => A().api(a, {}, {method: 'POST', body}).then(r => r?.result ?? r);
    const uid = () => Math.random().toString(36).slice(2, 10);
    const clone = v => JSON.parse(JSON.stringify(v));
    const KEY = 'genealogie-tableaux-plus-b';
    const pref = () => { try { const o = JSON.parse(localStorage.getItem(KEY) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (_) { return {}; } };
    const savePref = patch => { try { localStorage.setItem(KEY, JSON.stringify({...pref(), ...patch})); } catch (_) { /* navigation privée */ } };
    const kiosk = () => document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly');
    const cur = () => { const c = ext.boardsInternals?.current; return c?.isOpen?.() && c.v4a && c.plusB ? c : null; };
    const plain = v => String(v ?? '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    const mmss = ms => { const s = Math.max(0, Math.round(ms / 1000)); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
    /** non en consultation (kiosque, invités) ni tableau verrouillé ; le message dit pourquoi */
    function canWrite(c) {
        if (kiosk()) { toast(i18n('Mode consultation : le tableau ne peut pas être changé.'), 'error'); return false; }
        return !c.v4a.ro();
    }
    const nameOf = (c, it) => {
        const el = c.v4a.root.querySelector(`[data-bi="${CSS.escape(it.id)}"]`);
        if (it.type === 'person') return (el?.querySelector('.h-bi-pinfo strong')?.textContent || '').trim() || i18n('(fiche sans nom)');
        return plain(it.title || it.text || it.label || '').slice(0, 80) || '';
    };

    /* ═════════ 4 🧵 relier deux fiches : la vraie parenté ═════════ */
    const FIL_WORDS = ['même témoin', 'même parrain', 'même maison'];
    /** une fiche posée → l'autre : la fenêtre du fil (true : c'est elle qui s'en occupe) */
    function filMenu(from, to, anchor, makeFil) {
        const c = cur(); if (!c || kiosk()) return false;
        const a = c.v4a.byId(from), b = c.v4a.byId(to);
        if (a?.type !== 'person' || b?.type !== 'person' || !(Number(a.person_id) > 0) || !(Number(b.person_id) > 0)) return false;
        kinDialog(c, a, b, makeFil); return true;
    }
    async function kinDialog(c, a, b, makeFil) {
        const V = c.v4a;
        const [pa, pb] = await Promise.all([V.personData(a.person_id).catch(() => ({})), V.personData(b.person_id).catch(() => ({}))]);
        let k = {how: 'none'}; try { k = await api('bpb_kin', {a: a.person_id, b: b.person_id}); } catch (_) { /* calcul impossible : comme « aucune » */ }
        const yrs = p => { const x = p.birth?.year || '', y = p.death?.year || ''; return x || y ? `${x || '?'} – ${y || ''}` : ''; };
        const found = !!k.label;
        const box = found
            ? `<div class="bpb-kinbox"><strong class="bpb-kinword" data-i18n-off>${esc(k.label)}</strong><small>${esc(i18n('🌳 calculé dans l’arbre'))}</small>${k.path ? `<p class="bpb-kinpath0"><b>${esc(i18n('Le chemin :'))}</b> <span data-i18n-off>${esc(k.path)}</span></p>` : ''}</div>`
            : `<div class="bpb-kinbox is-none"><p>${esc(i18n('🌳 Aucune parenté trouvée dans l’arbre. Elles ne sont pas reliées par des parents connus (ou il manque un maillon).'))}</p>${Array.isArray(k.known) ? `<p class="muted">${esc(i18n('L’arbre connaît {a} au-dessus de {x}, {b} au-dessus de {y}.', {a: plural(k.known[0], 'génération'), b: plural(k.known[1], 'génération'), x: pa.name || '', y: pb.name || ''}))}</p>` : ''}</div>`;
        const opts = [...(found ? [['kin', `🌳 ${k.label} ${i18n('(calculé)')}`]] : []), ...FIL_WORDS.map(w => ['w:' + w, '🧵 ' + i18n(w)]), ['mine', '✏️ ' + i18n('Un mot à moi…')]];
        ext.openDialog({eyebrow: i18n('FIL ROUGE'), title: `🧵 ${pa.name || '?'} ⟷ ${pb.name || '?'}`, submitLabel: i18n('Tendre le fil'),
            body: `<div class="bpb-kin"><div class="bpb-kinpair"><span><strong data-i18n-off>${esc(pa.name || '')}</strong><small>${esc(yrs(pa))}</small></span><span><strong data-i18n-off>${esc(pb.name || '')}</strong><small>${esc(yrs(pb))}</small></span></div>${box}
                <fieldset class="bpb-kinopts"><legend>${esc(i18n('Le mot du fil'))}</legend>${opts.map(([v, l], i) => `<label class="checkbox-line"><input type="radio" name="w" value="${esc(v)}" ${i ? '' : 'checked'}> <span data-i18n-off>${esc(l)}</span></label>`).join('')}
                <input name="mine" maxlength="80" placeholder="${esc(i18n('voisins ?'))}" aria-label="${esc(i18n('Un mot à moi…'))}"></fieldset>
                ${found && k.path ? `<label class="checkbox-line"><input type="checkbox" name="show" ${pref().kinPath === false ? '' : 'checked'}> ${esc(i18n('Montrer le chemin sous le fil'))}</label>` : ''}
                <p class="muted"><small>${esc(i18n('Les alliances comptent aussi : « belle-sœur », « beau-frère » si un mariage les relie.'))}</small></p></div>`,
            onOpen: d => d.querySelector('[name=mine]').addEventListener('focus', () => { d.querySelector('input[name=w][value=mine]').checked = true; }),
            onSubmit: form => {
                const v = form.elements.w.value, show = !!form.elements.show?.checked;
                if (form.elements.show) savePref({kinPath: show});
                if (v === 'mine') { const t = form.elements.mine.value.trim(); makeFil(a.id, b.id, t, !t); return true; }
                if (v.startsWith('w:')) { makeFil(a.id, b.id, i18n(v.slice(2))); return true; }
                makeFil(a.id, b.id, k.label);
                const line = V.byId(V.sel()[0]);
                if (line?.type === 'line') { line.kin = {label: k.label, path: k.path || '', show, calc: true}; V.render(); c.plusB.queueSave(true); }
                return true;
            }});
    }
    /** les fils calculés qui touchent ces fiches posées : le mot suit l'arbre */
    async function recalcKin(c, itemIds) {
        const V = c.v4a, set = new Set(itemIds), before = [];
        for (const l of V.items.filter(i => i.type === 'line' && i.kin?.calc && (set.has(i.from) || set.has(i.to)))) {
            const a = V.byId(l.from), b = V.byId(l.to); if (a?.type !== 'person' || b?.type !== 'person') continue;
            let k = null; try { k = await api('bpb_kin', {a: a.person_id, b: b.person_id}); } catch (_) { continue; }
            const label = k.label || i18n('aucune parenté trouvée dans l’arbre');
            if (label === l.kin.label && (k.path || '') === l.kin.path) continue;
            before.push({id: l.id, text: l.text, kin: {...l.kin}}); l.kin = {...l.kin, label, path: k.path || ''}; l.text = label;
        }
        if (before.length) { V.render(); V.commit(); }
        return before;
    }

    /* ═════════ 5 🔍 points communs ═════════ */
    const CRIT = [['temoin', '👁', 'même témoin'], ['parrain', '🕊', 'même parrain'], ['maison', '🏠', 'même maison'], ['lieu', '📍', 'même lieu'], ['date', '📅', 'même date'], ['metier', '🔨', 'même métier']];
    const CRIT0 = ['temoin', 'parrain', 'maison']; // conseillé : les plus parlants ; lieu, date, métier à cocher (trop de bruit)
    let cpState = null;
    function cardsByPid(c) { const m = new Map(); c.v4a.items.filter(i => i.type === 'person' && Number(i.person_id) > 0 && !c.v4a.hidden(i.id)).forEach(i => { if (!m.has(Number(i.person_id))) m.set(Number(i.person_id), i); }); return m; }
    async function commonPanel(c) {
        closeCommon();
        const V = c.v4a, root = V.root, crit = Array.isArray(pref().crit) ? pref().crit.filter(k => CRIT.some(x => x[0] === k)) : CRIT0;
        const panel = document.createElement('section'); panel.className = 'bpb-panel bpb-common'; panel.setAttribute('aria-label', i18n('Points communs entre les fiches posées'));
        root.appendChild(panel);
        cpState = {c, panel, crit, list: [], iv: 0, svg: null};
        panel.addEventListener('pointerdown', e => e.stopPropagation());
        panel.addEventListener('click', e => onCommonClick(e));
        panel.addEventListener('change', e => { const x = e.target.closest('[data-bpb-crit]'); if (!x) return; cpState.crit = [...panel.querySelectorAll('[data-bpb-crit]:checked')].map(i => i.dataset.bpbCrit); savePref({crit: cpState.crit}); loadCommon(); });
        await loadCommon();
        cpState.iv = setInterval(drawPreview, 300);
    }
    function closeCommon() { if (!cpState) return; clearInterval(cpState.iv); cpState.panel.remove(); cpState.svg?.remove(); cpState = null; }
    async function loadCommon() {
        const S0 = cpState; if (!S0) return; const {c, panel} = S0;
        const byPid = cardsByPid(c);
        panel.innerHTML = `<header><h3>${esc(i18n('🔍 Points communs entre les fiches posées'))}</h3><button type="button" class="icon-button" data-bpb-cpclose aria-label="${esc(i18n('Fermer'))}" title="${esc(i18n('Fermer'))}">×</button></header>
            <div class="bpb-crits">${CRIT.map(([k, ic, l]) => `<label class="bpb-chip"><input type="checkbox" data-bpb-crit="${k}" ${S0.crit.includes(k) ? 'checked' : ''}> ${ic} ${esc(i18n(l))}</label>`).join('')}</div>
            <div class="bpb-cplist" data-bpb-cplist>${UI().spinner ? UI().spinner(i18n('Recherche dans ta généalogie…')) : '…'}</div>`;
        let r = {findings: []};
        try { r = await api('bpb_common', {board_id: c.id, ids: [...byPid.keys()].join(','), crit: S0.crit.join(',')}); } catch (e) { r = {findings: [], error: e.message}; }
        if (cpState !== S0) return;
        const done = new Set(c.v4a.items.filter(i => i.common).map(i => i.common));
        S0.list = (r.findings || []).map(f => ({...f, done: done.has(f.key)}));
        const ro = kiosk() || c.v4a.isLocked();
        const label = k => (CRIT.find(x => x[0] === k) || ['', '🧵', k]);
        const rows = S0.list.map((f, i) => `<article class="bpb-find${f.done ? ' is-done' : ''}" data-bpb-find="${i}"><p><b>${label(f.crit)[1]} ${esc(i18n(label(f.crit)[2]))} :</b> <span data-i18n-off>${esc(f.label)}</span></p>
            <p class="bpb-who" data-i18n-off>${f.people.map(p => `${esc(p.name)}${p.why ? ` <small>(${esc(p.why)})</small>` : ''}`).join(' · ')}</p>
            <div class="bpb-act">${f.done ? `<span class="bpb-ok">✓ ${esc(i18n('fait'))}</span>` : ro ? '' : `<button type="button" class="button small" data-bpb-yes="${i}" title="${esc(i18n('Tendre le fil'))}">✓</button><button type="button" class="button small secondary" data-bpb-no="${i}" title="${esc(i18n('Refuser (ne revient plus)'))}">✗</button>`}</div></article>`).join('');
        const todo = S0.list.filter(f => !f.done).length;
        panel.querySelector('[data-bpb-cplist]').innerHTML = (r.error ? `<p class="muted">${esc(r.error)}</p>` : '') + (rows || `<p class="empty-line"><span class="empty-line-ico" aria-hidden="true">📭</span><span class="empty-line-text">${esc(byPid.size < 2 ? i18n('Pose d’abord au moins deux fiches sur le tableau.') : i18n('Rien en commun trouvé avec ces critères.'))}</span></p>`)
            + `<p class="muted"><small>${esc(i18n('Les fiches des vivants et les fiches confidentielles ne sont pas fouillées. Les ✗ sont retenus pour ce tableau.'))}</small></p>`
            + `<footer>${ro || !todo ? '' : `<button type="button" class="button small secondary" data-bpb-noall>✗ ${esc(i18n('Tout refuser'))}</button><button type="button" class="button small" data-bpb-yesall>✓ ${esc(i18n('Tout accepter'))}</button>`}<button type="button" class="button small secondary" data-bpb-cpclose>${esc(i18n('Fermer'))}</button></footer>`;
        const bt = c.v4a.root.querySelector('[data-bpb-common]'); if (bt) bt.textContent = todo ? `${i18n('🔍 Points communs')} (${todo})` : i18n('🔍 Points communs');
        drawPreview();
    }
    const CRIT_WORD = {temoin: 'même témoin', parrain: 'même parrain', maison: 'même maison', lieu: 'même lieu', date: 'même date', metier: 'même métier'};
    /** ✓ : les fils (pleins) entre les fiches, en chaîne ; le point commun est noté sur le fil */
    function acceptFinds(c, finds) {
        if (!canWrite(c)) return [];
        const V = c.v4a, byPid = cardsByPid(c), out = []; let z = V.topZ() + 1;
        for (const f of finds) {
            const cards = f.people.map(p => byPid.get(Number(p.id))).filter(Boolean);
            for (let i = 1; i < cards.length; i++) {
                const a = cards[i - 1], b = cards[i];
                out.push({id: V.uid(), type: 'line', kind: 'redstring', from: a.id, to: b.id, points: [[a.x + a.w / 2, a.y + a.h / 2], [b.x + b.w / 2, b.y + b.h / 2]], x: 0, y: 0, w: 4, h: 4, z: z++, color: '#c92a2a', sw: 2.5, path: 'curve', headStart: 'none', headEnd: 'none', arrowEnd: false,
                    text: `${i18n(CRIT_WORD[f.crit] || '')} : ${f.label}`.slice(0, 120), lbBg: '#ffffff', lbColor: '#c92a2a', lbBold: true, lbBw: 1, lbBorder: '#c92a2a', common: f.key, ...(V.layer() ? {layer: V.layer()} : {})});
            }
        }
        if (!out.length) return [];
        V.items.push(...out); V.render(); V.commit();
        return out.map(l => l.id);
    }
    async function refuseFinds(c, finds) {
        if (!canWrite(c) || !finds.length) return;
        const keys = finds.map(f => f.key);
        try { await post('bpb_common_refuse', {board_id: c.id, keys}); } catch (e) { toast(e.message, 'error'); return; }
        A().undoToast?.(i18n('✗ {n} refusés (ils ne reviendront plus sur ce tableau).', {n: plural(keys.length, 'point commun')}), {undo: async () => { await post('bpb_common_refuse', {board_id: c.id, keys, undo: 1}); if (cpState?.c === c) loadCommon(); }});
        loadCommon();
    }
    function onCommonClick(e) {
        const S0 = cpState; if (!S0) return; const {c} = S0, g = a => e.target.closest(`[${a}]`); let b0;
        if (g('data-bpb-cpclose')) return closeCommon();
        if ((b0 = g('data-bpb-yes'))) { if (acceptFinds(c, [S0.list[Number(b0.dataset.bpbYes)]]).length) loadCommon(); return; }
        if ((b0 = g('data-bpb-no'))) { refuseFinds(c, [S0.list[Number(b0.dataset.bpbNo)]]); return; }
        if (g('data-bpb-yesall')) { const l = S0.list.filter(f => !f.done), ids = acceptFinds(c, l); if (ids.length) { const V = c.v4a; A().undoToast?.(i18n('🧵 {n} tendus.', {n: plural(ids.length, 'fil')}), {undo: () => { const keep = V.items.filter(i => !ids.includes(i.id)); V.items.length = 0; V.items.push(...keep); V.render(); V.commit(); if (cpState?.c === c) loadCommon(); }}); loadCommon(); } return; }
        if (g('data-bpb-noall')) { refuseFinds(c, S0.list.filter(f => !f.done)); return; }
        const art = e.target.closest('[data-bpb-find]'); if (art) { const f = S0.list[Number(art.dataset.bpbFind)], byPid = cardsByPid(c), its = f.people.map(p => byPid.get(Number(p.id))).filter(Boolean); if (its.length) c.v4a.focusOn(its, 1); }
    }
    /** les trouvailles pas encore validées : en pointillé entre les fiches (dessin à part, rien n'est posé) */
    function drawPreview() {
        const S0 = cpState; if (!S0) return; const {c} = S0, stage = c.v4a.stage;
        if (!stage.isConnected) return closeCommon();
        if (!S0.svg) { S0.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); S0.svg.setAttribute('class', 'bpb-preview'); S0.svg.setAttribute('aria-hidden', 'true'); stage.appendChild(S0.svg); }
        const r0 = stage.getBoundingClientRect(), byPid = cardsByPid(c), center = it => { const el = c.v4a.root.querySelector(`[data-bi="${CSS.escape(it.id)}"]`); if (!el) return null; const r = el.getBoundingClientRect(); return [r.left - r0.left + r.width / 2, r.top - r0.top + r.height / 2]; };
        let h = '';
        S0.list.filter(f => !f.done).forEach(f => { const pts = f.people.map(p => byPid.get(Number(p.id))).filter(Boolean).map(center).filter(Boolean); for (let i = 1; i < pts.length; i++) h += `<line x1="${pts[i - 1][0]}" y1="${pts[i - 1][1]}" x2="${pts[i][0]}" y2="${pts[i][1]}"/>`; });
        S0.svg.innerHTML = h;
    }

    /* ═════════ 17 🔔 la fiche posée a changé ═════════ */
    const chg = {board: 0, snaps: {}, changed: [], t: 0};
    async function loadChanges(c) {
        if (kiosk()) { chg.changed = []; return; }
        let r = {snaps: {}, changed: []}; try { r = await api('bpb_changes', {board_id: c.id}); } catch (_) { /* rien à montrer */ }
        if (cur() !== c) return;
        chg.board = c.id; chg.snaps = r.snaps || {}; chg.changed = r.changed || [];
        trackNew(c); c.v4a.render();
    }
    /** une fiche posée pas encore suivie (ou changée de personne) : ce qu'elle dit maintenant est gardé */
    function trackNew(c) {
        if (kiosk() || c.v4a.isLocked() || chg.board !== c.id) return;
        const cards = c.v4a.items.filter(i => i.type === 'person' && Number(i.person_id) > 0 && Number(chg.snaps[i.id]) !== Number(i.person_id)).map(i => ({item: i.id, person_id: Number(i.person_id)}));
        if (!cards.length) return;
        cards.forEach(x => { chg.snaps[x.item] = x.person_id; });
        clearTimeout(chg.t); chg.t = setTimeout(() => post('bpb_snap', {board_id: c.id, cards}).catch(() => {}), 600);
    }
    function changeMenu(c, itemId, anchor) {
        const row = chg.changed.find(x => x.item === itemId); if (!row) return;
        UI().menuAt?.(anchor, [{icon: '🔔', label: i18n('Voir ce qui a changé'), run: () => changeDialog(c, row)},
            ...(kiosk() ? [] : [{icon: '⟳', label: i18n('Mettre à jour la fiche posée'), run: () => applyChange(c, [row], 'update')}, {icon: '✓', label: i18n('Garder comme avant (ne plus prévenir)'), run: () => applyChange(c, [row], 'mute')}])],
        {title: i18n('🔔 {name} a changé', {name: row.name})});
    }
    const fmtDay = s => { if (!s) return ''; const d = new Date(String(s).replace(' ', 'T') + (String(s).length <= 19 ? 'Z' : '')); return isNaN(d) ? s : (window.LCNDA_I18N?.fmtDate ? window.LCNDA_I18N.fmtDate(d) : d.toLocaleDateString('fr-FR')); };
    function changeDialog(c, row) {
        const fils = c.v4a.items.filter(l => l.type === 'line' && l.kin?.calc && (l.from === row.item || l.to === row.item));
        ext.openDialog({eyebrow: i18n('FICHE POSÉE'), title: i18n('🔔 {name} a changé', {name: row.name}), submitLabel: kiosk() ? i18n('Fermer') : i18n('⟳ Mettre à jour'),
            body: `<div class="bpb-chg"><p class="muted">${esc(i18n('Posée le {a} · changée dans l’arbre le {b}', {a: fmtDay(row.placed_at), b: fmtDay(row.changed_at) || '?'}))}</p>
                <div class="bpb-scroll"><table class="bpb-diff"><thead><tr><th>${esc(i18n('Champ'))}</th><th>${esc(i18n('Sur le tableau'))}</th><th>${esc(i18n('Dans l’arbre'))}</th></tr></thead><tbody>${row.diff.map(d => `<tr><th>${esc(i18n(d.label))}</th><td data-i18n-off>${esc(d.before || '—')}</td><td data-i18n-off><b>${esc(d.now || '—')}</b></td></tr>`).join('')}</tbody></table></div>
                ${fils.length ? `<p>${esc(i18n('🧵 {n} sera recalculé.', {n: plural(fils.length, 'fil calculé')}))}</p>` : ''}
                ${kiosk() ? '' : `<p><button type="button" class="button small secondary" data-bpb-mute>✓ ${esc(i18n('Garder comme avant'))}</button></p>`}</div>`,
            onOpen: d => d.querySelector('[data-bpb-mute]')?.addEventListener('click', () => { d.close(); applyChange(c, [row], 'mute'); }),
            onSubmit: () => { if (!kiosk()) applyChange(c, [row], 'update'); return true; }});
    }
    function allChanges(c) {
        const rows = chg.changed; if (!rows.length) return;
        ext.openDialog({eyebrow: i18n('TABLEAU'), title: i18n('🔔 Les fiches qui ont changé'), submitLabel: kiosk() ? i18n('Fermer') : i18n('⟳ Tout mettre à jour'),
            body: `<ul class="bpb-chglist">${rows.map((r, i) => `<li><button type="button" class="link-button" data-bpb-see="${i}" data-i18n-off>${esc(r.name)}</button> <small class="muted">${esc(r.diff.map(d => i18n(d.label)).join(', '))}</small></li>`).join('')}</ul>`,
            onOpen: d => d.addEventListener('click', e => { const b0 = e.target.closest('[data-bpb-see]'); if (b0) { d.close(); changeDialog(c, rows[Number(b0.dataset.bpbSee)]); } }),
            onSubmit: () => { if (!kiosk()) applyChange(c, rows.slice(), 'update'); return true; }});
    }
    async function applyChange(c, rows, mode) {
        if (!canWrite(c) || !rows.length) return;
        const befores = [];
        try { for (const r of rows) { const x = await post('bpb_snap_set', {board_id: c.id, item: r.item, mode}); befores.push({item: r.item, ...(x.before || {})}); } } catch (e) { toast(e.message, 'error'); return; }
        const filBefore = mode === 'update' ? await recalcKin(c, rows.map(r => r.item)) : [];
        await loadChanges(c);
        A().undoToast?.(mode === 'update' ? i18n('⟳ {n} à jour.', {n: plural(rows.length, 'fiche posée', 'fiches posées')}) : i18n('✓ On ne préviendra plus pour {n}.', {n: plural(rows.length, 'fiche', 'fiches')}), {icon: '🔔', undo: async () => {
            for (const b0 of befores) await post('bpb_snap_set', {board_id: c.id, item: b0.item, mode: 'restore', snap: b0.snap, mute: b0.mute});
            const c2 = cur(); if (c2 && c2.id === c.id && filBefore.length) { filBefore.forEach(f => { const l = c2.v4a.byId(f.id); if (l) { l.text = f.text; l.kin = f.kin; } }); c2.v4a.render(); c2.v4a.commit(); }
            if (cur()?.id === c.id) await loadChanges(cur());
        }});
    }

    /* ═════════ ⚖️ poids des indices, totaux pour / contre ; 🌳 chemin sous le fil ; 🔔 badges ═════════ */
    const DOTS = w => '●'.repeat(w) + '○'.repeat(3 - w);
    const inside = (n, f) => { const cx = n.x + n.w / 2, cy = n.y + n.h / 2; return cx >= f.x && cx <= f.x + f.w && cy >= f.y && cy <= f.y + f.h; };
    function afterRender(root) {
        const c = cur(); if (!c || c.v4a.root !== root) return;
        const V = c.v4a, at = id => root.querySelector(`[data-bi="${CSS.escape(id)}"]`), ro = kiosk() || V.isLocked();
        const weighted = V.items.filter(i => i.type === 'note' && i.iw);
        weighted.forEach(n => { const el = at(n.id); if (!el || el.querySelector(':scope > .bpb-w')) return; el.insertAdjacentHTML('beforeend', `<button type="button" class="bpb-w" data-bpb-w="${esc(n.id)}" title="${esc(i18n('Le poids de cet indice (1 à 3) : un clic le change'))}" aria-label="${esc(i18n('Poids {n} sur 3', {n: n.iw}))}" ${ro ? 'disabled' : ''}>${DOTS(n.iw)}</button>`); });
        V.items.filter(i => i.type === 'frame' && i.side).forEach(f => {
            const el = at(f.id); if (!el) return; el.querySelector(':scope > .bpb-total')?.remove();
            const tot = weighted.filter(n => inside(n, f)).reduce((s, n) => s + n.iw, 0);
            el.insertAdjacentHTML('beforeend', `<span class="bpb-total is-${f.side}">${f.side === 'pour' ? '👍' : '👎'} ${esc(i18n('total {n}', {n: tot}))}</span>`);
        });
        if (!kiosk()) V.items.filter(l => l.type === 'line' && l.kin?.show && l.kin.path).forEach(l => { const lb = at(l.id)?.querySelector('.h-bi-linelabel'); if (lb && !lb.querySelector('.bpb-kinpath')) lb.insertAdjacentHTML('beforeend', `<small class="bpb-kinpath" data-i18n-off>${esc(l.kin.path)}</small>`); });
        const chgIds = new Set(chg.board === c.id && !kiosk() ? chg.changed.map(r => r.item) : []); // le dessin garde les éléments d'avant : les pastilles qui n'ont plus lieu d'être s'en vont
        root.querySelectorAll('.bpb-chgbadge').forEach(b0 => { if (!chgIds.has(b0.dataset.bpbChg)) b0.remove(); });
        root.querySelectorAll('.bpb-w').forEach(b0 => { const n = V.byId(b0.dataset.bpbW); if (!n?.iw) b0.remove(); else if (b0.textContent !== DOTS(n.iw)) { b0.textContent = DOTS(n.iw); b0.setAttribute('aria-label', i18n('Poids {n} sur 3', {n: n.iw})); } });
        if (chg.board === c.id && !kiosk()) {
            chg.changed.forEach(r => { const el = at(r.item); if (el && !el.querySelector(':scope > .bpb-chgbadge')) el.insertAdjacentHTML('beforeend', `<button type="button" class="bpb-chgbadge" data-bpb-chg="${esc(r.item)}">${esc(i18n('🔔 a changé'))}</button>`); });
            const hb = root.querySelector('[data-bpb-chgall]'), n = chg.changed.length;
            if (hb) { hb.hidden = !n; hb.textContent = n === 1 ? i18n('🔔 1 fiche a changé') : i18n('🔔 {n} fiches ont changé', {n}); }
            const cm = root.querySelector('[data-bpb-cmore]'); if (cm) cm.textContent = n ? `🔔 ${n}` : '🧩';
            trackNew(c);
        }
    }
    function onRootClick(e) {
        const c = cur(); if (!c) return; let b0;
        if ((b0 = e.target.closest('[data-bpb-w]'))) { e.preventDefault(); e.stopPropagation(); if (!canWrite(c)) return; const n = c.v4a.byId(b0.dataset.bpbW); if (!n) return; n.iw = n.iw % 3 + 1; c.v4a.render(); c.v4a.commit(); return; }
        if ((b0 = e.target.closest('[data-bpb-chg]'))) { e.preventDefault(); e.stopPropagation(); changeMenu(c, b0.dataset.bpbChg, b0); }
    }

    /* ═════════ 16 ↗ verser dans l'enquête ═════════ */
    async function verserDialog(c) {
        const b = c.plusB.board; if (b.owner_type !== 'investigation' || !Number(b.owner_id) || !canWrite(c)) return;
        let sent = []; try { sent = (await api('bpb_leads', {board_id: c.id, investigation_id: b.owner_id})).sent || []; } catch (_) {}
        const sentSet = new Set(sent), V = c.v4a;
        const leads = V.items.filter(i => i.type === 'note' && i.hyp).map(i => ({key: i.id, kind: 'lead', hyp: i.hyp, title: plain(i.text).slice(0, 200)})).filter(r => r.title);
        const todos = V.items.filter(i => i.type === 'checklist').flatMap(i => (i.checks || []).map((ch, n) => ({key: `${i.id}:${n}-${hashTxt(ch.t)}`, kind: 'todo', title: plain(ch.t).slice(0, 200), done: !!ch.done}))).filter(r => r.title && !r.done);
        const HYPI = {todo: '❓', ok: '✅', no: '❌'};
        const row = (r, show) => `<label class="checkbox-line bpb-vrow${sentSet.has(r.key) ? ' is-sent' : ''}" ${show ? '' : 'hidden'} data-bpb-hyp="${r.hyp || ''}"><input type="checkbox" data-bpb-v="${esc(r.key)}" ${sentSet.has(r.key) || (r.hyp && r.hyp !== 'todo') ? '' : 'checked'} ${sentSet.has(r.key) ? 'disabled' : ''}> <span>${r.kind === 'todo' ? '☐' : HYPI[r.hyp]} <span data-i18n-off>${esc(r.title)}</span></span> <small class="muted">${esc(sentSet.has(r.key) ? i18n('déjà versée') : r.kind === 'todo' ? i18n('→ à faire') : i18n('→ nouvelle piste'))}</small></label>`;
        const all = [...leads, ...todos];
        ext.openDialog({eyebrow: i18n('ENQUÊTE'), title: i18n('↗ Verser dans « {name} »', {name: b.owner_label || i18n('l’enquête')}), submitLabel: i18n('↗ Verser'),
            body: `<div class="bpb-verser"><h4>${esc(i18n('Pistes'))} (${leads.filter(r => r.hyp === 'todo').length})</h4>${leads.map(r => row(r, r.hyp === 'todo')).join('') || `${window.LCNDA_APP.empty(i18n('Aucune note ❓ à vérifier sur ce tableau.'))}`}
                <h4>${esc(i18n('À faire'))} (${todos.length})</h4>${todos.map(r => row(r, true)).join('') || `${window.LCNDA_APP.empty(i18n('Aucune ligne ☐ à cocher.'))}`}
                ${leads.some(r => r.hyp !== 'todo') ? `<label class="checkbox-line"><input type="checkbox" data-bpb-concl> ${esc(i18n('Les ✅ et ❌ : les verser aussi (conclues)'))}</label>` : ''}
                ${b.part ? `<p class="muted">${esc(i18n('Partie'))} : <span data-i18n-off>${esc(b.part)}</span></p>` : ''}<p class="muted"><small>${esc(i18n('Chaque piste garde un lien vers sa note (↗ ouvre le tableau sur elle). Rien n’est versé deux fois.'))}</small></p></div>`,
            onOpen: d => d.querySelector('[data-bpb-concl]')?.addEventListener('change', e => d.querySelectorAll('[data-bpb-hyp="ok"], [data-bpb-hyp="no"]').forEach(l => { l.hidden = !e.target.checked; const i = l.querySelector('input'); if (!i.disabled) i.checked = e.target.checked; })),
            onSubmit: async form => {
                const keys = new Set([...form.querySelectorAll('[data-bpb-v]:checked:not(:disabled)')].filter(i => !i.closest('[hidden]')).map(i => i.dataset.bpbV));
                const rows = all.filter(r => keys.has(r.key));
                if (!rows.length) { toast(i18n('Rien de coché.'), 'error'); return false; }
                const r = await post('bpb_verser', {board_id: c.id, investigation_id: b.owner_id, rows});
                if (r.error) throw new Error(r.error);
                A().undoToast?.(i18n('↗ {a} et {b} versés dans l’enquête.', {a: plural(r.leads || 0, 'piste'), b: plural(r.todos || 0, '« à faire »', '« à faire »')}), {icon: '↗', undo: () => post('bpb_verser_undo', {board_id: c.id, ids: r.ids})});
                return true;
            }});
    }
    function hashTxt(s) { let h = 0; for (const ch of String(s || '')) h = (h * 31 + ch.codePointAt(0)) >>> 0; return h.toString(36); }
    /** dans l'enquête : la piste venue d'un tableau a son ↗ (l'app rouvre le tableau sur la note : heritage-boards-v4a.js) */
    function leadLink(item) {
        const m = /#enquetes\/tableaux\/(\d{1,10})\/([A-Za-z0-9_-]{1,40})/.exec(String(item?.notes || ''));
        return m ? `<p class="bpb-leadlink"><a class="button small secondary" href="#enquetes/tableaux/${m[1]}/${m[2]}">↗ ${esc(i18n('Ouvrir le tableau sur la note'))}</a></p>` : '';
    }
    function hookLeadLinks() {
        const cx = ext.connexions; // heritage-connexions.js (chargé après) : on l'enveloppe une fois la page prête
        if (!cx || cx.linksHtml?._bpb) return;
        const orig = cx.linksHtml;
        cx.linksHtml = Object.assign(item => (typeof orig === 'function' ? orig(item) || '' : '') + leadLink(item), {_bpb: true});
    }

    /* ═════════ 14 🎤 notes pour moi, vue présentateur, minuteur ═════════ */
    const pres = {board: 0, steps: {}, plan: 0, warn: 0, run: null};
    async function loadPresent(c) { try { const r = await api('bpb_present', {board_id: c.id}); if (cur() === c) Object.assign(pres, {board: c.id, steps: r.steps || {}, plan: Number(r.plan) || 0, warn: Number(r.warn) || 0}); } catch (_) { Object.assign(pres, {board: c.id, steps: {}, plan: 0, warn: 0}); } }
    const presentMenuRows = () => { const c = cur(); return c ? [['bpbnotes', i18n('🎤 Notes et vue présentateur…'), !c.plusB.steps().length]] : []; };
    function presentMenuPick(k) { const c = cur(); if (k !== 'bpbnotes' || !c) return false; notesDialog(c); return true; }
    const planOf = () => pres.plan || Object.values(pres.steps).reduce((s, x) => s + (Number(x.min) || 0), 0);
    function notesDialog(c) {
        const steps = c.plusB.steps(), ro = kiosk() || c.v4a.isLocked(), p = pref();
        const rowsHtml = steps.map((st, i) => { const x = pres.steps[st.id] || {}; return `<div class="bpb-nrow"><span class="bpb-nn">${i + 1}</span><strong data-i18n-off>${esc(st.name || i18n('Étape {n}', {n: i + 1}))}</strong>
            <label class="bpb-min">⏱ <input type="number" min="0" max="600" data-bpb-min="${esc(st.id)}" value="${x.min || ''}" placeholder="—" ${ro ? 'disabled' : ''} aria-label="${esc(i18n('Minutes prévues'))}"> ${esc(i18n('min'))}</label>
            <details ${x.notes ? 'open' : ''}><summary>🗒 ${esc(i18n('notes'))}${x.notes ? ` (${x.notes.split('\n').filter(Boolean).length})` : ''}</summary><textarea data-bpb-notes="${esc(st.id)}" rows="3" maxlength="4000" placeholder="${esc(i18n('Notes pour moi (jamais montrées au public, jamais exportées)'))}" ${ro ? 'disabled' : ''}>${esc(x.notes || '')}</textarea></details></div>`; }).join('');
        ext.openDialog({eyebrow: i18n('TABLEAU'), title: i18n('🎤 Les étapes : notes et minuteur'), submitLabel: ro ? i18n('Fermer') : i18n('Enregistrer'),
            body: `<div class="bpb-notes">${rowsHtml}
                <label class="checkbox-line"><input type="checkbox" name="presenter" ${p.presenter === false ? '' : 'checked'}> ${esc(i18n('Vue présentateur : proposée toute seule quand un 2ᵉ écran est branché'))}</label>
                <label class="checkbox-line"><input type="checkbox" name="timer" ${p.timer === false ? '' : 'checked'}> ${esc(i18n('Minuteur dans la barre ◀ ▶'))}</label>
                <div class="bpb-plan"><label>${esc(i18n('Temps prévu'))} <input type="number" min="0" max="600" name="plan" value="${pres.plan || ''}" placeholder="${planOf() || '—'}" ${ro ? 'disabled' : ''}> ${esc(i18n('min'))}</label><label>${esc(i18n('prévenir à'))} <input type="number" min="0" max="600" name="warn" value="${pres.warn || ''}" placeholder="—" ${ro ? 'disabled' : ''}> ${esc(i18n('min'))}</label></div></div>`,
            onSubmit: async form => {
                savePref({presenter: form.elements.presenter.checked, timer: form.elements.timer.checked});
                if (ro) return true;
                const out = {}; steps.forEach(st => { out[st.id] = {notes: form.querySelector(`[data-bpb-notes="${CSS.escape(st.id)}"]`)?.value || '', min: Number(form.querySelector(`[data-bpb-min="${CSS.escape(st.id)}"]`)?.value) || 0}; });
                await post('bpb_present_save', {board_id: c.id, steps: out, plan: Number(form.elements.plan.value) || 0, warn: Number(form.elements.warn.value) || 0});
                pres.steps = out; pres.plan = Number(form.elements.plan.value) || 0; pres.warn = Number(form.elements.warn.value) || 0;
                toast(i18n('Notes et minutes enregistrées.'));
                return true;
            }});
    }
    function elapsed() { const r = pres.run; return r ? r.acc + (r.paused ? 0 : Date.now() - r.t0) : 0; }
    function timerText() { const plan = planOf(); return `⏱ ${mmss(elapsed())}${plan ? ` / ${mmss(plan * 60000)}` : ''}`; }
    function timerState() { const plan = planOf(), warn = pres.warn || (plan > 2 ? plan - 2 : 0), m = elapsed() / 60000; return plan && m >= plan ? 'is-over' : warn && m >= warn ? 'is-warn' : ''; }
    function presentStart(ctx) {
        const c = cur(); if (!c) return;
        presentEnd();
        pres.run = {ctx, c, t0: Date.now(), acc: 0, paused: false, iv: 0, panel: null, win: null};
        pres.run.iv = setInterval(tick, 500);
        // 🎤 un 2ᵉ écran branché : la vue présentateur s'ouvre toute seule (dans une autre fenêtre, à glisser sur l'écran de l'ordinateur)
        if (pref().presenter !== false && window.screen?.isExtended === true) openPresenter(true);
    }
    function presentShow(bar, n) {
        const r = pres.run; if (!r) return; r.n = n;
        if (pref().timer !== false) bar.insertAdjacentHTML('beforeend', `<span class="bpb-ptimer ${timerState()}" data-bpb-ptimer>${esc(timerText())}</span>`);
        bar.insertAdjacentHTML('beforeend', `<button type="button" data-bpb-presenter title="${esc(i18n('Vue présentateur : l’étape, la suivante, les notes, le minuteur'))}" aria-label="${esc(i18n('Vue présentateur'))}">🎤</button>`);
        bar.querySelector('[data-bpb-presenter]').addEventListener('click', e => { e.stopPropagation(); if (r.panel || r.win) closePresenter(); else openPresenter(false); });
        paintPresenter();
    }
    function presentEnd() { const r = pres.run; if (!r) return; clearInterval(r.iv); closePresenter(); pres.run = null; }
    function tick() {
        const r = pres.run; if (!r) return;
        if (!r.c.v4a.root.isConnected) return presentEnd();
        r.c.v4a.root.querySelectorAll('[data-bpb-ptimer]').forEach(s => { s.textContent = timerText(); s.className = `bpb-ptimer ${timerState()}`; });
        [r.panel, r.win?.document?.body].forEach(h => { const t = h?.querySelector?.('[data-bpb-time]'); if (t) { t.textContent = timerText().replace('⏱ ', ''); t.className = `bpb-ptime ${timerState()}`; } const p = h?.querySelector?.('[data-pp="pause"]'); if (p) p.textContent = r.paused ? `▶ ${i18n('Reprendre')}` : `⏸ ${i18n('Pause minuteur')}`; });
    }
    /** ce qu'une étape montre : les fiches et les notes dans son cadre */
    function stepContent(c, st) {
        if (!st) return [];
        return c.v4a.items.filter(i => !['line', 'draw', 'frame'].includes(i.type) && !c.v4a.hidden(i.id) && i.x + i.w / 2 >= st.x && i.x + i.w / 2 <= st.x + st.w && i.y + i.h / 2 >= st.y && i.y + i.h / 2 <= st.y + st.h)
            .sort((a, b) => a.y - b.y || a.x - b.x).map(i => nameOf(c, i)).filter(Boolean).slice(0, 8);
    }
    function presenterHtml() {
        const r = pres.run; if (!r) return ''; const {c, ctx} = r, list = ctx.list, n = r.n || 0, st = list[n], nx = list[n + 1], notes = kiosk() ? '' : (pres.steps[st?.id]?.notes || '');
        return `<div class="bpb-pv"><section class="bpb-pvcur"><h3>${esc(i18n('Étape {n} / {all}', {n: n + 1, all: list.length}))} · <span data-i18n-off>${esc(st?.name || '')}</span></h3><p data-i18n-off>${stepContent(c, st).map(esc).join(' · ')}</p></section>
            <section class="bpb-pvnext"><h4>${nx ? `${esc(i18n('Suivante :'))} ${n + 2} · <span data-i18n-off>${esc(nx.name || '')}</span>` : esc(i18n('C’était la dernière étape.'))}</h4>${nx ? `<p data-i18n-off>${stepContent(c, nx).map(esc).join(' · ')}</p>` : ''}</section>
            <section class="bpb-pvtime"><h4>${esc(i18n('Temps'))}</h4><strong class="bpb-ptime ${timerState()}" data-bpb-time>${esc(timerText().replace('⏱ ', ''))}</strong>${planOf() ? ` <small>${esc(i18n('prévu'))}</small>` : ''}</section>
            <section class="bpb-pvnotes"><h4>${esc(i18n('Notes pour moi'))}</h4>${notes ? `<div class="bpb-pvtext" data-i18n-off>${esc(notes).replace(/\n/g, '<br>')}</div>` : `<p class="muted">${esc(i18n('Pas de note pour cette étape.'))}</p>`}</section>
            <nav class="bpb-pvbtns"><button type="button" data-pp="prev" ${n ? '' : 'disabled'}>◀ ${esc(i18n('Avant'))}</button><button type="button" data-pp="pause">${r.paused ? `▶ ${esc(i18n('Reprendre'))}` : `⏸ ${esc(i18n('Pause minuteur'))}`}</button><button type="button" data-pp="reset">↺ ${esc(i18n('Remettre à 0'))}</button><button type="button" data-pp="next" ${nx ? '' : 'disabled'}>${esc(i18n('Suivante'))} ▶</button><button type="button" data-pp="end">⏹ ${esc(i18n('Finir'))}</button>${r.win ? '' : `<button type="button" data-pp="win" title="${esc(i18n('Dans une autre fenêtre (pour un 2ᵉ écran)'))}">⧉</button>`}</nav></div>`;
    }
    function presenterAct(k) {
        const r = pres.run; if (!r) return;
        if (k === 'prev') r.ctx.go((r.n || 0) - 1);
        else if (k === 'next') r.ctx.go((r.n || 0) + 1);
        else if (k === 'pause') { if (r.paused) { r.t0 = Date.now(); r.paused = false; } else { r.acc += Date.now() - r.t0; r.paused = true; } tick(); }
        else if (k === 'reset') { r.acc = 0; r.t0 = Date.now(); tick(); }
        else if (k === 'end') r.ctx.end();
        else if (k === 'win') { closePresenter(); openPresenter(true); }
    }
    function openPresenter(inWindow) {
        const r = pres.run; if (!r) return;
        if (inWindow) {
            let w = null; try { w = window.open('', 'lcnda-presenter', 'width=900,height=640'); } catch (_) { w = null; }
            if (w && w.document) {
                const dark = document.documentElement.classList.contains('dark') || document.body.classList.contains('dark') || document.documentElement.dataset.theme === 'dark';
                w.document.open(); w.document.write(`<!doctype html><html lang="${esc(document.documentElement.lang || 'fr')}"><head><meta charset="utf-8"><title>${esc(i18n('Vue présentateur'))}</title><style>${PV_CSS}</style></head><body class="${dark ? 'is-dark' : ''}"><main data-pvhost></main></body></html>`); w.document.close();
                w.document.addEventListener('click', e => { const b0 = e.target.closest('[data-pp]'); if (b0) presenterAct(b0.dataset.pp); });
                w.addEventListener('keydown', e => { if (['ArrowRight', ' ', 'PageDown'].includes(e.key)) { e.preventDefault(); presenterAct('next'); } else if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); presenterAct('prev'); } });
                r.win = w; paintPresenter(); return;
            }
        }
        const stage = r.c.v4a.stage, p = document.createElement('aside'); p.className = 'bpb-presenter'; p.setAttribute('aria-label', i18n('Vue présentateur'));
        p.addEventListener('pointerdown', e => e.stopPropagation());
        p.addEventListener('click', e => { e.stopPropagation(); const b0 = e.target.closest('[data-pp]'); if (b0) presenterAct(b0.dataset.pp); });
        (r.c.v4a.root || stage).appendChild(p); r.panel = p; paintPresenter(); // dans le tableau entier (pas la scène) : visible même si la scène est étroite
    }
    function paintPresenter() {
        const r = pres.run; if (!r) return;
        if (r.panel) r.panel.innerHTML = presenterHtml();
        if (r.win) { if (r.win.closed) r.win = null; else { const h = r.win.document.querySelector('[data-pvhost]'); if (h) h.innerHTML = presenterHtml(); } }
    }
    function closePresenter() { const r = pres.run; if (!r) return; r.panel?.remove(); r.panel = null; try { r.win && !r.win.closed && r.win.close(); } catch (_) {} r.win = null; }
    const PV_CSS = `:root{--bg:#f4f5f7;--paper:#fff;--ink:#111;--muted:#555;--blue:#055dff;--org:#b85c00;--red:#c62828}
        body.is-dark{--bg:#121417;--paper:#1c1f24;--ink:#eceef2;--muted:#b4b9c3;--blue:#5b93ff;--org:#ffad5c;--red:#ff6b6b}
        @media (prefers-color-scheme:dark){body:not(.is-light){--bg:#121417;--paper:#1c1f24;--ink:#eceef2;--muted:#b4b9c3;--blue:#5b93ff;--org:#ffad5c;--red:#ff6b6b}}
        html,body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.45 system-ui,sans-serif}
        .bpb-pv{display:grid;gap:12px;padding:16px;grid-template-columns:2fr 1fr}.bpb-pv section{background:var(--paper);border:2px solid var(--ink);box-shadow:4px 4px 0 var(--blue);padding:12px;min-width:0;overflow-wrap:anywhere}
        .bpb-pvnotes,.bpb-pvbtns{grid-column:1/-1}.bpb-pv h3,.bpb-pv h4{margin:0 0 6px}.bpb-ptime{font-size:2em}.is-warn{color:var(--org)}.is-over{color:var(--red)}.muted{color:var(--muted)}
        .bpb-pvbtns{display:flex;flex-wrap:wrap;gap:8px}.bpb-pvbtns button{font:inherit;background:var(--paper);color:var(--ink);border:2px solid var(--ink);box-shadow:3px 3px 0 var(--blue);padding:8px 12px;cursor:pointer}
        @media (max-width:600px){.bpb-pv{grid-template-columns:1fr}}`;

    /* ═════════ 15 🎞 une diapo par étape vers la Présentation ═════════ */
    const exportMenuRows = () => (ext.keynoteFromSlideshow && A().importMediaFile && !kiosk() ? [['bpbslides', i18n('🎞 Envoyer vers Présentation : une diapo par étape…')]] : []);
    function exportMenuPick(k) { const c = cur(); if (k !== 'bpbslides' || !c) return false; slidesDialog(c); return true; }
    const framesOf = c => c.v4a.items.filter(i => i.type === 'frame' && !c.v4a.hidden(i.id)).sort((a, b) => a.y - b.y || a.x - b.x).map(f => ({id: '', name: f.title || i18n('Cadre'), x: f.x - 30, y: f.y - 30, w: f.w + 60, h: f.h + 60}));
    function slidesDialog(c) {
        const steps = c.plusB.steps(), frames = framesOf(c);
        if (!steps.length && !frames.length) { toast(i18n('Ajoute d’abord des étapes (▶ Présenter → ＋ La vue actuelle comme étape) ou des cadres.'), 'error'); return; }
        const by = steps.length ? 'steps' : 'frames';
        ext.openDialog({eyebrow: i18n('PRÉSENTATION'), title: i18n('🎞 Le tableau en diapos'), submitLabel: i18n('🎞 Créer les diapos'),
            body: `<div class="bpb-slides"><fieldset><legend>${esc(i18n('Une diapo par'))}</legend><label class="checkbox-line"><input type="radio" name="by" value="steps" ${by === 'steps' ? 'checked' : ''} ${steps.length ? '' : 'disabled'}> ▶ ${esc(i18n('étape ({n})', {n: steps.length}))}</label><label class="checkbox-line"><input type="radio" name="by" value="frames" ${by === 'frames' ? 'checked' : ''} ${frames.length ? '' : 'disabled'}> ▭ ${esc(i18n('cadre ({n})', {n: frames.length}))}</label></fieldset>
                <label class="checkbox-line"><input type="checkbox" name="first" checked> ${esc(i18n('Une première diapo avec le titre du tableau'))}</label>
                <label class="checkbox-line"><input type="checkbox" name="notes" checked> ${esc(i18n('Les « notes pour moi » vont dans les notes des diapos'))}</label>
                <p class="muted"><small>${esc(i18n('Chaque diapo reçoit une image nette de son étape (rangée dans les médias), avec son titre. Rien n’est envoyé sur Internet.'))}</small></p></div>`,
            onSubmit: async form => {
                const list = form.elements.by.value === 'frames' ? frames : steps;
                const n = await sendSlides(c, list, {first: form.elements.first.checked, notes: form.elements.notes.checked});
                return n !== null;
            }});
    }
    async function sendSlides(c, list, o = {}) {
        const P = c.plusB, vis = c.v4a.items.filter(i => !P.hiddenIds().has(i.id)), bb = P.bbox(vis);
        if (!bb || !list.length) return null;
        const maxW = Math.max(...list.map(s => s.w), 1), k = Math.max(0.1, Math.min(1600 / maxW, Math.sqrt(16e6 / Math.max(1, (bb.w + 80) * (bb.h + 80))), 16000 / (bb.w + 80), 16000 / (bb.h + 80)));
        toast(i18n('Préparation des diapos…'));
        const url = await P.thumbnail(0, 0, k, 'image/jpeg');
        const img = await new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = url; });
        if (!img) { toast(i18n('image impossible (une image d’un autre site l’empêche, ou le tableau est trop grand)'), 'error'); return null; }
        const slides = [], title = P.title();
        if (o.first) slides.push({type: 'title', title, sub: c.plusB.board.owner_label || ''});
        for (let i = 0; i < list.length; i++) {
            const st = list[i], cv = document.createElement('canvas'), sx = (st.x - bb.x + 40) * k, sy = (st.y - bb.y + 40) * k;
            cv.width = Math.max(1, Math.round(st.w * k)); cv.height = Math.max(1, Math.round(st.h * k));
            const x = cv.getContext('2d'); x.fillStyle = '#ffffff'; x.fillRect(0, 0, cv.width, cv.height); x.drawImage(img, -sx, -sy);
            const blob = await new Promise(res => cv.toBlob(res, 'image/jpeg', .9));
            let m; try { m = await A().importMediaFile(new File([blob], `${title.slice(0, 60)} — ${i + 1}.jpg`, {type: 'image/jpeg'}), ['image']); } catch (e) { toast(e.message, 'error'); return null; }
            slides.push({type: 'photo', filename: m.filename, text: `${i + 1} · ${st.name || ''}`, notes: o.notes && !kiosk() ? (pres.steps[st.id]?.notes || '') : ''});
        }
        await ext.keynoteFromSlideshow({slides}, title);
        toast(i18n('🎞 {n} dans la Présentation.', {n: plural(slides.length, 'diapo')}));
        return slides.length;
    }

    /* ═════════ 12 🗂 les modèles de départ (8 nouveaux) ═════════ */
    const NEWT = [
        {key: 'life', icon: '🧭', label: 'Frise d’une vie', hint: 'Naissance → décès d’une personne, ses actes, ses lieux ; trous en ❓.', ask: 'person'},
        {key: 'cousins', icon: '🌿', label: 'Arbre des cousins', hint: 'Un couple d’ancêtres, enfants, petits-enfants : cousins germains côte à côte.', ask: 'person'},
        {key: 'hyp', icon: '🤔', label: 'Hypothèses pour / contre', hint: 'Une hypothèse, deux colonnes, chaque indice avec un poids (1 à 3).', ask: ''},
        {key: 'photo', icon: '📷', label: 'Qui est sur la photo ?', hint: 'La photo au centre, un numéro par visage, une note par numéro.', ask: ''},
        {key: 'migr', icon: '🧳', label: 'Migrations d’une famille', hint: 'La carte de la famille et chaque départ, avec l’année.', ask: 'person'},
        {key: 'plan', icon: '🗺', label: 'Plan de recherche', hint: 'Question · sources à voir · où · fait / à faire.', ask: ''},
        {key: 'homonyms', icon: '👥', label: 'Comparer deux homonymes', hint: 'Deux personnes du même nom : dates, lieux, conjoints, ligne par ligne.', ask: 'two'},
        {key: 'puzzle', icon: '🧩', label: 'Puzzle de la maison / du village', hint: 'Le plan en morceaux : qui habitait où, année par année ; les trous en pointillé.', ask: ''},
    ];
    const NOTE = ['#fff3a3', '#ffd6a5', '#caffbf', '#bde0fe', '#e4c1f9', '#ffc6d9', '#f1f1f1'];
    /** un petit atelier pour poser : ids, profondeur */
    const maker = () => { const out = []; let z = 1; const add = o => { const it = {id: uid(), z: z++, x: 0, y: 0, w: 120, h: 80, ...o}; out.push(it); return it; }; return {out, add}; };
    const ph = (add, x, y, text = '👤 à choisir') => add({type: 'note', ph: 'person', text: i18n(text), x, y, w: 230, h: 90, fill: '#f1f1f1', fs: 16});
    const brief = e => (e ? [e.date || e.year || '', e.place || ''].filter(Boolean).join(', ') : '');
    const GEN = {
        async life([p], H) {
            const {out, add} = maker();
            add({type: 'text', text: p ? i18n('🧭 La vie de {name}', {name: p.name}) : i18n('🧭 Frise d’une vie'), x: 0, y: 0, w: 760, h: 44, fs: 28, bold: true});
            if (p) { add({type: 'person', person_id: p.id, x: 0, y: 60, w: 230, h: 90}); add({type: 'timeline', person_id: p.id, tlMode: 'person', title: i18n('Frise de {name}', {name: p.name}), x: 0, y: 170, w: 1100, h: 300, fs: 12}); add({type: 'map', mapSrc: 'person:' + p.id, pins: [], title: i18n('Les lieux de {name}', {name: p.name}), x: 1140, y: 170, w: 460, h: 300}); }
            else { ph(add, 0, 60); add({type: 'shape', shape: 'rect', text: i18n('🗓 La frise de la personne'), x: 0, y: 170, w: 1100, h: 300, fill: '#eef4ff', stroke: '#1d3557', sw: 2, dash: 'dash', fs: 18}); }
            const gaps = [];
            if (!p?.birth) gaps.push(i18n('Naissance : date et lieu à trouver')); else if (!p.birth.place) gaps.push(i18n('Naissance : lieu à trouver'));
            if (!p || !(p.partners || []).length) gaps.push(i18n('Mariage à trouver'));
            if (!p?.death && p?.living !== 'living') gaps.push(i18n('Décès : date et lieu à trouver')); else if (p?.death && !p.death.place) gaps.push(i18n('Décès : lieu à trouver'));
            (p?.events || []).filter(e => !e.place && e.year).slice(0, 4).forEach(e => gaps.push(i18n('{kind} {year} : lieu à trouver', {kind: e.kind, year: e.year})));
            gaps.slice(0, 8).forEach((t, i) => add({type: 'note', hyp: 'todo', text: t, x: i * 240, y: 500, w: 220, h: 110, fill: '#ffe8a3', fs: 15}));
            return {items: out, bg: 'dots'};
        },
        async cousins([p], H) {
            const {out, add} = maker();
            add({type: 'text', text: p ? i18n('🌿 Les cousins autour de {name}', {name: p.name}) : i18n('🌿 Arbre des cousins'), x: 0, y: -80, w: 900, h: 44, fs: 28, bold: true});
            const line = (a, b) => add({type: 'line', from: a.id, to: b.id, points: [[0, 0], [0, 0]], path: 'elbow', color: '#555555', sw: 2, headStart: 'none', headEnd: 'none', x: 0, y: 0, w: 4, h: 4});
            if (!p) {
                const top = ph(add, 0, 0, '👤 Le couple d’ancêtres'); const kids = [0, 1, 2].map(i => ph(add, i * 260, 200, '👤 Un enfant')); kids.forEach(k => line(top, k));
                kids.forEach((k, i) => [0, 1].forEach(j => line(k, ph(add, i * 260 + j * 0, 400 + j * 110, '👤 Un petit-enfant'))));
                add({type: 'note', text: i18n('Les petits-enfants d’un même couple sont cousins germains entre eux.'), x: 820, y: 0, w: 260, h: 120, fill: NOTE[3], fs: 15});
                return {items: out, bg: 'dots'};
            }
            const anc = add({type: 'person', person_id: p.id, x: 0, y: 0, w: 230, h: 90});
            (p.partners || []).slice(0, 2).forEach((sp, i) => add({type: 'person', person_id: Number(sp.id), x: 260 + i * 260, y: 0, w: 230, h: 90}));
            const kids = (p.children || []).slice(0, 12), kd = await Promise.all(kids.map(id => H.personData(id, true).catch(() => null)));
            let x = 0;
            kids.forEach((kid, i) => {
                const gk = (kd[i]?.children || []).slice(0, 6), w = Math.max(1, gk.length) * 250;
                const kc = add({type: 'person', person_id: kid, x: x + (w - 230) / 2, y: 220, w: 230, h: 90}); line(anc, kc);
                gk.forEach((g, j) => line(kc, add({type: 'person', person_id: g, x: x + j * 250, y: 440, w: 230, h: 90})));
                x += w + 40;
            });
            if (kids.length) add({type: 'note', text: i18n('Les petits-enfants d’un même couple sont cousins germains entre eux.'), x: Math.max(820, x), y: 0, w: 260, h: 120, fill: NOTE[3], fs: 15});
            return {items: out, bg: 'dots'};
        },
        async hyp() {
            const {out, add} = maker();
            add({type: 'note', text: i18n('⚖️ L’hypothèse : …'), x: 0, y: 0, w: 900, h: 100, fill: '#bde0fe', fs: 22, bold: true});
            add({type: 'frame', title: i18n('👍 POUR'), side: 'pour', x: 0, y: 140, w: 440, h: 560, fill: '#eaf6ee', stroke: '#1a7f37', z: 0});
            add({type: 'frame', title: i18n('👎 CONTRE'), side: 'contre', x: 460, y: 140, w: 440, h: 560, fill: '#fdeaea', stroke: '#c62828', z: 0});
            [[i18n('Un indice pour'), 1], [i18n('Un autre indice pour'), 3]].forEach(([t, w], i) => add({type: 'note', text: t, iw: w, x: 20, y: 200 + i * 120, w: 400, h: 96, fill: '#caffbf', fs: 16}));
            [[i18n('Un indice contre'), 2]].forEach(([t, w], i) => add({type: 'note', text: t, iw: w, x: 480, y: 200 + i * 120, w: 400, h: 96, fill: '#ffc6d9', fs: 16}));
            add({type: 'note', text: i18n('Un clic sur ●○○ change le poids. Glisse une note d’une colonne à l’autre : elle change de côté.'), x: 920, y: 140, w: 240, h: 140, fill: NOTE[6], fs: 14});
            return {items: out, bg: 'dots'};
        },
        async photo() {
            const {out, add} = maker();
            add({type: 'frame', title: i18n('📷 Qui est sur la photo ?'), x: 0, y: 0, w: 1060, h: 620, z: 0});
            add({type: 'shape', shape: 'rect', ph: 'media', text: i18n('🖼 Pose la photo ici (＋ Ajouter → un média)'), x: 20, y: 60, w: 640, h: 520, fill: '#f1f1f1', stroke: '#555555', sw: 2, dash: 'dash', fs: 18});
            [1, 2, 3, 4, 5, 6].forEach((n, i) => { add({type: 'shape', shape: 'ellipse', text: String(n), x: 60 + i * 95, y: 90 + (i % 2) * 60, w: 44, h: 44, fill: '#ffd400', stroke: '#111111', sw: 2, fs: 18, bold: true}); add({type: 'note', text: `${n} · ?`, x: 690, y: 60 + i * 88, w: 340, h: 76, fill: NOTE[i % NOTE.length], fs: 16}); });
            return {items: out, bg: 'dots'};
        },
        async migr([p], H) {
            const {out, add} = maker();
            add({type: 'text', text: p ? i18n('🧳 Les départs de la famille de {name}', {name: p.name}) : i18n('🧳 Migrations d’une famille'), x: 0, y: 0, w: 900, h: 44, fs: 28, bold: true});
            add({type: 'map', ...(p ? {mapSrc: 'family:' + p.id} : {}), pins: [], title: i18n('La carte de la famille'), x: 0, y: 60, w: 800, h: 480});
            if (p) add({type: 'person', person_id: p.id, x: 830, y: 60, w: 230, h: 90}); else ph(add, 830, 60);
            const rows = [[i18n('Qui'), i18n('De'), i18n('Vers'), i18n('Année')]];
            if (p) {
                const ids = [p.id, ...(p.partners || []).map(x => Number(x.id)), ...(p.parents || []), ...(p.children || [])].slice(0, 40), fam = await Promise.all(ids.map(id => H.personData(id).catch(() => null)));
                fam.filter(Boolean).forEach(m => { const a = m.birth?.place || '', b = m.death?.place || ''; if (a && b && a !== b) rows.push([m.name, a, b, String(m.death?.year || '?')]); });
            }
            if (rows.length === 1) rows.push(['', '', '', '']);
            add({type: 'table', cells: rows, header: true, x: 0, y: 570, w: 800, h: 38 * rows.length, fs: 14});
            return {items: out, bg: 'dots'};
        },
        async plan() {
            const {out, add} = maker();
            add({type: 'note', text: i18n('La question'), x: 0, y: 0, w: 420, h: 120, fill: '#ffd6a5', fs: 22, bold: true});
            add({type: 'table', cells: [[i18n('Source à voir'), i18n('Où'), i18n('Fait / à faire')], ['', '', ''], ['', '', ''], ['', '', ''], ['', '', '']], header: true, x: 0, y: 160, w: 760, h: 200, fs: 14});
            add({type: 'checklist', title: i18n('À faire'), checks: [{t: i18n('Demander le registre'), done: false}, {t: i18n('Voir le cadastre'), done: false}, {t: '', done: false}], x: 800, y: 160, w: 300, h: 160});
            add({type: 'note', text: i18n('Ce qu’on sait'), x: 460, y: 0, w: 300, h: 120, fill: NOTE[2], fs: 18});
            add({type: 'note', hyp: 'todo', text: i18n('Hypothèse à vérifier'), x: 800, y: 0, w: 300, h: 120, fill: '#ffe8a3', fs: 16});
            return {items: out, bg: 'grid'};
        },
        async homonyms([p, q], H) {
            const {out, add} = maker();
            add({type: 'text', text: i18n('👥 Comparer deux homonymes'), x: 0, y: 0, w: 700, h: 44, fs: 28, bold: true});
            if (p) add({type: 'person', person_id: p.id, x: 200, y: 60, w: 230, h: 90}); else ph(add, 200, 60);
            if (q) add({type: 'person', person_id: q.id, x: 460, y: 60, w: 230, h: 90}); else ph(add, 460, 60);
            const names = async ids => (await Promise.all((ids || []).map(id => H.personData(id).catch(() => null)))).filter(Boolean).map(x => x.name).join(', ');
            const places = x => [...new Set((x?.events || []).map(e => e.place).filter(Boolean))].slice(0, 5).join(', ');
            const fields = [['Naissance', x => brief(x?.birth)], ['Décès', x => brief(x?.death)], ['Lieux', places], ['Conjoints', x => names((x?.partners || []).map(s => Number(s.id)))], ['Parents', x => names(x?.parents)], ['Métier', x => x?.occupation || ''], ['Enfants', x => (x ? String((x.children || []).length) : '')]];
            const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
            const rows = [['', p?.name || i18n('Personne A'), q?.name || i18n('Personne B'), '≟']];
            for (const [l, f] of fields) { const a = await f(p), b = await f(q); rows.push([i18n(l), a, b, a && b ? (norm(a) === norm(b) ? '✓' : '✗') : '?']); }
            add({type: 'table', cells: rows, header: true, hcol: true, x: 0, y: 180, w: 900, h: 38 * rows.length, fs: 14, colw: [140, 330, 330, 60]});
            add({type: 'note', hyp: 'todo', text: i18n('La même personne ?'), x: 920, y: 180, w: 240, h: 110, fill: '#ffe8a3', fs: 18});
            return {items: out, bg: 'dots'};
        },
        async puzzle() {
            const {out, add} = maker();
            add({type: 'frame', title: i18n('🧩 Le plan du village'), x: 0, y: 0, w: 760, h: 460, z: 0});
            [0, 1, 2, 3, 4, 5].forEach(i => add({type: 'shape', shape: 'rect', text: i18n('Maison {n}', {n: i + 1}), x: 30 + (i % 3) * 240, y: 60 + Math.floor(i / 3) * 190, w: 210, h: 160, fill: '#fafaf6', stroke: '#555555', sw: 2, dash: 'dash', fs: 16}));
            const years = ['1836', '1846', '1856', '1866', '1876'];
            add({type: 'table', cells: [[i18n('Maison'), ...years], ...[1, 2, 3, 4, 5, 6].map(n => [i18n('Maison {n}', {n}), '', '', '', '', ''])], header: true, hcol: true, x: 800, y: 0, w: 640, h: 280, fs: 13});
            add({type: 'note', hyp: 'todo', text: i18n('Les cases vides : qui habitait là ?'), x: 800, y: 310, w: 300, h: 110, fill: '#ffe8a3', fs: 16});
            return {items: out, bg: 'paper'};
        },
    };

    /* ═════════ 13 ⚙️ les modèles : fournis + les miens, gardés dans la généalogie ═════════ */
    let H0 = null; // ce que heritage-boards.js donne (TEMPLATES, api, go, uid, clone, personData, myTemplates, NOTE_COLORS)
    const TPL_KEY_OLD = 'genealogie-board-templates';
    async function loadTemplates({migrate = true} = {}) {
        let r = {templates: [], legacy: []}; try { r = await api('bpb_templates'); } catch (_) { /* pas encore de table */ }
        // « mes modèles » de l'ancien réglage : repris dans la généalogie une fois (le réglage reste tel quel : rien n'est perdu)
        if (migrate && !kiosk()) {
            const old = H0?.myTemplates?.() || [], known = new Set(r.legacy || []), todo = old.filter(t => !known.has(String(t.id).replace(/[^a-z0-9_-]/gi, '').slice(0, 40)));
            if (todo.length) { try { await post('bpb_tpl_migrate', {list: todo}); r = await api('bpb_templates'); } catch (_) { /* on réessaiera */ } }
        }
        return r.templates || [];
    }
    /** les modèles fournis (13) avec ce qu'on en a fait, puis les miens */
    function allTemplates(rows) {
        const over = new Map(rows.filter(r => r.kind === 'builtin').map(r => [r.tkey, r]));
        const old = (H0?.TEMPLATES || []).map(([key, icon, label, hint]) => ({key, icon, label, hint, ask: '', old: true}));
        const builtin = [...old, ...NEWT].map(t => { const o = over.get(t.key) || {}; return {tkey: t.key, kind: 'builtin', icon: o.icon || t.icon, name: o.name || i18n(t.label), hint: o.hint || i18n(t.hint), ask: t.ask, base: t.key, data: o.data || null, hidden: !!o.hidden, modified: !!o.data, def: t}; });
        const mine = rows.filter(r => r.kind === 'mine').map(r => ({...r, modified: false}));
        return {builtin, mine};
    }
    /** le contenu d'un modèle : ses éléments (nouveaux numéros) ; les fiches demandées posées à la place des cases « à choisir » */
    async function buildData(t, persons) {
        const H = H0;
        if (!t.data) {
            const key = t.base || t.tkey;
            if (GEN[key]) return GEN[key](persons, H);
            const tpl = H.TEMPLATES.find(x => x[0] === key) || H.TEMPLATES[0];
            return {items: tpl[4]().map((it, i) => ({id: it.id || H.uid(), z: i, w: 120, h: 80, x: 0, y: 0, ...it})), bg: tpl[5] || 'dots'};
        }
        const map = new Map(t.data.items.map(i => [i.id, H.uid()])), grp = new Map();
        let its = t.data.items.map(i => ({...clone(i), id: map.get(i.id), ...(i.from ? {from: map.get(i.from) || ''} : {}), ...(i.to ? {to: map.get(i.to) || ''} : {}), ...(i.group ? {group: grp.get(i.group) || (grp.set(i.group, H.uid()), grp.get(i.group))} : {})}));
        const left = persons.slice();
        its = its.map(i => { if (i.ph === 'person' && left.length) { const p = left.shift(); const {ph: _p, text: _t, fill: _f, fs: _s, ...rest} = i; return {...rest, type: 'person', person_id: p.id}; } return i; });
        if (left.length) { const minX = Math.min(0, ...its.map(i => i.x || 0)), minY = Math.min(0, ...its.map(i => i.y || 0)); left.forEach((p, k) => its.push({id: H.uid(), type: 'person', person_id: p.id, x: minX + k * 250, y: minY - 130, w: 230, h: 90, z: its.length})); }
        return {items: its, bg: t.data.bg || 'dots', bgColor: t.data.bgColor, bgPattern: t.data.bgPattern, ...(t.data.bgFond ? {bgFond: t.data.bgFond} : {})};
    }
    const PKF = o => window.LCNDA_PICKER?.pickerField ? window.LCNDA_PICKER.pickerField(o) : `<input name="${esc(o.name)}" type="number" min="1" aria-label="${esc(i18n('Personne'))}">`;
    async function newBoard(owner = {}, H) {
        H0 = H;
        const rows = await loadTemplates(), {builtin, mine} = allTemplates(rows), shown = builtin.filter(t => !t.hidden), byKey = new Map([...builtin, ...mine].map(t => [t.tkey, t]));
        const card = (t, i) => `<label class="h-bd-tpl"><input type="radio" name="tpl" value="${esc(t.tkey)}" ${i ? '' : 'checked'}><span class="h-bd-tplicon">${esc(t.icon || '⭐')}</span><strong data-i18n-off>${esc(t.name)}</strong><small data-i18n-off>${esc(t.hint || (t.data ? plural(t.data.items.length, 'élément') : ''))}</small>${t.kind === 'builtin' && !t.def?.old ? `<em class="bpb-new">${esc(i18n('nouveau'))}</em>` : ''}${t.modified ? `<em class="bpb-mod">${esc(i18n('modifié'))}</em>` : ''}</label>`;
        ext.openDialog({eyebrow: i18n('TABLEAUX'), title: i18n('Nouveau tableau'), submitLabel: i18n('Créer le tableau'), wide: true,
            body: `<div class="form-grid"><label class="span-2">${esc(i18n('Titre'))}<input name="title" placeholder="${esc(i18n('Qui est le père de Marie ?'))}" required></label>${owner.owner_type ? `<label class="span-2">${esc(i18n('Partie'))} <small class="muted">${esc(i18n('(facultatif)'))}</small><input name="part" placeholder="${esc(i18n('Piste 1, les témoins…'))}"></label>` : ''}</div>
                <h4>${esc(i18n('Pour commencer'))}</h4><div class="h-bd-templates bpb-tpls">${shown.map(card).join('')}</div>
                ${mine.length ? `<h4>${esc(i18n('⭐ Mes modèles'))}</h4><div class="h-bd-templates bpb-tpls" data-bd-mytpl>${mine.map(t => card(t, 1)).join('')}</div>` : `<p class="muted"><small>${esc(i18n('Pour faire tes propres modèles : dans un tableau, ⤓ Exporter → ⭐ En faire un modèle.'))}</small></p>`}
                <div class="bpb-ask" data-bpb-ask hidden><h4>${esc(i18n('Pour ce modèle'))}</h4><div class="bpb-askrow"><div data-bpb-ask1><span class="pk-lab">${esc(i18n('La personne'))}</span>${PKF({name: 'bpb_p1', kind: 'person'})}</div><div data-bpb-ask2 hidden><span class="pk-lab">${esc(i18n('La deuxième personne'))}</span>${PKF({name: 'bpb_p2', kind: 'person'})}</div></div><p class="muted"><small>${esc(i18n('Facultatif : sans personne, des cases « à choisir » sont posées.'))}</small></p></div>
                <p class="bpb-mgrlink"><button type="button" class="link-button" data-bpb-mgr>⚙️ ${esc(i18n('Gérer les modèles…'))}</button></p>`,
            onOpen: d => {
                const sync = () => { const t = byKey.get(d.querySelector('[name=tpl]:checked')?.value); const ask = t?.ask || ''; d.querySelector('[data-bpb-ask]').hidden = !ask; d.querySelector('[data-bpb-ask2]').hidden = ask !== 'two'; };
                d.addEventListener('change', e => { if (e.target.name === 'tpl') sync(); }); sync();
                d.querySelector('[data-bpb-mgr]').addEventListener('click', () => { d.close(); manager(); });
            },
            onSubmit: async form => {
                const title = form.elements.title.value.trim() || i18n('Tableau sans titre'), t = byKey.get(form.elements.tpl.value);
                if (!t) { toast(i18n('Modèle introuvable.'), 'error'); return false; }
                const ids = t.ask ? [Number(form.elements.bpb_p1?.value) || 0, ...(t.ask === 'two' ? [Number(form.elements.bpb_p2?.value) || 0] : [])].filter(Boolean) : [];
                const persons = (await Promise.all(ids.map(id => H.personData(id, true).catch(() => null)))).filter(p => p && !p.missing);
                const data = (d0 => window.LCNDA_EXT?.boardFonds?.forNew?.(d0) || d0)(await buildData(t, persons)); // 🧩 ⭐ le fond choisi pour les nouveaux tableaux (heritage-boards-fonds.js)
                const r = await H.api('save_board', {}, {method: 'POST', body: {title, part: form.elements.part?.value?.trim() || '', owner_type: owner.owner_type || '', owner_id: owner.owner_id || 0, data}});
                H.go(Number(r.result?.id || r.id));
            }});
    }
    /** ⭐ « En faire un modèle » (heritage-boards.js) : dans la généalogie */
    async function saveTemplate(tpl) {
        try {
            const r = await post('bpb_tpl_save', {name: tpl.name, icon: tpl.icon, hint: tpl.hint, data: {items: tpl.items, bg: tpl.bg, bgColor: tpl.bgColor, bgPattern: tpl.bgPattern}});
            if (r.error) throw new Error(r.error);
            toast(i18n('Modèle « {name} » enregistré : il est dans « Nouveau tableau ».', {name: tpl.name}));
        } catch (e) { toast(e.message, 'error'); }
    }
    /** un modèle sans les fiches, photos et sons de ta base : des cases « à choisir » */
    function anonymize(data) {
        if (!data) return null;
        return {...data, items: (data.items || []).map(i => {
            const base = {id: i.id, x: i.x, y: i.y, w: i.w, h: i.h, z: i.z, ...(i.group ? {group: i.group} : {}), ...(i.layer ? {layer: i.layer} : {})};
            if (i.type === 'person') return {...base, type: 'note', ph: 'person', text: i18n('👤 à choisir'), fill: '#f1f1f1', fs: 16};
            if (['media', 'txcrop', 'compare', 'recueil', 'folder'].includes(i.type)) return {...base, type: 'note', ph: 'media', text: i18n('🖼 à choisir'), fill: '#f1f1f1', fs: 16};
            if (i.type === 'timeline') return {...base, type: 'note', text: i18n('🗓 La frise de la personne'), fill: '#eef4ff', fs: 16};
            const o = clone(i); delete o.cmt; delete o.person_id; delete o.media_id; delete o.media_id2; delete o.board_id; delete o.votes; if (o.kin) o.kin = {...o.kin, path: ''}; if (o.type === 'map') delete o.mapSrc;
            return o;
        })};
    }
    function download(name, obj) {
        const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(obj, null, 1)], {type: 'application/json'}));
        a.download = (A().safeExportFilename ? A().safeExportFilename(name, 'modele') : String(name).replace(/[\\/:*?"<>|]/g, '_')) + '.lcnda-modele-tableau.json';
        document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    }
    async function manager() {
        H0 = H0 || ext.boardTemplatesKit || null;
        if (!H0) { toast(i18n('Ouvre d’abord Enquêtes → Tableaux.'), 'error'); return; }
        let q = '';
        const ro = kiosk();
        const dlg = ext.openDialog({eyebrow: i18n('TABLEAUX'), title: i18n('⚙️ Les modèles de tableaux'), submitLabel: i18n('Fermer'), wide: true, onSubmit: () => true,
            body: `<div class="bpb-mgr"><div class="bpb-mgrbar"><input type="search" data-bpb-q placeholder="${esc(i18n('Chercher un modèle'))}" aria-label="${esc(i18n('Chercher un modèle'))}">${ro ? '' : `<button type="button" class="button small" data-bpb-create>＋ ${esc(i18n('Créer un modèle'))}</button><button type="button" class="button small secondary" data-bpb-import>⤒ ${esc(i18n('Importer'))}</button><input type="file" accept=".json,application/json" data-bpb-file hidden>`}</div><div data-bpb-mlist>${UI().spinner ? UI().spinner(i18n('Chargement…')) : '…'}</div></div>`});
        const list = dlg.querySelector('[data-bpb-mlist]');
        let all = {builtin: [], mine: []};
        const paint = async (reload = true) => {
            if (reload) all = allTemplates(await loadTemplates());
            const f = t => !q || `${t.name} ${t.hint}`.toLowerCase().includes(q);
            const btn = (k, t, icon, label, extra = '') => `<button type="button" class="h-bt" data-bpb-m="${k}" data-t="${esc(t.tkey)}" title="${esc(label)}" aria-label="${esc(label)}" ${extra}>${icon}</button>`;
            const row = t => `<div class="bpb-mrow${t.hidden ? ' is-hidden' : ''}"><span class="bpb-mico">${esc(t.icon || '⭐')}</span><span class="bpb-mname"><strong data-i18n-off>${esc(t.name)}</strong> ${t.kind === 'mine' ? `<em class="bpb-mine">${esc(i18n('à moi'))}</em>` : ''}${t.modified ? `<em class="bpb-mod">${esc(i18n('modifié'))}</em>` : ''}${t.hidden ? `<em class="bpb-hid">${esc(i18n('caché'))}</em>` : ''}<small class="muted" data-i18n-off>${esc(t.hint || '')}</small></span>
                <span class="bpb-macts">${ro ? '' : t.hidden ? btn('show', t, '👁', i18n('Montrer')) : `${btn('edit', t, '✎', i18n('Modifier'))}${t.modified ? btn('reset', t, '↺', i18n('Remettre comme à l’origine')) : ''}${btn('dup', t, '⧉', i18n('Dupliquer'))}${t.kind === 'builtin' ? btn('hide', t, '🙈', i18n('Cacher')) : btn('del', t, '🗑', i18n('Supprimer'))}${btn('export', t, '⤓', i18n('Exporter'))}`}</span></div>`;
            list.innerHTML = `${[...all.builtin, ...all.mine].filter(f).map(row).join('') || `${window.LCNDA_APP.empty(i18n('Aucun modèle trouvé.'))}`}`;
        };
        await paint();
        dlg.querySelector('[data-bpb-q]').addEventListener('input', e => { q = e.target.value.trim().toLowerCase(); paint(false); });
        dlg.querySelector('[data-bpb-create]')?.addEventListener('click', () => createDialog(all, paint));
        const file = dlg.querySelector('[data-bpb-file]');
        dlg.querySelector('[data-bpb-import]')?.addEventListener('click', () => file.click());
        file?.addEventListener('change', async () => {
            const f0 = file.files?.[0]; file.value = ''; if (!f0) return;
            try {
                const d = await f0.text().then(JSON.parse).catch(() => null);
                if (d?.format !== 'lcnda-modele-tableau' || (!d.data && !d.base)) throw new Error(i18n('Ce fichier n’est pas un modèle de tableau.'));
                const r = await post('bpb_tpl_save', {name: String(d.name || i18n('Modèle importé')).slice(0, 60), icon: d.icon || '⭐', hint: d.hint || '', ask: d.ask || '', base: d.data ? '' : d.base, data: d.data || null});
                if (r.error) throw new Error(r.error);
                toast(i18n('Modèle « {name} » importé.', {name: r.template?.name || ''})); paint();
            } catch (e) { toast(e.message, 'error'); }
        });
        list.addEventListener('click', async e => {
            const b0 = e.target.closest('[data-bpb-m]'); if (!b0) return;
            const t = [...all.builtin, ...all.mine].find(x => x.tkey === b0.dataset.t); if (!t) return;
            const k = b0.dataset.bpbM; if (b0._busy) return; b0._busy = true; // double clic : une seule copie
            try {
                if (k === 'hide' || k === 'show') { await post('bpb_tpl_save', {tkey: t.tkey, hidden: k === 'hide'}); if (k === 'hide') A().undoToast?.(i18n('🙈 « {name} » caché.', {name: t.name}), {undo: async () => { await post('bpb_tpl_save', {tkey: t.tkey, hidden: false}); if (dlg.open) paint(); }}); return paint(); }
                if (k === 'reset') { const before = t.data; await post('bpb_tpl_save', {tkey: t.tkey, data: null}); A().undoToast?.(i18n('↺ « {name} » remis comme à l’origine.', {name: t.name}), {undo: async () => { await post('bpb_tpl_save', {tkey: t.tkey, data: before}); if (dlg.open) paint(); }}); return paint(); }
                if (k === 'dup') { const r = await post('bpb_tpl_save', {name: i18n('{name} (copie)', {name: t.name}).slice(0, 60), icon: t.icon, hint: t.hint, ask: t.ask, base: t.data ? '' : (t.base || t.tkey), data: t.data || null}); if (r.error) throw new Error(r.error); toast(i18n('Modèle dupliqué.')); return await paint(); }
                if (k === 'del') { const body = {id: t.id, name: t.name, icon: t.icon, hint: t.hint, ask: t.ask}; await post('bpb_tpl_save', {...body, deleted: 1}); A().undoToast?.(i18n('🗑 « {name} » supprimé.', {name: t.name}), {undo: async () => { await post('bpb_tpl_save', {...body, deleted: 0}); if (dlg.open) paint(); }}); return paint(); }
                if (k === 'export') return download(t.name, {format: 'lcnda-modele-tableau', version: 1, name: t.name, icon: t.icon, hint: t.hint, ask: t.ask || '', base: t.data ? '' : (t.base || t.tkey), data: anonymize(t.data)});
                if (k === 'edit') { dlg.close(); return editTemplate(t); }
            } catch (err) { toast(err.message, 'error'); } finally { b0._busy = false; }
        });
    }
    function createDialog(all, after) {
        const c = cur(), pool = [...all.builtin, ...all.mine];
        ext.openDialog({eyebrow: i18n('MODÈLE'), title: i18n('＋ Créer un modèle de tableau'), submitLabel: i18n('Créer et ouvrir'),
            body: `<div class="form-grid"><fieldset class="span-2"><legend>${esc(i18n('Partir de'))}</legend><label class="checkbox-line"><input type="radio" name="from" value="blank" checked> ⬜ ${esc(i18n('vierge'))}</label><label class="checkbox-line"><input type="radio" name="from" value="tpl"> ${esc(i18n('un modèle'))}</label>${c ? `<label class="checkbox-line"><input type="radio" name="from" value="board"> ${esc(i18n('ce tableau'))}</label>` : ''}</fieldset>
                <label class="span-2">${esc(i18n('Modèle'))}<select name="src">${pool.map(t => `<option value="${esc(t.tkey)}">${esc(t.icon)} ${esc(t.name)}</option>`).join('')}</select></label>
                <label class="span-2">${esc(i18n('Nom'))}<input name="name" maxlength="60" required></label><label>${esc(i18n('Icône'))}<input name="icon" value="⭐" maxlength="4"></label><label>${esc(i18n('Petite phrase'))}<input name="hint" maxlength="120"></label>
                <fieldset class="span-2"><legend>${esc(i18n('Demander au départ'))}</legend>${[['', 'rien'], ['person', 'une personne'], ['two', 'deux personnes']].map(([v, l], i) => `<label class="checkbox-line"><input type="radio" name="ask" value="${v}" ${i ? '' : 'checked'}> ${esc(i18n(l))}</label>`).join('')}</fieldset>
                <p class="muted span-2"><small>${esc(i18n('Le tableau s’ouvre en mode « modèle » : on pose, puis 💾 Enregistrer le modèle.'))}</small></p></div>`,
            onSubmit: async form => {
                const from = form.elements.from.value; let data = {items: [], bg: 'dots'};
                if (from === 'tpl') { const t = pool.find(x => x.tkey === form.elements.src.value); if (t) data = await buildData(t, []); }
                if (from === 'board' && c) data = {items: clone(c.v4a.items).map(i => { delete i.cmt; return i; }), bg: c.plusB.board.data?.bg || 'dots'};
                const r = await post('bpb_tpl_save', {name: form.elements.name.value.trim(), icon: form.elements.icon.value.trim() || '⭐', hint: form.elements.hint.value.trim(), ask: form.elements.ask.value, data});
                if (r.error) throw new Error(r.error);
                await editTemplate({...r.template, data: r.template.data});
                return true;
            }});
    }
    /** ✎ : le modèle s'ouvre comme un tableau (« mode modèle ») ; 💾 l'enregistre et referme */
    async function editTemplate(t) {
        try {
            const data = t.data ? clone(t.data) : await buildData({...t, data: null}, []);
            const r = await A().api('save_board', {}, {method: 'POST', body: {title: i18n('⭐ Modèle : {name}', {name: t.name}), data}});
            const id = Number(r.result?.id || r.id);
            await post('bpb_tpl_edit', {op: 'start', tkey: t.tkey, board_id: id});
            ext.openBoardById?.(id);
        } catch (e) { toast(e.message, 'error'); }
    }
    async function templateBanner(c) {
        let r = null; try { r = (await api('bpb_tpl_editing', {board_id: c.id})).template; } catch (_) { return; }
        if (!r || cur() !== c) return;
        const root = c.v4a.root, ban = document.createElement('div'); ban.className = 'bpb-tplbar';
        ban.innerHTML = `<span>⭐ ${esc(i18n('Mode modèle : « {name} » — ce que tu poses ici devient le modèle.', {name: r.name || i18n(NEWT.find(x => x.key === r.tkey)?.label || (H0?.TEMPLATES || []).find(x => x[0] === r.tkey)?.[2] || r.tkey)}))}</span><button type="button" class="button small" data-bpb-tsave>💾 ${esc(i18n('Enregistrer le modèle'))}</button><button type="button" class="button small secondary" data-bpb-tcancel>${esc(i18n('Annuler'))}</button>`;
        root.querySelector('.h-board-head')?.after(ban);
        ban.addEventListener('click', async e => {
            const save = e.target.closest('[data-bpb-tsave]'), cancel = e.target.closest('[data-bpb-tcancel]'); if (!save && !cancel) return;
            try {
                await c.plusB.saveNow();
                const b = c.plusB.board, x = await post('bpb_tpl_edit', {op: save ? 'save' : 'cancel', board_id: c.id, data: {items: c.v4a.items, bg: b.data?.bg || 'dots', bgColor: b.data?.bgColor || '', bgPattern: b.data?.bgPattern || ''}});
                if (x.error) throw new Error(x.error);
                toast(save ? i18n('Modèle enregistré : il est dans « Nouveau tableau ».') : i18n('Modèle laissé comme avant.'));
                ext.openBoardById?.(0);
            } catch (err) { toast(err.message, 'error'); }
        });
    }

    /* ═════════ le tableau ouvert : boutons du haut, écoutes ═════════ */
    function opened(c) {
        ensureCss(); hookLeadLinks(); closeCommon();
        const V = c.v4a, root = V.root, tools = root.querySelector('.h-board-headtools'), b = c.plusB.board, ro = kiosk();
        chg.board = 0; chg.changed = []; chg.snaps = {};
        // à droite, sur la ligne d'« Enregistrer » (il y a la place ; la ligne des outils, elle, est pleine et passerait à la ligne)
        const head2 = root.querySelector('.h-board-headend') || tools;
        if (head2 && !root.querySelector('[data-bpb-common]')) {
            head2.insertAdjacentHTML('afterbegin', `${ro ? '' : `<button type="button" class="button small secondary" data-bpb-common title="${esc(i18n('Ce que les fiches posées ont en commun dans ta généalogie : même témoin, parrain, maison, lieu, date, métier'))}">${esc(i18n('🔍 Points communs'))}</button>`}
                <button type="button" class="button small secondary bpb-chghead" data-bpb-chgall hidden></button>
                ${!ro && b.owner_type === 'investigation' && Number(b.owner_id) ? `<button type="button" class="button small secondary" data-bpb-verser title="${esc(i18n('Les notes ❓ deviennent des pistes, les lignes ☐ des « à faire »'))}">${esc(i18n('↗ Verser dans l’enquête'))}</button>` : ''}`);
            head2.querySelector('[data-bpb-common]')?.addEventListener('click', () => { const c2 = cur(); if (!c2) return; if (cpState) closeCommon(); else commonPanel(c2); });
            head2.querySelector('[data-bpb-chgall]').addEventListener('click', () => { const c2 = cur(); if (c2) allChanges(c2); });
            head2.querySelector('[data-bpb-verser]')?.addEventListener('click', () => { const c2 = cur(); if (c2) verserDialog(c2); });
        }
        // 📱 barre compacte (téléphone, heritage-boards-plus-a.js) : les boutons du haut sont rangés ; les nôtres passent par un 🧩 à côté du ⋯
        const end = root.querySelector('.h-board-headend');
        if (end && !end.querySelector('[data-bpb-cmore]')) {
            end.insertAdjacentHTML('afterbegin', `<button type="button" class="button small secondary bpb-cmore" data-bpb-cmore aria-haspopup="menu" title="${esc(i18n('Points communs, fiches qui ont changé, verser dans l’enquête'))}" aria-label="${esc(i18n('Points communs, fiches qui ont changé, verser dans l’enquête'))}">🧩</button>`);
            end.querySelector('[data-bpb-cmore]').addEventListener('click', e => {
                const c2 = cur(); if (!c2) return; const b2 = c2.plusB.board, ro2 = kiosk();
                UI().menuAt?.(e.currentTarget, [...(ro2 ? [] : [{icon: '🔍', label: i18n('Points communs'), run: () => commonPanel(c2)}]),
                    ...(chg.changed.length && !ro2 ? [{icon: '🔔', label: i18n('🔔 Les fiches qui ont changé').replace(/^🔔\s*/, ''), run: () => allChanges(c2)}] : []),
                    ...(!ro2 && b2.owner_type === 'investigation' && Number(b2.owner_id) ? [{icon: '↗', label: i18n('↗ Verser dans l’enquête').replace(/^↗\s*/, ''), run: () => verserDialog(c2)}] : []),
                    {icon: '🎤', label: i18n('🎤 Notes et vue présentateur…').replace(/^🎤\s*/, ''), run: () => notesDialog(c2)}], {title: i18n('Tableau', {ctx: 'enquete'})});
            });
        }
        if (!root.dataset.bpbOn) {
            root.dataset.bpbOn = '1';
            root.addEventListener('pointerdown', e => { if (e.target.closest('.bpb-w, .bpb-chgbadge')) e.stopPropagation(); }, true);
            root.addEventListener('click', onRootClick, true);
        }
        loadPresent(c); templateBanner(c); hypoAlsoBar(c);
        if (!ro) loadChanges(c);
    }
    /** 🤔 « Voir aussi » sous le haut d'un tableau « Hypothèses pour / contre » (colonnes 👍 / 👎) d'une personne ou d'une enquête :
     *  les autres endroits qui pèsent des hypothèses pour la même personne (app-liens-outils.js) ; rien quand il n'y a rien */
    function hypoAlsoBar(c) {
        const root = c.v4a.root, b = c.plusB.board; root.querySelector(':scope .bpb-hypalso')?.remove();
        if (!['person', 'investigation'].includes(b.owner_type) || !c.v4a.items.some(i => i.type === 'frame' && i.side)) return;
        const html = ext.liensOutils?.hypoAlso?.({board_id: c.id}); if (!html) return;
        const bar = document.createElement('div'); bar.className = 'bpb-hypalso'; bar.style.padding = '0 12px'; bar.innerHTML = html;
        root.querySelector('.h-board-head')?.after(bar);
    }
    function ensureCss() {
        if (document.querySelector('link[href*="boards-plus-b.css"]')) return;
        const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'assets/css/boards-plus-b.css?v=3'; document.head.appendChild(l);
    }
    /** Réglages → Tableaux : « ⚙️ Gérer les modèles… » en haut */
    function hookSettings() {
        const M = ext.maintenance; if (!M?.board_prefs || M.board_prefs._bpb) return !!M?.board_prefs?._bpb;
        const orig = M.board_prefs;
        const wrapped = Object.assign(async token => {
            const r = await orig(token);
            const ws = document.querySelector('#workspace'), add = () => { if (!ws || !ws.firstElementChild || ws.querySelector('[data-bpb-setmgr]')) return; const p = document.createElement('p'); p.className = 'bpb-setmgr'; p.innerHTML = `<button type="button" class="button small secondary" data-bpb-setmgr>⚙️ ${esc(i18n('Gérer les modèles de tableaux…'))}</button>`; ws.prepend(p); p.querySelector('button').addEventListener('click', () => managerOpen()); };
            add(); if (ws && !ws._bpbObs) { ws._bpbObs = new MutationObserver(() => { if (A().state?.maintenanceTab === 'board_prefs') add(); }); ws._bpbObs.observe(ws, {childList: true}); }
            return r;
        }, {_bpb: true});
        Object.defineProperty(wrapped, 'ac', {get: () => orig.ac, set: v => { orig.ac = v; }});
        M.board_prefs = wrapped; return true;
    }
    const ready = () => { hookLeadLinks(); if (!hookSettings()) { let n = 0; const iv = setInterval(() => { if (hookSettings() || ++n > 60) clearInterval(iv); }, 500); } };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready, {once: true}); else ready();
    // le gestionnaire s'ouvre aussi sans passer par « Nouveau tableau » : ce que heritage-boards.js donne est repris à son premier appel
    function managerOpen() { H0 = H0 || ext.boardTemplatesKit || null; if (H0) return manager(); toast(i18n('Ouvre d’abord Enquêtes → Tableaux.'), 'error'); }

    ext.boardsPlusB = {opened, afterRender, filMenu, newBoard, saveTemplate, exportMenuRows, exportMenuPick, presentMenuRows, presentMenuPick, presentStart, presentShow, presentEnd,
        manager: managerOpen, commonPanel, closeCommon, verserDialog, allChanges, applyChange, loadChanges, recalcKin, sendSlides, buildData, anonymize, GEN, NEWT, leadLink, pref, _state: {chg, pres}};
})();
