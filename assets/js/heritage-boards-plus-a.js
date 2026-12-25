/* LCNDA — 🧩 Tableaux : ajouts « plus-a » (maquette docs/design/tableaux-plus.html, cartes 1 à 3, 6 à 11, 18 à 22).
 * heritage-boards.js donne l'éditeur ouvert : ext.boardsInternals.current.v4a (éléments, dessin, choix) et .plusA (vue, zoom, image, minuteur…).
 *  1 ✋ gestes au doigt : pincer (10 % à 400 %), deux doigts pour se déplacer, appui long = le menu du clic droit, double tape sur le vide = zoom × 2,
 *    double tape à deux doigts = ↶ ;
 *  2 🖊 stylet sensible à la pression (aucune · douce · forte ; « douce » d'office), la paume ne dessine pas (le doigt déplace) ;
 *  3 📱 sous 600 px : barre compacte en bas (↖ ✋ T 🗒 ✍︎ ＋ ⋯), les options de l'outil juste au-dessus, en haut le nom, ↶ et ⋯ ;
 *  6 📚 PDF en pages (une page par cadre ou par étape, sommaire, vue d'ensemble, commentaires ; le texte reste cherchable) ;
 *  7 🧱 affiche géante en feuilles A4 (2 × 2 à 6 × 6, recouvrement, repères de collage, plan d'assemblage) ;
 *  8 ✒️ SVG vectoriel ;  9 🛡 avant tout export : les vivants et les fiches confidentielles (nom seul d'office, retenu par tableau) ;
 * 10 🔎 chercher dans tout le contenu des tableaux ; 11 ⏷ filtrer dans un tableau (le reste pâlit) ;
 * 18 ⏱ séance de 5 à 90 min (▾ à côté du minuteur ; ⏸, ＋ 5 min, petit son) ; 19 💬 un prénom sur les commentaires (gardé sur cet ordinateur) ;
 * 20 ⏯ rejouer la construction (historique de 90 jours, par minute : lib/boards_plus_a.php) ; 21 🎯 travailler dans un cadre ;
 * 22 📐 améliorer dans l'atelier de mise en page (ext.layoutKit).
 * Consultation (kiosque, invités) : rien ne change ; les exports n'y montrent jamais les vivants ni les fiches confidentielles. Rien ne part sur Internet.
 * Réglages perso : clé « genealogie-tableaux-plus-a ». Essai : tests/test-boards-plus-a.js
 */
(function () {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const UI = () => window.LCNDA_UI || {};
    const i18n = (s, v) => { const w = v && Object.fromEntries(Object.entries(v).map(([k, x]) => [k, typeof x === 'number' ? String(x) : x])); return window.LCNDA_I18N ? window.LCNDA_I18N.t(s, w) : String(s).replace(/\{(\w+)\}/g, (m, k) => (w && w[k] != null ? w[k] : m)); };
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (m, k) => A().toast?.(m, k);
    const KEY = 'genealogie-tableaux-plus-a';
    const pref = () => { try { const o = JSON.parse(localStorage.getItem(KEY) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (_) { return {}; } };
    const savePref = patch => { try { localStorage.setItem(KEY, JSON.stringify({...pref(), ...patch})); } catch (_) { /* navigation privée */ } };
    const boardPref = (k, id) => (pref()[k] || {})[String(id)];
    const saveBoardPref = (k, id, v) => { const all = {...(pref()[k] || {})}; if (v === null) delete all[String(id)]; else all[String(id)] = v; const keys = Object.keys(all); keys.slice(0, Math.max(0, keys.length - 200)).forEach(x => delete all[x]); savePref({[k]: all}); };
    const cur = () => { const c = ext.boardsInternals?.current; return c?.isOpen?.() && c.v4a && c.plusA ? c : null; };
    const kiosk = () => document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly');
    const fold = v => String(v ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    const hexOk = v => (/^#[0-9a-f]{3,8}$/i.test(String(v || '')) ? String(v) : '');
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const MM_PT = 72 / 25.4;

    /* ═════ 🛡 qui est vivant ou confidentiel (lu une fois par fiche, gardé pour l'export qui suit) ═════ */
    const known = new Map(); // person_id → {name, years, living, private, portrait}
    function warmPeople(c) {
        const V = c.v4a;
        [...new Set(V.items.filter(i => i.type === 'person' && Number(i.person_id) > 0).map(i => Number(i.person_id)))].forEach(id => {
            if (known.has(id)) return; known.set(id, null);
            Promise.resolve(V.personData(id)).then(d => { if (d) known.set(id, {name: d.name || '', living: d.living === 'living', private: !!d.private, portrait: d.portrait || '', years: yearsOf(d)}); }).catch(() => known.delete(id));
        });
    }
    const yearsOf = d => { const b = d.birth?.year || String(d.birth?.date || '').match(/\d{4}/)?.[0] || '', x = d.death?.year || String(d.death?.date || '').match(/\d{4}/)?.[0] || ''; return b || x ? `${b || '?'} – ${x || (d.living === 'living' ? '' : '?')}`.replace(/ – $/, '') : ''; };
    const concerned = pid => { const p = known.get(Number(pid)); return !!p && (p.living || p.private); };
    const mapPid = it => { const m = /^(person|family):(\d+)$/.exec(String(it.mapSrc || '')); return m ? Number(m[2]) : 0; };
    /** les fiches concernées du tableau : {living, private, ids} */
    function privacyCount(c) {
        const ids = [...new Set(c.v4a.items.filter(i => i.type === 'person' && !c.v4a.hidden(i.id)).map(i => Number(i.person_id)).filter(concerned))];
        return {ids, living: ids.filter(id => known.get(id)?.living).length, private: ids.filter(id => known.get(id)?.private && !known.get(id)?.living).length};
    }
    let exportPriv = null, override = null; // la règle de l'export en cours ; une liste toute prête (une partie du tableau)
    const privRule = () => (kiosk() ? {mode: 'remove', blur: true, cmt: true} : exportPriv);
    /** un élément tel qu'on l'exporte (null : enlevé) */
    function maskItem(it, st, media) {
        if (!st) return it;
        let o = it;
        if (st.cmt && o.cmt) { o = {...o}; delete o.cmt; }
        if (st.cmt && o.type === 'media' && /^(audio)$/.test(String(media?.[o.media_id]?.media_type || '')) || (st.cmt && o.type === 'media' && /\.(mp3|m4a|wav|ogg|webm|flac)$/i.test(String(media?.[o.media_id]?.filename || '')))) return null;
        if (st.mode === 'show') return o;
        const pid = o.type === 'person' ? Number(o.person_id) : ['timeline', 'map'].includes(o.type) ? (Number(o.person_id) || mapPid(o)) : 0;
        if (pid && concerned(pid)) {
            if (st.mode === 'remove') return null;
            if (o.type !== 'person') return {...o, title: '🛡'};
            const p = known.get(pid);
            return {...o, title: st.mode === 'blur' ? '▒▒▒▒▒▒▒▒' : `${o.title || p?.name || ''} 🛡`, pshow: 'years', bpaMasked: st.mode};
        }
        if (st.blur && o.type === 'media') {
            const f = String(media?.[o.media_id]?.filename || '');
            if (f && [...known.values()].some(p => p && (p.living || p.private) && p.portrait === f)) return {id: o.id, type: 'shape', shape: 'rect', fill: '#d9d9d9', stroke: '#999999', text: '🛡', fs: 22, x: o.x, y: o.y, w: o.w, h: o.h, z: o.z};
        }
        return o;
    }
    function applyPrivacy(list, st, media) {
        if (!st) return list;
        const out = list.map(i => maskItem(i, st, media)).filter(Boolean), keep = new Set(out.map(i => i.id));
        return out.filter(i => i.type !== 'line' || ((!i.from || keep.has(i.from)) && (!i.to || keep.has(i.to))));
    }
    /** appelé par la miniature du tableau (heritage-boards.js) : la liste à dessiner */
    function exportList(list) {
        if (override) return override;
        const c = cur(); const st = privRule();
        return st ? applyPrivacy(list, st, c?.plusA.media) : list;
    }

    /* ═════ ✋ 1. les gestes au doigt · 🖊 2. le stylet ═════ */
    const PRESSURE_BRUSHES = new Set(['pen', 'mono', 'pencil', 'marker', 'fountain', 'calligraphy', 'brushstroke', 'chalk', 'pastel']);
    const pressureMode = () => (['none', 'soft', 'strong'].includes(pref().pressure) ? pref().pressure : 'soft');
    const palmOn = () => pref().palm !== false;
    const pFactor = p => { const v = Math.max(0, Math.min(1, Number(p) || 0.5)); return pressureMode() === 'strong' ? 0.3 + 2.7 * v : 0.5 + v; };
    let penSeen = false;
    function bindTouch(c) {
        const V = c.v4a, P = c.plusA, stage = V.stage;
        const pts = new Map(); let g = null, lp = null, lastTap = null, lastTwo = 0, ring = null;
        const clearLp = () => { if (lp) { clearTimeout(lp.t); lp = null; } ring?.remove(); ring = null; };
        const center = () => { const l = [...pts.values()]; return [(l[0].x + l[1].x) / 2, (l[0].y + l[1].y) / 2, Math.hypot(l[0].x - l[1].x, l[0].y - l[1].y)]; };
        const startTwo = () => { const [cx, cy, d] = center(), r = stage.getBoundingClientRect(); g = {two: true, d0: Math.max(10, d), k0: P.view.k, wx: (cx - r.left - P.view.x) / P.view.k, wy: (cy - r.top - P.view.y) / P.view.k, t0: Date.now(), moved: 0, cx, cy}; };
        stage.addEventListener('pointerdown', e => {
            if (e.pointerType === 'pen') { penSeen = true; return; }
            if (e.pointerType !== 'touch') return;
            pts.set(e.pointerId, {x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: Date.now()});
            if (pts.size === 2) { e.preventDefault(); e.stopImmediatePropagation(); clearLp(); P.cancelDrag(); startTwo(); return; }
            if (pts.size > 2) { e.stopImmediatePropagation(); return; }
            // la paume avec un stylet : le doigt déplace la vue, il ne dessine pas
            if (palmOn() && penSeen && P.tool() === 'pen') { e.stopImmediatePropagation(); g = {pan1: true, sx: e.clientX, sy: e.clientY, vx: P.view.x, vy: P.view.y}; return; }
            // ½ s sans bouger : le menu du clic droit (un petit rond bleu montre que l'appui est compté)
            const target = e.target, x = e.clientX, y = e.clientY;
            clearLp();
            const r = stage.getBoundingClientRect(); ring = document.createElement('span'); ring.className = 'bpa-press'; ring.style.left = (x - r.left) + 'px'; ring.style.top = (y - r.top) + 'px'; stage.appendChild(ring);
            lp = {t: setTimeout(() => {
                ring?.remove(); ring = null; lp = null; if (pts.size !== 1) return;
                // le navigateur a peut-être déjà ouvert le menu de l'app (appui long natif) : un seul menu
                if ([...document.querySelectorAll('.ui-actmenu')].some(m => m.getClientRects().length)) return;
                P.cancelDrag();
                target.dispatchEvent(new MouseEvent('contextmenu', {bubbles: true, cancelable: true, clientX: x, clientY: y, button: 2, view: window}));
            }, 500)};
        }, true);
        stage.addEventListener('pointermove', e => {
            if (e.pointerType !== 'touch' || !pts.has(e.pointerId)) return;
            const p = pts.get(e.pointerId); p.x = e.clientX; p.y = e.clientY;
            if (lp && Math.hypot(p.x - p.sx, p.y - p.sy) > 10) clearLp();
            if (g?.two && pts.size >= 2) {
                e.stopImmediatePropagation(); e.preventDefault();
                const [cx, cy, d] = center(), r = stage.getBoundingClientRect(), k = Math.max(0.1, Math.min(4, g.k0 * d / g.d0));
                g.moved = Math.max(g.moved, Math.abs(d - g.d0), Math.hypot(cx - g.cx, cy - g.cy));
                P.view.k = k; P.view.x = cx - r.left - g.wx * k; P.view.y = cy - r.top - g.wy * k; P.applyView(); g.last = [cx, cy];
                return;
            }
            if (g?.pan1) { e.stopImmediatePropagation(); P.view.x = g.vx + e.clientX - g.sx; P.view.y = g.vy + e.clientY - g.sy; P.applyView(); return; }
            if (g?.rest) e.stopImmediatePropagation();
        }, true);
        const up = e => {
            if (e.pointerType !== 'touch' || !pts.has(e.pointerId)) return;
            const p = pts.get(e.pointerId); pts.delete(e.pointerId); clearLp();
            if (g?.two) {
                e.stopImmediatePropagation();
                if (pts.size < 2) {
                    const quick = Date.now() - g.t0 < 300 && g.moved < 12;
                    if (quick) { if (Date.now() - lastTwo < 450) { lastTwo = 0; if (!V.kiosk() && !V.isLocked()) P.undo(); } else lastTwo = Date.now(); }
                    else if (g.last) P.zoomAt(P.view.k, g.last[0], g.last[1]); // la vue est gardée (comme au zoom par la molette)
                    g = pts.size ? {rest: true} : null;
                }
                return;
            }
            if (g?.pan1 || g?.rest) { e.stopImmediatePropagation(); if (g.pan1) P.zoomAt(P.view.k); if (!pts.size) g = null; return; }
            // double tape sur le vide : zoom × 2 (sur un élément, le double tape garde son sens : écrire, ouvrir)
            const tap = Date.now() - p.t < 260 && Math.hypot(p.x - p.sx, p.y - p.sy) < 10;
            if (tap && !e.target.closest?.('[data-bi]')) {
                if (lastTap && Date.now() - lastTap.t < 320 && Math.hypot(lastTap.x - p.x, lastTap.y - p.y) < 30) { lastTap = null; c._bpaDblTap = Date.now(); P.zoomAt(Math.min(4, P.view.k * 2), p.x, p.y); }
                else lastTap = {t: Date.now(), x: p.x, y: p.y};
            } else lastTap = null;
        };
        stage.addEventListener('pointerup', up, true); stage.addEventListener('pointercancel', up, true);
        stage.addEventListener('dblclick', e => { if (Date.now() - (c._bpaDblTap || 0) < 600) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
        // 🖊 la pression : une épaisseur par point du trait (après le dessin de heritage-boards.js, qui ajoute le point)
        stage.addEventListener('pointerdown', e => { if (e.pointerType !== 'pen' || pressureMode() === 'none') return; const d = P.drag; if (d?.kind === 'draw' && PRESSURE_BRUSHES.has(d.d.brush)) d.d.pw = [pFactor(e.pressure)]; });
        stage.addEventListener('pointermove', e => { if (e.pointerType !== 'pen') return; const d = P.drag; if (d?.kind !== 'draw' || !d.d.pw) return; const f = pFactor(e.pressure); while (d.d.pw.length < d.raw.length) d.d.pw.push(Math.round(f * 100) / 100); if (d.d.pw.length > d.raw.length) d.d.pw.length = d.raw.length; });
    }
    /** le contour d'un trait à épaisseur variable (pw : une épaisseur relative par point, adoucie) */
    function pressurePath(it) {
        const pts = it.points || [], n = pts.length, sw = Number(it.sw) || 3, raw = it.pw || [];
        if (n < 2) return '';
        const pw = pts.map((_, i) => { let s = 0, k = 0; for (let j = Math.max(0, i - 2); j <= Math.min(n - 1, i + 2); j++) { s += Number(raw[Math.min(j, raw.length - 1)]) || 1; k++; } return s / k; });
        const L = [], R = [];
        for (let i = 0; i < n; i++) {
            const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len, w = Math.max(0.3, sw * pw[i] / 2);
            L.push([+(pts[i][0] + nx * w).toFixed(1), +(pts[i][1] + ny * w).toFixed(1)]); R.push([+(pts[i][0] - nx * w).toFixed(1), +(pts[i][1] - ny * w).toFixed(1)]);
        }
        const sm = ext.boardsInternals?.smooth || (l => 'M' + l.map(p => p.join(',')).join(' L'));
        return sm(L) + ' L' + sm(R.reverse()).slice(1) + ' Z';
    }
    function pressureSvg(it) {
        const d = pressurePath(it); if (!d) return '';
        const c = hexOk(it.color) || '#111111', pts = it.points, sw = Number(it.sw) || 3, f = i => (Number(it.pw[Math.min(i, it.pw.length - 1)]) || 1) * sw / 2, last = pts.length - 1;
        const op = it.brush === 'marker' ? .9 : it.brush === 'pencil' ? .85 : 1;
        return `<g fill="${c}"${op < 1 ? ` style="opacity:${op}"` : ''}><path d="${d}"/><circle cx="${pts[0][0]}" cy="${pts[0][1]}" r="${f(0).toFixed(1)}"/><circle cx="${pts[last][0]}" cy="${pts[last][1]}" r="${f(last).toFixed(1)}"/></g>`;
    }
    /** le bouton « ✒️ Pression » dans la barre du pinceau */
    function pressureButton(c) {
        const opts = c.v4a.root.querySelector('[data-bd-opts]'); if (!opts) return;
        const paint = () => {
            if (!opts.querySelector('[data-bd-penwidth]') || opts.querySelector('[data-bpa-pressure]')) return;
            const L = {none: i18n('aucune'), soft: i18n('douce'), strong: i18n('forte')};
            opts.insertAdjacentHTML('beforeend', `<button type="button" class="h-bt bpa-pbtn" data-bpa-pressure title="${esc(i18n('Avec un stylet : appuyer plus fort fait un trait plus épais (le doigt garde l’épaisseur choisie)'))}">✒️ ${esc(i18n('Pression : {m}', {m: L[pressureMode()]}))} ▾</button>`);
        };
        new MutationObserver(paint).observe(opts, {childList: true}); paint();
        opts.addEventListener('click', e => {
            const b = e.target.closest('[data-bpa-pressure]'); if (!b) return; e.stopPropagation();
            const m = pressureMode(), set = v => { savePref({pressure: v}); b.remove(); paint(); };
            UI().menuAt?.(b, [{icon: m === 'none' ? '✓' : '✒️', label: i18n('Pression : aucune (épaisseur fixe)'), run: () => set('none')}, {icon: m === 'soft' ? '✓' : '✒️', label: i18n('Pression : douce (× 0,5 à × 1,5)'), run: () => set('soft')},
                {icon: m === 'strong' ? '✓' : '✒️', label: i18n('Pression : forte (× 0,3 à × 3)'), run: () => set('strong')}, '-',
                {icon: palmOn() ? '☑' : '☐', label: i18n('La paume ne dessine pas (stylet seulement)'), run: () => savePref({palm: !palmOn()})}], {title: i18n('🖊 Le stylet')});
        });
    }

    /* ═════ 📱 3. la barre compacte du téléphone ═════ */
    const compactAuto = () => pref().compact !== 'off';
    function bindCompact(c) {
        const V = c.v4a, P = c.plusA, root = V.root;
        const bar = document.createElement('nav'); bar.className = 'bpa-bar'; bar.setAttribute('aria-label', i18n('Outils'));
        const T = [['select', '↖', i18n('Choisir')], ['hand', '✋', i18n('Bouger')], ['text', 'T', i18n('Texte')], ['note', '🗒', i18n('Note')], ['pen', '✍︎', i18n('Dessin')]];
        bar.innerHTML = T.map(([k, ic, l]) => `<button type="button" data-bpa-tool="${k}" aria-label="${esc(l)}"><b>${ic}</b><small>${esc(l)}</small></button>`).join('')
            + `<button type="button" data-bpa-add aria-label="${esc(i18n('Ajouter'))}"><b>＋</b><small>${esc(i18n('Ajouter'))}</small></button><button type="button" data-bpa-more aria-haspopup="menu" aria-label="${esc(i18n('Plus d’outils'))}"><b>⋯</b><small>${esc(i18n('Plus'))}</small></button>`;
        root.appendChild(bar);
        const end = root.querySelector('.h-board-headend');
        end?.insertAdjacentHTML('afterbegin', `<button type="button" class="button small secondary bpa-topmore" data-bpa-topmore aria-haspopup="menu" aria-label="${esc(i18n('Plus'))}" title="${esc(i18n('Plus'))}">⋯</button>`);
        const click = sel => root.querySelector(sel)?.click();
        bar.addEventListener('click', e => {
            const t = e.target.closest('[data-bpa-tool]'); if (t) { P.setTool(t.dataset.bpaTool); return; }
            if (e.target.closest('[data-bpa-add]')) { click('[data-bd-add]'); return; }
            const m = e.target.closest('[data-bpa-more]'); if (!m) return;
            const tool = k => () => P.setTool(k), ro = V.kiosk() || V.isLocked();
            UI().menuAt?.(m, [...(ro ? [] : [{icon: '⬠', label: i18n('Formes'), run: tool('shape')}, {icon: '╱', label: i18n('Trait'), run: tool('line')}, {icon: '➝', label: i18n('Flèche'), run: tool('arrow')}, {icon: '⌫', label: i18n('Gomme'), run: tool('eraser')}, {icon: '▦', label: i18n('Tableur'), run: tool('table')}, '-']),
                {icon: '🗂', label: i18n('Calques'), run: () => click('[data-bd-layers]')}, {icon: '🗺', label: i18n('Mini-carte'), run: () => click('[data-bd-minimap]')}, {icon: '⏱', label: i18n('Séance'), run: () => click('[data-bd-timer]')}, '-',
                {icon: '▶', label: i18n('Présenter'), run: () => click('[data-bd-present]')}, {icon: '⤓', label: i18n('Exporter'), run: () => click('[data-bd-export]')}, {icon: '⚙️', label: i18n('Personnaliser'), run: () => click('[data-bd-prefs]')},
                {icon: '🖥', label: i18n('Barre classique, comme sur un ordinateur'), run: () => { savePref({compact: 'off'}); fit(); toast(i18n('Barre classique : ⋯ → « Barre compacte en bas » pour revenir.')); }}], {title: i18n('Plus d’outils')});
        });
        end?.querySelector('[data-bpa-topmore]')?.addEventListener('click', e => {
            const ro = V.kiosk() || V.isLocked();
            UI().menuAt?.(e.currentTarget, [{icon: '🔍', label: i18n('Chercher dans le tableau'), run: () => click('[data-bd-search]')}, {icon: '⏷', label: i18n('Filtrer'), run: () => click('[data-bpa-filter]')},
                ...(ro ? [] : [{icon: '↷', label: i18n('Rétablir'), run: () => click('[data-bd-redo]')}, {icon: '💾', label: i18n('Enregistrer'), run: () => click('[data-bd-save]')}, {icon: '📸', label: i18n('Instantanés'), run: () => click('[data-bd-snaps]')}]),
                {icon: '⏯', label: i18n('Rejouer la construction'), run: () => click('[data-bpa-replay]')}, {icon: '⛶', label: i18n('Plein écran'), run: () => click('[data-bd-full]')}], {title: i18n('Le tableau')});
        });
        const fit = () => { const on = compactAuto() && root.getBoundingClientRect().width < 600; root.classList.toggle('bpa-compact', on); };
        const ro0 = new ResizeObserver(fit); ro0.observe(root); fit();
        new MutationObserver(() => { const t = V.stage.dataset.tool; bar.querySelectorAll('[data-bpa-tool]').forEach(b => b.classList.toggle('is-on', b.dataset.bpaTool === t)); }).observe(V.stage, {attributes: true, attributeFilter: ['data-tool']});
        c._bpaFit = fit;
    }

    /* ═════ ⏷ 11. filtrer dans un tableau ═════ */
    const STAMPS = [['proved', 'Prouvé'], ['probable', 'Probable'], ['supposed', 'Supposé'], ['refuted', 'Réfuté']];
    const HYPS = [['todo', '❓ À vérifier'], ['ok', '✅'], ['no', '❌']];
    const KINDS = [['person', '👤 fiches'], ['note', '🗒 notes'], ['image', '🖼 images'], ['line', '🧵 fils'], ['frame', '▭ cadres']];
    const kindOf = it => (['media', 'webimage', 'txcrop', 'compare'].includes(it.type) ? 'image' : it.type);
    const emptyF = () => ({stamp: [], hyp: [], kind: [], open: false, color: [], all: false});
    const filterOf = id => ({...emptyF(), ...(boardPref('filters', id) || {})});
    const fCount = f => f.stamp.length + f.hyp.length + f.kind.length + f.color.length + (f.open ? 1 : 0);
    function fMatch(it, f) {
        const tests = [];
        if (f.stamp.length) tests.push(f.stamp.includes(it.stamp));
        if (f.hyp.length) tests.push(f.hyp.includes(it.hyp));
        if (f.kind.length) tests.push(f.kind.includes(kindOf(it)));
        if (f.open) tests.push((it.cmt || []).some(x => !x.done));
        if (f.color.length) tests.push([it.fill, it.color].some(v => v && f.color.includes(String(v).toLowerCase())));
        return f.all ? tests.every(Boolean) : tests.some(Boolean);
    }
    function applyFilter(c) {
        const f = filterOf(c.id), on = fCount(f) > 0, P = c.plusA;
        for (const [id, el] of P.els) { const it = c.v4a.byId(id); el.classList.toggle('bpa-faded', on && !!it && !fMatch(it, f)); }
        const b = c.v4a.root.querySelector('[data-bpa-filter]'); if (b) { b.textContent = on ? `⏷ ${fCount(f)}` : '⏷'; b.classList.toggle('is-on', on); }
    }
    function filterPanel(c, btn) {
        const old = c.v4a.root.querySelector('.bpa-fpop'); if (old) { old.remove(); return; }
        const m = document.createElement('div'); m.className = 'bpa-pop bpa-fpop'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-label', i18n('Filtrer'));
        const colors = [...new Set(c.v4a.items.flatMap(i => [i.fill, i.type === 'note' || i.type === 'shape' ? '' : i.color]).filter(v => /^#[0-9a-f]{6}$/i.test(String(v || ''))).map(v => v.toLowerCase()))].slice(0, 14);
        const chip = (grp, v, l, f) => `<button type="button" class="bpa-chip" data-bpa-f="${grp}" data-v="${esc(v)}" aria-pressed="${f[grp].includes(v)}">${esc(l)}</button>`;
        const paint = () => {
            const f = filterOf(c.id);
            m.innerHTML = `<header><b>${esc(i18n('⏷ Montrer seulement… (le reste pâlit)'))}</b><button type="button" class="icon-button small" data-bpa-fclose aria-label="${esc(i18n('Fermer'))}">×</button></header>
                <div class="bpa-frow"><span>${esc(i18n('Tampon :'))}</span>${STAMPS.map(([k, l]) => chip('stamp', k, i18n(l), f)).join('')}</div>
                <div class="bpa-frow"><span>${esc(i18n('Piste :'))}</span>${HYPS.map(([k, l]) => chip('hyp', k, i18n(l), f)).join('')}</div>
                <div class="bpa-frow"><span>${esc(i18n('Sorte :'))}</span>${KINDS.map(([k, l]) => chip('kind', k, i18n(l), f)).join('')}</div>
                <div class="bpa-frow"><span>${esc(i18n('Autre :'))}</span><button type="button" class="bpa-chip" data-bpa-fopen aria-pressed="${!!f.open}">${esc(i18n('💬 commentaire ouvert'))}</button>${colors.map(v => `<button type="button" class="bpa-chip bpa-sw" data-bpa-f="color" data-v="${v}" aria-pressed="${f.color.includes(v)}" title="${v}" aria-label="${esc(i18n('couleur {c}', {c: v}))}"><i style="background:${v}"></i></button>`).join('')}</div>
                <div class="bpa-frow"><span class="bpa-seg"><button type="button" data-bpa-fall="0" aria-pressed="${!f.all}">${esc(i18n('l’un ou l’autre'))}</button><button type="button" data-bpa-fall="1" aria-pressed="${!!f.all}">${esc(i18n('tous à la fois'))}</button></span><button type="button" class="link-button" data-bpa-fclear>${esc(i18n('✕ Plus de filtre'))}</button></div>`;
        };
        paint();
        m.addEventListener('click', e => {
            const f = filterOf(c.id), b = e.target.closest('button'); if (!b) return;
            if (b.hasAttribute('data-bpa-fclose')) { m.remove(); return; }
            if (b.dataset.bpaF) { const l = f[b.dataset.bpaF], v = b.dataset.v; f[b.dataset.bpaF] = l.includes(v) ? l.filter(x => x !== v) : [...l, v]; }
            else if (b.hasAttribute('data-bpa-fopen')) f.open = !f.open;
            else if (b.dataset.bpaFall) f.all = b.dataset.bpaFall === '1';
            else if (b.hasAttribute('data-bpa-fclear')) Object.assign(f, emptyF());
            else return;
            saveBoardPref('filters', c.id, fCount(f) ? f : null); paint(); applyFilter(c);
        });
        // posé au-dessus du bouton (barre du bas) ; en barre compacte : en bas de l'écran
        const r = btn.getBoundingClientRect(); m.style.position = 'fixed'; m.style.top = 'auto';
        if (r.width) { m.style.bottom = Math.max(8, innerHeight - r.top + 6) + 'px'; m.style.left = Math.max(8, Math.min(r.right, innerWidth - 8) - Math.min(380, innerWidth - 32)) + 'px'; }
        else { m.style.bottom = '76px'; m.style.left = '8px'; }
        m._btn = btn; c.v4a.root.appendChild(m); m.querySelector('button')?.focus();
        setTimeout(() => document.addEventListener('pointerdown', function off(ev) { if (!m.isConnected) { document.removeEventListener('pointerdown', off, true); return; } if (!m.contains(ev.target) && !btn.contains(ev.target)) { m.remove(); document.removeEventListener('pointerdown', off, true); } }, true), 0);
    }

    /* ═════ 🎯 21. travailler dans un cadre ═════ */
    let focus = null; // {root, id, known}
    function focusFrame(c, frame) {
        exitFocus(); const V = c.v4a;
        focus = {root: V.root, id: frame.id, known: new Set(V.items.map(i => i.id))};
        V.setSel([]); V.root.classList.add('bpa-focus');
        const bar = document.createElement('div'); bar.className = 'bpa-focusbar'; bar.innerHTML = `<span>🎯 ${esc(i18n('Focus : {t}', {t: frame.title || i18n('Cadre')}))}</span><button type="button" class="button small secondary" data-bpa-unfocus>${esc(i18n('× Sortir du focus'))}</button>`;
        bar.addEventListener('pointerdown', e => e.stopPropagation()); bar.querySelector('[data-bpa-unfocus]').addEventListener('click', () => exitFocus());
        V.stage.appendChild(bar); focus.bar = bar;
        V.render(); V.focusOn([frame], 4);
    }
    function exitFocus() {
        if (!focus) return; const f = focus; focus = null; f.bar?.remove(); f.root.classList.remove('bpa-focus');
        f.root.querySelectorAll('.bpa-dim').forEach(el => el.classList.remove('bpa-dim'));
    }
    function applyFocus(c) {
        if (!focus || focus.root !== c.v4a.root) return;
        const V = c.v4a, P = c.plusA, fr = V.byId(focus.id); if (!fr) { exitFocus(); return; }
        const fh = fr.collapsed ? (fr.fh || fr.h) : fr.h;
        // ce qu'on ajoute pendant le focus va dans le cadre
        const fresh = V.items.filter(i => !focus.known.has(i.id)); fresh.forEach(i => focus.known.add(i.id));
        const out = fresh.filter(i => i.type !== 'line' && !(i.x >= fr.x && i.y >= fr.y && i.x + i.w <= fr.x + fr.w && i.y + i.h <= fr.y + fh));
        if (out.length && !V.kiosk() && !V.isLocked()) {
            out.forEach((i, k) => { i.w = Math.min(i.w, Math.max(40, fr.w - 40)); i.h = Math.min(i.h, Math.max(30, fh - 70)); i.x = Math.round(fr.x + 20 + (k * 24) % Math.max(1, fr.w - i.w - 40)); i.y = Math.round(fr.y + 50 + (k * 24) % Math.max(1, fh - i.h - 60)); });
            setTimeout(() => { V.render(); V.commit(); }, 0); return;
        }
        const inside = new Set([fr.id, ...P.framed(fr).map(i => i.id)]);
        V.items.forEach(i => { if (i.type === 'line' && (inside.has(i.from) || inside.has(i.to))) inside.add(i.id); });
        for (const [id, el] of P.els) el.classList.toggle('bpa-dim', !inside.has(id));
        const s = V.sel(); if (s.some(id => !inside.has(id))) c.select(s.filter(id => inside.has(id)));
    }

    /* ═════ ⏱ 18. la séance réglable (le minuteur reste celui de heritage-boards.js : un clic lance, un clic pendant = ⏸ / ⏹ / ＋ 5 min) ═════ */
    const tmLast = () => Math.max(5, Math.min(90, Math.round(Number(pref().timerMin) || 25)));
    function beep() {
        try { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; const ac = new AC(), o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = 880; g.gain.setValueAtTime(0.0001, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.25, ac.currentTime + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.6); o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + 0.65); setTimeout(() => ac.close?.(), 900); } catch (_) { /* pas de son */ }
    }
    const timerMinutes = () => tmLast();
    const timerEnd = () => { if (pref().timerSound !== false) beep(); };
    const timerRows = () => [['plus5', '＋ ' + i18n('5 minutes de plus')], ['bpa-dur', i18n('⏱ Une autre durée…')]];
    const timerPick = (k, btn) => { if (k === 'bpa-dur') timerSetup(btn); };
    /** clic droit sur ⏱ (ou « ⏱ Une autre durée… » pendant la séance) : la durée (5 à 90 min, la dernière gardée) et le petit son, puis ▶ Commencer */
    function timerSetup(btn) {
        const c = cur(); if (!c) return;
        const old = c.v4a.root.querySelector('.bpa-tpop'); if (old) { old.remove(); return; }
        const m = document.createElement('div'); m.className = 'bpa-pop bpa-tpop'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-label', i18n('Minuteur de séance'));
        let min = tmLast();
        m.innerHTML = `<header><b>${esc(i18n('⏱ Une séance de…'))}</b><button type="button" class="icon-button small" data-bpa-tclose aria-label="${esc(i18n('Fermer'))}">×</button></header>
            <div class="bpa-frow">${[5, 15, 25, 45, 60, 90].map(v => `<button type="button" class="bpa-chip" data-bpa-tmin="${v}" aria-pressed="${v === min}">${esc(i18n('{n} min', {n: v}))}</button>`).join('')}</div><div data-bpa-trange></div>
            <label class="checkbox-line"><input type="checkbox" data-bpa-tsound${pref().timerSound === false ? '' : ' checked'}> ${esc(i18n('Un petit son à la fin'))}</label>
            <button type="button" class="button small" data-bpa-tgo>${esc(i18n('▶ Commencer'))}</button>`;
        const rf = UI().rangeField ? UI().rangeField({label: i18n('Durée'), min: 5, max: 90, step: 5, value: min, unit: 'min', default: 25}) : null;
        if (rf) m.querySelector('[data-bpa-trange]').appendChild(rf);
        const keep = () => { savePref({timerMin: min, timerSound: m.querySelector('[data-bpa-tsound]').checked}); if (!c.plusA.timerOn()) c.plusA.timerShow(); };
        const setMin = v => { min = Math.max(5, Math.min(90, Math.round(Number(v) || 25))); m.querySelectorAll('[data-bpa-tmin]').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.bpaTmin) === min))); if (rf && Number(rf.input.value) !== min) { rf.input.value = String(min); rf.input.dispatchEvent(new Event('input', {bubbles: true})); } keep(); };
        rf?.input.addEventListener('input', () => { if (Number(rf.input.value) !== min) setMin(rf.input.value); });
        m.addEventListener('change', e => { if (e.target.matches('[data-bpa-tsound]')) keep(); });
        m.addEventListener('click', e => {
            const b = e.target.closest('button'); if (!b) return;
            if (b.hasAttribute('data-bpa-tclose')) { m.remove(); return; }
            if (b.dataset.bpaTmin) { setMin(b.dataset.bpaTmin); return; }
            if (b.hasAttribute('data-bpa-tgo')) { keep(); m.remove(); c.plusA.timerStart(min); }
        });
        (btn.closest('.h-bd-menuwrap') || btn.parentElement).appendChild(m); m.querySelector('[data-bpa-tgo]').focus();
        setTimeout(() => document.addEventListener('pointerdown', function off(ev) { if (!m.isConnected) { document.removeEventListener('pointerdown', off, true); return; } if (!m.contains(ev.target) && !btn.contains(ev.target) && !ev.target.closest?.('.ui-numbox, .ui-range')) { m.remove(); document.removeEventListener('pointerdown', off, true); } }, true), 0);
    }

    /* ═════ 💬 19. un prénom sur les commentaires ═════ */
    function commentsOpened(d) {
        const box = d.querySelector('.h-bd-cmtnew'); if (!box || box.querySelector('[data-bpa-by]')) return;
        box.insertAdjacentHTML('afterbegin', `<label class="bpa-by">${esc(i18n('Écrire en tant que'))} <input type="text" data-bpa-by maxlength="40" value="${esc(pref().author || '')}" placeholder="${esc(i18n('ton prénom (facultatif)'))}" autocomplete="given-name"> <small class="muted">${esc(i18n('gardé sur cet ordinateur'))}</small></label>`);
        const inp = box.querySelector('[data-bpa-by]');
        inp.addEventListener('change', () => savePref({author: inp.value.trim().slice(0, 40)}));
        if (!pref().author && !pref().authorAsked) { savePref({authorAsked: true}); setTimeout(() => inp.focus(), 60); }
    }
    const commentBy = d => { const v = String(d?.querySelector?.('[data-bpa-by]')?.value ?? pref().author ?? '').replace(/[<>\u0000-\u001f]/g, '').trim().slice(0, 40); if (v !== (pref().author || '')) savePref({author: v}); return v; };

    /* ═════ ⏯ 20. rejouer la construction ═════ */
    let replay = null; // {root, orig, frames, at, timer, speed, el}
    const holdSave = root => !!replay && (!root || replay.root === root);
    async function startReplay(c) {
        if (replay) return;
        const V = c.v4a, P = c.plusA;
        try { await P.saveNow(); } catch (_) { /* déjà enregistré */ }
        let h; try { h = await A().api('boards_plus_a', {op: 'history', id: c.id}); } catch (e) { toast(e.message, 'error'); return; }
        if (!h?.base || !(h.steps || []).length) { toast(i18n('Pas encore d’historique à rejouer : il se remplit à chaque changement (les {n} derniers jours sont gardés).', {n: h?.days || 90})); return; }
        if (!cur() || cur() !== c) return;
        const frames = []; let map = new Map((h.base.items || []).map(i => [i.id, i]));
        frames.push({at: h.base.at, items: [...map.values()]});
        for (const s of h.steps) { map = new Map(map); [...(s.add || []), ...(s.chg || [])].forEach(i => map.set(i.id, i)); (s.del || []).forEach(id => map.delete(id)); frames.push({at: s.at, items: [...map.values()], n: (s.add || []).length + (s.chg || []).length + (s.del || []).length}); }
        exitFocus();
        replay = {root: V.root, c, orig: V.items, frames, at: 0, timer: 0, speed: 10};
        V.setSel([]);
        const el = document.createElement('div'); el.className = 'bpa-replay'; replay.el = el;
        const ro = V.kiosk() || V.isLocked();
        el.innerHTML = `<header class="bpa-rhead"><b>⏯ ${esc(i18n('Rejouer : {t}', {t: P.title()}))}</b><button type="button" class="button small secondary" data-bpa-rclose>${esc(i18n('× Fermer'))}</button></header><div class="bpa-rshield"></div>
            <footer class="bpa-rbar"><div class="bpa-rinfo" data-bpa-rinfo aria-live="polite"></div><input type="range" min="0" max="${frames.length - 1}" value="0" data-bpa-rpos aria-label="${esc(i18n('Moment'))}"><div class="bpa-rdates"><small>${esc(fmtAt(frames[0].at))}</small><small>${esc(fmtAt(frames[frames.length - 1].at))}</small></div>
            <div class="bpa-rbtns"><button type="button" class="button small secondary" data-bpa-rgo="first" aria-label="${esc(i18n('Au début'))}">⏮</button><button type="button" class="button small" data-bpa-rplay aria-label="${esc(i18n('Lecture ou pause'))}">▶</button><button type="button" class="button small secondary" data-bpa-rgo="last" aria-label="${esc(i18n('À la fin'))}">⏭</button>
            <span class="bpa-seg">${[2, 10, 50].map(v => `<button type="button" data-bpa-rspeed="${v}" aria-pressed="${v === 10}">× ${v}</button>`).join('')}</span>${ro ? '' : `<button type="button" class="button small secondary" data-bpa-rsnap>${esc(i18n('📸 Garder cet état'))}</button>`}</div></footer>`;
        V.stage.appendChild(el);
        const show = i => {
            if (!replay) return; replay.at = Math.max(0, Math.min(frames.length - 1, i));
            P.setItems(frames[replay.at].items.map(x => JSON.parse(JSON.stringify(x)))); V.render();
            el.querySelector('[data-bpa-rpos]').value = String(replay.at);
            el.querySelector('[data-bpa-rinfo]').textContent = i18n('{d} · {a} / {n} changements', {d: fmtAt(frames[replay.at].at), a: replay.at, n: frames.length - 1});
        };
        const pause = () => { clearInterval(replay?.timer); if (replay) replay.timer = 0; el.querySelector('[data-bpa-rplay]').textContent = '▶'; };
        const play = () => { if (!replay) return; if (replay.at >= frames.length - 1) show(0); clearInterval(replay.timer); replay.timer = setInterval(() => { if (!replay || !replay.root.isConnected) return stopReplay(); if (replay.at >= frames.length - 1) return pause(); show(replay.at + 1); }, Math.max(20, 1000 / replay.speed)); el.querySelector('[data-bpa-rplay]').textContent = '⏸'; };
        replay.pause = pause; replay.play = play;
        el.addEventListener('pointerdown', e => e.stopPropagation()); el.addEventListener('wheel', e => e.stopPropagation(), {passive: true});
        el.addEventListener('input', e => { if (e.target.matches('[data-bpa-rpos]')) { pause(); show(Number(e.target.value)); } });
        el.addEventListener('click', async e => {
            const b = e.target.closest('button'); if (!b) return;
            if (b.hasAttribute('data-bpa-rclose')) return stopReplay();
            if (b.dataset.bpaRgo) { pause(); show(b.dataset.bpaRgo === 'first' ? 0 : frames.length - 1); return; }
            if (b.hasAttribute('data-bpa-rplay')) { if (replay.timer) pause(); else play(); return; }
            if (b.dataset.bpaRspeed) { replay.speed = Number(b.dataset.bpaRspeed); el.querySelectorAll('[data-bpa-rspeed]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); if (replay.timer) play(); return; }
            if (b.hasAttribute('data-bpa-rsnap')) {
                if (kiosk()) return; b.disabled = true;
                try {
                    const r = await A().api('boards_plus_a', {}, {method: 'POST', body: {op: 'snapshot', board_id: c.id, label: i18n('Rejeu : état du {d}', {d: fmtAt(frames[replay.at].at)}), items: frames[replay.at].items}}), id = (r.result || r).id;
                    A().undoToast?.(i18n('📸 Cet état est gardé dans les instantanés.'), {undo: async () => { await A().api('delete_board_snapshot', {}, {method: 'POST', body: {id}}); }});
                } catch (err) { toast(err.message, 'error'); } finally { b.disabled = false; }
            }
        });
        replay.key = e => { if (document.querySelector('dialog[open]')) return; if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); stopReplay(); return; } if (e.key === ' ' && !e.target.closest?.('button, input')) { e.preventDefault(); e.stopImmediatePropagation(); if (replay.timer) pause(); else play(); return; } if (!e.target.closest?.('.bpa-replay')) e.stopImmediatePropagation(); }; // les touches du tableau attendent la fin du rejeu
        P.fitAll(); show(0); el.querySelector('[data-bpa-rplay]').focus();
    }
    function stopReplay() {
        if (!replay) return; const r = replay; replay = null; clearInterval(r.timer); r.el?.remove();
        if (r.root.isConnected && r.c.plusA) { r.c.plusA.setItems(r.orig); r.c.v4a.render(); }
    }
    const fmtAt = at => { const d = new Date(String(at || '').replace(' ', 'T') + 'Z'); return isNaN(d) ? String(at || '') : d.toLocaleString(document.documentElement.lang || 'fr', {day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'}); };

    /* ═════ 🖼 une partie du tableau en image (pour les pages, l'affiche, la mise en page) ═════ */
    const visible = c => c.v4a.items.filter(i => !c.plusA.hiddenIds().has(i.id));
    const hits = (i, r) => i.x < r.x + r.w && i.x + i.w > r.x && i.y < r.y + r.h && i.y + i.h > r.y;
    const loadImg = url => new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = url; });
    /** la région r du tableau (coordonnées du tableau), en canevas de largeur ≤ maxPx ; keep(it) : ce qu'on dessine */
    async function regionCanvas(c, r, maxPx, keep = () => true) {
        const P = c.plusA, st = privRule();
        const list = applyPrivacy(visible(c).filter(i => hits(i, r) && keep(i)), st, P.media);
        const anchors = [{id: 'bpa-a1', type: 'text', text: '', x: r.x, y: r.y, w: 1, h: 1, z: -1e9}, {id: 'bpa-a2', type: 'text', text: '', x: r.x + r.w - 1, y: r.y + r.h - 1, w: 1, h: 1, z: -1e9}];
        const all = [...list, ...anchors], bb = P.bbox(all);
        const k = Math.max(0.02, Math.min(maxPx / Math.max(1, r.w), maxPx / Math.max(1, r.h), Math.sqrt(9e6 / Math.max(1, (bb.w + 80) * (bb.h + 80))), 15000 / (bb.w + 80), 15000 / (bb.h + 80)));
        override = all; let pr; try { pr = P.thumbnail(0, 0, k, 'image/png'); } finally { override = null; }
        const url = await pr; const im = url ? await loadImg(url) : null;
        const cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(r.w * k)); cv.height = Math.max(1, Math.round(r.h * k));
        const x = cv.getContext('2d'); x.fillStyle = '#ffffff'; x.fillRect(0, 0, cv.width, cv.height);
        if (im) x.drawImage(im, (r.x - bb.x + 40) * k, (r.y - bb.y + 40) * k, r.w * k, r.h * k, 0, 0, cv.width, cv.height);
        return {canvas: cv, k, list};
    }
    /** le nom montré d'un élément (pour le texte cherchable du PDF, le SVG, la mise en page) — jamais un numéro */
    function labelOf(c, it) {
        if (it.type === 'person') { const p = known.get(Number(it.person_id)); return String(it.title || p?.name || c.v4a.root.querySelector(`[data-bi="${CSS.escape(it.id)}"] .h-bi-pinfo strong`)?.textContent || '').trim(); }
        return String(it.text || it.title || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    }
    const regionsOf = (c, by) => {
        if (by === 'step') return (c.plusA.steps() || []).map(s => ({name: s.name, x: s.x, y: s.y, w: s.w, h: s.h}));
        return visible(c).filter(i => i.type === 'frame').sort((a, b) => a.y - b.y || a.x - b.x).map(f => ({name: f.title || i18n('Cadre'), x: f.x - 20, y: f.y - 20, w: f.w + 40, h: (f.collapsed ? (f.fh || f.h) : f.h) + 40, frame: f}));
    };
    const wholeRect = c => { const bb = c.plusA.bbox(applyPrivacy(visible(c), privRule(), c.plusA.media)) || {x: 0, y: 0, w: 800, h: 600}; return {x: bb.x - 30, y: bb.y - 30, w: bb.w + 60, h: bb.h + 60}; };

    /* ═════ 📄 un PDF de plusieurs pages (images + texte cherchable invisible) ═════ */
    const WIN = {0x20ac: 0x80, 0x201a: 0x82, 0x192: 0x83, 0x201e: 0x84, 0x2026: 0x85, 0x2020: 0x86, 0x2021: 0x87, 0x2c6: 0x88, 0x2030: 0x89, 0x160: 0x8a, 0x2039: 0x8b, 0x152: 0x8c, 0x17d: 0x8e, 0x2018: 0x91, 0x2019: 0x92, 0x201c: 0x93, 0x201d: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97, 0x2dc: 0x98, 0x2122: 0x99, 0x161: 0x9a, 0x203a: 0x9b, 0x153: 0x9c, 0x17e: 0x9e, 0x178: 0x9f};
    /** un texte en chaîne PDF (WinAnsi, en ASCII : les autres signes deviennent « ? ») */
    function pdfStr(s) {
        let out = '(';
        for (const ch of String(s)) { const u = ch.codePointAt(0); let b = u < 0x80 ? u : (u >= 0xa0 && u <= 0xff ? u : WIN[u] || 0x3f); if (b < 0x20) b = 0x20;
            out += b === 0x28 || b === 0x29 || b === 0x5c ? '\\' + String.fromCharCode(b) : b > 0x7e ? '\\' + b.toString(8).padStart(3, '0') : String.fromCharCode(b); }
        return out + ')';
    }
    /** pages : [{W, H (points), jpeg (data URL), iw, ih, texts: [{x, y, size, s}]}] → Blob PDF */
    function buildPdf(pages, title) {
        const enc = new TextEncoder(), parts = [], offs = []; let len = 0;
        const push = x => { const u = typeof x === 'string' ? enc.encode(x) : x; parts.push(u); len += u.length; };
        const obj = (n, body) => { offs[n] = len; push(`${n} 0 obj\n`); body(); push('\nendobj\n'); };
        const N = pages.length, pageObj = i => 4 + i * 3, total = 4 + N * 3;
        push('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n');
        obj(1, () => push('<< /Type /Catalog /Pages 2 0 R >>'));
        obj(2, () => push(`<< /Type /Pages /Kids [${pages.map((_, i) => `${pageObj(i)} 0 R`).join(' ')}] /Count ${N} >>`));
        obj(3, () => push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'));
        pages.forEach((p, i) => {
            const n = pageObj(i), bin = atob(p.jpeg.split(',')[1]), img = new Uint8Array(bin.length); for (let j = 0; j < bin.length; j++) img[j] = bin.charCodeAt(j);
            const txt = (p.texts || []).filter(t => t.s && String(t.s).trim()).map(t => `BT 3 Tr /F1 ${Math.max(1, t.size).toFixed(1)} Tf ${t.x.toFixed(1)} ${t.y.toFixed(1)} Td ${pdfStr(String(t.s).slice(0, 400))} Tj ET`).join('\n');
            const content = `q ${p.W.toFixed(2)} 0 0 ${p.H.toFixed(2)} 0 0 cm /Im0 Do Q\n${txt}`;
            obj(n, () => push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${p.W.toFixed(2)} ${p.H.toFixed(2)}] /Resources << /XObject << /Im0 ${n + 1} 0 R >> /Font << /F1 3 0 R >> >> /Contents ${n + 2} 0 R >>`));
            obj(n + 1, () => { push(`<< /Type /XObject /Subtype /Image /Width ${p.iw} /Height ${p.ih} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.length} >>\nstream\n`); push(img); push('\nendstream'); });
            const cb = enc.encode(content);
            obj(n + 2, () => { push(`<< /Length ${cb.length} >>\nstream\n`); push(cb); push('\nendstream'); });
        });
        obj(total, () => push(`<< /Title ${pdfStr(title || 'Tableau')} /Producer (LCNDA) >>`));
        const xref = len;
        push(`xref\n0 ${total + 1}\n0000000000 65535 f \n${Array.from({length: total}, (_, k) => String(offs[k + 1]).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${total + 1} /Root 1 0 R /Info ${total} 0 R >>\nstartxref\n${xref}\n%%EOF`);
        return new Blob(parts, {type: 'application/pdf'});
    }
    const download = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); };
    const PAPER = {A4: [210, 297], A3: [297, 420]};
    /** une page : un canevas au papier choisi (dpi), et sa conversion en page PDF */
    function pageCanvas(wmm, hmm, dpi) { const cv = document.createElement('canvas'); cv.width = Math.round(wmm / 25.4 * dpi); cv.height = Math.round(hmm / 25.4 * dpi); const x = cv.getContext('2d'); x.fillStyle = '#ffffff'; x.fillRect(0, 0, cv.width, cv.height); return {cv, x, px: dpi / 25.4}; }
    const toPage = (cv, wmm, hmm, texts) => ({W: wmm * MM_PT, H: hmm * MM_PT, jpeg: cv.toDataURL('image/jpeg', 0.88), iw: cv.width, ih: cv.height, texts});
    const fontOf = px => `${Math.round(px)}px system-ui, "Segoe UI", sans-serif`;
    function wrapText(x, s, maxW) { const out = []; String(s).split('\n').forEach(par => { let line = ''; par.split(/\s+/).forEach(w => { const t = line ? line + ' ' + w : w; if (x.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t; }); out.push(line); }); return out; }

    /* ═════ 📚 6. le PDF en pages ═════ */
    async function exportPages(c, o) {
        const by = o.fields.pp_by === 'step' ? 'step' : 'frame', paper = PAPER[o.fields.pp_paper] || PAPER.A4, land = o.fields.pp_orient !== 'portrait';
        const [W, H] = land ? [paper[1], paper[0]] : paper, dpi = 110, M = 12;
        const regions = regionsOf(c, by);
        if (!regions.length) throw new Error(by === 'step' ? i18n('Ce tableau n’a pas encore d’étape de présentation.') : i18n('Ce tableau n’a pas encore de cadre.'));
        const pages = [], title = c.plusA.title(), toc = o.checks.pp_toc !== false, first = toc ? 2 : 1;
        const pageOf = async (r, name, n) => {
            const pg = pageCanvas(W, H, dpi), px = pg.px, x = pg.x, texts = [];
            x.fillStyle = '#111111'; x.font = `bold ${fontOf(6 * px)}`; x.textBaseline = 'top'; x.fillText(String(name).slice(0, 90), M * px, M * px, (W - 2 * M) * px);
            texts.push({x: M * MM_PT, y: (H - M - 6) * MM_PT, size: 6 * MM_PT * 0.9, s: name});
            const cmts = o.checks.pp_cmt ? visible(c).filter(i => hits(i, r) && (i.cmt || []).some(x0 => !x0.done)).flatMap(i => i.cmt.filter(x0 => !x0.done).map(x0 => `💬 ${labelOf(c, i).slice(0, 40)} — ${x0.by ? x0.by + ' · ' : ''}${x0.w ? x0.w + ' : ' : ''}${x0.t}`)).slice(0, 12) : [];
            const foot = cmts.length ? Math.min(60, 6 + cmts.length * 5) : 0, top = M + 10, availW = W - 2 * M, availH = H - top - M - 6 - foot;
            const s = Math.min(availW / r.w, availH / r.h), dw = r.w * s, dh = r.h * s, ox = M + (availW - dw) / 2, oy = top + (availH - dh) / 2;
            const {canvas} = await regionCanvas(c, r, Math.min(3000, dw * px * 1.6));
            x.drawImage(canvas, ox * px, oy * px, dw * px, dh * px); x.strokeStyle = '#111111'; x.lineWidth = 1; x.strokeRect(ox * px, oy * px, dw * px, dh * px);
            visible(c).filter(i => hits(i, r) && ['note', 'text', 'person', 'frame', 'shape', 'tag', 'line'].includes(i.type)).forEach(i => {
                const t = maskItem(i, privRule(), c.plusA.media); if (!t) return; const s0 = labelOf(c, t); if (!s0) return;
                const fs = Math.max(4, (i.fs || 14) * s * 0.75) * MM_PT;
                texts.push({x: (ox + (i.x - r.x) * s) * MM_PT, y: (H - oy - (i.y - r.y) * s) * MM_PT - fs, size: fs, s: s0});
            });
            if (cmts.length) { x.font = fontOf(3.2 * px); x.fillStyle = '#333333'; cmts.forEach((t, k) => { x.fillText(t.slice(0, 140), M * px, (H - M - 6 - foot + 4 + k * 5) * px, availW * px); texts.push({x: M * MM_PT, y: (M + 6 + foot - 4 - k * 5 - 3) * MM_PT, size: 9, s: t}); }); }
            x.font = fontOf(3.4 * px); x.fillStyle = '#555555'; x.textAlign = 'right'; x.fillText(i18n('page {n}', {n}), (W - M) * px, (H - M - 3) * px); x.textAlign = 'left';
            return toPage(pg.cv, W, H, texts);
        };
        for (let k = 0; k < regions.length; k++) pages.push(await pageOf(regions[k], `${k + 1} · ${regions[k].name}`, first + k));
        if (o.checks.pp_all !== false) pages.push(await pageOf(wholeRect(c), i18n('Tout le tableau'), first + regions.length));
        if (toc) {
            const pg = pageCanvas(W, H, dpi), px = pg.px, x = pg.x, texts = [];
            x.fillStyle = '#111111'; x.textBaseline = 'top'; x.font = `bold ${fontOf(8 * px)}`; x.fillText(title.slice(0, 80), M * px, M * px, (W - 2 * M) * px);
            x.font = `bold ${fontOf(6 * px)}`; x.fillText(i18n('Sommaire'), M * px, (M + 14) * px);
            texts.push({x: M * MM_PT, y: (H - M - 8) * MM_PT, size: 20, s: title}, {x: M * MM_PT, y: (H - M - 20) * MM_PT, size: 16, s: i18n('Sommaire')});
            const rows = [...regions.map((r, k) => [`${k + 1}  ${r.name}`, first + k]), ...(o.checks.pp_all !== false ? [[i18n('Tout le tableau, réduit'), first + regions.length]] : [])];
            x.font = fontOf(4.6 * px);
            rows.slice(0, 40).forEach(([t, n], k) => {
                const y = M + 26 + k * 7.5; x.fillStyle = '#111111'; x.textAlign = 'left'; x.fillText(String(t).slice(0, 80), M * px, y * px, (W - 2 * M - 20) * px);
                x.textAlign = 'right'; x.fillText(String(n), (W - M) * px, y * px); x.textAlign = 'left';
                x.strokeStyle = '#bbbbbb'; x.setLineDash([2, 4]); x.beginPath(); x.moveTo((M + Math.min(W - 2 * M - 30, x.measureText(String(t)).width / px + 3)) * px, (y + 3.6) * px); x.lineTo((W - M - 8) * px, (y + 3.6) * px); x.stroke(); x.setLineDash([]);
                texts.push({x: M * MM_PT, y: (H - y - 4) * MM_PT, size: 12, s: `${t} ...... ${n}`});
            });
            x.font = fontOf(3.4 * px); x.fillStyle = '#555555'; x.textAlign = 'right'; x.fillText(i18n('page {n}', {n: 1}), (W - M) * px, (H - M - 3) * px); x.textAlign = 'left';
            pages.unshift(toPage(pg.cv, W, H, texts));
        }
        download(buildPdf(pages, title), o.filename);
        return pages.length;
    }

    /* ═════ 🧱 7. l'affiche géante en feuilles A4 ═════ */
    const posterSize = (c, n, ov) => {
        const r = wholeRect(c), land = r.w > r.h, [pw, ph] = land ? [277, 190] : [190, 277], W = n * pw - (n - 1) * ov, H = n * ph - (n - 1) * ov, s = Math.min(W / r.w, H / r.h);
        return {r, land, pw, ph, W, H, s, cm: [Math.round(r.w * s / 10 + 2), Math.round(r.h * s / 10 + 2)]};
    };
    async function exportPoster(c, o) {
        const n = Math.max(2, Math.min(6, Number(o.fields.po_grid) || 3)), ov = Math.max(0, Math.min(30, Number(o.fields.po_overlap) || 0)), marks = o.checks.po_marks !== false, plan = o.checks.po_plan !== false, skip = !!o.checks.po_skip;
        const g = posterSize(c, n, ov), {r, land, pw, ph, s} = g, [SW, SH] = land ? [297, 210] : [210, 297], M = 10, dpi = 100;
        const img = await regionCanvas(c, r, Math.min(15000, Math.max(pw, ph) * n * 6)); // ~150 ppp au plus
        const kpm = img.canvas.width / (r.w * s); // points de l'image par mm de l'affiche
        const row = i => String.fromCharCode(65 + i), name = (i, j) => `${row(i)}${j + 1}`, pages = [];
        const vis = visible(c);
        const tileRect = (i, j) => ({x: r.x + j * (pw - ov) / s, y: r.y + i * (ph - ov) / s, w: pw / s, h: ph / s});
        const empty = (i, j) => !vis.some(it => hits(it, tileRect(i, j)));
        if (plan) {
            const pg = pageCanvas(SW, SH, dpi), px = pg.px, x = pg.x;
            x.fillStyle = '#111111'; x.textBaseline = 'top'; x.font = `bold ${fontOf(7 * px)}`; x.fillText(i18n('Plan d’assemblage'), M * px, M * px);
            x.font = fontOf(4 * px); x.fillText(i18n('{n} feuilles, affiche d’environ {w} × {h} cm une fois assemblée · recouvrement {o} mm', {n: n * n, w: g.cm[0], h: g.cm[1], o: ov}), M * px, (M + 10) * px, (SW - 2 * M) * px);
            const top = M + 20, aw = SW - 2 * M, ah = SH - top - M - 8, k2 = Math.min(aw / g.W, ah / g.H), ox = M + (aw - g.W * k2) / 2, oy = top;
            x.drawImage(img.canvas, ox * px, oy * px, r.w * s * k2 * px, r.h * s * k2 * px);
            for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
                const tx = ox + j * (pw - ov) * k2, ty = oy + i * (ph - ov) * k2;
                x.strokeStyle = '#2a7de1'; x.lineWidth = 1.5; x.setLineDash([6, 4]); x.strokeRect(tx * px, ty * px, pw * k2 * px, ph * k2 * px); x.setLineDash([]);
                x.fillStyle = skip && empty(i, j) ? '#999999' : '#d0021b'; x.font = `bold ${fontOf(6 * px)}`; x.fillText(name(i, j), (tx + 2) * px, (ty + 2) * px);
            }
            x.fillStyle = '#555555'; x.font = fontOf(3.4 * px); x.fillText(i18n('pointillés bleus : où les feuilles se rejoignent'), M * px, (SH - M - 5) * px);
            pages.push(toPage(pg.cv, SW, SH, [{x: M * MM_PT, y: (SH - M - 7) * MM_PT, size: 20, s: i18n('Plan d’assemblage')}]));
        }
        for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
            if (skip && empty(i, j)) continue;
            const pg = pageCanvas(SW, SH, dpi), px = pg.px, x = pg.x, sx = j * (pw - ov) * kpm, sy = i * (ph - ov) * kpm;
            const sw0 = Math.max(0, Math.min(pw * kpm, img.canvas.width - sx)), sh0 = Math.max(0, Math.min(ph * kpm, img.canvas.height - sy));
            if (sw0 > 0 && sh0 > 0) x.drawImage(img.canvas, sx, sy, sw0, sh0, M * px, M * px, sw0 / kpm * px, sh0 / kpm * px);
            if (marks) {
                x.strokeStyle = '#111111'; x.lineWidth = 1; const L = 6 * px, X0 = M * px, Y0 = M * px, X1 = (M + pw) * px, Y1 = (M + ph) * px;
                [[X0, Y0], [X1, Y0], [X0, Y1], [X1, Y1]].forEach(([a, b]) => { x.beginPath(); x.moveTo(a - L, b); x.lineTo(a - 2, b); x.moveTo(a + 2, b); x.lineTo(a + L, b); x.moveTo(a, b - L); x.lineTo(a, b - 2); x.moveTo(a, b + 2); x.lineTo(a, b + L); x.stroke(); });
                x.strokeStyle = '#2a7de1'; x.setLineDash([5, 4]); x.lineWidth = 1.5;
                if (j < n - 1 && ov) { x.strokeRect((M + pw - ov) * px, Y0, ov * px, ph * px); }
                if (i < n - 1 && ov) { x.strokeRect(X0, (M + ph - ov) * px, pw * px, ov * px); }
                x.setLineDash([]);
                x.fillStyle = '#2a7de1'; x.font = fontOf(3 * px);
                if (j < n - 1 && ov) { x.save(); x.translate((M + pw - ov / 2) * px, (M + ph / 2) * px); x.rotate(-Math.PI / 2); x.textAlign = 'center'; x.fillText(i18n('coller ici · {o} mm', {o: ov}), 0, 0); x.restore(); }
                x.fillStyle = '#d0021b'; x.font = `bold ${fontOf(7 * px)}`; x.textBaseline = 'top'; x.fillText(name(i, j), (M + 2) * px, (M + 2) * px);
                const nb = [j > 0 ? `← ${name(i, j - 1)}` : '', j < n - 1 ? `${name(i, j + 1)} →` : '', i > 0 ? `↑ ${name(i - 1, j)}` : '', i < n - 1 ? `↓ ${name(i + 1, j)}` : ''].filter(Boolean).join(' · ');
                x.fillStyle = '#555555'; x.font = fontOf(3.2 * px); x.fillText(`✂ ${nb}`, M * px, (SH - M + 2) * px, (SW - 2 * M) * px);
            }
            pages.push(toPage(pg.cv, SW, SH, [{x: M * MM_PT, y: (SH - M - 8) * MM_PT, size: 18, s: name(i, j)}]));
        }
        download(buildPdf(pages, c.plusA.title()), o.filename);
        return pages.length;
    }

    /* ═════ ✒️ 8. le SVG vectoriel ═════ */
    const blobUrl = async url => { try { const b = await (await fetch(url)).blob(); return await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(b); }); } catch (_) { return ''; } };
    const STAMP_C = {proved: ['Prouvé', '#1a7f37'], probable: ['Probable', '#055dff'], supposed: ['Supposé', '#8a6a00'], refuted: ['Réfuté', '#c62828']};
    async function boardSvg(c, {photos = true, onlySel = false} = {}) {
        const V = c.v4a, P = c.plusA, BI = ext.boardsInternals || {}, st = privRule();
        let list = visible(c); if (onlySel && V.sel().length) { const s = new Set(V.sel()); list = list.filter(i => s.has(i.id)); }
        list = applyPrivacy(list, st, P.media).sort((a, b) => (a.z || 0) - (b.z || 0));
        const bb = P.bbox(list) || {x: 0, y: 0, w: 400, h: 300}, X0 = bb.x - 40, Y0 = bb.y - 40, W = Math.ceil(bb.w + 80), H = Math.ceil(bb.h + 80);
        const col = (v, d) => hexOk(v) || (v === 'transparent' ? 'none' : d);
        const textBlock = (s, x, y, w, fs, color, anchor = 'start', weight = 400) => {
            const per = Math.max(4, Math.floor(w / (fs * 0.55))), lines = [];
            String(s || '').split('\n').forEach(p => { let l = ''; p.split(/\s+/).forEach(word => { if ((l + ' ' + word).trim().length > per && l) { lines.push(l); l = word; } else l = (l + ' ' + word).trim(); }); lines.push(l); });
            return `<text x="${x.toFixed(1)}" y="${(y + fs).toFixed(1)}" font-family="system-ui, sans-serif" font-size="${fs}" fill="${color}" font-weight="${weight}" text-anchor="${anchor}">${lines.slice(0, 60).map((l, k) => `<tspan x="${x.toFixed(1)}" dy="${k ? (fs * 1.25).toFixed(1) : 0}">${esc(l)}</tspan>`).join('')}</text>`;
        };
        const out = [];
        for (const it of list) {
            const x = it.x - X0, y = it.y - Y0, w = it.w, h = it.h, rot = it.rot ? ` transform="rotate(${it.rot} ${(x + w / 2).toFixed(1)} ${(y + h / 2).toFixed(1)})"` : '', op = it.opacity !== undefined && it.opacity < 1 ? ` opacity="${it.opacity}"` : '';
            let s = '';
            if (it.type === 'shape' && BI.shapePath) s = `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><g fill="${col(it.fill, '#bde0fe')}" stroke="${col(it.stroke, '#1d3557')}" stroke-width="${it.sw ?? 2}">${BI.shapePath(it.shape, w, h, it).replace(/ vector-effect="non-scaling-stroke"/g, '')}</g></g>${it.text ? textBlock(it.text, x + w / 2, y + h / 2 - (it.fs || 18) * 0.8, w - 12, it.fs || 18, col(it.color, '#111111'), 'middle') : ''}`;
            else if (it.type === 'note') s = `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w}" height="${h}" fill="${col(it.fill, '#fff3a3')}" stroke="#00000022"/>${textBlock(it.text, x + 10, y + 8, w - 20, it.fs || 18, col(it.color, '#111111'))}`;
            else if (it.type === 'text') s = textBlock(it.text, x, y, w, it.fs || 18, col(it.color, '#111111'), 'start', it.bold ? 700 : 400);
            else if (it.type === 'draw' && BI.drawSvg) s = `<svg x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w}" height="${h}" viewBox="0 0 ${it.vw || w} ${it.vh || h}" preserveAspectRatio="none" overflow="visible">${BI.drawSvg(it).replace(/\s(filter)="url\([^)]*\)"/g, '')}</svg>`;
            else if (it.type === 'line') {
                const pts = [it.points?.[0], ...(it.bends || []), it.points?.[it.points.length - 1]].filter(Boolean).map(p => [p[0] - X0, p[1] - Y0]); if (pts.length < 2) continue;
                const cl = col(it.color, '#111111'), head = it.headEnd && it.headEnd !== 'none', id = 'm' + String(it.id).replace(/[^\w-]/g, '');
                s = `${head ? `<defs><marker id="${id}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="${it.hs || 10}" markerHeight="${it.hs || 10}" markerUnits="userSpaceOnUse" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="${cl}"/></marker></defs>` : ''}<path d="M${pts.map(p => p.map(v => v.toFixed(1)).join(',')).join(' L')}" fill="none" stroke="${cl}" stroke-width="${it.sw || 2}" stroke-linecap="round"${it.dash ? ' stroke-dasharray="6 5"' : ''}${head ? ` marker-end="url(#${id})"` : ''}/>`;
                if (it.text) { const m = pts[Math.floor((pts.length - 1) / 2)], m2 = pts[Math.floor((pts.length - 1) / 2) + 1]; s += `<text x="${((m[0] + m2[0]) / 2).toFixed(1)}" y="${((m[1] + m2[1]) / 2 - 4).toFixed(1)}" font-family="system-ui, sans-serif" font-size="${it.lbSize || 13}" fill="${col(it.lbColor, cl)}" text-anchor="middle" font-weight="700">${esc(it.text)}</text>`; }
            } else if (it.type === 'media' && /^image$/.test(String(P.media[it.media_id]?.media_type || 'image')) && /\.(jpe?g|png|gif|webp|bmp|svg)$/i.test(String(P.media[it.media_id]?.filename || ''))) {
                const url = photos ? await blobUrl(`media/${encodeURIComponent(P.media[it.media_id].filename)}`) : '';
                s = url ? `<image x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid meet" href="${url}"/>` : `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w}" height="${h}" fill="#d9d9d9" stroke="#999999"/>`;
            } else if (it.type === 'frame') s = `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w}" height="${h}" fill="${col(it.fill, '#eef4ff')}" stroke="${col(it.stroke, '#9fb7d9')}" stroke-width="2"/>${textBlock(it.title || i18n('Cadre'), x + 10, y + 6, w - 20, 16, '#1a3d8f', 'start', 700)}`;
            else if (it.type === 'person') { const p = known.get(Number(it.person_id)), masked = it.bpaMasked; s = `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w}" height="${h}" fill="#ffffff" stroke="#111111" stroke-width="1.5"/>${textBlock(labelOf(c, it), x + 10, y + 10, w - 20, 16, '#111111', 'start', 700)}${!masked && p?.years ? textBlock(p.years, x + 10, y + 34, w - 20, 13, '#555555') : masked === 'name' ? textBlock(i18n('🛡 détails cachés'), x + 10, y + 34, w - 20, 12, '#555555') : ''}`; }
            else s = `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w}" height="${h}" fill="${col(it.type === 'tag' ? it.fill : '', '#f3f5f8')}" stroke="#c9ced6"/>${textBlock(labelOf(c, it) || (V.root.querySelector(`[data-bi="${CSS.escape(it.id)}"]`)?.innerText || '').slice(0, 300), x + 8, y + 6, w - 16, Math.min(16, it.fs || 14), it.type === 'tag' ? '#ffffff' : '#111111')}`;
            if (it.stamp && STAMP_C[it.stamp]) { const [l, cc] = STAMP_C[it.stamp]; s += `<g transform="translate(${(x + w - 6).toFixed(1)} ${(y + 4).toFixed(1)}) rotate(-12)"><rect x="-90" y="-2" width="86" height="21" fill="none" stroke="${cc}" stroke-width="2"/><text x="-47" y="13" text-anchor="middle" font-family="system-ui, sans-serif" font-size="12" font-weight="700" fill="${cc}">${esc(i18n(l).toUpperCase())}</text></g>`; }
            out.push(`<g data-kind="${esc(it.type)}"${rot}${op}>${s}</g>`);
        }
        return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><title>${esc(P.title())}</title><rect width="100%" height="100%" fill="#ffffff"/>\n${out.join('\n')}\n</svg>`.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
    }

    /* ═════ 🛡 9. le bandeau des vivants (dans la fenêtre d'export) · les formats en plus ═════ */
    function privacyBanner(c, dlg) {
        const main = dlg.querySelector('.ui-export-main'); if (!main || main.querySelector('.bpa-priv')) return;
        const cnt = privacyCount(c), saved = boardPref('priv', c.id) || {}, ro = kiosk();
        exportPriv = {mode: ro ? 'remove' : (['show', 'name', 'blur', 'remove'].includes(saved.mode) ? saved.mode : 'name'), blur: saved.blur !== false, cmt: saved.cmt !== false};
        dlg.addEventListener('close', () => { exportPriv = null; }, {once: true});
        if (!cnt.ids.length) { if (!ro) exportPriv = {...exportPriv, mode: 'show', blur: false, cmt: false}; return; }
        const what = [cnt.living ? A().plural?.(cnt.living, 'personne vivante', 'personnes vivantes') || i18n('{n} personnes vivantes', {n: cnt.living}) : '', cnt.private ? A().plural?.(cnt.private, 'fiche confidentielle', 'fiches confidentielles') || i18n('{n} fiches confidentielles', {n: cnt.private}) : ''].filter(Boolean).join(i18n(' et '));
        const M = [['show', i18n('tout montrer')], ['name', i18n('nom seul, détails cachés')], ['blur', i18n('flouter la fiche')], ['remove', i18n('enlever')]];
        main.insertAdjacentHTML('afterbegin', `<div class="bpa-priv" role="group" aria-label="${esc(i18n('Personnes vivantes et fiches confidentielles'))}"><p>🛡 <b>${esc(i18n('Ce tableau montre {w}.', {w: what}))}</b></p>
            ${ro ? `<p class="muted">${esc(i18n('Mode consultation : elles sont toujours enlevées de l’export.'))}</p>` : `<div class="bpa-seg" role="radiogroup"><span>${esc(i18n('Pour elles :'))}</span>${M.map(([k, l]) => `<button type="button" role="radio" data-bpa-pmode="${k}" aria-checked="${exportPriv.mode === k}">${esc(l)}</button>`).join('')}</div>
            <label class="checkbox-line"><input type="checkbox" data-bpa-pblur${exportPriv.blur ? ' checked' : ''}> ${esc(i18n('Flouter aussi les photos où elles sont'))}</label>
            <label class="checkbox-line"><input type="checkbox" data-bpa-pcmt${exportPriv.cmt ? ' checked' : ''}> ${esc(i18n('Enlever les 💬 commentaires et les mémos vocaux'))}</label><small class="muted">${esc(i18n('Le choix est retenu pour ce tableau.'))}</small>`}</div>`);
        const box = main.querySelector('.bpa-priv'), keep = () => saveBoardPref('priv', c.id, {mode: exportPriv.mode, blur: exportPriv.blur, cmt: exportPriv.cmt});
        box.addEventListener('click', e => { const b = e.target.closest('[data-bpa-pmode]'); if (!b || ro) return; exportPriv.mode = b.dataset.bpaPmode; box.querySelectorAll('[data-bpa-pmode]').forEach(x => x.setAttribute('aria-checked', String(x === b))); keep(); refreshPreview(c, dlg); });
        box.addEventListener('change', e => { if (ro) return; if (e.target.matches('[data-bpa-pblur]')) exportPriv.blur = e.target.checked; if (e.target.matches('[data-bpa-pcmt]')) exportPriv.cmt = e.target.checked; keep(); refreshPreview(c, dlg); });
        refreshPreview(c, dlg);
    }
    async function refreshPreview(c, dlg) {
        const box = dlg.querySelector('[data-ui-prev]'); if (!box) return;
        try { const url = await c.plusA.thumbnail(360, 240, 0, 'image/png'); if (url && box.isConnected) box.innerHTML = `<img alt="${esc(i18n('Aperçu'))}" src="${esc(url)}">`; } catch (_) { /* l'aperçu d'avant reste */ }
    }
    /** la fenêtre d'export commune de heritage-boards.js : ses formats ne changent pas ; le bandeau 🛡 s'y ajoute */
    function exportExtras(c) {
        if (!c?.plusA) return {};
        warmPeople(c);
        return {onPick: (id, dlg) => { if (!dlg._bpa) { dlg._bpa = true; privacyBanner(c, dlg); } }};
    }
    /** ⤓ Exporter ▾ → « 📚 PDF en pages, 🧱 affiche A4, ✒️ SVG… » : la même fenêtre commune, avec ces trois formats (et le bandeau 🛡) */
    function openMoreExports(c) {
        const m = moreFormats(c, false);
        return UI().openExportDialog?.({title: c.plusA.title(), defaultName: c.plusA.title(), quality: false, preview: () => c.plusA.thumbnail(360, 240, 0, 'image/png'), formats: m.formats, fields: m.fields, checks: m.checks, onPick: m.onPick});
    }
    function moreFormats(c, onlySel) {
        warmPeople(c);
        const frames = regionsOf(c, 'frame').length, steps = (c.plusA.steps() || []).length, nsel = c.v4a.sel().length;
        const svg = {id: 'svg', label: i18n('✒️ SVG'), hint: i18n('vectoriel'), ext: 'svg', quality: false, copy: false, goLabel: i18n('⤓ Exporter en SVG'), run: async o => { const s = await boardSvg(c, {photos: o.fields.svg_photos !== 'none', onlySel: onlySel || !!o.checks.svg_sel}); download(new Blob([s], {type: 'image/svg+xml'}), o.filename); }};
        const formats = onlySel ? [svg] : [
            {id: 'pdfpages', label: i18n('📚 PDF en pages'), hint: i18n('cadres ou étapes'), ext: 'pdf', quality: false, copy: false, goLabel: i18n('⤓ Exporter en PDF en pages'), run: o => exportPages(c, o)},
            {id: 'poster', label: i18n('🧱 Affiche A4'), hint: i18n('à assembler'), ext: 'pdf', quality: false, copy: false, goLabel: i18n('⤓ Exporter l’affiche (PDF)'), run: o => exportPoster(c, o)}, svg];
        const show = id => f => f === id;
        const fields = onlySel ? [{id: 'svg_photos', label: i18n('Les photos'), value: 'in', options: [['in', i18n('dedans')], ['none', i18n('sans (cadre gris)')]], show: show('svg')}] : [
            {id: 'pp_by', label: i18n('Une page par'), value: frames || !steps ? 'frame' : 'step', options: [['frame', i18n('▭ cadre ({n})', {n: frames})], ['step', i18n('▶ étape ({n})', {n: steps})]], show: show('pdfpages')},
            {id: 'pp_paper', label: i18n('Papier'), value: 'A4', options: [['A4', 'A4'], ['A3', 'A3']], show: show('pdfpages')},
            {id: 'pp_orient', label: i18n('Sens'), value: 'landscape', options: [['landscape', i18n('↔ paysage')], ['portrait', i18n('↕ portrait')]], show: show('pdfpages')},
            {id: 'po_grid', label: i18n('Feuilles', {ctx: 'sheets'}), value: '3', options: [2, 3, 4, 5, 6].map(n => [String(n), `${n} × ${n}`]), show: show('poster')},
            {id: 'po_overlap', label: i18n('Recouvrement'), value: '10', options: [0, 5, 10, 15, 20].map(n => [String(n), `${n} mm`]), show: show('poster')},
            {id: 'svg_photos', label: i18n('Les photos'), value: 'in', options: [['in', i18n('dedans')], ['none', i18n('sans (cadre gris)')]], show: show('svg')}];
        const checks = [
            ...(onlySel ? [] : [{id: 'pp_toc', label: i18n('Sommaire au début'), checked: true, show: show('pdfpages')}, {id: 'pp_all', label: i18n('Vue d’ensemble à la fin'), checked: true, show: show('pdfpages')}, {id: 'pp_cmt', label: i18n('Les 💬 commentaires en bas de page'), checked: false, show: show('pdfpages')},
                {id: 'po_marks', label: i18n('Repères de collage et traits de coupe'), checked: true, show: show('poster')}, {id: 'po_plan', label: i18n('Page 1 : plan d’assemblage'), checked: true, show: show('poster')}, {id: 'po_skip', label: i18n('Ne pas imprimer les feuilles vides'), checked: false, show: show('poster')}]),
            ...(!onlySel && nsel ? [{id: 'svg_sel', label: i18n('Seulement la sélection ({n} éléments)', {n: nsel}), checked: false, show: show('svg')}] : [])];
        const info = dlg => {
            let p = dlg.querySelector('.bpa-xinfo'); if (!p) { p = document.createElement('p'); p.className = 'bpa-xinfo muted'; (dlg.querySelector('.ui-export-fields') || dlg.querySelector('[data-ui-namerow]'))?.after(p); }
            const fmt = dlg.querySelector('.ui-export-fmt.is-active')?.dataset.fmt, go = dlg.querySelector('[data-ui-go]');
            if (fmt === 'poster') {
                const n = Number(dlg.querySelector('[data-ui-fsel="po_grid"]')?.value) || 3, ov = Number(dlg.querySelector('[data-ui-fsel="po_overlap"]')?.value) || 0, g = posterSize(c, n, ov);
                const pages = n * n + (dlg.querySelector('[data-ui-check="po_plan"]')?.checked !== false ? 1 : 0);
                p.textContent = i18n('→ {n} feuilles, affiche d’environ {w} × {h} cm une fois assemblée.', {n: n * n, w: g.cm[0], h: g.cm[1]}); p.hidden = false;
                if (go && !go.disabled) go.textContent = i18n('⤓ Exporter {n} pages (PDF)', {n: pages});
            } else if (fmt === 'pdfpages') {
                const by = dlg.querySelector('[data-ui-fsel="pp_by"]')?.value, nn = by === 'step' ? steps : frames, toc = dlg.querySelector('[data-ui-check="pp_toc"]')?.checked !== false, all = dlg.querySelector('[data-ui-check="pp_all"]')?.checked !== false;
                p.textContent = nn ? i18n('→ {n} pages ; le texte reste du vrai texte (on peut le chercher).', {n: nn + (toc ? 1 : 0) + (all ? 1 : 0)}) : (by === 'step' ? i18n('Ce tableau n’a pas encore d’étape de présentation.') : i18n('Ce tableau n’a pas encore de cadre.')); p.hidden = false;
            } else if (fmt === 'svg') { p.textContent = i18n('Les dessins à main levée et les fils deviennent des chemins ; textes et formes restent modifiables dans un logiciel de dessin.'); p.hidden = false; }
            else p.hidden = true;
        };
        return {formats, fields, checks, onPick: (id, dlg) => {
            if (!dlg._bpa) { dlg._bpa = true; privacyBanner(c, dlg); dlg.addEventListener('change', () => info(dlg)); }
            info(dlg);
        }};
    }

    /* ═════ 📐 22. améliorer dans l'atelier de mise en page ═════ */
    const exportMenuRows = () => [['bpa-more', i18n('📚 PDF en pages, 🧱 affiche A4, ✒️ SVG…')], ...(ext.layoutKit?.openEditor ? [['bpa-layout', i18n('📐 Améliorer dans l’atelier de mise en page…')]] : [])];
    const exportMenuPick = k => { if (k !== 'bpa-layout' && k !== 'bpa-more') return false; const c = cur(); if (c) { if (k === 'bpa-more') openMoreExports(c); else layoutDialog(c); } return true; };
    function layoutDialog(c) {
        warmPeople(c);
        const V = c.v4a, selFrame = V.sel().map(V.byId).find(i => i?.type === 'frame'), steps = (c.plusA.steps() || []).length;
        ext.openDialog({eyebrow: i18n('MISE EN PAGE'), title: i18n('📐 Améliorer dans l’atelier de mise en page'), submitLabel: i18n('📐 Ouvrir dans l’atelier'),
            body: `<div class="bpa-form"><div class="bpa-frow"><span>${esc(i18n('Quoi'))}</span><label class="radio-line"><input type="radio" name="what" value="all" checked> ${esc(i18n('tout le tableau'))}</label>
                <label class="radio-line"><input type="radio" name="what" value="frame"${selFrame ? '' : ' disabled'}> ${esc(i18n('le cadre choisi'))}</label><label class="radio-line"><input type="radio" name="what" value="steps"${steps ? '' : ' disabled'}> ${esc(i18n('une page par étape'))}</label></div>
                <div class="bpa-frow"><span>${esc(i18n('Page'))}</span><select name="paper"><option value="A4">A4</option><option value="A3">A3</option><option value="sq">${esc(i18n('carrée'))}</option></select><select name="orient"><option value="land">${esc(i18n('↔ paysage'))}</option><option value="port">${esc(i18n('↕ portrait'))}</option></select></div>
                <label class="checkbox-line"><input type="checkbox" name="txt" checked> ${esc(i18n('Notes et textes → blocs de texte modifiables'))}</label>
                <label class="checkbox-line"><input type="checkbox" name="img" checked> ${esc(i18n('Photos → cadres d’image'))}</label>
                <label class="checkbox-line"><input type="checkbox" name="title" checked> ${esc(i18n('Ajouter un titre et la date'))}</label>
                <label class="checkbox-line"><input type="checkbox" name="priv" checked${kiosk() ? ' disabled' : ''}> ${esc(i18n('🛡 Détails des vivants cachés'))}</label></div>`,
            onSubmit: form => {
                const o = {what: form.querySelector('[name=what]:checked')?.value || 'all', paper: form.elements.paper.value, land: form.elements.orient.value === 'land', txt: form.elements.txt.checked, img: form.elements.img.checked, title: form.elements.title.checked, priv: form.elements.priv.checked || kiosk()};
                toLayout(c, o, selFrame).catch(e => toast(e.message || String(e), 'error')); return true;
            }});
    }
    async function toLayout(c, o, selFrame) {
        const K = ext.layoutKit; if (!K?.openEditor) throw new Error(i18n('L’atelier de mise en page n’est pas disponible ici.'));
        const P = c.plusA, title = P.title();
        const regions = o.what === 'steps' ? regionsOf(c, 'step') : o.what === 'frame' && selFrame ? [{name: selFrame.title || i18n('Cadre'), x: selFrame.x - 20, y: selFrame.y - 20, w: selFrame.w + 40, h: selFrame.h + 40}] : [{name: title, ...wholeRect(c)}];
        const base = o.paper === 'sq' ? [250, 250] : PAPER[o.paper] || PAPER.A4, [pw, ph] = o.paper !== 'sq' && o.land ? [base[1], base[0]] : base, mg = 12;
        const saved = exportPriv; exportPriv = o.priv ? {mode: 'name', blur: true, cmt: true} : null;
        const isImg = i => i.type === 'media' && /\.(jpe?g|png|gif|webp|bmp)$/i.test(String(P.media[i.media_id]?.filename || ''));
        const asText = i => o.txt && ['note', 'text', 'person'].includes(i.type), asImg = i => o.img && isImg(i);
        const date = new Date().toLocaleDateString(document.documentElement.lang || 'fr', {day: 'numeric', month: 'long', year: 'numeric'});
        const pages = [];
        try {
            for (const r of regions) {
                const items = [], head = o.title ? 16 : 0, aw = pw - 2 * mg, ah = ph - 2 * mg - head - (o.title ? 6 : 0), s = Math.min(aw / r.w, ah / r.h), ox = mg + (aw - r.w * s) / 2, oy = mg + head;
                const mm = v => Math.round(v * 10) / 10, X = v => mm(ox + (v - r.x) * s), Y = v => mm(oy + (v - r.y) * s);
                if (o.title) items.push(K.textItem({x: mg, y: mg, w: aw, h: 12, html: `<p data-ps="ps-title">${esc(regions.length > 1 ? `${title} — ${r.name}` : r.name)}</p>`, name: i18n('Titre')}));
                const {canvas} = await regionCanvas(c, r, Math.min(3600, aw * 12), i => !asText(i) && !asImg(i));
                items.push(K.shapeItem('frame', {x: mm(ox), y: mm(oy), w: mm(r.w * s), h: mm(r.h * s), src: canvas.toDataURL('image/jpeg', 0.9), srcName: i18n('Dessins, fils et formes'), fit: 'fill', fill: 'none', stroke: {c: 'none', w: 0}, name: i18n('Dessins, fils et formes')}));
                for (const i0 of applyPrivacy(visible(c).filter(i => hits(i, r)), exportPriv, P.media).sort((a, b) => (a.z || 0) - (b.z || 0))) {
                    if (asImg(i0)) items.push(K.shapeItem('frame', {x: X(i0.x), y: Y(i0.y), w: mm(i0.w * s), h: mm(i0.h * s), src: `media/${encodeURIComponent(P.media[i0.media_id].filename)}`, mediaId: Number(i0.media_id) || undefined, srcName: P.media[i0.media_id].title || '', fit: 'fit', fill: 'none', stroke: {c: 'none', w: 0}, name: i18n('Photo')}));
                    else if (asText(i0)) {
                        const t = labelOf(c, i0); if (!t) continue;
                        if (i0.type === 'note') items.push(K.shapeItem('rect', {x: X(i0.x), y: Y(i0.y), w: mm(i0.w * s), h: mm(i0.h * s), fill: hexOk(i0.fill) || '#fff3a3', stroke: {c: 'none', w: 0}, name: i18n('Note')}));
                        const p = i0.type === 'person' ? known.get(Number(i0.person_id)) : null, sub = p && !i0.bpaMasked && p.years ? `<p data-ps="ps-caption">${esc(p.years)}</p>` : '';
                        items.push(K.textItem({x: mm(X(i0.x) + 1.5), y: mm(Y(i0.y) + 1.5), w: Math.max(8, mm(i0.w * s - 3)), h: Math.max(6, mm(i0.h * s - 3)), html: `${t.split('\n').map(l => `<p data-ps="${i0.type === 'person' ? 'ps-title' : 'ps-body'}">${esc(l)}</p>`).join('')}${sub}`, name: i0.type === 'person' ? i18n('Fiche') : i18n('Texte')}));
                    }
                }
                if (o.title) items.push(K.textItem({x: mg, y: ph - mg - 5, w: aw, h: 5, html: `<p data-ps="ps-caption">${esc(i18n('Tiré du tableau · {d}', {d: date}))}</p>`, name: i18n('Légende')}));
                pages.push({id: 'p' + (pages.length + 1), master: 'B', items});
            }
        } finally { exportPriv = saved; }
        const df = K.defaults(), th = {titleFont: df.titleFont, bodyFont: df.bodyFont, bodySize: df.bodySize, lead: df.lead, accent: df.accent, paper: df.paper};
        const doc = {type: 'lcnda-mise-en-page', version: 1, title, page: {w: pw, h: ph, facing: false, margin: {t: mg, b: mg, i: mg, o: mg}, columns: 1, gutter: 4, bleed: 3, slug: 0, paper: 'sw-paper', start: 1},
            swatches: K.baseSwatches(th), paraStyles: K.baseStyles(th), charStyles: [], layers: [{id: 'L1', name: 'Calque 1', visible: true, locked: false, color: '#4a7dff'}],
            masters: [{id: 'B', name: 'B-Sans folio', items: []}], pages, uid: 'd' + Date.now().toString(36), fn: {place: 'block', restart: 'none'}, notes: {}, review: {comments: []}};
        await K.openEditor({id: 0, name: String(title).slice(0, 160), doc});
        return doc;
    }

    /* ═════ 🔎 10. chercher dans tous les tableaux (la liste Enquêtes → Tableaux) ═════ */
    const KIND_IC = {note: '🗒', text: 'T', person: '👤', fil: '🧵', frame: '▭', comment: '💬'};
    const KIND_L = {note: 'note', text: 'texte', person: 'fiche', fil: 'fil', frame: 'cadre', comment: 'commentaire'};
    const mark = (t, q) => { const f = fold(t), n = fold(q).trim(); const p = n ? f.indexOf(n) : -1; return p < 0 ? esc(t) : `${esc(t.slice(0, p))}<mark>${esc(t.slice(p, p + n.length))}</mark>${esc(t.slice(p + n.length))}`; };
    async function listShown(ws, st) {
        const page = ws.querySelector('.h-boards'); if (!page) return;
        const all = pref().searchAll !== false, q = String(st.boardsQ || '').trim();
        const head = page.querySelector('.page-header');
        head?.insertAdjacentHTML('beforeend', `<div class="bpa-seg bpa-scope" role="radiogroup" aria-label="${esc(i18n('Chercher dans'))}"><span>🔍 ${esc(i18n('Chercher dans :'))}</span><button type="button" role="radio" data-bpa-scope="title" aria-checked="${!all}">${esc(i18n('Titres'))}</button><button type="button" role="radio" data-bpa-scope="all" aria-checked="${all}">${esc(i18n('Tout le contenu'))}</button></div>`);
        page.querySelector('.bpa-scope')?.addEventListener('click', e => { const b = e.target.closest('[data-bpa-scope]'); if (!b) return; savePref({searchAll: b.dataset.bpaScope === 'all'}); ext.boards?.(++st.workspaceToken); });
        if (!all || fold(q).length < 2) return;
        const token = st.workspaceToken;
        let r; try { r = await A().api('boards_plus_a', {op: 'search', q}); } catch (e) { toast(e.message, 'error'); return; }
        if (token !== st.workspaceToken || !page.isConnected) return;
        const box = document.createElement('section'); box.className = 'bpa-found';
        box.innerHTML = r.hits?.length ? `<h3>${esc(i18n('{n} trouvailles dans {b} tableaux', {n: r.total, b: r.boards}))}</h3>${r.hits.map(h => `<article class="bpa-fboard"><header>${esc(h.icon || '🧩')} <b data-i18n-off>${esc(h.title)}</b>${h.parent ? ` <small data-i18n-off>› ${esc(h.parent)}</small>` : ''}${h.owner_label ? ` <small class="muted" data-i18n-off>· ${esc(h.owner_label)}</small>` : ''} <span class="bpa-n">${h.found.length}</span></header>
            <ul>${h.found.map(f => `<li><button type="button" class="bpa-fhit" data-bpa-go="${Number(h.id)}" data-bpa-item="${esc(f.item)}"><span class="bpa-fk">${KIND_IC[f.kind] || '•'} ${esc(i18n(KIND_L[f.kind] || 'élément'))}</span> <span data-i18n-off>${mark(f.text, q)}</span></button></li>`).join('')}</ul></article>`).join('')}`
            : `<p class="muted">${esc(i18n('Rien dans le contenu des tableaux.'))}</p>`;
        box.addEventListener('click', e => { const b = e.target.closest('[data-bpa-go]'); if (!b) return; const id = Number(b.dataset.bpaGo), item = b.dataset.bpaItem; if (ext.boardsV4a?.follow) ext.boardsV4a.follow(`#enquetes/tableaux/${id}${item ? '/' + item : ''}`); else ext.openBoardById?.(id); });
        const grid = page.querySelector('.h-bd-grid, .ui-ltab, .empty-state, [class*=empty]');
        if (grid) grid.before(box); else page.appendChild(box);
    }

    /* ═════ le tableau ouvert ═════ */
    function opened(c) {
        ensureCss(); stopReplay(); exitFocus(); ctxHook();
        const V = c.v4a, root = V.root;
        warmPeople(c);
        const tools = root.querySelector('.h-board-headtools');
        if (tools && !tools.querySelector('[data-bpa-filter]')) {
            // ⏷ et ⏯ dans la barre du bas (à côté de 🧲 et du zoom) : la barre du haut reste sur sa ligne, même quand « Fond » s'élargit
            const right = root.querySelector('.ed-status [data-ed-right]'), cls = right ? 'ed-tog' : 'button small secondary';
            const html = `<button type="button" class="${cls}" data-bpa-filter title="${esc(i18n('Filtrer : un tampon, une piste, une sorte d’élément, les commentaires ouverts, une couleur (le reste pâlit)'))}" aria-label="${esc(i18n('Filtrer'))}">⏷</button>`
                + `<button type="button" class="${cls} bpa-replaybtn" data-bpa-replay title="${esc(i18n('Rejouer la construction du tableau (les {n} derniers jours)', {n: 90}))}" aria-label="${esc(i18n('Rejouer la construction'))}">⏯</button>`;
            if (right) right.insertAdjacentHTML('afterbegin', html); else tools.insertAdjacentHTML('beforeend', html);
            root.querySelector('[data-bpa-filter]').addEventListener('click', e => { const c2 = cur(); if (c2) filterPanel(c2, e.currentTarget); });
            root.querySelector('[data-bpa-replay]').addEventListener('click', () => { const c2 = cur(); if (c2) startReplay(c2); });
        }
        const tb = root.querySelector('[data-bd-timer]');
        if (tb) tb.title = i18n('Minuteur de séance : un clic lance la séance ; clic droit : la durée (5 à 90 minutes) et le petit son'); // le clic droit : le menu de l'app (ctxHook)
        bindTouch(c); pressureButton(c); bindCompact(c);
        applyFilter(c);
    }
    function afterRender(root) {
        const c = cur(); if (!c || c.v4a.root !== root) return;
        if (replay?.root === root) return;
        warmPeople(c); applyFilter(c); applyFocus(c);
    }
    function ctxHook() {
        const U = UI(); if (!U || (U.ctxExtras || []).some(f => f._boardPlusA)) return;
        const f = e => {
            const c = cur(); if (!c) return [];
            // tout ce qui est sous la souris (un cadre est souvent sous une fiche ou une note)
            const under = e.target.closest?.('.h-board-stage') ? [e.target, ...document.elementsFromPoint(e.clientX, e.clientY)].map(x => x.closest?.('.h-board [data-bi]')).filter(Boolean) : [];
            const out = [];
            const tmb = e.target.closest?.('[data-bd-timer]');
            if (tmb && c.v4a.root.contains(tmb)) return [{icon: '⏱', label: i18n('Durée de la séance et petit son'), run: () => timerSetup(tmb)}];
            if (focus?.root === c.v4a.root) out.push({icon: '×', label: i18n('Sortir du focus'), inEditor: true, run: () => exitFocus()});
            const it = under.map(x => c.v4a.byId(x.dataset.bi)).find(x => x?.type === 'frame');
            if (it?.type === 'frame' && focus?.id !== it.id) out.push({icon: '🎯', label: i18n('Travailler dans ce cadre'), inEditor: true, run: () => focusFrame(c, it)});
            return out;
        };
        f._boardPlusA = true; (U.ctxExtras = U.ctxExtras || []).push(f);
    }
    function ensureCss() {
        if (document.getElementById('bpa-css') || document.querySelector('link[href*="boards-plus-a.css"]')) return;
        const l = document.createElement('link'); l.id = 'bpa-css'; l.rel = 'stylesheet'; l.href = 'assets/css/boards-plus-a.css'; document.head.appendChild(l);
    }
    ctxHook();
    // Échap (sortir du focus), Espace et Échap du rejeu : écoutés dès le chargement, donc avant les raccourcis du tableau (posés à l'ouverture)
    window.addEventListener('keydown', e => {
        if (replay) { if (!replay.root.isConnected) { stopReplay(); return; } replay.key(e); return; }
        if (e.key === 'Escape') { const fp = document.querySelector('.h-board .bpa-fpop'); if (fp) { e.preventDefault(); e.stopImmediatePropagation(); fp.remove(); fp._btn?.focus?.(); return; } } // ⏷ le panneau des filtres se ferme d'abord
        if (e.key !== 'Escape' || !focus) return;
        if (!focus.root.isConnected) { focus = null; return; }
        if (document.querySelector('dialog[open]') || [...document.querySelectorAll('.ui-actmenu, .ui-pop, .h-bd-pop, .bpa-pop')].some(m => m.getClientRects().length) || e.target.closest?.('input, textarea, select, [contenteditable="true"]')) return;
        e.preventDefault(); e.stopImmediatePropagation(); exitFocus();
    }, true);
    ext.boardsPlusA = {opened, afterRender, exportList, exportExtras, exportMenuRows, exportMenuPick, holdSave, timerMinutes, timerEnd, timerRows, timerPick, timerSetup, commentsOpened, commentBy, listShown, pressureSvg, pressurePath,
        // pour les essais
        pdfStr, buildPdf, boardSvg, exportPages, exportPoster, toLayout, startReplay, stopReplay, focusFrame, exitFocus, maskItem, applyPrivacy, privacyCount, fMatch, filterOf, regionCanvas, pref, known, get replaying() { return !!replay; }, get focused() { return focus?.id || ''; }};
})();
