/* LCNDA — 📚 « Regarde là » : ce qui reste chargé au démarrage (petit).
 * Pour chaque acte qui manque à un ancêtre, l'app lit la liste officielle des inventaires d'archives (data.gouv.fr, d'après
 * FranceArchives, Licence Ouverte 2.0 : assets/data/ri-*.json.gz) et dit où regarder : « Regarde là : … », « ou là : … », avec la cote
 * et la raison. Elle dit où chercher, jamais que l'acte y est.
 * Ici : les réglages, les places à remplir (une place ne se remplit que quand elle est visible), les entrées (Listes, ⌘K, 🧭 Je veux…,
 * menu ⋯ de la fiche), le bloc de la fiche d'une personne décédée, la partie de la fiche d'un lieu, « 🌍 Où chercher ? » et
 * « 🗄 Préparer une visite ». Le reste arrive à la demande (LCNDA_LAZY, groupe « regardeLa ») : app-inventaires-core.js (calculs),
 * app-cotes-core.js (lire une cote), heritage-regarde-la-ui.js (lignes, pistes, recherche, réglages), heritage-regarde-la-b.js (le tuto).
 *   LCNDA_EXT.regardeLa = {open({person, act, q, dep, ins}), slot(manque), tuto(), lire(cote, {dep, src}), personInto(place, id),
 *     openList(partie), openSettings(), settings(), save(), DEF, ACTS}
 * Serveur : lib/regarde_la.php (rla_list, rla_write). Rien ne part sur Internet, sauf un lien ↗ que l'on ouvre. Personne vivante : rien.
 * Maquette validée : docs/design/archives-qui-parlent.html. Essai : tests/test-regarde-la.js. */
(function () {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {}, UI = () => window.LCNDA_UI || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const RO = () => document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST || document.documentElement.classList.contains('base-readonly');
    const KEY = 'genealogie-regarde-la', LIST = 'regarde_la', BLOCK = 'regarde_la', TAB = ['regarde_la', '25m', '📚 Regarde là'];

    /* ═════════ les réglages (une clé, page Réglages → 📚 Regarde là) ═════════ */
    const DEF = {on: 1, gaps: 1, fiche: 1, lieu: 1, ouc: 1, visite: 1, show: 2, max: 6, each: 2, km: 20, margin: 2, tri: 'auto', order: [], off: [], acts: {},
        why: 1, communes: 1, name: 1, strict: 0, w: 0, read: 1, copy: 1, fa: 1, inquiry: 1, neg: 'auto', first: '', next: '', color: '', size: 15, group: 'service', mine: [], tuto: {}};
    /** « ~ mon  sujet » → « ~mon sujet » ; '' si ce n'en est pas un */
    const own = v => { const t = String(v ?? ''); if (t[0] !== '~') return ''; const x = [...t.slice(1).replace(/\s+/g, ' ').trim()].slice(0, 60).join('').trim(); return x ? '~' + x : ''; };
    const RANGE = {show: [0, 12], max: [1, 12], each: [1, 6], km: [0, 80], margin: [0, 10], size: [13, 20]};
    let memo = null, raw = null;
    function settings() {
        let r = ''; try { r = localStorage.getItem(KEY) || ''; } catch (_) {}
        if (memo && raw === r) return memo;
        let o = {}; try { o = JSON.parse(r || '{}') || {}; } catch (_) {}
        const s = {...DEF, ...(typeof o === 'object' && !Array.isArray(o) ? o : {})};
        for (const [k, [a, b]] of Object.entries(RANGE)) { const n = Math.round(Number(s[k])); s[k] = Number.isFinite(n) ? Math.min(b, Math.max(a, n)) : DEF[k]; }
        for (const k of ['order', 'off', 'mine']) if (!Array.isArray(s[k])) s[k] = [];
        s.mine = s.mine.map(own).filter((x, i, l) => x && l.indexOf(x) === i).slice(0, 40);
        for (const k of ['acts', 'tuto']) if (!s[k] || typeof s[k] !== 'object' || Array.isArray(s[k])) s[k] = {};
        if (!/^#[0-9a-f]{6}$/i.test(s.color)) s.color = '';
        raw = r; return (memo = s);
    }
    /** garde seulement ce qui change du départ ; sans rien : ↺ comme au départ */
    function save(patch) {
        const s = patch ? {...settings(), ...patch} : {...DEF}, o = {};
        for (const k of Object.keys(DEF)) if (JSON.stringify(s[k]) !== JSON.stringify(DEF[k])) o[k] = s[k];
        try { if (Object.keys(o).length) localStorage.setItem(KEY, JSON.stringify(o)); else localStorage.removeItem(KEY); } catch (_) {}
        memo = null; window.dispatchEvent(new CustomEvent('lcnda:regarde-la-settings')); return settings();
    }

    /* ═════════ les places à remplir ═════════ */
    const ACTS = ['birth', 'parents', 'marriage', 'contract', 'military', 'census', 'death', 'succession'];
    const actOf = k => (k === 'socface' ? 'census' : ACTS.includes(k) ? k : '');
    const REG = new Map();
    let io = null, tm = 0, watching = false;
    async function ensure() {
        if (ext.regardeUi?.fill) return true;
        const ok = window.LCNDA_LAZY?.load ? await window.LCNDA_LAZY.load('regardeLa') : false;
        return ok && !!ext.regardeUi?.fill;
    }
    const broken = () => { const m = T('Cet écran n’a pas pu se charger. Recharge la page.'); return UI().notice ? UI().notice('error', esc(m)) : `<p>${esc(m)}</p>`; };
    async function fill(el) {
        const it = REG.get(el.dataset.rlaSlot); if (!it) return;
        if (await ensure()) { if (el.isConnected) await ext.regardeUi.fill(el, it); } else el.innerHTML = broken();
    }
    const near = el => { const r = el.getBoundingClientRect(); return r.top < window.innerHeight + 240 && r.bottom > -240 && (r.width > 0 || el.offsetParent !== null); };
    function scan() {
        document.querySelectorAll('.rla-slot:not([data-rla-on])').forEach(el => {
            el.dataset.rlaOn = '1';
            if (!('IntersectionObserver' in window)) { fill(el); return; }
            io = io || new IntersectionObserver(l => l.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); fill(e.target); } }), {rootMargin: '240px 0px', scrollMargin: '240px 0px'});
            io.observe(el);
        });
    }
    function soon() {
        if (!tm) tm = setTimeout(() => { tm = 0; scan(); }, 60);
        if (watching) return; const ws = document.getElementById('workspace'); if (!ws) return;
        watching = true; new MutationObserver(soon).observe(ws, {childList: true, subtree: true});
    }
    const place = (key, it) => { if (REG.size > 4000) REG.clear(); REG.set(key, it); soon(); return `<div class="rla-slot" data-rla-slot="${esc(key)}"></div>`; };
    /** sous un acte qui manque (une ligne de « 🔍 Que manque-t-il ? ») : la place de ses registres ; '' s'il n'y a rien à dire */
    function slot(it, at = 'gaps') {
        const s = settings(), act = actOf(it?.kind), a = it?.archive || {};
        if (!s.on || !s[at] || !act || !(Number(it.person_id) > 0) || s.acts[act]?.on === 0 || a.france === false || (!it.place && it.lat == null)) return '';
        if (!a.code && it.lat == null) return '';
        return place([at, it.person_id, it.kind, it.from ?? '', it.to ?? '', it.place_id || it.place || ''].join('|'), {type: 'act', act, web: it.kind === 'socface', person: Number(it.person_id), name: String(it.name || ''), from: Number(it.from) || 0, to: Number(it.to) || 0,
            place: String(it.place || ''), lat: it.lat == null ? null : Number(it.lat), lon: it.lon == null ? null : Number(it.lon), dep: String(a.code || '')});
    }
    /** les pistes déjà gardées pour une personne */
    const leads = pid => place(`leads|${pid}`, {type: 'leads', person: Number(pid)});
    window.addEventListener('beforeprint', () => { try { ext.regardeUi?.fillAll?.(document.querySelectorAll('.rla-slot'), REG); } catch (_) {} });

    /* ═════════ la fiche d'une personne décédée et 🌍 Où chercher ? : ce qui lui manque ═════════ */
    const LABEL = {birth: ['👶', 'Sa naissance'], parents: ['👪', 'Ses parents'], marriage: ['💍', 'Son mariage'], contract: ['✒️', 'Son contrat de mariage'], military: ['🎖️', 'Son service militaire'], census: ['🏠', 'Les recensements'], death: ['⚰️', 'Son décès'], succession: ['🧾', 'Sa succession']};
    /** les autres sujets de « L'ajouter pour » : ils ne manquent jamais tout seuls, on les choisit (une piste sur une terre, un procès, un hôpital…) */
    const MORE = [['Sa famille', {children: ['🧒', 'Ses enfants'], divorce: ['💔', 'Son divorce'], guardian: ['⚖️', 'Une tutelle, un conseil de famille'], foundling: ['🍼', 'Un enfant trouvé, un enfant assisté'], family: ['🏰', 'Les papiers d’une famille, d’une seigneurie']}],
        ['Ses biens', {land: ['🗺', 'Ses terres, sa maison'], sales: ['🏦', 'Ses achats, ses ventes, ses dettes'], will: ['🖋', 'Son testament'], national: ['📜', 'Les biens nationaux, un émigré']}],
        ['Sa vie', {job: ['🏭', 'Son métier, son entreprise'], school: ['🎒', 'Son école'], vote: ['🗳', 'Les listes d’électeurs'], passport: ['🛂', 'Un passeport, une naturalisation'], church: ['⛪', 'Un prêtre, une religieuse, une confrérie'], hospital: ['🏥', 'L’hôpital, l’hospice'],
            war: ['🕊', 'La guerre : victime, prisonnier, dommages'], trial: ['🏛', 'Un procès, une condamnation, la prison'], town: ['🏘', 'La vie de sa commune']}]];
    MORE.forEach(([, l]) => Object.assign(LABEL, l)); LABEL.other = ['📁', 'Un autre papier'];
    /** un sujet : son pictogramme et son nom ; « ~texte » est un sujet écrit à la main (gardé tel quel, jamais traduit) */
    const sujet = a => { const m = own(a); return m ? {icon: '🏷️', name: m.slice(1), own: true} : LABEL[a] ? {icon: LABEL[a][0], name: T(LABEL[a][1])} : {icon: '📁', name: ''}; };
    const known = a => !!(LABEL[a] || own(a));
    const years = it => (it.from && it.to && it.from !== it.to ? T('de {a} à {b}', {a: it.from, b: it.to}) : it.from || it.to ? T('vers {y}', {y: it.from || it.to}) : T('année pas connue'));
    const gapsOf = new Map(); // gardé une minute : la fiche et « Où chercher ? » demandent la même chose
    async function missing(pid) {
        const c = gapsOf.get(pid); if (c && Date.now() - c.at < 60000) return c.l;
        const d = await A().api('research_gaps', {person: pid, gen: 2, limit: 200}), l = (d?.items || []).filter(x => Number(x.person_id) === Number(pid) && x.kind !== 'socface');
        if (gapsOf.size > 60) gapsOf.clear(); gapsOf.set(pid, {at: Date.now(), l}); return l;
    }
    window.addEventListener('lcnda:data-changed', () => gapsOf.clear());
    /** remplit `host` ; rend le nombre d'actes montrés (0 : rien à montrer, vivante, ou pas de lieu) */
    async function personInto(host, pid, at = 'fiche') {
        const s = settings(); if (!s.on || !s[at] || !(pid > 0)) return 0;
        const [l, r] = await Promise.all([missing(pid), A().api('rla_list', {person: pid}).catch(() => null)]);
        const st = r?.result || r; if (!st || (st.quiet || []).map(Number).includes(Number(pid))) return 0;
        const rows = l.map(it => [it, slot(it, at)]).filter(x => x[1]), n = (st.rows || []).length;
        if (!rows.length && !n) return 0;
        host.innerHTML = `<p class="muted rla-intro">${esc(T('Pour chaque acte qui manque, les registres à consulter, avec leur cote. La liste dit où chercher, pas que l’acte y est.'))}</p>
            ${rows.map(([it, h]) => { const [ico, lab] = LABEL[actOf(it.kind)]; return `<section class="rla-gap" data-rla-kind="${esc(actOf(it.kind))}"><header><h4>${ico} ${esc(T(lab))}</h4><span>${esc([it.place, years(it)].filter(Boolean).join(' · '))}</span></header>${h}</section>`; }).join('')}
            ${leads(pid)}
            <p class="rla-foot"><button type="button" class="button small secondary" data-rla-open="${Number(pid)}">🔍 ${esc(T('Chercher dans toute la liste'))}</button><button type="button" class="button small secondary" data-rla-tuto>🧭 ${esc(T('Pas à pas'))}</button><button type="button" class="button small secondary" data-rla-set>⚙️ ${esc(T('Régler'))}</button></p>`;
        soon(); return rows.length + n;
    }
    ext.personBlocks = ext.personBlocks || {};
    ext.personBlocks[BLOCK] = (index, detail) => {
        const p = detail?.person, s = settings();
        if (!s.on || !s.fiche || !p?.id || p.kind === 'animal' || p.living_status === 'living' || Number(p.is_private) === 1 || !A().card) return '';
        return A().card(index, T('📚 Regarde là'), '', `<div class="rla-person" data-rla-person="${Number(p.id)}"></div>`, 'span-12').replace('<section class="card ', '<section hidden class="card ');
    };
    const idle = fn => (window.requestIdleCallback ? window.requestIdleCallback(fn, {timeout: 1500}) : setTimeout(fn, 300));
    (ext.afterPerson = ext.afterPerson || []).push(() => {
        document.querySelectorAll('#workspace [data-rla-person]:not([data-rla-on])').forEach(h => {
            h.dataset.rlaOn = '1';
            idle(async () => { if (!h.isConnected) { delete h.dataset.rlaOn; return; } let n = 0; // (sorti de la page avec son bloc, app-fiche-lazy.js : on le reprend à son retour)
                try { n = await personInto(h, Number(h.dataset.rlaPerson)); } catch (_) {} const c = h.closest('section.card'); if (c) c.hidden = !n; });
        });
    });
    const oucHook = async (view, body) => {
        const pid = Number(view?.pid) || 0, s = settings(); if (!pid || !s.on || !s.ouc || !body) return;
        const box = document.createElement('section'); box.className = 'rla-ouc'; box.innerHTML = `<h3>📚 ${esc(T('Regarde là'))} <small class="muted">${esc(T('lu dans la liste officielle, sur ton ordinateur'))}</small></h3><div></div>`;
        let n = 0; try { n = await personInto(box.lastElementChild, pid, 'ouc'); } catch (_) {}
        if (!n || !body.isConnected || body.querySelector('.rla-ouc')) return;
        const at = body.querySelector('.ad-ouc') || body.querySelector('.ouc-facts'); if (at) at.after(box); else body.prepend(box); soon();
    };
    const hookOuc = (n = 0) => { const O = ext.ouChercher; if (!O) { if (n < 100) setTimeout(() => hookOuc(n + 1), 200); return; } O.afterRedraw = O.afterRedraw || []; if (!O.afterRedraw.includes(oucHook)) O.afterRedraw.push(oucHook); };
    hookOuc();

    /* ═════════ la fiche d'un lieu ═════════ */
    (ext.monographSections = ext.monographSections || []).push({
        id: 'regarde_la', icon: '📚', label: 'Les registres à consulter', group: 'Le lieu', defaultOn: true, enabled: () => { const s = settings(); return !!(s.on && s.lieu); }, source: 'data.gouv.fr, d’après FranceArchives (Licence Ouverte 2.0)',
        render: async (pl, host, ctx) => ((await ensure()) ? ext.regardeUi.place(host, pl, ctx) : false)});

    /* ═════════ 🗄 Préparer une visite : les cotes gardées dans ses pistes, en plus ═════════ */
    async function withLeads(o) {
        const code = String(o?.archive?.code || ''), ids = [...new Set((o?.items || []).map(x => Number(x.person_id)).filter(Boolean))].slice(0, 400);
        if (!code || !ids.length || o.rla || !settings().visite) return o;
        try {
            const r = await A().api('rla_list', {ids: ids.join(',')}), rows = ((r?.result || r)?.rows || []).filter(x => x.state === 'todo' && x.dep === code);
            if (!rows.length) return o;
            const by = new Map(o.items.map(x => [Number(x.person_id), x]));
            return {...o, items: [...rows.map(x => { const p = by.get(x.person_id) || {}; return {kind: x.act, name: p.name || '', place: p.place || '', person_id: x.person_id, from: x.want_from || p.from, to: x.want_to || p.to, what: sujet(x.act).name, where: [{series: x.cote || x.title, detail: x.title}]}; }), ...o.items]};
        } catch (_) { return o; }
    }
    function hookVisit(n = 0) {
        const base = ext.visitPrepare; if (!base) { if (n < 60) setTimeout(() => hookVisit(n + 1), 300); return; }
        if (base._rla) return;
        const w = async o => base(await withLeads(o)); w._rla = true; ext.visitPrepare = w;
    }
    document.addEventListener('DOMContentLoaded', () => hookVisit(), {once: true}); if (document.readyState !== 'loading') hookVisit();

    /* ═════════ ouvrir ═════════ */
    const need = async run => { if (await ensure()) return run(ext.regardeUi); A().toast?.(T('Cet écran n’a pas pu se charger. Recharge la page.'), 'error'); return null; };
    /** 📚 la fenêtre « Chercher dans les inventaires » */
    const open = (o = {}) => need(u => u.open(o));
    /** 🧭 le tuto « Chercher dans les archives en ligne, pas à pas » */
    const tuto = (o = {}) => need(u => u.tuto(o));
    /** ⓘ une petite fenêtre qui explique une cote */
    const lire = (cote, o = {}) => need(u => u.lire(cote, o));
    function openSettings() { const st = A().state; if (!st) return; document.querySelectorAll('dialog[open]').forEach(d => d.close()); st.maintenanceTab = TAB[0]; A().persistUiState?.(); A().setModule?.('maintenance'); }
    let part = '';
    function openList(p = '') { const st = A().state; if (!st) return; document.querySelectorAll('dialog[open]').forEach(d => d.close()); part = p; st.listType = LIST; if (st.module === 'listes') { A().renderSidebar?.(); render(++st.workspaceToken); } else A().setModule?.('listes'); }
    async function render(token) {
        const w = document.getElementById('workspace'); if (!w) return; const p = part; part = '';
        w.innerHTML = `<section class="page rla-page">${UI().spinner ? UI().spinner(T('Lecture de la liste…')) : ''}</section>`;
        const ok = await ensure(); if (token !== undefined && token !== A().state?.workspaceToken) return;
        const pg = w.querySelector('.rla-page'); if (!pg) return;
        if (!ok) { pg.innerHTML = broken(); return; }
        return ext.regardeUi.page(pg, {part: p, token});
    }
    ext.maintenance = ext.maintenance || {};
    ext.maintenance[TAB[0]] = async token => {
        const w = document.getElementById('workspace'); if (!w) return;
        w.innerHTML = `<section class="page">${UI().spinner ? UI().spinner(T('Chargement…')) : ''}</section>`;
        const ok = await ensure(); if (token !== undefined && token !== A().state?.workspaceToken) return;
        if (!ok) { w.innerHTML = `<section class="page">${broken()}</section>`; return; }
        return ext.regardeUi.settings(token);
    };
    document.addEventListener('click', e => {
        const b = e.target.closest?.('[data-rla-open], [data-rla-tuto], [data-rla-set], [data-rla-list]'); if (!b) return;
        e.preventDefault();
        if (b.dataset.rlaOpen !== undefined) open({person: Number(b.dataset.rlaOpen) || 0}); else if (b.dataset.rlaTuto !== undefined) tuto(); else if (b.dataset.rlaSet !== undefined) openSettings(); else openList(b.dataset.rlaList);
    });

    /* ═════════ Listes, Réglages, le bloc de la fiche ═════════ */
    function register() {
        const app = A(), L = app.defaultListTypes, tabs = app.defaultMaintenanceTabs, B = app.defaultPersonBlocks; if (!Array.isArray(L)) return false;
        if (!L.some(x => x[0] === LIST)) L.push([LIST, '10e', '📚 Registres à consulter']);
        const g = (ext.listGroupDefaults || []).find(x => x[0] === 'g_research'); if (g && !g[3].includes(LIST)) g[3].push(LIST);
        if (Array.isArray(tabs) && !tabs.some(t => t[0] === TAB[0])) { const i = tabs.findIndex(t => t[0] === 'archives_dispo'); tabs.splice(i < 0 ? tabs.length : i + 1, 0, TAB); }
        if (ext.maintKeywords) ext.maintKeywords[TAB[0]] ||= 'archives inventaires registres cote cotes regarde là ou là que manque-t-il distance marge ordre des papiers notaires recensements franceArchives pistes vu rien trouvé tuto séries lettres';
        if (Array.isArray(B) && !B.some(b => b[0] === BLOCK)) { let i = B.findIndex(b => b[0] === 'lot_n'); if (i < 0) i = B.findIndex(b => b[0] === 'histoire_autour'); B.splice(i < 0 ? B.length : i + 1, 0, [BLOCK, '📚 Regarde là']); }
        if (app.defaultPersonBlockSpans) app.defaultPersonBlockSpans[BLOCK] ||= '12';
        let f = ext.listHandler; for (let n = 0; f && n < 80; n++, f = f._prev) if (f._rla) return true;
        const prev = ext.listHandler, h = type => (type === LIST ? (tok => render(tok)) : prev?.(type) || null); h._rla = true; h._prev = prev; ext.listHandler = h;
        return true;
    }
    if (!register()) document.addEventListener('DOMContentLoaded', register, {once: true});
    document.addEventListener('DOMContentLoaded', () => { setTimeout(register, 0); setTimeout(register, 1500); setTimeout(register, 4000); }, {once: true});

    /* ═════════ le menu ⋯ de la fiche, ⌘K, 🧭 Je veux… (et l'aide « ? » du haut, qui reprend les mêmes) ═════════ */
    (ext.personMoreItems = ext.personMoreItems || []).push(detail => {
        const p = detail?.person; if (!p?.id || p.kind === 'animal' || p.living_status === 'living' || Number(p.is_private) === 1) return null;
        return {key: 'regarde-la', icon: '📚', label: T({male: 'Quels registres consulter pour lui ?', female: 'Quels registres consulter pour elle ?'}[p.gender] || 'Quels registres consulter pour cette personne ?'), run: () => open({person: Number(p.id)})};
    });
    const fold = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, ' ');
    const WAYS = [['📚', 'Chercher dans les inventaires d’archives', 'archives inventaire registres registre cote cotes notaires notaire liste officielle francearchives depouiller regarde la', 'Toute la liste officielle, sans Internet', () => open()],
        ['📚', 'Registres à consulter', 'pistes registres a voir vu rien trouve cotes visite archives regarde la', 'Listes', () => openList('pistes')],
        ['🧭', 'Chercher dans les archives en ligne, pas à pas', 'tuto tutoriel aide archives en ligne departementales cote cotes lettres serie series etat civil comment chercher', 'Le tuto en 8 étapes', () => tuto()],
        ['ⓘ', 'Lire une cote d’archives', 'cote cotes lettres serie series archives 3 e 4 e 3 q 6 m decoder expliquer', 'Tape une cote, l’app l’explique', () => lire('')]];
    function provider(q) {
        const w = fold(q).split(/[^a-z0-9]+/).filter(x => x.length >= 3); if (!w.length) return [];
        return WAYS.filter(x => w.every(y => fold(`${T(x[1])} ${x[1]} ${x[2]}`).includes(y))).map(x => ({label: `${x[0]} ${T(x[1])}`, hint: T(x[3]), go: x[4]}));
    }
    ext.quickSearchProviders = ext.quickSearchProviders || []; if (!ext.quickSearchProviders.includes(provider)) ext.quickSearchProviders.push(provider);
    (ext.intentsHand = ext.intentsHand || []).push(H => [
        H('rla_open', 'chercher', '📚', 'Savoir quel registre consulter', 'La liste officielle des inventaires d’archives, avec les cotes : par mot, par commune, par années. Un clic met le registre dans les pistes d’un ancêtre.', ['Listes', '📚 Registres à consulter'], {act: ['trouver'], obj: ['archive', 'acte'], words: WAYS[0][2], phrases: ['quel registre consulter', 'chercher dans les inventaires', 'trouver une cote'], go: () => open(), target: 'list:' + LIST, module: 'listes'}),
        H('rla_tuto', 'chercher', '🧭', 'Apprendre à chercher dans les archives en ligne', 'Huit étapes, de « je ne sais pas où aller » à « ma source est notée », les lettres des cotes et un petit exercice.', ['Listes', '📚 Registres à consulter', '🧭 Pas à pas'], {act: ['trouver', 'voir'], obj: ['archive', 'acte'], words: WAYS[2][2], phrases: ['comment chercher dans les archives', 'que veut dire cette cote', 'les lettres des archives', 'lire une cote'], go: () => tuto(), target: 'list:' + LIST, module: 'listes'})]);

    ext.regardeLa = {open, slot, leads, tuto, lire, personInto, openList, openSettings, settings, save, ensure, render, missing, near, soon, actOf, DEF, ACTS, LABEL, MORE, sujet, own, known, LIST, KEY, TAB, REG, RO};
})();
