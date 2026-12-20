/* LCNDA — 💡 36 idées, lot « b » (3/3) : ⚙️ Réglages (maquette docs/design/idees-par-onglet.html, choix conseillés du « À décider »).
 *  34 🗂 Des groupes d'étiquettes (Réglages → Étiquettes) : ranger les étiquettes en familles (📍 Lieux, 🔎 État de la recherche, 📁 Projets…),
 *     « Ranger dans… » par le menu commun, ne montrer qu'un groupe ; rien ne change sur les étiquettes elles-mêmes ; ↶ partout ;
 *  35 👵 Des profils à basculer (Réglages → Accessibilité, et le carré 👵 de la barre du haut) : « Moi » et « Invité » (grand texte,
 *     grandes cibles), jusqu'à 5 ; un clic et tous les réglages d'accessibilité changent ; sur cet ordinateur seulement ;
 *  36 📝 Un mot pour l'autre ordinateur (Réglages → Travail à deux → 🔄 Deux ordinateurs) : un petit mot déposé dans le dossier partagé,
 *     montré à l'ouverture de l'app sur l'autre ordinateur, effacé quand il clique « ✓ Lu » (↶). Rien d'autre ne passe : aucun réseau en plus.
 * Serveur : lib/idees36_b.php (i36b_tag_*, i36b_word*). Réglage « genealogie-accessibilite-profils-ici » (sur cet ordinateur, pas un défaut du site).
 * En consultation (kiosque, invités du réseau) : ni groupes modifiables ni mots ; les profils d'affichage restent permis (rien n'est écrit dans la base).
 */
(function () {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const UI = () => window.LCNDA_UI || {};
    const S = () => A().state || {};
    const i18n = (s, v) => { const w = v && Object.fromEntries(Object.entries(v).map(([k, x]) => [k, typeof x === 'number' ? String(x) : x])); return window.LCNDA_I18N ? window.LCNDA_I18N.t(s, w) : String(s).replace(/\{(\w+)\}/g, (m, k) => (w && w[k] != null ? w[k] : m)); };
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (m, k) => A().toast?.(m, k);
    const undoToast = (m, o) => (A().undoToast ? A().undoToast(m, o) : toast(m));
    const plural = (n, w) => (A().plural ? A().plural(n, w) : `${n} ${w}`);
    const api = (a, q = {}) => A().api(a, q);
    const post = (a, body) => A().api(a, {}, {method: 'POST', body}).then(r => r?.result ?? r);
    const kiosk = () => document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly');
    const ws = () => document.getElementById('workspace');
    const dlg = o => ext.idees36bDlg(o);
    const textColor = hex => { const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '')); if (!m) return '#fff'; const n = parseInt(m[1], 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 140 ? '#111' : '#fff'; };
    const chip = l => `<span class="label-chip" style="--label-bg:${esc(/^#[0-9a-f]{6}$/i.test(String(l.color || '')) ? l.color : '#0066cc')};--label-fg:${textColor(l.color)}">${esc(l.name)}</span>`;

    /* ═════════ 34 🗂 Des groupes d'étiquettes ═════════ */
    let tg = null, tgShow = 0;
    const SUGGEST = [['📍', 'Lieux'], ['🔎', 'État de la recherche'], ['📁', 'Projets']];
    async function loadGroups() { tg = await api('i36b_tag_groups'); tg.links = tg.links || {}; return tg; }
    function groupOf(lid) { return Number(tg?.links?.[String(lid)] || 0); }
    async function paintGroups(box) {
        try { await loadGroups(); } catch (e) { box.innerHTML = `<p class="muted">${esc(e.message)}</p>`; return; }
        if (!box.isConnected) return;
        const ro = kiosk(), groups = tg.groups || [], labels = tg.labels || [];
        const col = (g, list) => `<div class="i36b-tg" data-i36b-tg="${g ? g.id : 0}"><div class="i36b-tg-head"><b>${g ? `${esc(g.icon || '🗂')} ${esc(g.name)}` : `📂 ${esc(i18n('Sans groupe'))}`}</b><small>${esc(plural(list.length, 'étiquette'))}</small>${g && !ro ? `<button type="button" class="icon-button" data-i36b-tg-menu="${g.id}" aria-label="${esc(i18n('Actions du groupe'))}" title="${esc(i18n('Actions du groupe'))}">⋯</button>` : ''}</div>
            <div class="i36b-tg-chips">${list.map(l => ro ? chip(l) : `<button type="button" class="i36b-tg-chip" data-i36b-tg-label="${l.id}" title="${esc(i18n('Ranger dans…'))}">${chip(l)}</button>`).join('') || `<small class="muted">${esc(i18n('Aucune étiquette'))}</small>`}</div></div>`;
        box.innerHTML = `<h3>🗂 ${esc(i18n('Des groupes d’étiquettes'))}</h3>
            <p class="muted">${esc(i18n('Range tes étiquettes en familles. Clique une étiquette pour la mettre dans un groupe ; les étiquettes elles-mêmes ne changent pas.'))}</p>
            ${groups.length ? `<label class="i36b-tg-show">${esc(i18n('Montrer'))} <select data-i36b-tg-show><option value="0">${esc(i18n('Toutes les étiquettes'))}</option>${groups.map(g => `<option value="${g.id}"${tgShow === Number(g.id) ? ' selected' : ''}>${esc(g.icon || '🗂')} ${esc(g.name)}</option>`).join('')}<option value="-1"${tgShow === -1 ? ' selected' : ''}>📂 ${esc(i18n('Sans groupe'))}</option></select></label>` : ''}
            <div class="i36b-tg-grid">${groups.map(g => col(g, labels.filter(l => groupOf(l.id) === Number(g.id)))).join('')}${col(null, labels.filter(l => !groups.some(g => Number(g.id) === groupOf(l.id))))}</div>
            ${ro ? '' : `<div class="page-actions"><button type="button" class="button small secondary" data-i36b-tg-new>＋ ${esc(i18n('Un groupe'))}</button>${SUGGEST.filter(([, n]) => !groups.some(g => g.name === i18n(n))).map(([ic, n]) => `<button type="button" class="button small secondary" data-i36b-tg-quick="${esc(ic)}|${esc(i18n(n))}">${esc(ic)} ${esc(i18n(n))}</button>`).join('')}</div>`}`;
        filterCards();
    }
    function filterCards() {
        const grid = ws()?.querySelector('.label-admin-grid'); if (!grid || !tg) return;
        grid.querySelectorAll('.label-admin-card').forEach(card => {
            const lid = Number(card.querySelector('[data-edit-label]')?.dataset.editLabel || 0), g = groupOf(lid);
            const known = (tg.groups || []).some(x => Number(x.id) === g);
            card.hidden = tgShow > 0 ? g !== tgShow : tgShow === -1 ? known : false;
        });
    }
    function groupDialog(g = null) {
        dlg({eyebrow: i18n('Étiquettes'), title: g ? i18n('Renommer le groupe') : i18n('Un groupe d’étiquettes'),
            body: `<div class="i36b-form"><label>${esc(i18n('Nom'))}<input name="i36b-tg-name" maxlength="60" value="${esc(g?.name || '')}" placeholder="${esc(i18n('Lieux, État de la recherche, Projets…'))}"></label>
                <label>${esc(i18n('Icône'))}<input name="i36b-tg-icon" maxlength="4" value="${esc(g?.icon || '🗂')}"></label>
                <div class="i36b-acts">${['🗂', '📍', '🔎', '📁', '⭐', '🏷', '🧬', '⚠️'].map(ic => `<button type="button" class="button small secondary" data-i36b-ic="${ic}">${ic}</button>`).join('')}</div></div>`,
            buttons: [['', i18n('Annuler'), 'secondary'], ['ok', i18n('Enregistrer'), '']],
            onOpen: d => { d.querySelector('.i36b-acts').addEventListener('click', e => { const b = e.target.closest('[data-i36b-ic]'); if (b) d.querySelector('[name=i36b-tg-icon]').value = b.dataset.i36bIc; }); setTimeout(() => d.querySelector('[name=i36b-tg-name]').focus(), 30); },
            onClick: async (k, d) => {
                const name = d.querySelector('[name=i36b-tg-name]').value.trim(), icon = d.querySelector('[name=i36b-tg-icon]').value.trim();
                if (!name) { toast(i18n('Le nom du groupe est obligatoire.'), 'error'); return false; }
                const r = await post('i36b_tag_group_save', {id: g?.id || 0, name, icon});
                if (g) undoToast(i18n('Groupe renommé'), {undo: async () => { await post('i36b_tag_group_save', {id: g.id, name: r.before.name, icon: r.before.icon}); repaint(); }});
                else undoToast(i18n('Groupe « {name} » créé', {name}), {undo: async () => { await post('i36b_tag_group_del', {id: r.id}); repaint(); }});
                repaint();
            }});
    }
    async function quickGroup(icon, name) {
        const r = await post('i36b_tag_group_save', {name, icon});
        undoToast(i18n('Groupe « {name} » créé', {name}), {undo: async () => { await post('i36b_tag_group_del', {id: r.id}); repaint(); }});
        repaint();
    }
    async function setGroup(lid, gid) {
        const r = await post('i36b_tag_set', {label_id: lid, group_id: gid});
        const g = (tg.groups || []).find(x => Number(x.id) === gid);
        undoToast(g ? i18n('Rangée dans « {name} »', {name: g.name}) : i18n('Sortie de son groupe'), {undo: async () => { await post('i36b_tag_set', {label_id: lid, group_id: r.before}); repaint(); }});
        repaint();
    }
    async function delGroup(g) {
        const r = await post('i36b_tag_group_del', {id: g.id});
        undoToast(i18n('Groupe « {name} » supprimé (ses étiquettes restent)', {name: g.name}), {undo: async () => { await post('i36b_tag_group_restore', r); repaint(); }});
        repaint();
    }
    async function moveGroup(g, dir) {
        const list = [...(tg.groups || [])], i = list.findIndex(x => Number(x.id) === Number(g.id)), j = i + dir;
        if (i < 0 || j < 0 || j >= list.length) return;
        const o = list[j];
        await post('i36b_tag_group_restore', {group: {...g, position: o.position}, labels: []});
        await post('i36b_tag_group_restore', {group: {...o, position: g.position === o.position ? g.position + dir : g.position}, labels: []});
        repaint();
    }
    function repaint() { const b = ws()?.querySelector('[data-i36b-tags]'); if (b) paintGroups(b); }
    function bindGroups(box) {
        box.addEventListener('change', e => { if (e.target.matches('[data-i36b-tg-show]')) { tgShow = Number(e.target.value) || 0; filterCards(); } });
        box.addEventListener('click', async e => {
            try {
                if (e.target.closest('[data-i36b-tg-new]')) return groupDialog();
                const q = e.target.closest('[data-i36b-tg-quick]'); if (q) { const [ic, n] = q.dataset.i36bTgQuick.split('|'); return await quickGroup(ic, n); }
                const lb = e.target.closest('[data-i36b-tg-label]');
                if (lb) {
                    const lid = Number(lb.dataset.i36bTgLabel), cur = groupOf(lid);
                    const items = (tg.groups || []).map(g => ({icon: g.icon || '🗂', label: g.name + (Number(g.id) === cur ? ' ✓' : ''), disabled: Number(g.id) === cur, run: () => setGroup(lid, Number(g.id))}));
                    if (cur) items.push('-', {icon: '📂', label: i18n('Sans groupe'), run: () => setGroup(lid, 0)});
                    if (!items.length) { toast(i18n('Crée d’abord un groupe (＋ Un groupe).')); return; }
                    return UI().menuAt(lb, items, {title: i18n('Ranger dans…')});
                }
                const m = e.target.closest('[data-i36b-tg-menu]');
                if (m) {
                    const g = (tg.groups || []).find(x => Number(x.id) === Number(m.dataset.i36bTgMenu)); if (!g) return;
                    UI().menuAt(m, [{icon: '✏️', label: i18n('Renommer…'), run: () => groupDialog(g)}, {icon: '⬅', label: i18n('Avancer'), run: () => moveGroup(g, -1)}, {icon: '➡', label: i18n('Reculer'), run: () => moveGroup(g, 1)},
                        {icon: '🗑', label: i18n('Supprimer le groupe'), danger: true, run: () => delGroup(g)}], {title: `${g.icon || '🗂'} ${g.name}`});
                }
            } catch (err) { toast(err.message || String(err), 'error'); }
        });
    }

    /* ═════════ 35 👵 Des profils à basculer ═════════ */
    const PKEY = 'genealogie-accessibilite-profils-ici';
    const MAXP = 5;
    function profiles() {
        let o = null; try { o = JSON.parse(localStorage.getItem(PKEY) || 'null'); } catch (_) { o = null; }
        if (!o || !Array.isArray(o.list) || !o.list.length) {
            o = {active: 'moi', list: [{id: 'moi', name: i18n('Moi'), icon: '🙂', prefs: snapshot()}, {id: 'invite', name: i18n('Invité'), icon: '👵', prefs: {...(ext.access?.clean ? ext.access.clean({big: true, focus: true}) : {big: true, focus: true}), _scale: '1.25'}}]};
        }
        o.list = o.list.slice(0, MAXP).filter(p => p && p.id); if (!o.list.some(p => p.id === o.active)) o.active = o.list[0]?.id || 'moi';
        return o;
    }
    const saveProfiles = o => { try { localStorage.setItem(PKEY, JSON.stringify(o)); } catch (_) { /* navigation privée */ } };
    /* la taille du texte vit dans le thème (« genealogie-design » → fontScale, Réglages → Thème et couleurs) : le profil la garde avec le reste */
    const readScale = () => { try { return String((JSON.parse(localStorage.getItem('genealogie-design') || '{}') || {}).fontScale || '1'); } catch (_) { return '1'; } };
    function writeScale(v) {
        if (!v || v === readScale()) return;
        try { const d = JSON.parse(localStorage.getItem('genealogie-design') || '{}') || {}; d.fontScale = String(v); localStorage.setItem('genealogie-design', JSON.stringify(d)); } catch (_) { return; }
        A().applyDesign?.();
    }
    const snapshot = () => ({...(ext.access?.get?.() || {}), _scale: readScale()});
    function writePrefs(p) {
        writeScale(p?._scale);
        const clean = ext.access?.clean ? ext.access.clean(p || {}) : (p || {});
        try { localStorage.setItem(ext.access?.KEY || 'genealogie-accessibilite', JSON.stringify(clean)); } catch (_) { /* navigation privée */ }
        ext.access?.reload?.();
        if (document.querySelector('.a11y-page') && ext.maintenance?.accessibilite) ext.maintenance.accessibilite(S().workspaceToken, true);
    }
    function switchTo(id, {silent = false} = {}) {
        const o = profiles(), target = o.list.find(p => p.id === id); if (!target || id === o.active) return;
        const prevId = o.active, cur = o.list.find(p => p.id === prevId);
        if (cur) cur.prefs = snapshot(); // les réglages du profil quitté sont gardés tels qu'ils sont
        o.active = id; saveProfiles(o); writePrefs(target.prefs);
        if (!silent) undoToast(i18n('Profil « {name} »', {name: target.name}), {undo: () => switchTo(prevId, {silent: true})});
        paintProfilesAll();
    }
    function profilesHtml(compact = false) {
        const o = profiles();
        return `<div class="i36b-prof${compact ? ' is-compact' : ''}" role="radiogroup" aria-label="${esc(i18n('Profils d’accessibilité'))}">${o.list.map(p => `<button type="button" class="i36b-prof-btn${p.id === o.active ? ' is-on' : ''}" role="radio" aria-checked="${p.id === o.active}" data-i36b-prof="${esc(p.id)}"><span aria-hidden="true">${esc(p.icon || '🙂')}</span> ${esc(p.name)}</button>`).join('')}</div>`;
    }
    function paintProfiles(box) {
        const o = profiles();
        box.innerHTML = `<h3>👵 ${esc(i18n('Des profils à basculer'))}</h3>
            <p class="muted">${esc(i18n('Un clic et tous les réglages de cette page changent : par exemple « Moi » et « Invité » pour qui lit mal de près. Sur cet ordinateur seulement.'))}</p>
            ${profilesHtml()}
            <div class="page-actions">${o.list.length < MAXP ? `<button type="button" class="button small secondary" data-i36b-prof-new>＋ ${esc(i18n('Un profil'))}</button>` : ''}
                <button type="button" class="button small secondary" data-i36b-prof-menu aria-label="${esc(i18n('Actions du profil'))}">⋯ ${esc(i18n('Ce profil'))}</button></div>`;
    }
    function paintProfilesAll() { document.querySelectorAll('[data-i36b-profiles]').forEach(paintProfiles); document.querySelectorAll('.lc-cr-pop [data-i36b-prof-pop]').forEach(b => { b.innerHTML = profilesHtml(true); }); }
    function newProfile() {
        dlg({eyebrow: i18n('Accessibilité'), title: i18n('Un profil'),
            body: `<div class="i36b-form"><label>${esc(i18n('Nom'))}<input name="i36b-prof-name" maxlength="30" placeholder="${esc(i18n('Grand-mère, Présentation…'))}"></label><label>${esc(i18n('Icône'))}<input name="i36b-prof-icon" maxlength="4" value="🧑"></label>
                <p class="muted"><small>${esc(i18n('Il part des réglages actuels ; règle ensuite la page comme tu veux, le profil s’en souvient.'))}</small></p></div>`,
            buttons: [['', i18n('Annuler'), 'secondary'], ['ok', i18n('Créer et basculer'), '']],
            onOpen: d => setTimeout(() => d.querySelector('[name=i36b-prof-name]').focus(), 30),
            onClick: (k, d) => {
                const name = d.querySelector('[name=i36b-prof-name]').value.trim().slice(0, 30); if (!name) { toast(i18n('Écris un nom.'), 'error'); return false; }
                const o = profiles(); if (o.list.length >= MAXP) return;
                const id = 'p' + Date.now().toString(36); o.list.push({id, name, icon: d.querySelector('[name=i36b-prof-icon]').value.trim() || '🧑', prefs: snapshot()});
                saveProfiles(o); switchTo(id);
            }});
    }
    function profileMenu(anchor) {
        const o = profiles(), p = o.list.find(x => x.id === o.active); if (!p) return;
        const items = [{icon: '✏️', label: i18n('Renommer…'), run: () => dlg({eyebrow: i18n('Accessibilité'), title: i18n('Renommer le profil'), body: `<div class="i36b-form"><label>${esc(i18n('Nom'))}<input name="i36b-prof-name" maxlength="30" value="${esc(p.name)}"></label></div>`,
            buttons: [['', i18n('Annuler'), 'secondary'], ['ok', i18n('Enregistrer'), '']],
            onClick: (k, d) => { const n = d.querySelector('[name=i36b-prof-name]').value.trim().slice(0, 30); if (!n) return false; const q = profiles(), x = q.list.find(y => y.id === p.id); if (x) { const before = x.name; x.name = n; saveProfiles(q); paintProfilesAll(); undoToast(i18n('Profil renommé'), {undo: () => { const r = profiles(), z = r.list.find(y => y.id === p.id); if (z) { z.name = before; saveProfiles(r); paintProfilesAll(); } }}); } }})}];
        if (o.list.length > 1) items.push({icon: '🗑', label: i18n('Supprimer ce profil'), danger: true, run: () => {
            const q = profiles(), gone = q.list.find(x => x.id === p.id); if (!gone) return;
            gone.prefs = snapshot(); // ses réglages du moment, pour ↶
            const snap = JSON.parse(JSON.stringify(q)), next = q.list.find(x => x.id !== p.id);
            q.list = q.list.filter(x => x.id !== p.id); q.active = next.id; saveProfiles(q); writePrefs(next.prefs); paintProfilesAll();
            undoToast(i18n('Profil « {name} » supprimé', {name: gone.name}), {undo: () => { saveProfiles(snap); writePrefs(gone.prefs); paintProfilesAll(); }});
        }});
        UI().menuAt(anchor, items, {title: `${p.icon || '🙂'} ${p.name}`});
    }
    document.addEventListener('click', e => {
        const b = e.target.closest?.('[data-i36b-prof]'); if (b) { switchTo(b.dataset.i36bProf); return; }
        if (e.target.closest?.('[data-i36b-prof-new]')) { newProfile(); return; }
        const m = e.target.closest?.('[data-i36b-prof-menu]'); if (m) profileMenu(m);
    });
    function regCarre() {
        if (!ext.carres?.reg) return false;
        ext.carres.reg({id: 'i36b_profils', icon: '👵', label: 'Profils d’accessibilité', tip: 'Profils d’accessibilité : basculer « Moi » / « Invité » d’un clic (caché au départ)', group: 'Affichage', pop: true,
            go: a => ext.carres.pop(a, {title: `👵 ${esc(i18n('Profils d’accessibilité'))}`, sub: esc(i18n('Sur cet ordinateur')), body: `<div data-i36b-prof-pop>${profilesHtml(true)}</div>`,
                foot: `<button type="button" class="button small secondary" data-i36b-prof-page>♿ ${esc(i18n('Réglages d’accessibilité'))}</button>`,
                onOpen: el => el.querySelector('[data-i36b-prof-page]')?.addEventListener('click', () => { ext.carres.closePop?.(true); const st = S(); st.maintenanceTab = 'accessibilite'; A().persistUiState?.(); A().setModule?.('maintenance'); })})});
        return true;
    }

    /* ═════════ 36 📝 Un mot pour l'autre ordinateur ═════════ */
    const when = at => { try { return new Date(at).toLocaleString(document.documentElement.lang || 'fr', {dateStyle: 'medium', timeStyle: 'short'}); } catch (_) { return at; } };
    async function paintWordBox(box) {
        let r; try { r = await api('i36b_word'); } catch (e) { box.innerHTML = ''; return; }
        if (!box.isConnected) return;
        if (!r.on) { box.hidden = true; return; }
        box.hidden = false;
        box.innerHTML = `<h3>📝 ${esc(i18n('Un mot pour l’autre ordinateur'))}</h3>
            <p class="muted">${esc(i18n('Il passe par le même dossier partagé que les changements, et s’affiche à l’ouverture de l’app sur l’autre ordinateur ; il s’efface quand l’autre clique « ✓ Lu ».'))}</p>
            <form data-i36b-word-form class="i36b-form"><label class="span-2">${esc(i18n('Ton mot'))}<textarea name="text" rows="2" maxlength="600" placeholder="${esc(i18n('J’ai fini la branche LACOMBE, à toi la suite…'))}"></textarea></label>
            <div class="page-actions"><button type="submit" class="button small">📝 ${esc(i18n('Déposer le mot'))}</button></div></form>
            ${r.out.length ? `<p><b>${esc(i18n('Pas encore lus là-bas'))}</b></p><ul class="i36b-words">${r.out.map(w => `<li><small>${esc(when(w.at))}</small> ${esc(w.text)} <button type="button" class="button small secondary" data-i36b-word-take="${esc(w.file)}">${esc(i18n('Reprendre'))}</button></li>`).join('')}</ul>` : ''}
            ${r.in.length ? `<p><b>${esc(i18n('Reçus'))}</b></p>${r.in.map(wordCard).join('')}` : ''}`;
    }
    const wordCard = w => `<div class="i36b-word" data-i36b-word="${esc(w.file)}"><p class="i36b-word-text">${esc(w.text)}</p><small>${esc(i18n('De {who}, {when}', {who: [w.author, w.from].filter(Boolean).join(' · ') || i18n('l’autre ordinateur'), when: when(w.at)}))}</small>
        <div class="i36b-acts"><button type="button" class="button small" data-i36b-word-read="${esc(w.file)}">✓ ${esc(i18n('Lu'))}</button></div></div>`;
    let words = {};
    async function readWord(file) {
        const r = await post('i36b_word_read', {file}); const w = r.word;
        document.querySelectorAll(`[data-i36b-word="${CSS.escape(file)}"]`).forEach(n => n.remove());
        if (!document.querySelector('.i36b-word-in [data-i36b-word]')) document.querySelector('.i36b-word-in')?.remove();
        if (w) undoToast(i18n('Mot lu et effacé'), {undo: async () => { await post('i36b_word_send', {file, text: w.text, from: w.from_label, author: w.author, at: w.at, from_key: w.from_key}); checkWords(); refreshWordBox(); }});
    }
    async function takeBack(file) {
        const r = await post('i36b_word_read', {file}); const w = r.word;
        if (w) undoToast(i18n('Mot repris'), {undo: async () => { await post('i36b_word_send', {file, text: w.text, from: w.from_label, author: w.author, at: w.at, from_key: w.from_key}); refreshWordBox(); }});
        refreshWordBox();
    }
    function refreshWordBox() { const b = document.querySelector('[data-i36b-wordbox]'); if (b) paintWordBox(b); }
    async function checkWords() {
        if (kiosk() || !window.GENEALOGY_READY || !A().api) return;
        let r; try { r = await api('i36b_word'); } catch (_) { return; }
        const fresh = (r.in || []).filter(w => !words[w.file]); if (!fresh.length) return;
        fresh.forEach(w => { words[w.file] = 1; });
        let box = document.querySelector('.i36b-word-in');
        if (!box) { box = document.createElement('aside'); box.className = 'i36b-word-in'; box.setAttribute('role', 'status'); box.innerHTML = `<div class="i36b-word-in-head"><b>📝 ${esc(i18n('Un mot de l’autre ordinateur'))}</b><button type="button" class="icon-button" data-i36b-word-hide aria-label="${esc(i18n('Fermer'))}">×</button></div>`; document.body.appendChild(box); }
        box.insertAdjacentHTML('beforeend', fresh.map(wordCard).join(''));
    }
    document.addEventListener('click', async e => {
        try {
            const r = e.target.closest?.('[data-i36b-word-read]'); if (r) return await readWord(r.dataset.i36bWordRead);
            const t = e.target.closest?.('[data-i36b-word-take]'); if (t) return await takeBack(t.dataset.i36bWordTake);
            if (e.target.closest?.('[data-i36b-word-hide]')) document.querySelector('.i36b-word-in')?.remove();
        } catch (err) { toast(err.message || String(err), 'error'); }
    });
    document.addEventListener('submit', async e => {
        const f = e.target.closest?.('[data-i36b-word-form]'); if (!f) return;
        e.preventDefault();
        const text = f.elements.text.value.trim(); if (!text) { toast(i18n('Le mot est vide.'), 'error'); return; }
        try {
            const r = await post('i36b_word_send', {text}); f.elements.text.value = '';
            undoToast(i18n('Mot déposé : il passera à la prochaine ouverture de l’autre ordinateur'), {undo: async () => { await post('i36b_word_read', {file: r.file}); refreshWordBox(); }});
            refreshWordBox();
        } catch (err) { toast(err.message || String(err), 'error'); }
    });

    /* ═════════ où se poser ═════════ */
    let pending = 0;
    function decorate() {
        pending = 0; const st = S(), w = ws(); if (!w) return;
        if (st.module === 'maintenance' && st.maintenanceTab === 'labels') {
            const form = w.querySelector('#label-form');
            if (form && !w.querySelector('[data-i36b-tags]')) { const box = document.createElement('section'); box.className = 'maintenance-panel i36b-tags'; box.setAttribute('data-i36b-tags', ''); form.after(box); bindGroups(box); paintGroups(box); }
            else if (tg) filterCards();
        }
        const a11y = w.querySelector('.a11y-page');
        if (a11y && !a11y.querySelector('[data-i36b-profiles]')) {
            const box = document.createElement('section'); box.className = 'maintenance-panel a11y-sec i36b-profiles'; box.setAttribute('data-i36b-profiles', '');
            const head = a11y.querySelector(':scope > header'); if (head) head.after(box); else a11y.prepend(box);
            paintProfiles(box);
        }
        const sd = w.querySelector('[data-sd-panel]');
        if (sd && !kiosk() && !w.querySelector('[data-i36b-wordbox]')) { const box = document.createElement('section'); box.className = 'maintenance-panel i36b-wordbox'; box.setAttribute('data-i36b-wordbox', ''); box.hidden = true; sd.after(box); paintWordBox(box); }
    }
    const later = () => { if (!pending) pending = requestAnimationFrame(decorate); };
    let carreTries = 0;
    const tryReg = () => { if (!regCarre() && ++carreTries < 20) setTimeout(tryReg, 250); }; tryReg(); // 👵 tout de suite : app-carres.js est chargé avant
    function start() {
        const w = ws(); if (!w) return setTimeout(start, 300);
        new MutationObserver(later).observe(w, {childList: true, subtree: true}); later();
        setTimeout(checkWords, 1500); // 📝 à l'ouverture de l'app
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();

    ext.idees36b = {...(ext.idees36b || {}), loadGroups, profiles, switchTo, checkWords, paintWordBox};
})();
