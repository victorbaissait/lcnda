/* LCNDA — 🧩 Tableaux : ajouts v4a (heritage-boards.js donne l'éditeur ouvert : ext.boardsInternals.current.v4a).
 *  57 🔗 relier les fiches posées : traits parent → enfant (coudés, fléchés) et traits de couple (pointillés roses), sans doublon ;
 *  58 🧮 ranger automatiquement : en grille, par sorte d'élément, ou les fiches par génération (sur le choix, sinon tout le tableau) ;
 *  59 🗂 vue Kanban : les colonnes (« À chercher / En cours / Trouvé », l'élément « colonnes » du tableau) en listes, ← → ou glisser ;
 *  60 👍 votes : un vote par clic sur un élément, le compte affiché dessus, les résultats, remise à zéro ;
 *  61 🔗 liens : « #enquetes/tableaux/<n°>[/<élément>] » ouvre le tableau (et montre l'élément) depuis une note, un courriel, un autre écran.
 * Tout se fait dans le tableau ouvert, avec son « ↶ » et un « ↶ Annuler » ; rien en mode consultation (kiosque, invités) ni tableau verrouillé.
 * Réglages perso : clé « genealogie-tableaux-v4a ». Essai : tests/test-outils-v4a.js
 */
(function () {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const UI = () => window.LCNDA_UI || {};
    const i18n = (s, v) => { const w = v && Object.fromEntries(Object.entries(v).map(([k, x]) => [k, typeof x === 'number' ? String(x) : x])); return window.LCNDA_I18N ? window.LCNDA_I18N.t(s, w) : String(s).replace(/\{(\w+)\}/g, (m, k) => (w && w[k] != null ? w[k] : m)); };
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (m, k) => A().toast?.(m, k);
    const KEY = 'genealogie-tableaux-v4a';
    const pref = () => { try { const o = JSON.parse(localStorage.getItem(KEY) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (_) { return {}; } };
    const savePref = patch => { try { localStorage.setItem(KEY, JSON.stringify({...pref(), ...patch})); } catch (_) { /* navigation privée */ } };
    const hex = (v, d) => (/^#[0-9a-f]{6}$/i.test(String(v || '')) ? String(v).toLowerCase() : d);
    const cur = () => { const c = ext.boardsInternals?.current; return c?.isOpen?.() && c.v4a ? c : null; };
    const MAX_CARDS = 300, SKIP = ['line', 'columns', 'frame', 'draw'];
    const COLS0 = ['À chercher', 'En cours', 'Trouvé'];

    /* ═════ ce que le tableau peut changer ═════ */
    /** non en consultation (kiosque, invités) ou tableau verrouillé ; le message dit pourquoi */
    function canWrite(c) {
        const V = c.v4a;
        if (V.kiosk()) { toast(i18n('Mode consultation : le tableau ne peut pas être changé.'), 'error'); return false; }
        return !V.ro();
    }
    /** les positions d'une liste d'éléments, pour « ↶ Annuler » */
    const snapPos = list => list.map(i => ({id: i.id, x: i.x, y: i.y, w: i.w, h: i.h}));
    function restorePos(c, snap) { const V = c.v4a; snap.forEach(s => { const it = V.byId(s.id); if (it) Object.assign(it, {x: s.x, y: s.y, w: s.w, h: s.h}); }); V.render(); V.commit(); }
    /** le nom montré d'un élément (celui que le tableau affiche : jamais un numéro) */
    function labelOf(c, it) {
        const el = c.v4a.root.querySelector(`[data-bi="${CSS.escape(it.id)}"]`);
        if (it.type === 'person') return (el?.querySelector('.h-bi-pinfo strong')?.textContent || it.title || '').trim() || i18n('(fiche sans nom)');
        const t = it.title || (it.text ? String(it.text).replace(/<[^>]*>/g, ' ') : '') || it.label || el?.textContent || '';
        return t.replace(/\s+/g, ' ').trim().slice(0, 80) || i18n('(élément sans texte)');
    }
    const typeName = t => i18n({person: SENS('Fiches', 'records'), note: 'Notes', text: 'Textes', media: 'Images et médias', webimage: 'Images et médias', card: 'Cartes d’info', shape: 'Formes', table: 'Tableurs', checklist: 'Listes à cocher'}[t] || 'Autres');

    /* ═════ 57 🔗 relier les fiches posées ═════ */
    async function linkKin(c, o = {}) {
        if (!canWrite(c)) return 0;
        const V = c.v4a, cards = V.items.filter(i => i.type === 'person' && Number(i.person_id) > 0 && !V.hidden(i.id)).slice(0, MAX_CARDS);
        if (cards.length < 2) { toast(i18n('Pose d’abord au moins deux fiches sur le tableau.'), 'error'); return 0; }
        const byPid = new Map(); cards.forEach(i => { if (!byPid.has(Number(i.person_id))) byPid.set(Number(i.person_id), i); });
        const data = await Promise.all([...byPid.keys()].map(id => V.personData(id).catch(() => null)));
        const linked = new Set(V.items.filter(i => i.type === 'line' && i.from && i.to).map(l => [l.from, l.to].sort().join('|')));
        const parentColor = hex(o.parentColor, '#555555'), coupleColor = hex(o.coupleColor, '#c2185b'), out = []; let z = V.topZ() + 1;
        const line = (a, b, extra) => ({id: V.uid(), type: 'line', from: a.id, to: b.id, points: [[0, 0], [0, 0]], x: 0, y: 0, w: 4, h: 4, z: z++, sw: 2, headStart: 'none', ...(V.layer() ? {layer: V.layer()} : {}), ...extra});
        const add = (a, b, extra) => { const k = [a.id, b.id].sort().join('|'); if (a === b || linked.has(k)) return; linked.add(k); out.push(line(a, b, extra)); };
        [...byPid.keys()].forEach((pid, k) => {
            const d = data[k]; if (!d) return; const me = byPid.get(pid);
            if (o.parents !== false) (d.parents || []).forEach(p => { const pc = byPid.get(Number(p)); if (pc) add(pc, me, {path: 'elbow', color: parentColor, headEnd: o.arrows === false ? 'none' : 'triangle', arrowEnd: o.arrows !== false}); });
            if (o.couples !== false) (d.partners || []).forEach(p => { const pc = byPid.get(Number(p.id)); if (pc && Number(p.id) > pid) add(me, pc, {path: 'straight', color: coupleColor, dash: 'dash', headEnd: 'none'}); });
        });
        if (!out.length) { toast(i18n('Aucun lien de famille de plus entre les fiches posées.')); return 0; }
        V.items.push(...out); V.render(); V.commit();
        const ids = new Set(out.map(l => l.id));
        A().undoToast?.(i18n('🔗 {n} traits de famille ajoutés', {n: out.length}), {undo: () => { const c2 = cur(); if (!c2 || c2 !== c) return; const keep = V.items.filter(i => !ids.has(i.id)); V.items.length = 0; V.items.push(...keep); V.render(); V.commit(); }});
        return out.length;
    }
    function kinDialog(c) {
        if (!canWrite(c)) return;
        const p = pref();
        const dg = ext.openDialog({eyebrow: i18n('TABLEAU'), title: i18n('🔗 Relier les fiches posées'), submitLabel: i18n('Relier'),
            body: `<div class="bv4-form"><p class="muted">${esc(i18n('Des traits entre les fiches déjà posées, d’après la base : parents → enfants, et les couples. Un lien déjà tracé n’est pas doublé.'))}</p>
                <label class="checkbox-line"><input type="checkbox" name="parents"${p.parents === false ? '' : ' checked'}> ${esc(i18n('parents → enfants'))}</label>
                <label class="checkbox-line"><input type="checkbox" name="arrows"${p.arrows === false ? '' : ' checked'}> ${esc(i18n('avec une flèche'))}</label>
                <label class="checkbox-line"><input type="checkbox" name="couples"${p.couples === false ? '' : ' checked'}> ${esc(i18n('les couples'))}</label>
                <div class="bv4-colors"><span class="bv4-lab">${esc(i18n('Couleur des parents'))} <span data-bv4-color="parentColor"></span></span><span class="bv4-lab">${esc(i18n('Couleur des couples'))} <span data-bv4-color="coupleColor"></span></span></div></div>`,
            onOpen: d => mountColors(d, {parentColor: hex(p.parentColor, '#555555'), coupleColor: hex(p.coupleColor, '#c2185b')}),
            onSubmit: form => {
                const o = {parents: form.elements.parents.checked, arrows: form.elements.arrows.checked, couples: form.elements.couples.checked, parentColor: form.querySelector('[data-bv4-color="parentColor"] input')?.value, coupleColor: form.querySelector('[data-bv4-color="coupleColor"] input')?.value};
                savePref({parents: o.parents, arrows: o.arrows, couples: o.couples, parentColor: hex(o.parentColor, '#555555'), coupleColor: hex(o.coupleColor, '#c2185b')});
                linkKin(c, o); return true;
            }});
        return dg;
    }
    /** les vraies pastilles de couleur (UI.colorField) dans une fenêtre */
    function mountColors(root, values) {
        root.querySelectorAll('[data-bv4-color]').forEach(slot => {
            const k = slot.dataset.bv4Color, v = values[k] || '#555555';
            if (UI().colorField) { const w = UI().colorField({value: v, compact: true}); slot.appendChild(w); }
            else slot.appendChild(Object.assign(document.createElement('input'), {type: 'color', value: v}));
        });
    }

    /* ═════ 58 🧮 ranger automatiquement ═════ */
    const movable = (c, list) => list.filter(i => !SKIP.includes(i.type) && !i.locked && !c.v4a.hidden(i.id));
    async function arrange(c, how = 'grid', gap = 30) {
        if (!canWrite(c)) return 0;
        const V = c.v4a, chosen = V.sel().map(V.byId).filter(Boolean);
        const list = movable(c, chosen.length > 1 ? chosen : V.items);
        if (list.length < 2) { toast(i18n('Rien à ranger : il faut au moins deux éléments (non verrouillés).'), 'error'); return 0; }
        const snap = snapPos(list), x0 = Math.min(...list.map(i => i.x)), y0 = Math.min(...list.map(i => i.y)), g = Math.max(0, Math.min(200, Number(gap) || 30));
        const row = (items, y, x = x0) => { let cx = x, h = 0; items.forEach(i => { i.x = cx; i.y = y; cx += i.w + g; h = Math.max(h, i.h); }); return h; };
        if (how === 'type') {
            const groups = new Map(); list.sort((a, b) => a.y - b.y || a.x - b.x).forEach(i => { const k = typeName(i.type); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(i); });
            let cx = x0; for (const items of groups.values()) { let cy = y0; const w = Math.max(...items.map(i => i.w)); items.forEach(i => { i.x = cx; i.y = cy; cy += i.h + g; }); cx += w + g * 2; }
        } else if (how === 'gen') {
            const people = list.filter(i => i.type === 'person' && Number(i.person_id) > 0), others = list.filter(i => !people.includes(i));
            if (people.length < 2) { toast(i18n('Pour ranger par génération, il faut au moins deux fiches.'), 'error'); return 0; }
            const pids = new Set(people.map(i => Number(i.person_id))), data = new Map();
            (await Promise.all([...pids].map(id => V.personData(id).catch(() => null)))).forEach((d, k) => data.set([...pids][k], d));
            const gen = new Map(), level = (pid, seen = new Set()) => { if (gen.has(pid)) return gen.get(pid); if (seen.has(pid)) return 0; seen.add(pid);
                const ps = (data.get(pid)?.parents || []).map(Number).filter(p => pids.has(p)); const v = ps.length ? Math.max(...ps.map(p => level(p, seen))) + 1 : 0; gen.set(pid, v); return v; };
            pids.forEach(p => level(p));
            const rows = new Map(); people.sort((a, b) => a.x - b.x).forEach(i => { const k = gen.get(Number(i.person_id)) || 0; if (!rows.has(k)) rows.set(k, []); rows.get(k).push(i); });
            let cy = y0; [...rows.keys()].sort((a, b) => a - b).forEach(k => { cy += row(rows.get(k), cy) + g * 2.5; });
            if (others.length) row(others, cy);
        } else if (how === 'frise') { // ⏳ en frise : heritage-idees36-b.js (💡 36 idées, n° 23) ; les éléments sans date ne bougent pas
            if (!ext.idees36b?.boardFrise || !(await ext.idees36b.boardFrise(c, list, x0, y0, g))) return 0;
        } else {
            const sorted = list.sort((a, b) => a.y - b.y || a.x - b.x), n = Math.ceil(Math.sqrt(sorted.length * 1.6)), cw = Math.max(...sorted.map(i => i.w)) + g, rh = [];
            sorted.forEach((i, k) => { const r = Math.floor(k / n); rh[r] = Math.max(rh[r] || 0, i.h); });
            sorted.forEach((i, k) => { const r = Math.floor(k / n); i.x = x0 + (k % n) * cw; i.y = y0 + rh.slice(0, r).reduce((t, h) => t + h + g, 0); });
        }
        V.render(); V.commit(); V.focusOn(list, 1);
        A().undoToast?.(i18n('🧮 {n} éléments rangés', {n: list.length}), {undo: () => { if (cur() === c) restorePos(c, snap); }});
        return list.length;
    }
    function arrangeDialog(c) {
        if (!canWrite(c)) return;
        const p = pref(), n = c.v4a.sel().length, how = ['grid', 'type', 'gen', ...(ext.idees36b?.boardFrise ? ['frise'] : [])].includes(p.arrange) ? p.arrange : 'grid';
        ext.openDialog({eyebrow: i18n('TABLEAU'), title: i18n('🧮 Ranger automatiquement'), submitLabel: i18n('Ranger', {ctx: 'tidy-up'}),
            body: `<div class="bv4-form"><p class="muted">${esc(n > 1 ? i18n('Les {n} éléments choisis.', {n}) : i18n('Tout le tableau (les traits suivent ; colonnes, cadres et éléments verrouillés ne bougent pas).'))}</p>
                ${[['grid', 'En grille, dans l’ordre de lecture'], ['type', 'Par sorte (fiches, notes, images…), en colonnes'], ['gen', 'Les fiches par génération (parents au-dessus)'], ...(ext.idees36b?.boardFrise ? [['frise', '⏳ En frise : les éléments datés, dans l’ordre des années']] : [])].map(([k, l]) => `<label class="radio-line"><input type="radio" name="how" value="${k}"${how === k ? ' checked' : ''}> ${esc(i18n(l))}</label>`).join('')}
                <label class="bv4-lab">${esc(i18n('Espace entre les éléments'))} <input type="number" name="gap" min="0" max="200" value="${esc(p.gap ?? 30)}"></label></div>`,
            onSubmit: form => { const h = form.querySelector('[name=how]:checked')?.value || 'grid', gap = Number(form.elements.gap.value) || 30; savePref({arrange: h, gap}); arrange(c, h, gap); return true; }});
    }

    /* ═════ 59 🗂 vue Kanban ═════ */
    const colsOf = it => (it.cols?.length ? it.cols : COLS0.map(t => i18n(t))).slice(0, 6);
    const colAt = (c, i) => { const cx = i.x + i.w / 2, cy = i.y + i.h / 2; if (cx < c.x || cx > c.x + c.w || cy < c.y || cy > c.y + c.h) return -1; const n = colsOf(c).length; return Math.max(0, Math.min(n - 1, Math.floor((cx - c.x) / (c.w / n)))); };
    let kb = null; // {c, colId, el}
    function moveTo(c, col, it, k) {
        const V = c.v4a, n = colsOf(col).length, cw = col.w / n, inCol = V.items.filter(i => i !== it && !SKIP.includes(i.type) && colAt(col, i) === k);
        const w = Math.min(it.w, cw - 16), bottom = inCol.reduce((m, i) => Math.max(m, i.y + i.h), col.y + 44);
        it.x = Math.round(col.x + k * cw + (cw - w) / 2); it.y = Math.round(bottom + 10);
        if (w < it.w) { it.h = Math.round(it.h * w / it.w); it.w = Math.round(w); }
        if (it.y + it.h + 10 > col.y + col.h) col.h = Math.round(it.y + it.h + 16 - col.y);
    }
    function kanbanHtml(c) {
        const V = c.v4a, cols = V.items.filter(i => i.type === 'columns'), ro = V.kiosk() || V.isLocked();
        if (!cols.length) return `<div class="bv4-kb-empty"><p>${esc(i18n('Ce tableau n’a pas encore de colonnes « À chercher / En cours / Trouvé ».'))}</p>${ro ? '' : `<button type="button" class="button" data-bv4-kbcols>${esc(i18n('＋ Poser des colonnes'))}</button>`}</div>`;
        const col = cols.find(x => x.id === kb.colId) || cols[0]; kb.colId = col.id;
        const names = colsOf(col), buckets = names.map(() => []), loose = [];
        V.items.filter(i => !SKIP.includes(i.type) && !V.hidden(i.id)).sort((a, b) => a.y - b.y || a.x - b.x).forEach(i => { const k = colAt(col, i); if (k >= 0) buckets[k].push(i); else loose.push(i); });
        const card = (it, k) => `<li class="bv4-kb-card" data-bv4-id="${esc(it.id)}"${ro ? '' : ' draggable="true"'}><span class="bv4-kb-t">${esc(labelOf(c, it))}</span>${it.votes ? `<span class="bv4-kb-v">👍 ${Number(it.votes) || 0}</span>` : ''}
            ${ro ? '' : `<span class="bv4-kb-act">${k > 0 ? `<button type="button" class="icon-button small" data-bv4-kbmove="${k - 1}" title="${esc(i18n('Colonne précédente'))}" aria-label="${esc(i18n('Colonne précédente'))}">←</button>` : ''}${k < names.length - 1 ? `<button type="button" class="icon-button small" data-bv4-kbmove="${k + 1}" title="${esc(i18n('Colonne suivante'))}" aria-label="${esc(i18n('Colonne suivante'))}">→</button>` : ''}</span>`}
            <button type="button" class="link-button bv4-kb-see" data-bv4-kbsee>${esc(i18n('Voir'))}</button></li>`;
        return `${cols.length > 1 ? `<label class="bv4-lab">${esc(i18n('Les colonnes'))} <select data-bv4-kbpick>${cols.map((x, i) => `<option value="${esc(x.id)}"${x.id === col.id ? ' selected' : ''}>${esc(i18n('Colonnes {n}', {n: i + 1}))} · ${esc(colsOf(x).join(' / '))}</option>`).join('')}</select></label>` : ''}
            <div class="bv4-kb-cols">${names.map((nm, k) => `<section class="bv4-kb-col" data-bv4-col="${k}"><h4>${esc(nm)} <small>${buckets[k].length}</small></h4><ul>${buckets[k].map(it => card(it, k)).join('') || `<li class="bv4-kb-none">${esc(i18n('(vide)'))}</li>`}</ul></section>`).join('')}</div>
            ${loose.length ? `<details class="bv4-kb-loose"><summary>${esc(i18n('Pas encore dans une colonne : {n}', {n: loose.length}))}</summary><ul>${loose.slice(0, 200).map(it => `<li class="bv4-kb-card" data-bv4-id="${esc(it.id)}"${ro ? '' : ' draggable="true"'}><span class="bv4-kb-t">${esc(labelOf(c, it))}</span>${ro ? '' : `<span class="bv4-kb-act"><button type="button" class="icon-button small" data-bv4-kbmove="0" title="${esc(i18n('Mettre dans « {c} »', {c: names[0]}))}" aria-label="${esc(i18n('Mettre dans « {c} »', {c: names[0]}))}">→</button></span>`}</li>`).join('')}</ul></details>` : ''}`;
    }
    function openKanban(c) {
        closeKanban();
        const V = c.v4a, el = document.createElement('div'); el.className = 'bv4-kanban'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', i18n('Vue Kanban'));
        kb = {c, colId: '', el};
        const paint = () => { el.innerHTML = `<header class="bv4-kb-head"><h3>${esc(i18n('🗂 Vue Kanban'))}</h3><span class="muted">${esc(V.kiosk() || V.isLocked() ? i18n('lecture seule') : i18n('← → ou glisser une carte pour la changer de colonne'))}</span><button type="button" class="icon-button" data-bv4-kbclose aria-label="${esc(i18n('Fermer'))}">×</button></header><div class="bv4-kb-body">${kanbanHtml(c)}</div>`; };
        kb.paint = paint; paint();
        const move = (id, k) => {
            if (!canWrite(c)) return; const col = V.byId(kb.colId), it = V.byId(id); if (!col || !it) return;
            const snap = snapPos([it, col]); moveTo(c, col, it, k); V.render(); V.commit(); paint();
            // ♿ le focus reste sur la carte déplacée (sa flèche ← ou →), le lecteur d'écran dit sa nouvelle colonne
            const li = el.querySelector(`[data-bv4-id="${CSS.escape(String(id))}"]`); (li?.querySelector('[data-bv4-kbmove]') || li?.querySelector('[data-bv4-kbsee]'))?.focus();
            ext.lecteurs?.announce?.(i18n('« {t} » → {c}', {t: labelOf(c, it), c: colsOf(col)[k]}));
            A().undoToast?.(i18n('« {t} » → {c}', {t: labelOf(c, it), c: colsOf(col)[k]}), {undo: () => { if (cur() === c) { restorePos(c, snap); kb?.paint(); } }});
        };
        el.addEventListener('click', e => {
            const b = e.target.closest('button'); if (!b) return;
            if (b.hasAttribute('data-bv4-kbclose')) return closeKanban();
            if (b.hasAttribute('data-bv4-kbcols')) { if (!canWrite(c)) return; const r = V.stage.getBoundingClientRect(), [x, y] = V.toWorld(r.left + 40, r.top + 40); V.items.push({id: V.uid(), type: 'columns', cols: COLS0.map(t => i18n(t)), x: Math.round(x), y: Math.round(y), w: 780, h: 480, z: V.items.reduce((m, i) => Math.min(m, i.z || 0), 0) - 1}); V.render(); V.commit(); return paint(); }
            const li = b.closest('[data-bv4-id]'); if (!li) return;
            if (b.hasAttribute('data-bv4-kbsee')) { const it = V.byId(li.dataset.bv4Id); if (it) { closeKanban(); V.setSel([it.id]); V.render(); V.focusOn([it], 1); } return; }
            if (b.dataset.bv4Kbmove !== undefined) move(li.dataset.bv4Id, Number(b.dataset.bv4Kbmove));
        });
        el.addEventListener('change', e => { if (e.target.matches('[data-bv4-kbpick]')) { kb.colId = e.target.value; paint(); } });
        el.addEventListener('dragstart', e => { const li = e.target.closest?.('[data-bv4-id]'); if (li && e.dataTransfer) { e.dataTransfer.setData('text/x-bv4', li.dataset.bv4Id); e.dataTransfer.effectAllowed = 'move'; } });
        el.addEventListener('dragover', e => { if (e.target.closest?.('[data-bv4-col]') && [...(e.dataTransfer?.types || [])].includes('text/x-bv4')) e.preventDefault(); });
        el.addEventListener('drop', e => { const col = e.target.closest?.('[data-bv4-col]'), id = e.dataTransfer?.getData('text/x-bv4'); if (col && id) { e.preventDefault(); move(id, Number(col.dataset.bv4Col)); } });
        el.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); closeKanban(); } });
        V.root.appendChild(el); el.querySelector('[data-bv4-kbclose]')?.focus();
    }
    function closeKanban() { if (kb?.el?.isConnected) kb.el.remove(); kb = null; }

    /* ═════ 60 👍 votes ═════ */
    function vote(c, ids, d = 1) {
        if (!canWrite(c)) return;
        const V = c.v4a, list = ids.map(V.byId).filter(i => i && !SKIP.includes(i.type)); if (!list.length) { toast(i18n('Choisis d’abord un élément du tableau.'), 'error'); return; }
        const before = list.map(i => [i.id, i.votes || 0]);
        list.forEach(i => { const v = Math.max(0, Math.min(9999, (i.votes || 0) + d)); if (v) i.votes = v; else delete i.votes; });
        V.render(); V.commit(); kb?.paint?.();
        A().undoToast?.(d > 0 ? i18n('👍 Vote ajouté ({n})', {n: list.length}) : i18n('Vote retiré ({n})', {n: list.length}), {undo: () => { if (cur() !== c) return; before.forEach(([id, v]) => { const it = V.byId(id); if (!it) return; if (v) it.votes = v; else delete it.votes; }); V.render(); V.commit(); kb?.paint?.(); }});
    }
    function votesDialog(c) {
        const V = c.v4a, list = V.items.filter(i => i.votes > 0 && !V.hidden(i.id)).sort((a, b) => b.votes - a.votes), ro = V.kiosk() || V.isLocked();
        const total = list.reduce((t, i) => t + i.votes, 0);
        const dg = ext.openDialog({eyebrow: i18n('TABLEAU'), title: i18n('🗳 Les votes'), submitLabel: i18n('Fermer'), onSubmit: () => true,
            body: list.length ? `<p class="muted">${esc(i18n('{n} votes en tout. Clic sur une ligne : la montrer sur le tableau.', {n: total}))}</p><ol class="bv4-votes">${list.map(i => `<li><button type="button" class="link-button" data-bv4-see="${esc(i.id)}">${esc(labelOf(c, i))}</button><b>👍 ${Number(i.votes) || 0}</b><span class="bv4-bar" style="width:${Math.round(Number(i.votes) * 100 / Number(list[0].votes)) || 0}%"></span></li>`).join('')}</ol>${ro ? '' : `<button type="button" class="button small secondary" data-bv4-reset>${esc(i18n('↺ Remettre les votes à zéro'))}</button>`}`
                : `${window.LCNDA_APP.empty(i18n('Aucun vote pour l’instant : clic droit sur un élément → « 👍 Voter », ou 🪄 Organiser → « 👍 Voter pour le choix ».'))}`,
            onOpen: d => d.addEventListener('click', e => {
                const s = e.target.closest('[data-bv4-see]'); if (s) { const it = V.byId(s.dataset.bv4See); d.close?.(); if (it) { V.setSel([it.id]); V.render(); V.focusOn([it], 1); } return; }
                if (e.target.closest('[data-bv4-reset]')) { if (!canWrite(c)) return; const before = list.map(i => [i.id, i.votes]); list.forEach(i => { delete i.votes; }); V.render(); V.commit(); d.close?.();
                    A().undoToast?.(i18n('Votes remis à zéro'), {undo: () => { if (cur() !== c) return; before.forEach(([id, v]) => { const it = V.byId(id); if (it) it.votes = v; }); V.render(); V.commit(); }}); }
            })});
        return dg;
    }
    /** le compte des votes, dessiné sur chaque élément (appelé à chaque dessin du tableau) */
    function afterRender(root) {
        const c = cur(); if (!c || c.v4a.root !== root) return;
        root.querySelectorAll('.bv4-vote').forEach(b => { const it = c.v4a.byId(b.parentElement?.dataset.bi); if (!it?.votes) b.remove(); });
        c.v4a.items.forEach(it => { if (!it.votes) return; const el = root.querySelector(`[data-bi="${CSS.escape(it.id)}"]`); if (!el) return; let b = el.querySelector(':scope > .bv4-vote'); if (!b) { b = document.createElement('span'); b.className = 'bv4-vote'; b.setAttribute('aria-label', i18n('votes')); el.appendChild(b); } b.textContent = `👍 ${it.votes}`; });
        if (kb && kb.c === c && kb.el.isConnected) { /* la vue Kanban suit ses propres changements */ }
    }

    /* ═════ 61 🔗 liens vers un tableau ou un élément ═════ */
    const linkOf = (boardId, itemId = '') => `${location.origin}${location.pathname}#enquetes/tableaux/${Number(boardId)}${itemId ? '/' + encodeURIComponent(itemId) : ''}`;
    async function copyLink(c, itemId = '') {
        const url = linkOf(c.id, itemId), what = itemId ? i18n('Lien vers cet élément copié.') : i18n('Lien vers ce tableau copié.');
        try { await navigator.clipboard.writeText(url); toast(`🔗 ${what}`); }
        catch (_) { ext.openDialog({eyebrow: i18n('TABLEAU'), title: i18n('🔗 Le lien'), submitLabel: i18n('Fermer'), onSubmit: () => true, body: `<p class="muted">${esc(i18n('Colle ce lien dans une note, un courriel ou un autre tableau : il ouvre le tableau, et montre l’élément.'))}</p><input class="bv4-url" readonly value="${esc(url)}">`, onOpen: d => d.querySelector('.bv4-url')?.select()}); }
        return url;
    }
    const ROUTE = /^#\/?enquetes\/tableaux\/(\d{1,10})(?:\/([A-Za-z0-9_-]{1,40}))?\/?$/;
    let pending = null;
    function follow(hash) {
        const m = ROUTE.exec(String(hash || '')); if (!m) return false;
        const id = Number(m[1]), item = m[2] || '';
        const c = cur(); if (c && Number(c.id) === id) { if (item) show(c, item); return true; }
        pending = {id, item, t: Date.now()};
        let n = 0; const tryOpen = () => { if (!pending) return; if (ext.openBoardById && A().state) { ext.openBoardById(id); return; } if (++n < 80) setTimeout(tryOpen, 100); };
        tryOpen(); return true;
    }
    function show(c, itemId) {
        const it = c.v4a.byId(itemId);
        if (!it) { toast(i18n('Cet élément n’est plus sur le tableau.'), 'error'); return; }
        c.v4a.setSel([it.id]); c.v4a.render(); c.v4a.focusOn([it], 1);
    }
    // l'adresse tapée (e.newURL : l'app a déjà pu la remettre à « #enquetes/tableaux ») ; suivie après le changement d'écran de l'app
    window.addEventListener('hashchange', e => { let h = location.hash; try { h = new URL(e.newURL).hash || h; } catch (_) { /* adresse illisible */ } if (ROUTE.test(h)) setTimeout(() => follow(h), 250); });
    const firstHash = location.hash; // l'app remet l'adresse à « #enquetes/tableaux » en ouvrant l'onglet : on garde la demande d'abord
    if (ROUTE.test(firstHash)) {
        const go = () => { let n = 0; const wait = () => { if (A().state?.module || ++n > 100) follow(firstHash); else setTimeout(wait, 100); }; setTimeout(wait, 300); };
        if (document.readyState === 'complete') go(); else window.addEventListener('load', go, {once: true});
    }

    /* ═════ le bouton « 🪄 Organiser ▾ » et le clic droit ═════ */
    function menu(c, anchor) {
        const V = c.v4a, ro = V.kiosk() || V.isLocked(), one = V.sel().length === 1 ? V.sel()[0] : '';
        const items = [
            ...(ro ? [] : [{icon: '🔗', label: i18n('Relier les fiches posées (parents, couples)…'), help: i18n('des traits d’après la base'), run: () => kinDialog(c)},
                {icon: '🧮', label: i18n('Ranger automatiquement…'), help: i18n('en grille, par sorte, par génération'), run: () => arrangeDialog(c)}]),
            {icon: '🗂', label: i18n('Vue Kanban'), help: i18n('les colonnes en listes'), run: () => openKanban(c)},
            ...(ro ? [] : [{icon: '👍', label: i18n('Voter pour le choix'), help: i18n('un vote par clic'), run: () => vote(c, V.sel(), 1)}]),
            {icon: '🗳', label: i18n('Résultats des votes'), run: () => votesDialog(c)},
            {icon: '🔗', label: i18n('Copier le lien de ce tableau'), run: () => copyLink(c)},
            ...(one ? [{icon: '🔗', label: i18n('Copier le lien de l’élément choisi'), run: () => copyLink(c, one)}] : []),
        ];
        UI().menuAt?.(anchor, items, {title: i18n('🪄 Organiser')});
    }
    function opened(c) {
        closeKanban(); ctxHook();
        ensureCss();
        const tools = c.v4a.root.querySelector('.h-board-headtools');
        if (tools && !tools.querySelector('[data-bv4-menu]')) {
            tools.insertAdjacentHTML('beforeend', `<span class="h-bd-menuwrap"><button type="button" class="button small secondary" data-bv4-menu aria-haspopup="menu" title="${esc(i18n('Relier les fiches, ranger, vue Kanban, votes, liens'))}">${esc(i18n('🪄 Organiser ▾'))}</button></span>`);
            tools.querySelector('[data-bv4-menu]').addEventListener('click', e => { const c2 = cur(); if (c2) menu(c2, e.currentTarget); });
        }
        afterRender(c.v4a.root);
        if (pending && Number(pending.id) === Number(c.id)) { const p = pending; pending = null; if (p.item) setTimeout(() => { const c2 = cur(); if (c2 && Number(c2.id) === p.id) show(c2, p.item); }, 350); }
    }
    function ctxHook() {
        const U = UI(); if (!U || (U.ctxExtras || []).some(f => f._boardV4a)) return;
        const f = e => {
            const el = e.target.closest?.('.h-board [data-bi]'), c = cur(); if (!el || !c) return [];
            const it = c.v4a.byId(el.dataset.bi); if (!it || SKIP.includes(it.type)) return [];
            const ro = c.v4a.kiosk() || c.v4a.isLocked();
            return [...(ro ? [] : [{icon: '👍', label: i18n('Voter'), inEditor: true, run: () => vote(c, [it.id], 1)}, ...(it.votes ? [{icon: '↺', label: i18n('Retirer un vote'), inEditor: true, run: () => vote(c, [it.id], -1)}] : [])]),
                {icon: '🔗', label: i18n('Copier le lien de cet élément'), inEditor: true, run: () => copyLink(c, it.id)}];
        };
        f._boardV4a = true; (U.ctxExtras = U.ctxExtras || []).push(f);
    }
    function ensureCss() {
        if (document.getElementById('bv4-css')) return;
        document.head.insertAdjacentHTML('beforeend', `<style id="bv4-css">
            .h-bi > .bv4-vote{position:absolute;top:-10px;right:-8px;z-index:3;background:var(--ui-bg,#fff);color:var(--ui-ink,#111);border:2px solid var(--ui-ink,#111);box-shadow:2px 2px 0 var(--ui-blue,#055dff);font:700 12px/1 system-ui;padding:3px 5px;pointer-events:none;white-space:nowrap}
            .bv4-form{display:grid;gap:8px}.bv4-lab{display:inline-flex;gap:6px;align-items:center;flex-wrap:wrap}.bv4-colors{display:flex;gap:12px;flex-wrap:wrap}.bv4-url{width:100%;box-sizing:border-box}
            .bv4-kanban{position:absolute;inset:56px 12px 12px;z-index:40;display:flex;flex-direction:column;background:var(--ui-bg,#fff);color:var(--ui-ink,#111);border:2px solid var(--ui-ink,#111);box-shadow:5px 5px 0 var(--ui-blue,#055dff);min-width:0}
            .bv4-kb-head{display:flex;gap:10px;align-items:center;padding:10px 12px;border-bottom:2px solid var(--ui-ink,#111);flex-wrap:wrap}.bv4-kb-head h3{margin:0;font-size:16px}.bv4-kb-head .icon-button{margin-left:auto}
            .bv4-kb-body{padding:12px;overflow:auto;flex:1;min-height:0}
            .bv4-kb-cols{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(200px,1fr);gap:12px;overflow-x:auto;padding-bottom:6px}
            .bv4-kb-col{border:2px solid var(--ui-ink,#111);padding:8px;min-width:0;background:color-mix(in srgb,var(--ui-blue,#055dff) 6%,transparent)}
            .bv4-kb-col h4{margin:0 0 8px;display:flex;justify-content:space-between;gap:6px}.bv4-kb-col ul,.bv4-kb-loose ul{list-style:none;margin:0;padding:0;display:grid;gap:6px}
            .bv4-kb-card{display:flex;flex-wrap:wrap;gap:4px 6px;align-items:center;border:2px solid var(--ui-ink,#111);background:var(--ui-bg,#fff);padding:6px 8px;font-size:13px;cursor:grab}
            .bv4-kb-t{flex:1 1 120px;min-width:0;overflow-wrap:anywhere}.bv4-kb-v{font-weight:700;font-size:12px}.bv4-kb-act{display:inline-flex;gap:2px}.bv4-kb-none{opacity:.6;font-size:12px;padding:4px}
            .bv4-kb-loose{margin-top:12px}.bv4-kb-loose summary{cursor:pointer;font-weight:700;margin-bottom:6px}
            .bv4-votes{margin:8px 0;padding-left:22px;display:grid;gap:6px}.bv4-votes li{position:relative;display:flex;gap:8px;align-items:center;justify-content:space-between}.bv4-votes .bv4-bar{position:absolute;left:0;bottom:-2px;height:3px;background:var(--ui-blue,#055dff)}
            @media (max-width:600px){.bv4-kanban{inset:8px}.bv4-kb-cols{grid-auto-flow:row;grid-auto-columns:auto}}
        </style>`);
    }
    ctxHook();
    ext.boardsV4a = {opened, afterRender, linkKin, arrange, openKanban, closeKanban, vote, votesDialog, copyLink, linkOf, follow, kinDialog, arrangeDialog, pref};
})();
