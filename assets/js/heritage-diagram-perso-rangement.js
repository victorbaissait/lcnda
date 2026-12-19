/* LCNDA — 📊 Diagrammes : « ⚙️ Personnaliser » : chercher, voir ce qui a changé, copier un style, ranger la liste des sections.
 *  🔍 « Chercher un réglage » : filtre les sections par leur titre et par les réglages qu'elles contiennent (même les sections masquées).
 *  ● sur une section dont une valeur n'est plus celle de départ ; dedans « ↺ Remettre cette section » (↶ Annuler).
 *     Ce que règle chaque section : la liste KEYS ci-dessous (chemins dans spec.o) ; pour une section qui n'y est pas, appris en
 *     regardant ce qui change dans spec.o quand on s'en sert (gardé dans la clé de rangement, « learn »).
 *  📋 « Copier le style d'un autre diagramme » (dans 🎨 Style) : l'allure d'un de mes diagrammes, jamais ses chiffres (↶ Annuler).
 *  ✎ « Ranger la liste » : l'ordre des sections (glisser ⠿, ↑ ↓, ou ⠿ puis les flèches du clavier), 👁 masquer / réafficher,
 *     ★ favoris tout en haut, « ✓ Terminé » (↶ Annuler), « ↺ Ordre de départ », « 👁 Tout réafficher ». Les sections masquées
 *     ne sont jamais supprimées : rangées dans « Masquées (n) ▸ » en bas, et la recherche 🔍 les trouve toujours.
 *     Pour tous les diagrammes (« all », par défaut) ou pour cette sorte de diagramme seulement (« kinds[sorte] », sinon « all »).
 *     Une section qui n'est pas dans l'ordre gardé (nouvelle, ou d'une autre sorte) reste à sa place de départ. Rien en consultation.
 *  Ce qui est gardé : localStorage « genealogie-diagram-perso-rangement » = {learn, all: {order, hide, fav}, kinds: {sorte: {order, hide, fav}}}
 *     (Réglages par défaut du site : SITE_DEFAULT_KEYS d'app.js et site_defaults_allowed_keys() d'api.php).
 * Branché sur heritage-diagram-perso.js : pane() appelle ext.diagramPersoTidy.bind (une fois), .paint (après chaque dessin du
 * panneau) et .changed (à chaque réglage). Textes : assets/i18n/src/personnaliser-diagrammes.tsv.
 * Maquettes : docs/design/personnaliser-diagrammes.html, docs/design/personnaliser-ranger.html.
 * Tests : tests/test-personnaliser-diagrammes.js, tests/test-personnaliser-ranger.js.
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
    /** ✎ rangement : des identifiants de section (« style », « x:pp-a11y »…), sans double */
    const SEC_RE = /^(x:)?[A-Za-z0-9_-]{1,60}$/, KIND_RE = /^[A-Za-z0-9_-]{1,40}$/;
    const secList = v => [...new Set(idList(v).filter(x => SEC_RE.test(x)))];
    function layOf(v) {
        if (!plain(v)) return null;
        const x = {order: secList(v.order), hide: secList(v.hide), fav: secList(v.fav)};
        return x.order.length || x.hide.length || x.fav.length ? x : null;
    }
    function prefs() {
        const v = ls.get(KEY, {}), learn = {};
        if (plain(v.learn)) Object.entries(v.learn).slice(0, 100).forEach(([k, l]) => { const p = idList(l).filter(x => /^[A-Za-z0-9_$]+(\.[A-Za-z0-9_$]+)?$/.test(x)).slice(0, 30); if (p.length) learn[k] = p; });
        const kinds = {};
        if (plain(v.kinds)) Object.entries(v.kinds).slice(0, 80).forEach(([k, l]) => { const x = layOf(l); if (KIND_RE.test(k) && x) kinds[k] = x; });
        return {learn, all: layOf(v.all), kinds};
    }
    const putPrefs = p => { const v = {learn: p.learn || {}}; if (p.all) v.all = p.all; if (p.kinds && Object.keys(p.kinds).length) v.kinds = p.kinds; ls.set(KEY, v); };
    /** ce que règle chaque section (chemins dans spec.o ; [] : rien à remettre, comme les versions ou l'avant / après) */
    const STYLE_TOP = ['style', 'colors', 'font', 'bg', 'bgColor', 'fg', 'lineW', 'radius', 'scale', 'fontScale', 'grid'];
    const KEYS = {
        style: STYLE_TOP, notes: ['notes'], refs: ['refs', 'log', 'y2'], facet: ['facet', 'facetCols'], time: ['time'],
        'x:pp-colors': ['palette', 'pp.hatch', 'pp.hl'], 'x:pp-num': ['pp.nf'], 'x:pp-legend': ['pp.legO', 'pp.legT'], 'x:pp-sig': ['pp.sig'], 'x:pp-fx': ['pp.fx'],
        'x:pp-lang': ['pp.lang'], 'x:pp-a11y': ['pp.alt', 'pp.desc', 'pp.dsc'],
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
        box._dgrIds = allSecs(box).map(idOf); box._dgrKind = spec?.kind || ''; // l'ordre de départ (celui du dessin), avant le rangement
        arrangeBox(el, box);
        const bar = document.createElement('div'); bar.className = 'h-dgp-bar';
        // la case de recherche commune (🔍, ×, « / ») posée tout de suite : si l'app l'habillait après coup, tout le panneau descendrait
        // d'un cran ~200 ms plus tard (un glisser en cours dans une section manquait sa cible)
        const sf = (() => { try { return root.LCNDA_UI?.searchField?.({placeholder: i18n('Chercher un réglage'), value: el._dgpQ || '', label: i18n('Chercher un réglage'), delay: 0}); } catch (_) { return null; } })();
        if (sf?.input) { sf.input.setAttribute('data-dgp-q', ''); bar.appendChild(sf); }
        else bar.insertAdjacentHTML('beforeend', `<input type="search" data-dgp-q placeholder="${esc(i18n('Chercher un réglage'))}" aria-label="${esc(i18n('Chercher un réglage'))}" autocomplete="off" value="${esc(el._dgpQ || '')}">`);
        if (!readOnly()) { const top = document.createElement('div'); top.className = 'h-dgr-top'; while (bar.firstChild) top.appendChild(bar.firstChild); bar.appendChild(top);
            top.insertAdjacentHTML('beforeend', `<button type="button" class="button small secondary h-dgr-go" data-dgr-go aria-expanded="false">✎ ${esc(i18n('Ranger la liste'))}</button>`); }
        bar.insertAdjacentHTML('beforeend', '<p class="ui-hint h-dgp-qn" data-dgp-qn hidden></p>');
        box.prepend(bar);
        copyButton(el);
        if (el._dgpQ) search(el);
        if (el._dgrEdit && !readOnly()) drawEdit(el); else el._dgrEdit = null;
        if (el._dgpQFocus && !el._dgrEdit) { const q = box.querySelector('[data-dgp-q]'); q.focus({preventScroll: true}); try { q.setSelectionRange(q.value.length, q.value.length); } catch (_) {} }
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
    const PP_OWN = ['alt', 'dsc', 'hl', 'legT']; // propres à ces chiffres-là : la description (et sa phrase réécrite), l'élément mis en avant, le titre de la légende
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

    /* ═════════ ✎ Ranger la liste : ordre, ★ favoris, 👁 masquées, pour tous ou pour cette sorte ═════════ */
    const readOnly = () => !!(root.document?.body?.classList.contains('is-kiosk') || root.document?.documentElement?.classList.contains('base-readonly'));
    /** ids : l'ordre de départ ; lay : {order, hide, fav} → l'ordre rangé (une section absente de lay.order garde sa place de départ) */
    function arrange(ids, lay) {
        const L = lay || {}, O = (L.order || []).filter(x => ids.includes(x)), known = new Set(O);
        let k = 0; const base = ids.map(x => (known.has(x) ? O[k++] : x));
        const fav = new Set((L.fav || []).filter(x => ids.includes(x))), hide = new Set((L.hide || []).filter(x => ids.includes(x)));
        const order = [...base.filter(x => fav.has(x)), ...base.filter(x => !fav.has(x))];
        return {order, shown: order.filter(x => !hide.has(x)), hidden: order.filter(x => hide.has(x)), fav, hide};
    }
    const okKind = kind => KIND_RE.test(String(kind || ''));
    const layoutFor = (kind, pf = prefs()) => (okKind(kind) && pf.kinds[kind]) || pf.all || null;
    const scopeFor = (kind, pf = prefs()) => (okKind(kind) && pf.kinds[kind] ? 'kind' : 'all');
    /** l'ordre gardé, en gardant la place des sections d'autres sortes (absentes ici) derrière leur voisine d'avant */
    function mergeOrder(old, now) {
        const out = [...now], seen = new Set(now);
        let after = null;
        (old || []).forEach(x => { if (seen.has(x)) { after = x; return; } const i = after === null ? 0 : out.indexOf(after) + 1; out.splice(i, 0, x); seen.add(x); after = x; });
        return out.slice(0, 200);
    }
    /** le brouillon {order, hide, fav} (sections présentes ici) posé dans les préférences, pour tous ou pour la sorte */
    function saveLayout(kind, scope, draft, present, pf = prefs()) {
        const per = scope === 'kind' && okKind(kind), old = (per ? pf.kinds[kind] || pf.all : pf.all) || {}, here = new Set(present);
        const keep = l => (l || []).filter(x => !here.has(x));
        const lay = layOf({order: mergeOrder(old.order, draft.order), hide: [...keep(old.hide), ...draft.hide], fav: [...keep(old.fav), ...draft.fav]});
        if (per) { if (lay) pf.kinds[kind] = lay; else delete pf.kinds[kind]; } else { pf.all = lay; if (okKind(kind)) delete pf.kinds[kind]; }
        putPrefs(pf); return pf;
    }
    /** les sections dans l'ordre rangé : ★ d'abord, puis les autres, puis « Masquées (n) ▸ » et les masquées */
    function arrangeBox(el, box) {
        const secs = allSecs(box), byId = new Map(secs.map(d => [idOf(d), d])), ids = (box._dgrIds || secs.map(idOf)).filter(x => byId.has(x));
        const A0 = arrange(ids, layoutFor(box._dgrKind));
        box.querySelector(':scope > [data-dgr-hidbtn]')?.remove();
        A0.shown.forEach(x => box.appendChild(byId.get(x)));
        if (A0.hidden.length) box.insertAdjacentHTML('beforeend', `<button type="button" class="h-dgr-hidbtn" data-dgr-hidbtn aria-expanded="${el._dgrShowHid ? 'true' : 'false'}">${esc(i18n('Masquées ({n})', {n: A0.hidden.length}))} ${el._dgrShowHid ? '▾' : '▸'}</button>`);
        A0.hidden.forEach(x => box.appendChild(byId.get(x)));
        secs.forEach(d => {
            const id = idOf(d), f = A0.fav.has(id), off = A0.hide.has(id);
            d.classList.toggle('is-dgr-fav', f); d.classList.toggle('is-dgr-off', off);
            const sum = d.querySelector(':scope > summary'), st = sum?.querySelector('.h-dgr-star');
            if (f && sum && !st) sum.insertAdjacentHTML('afterbegin', `<span class="h-dgr-star" title="${esc(i18n('Favori'))}" aria-label="${esc(i18n('Favori'))}">★</span>`);
            if (!f) st?.remove();
        });
        box.classList.toggle('is-dgr-showhid', !!el._dgrShowHid && A0.hidden.length > 0);
    }
    /** le brouillon du rangement, depuis ce qui est gardé : [{id, title, off, fav}] dans l'ordre (★ d'abord, masquées à leur place) */
    function draftList(box) {
        const secs = allSecs(box), byId = new Map(secs.map(d => [idOf(d), d])), ids = (box._dgrIds || secs.map(idOf)).filter(x => byId.has(x));
        const A0 = arrange(ids, layoutFor(box._dgrKind));
        return A0.order.map(id => ({id, title: titleOf(byId.get(id)).replace(/^★\s*/, ''), off: A0.hide.has(id), fav: A0.fav.has(id)}));
    }
    const snapLay = kind => { const pf = prefs(); return {all: clone(pf.all), kind: okKind(kind) ? clone(pf.kinds[kind] || null) : null}; };
    function putSnap(kind, v) { const pf = prefs(); pf.all = layOf(v.all); if (okKind(kind)) { if (v.kind) pf.kinds[kind] = layOf(v.kind); else delete pf.kinds[kind]; } putPrefs(pf); }
    function saveDraft(el) {
        const box = el.querySelector('[data-dgp]'), E = el._dgrEdit; if (!box || !E) return;
        const L = E.L;
        saveLayout(box._dgrKind, E.scope, {order: L.map(x => x.id), hide: L.filter(x => x.off).map(x => x.id), fav: L.filter(x => x.fav).map(x => x.id)}, L.map(x => x.id));
        arrangeBox(el, box);
    }
    const say = (el, msg) => { const s = el.querySelector('[data-dgr-say]'); if (s) { s.textContent = ''; s.textContent = msg; } };
    function startEdit(el) {
        const box = el.querySelector('[data-dgp]'); if (!box || readOnly()) return;
        if (el._dgpQ) { el._dgpQ = ''; const q = box.querySelector('[data-dgp-q]'); if (q) q.value = ''; search(el); }
        el._dgrEdit = {L: draftList(box), scope: scopeFor(box._dgrKind), before: snapLay(box._dgrKind)};
        drawEdit(el);
        el.querySelector('[data-dgr-list] [data-dgr-grip]')?.focus({preventScroll: true});
    }
    function drawEdit(el, focus) {
        const box = el.querySelector('[data-dgp]'), E = el._dgrEdit; if (!box || !E) return;
        box.classList.add('is-dgr-edit');
        const go = box.querySelector('[data-dgr-go]'); if (go) go.setAttribute('aria-expanded', 'true');
        let w = box.querySelector(':scope > [data-dgr]');
        if (!w) { w = document.createElement('div'); w.className = 'h-dgr'; w.setAttribute('data-dgr', ''); const bar = box.querySelector(':scope > .h-dgp-bar'); if (bar) bar.after(w); else box.prepend(w); }
        const L = E.L, n = L.length, per = okKind(box._dgrKind), nm = 'dgr-scope-' + (el._dgrUid = el._dgrUid || Math.random().toString(36).slice(2, 8));
        const row = (x, i) => {
            const t = esc(x.title), prevSame = i > 0 && L[i - 1].fav === x.fav, nextSame = i < n - 1 && L[i + 1].fav === x.fav;
            return `<li class="h-dgr-li${x.off ? ' is-off' : ''}${x.fav ? ' is-fav' : ''}" data-dgr-id="${esc(x.id)}">`
                + `<button type="button" class="h-dgr-grip" data-dgr-grip aria-label="${esc(i18n('Déplacer « {name} » : glisser, ou flèches haut et bas', {name: x.title}))}" title="${esc(i18n('Glisser pour déplacer'))}">⠿</button>`
                + `<span class="h-dgr-t">${x.fav ? '<span class="h-dgr-star" aria-hidden="true">★</span> ' : ''}${t}${x.off ? ` <small>(${esc(i18n('masquée'))})</small>` : ''}</span>`
                + `<span class="h-dgr-ctl"><button type="button" data-dgr-a="up" aria-label="${esc(i18n('Monter « {name} »', {name: x.title}))}" title="${esc(i18n('Monter'))}"${prevSame ? '' : ' disabled'}>↑</button>`
                + `<button type="button" data-dgr-a="dn" aria-label="${esc(i18n('Descendre « {name} »', {name: x.title}))}" title="${esc(i18n('Descendre'))}"${nextSame ? '' : ' disabled'}>↓</button>`
                + `<button type="button" data-dgr-a="fav" aria-pressed="${x.fav}" aria-label="${esc(i18n('Favori : « {name} » tout en haut', {name: x.title}))}" title="${esc(x.fav ? i18n('Retirer des favoris') : i18n('Mettre en favori'))}">${x.fav ? '★' : '☆'}</button>`
                + `<button type="button" data-dgr-a="eye" aria-pressed="${x.off}" aria-label="${esc(x.off ? i18n('Réafficher « {name} »', {name: x.title}) : i18n('Masquer « {name} »', {name: x.title}))}" title="${esc(x.off ? i18n('Réafficher') : i18n('Masquer'))}">${x.off ? '🚫' : '👁'}</button></span></li>`;
        };
        const nh = L.filter(x => x.off).length;
        w.innerHTML = `<p class="ui-hint h-dgr-help">${esc(i18n('Glisse avec ⠿ ou utilise ↑ ↓. 👁 masque une section. ★ la met tout en haut.'))}</p>`
            + (per ? `<fieldset class="h-dgr-scope"><legend>${esc(i18n('Ce rangement vaut'))}</legend>`
                + `<label><input type="radio" name="${nm}" value="all" data-dgr-scope${E.scope === 'all' ? ' checked' : ''}> ${esc(i18n('Pour tous les diagrammes'))}</label>`
                + `<p class="h-dgr-pc"><b>✓</b> ${esc(i18n('un seul rangement, partout'))} · <i>✗</i> ${esc(i18n('une section utile pour une sorte reste là pour les autres'))}</p>`
                + `<label><input type="radio" name="${nm}" value="kind" data-dgr-scope${E.scope === 'kind' ? ' checked' : ''}> ${esc(i18n('Pour cette sorte de diagramme seulement'))}</label>`
                + `<p class="h-dgr-pc"><b>✓</b> ${esc(i18n('sur mesure'))} · <i>✗</i> ${esc(i18n('à refaire pour chaque sorte'))}</p></fieldset>` : '')
            + `<ol class="h-dgr-list" data-dgr-list data-dnd-off data-ord-off>${L.map(row).join('')}</ol>`
            + `<div class="h-dgr-acts"><button type="button" class="button small" data-dgr-ok>✓ ${esc(i18n('Terminé', {ctx: 'bouton'}))}</button><button type="button" class="button small secondary" data-dgr-reset>↺ ${esc(i18n('Ordre de départ'))}</button>`
            + `<button type="button" class="button small secondary" data-dgr-all${nh ? '' : ' disabled'}>👁 ${esc(i18n('Tout réafficher'))}</button></div>`
            + '<p class="h-dgr-say" data-dgr-say role="status" aria-live="polite"></p>';
        if (focus) { const li = w.querySelector(`[data-dgr-id="${CSS.escape(focus.id)}"]`); const b = li?.querySelector(focus.sel); (b && !b.disabled ? b : li?.querySelector('[data-dgr-grip]'))?.focus({preventScroll: true}); }
    }
    function endEdit(el) {
        const box = el.querySelector('[data-dgp]'), E = el._dgrEdit; if (!box || !E) return;
        el._dgrEdit = null; box.classList.remove('is-dgr-edit'); box.querySelector(':scope > [data-dgr]')?.remove();
        const go = box.querySelector('[data-dgr-go]'); if (go) { go.setAttribute('aria-expanded', 'false'); go.focus({preventScroll: true}); }
        const kind = box._dgrKind, before = E.before, after = snapLay(kind);
        if (JSON.stringify(before) === JSON.stringify(after)) return;
        const put = v => () => { putSnap(kind, v); const b = el.querySelector('[data-dgp]'); if (b) { arrangeBox(el, b); if (el._dgrEdit) { el._dgrEdit.L = draftList(b); el._dgrEdit.scope = scopeFor(kind); drawEdit(el); } } };
        A()?.undoToast?.(i18n('Liste rangée.'), {undo: put(before), redo: put(after)});
    }
    /** un pas vers le haut (-1) ou le bas (+1), sans sortir de son groupe (★ ou non) */
    function step(E, id, dir) {
        const L = E.L, i = L.findIndex(x => x.id === id), j = i + dir;
        if (i < 0 || j < 0 || j >= L.length || L[j].fav !== L[i].fav) return false;
        [L[i], L[j]] = [L[j], L[i]]; return true;
    }
    const sortFav = L => [...L.filter(x => x.fav), ...L.filter(x => !x.fav)];
    function act(el, b) {
        const E = el._dgrEdit, box = el.querySelector('[data-dgp]'); if (!E || !box) return;
        const li = b.closest('[data-dgr-id]'), id = li?.dataset.dgrId, x = E.L.find(y => y.id === id), a = b.dataset.dgrA;
        if (!x) return;
        const pos = () => i18n('« {name} » : place {i} sur {n}', {name: x.title, i: E.L.indexOf(x) + 1, n: E.L.length});
        if (a === 'up' || a === 'dn') { if (!step(E, id, a === 'up' ? -1 : 1)) return; saveDraft(el); drawEdit(el, {id, sel: `[data-dgr-a="${a}"]`}); say(el, pos()); }
        if (a === 'fav') { x.fav = !x.fav; E.L = sortFav(E.L); saveDraft(el); drawEdit(el, {id, sel: '[data-dgr-a="fav"]'}); say(el, x.fav ? i18n('« {name} » en favori, tout en haut', {name: x.title}) : pos()); }
        if (a === 'eye') { x.off = !x.off; saveDraft(el); drawEdit(el, {id, sel: '[data-dgr-a="eye"]'}); say(el, x.off ? i18n('« {name} » masquée', {name: x.title}) : i18n('« {name} » réaffichée', {name: x.title})); }
    }
    function resetOrder(el) {
        const E = el._dgrEdit; if (!E) return;
        const before = clone(E.L);
        const ids = (el.querySelector('[data-dgp]')?._dgrIds || []), byId = new Map(E.L.map(x => [x.id, x]));
        E.L = ids.filter(i => byId.has(i)).map(i => ({...byId.get(i), off: false, fav: false}));
        saveDraft(el); drawEdit(el); say(el, i18n('Ordre de départ remis.'));
        A()?.undoToast?.(i18n('Ordre de départ remis.'), {undo: () => { if (!el._dgrEdit) return; el._dgrEdit.L = clone(before); saveDraft(el); drawEdit(el); }});
    }
    function setScope(el, v) {
        const E = el._dgrEdit, box = el.querySelector('[data-dgp]'); if (!E || !box || (v !== 'all' && v !== 'kind') || v === E.scope) return;
        const kind = box._dgrKind;
        if (v === 'kind') { E.scope = 'kind'; saveDraft(el); } // part du rangement montré, puis sur mesure
        else { const pf = prefs(); if (okKind(kind)) delete pf.kinds[kind]; putPrefs(pf); E.scope = 'all'; E.L = draftList(box); arrangeBox(el, box); } // le rangement commun revient
        drawEdit(el); el.querySelector(`[data-dgr-scope][value="${v}"]`)?.focus({preventScroll: true});
    }
    /** ⠿ glisser (souris, doigt, stylet) : la ligne suit, posée au relâché */
    function dragStart(el, grip, e) {
        const li = grip.closest('[data-dgr-id]'), list = li?.parentElement, E = el._dgrEdit; if (!li || !E || e.button > 0) return;
        e.preventDefault(); grip.focus({preventScroll: true});
        li.classList.add('is-drag');
        const fav = li.classList.contains('is-fav');
        const move = ev => {
            const t = document.elementFromPoint(ev.clientX, ev.clientY)?.closest?.('[data-dgr-id]');
            if (!t || t === li || t.parentElement !== list || t.classList.contains('is-fav') !== fav) return;
            const r = t.getBoundingClientRect(); if (ev.clientY < r.top + r.height / 2) t.before(li); else t.after(li);
        };
        const up = () => {
            root.removeEventListener('pointermove', move, true); root.removeEventListener('pointerup', up, true); root.removeEventListener('pointercancel', up, true);
            li.classList.remove('is-drag');
            const ids = [...list.querySelectorAll(':scope > [data-dgr-id]')].map(x => x.dataset.dgrId), byId = new Map(E.L.map(x => [x.id, x]));
            const L2 = ids.map(i => byId.get(i)).filter(Boolean);
            if (L2.length === E.L.length && L2.some((x, i) => x !== E.L[i])) { E.L = L2; saveDraft(el); const x = byId.get(li.dataset.dgrId); drawEdit(el, {id: x.id, sel: '[data-dgr-grip]'}); say(el, i18n('« {name} » : place {i} sur {n}', {name: x.title, i: E.L.indexOf(x) + 1, n: E.L.length})); }
        };
        // écouté sur la fenêtre (pas de capture du pointeur : la ligne change de place sous le doigt, la capture se perdrait)
        root.addEventListener('pointermove', move, true); root.addEventListener('pointerup', up, true); root.addEventListener('pointercancel', up, true);
    }

    /* ═════════ Les écouteurs (une fois par panneau) ═════════ */
    function bind(el, api, sig) {
        el._dgpTidyApi = api; // le diagramme du panneau (essais : tests/test-personnaliser-diagrammes.js)
        el.addEventListener('input', e => { const t = e.target; if (!t.matches?.('[data-dgp-q]')) return; el._dgpQ = t.value; search(el); }, sig);
        el.addEventListener('keydown', e => { if (e.key === 'Escape' && e.target.matches?.('[data-dgp-q]') && e.target.value) { e.preventDefault(); e.stopPropagation(); e.target.value = ''; el._dgpQ = ''; search(el); } }, sig);
        // ✎ ranger : ⠿ puis ↑ ↓ au clavier ; Échap = « ✓ Terminé »
        el.addEventListener('keydown', e => {
            if (!el._dgrEdit || !e.target.closest?.('[data-dgr]')) return;
            if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); return endEdit(el); }
            if (!e.target.matches('[data-dgr-grip]') || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') || e.altKey || e.ctrlKey || e.metaKey) return;
            e.preventDefault(); e.stopPropagation();
            const id = e.target.closest('[data-dgr-id]').dataset.dgrId, x = el._dgrEdit.L.find(y => y.id === id);
            if (!step(el._dgrEdit, id, e.key === 'ArrowUp' ? -1 : 1)) return;
            saveDraft(el); drawEdit(el, {id, sel: '[data-dgr-grip]'}); say(el, i18n('« {name} » : place {i} sur {n}', {name: x.title, i: el._dgrEdit.L.indexOf(x) + 1, n: el._dgrEdit.L.length}));
        }, {capture: true, signal: sig.signal});
        el.addEventListener('pointerdown', e => { const g = e.target.closest?.('[data-dgr-grip]'); if (g && el.contains(g)) dragStart(el, g, e); }, sig);
        el.addEventListener('change', e => { if (e.target.matches?.('[data-dgr-scope]')) setScope(el, e.target.value); }, sig);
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
            if (b.hasAttribute('data-dgr-hidbtn')) { el._dgrShowHid = !el._dgrShowHid; const box = el.querySelector('[data-dgp]'); arrangeBox(el, box); box.querySelector(':scope > [data-dgr-hidbtn]')?.focus({preventScroll: true}); return; }
            if (readOnly()) return;
            if (b.hasAttribute('data-dgr-go')) return startEdit(el);
            if (b.hasAttribute('data-dgr-ok')) return endEdit(el);
            if (b.hasAttribute('data-dgr-reset')) return resetOrder(el);
            if (b.hasAttribute('data-dgr-all') && el._dgrEdit) { el._dgrEdit.L.forEach(x => { x.off = false; }); saveDraft(el); drawEdit(el); say(el, i18n('Tout est réaffiché.')); el.querySelector('[data-dgr-ok]')?.focus({preventScroll: true}); return; }
            if (b.dataset.dgrA) return act(el, b);
        }, {capture: true, signal: sig.signal});
    }

    ext.diagramPersoTidy = {bind, paint, changed: (el, api) => { learn(el, api); refresh(el, api); }, search, keysFor, changedSec, copyStyle, diff, prefs, KEY, KEYS, arrange, mergeOrder, saveLayout, layoutFor, scopeFor};
})();
