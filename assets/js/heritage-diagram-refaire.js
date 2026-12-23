/* LCNDA — 🎨 Refaire le dessin : l'onglet de l'éditeur de diagrammes qui laisse changer le dessin morceau par morceau.
 *
 * Simple : on touche un morceau (dans le dessin ou dans la liste), puis sa couleur, son texte, sa taille, sa place (à la souris, au doigt ou aux flèches),
 *   le cacher, une image à la place. « ⚙️ Réglages avancés ▸ » : tourner, contour, police, transparence, devant ou derrière… pour un morceau ou tous les pareils.
 * « ⚙️ Refaire à fond ▸ » : le morceau redessiné à la main, tout le dessin dans le Dessin vectoriel, dans la mise en page (un bloc par morceau), en photo, en code,
 *   ou gardé comme modèle.
 * Les retouches vivent dans le diagramme (spec.o.rd, posées par app-refaire-core.js) : les chiffres changent, le dessin refait suit. Rien n'est jamais perdu : ↺ remet le dessin d'avant.
 *
 *   ext.diagramRefaire = {pane(el, api), render(prev, dessiner, spec) → html, after(prev, spec, api), leave(prev), stateOf(prev)}
 *     api = {spec(), changed(), redraw(), prev, id(), name(), goTab(onglet)} (heritage-diagrams.js, onglet « 🎨 Refaire le dessin »)
 * Essai : tests/test-diagrammes-refaire.js.
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {}, A = () => window.LCNDA_APP, UI = () => window.LCNDA_UI, RC = () => ext.refaireCore, R = () => ext.diagramRender;
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const fold = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const toast = (m, k) => A()?.toast?.(m, k), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), r1 = v => Math.round(v * 10) / 10;
    const SVGNS = 'http://www.w3.org/2000/svg', OPEN_KEY = 'lcnda-refaire-ouvert', LIST = 40, FIXED = new Set(['page', 'fond']);
    const states = new WeakMap();
    const stateOf = prev => { let st = states.get(prev); if (!st) { st = {prev, sel: [], all: false, q: '', more: new Set(), on: false, m: null, api: null, el: null, hist: [], hi: -1}; states.set(prev, st); } return st; };
    const opened = () => { try { return JSON.parse(localStorage.getItem(OPEN_KEY) || '{}') || {}; } catch (_) { return {}; } };
    const keepOpen = (k, v) => { try { localStorage.setItem(OPEN_KEY, JSON.stringify({...opened(), [k]: v ? 1 : 0})); } catch (_) {} };

    /* ═════════ Les retouches du diagramme ═════════ */
    const rdOf = st => st.api?.spec()?.o?.rd || null;
    const piece = (st, key) => st.m?.pieces.find(p => p.key === key) || null;
    /** où va un réglage : le ou les morceaux choisis, ou tous les pareils */
    const targets = st => (st.all && st.sel.length ? [...new Set(st.sel.map(k => `${piece(st, k)?.role || k.split(':')[0]}:*`))] : st.sel);
    /** les réglages d'un morceau, tels qu'ils se voient (les siens par-dessus ceux de tous les pareils) */
    const curOf = (st, key) => { const m = rdOf(st)?.m || {}; if (key.endsWith(':*')) return m[key] || {}; const p = piece(st, key); return {...(m[`${p?.role || key.split(':')[0]}:*`] || {}), ...(m[key] || {})}; };
    const scaleOf = st => { const w = Number(rdOf(st)?.W); return w > 0 && st.m?.W ? st.m.W / w : 1; };
    /** une valeur « normale » (à sa place, 100 %…) ne se garde que si tous les pareils en ont une autre */
    const DEF = {dx: 0, dy: 0, s: 1, r: 0, op: 1, sw: 1, ts: 1, h: 0, z: 0};
    const norm = (st, key, x) => { const all = key.endsWith(':*') ? {} : rdOf(st)?.m?.[`${piece(st, key)?.role || key.split(':')[0]}:*`] || {}; Object.keys(DEF).forEach(k => { if (k in x && x[k] === DEF[k] && all[k] === undefined) x[k] = undefined; }); return x; };
    function write(st, rd) { st.before = false; const s = st.api.spec(); s.o = s.o || {}; if (rd) s.o.rd = rd; else delete s.o.rd; st.api.changed(); remember(st); }
    /** patch : les mêmes réglages partout, ou (clé, réglages d'avant) => réglages */
    function put(st, patch, more = []) {
        let rd = rdOf(st); const M = RC(); if (!M || !st.sel.length) return;
        [...targets(st), ...more].forEach(k => {
            const c = curOf(st, k), x0 = typeof patch === 'function' ? patch(k, c) : patch; if (!x0) return; const x = norm(st, k, {...x0});
            // « tous les pareils » : tous, vraiment ; celui qui avait déjà ce réglage à lui le perd (et s'il avait été déplacé, il bouge avec les autres)
            if (k.endsWith(':*')) { const role = k.slice(0, -2); Object.keys(rd?.m || {}).forEach(o => { if (o.endsWith(':*') || o.split(':')[0] !== role) return; const own = rd.m[o], y = {}; Object.keys(x).forEach(a => { if (own[a] === undefined || ['t', 'w', 'img', 'iw'].includes(a)) return; y[a] = a === 'dx' || a === 'dy' ? own[a] + ((x[a] || 0) - (c[a] || 0)) : undefined; }); if (Object.keys(y).length) rd = M.merge(rd, o, y); }); }
            rd = M.merge(rd || {W: st.m?.W, m: {}}, k, x);
        });
        write(st, rd);
    }
    /** les textes de la forme choisie (son nombre, son nom) : ils la suivent quand on la déplace ou la cache, sauf si on décoche */
    const matesAll = st => { if (st.all || !st.sel.length || !st.m || !RC()?.mates) return []; const sig = st.sel.join('\n'); if (st.mate?.raw !== st.m.raw || st.mate.sig !== sig) st.mate = {raw: st.m.raw, sig, list: RC().mates(st.m.raw, st.sel)}; return st.mate.list; };
    const matesOf = st => (opened().mates === 0 ? [] : matesAll(st));
    /** les pastilles de la légende qui parlent du morceau choisi : elles prennent sa nouvelle couleur */
    const chipsOf = st => { if (!st.sel.length || !st.m || !RC()?.chips) return []; const to = targets(st), sig = to.join('\n'); if (st.chip?.raw !== st.m.raw || st.chip.sig !== sig) st.chip = {raw: st.m.raw, sig, list: RC().chips(st.m.raw, to)}; return st.chip.list; };
    /* ↶ ↷ : dans une fenêtre (l'onglet Diagrammes a déjà les siens) */
    let histT = 0;
    const snapNow = st => { const j = JSON.stringify(rdOf(st)); if (j === st.hist[st.hi]) return; st.hist.splice(st.hi + 1); st.hist.push(j); if (st.hist.length > 60) st.hist.shift(); st.hi = st.hist.length - 1; undoBtns(st); };
    const remember = st => { clearTimeout(histT); histT = setTimeout(() => snapNow(st), 300); };
    const travel = (st, d) => { clearTimeout(histT); snapNow(st); const j = st.hi + d; if (j < 0 || j >= st.hist.length) return; st.before = false; st.hi = j; const s = st.api.spec(), v = JSON.parse(st.hist[j]); s.o = s.o || {}; if (v) s.o.rd = v; else delete s.o.rd; st.api.changed(); undoBtns(st); st.card = ''; };
    const undoBtns = st => { const u = st.el?.querySelector('[data-rf-undo]'), r = st.el?.querySelector('[data-rf-redo]'); if (u) u.disabled = st.hi <= 0; if (r) r.disabled = st.hi >= st.hist.length - 1; };

    /* ═════════ L'aperçu : toucher, déplacer, agrandir, tourner ═════════ */
    const els = (st, key) => { const role = key.endsWith(':*') ? key.slice(0, -2) : '', ok = role ? new Set(st.m.pieces.filter(p => p.role === role).map(p => p.key)) : new Set([key]); return [...st.prev.querySelectorAll('[data-rk]')].filter(e => ok.has(e.getAttribute('data-rk'))); };
    /** la place d'un morceau à l'écran ; un morceau redessiné garde une marge invisible (data-rm, app-refaire-core.js) : elle ne compte pas */
    const placeOf = e => {
        const im = e.querySelector?.('image[data-rm]'), m = im ? parseFloat(im.getAttribute('data-rm')) || 0 : 0, M = m > 0 ? im.getScreenCTM?.() : null; if (!M) return e.getBoundingClientRect();
        const b = im.getBBox(), k = 1 + 2 * m, x = b.x + b.width * m / k, y = b.y + b.height * m / k, w = b.width / k, h = b.height / k, P = [[x, y], [x + w, y], [x, y + h], [x + w, y + h]].map(([a, c]) => [M.a * a + M.c * c + M.e, M.b * a + M.d * c + M.f]), X = P.map(q => q[0]), Y = P.map(q => q[1]);
        return {left: Math.min(...X), top: Math.min(...Y), right: Math.max(...X), bottom: Math.max(...Y), width: Math.max(...X) - Math.min(...X), height: Math.max(...Y) - Math.min(...Y)};
    };
    const rectOf = list => { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; list.forEach(e => { const r = placeOf(e); if (!r.width && !r.height) return; x0 = Math.min(x0, r.left); y0 = Math.min(y0, r.top); x1 = Math.max(x1, r.right); y1 = Math.max(y1, r.bottom); }); return x1 >= x0 ? {x: x0, y: y0, w: x1 - x0, h: y1 - y0} : null; };
    const boxAt = (st, box, el) => { if (!box) { el.hidden = true; return; } const p = st.prev.getBoundingClientRect(), pad = 3; el.hidden = false; Object.assign(el.style, {left: `${box.x - p.left + st.prev.scrollLeft - pad}px`, top: `${box.y - p.top + st.prev.scrollTop - pad}px`, width: `${box.w + pad * 2}px`, height: `${box.h + pad * 2}px`}); };
    function overlay(st) {
        if (!st.over?.isConnected || st.over.parentNode !== st.prev) {
            st.over?.remove(); st.over = document.createElement('div'); st.over.className = 'h-rf-over';
            st.over.innerHTML = `<b class="h-rf-was" hidden>${esc(T('Avant'))}</b><div class="h-rf-hov" hidden><span></span></div><div class="h-rf-others"></div><div class="h-rf-box" data-rf-box hidden><button type="button" class="h-rf-turn" data-rf-h="turn" aria-label="${esc(T('Tourner'))}" title="${esc(T('Tourner (Maj : de 15° en 15°)'))}">↻</button><button type="button" class="h-rf-size" data-rf-h="size" aria-label="${esc(T('Agrandir ou réduire'))}" title="${esc(T('Agrandir ou réduire'))}"></button></div>`;
            st.prev.append(st.over);
        }
        const box = st.over.querySelector('[data-rf-box]'), others = st.over.querySelector('.h-rf-others'), first = st.before ? '' : st.sel[0], main = first ? els(st, first)[0] : null; st.over.querySelector('.h-rf-was').hidden = !st.before;
        boxAt(st, main ? rectOf([main]) : null, box); box.classList.toggle('is-fixed', !!first && FIXED.has(piece(st, first)?.role)); box.classList.toggle('is-low', !box.hidden && box.offsetTop - st.prev.scrollTop < 48); box.querySelector('.h-rf-turn').hidden = box.classList.contains('is-fixed'); box.querySelector('.h-rf-size').hidden = box.classList.contains('is-fixed');
        // les autres morceaux touchés par le même réglage : un cadre fin (au plus 150)
        const rest = main ? (st.all ? targets(st).flatMap(k => els(st, k)) : [...st.sel.slice(1), ...matesOf(st)].flatMap(k => els(st, k))).filter(e => e !== main).slice(0, 150) : [];
        while (others.children.length > rest.length) others.lastChild.remove(); while (others.children.length < rest.length) others.append(document.createElement('i')); rest.forEach((e, i) => boxAt(st, rectOf([e]), others.children[i]));
        if (!st.drag) st.over.querySelector('.h-rf-hov').hidden = true;
        // un morceau qui dépasse du dessin : on le dit
        const out = st.el?.querySelector('[data-rf-out]'), sv = st.prev.querySelector('svg')?.getBoundingClientRect(), b = main && sv ? rectOf([main]) : null; if (out) out.hidden = !b || box.classList.contains('is-fixed') || (b.x >= sv.left - 3 && b.y >= sv.top - 3 && b.x + b.w <= sv.right + 3 && b.y + b.h <= sv.bottom + 3);
    }
    /** le morceau sous le pointeur, le plus petit d'abord (un trait fin : on cherche aussi tout près) */
    function pick(st, x, y) {
        for (const [dx, dy] of [[0, 0], [4, 0], [-4, 0], [0, 4], [0, -4]]) { const e = document.elementsFromPoint(x + dx, y + dy).find(n => n instanceof SVGElement && st.prev.contains(n) && n.closest('[data-rk]')); if (e) { const k = e.closest('[data-rk]'); if (!FIXED.has(piece(st, k.getAttribute('data-rk'))?.role) || dx === 0 && dy === 0) return k; } }
        return null;
    }
    const upOf = (st, el) => el?.parentElement?.closest?.('[data-rk]') || null;
    /** pendant le geste, le morceau bouge tout de suite (posé dans un groupe à part) ; le vrai dessin suit au relâcher */
    function lift(st, more = []) {
        const out = []; [...targets(st), ...more].flatMap(k => els(st, k)).forEach(e => { if (FIXED.has(piece(st, e.getAttribute('data-rk'))?.role)) return; const t = e.parentNode?.getAttribute?.('data-rd') === '1' ? e.parentNode : e; if (!t.parentNode || out.some(o => o.t === t || o.g.contains(t))) return; const g = document.createElementNS(SVGNS, 'g'); t.replaceWith(g); g.append(t); let b = null; try { b = g.getBBox(); } catch (_) {} out.push({g, t, cx: b ? b.x + b.width / 2 : 0, cy: b ? b.y + b.height / 2 : 0}); });
        return out;
    }
    const toUnits = (g, dx, dy) => { const m = g.parentNode?.getScreenCTM?.(); if (!m) return [dx, dy]; const i = m.inverse(); return [i.a * dx + i.c * dy, i.b * dx + i.d * dy]; };
    function down(st, e) {
        if (e.button || !st.on || !st.m) return; if (e.target.closest?.('.dgp-year, .h-dgp-play')) return;
        if (st.before) { e.stopPropagation(); e.preventDefault(); return seeBefore(st, false); }
        const h = e.target.closest?.('[data-rf-h]')?.dataset.rfH, inBox = e.target.closest?.('[data-rf-box]'), hit = h ? null : pick(st, e.clientX, e.clientY), key = hit?.getAttribute('data-rk') || '';
        if (!h && !hit && !inBox) { if (e.target.closest?.('svg') || e.target === st.prev) { st.prev.focus({preventScroll: true}); choose(st, []); } return; }
        e.stopPropagation(); e.stopImmediatePropagation(); if (e.pointerType !== 'touch' || inBox) e.preventDefault(); st.prev.focus({preventScroll: true});
        const was = st.sel.includes(key), inside = inBox && st.sel.length && !h && (was || !key || FIXED.has(piece(st, key)?.role) || st.sel.some(k => els(st, k).some(x => x.contains(hit) || hit.contains(x))));
        if (!h && (e.shiftKey || e.metaKey || e.ctrlKey) && key) { choose(st, was ? st.sel.filter(k => k !== key) : [...st.sel, key]); return; }
        if (!h && !was && !inside) choose(st, [key]);
        if (!st.sel.length || FIXED.has(piece(st, st.sel[0])?.role)) return;
        const c = rectOf(els(st, st.sel[0]).slice(0, 1)) || {x: e.clientX, y: e.clientY, w: 0, h: 0}, cx = c.x + c.w / 2, cy = c.y + c.h / 2;
        const d = st.drag = {mode: h || 'move', x: e.clientX, y: e.clientY, cx, cy, r0: Math.max(8, Math.hypot(e.clientX - cx, e.clientY - cy)), a0: Math.atan2(e.clientY - cy, e.clientX - cx), was: was || inside, hit, live: null, k: 1, a: 0, ux: 0, uy: 0, id: e.pointerId};
        const move = ev => { if (ev.pointerId !== d.id) return; const dx = ev.clientX - d.x, dy = ev.clientY - d.y; if (!d.live) { if (Math.hypot(dx, dy) < 4) return; d.live = lift(st, d.mode === 'move' ? matesOf(st) : []); st.prev.classList.add('is-moving'); }
            ev.preventDefault();
            if (d.mode === 'move') { d.live.forEach((o, i) => { const [ux, uy] = toUnits(o.g, dx, dy); if (!i) { d.ux = ux; d.uy = uy; } o.g.setAttribute('transform', `translate(${ux} ${uy})`); }); }
            else if (d.mode === 'size') { d.k = clamp(Math.hypot(ev.clientX - d.cx, ev.clientY - d.cy) / d.r0, .05, 20); d.live.forEach(o => o.g.setAttribute('transform', `translate(${o.cx} ${o.cy}) scale(${d.k}) translate(${-o.cx} ${-o.cy})`)); }
            else { d.a = (Math.atan2(ev.clientY - d.cy, ev.clientX - d.cx) - d.a0) * 180 / Math.PI; if (ev.shiftKey) d.a = Math.round(d.a / 15) * 15; d.live.forEach(o => o.g.setAttribute('transform', `rotate(${d.a} ${o.cx} ${o.cy})`)); }
            overlay(st); };
        const end = ev => { if (ev.pointerId !== d.id) return; window.removeEventListener('pointermove', move, true); window.removeEventListener('pointerup', end, true); window.removeEventListener('pointercancel', end, true); st.drag = null; st.prev.classList.remove('is-moving');
            if (!d.live) { if (ev.type === 'pointerup' && d.mode === 'move' && d.was && d.hit) { const at = d.hit.getAttribute('data-rk'), next = st.sel[0] === at ? upOf(st, d.hit)?.getAttribute('data-rk') : at; if (next && next !== st.sel[0]) choose(st, [next]); } return; } // déjà choisi, touché de nouveau : le morceau qui le contient
            if (ev.type === 'pointercancel') { st.api.redraw(); return; }
            const k = scaleOf(st) || 1; if (d.mode === 'move') put(st, (key2, c2) => ({dx: r1((c2.dx || 0) + d.ux / k), dy: r1((c2.dy || 0) + d.uy / k)}), matesOf(st)); else if (d.mode === 'size') put(st, (key2, c2) => ({s: Math.round((c2.s ?? 1) * d.k * 100) / 100})); else put(st, (key2, c2) => { let a = (c2.r || 0) + d.a; a = ((a + 180) % 360 + 360) % 360 - 180; return {r: Math.round(a)}; });
            st.card = ''; };
        window.addEventListener('pointermove', move, true); window.addEventListener('pointerup', end, true); window.addEventListener('pointercancel', end, true);
    }
    function hover(st, e) {
        if (!st.on || st.drag || e.pointerType === 'touch' || !st.over) return; const box = st.over.querySelector('.h-rf-hov'), t = performance.now(); if (t - (st.hovT || 0) < 40) return; st.hovT = t;
        const el = pick(st, e.clientX, e.clientY), k = el?.getAttribute('data-rk'), p = k && piece(st, k); if (!p || FIXED.has(p.role) || st.sel.includes(k)) { box.hidden = true; return; } boxAt(st, rectOf([el]), box); box.firstChild.textContent = p.name;
    }
    function keys(st, e) {
        if (!st.on || !st.sel.length || e.target !== st.prev || e.altKey) return; const step = e.shiftKey ? 10 : 1, mv = {ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step]}[e.key];
        if (mv && !e.metaKey && !e.ctrlKey) { if (FIXED.has(piece(st, st.sel[0])?.role)) return; put(st, (k, c) => ({dx: r1((c.dx || 0) + mv[0]), dy: r1((c.dy || 0) + mv[1])}), matesOf(st)); st.card = ''; }
        else if (e.key === 'Escape') { choose(st, []); }
        else if ((e.key === 'Delete' || e.key === 'Backspace') && !e.metaKey && !e.ctrlKey) hide(st);
        else return; e.preventDefault(); e.stopPropagation();
    }
    function listen(st) {
        if (st.bound) return; st.bound = true; const p = st.prev;
        p.addEventListener('pointerdown', e => down(st, e), true); p.addEventListener('pointermove', e => hover(st, e)); p.addEventListener('pointerleave', () => { const h = st.over?.querySelector('.h-rf-hov'); if (h) h.hidden = true; });
        p.addEventListener('click', e => { if (st.on && !e.target.closest?.('button, input, select, a[href], .h-dgp-play')) { e.stopPropagation(); e.preventDefault(); } }, true); // un clic choisit un morceau : ni bulle, ni fiche ouverte
        p.addEventListener('dblclick', e => { if (!st.on) return; e.stopPropagation(); e.preventDefault(); st.el?.querySelector('[data-rf-t]')?.focus(); }, true);
        p.addEventListener('keydown', e => keys(st, e), true); p.addEventListener('scroll', () => st.on && overlay(st), {passive: true});
        if (window.ResizeObserver) new ResizeObserver(() => { if (st.on && st.m && p.isConnected) overlay(st); }).observe(p);
        // un fond de carte ou un dessin qui arrive après coup remplace l'image : on redemande un dessin dont chaque morceau est repérable
        new MutationObserver(() => { if (!st.on || st.wait || st.drag || st.before || !p.querySelector('svg') || p.querySelector('[data-rk]')) return; st.wait = setTimeout(() => { st.wait = 0; if (st.on && p.isConnected && !p.querySelector('[data-rk]')) st.api?.redraw(); }, 120); }).observe(p, {childList: true, subtree: true});
    }

    /* ═════════ Dessiner : appelé par l'éditeur quand l'onglet est ouvert ═════════ */
    function render(prev, draw) { const st = stateOf(prev), M = R().marked && RC() ? R().marked(draw, {bare: !!st.before}) : null; if (!M) return draw(); st.m = M; st.info = new Map(); return M.out; }
    /** un diagramme reçu (fichier, code collé) : ses retouches passent par le même tri que le dessin avant de servir aux réglages */
    const sorted = new WeakSet();
    function tidy(st) { const o = st.api.spec()?.o, rd = o?.rd; if (!rd || !RC() || sorted.has(rd)) return; const c = RC().clean(rd); if (!c) delete o.rd; else if (JSON.stringify(c) !== JSON.stringify(rd)) { o.rd = c; sorted.add(c); } else sorted.add(rd); }
    function after(prev, spec, api) {
        const st = stateOf(prev); st.api = {...(st.api || {}), ...api, prev}; tidy(st); st.on = true; prev.classList.add('is-refaire'); prev.tabIndex = 0; prev.setAttribute('aria-label', T('Le dessin : touche un morceau pour le changer, les flèches le déplacent')); listen(st);
        if (!st.hist.length) snapNow(st);
        const have = new Set((st.m?.pieces || []).map(p => p.key)), kept = st.sel.filter(k => have.has(k)); if (kept.length !== st.sel.length) st.sel = kept;
        overlay(st); paint(st);
    }
    /** ◧ le dessin d'avant, le temps d'un coup d'œil : rien n'est changé dans le diagramme */
    function seeBefore(st, on) { st.before = !!on && !!rdOf(st); st.card = ''; st.api.redraw(); }
    function leave(prev) { const st = states.get(prev); if (!st?.on) return; st.on = false; st.before = false; st.el?._rfAbort?.abort(); st.over?.remove(); st.over = null; prev.classList.remove('is-refaire', 'is-moving'); prev.removeAttribute('aria-label'); prev.removeAttribute('tabindex'); st.m = null; }
    function choose(st, sel, {focus = false} = {}) {
        sel = [...new Set(sel)].slice(0, 200); const same = sel.length === st.sel.length && sel.every((k, i) => k === st.sel[i]); if (same) return; const kin = k => piece(st, k)?.role; if (st.all && (sel.length !== 1 || kin(sel[0]) !== kin(st.sel[0]) || !(piece(st, sel[0])?.n > 1))) st.all = false; st.sel = sel;
        st.card = ''; overlay(st); paint(st); const say = st.el?.querySelector('[data-rf-say]'); if (say) say.textContent = sel.length === 1 ? T('Morceau choisi : {n}', {n: piece(st, sel[0])?.name || ''}) : sel.length ? T('{n} morceaux choisis', {n: sel.length}) : '';
        if (sel.length && st.el) { const row = [...st.el.querySelectorAll('[data-rf-row]')].find(x => x.dataset.rfRow === sel[0]); const lst = st.el.querySelector('[data-rf-list]'); if (row && lst) { const a = row.getBoundingClientRect(), b = lst.getBoundingClientRect(); if (a.height && a.top < b.top) lst.scrollTop -= b.top - a.top + 4; else if (a.height && a.bottom > b.bottom) lst.scrollTop += a.bottom - b.bottom + 4; } // seulement la liste : la page ne bouge pas
            if (focus) st.el.querySelector('[data-rf-card] input, [data-rf-card] textarea, [data-rf-card] button')?.focus({preventScroll: true}); }
    }
    function hide(st) { const before = JSON.stringify(rdOf(st)), off = targets(st).every(k => curOf(st, k).h); put(st, {h: off ? 0 : 1}, matesOf(st)); st.card = ''; if (!off) A()?.undoToast?.(st.sel.length > 1 || st.all ? T('Morceaux cachés : ils restent dans la liste.') : T('« {n} » est caché : il reste dans la liste.', {n: piece(st, st.sel[0])?.name || ''}), {undo: () => { write(st, JSON.parse(before)); st.card = ''; }}); }

    /* ═════════ Le panneau ═════════ */
    const infoOf = (st, key) => { if (!st.info) st.info = new Map(); if (!st.info.has(key)) st.info.set(key, RC().info(st.m.raw, key) || {texts: [], color: '', stroke: '', name: ''}); return st.info.get(key); };
    const back = (k, on) => (on ? `<button type="button" class="icon-button small" data-rf-del="${k}" title="${esc(T('Comme avant'))}" aria-label="${esc(T('Comme avant'))}">↺</button>` : '');
    const slider = (k, label, v, min, max, step, unit, on) => `<label class="h-rf-row is-range"><span>${esc(T(label))} <output data-rf-o="${k}">${esc(String(v))} ${unit}</output></span><input type="range" min="${min}" max="${max}" step="${step}" value="${esc(String(v))}" data-rf-r="${k}" data-unit="${unit}">${back(k, on)}</label>`;
    const colorRow = (k, label, on) => `<div class="h-rf-row"><span>${esc(T(label))}</span><span data-rf-c="${k}"></span>${back(k, on)}</div>`;
    const radios = (name, list, v) => `<div class="h-rf-radios">${list.map(([k, l, pros]) => `<label class="ui-radio"><input type="radio" name="${name}" value="${esc(k)}"${String(v) === String(k) ? ' checked' : ''}><span>${esc(l)}${pros ? `<small>${esc(pros)}</small>` : ''}</span></label>`).join('')}</div>`;
    let uid = 0;
    function cardHtml(st) {
        if (!st.sel.length) return `<p class="h-rf-empty">👆 ${esc(T('Touche un morceau du dessin, ou choisis-le dans la liste : sa couleur, son texte, sa taille, sa place… tout se change.'))}</p>`;
        const n = st.sel.length, key = st.sel[0], p = piece(st, key) || {name: key, role: '', n: 1}, i = infoOf(st, key), c = curOf(st, st.all ? `${p.role}:*` : key), many = st.all || n > 1, id = ++uid, pct = v => Math.round(v * 100), fixed = FIXED.has(p.role), texts = i.texts || [], tv = Array.isArray(c.t) ? c.t : typeof c.t === 'string' ? [c.t] : [];
        const txt = (s, j) => { const v = tv[j] ?? s; return `<label class="h-rf-row is-text"><span>${esc(texts.length > 1 ? T('Texte {n}', {n: j + 1}) : T('Texte'))}${i.same ? ` ×${i.same}` : ''}</span><textarea rows="${Math.min(5, String(v).split('\n').length)}" maxlength="600" data-rf-t="${j}">${esc(v)}</textarea></label>`; };
        const group = p.group || T('Les pareils'), mates = matesAll(st), legend = chipsOf(st), hidden = !!c.h, changed = Object.keys((rdOf(st)?.m || {})[st.all ? `${p.role}:*` : key] || {}).length > 0;
        return `<header class="h-rf-head"><b>${esc(n > 1 ? T('{n} morceaux choisis', {n}) : p.name)}</b>${n === 1 && p.up ? `<button type="button" class="link-button" data-rf-up="${esc(p.up)}">↰ ${esc(piece(st, p.up)?.name || '')}</button>` : ''}<button type="button" class="icon-button small" data-rf-none title="${esc(T('Ne plus choisir'))}" aria-label="${esc(T('Ne plus choisir'))}">×</button></header>
            ${n === 1 && p.n > 1 ? `<fieldset class="h-rf-who"><legend>${esc(T('Ce que je change vaut pour'))}</legend>${radios('rfwho' + id, [['one', T('Ce morceau seulement')], ['all', T('Tous les pareils : {g} ({n})', {g: group.toLowerCase(), n: p.n})]], st.all ? 'all' : 'one')}</fieldset>` : ''}
            ${i.color || many ? colorRow('c', 'Couleur', !!c.c) : ''}${legend.length ? `<p class="h-rf-tip">${esc(T('La légende prend la même couleur : {list}', {list: legend.slice(0, 4).map(k => `« ${piece(st, k)?.name || ''} »`).join(', ')}))}</p>` : ''}
            ${many ? '' : texts.slice(0, 3).map(txt).join('')}
            ${fixed ? '' : slider('s', 'Taille', pct(c.s ?? 1), 10, 400, 5, '%', c.s !== undefined)}
            ${fixed ? '' : `<p class="h-rf-tip">${esc(T('Sa place : fais-le glisser dans le dessin, ou les flèches du clavier.'))} ${c.dx || c.dy ? `<button type="button" class="link-button" data-rf-del="dx dy">↺ ${esc(T('À sa place d’avant'))}</button>` : ''}</p><p class="h-rf-out" data-rf-out hidden>⚠ ${esc(T('Il dépasse du dessin : ce qui dépasse ne se verra pas.'))}</p>${mates.length ? `<label class="checkbox-line h-rf-mates"><input type="checkbox" data-rf-mates${opened().mates === 0 ? '' : ' checked'}><span>${esc(T('Ses textes le suivent : {list}', {list: mates.map(k => `« ${piece(st, k)?.name || ''} »`).join(', ')}))}</span></label>` : ''}`}
            <div class="h-rf-acts">${fixed ? '' : `<button type="button" class="button small secondary" data-rf-hide>${hidden ? '👁 ' + esc(T('Montrer')) : '🙈 ' + esc(T('Cacher'))}</button>`}${fixed ? '' : `<button type="button" class="button small secondary" data-rf-img>🖼 ${esc(c.img ? T('Changer l’image…') : T('Une image à la place…'))}</button>`}${c.img ? `<button type="button" class="button small secondary" data-rf-del="img iw">× ${esc(T('Enlever l’image'))}</button>` : ''}${changed ? `<button type="button" class="button small secondary" data-rf-reset>↺ ${esc(T('Comme avant'))}</button>` : ''}</div>
            <details class="h-rf-adv" data-rf-open="adv"${opened().adv ? ' open' : ''}><summary>⚙️ ${esc(T('Réglages avancés'))} ▸</summary><div class="h-rf-grid">
                ${fixed ? '' : `<div class="h-rf-row"><span>${esc(T('Place'))}</span><span class="h-rf-xy"><label>→ <input type="number" step="1" value="${c.dx || 0}" data-rf-n="dx" aria-label="${esc(T('Vers la droite'))}"></label><label>↓ <input type="number" step="1" value="${c.dy || 0}" data-rf-n="dy" aria-label="${esc(T('Vers le bas'))}"></label></span></div>${slider('r', 'Tourner', c.r || 0, -180, 180, 1, '°', !!c.r)}`}
                ${slider('op', 'Transparence', 100 - pct(c.op ?? 1), 0, 100, 5, '%', c.op !== undefined)}
                ${colorRow('st', 'Couleur du contour', !!c.st)}${slider('sw', 'Épaisseur du contour', pct(c.sw ?? 1), 0, 600, 10, '%', c.sw !== undefined)}
                ${texts.length || many ? `<h5>${esc(T('Les textes'))}</h5>${colorRow('tc', 'Couleur du texte', !!c.tc)}${slider('ts', 'Taille du texte', pct(c.ts ?? 1), 30, 400, 5, '%', c.ts !== undefined)}
                    <div class="h-rf-row"><span>${esc(T('Police'))}</span><button type="button" class="button small secondary" data-rf-font${c.f ? ` style="font-family:'${esc(c.f)}'"` : ''}>Aa ${esc(c.f || T('Celle du dessin'))}</button>${back('f', !!c.f)}</div>
                    <div class="h-rf-row"><span>${esc(T('Style'))}</span><span class="h-rf-xy"><label class="checkbox-line"><input type="checkbox" data-rf-k="b"${c.b === 1 ? ' checked' : ''}> <b>${esc(T('Gras'))}</b></label><label class="checkbox-line"><input type="checkbox" data-rf-k="i"${c.i === 1 ? ' checked' : ''}> <i>${esc(T('Italique'))}</i></label></span>${back('b i', c.b !== undefined || c.i !== undefined)}</div>` : ''}
                ${!many && texts.length > 3 ? texts.slice(3).map((s, j) => txt(s, j + 3)).join('') : ''}
                ${fixed ? '' : `<h5>${esc(T('Devant ou derrière'))}</h5>${radios('rfz' + id, [['0', T('À sa place')], ['1', T('Devant tout')], ['-1', T('Derrière tout')]], c.z || 0)}`}
                ${c.img ? `<h5>${esc(T('L’image'))}</h5>${radios('rffit' + id, [['cover', T('Remplit le morceau')], ['contain', T('Entière')], ['fill', T('Étirée comme le morceau')]], c.img.fit || 'cover')}${radios('rfshape' + id, [['', T('Rectangle')], ['round', T('Ronde')], ['piece', T('La forme du morceau')]], c.img.shape || '')}` : ''}
            </div></details>`;
    }
    const DOORS = [
        ['piece', '✏', 'Redessiner ce morceau', 'trait par trait, dans le Dessin vectoriel ; il revient à sa place', 'sa forme ne change plus avec les chiffres (sa place et sa taille, si)'],
        ['vector', '✏', 'Tout le dessin dans le Dessin vectoriel', 'chaque morceau à part et nommé, tout est possible', 'ce que tu y redessines ne revient pas dans le diagramme'],
        ['layout', '📐', 'Dans l’atelier de mise en page', 'un bloc par morceau, avec tes textes et tes photos autour', 'une page figée : elle ne suit plus les chiffres'],
        ['retouch', '🎚️', 'Dans la Retouche des photos', 'effets, filtres, papier ancien…', 'une seule image, sans morceaux'],
        ['code', '</>', 'En code', 'tout le diagramme en texte, pour ceux qui aiment ça', 'il faut connaître un peu'],
    ];
    const canDoor = {piece: () => !!(ext.openVectorEditor && RC()?.lift), vector: () => !!(ext.diagramCalques?.toVector && ext.openVectorEditor), layout: () => !!ext.layoutKit?.openEditor, retouch: () => !!(ext.sendTo && ext.retouchMedia), code: () => !!ext.diagramCodeTab};
    function shell(st) {
        const own = !st.prev.closest('.h-dg-dlg')?.querySelector('[data-dg-undo]'), o = opened();
        st.el.innerHTML = `<div class="h-rf" data-rf><p class="ui-hint">${esc(T('Refais le dessin à ton goût, morceau par morceau. Les chiffres continuent de suivre ta base, et rien n’est perdu : ↺ remet le dessin d’avant.'))}</p>
            <div class="h-rf-acts">${own ? `<button type="button" class="button small secondary" data-rf-undo disabled title="${esc(T('Défaire'))}" aria-label="${esc(T('Défaire'))}">↶</button><button type="button" class="button small secondary" data-rf-redo disabled title="${esc(T('Refaire'))}" aria-label="${esc(T('Refaire'))}">↷</button>` : ''}<button type="button" class="button small secondary" data-rf-before aria-pressed="false" hidden></button></div>
            <section class="h-rf-card" data-rf-card></section>
            <details class="h-rf-sec" data-rf-open="list"${o.list === 0 ? '' : ' open'}><summary>${esc(T('Tous les morceaux'))} <small data-rf-count></small></summary><input type="search" class="h-rf-q" data-rf-q value="${esc(st.q)}" placeholder="${esc(T('Chercher un morceau'))}" aria-label="${esc(T('Chercher un morceau'))}"><div data-rf-list></div></details>
            <section class="h-rf-all" data-rf-all></section>
            <details class="h-rf-sec" data-rf-open="deep"${o.deep ? ' open' : ''}><summary>⚙️ ${esc(T('Refaire à fond'))} ▸</summary><p class="ui-hint">${esc(T('Le dessin s’ouvre dans un autre outil, morceaux séparés. Ton diagramme reste ici, intact.'))}</p><div class="h-rf-doors">${DOORS.filter(d => canDoor[d[0]]()).map(([k, ic, l, plus, minus]) => `<button type="button" class="h-rf-door" data-rf-door="${k}"><b>${ic === '</>' ? '&lt;/&gt;' : ic} ${esc(T(l))}</b><small>✓ ${esc(T(plus))}</small><small>✗ ${esc(T(minus))}</small></button>`).join('')}</div></details>
            <p class="sr-only" data-rf-say aria-live="polite"></p></div>`;
        st.card = ''; undoBtns(st);
    }
    const AUTO = {a: 'Les formes', t: 'Les textes', f: 'Les autres formes'};
    function listHtml(st) {
        const q = fold(st.q.trim()), groups = new Map(), m = rdOf(st)?.m || {}, RANK = {a: 1, t: 2, f: 3}, L = (st.m?.pieces || []).filter(p => !q || fold(`${p.name} ${p.group}`).includes(q)).map((p, i) => [RANK[p.role] || 0, i, p]).sort((x, y) => x[0] - y[0] || x[1] - y[1]).map(x => x[2]); // d'abord les morceaux nommés, puis les formes, les textes, le reste
        L.forEach(p => { const g = p.group || (p.n > 1 ? T(AUTO[p.role] || 'Les pareils') : ''); if (!groups.has(g)) groups.set(g, []); groups.get(g).push(p); });
        if (!L.length) return `<p class="muted">${esc(T('Aucun morceau de ce nom.'))}</p>`;
        const row = p => { const c = curOf(st, p.key), own = m[p.key]; return `<li><button type="button" class="icon-button small" data-rf-eye="${esc(p.key)}" aria-pressed="${c.h ? 'false' : 'true'}" title="${esc(c.h ? T('Montrer') : T('Cacher'))}" aria-label="${esc((c.h ? T('Montrer') : T('Cacher')) + ' ' + p.name)}">${c.h ? '🙈' : '👁'}</button><button type="button" class="h-rf-name${st.sel.includes(p.key) ? ' is-on' : ''}${c.h ? ' is-off' : ''}" data-rf-row="${esc(p.key)}" aria-pressed="${st.sel.includes(p.key)}">${c.c ? `<i style="background:${esc(c.c)}"></i>` : ''}<span>${esc(p.name)}</span>${own ? '<em aria-hidden="true">●</em>' : ''}</button></li>`; };
        return [...groups].map(([g, list], gi) => { const all = st.more.has(g) || q; const shown = all ? list.slice(0, 600) : list.slice(0, LIST), more = list.length - shown.length; return `${g ? `<h5>${esc(g)} <small>${list.length}</small></h5>` : ''}<ul>${shown.map(row).join('')}</ul>${more > 0 && !all ? `<button type="button" class="link-button" data-rf-more="${gi}">${esc(T('Voir les {n} autres', {n: more}))}</button>` : more > 0 ? `<p class="muted">${esc(T('… et {n} autres : cherche-les par leur nom.', {n: more}))}</p>` : ''}`; }).join('');
    }
    function allHtml(st) {
        const rd = rdOf(st), n = Object.keys(rd?.m || {}).length; if (!n) return ''; const s = RC().stats(st.m.raw, rd), zz = s.asleep;
        return `<p><b>${esc(T('Retouches : {n}', {n}))}</b>${zz.length ? ` <small>${esc(T('dont {n} en sommeil : leur morceau n’est plus dans le dessin (une donnée changée, un nom masqué). Elles reviendront avec lui.', {n: zz.length}))}</small>` : ''}</p><div class="h-rf-acts"><button type="button" class="button small secondary" data-rf-clear>↺ ${esc(T('Remettre tout le dessin d’avant'))}</button>${zz.length ? `<button type="button" class="button small secondary" data-rf-wake>${esc(T('Oublier celles en sommeil'))}</button>` : ''}${ext.diagramData?.saveModel ? `<button type="button" class="button small secondary" data-rf-model>💾 ${esc(T('Garder comme mon modèle…'))}</button>` : ''}</div>`;
    }
    /** tout remettre à jour, sans toucher au champ où l'on écrit */
    function paint(st) {
        const el = st.el; if (!el?.isConnected || !el.querySelector('[data-rf]') || !st.m) return;
        const lst = el.querySelector('[data-rf-list]'), ls = JSON.stringify([st.m.pieces.map(p => p.key + p.name), rdOf(st)?.m && Object.entries(rdOf(st).m).map(([k, v]) => [k, v.h, v.c]), st.sel, st.q, [...st.more]]);
        if (ls !== st.listSig) { st.listSig = ls; const y = lst.scrollTop; lst.innerHTML = listHtml(st); lst.scrollTop = y; }
        const bf = el.querySelector('[data-rf-before]'); bf.hidden = !rdOf(st); bf.setAttribute('aria-pressed', String(!!st.before)); bf.textContent = st.before ? '◧ ' + T('Revenir à mon dessin') : '◧ ' + T('Voir avant');
        el.querySelector('[data-rf-count]').textContent = `(${st.m.pieces.length})`; el.querySelector('[data-rf-all]').innerHTML = allHtml(st);
        el.querySelector('[data-rf-door="piece"]')?.toggleAttribute('disabled', st.sel.length !== 1 || FIXED.has(piece(st, st.sel[0])?.role));
        const sig = JSON.stringify([st.sel, st.all]); if (st.card === sig || st.hold) return; st.card = sig;
        const card = el.querySelector('[data-rf-card]'), f = document.activeElement, keep = card.contains(f) ? ['rfT', 'rfN', 'rfR', 'rfK'].map(k => [k, f.dataset?.[k]]).find(x => x[1] !== undefined) : null; card.innerHTML = cardHtml(st);
        const c = st.sel.length ? curOf(st, st.all ? `${piece(st, st.sel[0])?.role}:*` : st.sel[0]) : {}, i = st.sel.length ? infoOf(st, st.sel[0]) : {};
        const init = {c: c.c || i.color || '#4e79a7', st: c.st || i.stroke || '#1d1d1f', tc: c.tc || '#1d1d1f'};
        card.querySelectorAll('[data-rf-c]').forEach(h => { const k = h.dataset.rfC, F = UI()?.colorField?.({value: init[k]}); if (!F) return; h.append(F); F.input.addEventListener('input', () => { put(st, {[k]: F.input.value}, k === 'c' ? chipsOf(st) : []); }); F.input.addEventListener('change', () => { snapNow(st); st.card = ''; }); });
        if (keep) card.querySelector(`[data-${keep[0].replace(/[A-Z]/g, x => '-' + x.toLowerCase())}="${keep[1]}"]`)?.focus({preventScroll: true});
    }
    function textPut(st) {
        const key = st.sel[0], i = infoOf(st, key); if (i.same) { const a = st.el.querySelector('[data-rf-t="0"]'); if (a) put(st, a.value === i.texts[0] ? {t: undefined, w: undefined} : {t: a.value, w: RC().markOf(i).w}); return; } // le même mot partout : réécrit partout
        const n = (i.texts || []).length, c = curOf(st, key), old = Array.isArray(c.t) ? c.t : typeof c.t === 'string' ? [c.t] : [], t = Array.from({length: Math.min(12, n)}, (_, j) => old[j] ?? null);
        st.el.querySelectorAll('[data-rf-t]').forEach(a => { const j = Number(a.dataset.rfT); t[j] = a.value === i.texts[j] ? null : a.value; });
        put(st, t.some(x => x !== null) ? {t, w: RC().markOf(i).w} : {t: undefined, w: undefined});
    }
    function pane(el, api) {
        const prev = api.prev, st = stateOf(prev); st.api = {...(st.api || {}), ...api}; st.el = el; st.listSig = ''; shell(st); css();
        el._rfAbort?.abort(); const ac = new AbortController(), sig = {signal: ac.signal}; el._rfAbort = ac;
        if (st.on) paint(st); else st.api.redraw();
        const live = t => { const v = Number(t.value), k = t.dataset.rfR, o = el.querySelector(`[data-rf-o="${k}"]`); if (o) o.textContent = `${v} ${t.dataset.unit}`; put(st, {[k]: k === 'r' ? v : k === 'op' ? (100 - v) / 100 : v / 100}); };
        el.addEventListener('input', e => { const t = e.target; if (t.matches('[data-rf-r]')) live(t); else if (t.matches('[data-rf-t]')) { t.rows = Math.min(5, t.value.split('\n').length); textPut(st); } else if (t.matches('[data-rf-n]')) { const k = t.dataset.rfN, d = (Number(t.value) || 0) - (curOf(st, targets(st)[0])[k] || 0); put(st, (key, c) => ({[k]: r1((c[k] || 0) + d)}), matesOf(st)); } else if (t.matches('[data-rf-q]')) { st.q = t.value; paint(st); } }, sig);
        el.addEventListener('pointerdown', () => { st.hold = true; const up = () => { window.removeEventListener('pointerup', up, true); window.removeEventListener('pointercancel', up, true); setTimeout(() => { st.hold = false; paint(st); }, 0); }; window.addEventListener('pointerup', up, true); window.addEventListener('pointercancel', up, true); }, sig);
        el.addEventListener('change', e => { const t = e.target; if (t.matches('[data-rf-r], [data-rf-n], [data-rf-t], [data-rf-k]')) st.card = ''; if (t.matches('[data-rf-k]')) put(st, {[t.dataset.rfK]: t.checked ? 1 : 0}); else if (t.matches('[data-rf-mates]')) { keepOpen('mates', t.checked); overlay(st); }
            else if (t.type === 'radio' && t.checked) { const n = t.name.replace(/\d+$/, ''); if (n === 'rfwho') { st.all = t.value === 'all'; st.card = ''; overlay(st); paint(st); } else if (n === 'rfz') put(st, {z: Number(t.value) || 0}); else if (n === 'rffit' || n === 'rfshape') put(st, (k, c) => (c.img ? {img: {...c.img, [n === 'rffit' ? 'fit' : 'shape']: t.value}} : undefined)); } }, sig);
        el.addEventListener('toggle', e => { const d = e.target; if (d.matches?.('[data-rf-open]')) keepOpen(d.dataset.rfOpen, d.open); }, {...sig, capture: true});
        el.addEventListener('click', async e => {
            const b = e.target.closest('button'); if (!b || !el.contains(b)) return; const D = b.dataset;
            if (D.rfRow !== undefined) return choose(st, e.shiftKey || e.metaKey || e.ctrlKey ? (st.sel.includes(D.rfRow) ? st.sel.filter(k => k !== D.rfRow) : [...st.sel, D.rfRow]) : [D.rfRow]);
            if (D.rfEye !== undefined) { const h = curOf(st, D.rfEye).h ? 0 : 1; let rd = rdOf(st) || {W: st.m?.W, m: {}}; [D.rfEye, ...(opened().mates === 0 ? [] : RC().mates(st.m.raw, [D.rfEye]))].forEach(k => { rd = RC().merge(rd || {W: st.m?.W, m: {}}, k, norm(st, k, {h})); }); write(st, rd); st.card = ''; return; }
            if (D.rfMore !== undefined) { const h = b.previousElementSibling?.previousElementSibling, g = h?.matches?.('h5') ? h.firstChild.textContent.trim() : ''; st.more.add(g); return paint(st); }
            if (D.rfUp !== undefined) return choose(st, [D.rfUp]);
            if (D.rfDel !== undefined) { const p = {}; D.rfDel.split(' ').forEach(k => { p[k] = undefined; }); put(st, p, 'dx' in p ? matesOf(st) : 'c' in p ? chipsOf(st) : []); st.card = ''; return; }
            if (b.hasAttribute('data-rf-none')) return choose(st, []);
            if (b.hasAttribute('data-rf-hide')) return hide(st);
            if (b.hasAttribute('data-rf-before')) return seeBefore(st, !st.before);
            if (b.hasAttribute('data-rf-undo')) return travel(st, -1);
            if (b.hasAttribute('data-rf-redo')) return travel(st, 1);
            if (b.hasAttribute('data-rf-reset')) { const before = JSON.stringify(rdOf(st)); let rd = rdOf(st); targets(st).forEach(k => { rd = RC().merge(rd, k, null); }); matesOf(st).forEach(k => { if (rd?.m?.[k]) rd = RC().merge(rd, k, {dx: undefined, dy: undefined, h: undefined}); }); chipsOf(st).forEach(k => { if (rd?.m?.[k]) rd = RC().merge(rd, k, {c: undefined}); }); write(st, rd); st.card = ''; A()?.undoToast?.(T('Comme avant.'), {undo: () => { write(st, JSON.parse(before)); st.card = ''; }}); return; }
            if (b.hasAttribute('data-rf-clear')) { const before = JSON.stringify(rdOf(st)); write(st, null); st.card = ''; A()?.undoToast?.(T('Le dessin d’avant est remis.'), {undo: () => { write(st, JSON.parse(before)); st.card = ''; }}); return; }
            if (b.hasAttribute('data-rf-wake')) { const before = JSON.stringify(rdOf(st)), Z = new Set(RC().stats(st.m.raw, rdOf(st)).asleep), rd = rdOf(st); write(st, RC().clean({...rd, m: Object.fromEntries(Object.entries(rd.m).filter(([k]) => !Z.has(k)))})); A()?.undoToast?.(T('Retouches en sommeil oubliées.'), {undo: () => write(st, JSON.parse(before))}); return; }
            if (b.hasAttribute('data-rf-font')) { const i = infoOf(st, st.sel[0]), f = await UI()?.openFontPicker?.({value: curOf(st, targets(st)[0]).f || '', sample: i.texts?.[0] || T('Baptêmes et sépultures'), title: T('Police du morceau')}); if (f) { put(st, {f: String(f)}); st.card = ''; } return; }
            if (b.hasAttribute('data-rf-img')) return pickImage(st);
            if (b.hasAttribute('data-rf-model')) return keepModel(st, b);
            if (D.rfDoor) return door(st, D.rfDoor, b);
        }, sig);
    }

    /* ═════════ Une image à la place ═════════ */
    /** une image de la base → réduite (900 px au plus), en data: ; transparente : PNG ou WebP, sinon JPEG */
    async function shrink(url, max = 900, limit = 600e3) {
        const r = await fetch(url); if (!r.ok) throw new Error(T('Image illisible.')); const img = new Image(), u = URL.createObjectURL(await r.blob());
        try { await new Promise((ok, ko) => { img.onload = ok; img.onerror = () => ko(new Error(T('Image illisible.'))); img.src = u; });
            for (let k = Math.min(1, max / Math.max(img.naturalWidth || max, img.naturalHeight || max)), i = 0; i < 9; i++, k *= .75) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round((img.naturalWidth || max) * k)); c.height = Math.max(1, Math.round((img.naturalHeight || max) * k)); const g = c.getContext('2d'); g.drawImage(img, 0, 0, c.width, c.height); const px = g.getImageData(0, 0, c.width, c.height).data; let clear = false; for (let j = 3; j < px.length; j += 397 * 4) if (px[j] < 250) { clear = true; break; }
                const d = c.toDataURL(clear ? 'image/png' : 'image/jpeg', .86); if (d.length <= limit) return d; }
            throw new Error(T('Image trop grosse, même réduite.'));
        } finally { URL.revokeObjectURL(u); }
    }
    const noRoom = () => T('Plus de place pour une image de plus dans ce dessin : enlève d’abord une image, ou garde ce diagramme et continue dans un autre.');
    async function pickImage(st) {
        const P = window.LCNDA_PICKER; if (!P?.openMediaPicker) return toast(T('Le choix d’image n’est pas chargé.'), 'error');
        const it = await P.openMediaPicker({types: ['image'], title: T('L’image à mettre à la place')}); if (!it?.filename) return;
        try {
            let cf = !!(window.LCNDA_VIS?.isMasked?.(it)); try { const v = await A().api('vis_get', {kind: 'media', id: it.id}); cf = cf || !!(v?.confidential || v?.masked || v?.blocked); } catch (_) { cf = true; } // on ne sait pas : elle ne sort pas
            const k = st.sel[0], i = infoOf(st, k), T1 = targets(st), left = RC().room(rdOf(st), T1) / Math.max(1, T1.length), px = Math.round(clamp(Math.max(i.box?.w || 0, i.box?.h || 0) * (curOf(st, k).s || 1) * 3, 240, 900)); // à la taille du morceau : une vingtaine de photos tiennent dans un dessin
            if (left < 12e3) return toast(noRoom(), 'error'); const href = await shrink(`media/${encodeURIComponent(it.filename)}`, px, Math.min(6e5, left)); put(st, (key, c) => ({img: {...(c.img?.fit ? {fit: c.img.fit} : {}), ...(c.img?.shape ? {shape: c.img.shape} : {}), href, ...(cf ? {cf: 1} : {})}, iw: key.endsWith(':*') || st.sel.length > 1 ? undefined : RC().markOf(i).iw})); st.card = '';
            if (cf) toast(T('Cette image est confidentielle : elle se voit ici, mais elle est retirée de tout ce qui sort (export, impression, partage).'));
        } catch (e) { toast(e.message || String(e), 'error'); }
    }

    /* ═════════ ⚙️ Refaire à fond ═════════ */
    const shared = async st => { const I = ext.diagramsInternals; return I?.resolveLive ? I.resolveLive(st.api.spec(), {share: true}) : st.api.spec(); };
    async function door(st, k, btn) {
        btn.disabled = true;
        try {
            const spec = st.api.spec(), name = st.api.name?.() || spec.o?.title || T('Diagramme');
            if (k === 'code') return st.api.goTab?.('code');
            if (k === 'vector') return void await ext.diagramCalques.toVector(JSON.parse(JSON.stringify(spec)), {name, id: st.api.id?.() || 0});
            if (k === 'piece') return void await redrawPiece(st);
            if (k === 'layout') { const s = JSON.parse(JSON.stringify(await shared(st))); s.o = {...(s.o || {}), rd: s.o?.rd || {v: 1, m: {}}}; return void await toPage(R().svg(s), name, !!s.o.title); } // rd, même vide : le titre porte son nom
            if (k === 'retouch') { const I = ext.diagramsInternals, c = await I.svgToCanvas(R().svg(await shared(st)), 2, '#ffffff'), blob = await new Promise(ok => c.toBlob(ok, 'image/png')); return void await ext.sendTo('image', {blob}, {to: 'retouch', title: name}); }
        } catch (e) { toast(e.message || String(e), 'error'); } finally { btn.disabled = false; paint(st); }
    }
    /** ✏ un morceau redessiné à la main, puis reposé à sa place dans le diagramme */
    async function redrawPiece(st) {
        const key = st.sel[0]; if (!key || st.sel.length !== 1) return toast(T('Choisis d’abord un seul morceau.'), 'error'); const VI = ext.vectorInternals; if (!VI?.importSvgText || !VI.docSvg) throw new Error(T('Le Dessin vectoriel n’est pas chargé.'));
        const c = curOf(st, key), all = st.all, p = piece(st, key), i = infoOf(st, key), L = RC().lift(st.m.raw, key); if (!L) throw new Error(T('Ce morceau ne peut pas être pris à part.'));
        let svg = L.svg; if (c.c || c.st || c.sw || c.t || c.tc || c.f) { const only = {...c}; ['dx', 'dy', 's', 'r', 'op', 'h', 'img', 'iw', 'z'].forEach(x => delete only[x]); svg = RC().apply(L.svg, {v: 1, m: {[RC().pieces(L.svg)[0]?.key || key]: only}}); } // tel qu'il est maintenant
        const mine = c.img ? RC().svgText(c.img.href) : '', vb = mine && mine.match(/viewBox="\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)/), D = vb ? {w: Number(vb[1]), h: Number(vb[2]), m: c.img.m || 0} : L; if (vb) svg = mine; // déjà refait à la main : on continue ce dessin-là
        const objs = VI.importSvgText(svg); if (!objs.length) throw new Error(T('Ce morceau ne peut pas être pris à part.'));
        await ext.openVectorEditor({name: p?.name || T('Morceau'), doc: {w: D.w, h: D.h, bg: 'transparent', objs}, use: {label: T('✓ Remettre dans le diagramme'), run: async out => {
            const href = RC().svgHref(out); if (!href) throw new Error(T('Ce dessin est trop lourd, ou contient quelque chose qui ne peut pas revenir (300 Ko au plus).')); if (href.length > RC().room(rdOf(st), [key, `${p?.role}:*`])) throw new Error(noRoom());
            const was = st.sel, wasAll = st.all; st.sel = [key]; st.all = all; put(st, (k) => ({img: {href, fit: 'fill', m: D.m}, iw: k.endsWith(':*') ? undefined : RC().markOf(i).iw, c: undefined, st: undefined, sw: undefined, t: undefined, w: undefined, tc: undefined, f: undefined, ts: undefined, b: undefined, i: undefined})); st.sel = was; st.all = wasAll; st.card = ''; toast(T('« {n} » est redessiné.', {n: p?.name || ''})); }}});
    }
    /** 📐 une page : un bloc par morceau, à sa place */
    async function toPage(svg, name, titled = false) {
        const seen = RC().info(svg, 'titre')?.texts?.join(' ').replace(/\s+/g, ' ').trim(), head = seen || (titled ? '' : name); // réécrit : le nouveau ; caché : pas de titre
        const Kit = ext.layoutKit, L = RC().explode(svg, 160), vb = String((svg.match(/viewBox="([^"]+)"/) || [])[1] || '0 0 900 600').split(/[\s,]+/).map(Number), W = vb[2] || 900, H = vb[3] || 600, top = head ? 42 : 20, doc = Kit.themeDoc((Kit.THEMES || [])[0], ''); doc.title = name;
        const k = Math.min(170 / W, 220 / H), x0 = (210 - W * k) / 2, y0 = top, b64 = s => btoa(unescape(encodeURIComponent(s)));
        const items = [...(head ? [Kit.textItem({x: x0, y: 20, w: Math.max(60, W * k), h: 20, html: `<p data-ps="ps-title">${esc(head)}</p>`, name: T('Titre')})] : []), ...L.filter(x => x.key !== 'titre').map(x => Kit.shapeItem('frame', {x: x0 + (x.box.x - vb[0]) * k, y: y0 + (x.box.y - vb[1]) * k, w: Math.max(.5, x.box.w * k), h: Math.max(.5, x.box.h * k), src: 'data:image/svg+xml;base64,' + b64(x.svg), srcName: x.name, fit: 'fit', fill: 'none', stroke: {c: 'none', w: 0}, name: x.name.slice(0, 60)}))];
        doc.pages = [{id: Kit.nid ? Kit.nid('p') : 'p1', master: doc.masters?.[0]?.id || 'A', items}]; await Kit.openEditor({id: 0, name, doc});
    }
    function keepModel(st, btn) {
        const spec = st.api.spec(), name = st.api.name?.() || spec.o?.title || T('Mon dessin'), go = n => { n = String(n || '').trim(); if (!n) return false; ext.diagramData.saveModel(spec, n); toast(T('⭐ Modèle « {n} » gardé : les couleurs, les tailles et les places, sans chiffres ni noms. Il est dans « 📊 Partir des données » → Mes modèles.', {n: n.slice(0, 60)})); return true; };
        if (!ext.openDialog) return void go(name);
        ext.openDialog({eyebrow: T('MODÈLE'), title: T('Garder comme mon modèle'), submitLabel: '💾 ' + T('Garder'), body: `<label>${esc(T('Nom du modèle'))}<input name="n" maxlength="60" value="${esc(name.slice(0, 60))}"></label><p class="muted">${esc(T('Le modèle garde ce qui vaut pour tous les morceaux pareils, le titre, la légende, le fond… Les textes réécrits et les images restent dans ce diagramme-ci.'))}</p>`, onSubmit: f => go(f.querySelector('[name=n]').value) || false});
        void btn;
    }

    /* ═════════ L'allure ═════════ */
    let cssDone = false;
    function css() {
        if (cssDone) return; cssDone = true; const s = document.createElement('style'); s.id = 'h-rf-css';
        s.textContent = `.h-rf{display:grid;gap:12px;min-width:0}.h-rf>*{min-width:0;margin:0}.h-rf h5{margin:8px 0 2px;font-size:13px}
.h-rf-card{border:2px solid var(--ink,#111);background:var(--card-bg,var(--white,#fff));box-shadow:4px 4px 0 var(--blue-bright,#055dff);padding:10px 12px;display:grid;gap:9px}.h-rf-card>*{min-width:0;margin:0}
.h-rf-empty{margin:0;font-size:14px}.h-rf-head{display:flex;align-items:center;gap:8px}.h-rf-head b{flex:1 1 auto;min-width:0;overflow-wrap:anywhere;font-size:15px}
.h-rf-row{display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px;min-width:0;margin:0;font-size:13px}.h-rf-row>span:first-child{flex:0 1 205px;min-width:0}.h-rf-row.is-range>span:first-child{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:4px 6px}.h-rf .link-button{color:var(--blue,#0066cc);text-decoration:underline;text-underline-offset:3px}.h-rf-row output{color:var(--blue,#0066cc);font-weight:600;white-space:nowrap}.h-rf-row input[type=range]{flex:1 1 120px;min-width:0}.h-rf-row textarea{flex:1 1 180px;min-width:0;width:auto;resize:vertical;font:inherit;border:1.5px solid var(--ink,#111);border-radius:0;padding:5px 7px;background:var(--white,#fff);color:inherit}
.h-rf-who{border:0;padding:0;margin:0;display:grid;gap:4px;min-width:0}.h-rf-who legend{font-size:12px;opacity:.75;padding:0}.h-rf-radios{display:grid;gap:4px;min-width:0}.h-rf-radios label{display:flex;align-items:flex-start;gap:7px;margin:0;font-size:13px;min-width:0}.h-rf-radios label>span{min-width:0;overflow-wrap:anywhere}.h-rf-radios input{flex:none;margin-top:2px}.h-rf-radios small{display:block;opacity:.75}
.h-rf-tip{font-size:12.5px;color:var(--muted,#555)}.h-rf-out{font-size:12.5px;font-weight:600}.h-rf-mates{display:flex;align-items:flex-start;gap:7px;font-size:13px;margin:0}.h-rf-mates input{flex:none;margin-top:2px}.h-rf-mates span{min-width:0;overflow-wrap:anywhere}.h-rf [data-rf-before][aria-pressed=true]{background:var(--ink,#111);color:var(--white,#fff)}.h-rf-acts{display:flex;flex-wrap:wrap;gap:6px}.h-rf-xy{display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center}.h-rf-xy label{display:inline-flex;align-items:center;gap:4px;margin:0}.h-rf-xy input[type=number]{width:78px}
.h-rf-adv>summary,.h-rf-sec>summary{cursor:pointer;font-weight:600;list-style:none}.h-rf-adv>summary::-webkit-details-marker,.h-rf-sec>summary::-webkit-details-marker{display:none}.h-rf-grid{display:grid;gap:9px;margin-top:8px}.h-rf-grid>*{min-width:0;margin:0}
.h-rf-sec{border:1.5px solid var(--ink,#111);padding:8px 10px}.h-rf-sec[open]>summary{margin-bottom:8px}.h-rf-q{width:100%;box-sizing:border-box;margin:0 0 6px}.h-rf [data-rf-list]{max-height:300px;overflow:auto}.h-rf ul{list-style:none;margin:0;padding:0;display:grid;gap:1px}.h-rf li{display:flex;align-items:center;gap:4px;min-width:0}
.h-rf-name{flex:1 1 auto;min-width:0;display:flex;align-items:center;gap:6px;text-align:left;border:1.5px solid transparent;background:none;color:inherit;font:inherit;font-size:13px;padding:4px 6px;cursor:pointer;border-radius:0}.h-rf-name span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.h-rf-name i{width:12px;height:12px;flex:none;border:1px solid var(--ink,#111)}.h-rf-name em{font-style:normal;color:var(--blue,#0066cc);font-size:9px}.h-rf-name:hover{border-color:var(--line,#ccc)}.h-rf-name.is-on{border-color:var(--ink,#111);box-shadow:2px 2px 0 var(--blue-bright,#055dff);background:var(--card-bg,var(--white,#fff))}.h-rf-name.is-off span{opacity:.5;text-decoration:line-through}
.h-rf-doors{display:grid;gap:8px}.h-rf-door{display:grid;gap:2px;text-align:left;border:1.5px solid var(--ink,#111);border-radius:0;background:var(--card-bg,var(--white,#fff));color:inherit;font:inherit;padding:8px 10px;cursor:pointer;min-width:0}.h-rf-door:hover:not(:disabled){box-shadow:3px 3px 0 var(--blue-bright,#055dff)}.h-rf-door:disabled{opacity:.5;cursor:default}.h-rf-door small{font-size:12px;opacity:.8}.h-rf-all p{margin:0 0 6px;font-size:13px}
.h-dg-svg.is-refaire{position:relative;outline:none}.h-dg-svg.is-refaire svg{cursor:pointer}.h-dg-svg.is-refaire svg [data-geo-map]{cursor:pointer!important}.h-dg-svg.is-refaire:focus-visible{outline:2px solid var(--blue-bright,#055dff);outline-offset:3px}
.h-rf-over{position:absolute;inset:0;pointer-events:none;z-index:4}.h-rf-over i,.h-rf-hov,.h-rf-box{position:absolute;box-sizing:border-box}.h-rf-over i{border:1px solid #055dff;opacity:.6}.h-rf-was{position:absolute;left:0;top:0;background:#111;color:#fff;font:700 12px/1.6 system-ui,sans-serif;padding:1px 9px}.h-rf-hov{border:1.5px dashed #055dff;background:rgba(5,93,255,.06)}.h-rf-hov span{position:absolute;left:-1.5px;bottom:100%;max-width:240px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;background:#111;color:#fff;font:600 11px/1.5 system-ui,sans-serif;padding:0 6px}
.h-rf-box{border:2px solid #055dff;box-shadow:0 0 0 1px #fff,inset 0 0 0 1px #fff;pointer-events:auto;cursor:move;touch-action:none;min-width:12px;min-height:12px}.h-rf-box.is-fixed{pointer-events:none;box-shadow:none;border-style:dashed}
.h-rf-box button{position:absolute;width:22px;height:22px;padding:0;border:2px solid #fff;background:#055dff;color:#fff;border-radius:0;font:700 13px/1 system-ui,sans-serif;display:grid;place-items:center;touch-action:none}.h-rf-size{right:-12px;bottom:-12px;cursor:nwse-resize}.h-rf-turn{left:50%;top:-34px;margin-left:-11px;cursor:grab}.h-rf-box.is-low .h-rf-turn{top:auto;bottom:-34px}.h-rf-box button[hidden]{display:none}.is-moving .h-rf-hov{display:none}
@media (pointer:coarse){.h-rf-box button{width:32px;height:32px}.h-rf-size{right:-17px;bottom:-17px}.h-rf-turn{top:-46px;margin-left:-16px}.h-rf-box.is-low .h-rf-turn{bottom:-46px}}`;
        document.head.append(s);
    }

    ext.diagramRefaire = {pane, render, after, leave, stateOf, choose: (prev, sel) => choose(stateOf(prev), sel), toPage, css};
})();
