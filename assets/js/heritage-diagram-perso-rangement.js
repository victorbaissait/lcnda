/* LCNDA — 📊 Diagrammes : « ⚙️ Personnaliser » : chercher, voir ce qui a changé, copier un style (sans section en plus).
 *  🔍 « Chercher un réglage » : filtre les sections par leur titre et par les réglages qu'elles contiennent (l'ordre des sections ne change pas).
 *  ● sur une section dont une valeur n'est plus celle de départ ; dedans « ↺ Remettre cette section » (↶ Annuler).
 *     Ce que règle chaque section : la liste KEYS ci-dessous (chemins dans spec.o) ; pour une section qui n'y est pas, appris en
 *     regardant ce qui change dans spec.o quand on s'en sert (gardé dans la clé de rangement, « learn »).
 *     Ce qui est appris : localStorage « genealogie-diagram-perso-rangement » = {learn} (Réglages par défaut du site :
 *     SITE_DEFAULT_KEYS d'app.js et site_defaults_allowed_keys() d'api.php).
 *  📋 « Copier le style d'un autre diagramme » (dans 🎨 Style) : l'allure d'un de mes diagrammes, jamais ses chiffres (↶ Annuler).
 * Branché sur heritage-diagram-perso.js : pane() appelle ext.diagramPersoTidy.bind (une fois), .paint (après chaque dessin du
 * panneau) et .changed (à chaque réglage). Textes : assets/i18n/src/personnaliser-diagrammes.tsv.
 * Maquette : docs/design/personnaliser-diagrammes.html. Test : tests/test-personnaliser-diagrammes.js.
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const i18n = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? String(v[k]) : m)));
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const A = () => root.LCNDA_APP;
    const R = () => ext.diagramRender;
    const P = () => ext.diagramPerso;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const clone = v => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
    const plain = v => !!v && typeof v === 'object' && !Array.isArray(v);
    const ls = {get(k, d) { try { const v = JSON.parse(root.localStorage?.getItem(k) || 'null'); return v ?? d; } catch (_) { return d; } }, set(k, v) { try { root.localStorage?.setItem(k, JSON.stringify(v)); } catch (_) {} }};

    const KEY = 'genealogie-diagram-perso-rangement';
    const idList = v => (Array.isArray(v) ? v.filter(x => typeof x === 'string' && x.length < 80).slice(0, 200) : []);
    function prefs() {
        const v = ls.get(KEY, {}), learn = {};
        if (plain(v.learn)) Object.entries(v.learn).slice(0, 100).forEach(([k, l]) => { const p = idList(l).filter(x => /^[A-Za-z0-9_$]+(\.[A-Za-z0-9_$]+)?$/.test(x)).slice(0, 30); if (p.length) learn[k] = p; });
        return {learn};
    }
    const putPrefs = p => ls.set(KEY, {learn: p.learn});
    /** ce que règle chaque section (chemins dans spec.o ; [] : rien à remettre, comme les versions ou l'avant / après) */
    const STYLE_TOP = ['style', 'colors', 'font', 'bg', 'bgColor', 'fg', 'lineW', 'radius', 'scale', 'fontScale', 'grid'];
    const KEYS = {
        style: STYLE_TOP, notes: ['notes'], refs: ['refs', 'log', 'y2'], facet: ['facet', 'facetCols'], time: ['time'],
        'x:pp-colors': ['palette', 'pp.hatch', 'pp.hl'], 'x:pp-num': ['pp.nf'], 'x:pp-legend': ['pp.legO', 'pp.legT'], 'x:pp-sig': ['pp.sig'], 'x:pp-fx': ['pp.fx'],
        'x:pp-lang': ['pp.lang'], 'x:pp-a11y': ['pp.alt', 'pp.desc'],
        'x:p2-grad': ['p2.grad'], 'x:p2-bars': ['p2.picto', 'p2.gap', 'p2.inner', 'p2.pgap'], 'x:p2-values': ['p2.rule', 'p2.mark', 'p2.noOverlap'],
        'x:p2-fonts': ['p2.fontT', 'p2.fontB'], 'x:p2-axes': ['p2.ax'], 'x:p2-image': ['p2.imgK'], 'x:p2-versions': [],
        'x:p3-people': ['p3.portrait', 'p3.placeIc'], 'x:p3-cats': ['p3.order', 'p3.hide', 'p3.ren', 'p3.col'], 'x:p3-print': ['p3.trim', 'p3.proj', 'p3.grow'],
        'x:p3-link': ['p3.link'], 'x:p3-time': ['p3.rep', 'p3.crises', 'p3.ref'], 'x:p3-shapes': ['p3.shapes', 'p3.shapeOf'], 'x:p3-title': ['p3.autoT'],
        'x:p3-bg': ['p3.bg'], 'x:p3-smooth': ['p3.smooth'], 'x:p3-unit': ['p3.unit'], 'x:p3-cmp': [],
        'x:dgtx': ['tx', 'titleAlign'],
    };
    const STATIC = new Set(Object.values(KEYS).flat());
    /** jamais appris : les données, les textes, l'historique, les clés de travail */
    const NEVER = /^(__|p2h$|title$|sub$|note$|source$|rows$|series$|live$|style$)/;
    const owns = (kind, k) => (R()?.KINDS?.[kind]?.options || []).some(x => x.k === k);
    function keysFor(id, spec) {
        let l = KEYS[id] || prefs().learn[id] || [];
        if (id === 'style') l = l.filter(k => !owns(spec?.kind, k) || k === 'fontScale'); // une option du type (échelle, fond d'un arbre) n'est pas du style
        return l;
    }
    const getP = (o, p) => p.split('.').reduce((m, k) => (m && typeof m === 'object' ? m[k] : undefined), o);
    function setP(o, p, v) {
        const ks = p.split('.'), last = ks.pop(); let cur = o;
        for (const k of ks) { if (!plain(cur[k])) { if (v === undefined) return; cur[k] = {}; } cur = cur[k]; }
        if (v === undefined) delete cur[last]; else cur[last] = clone(v);
        if (ks.length && v === undefined && plain(o[ks[0]]) && !Object.keys(o[ks[0]]).length) delete o[ks[0]];
    }
    const isSet = (p, v) => !(v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length) || (plain(v) && !Object.keys(v).length) || (v === false && !p.includes('.')));
    const changedSec = (id, spec) => keysFor(id, spec).some(p => isSet(p, getP(spec?.o || {}, p)));

    const idOf = d => (d.dataset.dgpSec ? d.dataset.dgpSec : 'x:' + d.dataset.dgpXsec);
    const SECSEL = 'details[data-dgp-sec], details[data-dgp-xsec]';
    const allSecs = box => [...box.querySelectorAll(SECSEL)].filter(d => d.parentElement === box);
    const titleOf = d => (d.querySelector(':scope > summary .h-dgp-st') || d.querySelector(':scope > summary'))?.textContent.trim() || '';
    const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, ' ').replace(/\s+/g, ' ');

    /* ═════════ Après chaque dessin du panneau : ●, ↺, recherche, 📋 ═════════ */
    function paint(el, api) {
        const box = el.querySelector('[data-dgp]'); if (!box) return;
        const spec = api.spec();
        allSecs(box).forEach(d => decorate(d, spec));
        const bar = document.createElement('div'); bar.className = 'h-dgp-bar';
        // la case de recherche commune (🔍, ×, « / ») posée tout de suite : si l'app l'habillait après coup, tout le panneau descendrait
        // d'un cran ~200 ms plus tard (un glisser en cours dans une section manquait sa cible)
        const sf = (() => { try { return root.LCNDA_UI?.searchField?.({placeholder: i18n('Chercher un réglage'), value: el._dgpQ || '', label: i18n('Chercher un réglage'), delay: 0}); } catch (_) { return null; } })();
        if (sf?.input) { sf.input.setAttribute('data-dgp-q', ''); bar.appendChild(sf); }
        else bar.insertAdjacentHTML('beforeend', `<input type="search" data-dgp-q placeholder="${esc(i18n('Chercher un réglage'))}" aria-label="${esc(i18n('Chercher un réglage'))}" autocomplete="off" value="${esc(el._dgpQ || '')}">`);
        bar.insertAdjacentHTML('beforeend', '<p class="ui-hint h-dgp-qn" data-dgp-qn hidden></p>');
        box.prepend(bar);
        copyButton(el);
        if (el._dgpQ) search(el);
        if (el._dgpQFocus) { const q = box.querySelector('[data-dgp-q]'); q.focus({preventScroll: true}); try { q.setSelectionRange(q.value.length, q.value.length); } catch (_) {} }
    }
    function decorate(d, spec) {
        const sum = d.querySelector(':scope > summary'); if (!sum || sum.querySelector('.h-dgp-st')) return;
        const id = idOf(d);
        const st = document.createElement('span'); st.className = 'h-dgp-st'; while (sum.firstChild) st.appendChild(sum.firstChild); sum.appendChild(st);
        sum.insertAdjacentHTML('beforeend', `<i class="h-dgp-mod" data-dgp-mod title="${esc(i18n('Changé depuis le départ'))}" aria-label="${esc(i18n('Changé depuis le départ'))}" hidden>●</i>`);
        const body = d.querySelector(':scope > .h-dgp-body');
        if (body && (KEYS[id]?.length || !KEYS[id])) body.insertAdjacentHTML('afterbegin', `<button type="button" class="link-button h-dgp-reset" data-dgp-reset hidden>↺ ${esc(i18n('Remettre cette section'))}</button>`);
        mark(d, spec);
    }
    function mark(d, spec) {
        const on = changedSec(idOf(d), spec);
        d.classList.toggle('is-changed', on);
        const m = d.querySelector(':scope > summary [data-dgp-mod]'); if (m) m.hidden = !on;
        const r = d.querySelector(':scope > .h-dgp-body > [data-dgp-reset]'); if (r) r.hidden = !on;
    }
    function refresh(el, api) {
        const box = el.querySelector('[data-dgp]'); if (!box) return;
        const spec = api.spec(); allSecs(box).forEach(d => mark(d, spec));
    }

    /* ═════════ 🔍 Chercher un réglage ═════════ */
    const ROWSEL = '.h-dgp-row, .ui-toggle, label, [class$="-row"], .h-dgp-acts, .h-dgp-adds, .h-dgp-cards, li';
    const textOf = n => [n.textContent, ...[...n.querySelectorAll('[aria-label], [placeholder], [title]')].map(x => `${x.getAttribute('aria-label') || ''} ${x.getAttribute('placeholder') || ''} ${x.getAttribute('title') || ''}`), n.getAttribute?.('aria-label') || ''].join(' ');
    function search(el) {
        const box = el.querySelector('[data-dgp]'); if (!box) return;
        const q = norm((el._dgpQ || '').trim()), info = box.querySelector('[data-dgp-qn]');
        box.classList.toggle('is-search', !!q);
        let found = 0;
        allSecs(box).forEach(d => {
            d.hidden = false; d.querySelectorAll('.is-dgp-hide, .is-dgp-hit').forEach(x => x.classList.remove('is-dgp-hide', 'is-dgp-hit'));
            if (!q) { if (d._dgpWas !== undefined) { if (d.open !== d._dgpWas) d.open = d._dgpWas; delete d._dgpWas; } return; }
            const body = d.querySelector(':scope > .h-dgp-body');
            const tHit = norm(titleOf(d)).includes(q);
            const rows = body ? [...body.querySelectorAll(ROWSEL)].filter(r => !r.parentElement.closest(ROWSEL) || !body.contains(r.parentElement.closest(ROWSEL))) : [];
            const hits = rows.filter(r => norm(textOf(r)).includes(q));
            if (!tHit && !hits.length) { d.hidden = true; return; }
            found++;
            if (d._dgpWas === undefined) d._dgpWas = d.open;
            if (!d.open) d.open = true;
            if (!tHit) { rows.forEach(r => r.classList.add(hits.includes(r) ? 'is-dgp-hit' : 'is-dgp-hide')); body.querySelectorAll(':scope > .ui-hint').forEach(h => h.classList.add('is-dgp-hide')); }
        });
        if (info) { info.hidden = !q; info.textContent = !q ? '' : found ? (found > 1 ? i18n('{n} sections trouvées', {n: found}) : i18n('1 section trouvée')) : i18n('Aucun réglage ne correspond.'); }
    }

    /* ═════════ ↺ Remettre cette section ═════════ */
    function reset(el, api, d) {
        const id = idOf(d), s = api.spec(), paths = keysFor(id, s); if (!paths.length) return;
        s.o = s.o || {}; const before = {}; paths.forEach(p => { before[p] = clone(getP(s.o, p)); });
        const wipe = () => { const o = (api.spec().o = api.spec().o || {}); paths.forEach(p => setP(o, p, undefined)); api.changed(); };
        const put = () => { const o = (api.spec().o = api.spec().o || {}); paths.forEach(p => setP(o, p, before[p])); api.changed(); };
        wipe();
        const name = titleOf(d).replace(/^[^\p{L}\p{N}]+/u, '');
        A()?.undoToast?.(i18n('Section « {name} » remise comme au départ', {name}), {undo: put, redo: wipe});
    }

    /* ═════════ 📋 Copier le style d'un autre diagramme ═════════ */
    const COPY_KEYS = [...STYLE_TOP, 'palette', 'p2', 'p3', 'pp'];
    const PP_OWN = ['alt', 'hl', 'legT']; // propres à ces chiffres-là : la description, l'élément mis en avant, le titre de la légende
    function copyButton(el) {
        const acts = el.querySelector('[data-dgp-sec="style"] .h-dgp-acts'); if (!acts || acts.querySelector('[data-dgp-cpbtn]')) return;
        acts.insertAdjacentHTML('beforeend', `<button type="button" class="button small secondary" data-dgp-cpbtn title="${esc(i18n('Prend la palette, la police, le fond, les traits, la légende, les nombres, la signature et les effets ; jamais les chiffres, les titres ni les annotations.'))}">📋 ${esc(i18n('Copier le style d’un autre diagramme'))}</button>`);
    }
    async function openCopy(el, api, btn) {
        const acts = btn.closest('.h-dgp-acts'); el.querySelector('[data-dgp-cp]')?.remove();
        let list = []; try { list = (await ext.diagramList?.(false)) || []; } catch (e) { return A()?.toast?.(e.message || String(e), 'error'); }
        const me = Number(api.id?.()) || 0, others = list.filter(d => d && d.id && Number(d.id) !== me && d.spec);
        if (!others.length) return A()?.toast?.(i18n('Aucun autre diagramme enregistré.'));
        const icon = d => R()?.KINDS?.[d.kind]?.icon || '📊';
        acts.insertAdjacentHTML('afterend', `<div class="h-dgp-cp" data-dgp-cp><select data-dgp-cpsel aria-label="${esc(i18n('Diagramme dont copier le style'))}">${others.map(d => `<option value="${esc(d.id)}">${esc(icon(d))} ${esc(d.name || '')}</option>`).join('')}</select>`
            + `<button type="button" class="button small" data-dgp-cpgo>${esc(i18n('Copier'))}</button><button type="button" class="button small secondary" data-dgp-cpno>${esc(i18n('Annuler'))}</button>`
            + `<p class="ui-hint">${esc(i18n('Prend la palette, la police, le fond, les traits, la légende, les nombres, la signature et les effets ; jamais les chiffres, les titres ni les annotations.'))}</p></div>`);
        el._dgpCopyList = others;
        el.querySelector('[data-dgp-cpsel]')?.focus();
    }
    /** l'allure de src posée sur s (les chiffres, les titres, les annotations de s ne bougent pas) */
    function copyStyle(s, src) {
        const PD = P(); if (!PD) return;
        s.o = s.o || {};
        const ownPP = {}; PP_OWN.forEach(k => { if (s.o.pp?.[k] !== undefined) ownPP[k] = clone(s.o.pp[k]); });
        const st = PD.currentStyle({...src, o: src.o || {}});
        PD.applyStyle(s, {id: 'custom', name: st.name, v: st.v}); s.o.style = 'custom';
        if (!owns(s.kind, 'palette')) delete s.o.palette; else if (src.o?.palette && owns(src.kind, 'palette')) s.o.palette = src.o.palette;
        const pp = plain(src.o?.pp) ? clone(src.o.pp) : {}; PP_OWN.forEach(k => { delete pp[k]; }); Object.assign(pp, ownPP);
        if (Object.keys(pp).length) s.o.pp = pp; else delete s.o.pp;
    }
    function doCopy(el, api) {
        const sel = el.querySelector('[data-dgp-cpsel]'), d = (el._dgpCopyList || []).find(x => String(x.id) === sel?.value); if (!d) return;
        const s = api.spec(); s.o = s.o || {};
        const before = {}; COPY_KEYS.forEach(k => { before[k] = clone(s.o[k]); });
        copyStyle(s, clone(d.spec));
        const after = {}; COPY_KEYS.forEach(k => { after[k] = clone(s.o[k]); });
        const put = v => { const o = (api.spec().o = api.spec().o || {}); COPY_KEYS.forEach(k => { if (v[k] === undefined) delete o[k]; else o[k] = clone(v[k]); }); api.changed(); };
        el.querySelector('[data-dgp-cp]')?.remove();
        api.changed();
        A()?.undoToast?.(i18n('Style de « {name} » copié', {name: d.name || ''}), {undo: () => put(before), redo: () => put(after)});
    }

    /* ═════════ Ce que règle une section qu'on ne connaît pas : appris en regardant ce qui change ═════════ */
    function diff(a, b) {
        const out = [], A0 = plain(a) ? a : {}, B0 = plain(b) ? b : {};
        new Set([...Object.keys(A0), ...Object.keys(B0)]).forEach(k => {
            if (JSON.stringify(A0[k]) === JSON.stringify(B0[k])) return;
            if ((plain(A0[k]) || A0[k] === undefined) && (plain(B0[k]) || B0[k] === undefined)) { const x = plain(A0[k]) ? A0[k] : {}, y = plain(B0[k]) ? B0[k] : {}; new Set([...Object.keys(x), ...Object.keys(y)]).forEach(j => { if (JSON.stringify(x[j]) !== JSON.stringify(y[j])) out.push(k + '.' + j); }); }
            else out.push(k);
        });
        return out;
    }
    function learn(el, api) {
        const act = el._dgpAct; if (!act || Date.now() - act.t > 15000) return;
        let now; try { now = clone(api.spec().o || {}); } catch (_) { return; }
        const got = diff(act.before, now).filter(p => /^[A-Za-z0-9_$]+(\.[A-Za-z0-9_$]+)?$/.test(p) && !NEVER.test(p) && !STATIC.has(p) && !STATIC.has(p.split('.')[0]));
        act.before = now;
        if (!got.length) return;
        const pf = prefs(), l = pf.learn[act.id] || [], add = got.filter(p => !l.includes(p) && !l.includes(p.split('.')[0]));
        if (!add.length) return;
        pf.learn[act.id] = [...l, ...add].slice(-30); putPrefs(pf);
    }

    /* ═════════ Les écouteurs (une fois par panneau) ═════════ */
    function bind(el, api, sig) {
        el._dgpTidyApi = api; // le diagramme du panneau (essais : tests/test-personnaliser-diagrammes.js)
        el.addEventListener('input', e => { const t = e.target; if (!t.matches?.('[data-dgp-q]')) return; el._dgpQ = t.value; search(el); }, sig);
        el.addEventListener('keydown', e => { if (e.key === 'Escape' && e.target.matches?.('[data-dgp-q]') && e.target.value) { e.preventDefault(); e.stopPropagation(); e.target.value = ''; el._dgpQ = ''; search(el); } }, sig);
        el.addEventListener('focusin', e => { el._dgpQFocus = !!e.target.matches?.('[data-dgp-q]'); }, sig);
        // ce qu'on règle dans une section : noté avant, comparé à chaque changement (seulement pour les sections pas dans KEYS)
        const note = e => { const d = e.target.closest?.(SECSEL); if (!d || !el.contains(d) || e.target.closest('[data-dgp-reset]')) return; const id = idOf(d); if (KEYS[id]) return;
            if (el._dgpAct?.id === id && Date.now() - el._dgpAct.t < 15000) { el._dgpAct.t = Date.now(); return; }
            try { el._dgpAct = {id, t: Date.now(), before: clone(api.spec().o || {})}; } catch (_) {} };
        ['pointerdown', 'keydown', 'focusin'].forEach(k => el.addEventListener(k, note, {capture: true, signal: sig.signal}));
        el.addEventListener('click', e => {
            const b = e.target.closest?.('button'); if (!b || !el.contains(b)) return;
            const d = b.closest(SECSEL);
            if (b.hasAttribute('data-dgp-reset') && d) return reset(el, api, d);
            if (b.hasAttribute('data-dgp-cpbtn')) return void openCopy(el, api, b);
            if (b.hasAttribute('data-dgp-cpgo')) return doCopy(el, api);
            if (b.hasAttribute('data-dgp-cpno')) { el.querySelector('[data-dgp-cp]')?.remove(); el.querySelector('[data-dgp-cpbtn]')?.focus(); }
        }, {capture: true, signal: sig.signal});
    }

    ext.diagramPersoTidy = {bind, paint, changed: (el, api) => { learn(el, api); refresh(el, api); }, search, keysFor, changedSec, copyStyle, diff, prefs, KEY, KEYS};
})();
