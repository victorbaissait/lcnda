/**
 * ✨ Trésors — ⚙ « Réglages de ce trésor » : un seul panneau pour tous les trésors (pas un cas par trésor).
 *  1 La même famille partout : personne de départ, toute la base ou sa famille, côté (père / mère), générations, période, région.
 *  2 Qui on montre : conjoints, frères et sœurs, cousins, personnes sans date, personnes vivantes.
 *  3 Sujets délicats : enfants morts jeunes, guerres, maladies et causes de décès.
 *  4 Dates (long, court, année seule ; l'âge) et lieux (longs, courts, avec le département).
 *  5 Noms : nom de famille en MAJUSCULES / Majuscule / comme écrit ; tous les prénoms ou le prénom usuel ; Prénom NOM ou NOM Prénom.
 *  6 Version enfants (les sujets délicats cachés, les années seules, le prénom usuel, un texte plus grand).
 *  7 La langue d'un trésor (l'app passe dans cette langue le temps du trésor, puis revient à la sienne).
 * 10 Mes réglages tout prêts : des ensembles nommés (+ trois tout faits), à poser sur ce trésor ou sur tous.
 * 12 Figer ou mettre à jour : une copie de l'arbre gardée sur cet ordinateur (IndexedDB « lcnda-tresors-figes »), ou toujours à jour.
 * 15 Ce qui part au partage : photos, dates (complètes, années, rien), lieux (complets, département, rien) — ext.tresorShareClean.
 *
 * Un réglage commun à tous les trésors (« _tous ») + l'exception de chaque trésor, comme 🎨 le design :
 *   localStorage « genealogie-tresors-reglages » = {_tous: {...}, clé du trésor: {...}} ; « genealogie-tresors-profils » = [{name, p}].
 * Branché par le noyau commun (T de heritage-tresors.js), sans toucher aux trésors : T.tree (le filtre des personnes, la personne
 *   de départ, les noms, les lieux, les sujets délicats, la copie figée), T.dateFr / T.on (le format des dates), T.life (l'âge).
 *   Un trésor qui lit ses données ailleurs (son propre appel au serveur) ne suit pas : le panneau le dit (« Ce trésor suit : … »).
 * API : LCNDA_EXT.tresorPrefs(clé) → réglages effectifs ; .read/.write/.DEFAULTS/.usage ; ext.tresorPanel(clé, el?) le panneau ;
 *   ext.tresorPanelSections = [{id, title, html(clé, ctx), bind(el, clé, ctx)}] (les sections ajoutées par d'autres fichiers) ;
 *   ext.tresorShareClean(kind, payload, clé?) → ce qui part, nettoyé selon « Ce qui part au partage ».
 * Essai : tests/test-tresors-t1.js
 */
(() => {
    'use strict';
    const A = () => window.LCNDA_APP;
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const fold = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
    const KEY = 'genealogie-tresors-reglages', PKEY = 'genealogie-tresors-profils', ALL = '_tous';
    const ro = () => document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST || document.documentElement.classList.contains('base-readonly');
    const kiosk = () => document.body.classList.contains('is-kiosk');
    ext.tresorPanelSections = ext.tresorPanelSections || [];

    /* ═════════ Les réglages ═════════ */
    const DEFAULTS = Object.freeze({start: 0, qui: 'tout', side: '', gens: 0, from: 0, to: 0, region: '',
        spouses: true, siblings: true, cousins: true, nodate: true, living: true,
        kidsDead: false, wars: false, ills: false,
        dates: 'long', age: false, lieux: 'long',
        last: 'asis', first: 'all', order: 'fl',
        kids: false, lang: '', fige: '',
        shPhotos: true, shDates: 'full', shLieux: 'full'});
    const CHOICES = {qui: ['tout', 'famille'], side: ['', 'pere', 'mere'], dates: ['long', 'short', 'year'], lieux: ['long', 'short', 'county'], last: ['asis', 'upper', 'title'], first: ['all', 'usual'], order: ['fl', 'lf'], shDates: ['full', 'year', 'none'], shLieux: ['full', 'county', 'none']};
    const BOOLS = ['spouses', 'siblings', 'cousins', 'nodate', 'living', 'kidsDead', 'wars', 'ills', 'age', 'kids', 'shPhotos'];
    const langOk = c => !!c && (window.LCNDA_I18N?.CODES || []).includes(c);
    /** des réglages validés (le reste est jeté) */
    function clean(d) {
        const o = {}; if (!isObj(d)) return o;
        Object.entries(CHOICES).forEach(([k, l]) => { if (d[k] != null && l.includes(String(d[k]))) o[k] = String(d[k]); });
        BOOLS.forEach(k => { if (typeof d[k] === 'boolean') o[k] = d[k]; });
        const int = (k, lo, hi) => { if (d[k] === '' || d[k] == null) return; const v = Math.round(Number(d[k])); if (Number.isFinite(v) && v >= lo && v <= hi) o[k] = v; };
        int('start', 0, 1e9); int('gens', 0, 30); int('from', 0, 2200); int('to', 0, 2200);
        if (typeof d.region === 'string') o.region = d.region.trim().slice(0, 80);
        if (d.lang === '' || langOk(d.lang)) o.lang = d.lang;
        if (d.fige === '' || /^\d{4}-\d{2}-\d{2}$/.test(String(d.fige || ''))) o.fige = String(d.fige || '');
        return o;
    }
    const read = () => { try { const t = JSON.parse(localStorage.getItem(KEY) || '{}'); return isObj(t) ? t : {}; } catch (_) { return {}; } };
    let ver = 0;
    function write(t) {
        const out = {};
        Object.entries(isObj(t) ? t : {}).forEach(([k, d]) => { if (!/^[\w-]{1,60}$/.test(k)) return; const c = clean(d); if (Object.keys(c).length) out[k] = c; });
        try { if (Object.keys(out).length) localStorage.setItem(KEY, JSON.stringify(out)); else localStorage.removeItem(KEY); } catch (_) {}
        ver++; return out;
    }
    window.addEventListener('storage', e => { if (e.key === KEY) ver++; });
    /** les réglages d'un trésor : les réglages communs, puis les siens par-dessus ; la version enfants en impose quelques-uns */
    function effective(key, t = read()) {
        const base = clean(t[ALL]), own = key && key !== ALL ? clean(t[key]) : {};
        const out = {...DEFAULTS, ...globalDefaults(), ...base, ...own}; // ✍️ 📅 le réglage commun « Noms et dates » d'abord : le trésor garde son choix seulement s'il a été changé ici
        out._figeFrom = own.fige ? key : base.fige ? ALL : '';
        if (out.kids) Object.assign(out, {kidsDead: true, wars: true, ills: true, dates: 'year', first: 'usual'});
        return out;
    }
    /** ✍️ 📅 Réglages → Apparence → « Noms et dates » (app-noms-dates.js) : noms, dates et âge de départ de chaque trésor */
    const globalDefaults = () => { try { return clean(window.LCNDA_NOMS_DATES?.tresorDefaults?.() || {}); } catch (_) { return {}; } };
    const memo = {ver: -1, g: '', map: new Map()};
    const prefsOf = key => { const g = JSON.stringify(globalDefaults()); if (memo.ver !== ver || memo.g !== g) { memo.ver = ver; memo.g = g; memo.map.clear(); } if (!memo.map.has(key)) memo.map.set(key, effective(key)); return memo.map.get(key); };
    /** la clé du trésor ouvert (rien hors de l'onglet ✨ Trésors) */
    const curKey = () => (A()?.state?.module === 'tresors' ? document.querySelector('#workspace section[data-tr-page]')?.dataset.trPage || '' : '');
    const curPrefs = () => { const k = curKey(); return k ? prefsOf(k) : null; };
    /** un réglage différent de celui de départ (ce qui change vraiment quelque chose) */
    const changed = (P, keys) => keys.some(k => P[k] !== DEFAULTS[k]);
    const FAMILY_KEYS = ['start', 'qui', 'side', 'gens', 'from', 'to', 'region', 'spouses', 'siblings', 'cousins', 'nodate', 'living', 'kidsDead', 'wars', 'ills', 'lieux', 'last', 'first', 'order'];

    /* ═════════ Ce que chaque trésor lit du noyau commun (pour dire « Ce trésor suit : … ») ═════════ */
    const usage = {};
    const use = what => { const k = curKey(); if (!k) return; (usage[k] = usage[k] || new Set()).add(what); };

    /* ═════════ 🧊 La copie figée de l'arbre (sur cet ordinateur) ═════════ */
    const IDB = 'lcnda-tresors-figes';
    const idb = () => new Promise((res, rej) => { try { const r = indexedDB.open(IDB, 1); r.onupgradeneeded = () => r.result.createObjectStore('s'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); } catch (e) { rej(e); } });
    const idbDo = (mode, fn) => idb().then(db => new Promise((res, rej) => { const tx = db.transaction('s', mode), st = tx.objectStore('s'), rq = fn(st); tx.oncomplete = () => { db.close(); res(rq?.result); }; tx.onerror = () => { db.close(); rej(tx.error); }; }));
    const frozen = new Map(); // scope → {at, data} (lu une fois)
    const frozenGet = async scope => { if (frozen.has(scope)) return frozen.get(scope); const v = await idbDo('readonly', st => st.get(scope)).catch(() => null); frozen.set(scope, v || null); return v || null; };
    const frozenPut = async (scope, data) => { const v = {at: new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10), data}; await idbDo('readwrite', st => st.put(v, scope)); frozen.set(scope, v); return v; };
    const frozenDel = async scope => { await idbDo('readwrite', st => st.delete(scope)).catch(() => null); frozen.set(scope, null); };
    const raw = tr => ({people: tr.people, families: tr.families, events: tr.events, places: tr.places, ...Object.fromEntries(Object.entries(tr).filter(([k, v]) => !['people', 'families', 'events', 'places', 'byId', 'kids', 'fams', 'evBy'].includes(k) && !(v instanceof Map)))});

    /* ═════════ Le filtre commun : l'arbre vu à travers les réglages ═════════ */
    /** les index de l'arbre (les mêmes que T.tree) */
    function indexed(d) {
        const byId = new Map(d.people.map(p => [p.id, p])), kids = new Map(), fams = new Map();
        d.families.forEach(f => { [f.a, f.b].filter(Boolean).forEach(x => { if (!fams.has(x)) fams.set(x, []); fams.get(x).push(f); if (!kids.has(x)) kids.set(x, []); kids.get(x).push(...f.children); }); });
        const evBy = new Map(); d.events.forEach(e => { const k = e.p ? 'p' + e.p : 'f' + e.f; if (!evBy.has(k)) evBy.set(k, []); evBy.get(k).push(e); });
        return {...d, byId, kids, fams, evBy};
    }
    const WAR = /guerre|bataille|mort pour la france|mpf|tranch[ée]e|front\b|d[ée]port|fusill|combat|mobilis|captivit|prisonnier|r[ée]sistan|bombard|\bwar\b|battle|killed in action/i;
    const ILL = /maladie|[ée]pid[ée]mie|chol[ée]ra|tubercul|phtisie|grippe|variole|typho|peste|cancer|fi[èe]vre|dipht[ée]rie|rougeole|m[ée]ning|asile|aliéné|infirmit|disease|illness|fever/i;
    const usualFirst = s => String(s || '').trim().split(/\s+/)[0] || '';
    const titleCase = s => String(s || '').toLocaleLowerCase('fr').replace(/(^|[\s'’-])(\p{L})/gu, (m, a, b) => a + b.toLocaleUpperCase('fr'));
    function nameOf(p, P) {
        const last = p.last || '', given0 = last && p.name && p.name.endsWith(last) ? p.name.slice(0, -last.length).trim() : (p.first || '');
        const given = P.first === 'usual' ? usualFirst(p.first || given0) : given0;
        const L = P.last === 'upper' ? last.toLocaleUpperCase('fr') : P.last === 'title' ? titleCase(last) : last;
        return (P.order === 'lf' ? [L, given] : [given, L]).filter(Boolean).join(' ');
    }
    const cache = new WeakMap();
    function transform(tr, P) {
        const sig = JSON.stringify(FAMILY_KEYS.map(k => P[k]));
        let per = cache.get(tr); if (!per) cache.set(tr, per = new Map());
        if (per.has(sig)) return per.get(sig);
        const out = apply(tr, P); per.set(sig, out); if (per.size > 12) per.delete(per.keys().next().value);
        return out;
    }
    function apply(tr, P) {
        const now = new Date().getFullYear();
        let people = tr.people.map(p => ({...p}));
        const by0 = new Map(people.map(p => [p.id, p]));
        // 1 la personne de départ
        if (P.start && by0.has(P.start)) people.forEach(p => { p.start = p.id === P.start; });
        const root = people.find(p => p.start) || people[0] || null;
        let keep = null; // null : tout le monde
        // 1 + 2 : la famille de la personne de départ (côté, générations, conjoints, fratrie, cousins)
        if (root && (P.qui === 'famille' || P.side || P.gens)) {
            keep = new Set([root.id]);
            const anc = [], seen = new Set([root.id]); let cur = [root.id];
            for (let g = 1; cur.length && (!P.gens || g <= P.gens); g++) {
                const nx = [];
                cur.forEach(c => { const p = by0.get(c); [g === 1 && P.side === 'mere' ? null : p?.father, g === 1 && P.side === 'pere' ? null : p?.mother].filter(Boolean).forEach(a => { if (seen.has(a) || !by0.has(a)) return; seen.add(a); anc.push(a); nx.push(a); }); });
                cur = nx;
            }
            anc.forEach(a => keep.add(a));
            const desc = from => { const o = [], s = new Set(from); let c = [...from]; while (c.length) { const nx = []; c.forEach(x => (tr.kids.get(x) || []).forEach(k => { if (s.has(k) || !by0.has(k)) return; s.add(k); o.push(k); nx.push(k); })); c = nx; } return o; };
            desc([root.id]).forEach(k => keep.add(k));
                        if (P.cousins) desc(anc).forEach(k => keep.add(k));
            else if (P.siblings) anc.forEach(a => (tr.kids.get(a) || []).forEach(k => { if (by0.has(k)) keep.add(k); })); // les enfants des ancêtres gardés : frères et sœurs, oncles et tantes
            if (P.spouses) [...keep].forEach(x => (tr.fams.get(x) || []).forEach(f => [f.a, f.b].forEach(o => { if (o && by0.has(o)) keep.add(o); })));
        }
        // 1 la période, la région ; 2 sans date, vivants ; 3 enfants morts jeunes
        const span = p => { const a = p.by || (p.dy ? p.dy - 60 : null), b = p.dy || (p.living ? now : p.by ? p.by + 70 : null); return a || b ? [a || b, b || a] : null; };
        const reg = fold(P.region), placeHit = id => { const pl = id && tr.places[id]; return !!pl && (fold(pl.county) === reg || fold(pl.name).includes(reg) || (!!pl.county && fold(pl.county).includes(reg))); };
        const inRegion = p => placeHit(p.bplace) || placeHit(p.dplace) || (tr.evBy.get('p' + p.id) || []).some(e => placeHit(e.place));
        people = people.filter(p => {
            if (keep && !keep.has(p.id)) return false;
            if (!P.living && (p.living || p.sh)) return false;
            if (!P.nodate && !p.by && !p.dy) return false;
            if (P.kidsDead && p.by && p.dy && p.dy - p.by < 16) return false;
            if (P.from || P.to) { const s = span(p); if (!s) return P.nodate; if (P.from && s[1] < P.from) return false; if (P.to && s[0] > P.to) return false; }
            if (reg && !inRegion(p)) return false;
            return true;
        });
        const ids = new Set(people.map(p => p.id));
        // 3 sujets délicats : les événements, les causes, la mention « Mort pour la France »
        const evOk = e => !(P.wars && (WAR.test(e.label || '') || WAR.test(e.what || '') || /MILI|MILT/.test(e.tag || ''))) && !(P.ills && (ILL.test(e.what || '') || ILL.test(e.label || '')));
        const families = tr.families.map(f => ({...f, a: ids.has(f.a) ? f.a : null, b: ids.has(f.b) ? f.b : null, children: f.children.filter(c => ids.has(c))})).filter(f => f.a || f.b || f.children.length);
        const famIds = new Set(families.filter(f => f.a || f.b).map(f => f.id));
        const events = tr.events.filter(e => (e.p ? ids.has(e.p) : famIds.has(e.f)) && evOk(e)).map(e => (P.ills && e.cause ? (({cause, ...r}) => r)(e) : e));
        // 4 les lieux (courts, avec le département)
        let places = tr.places;
        if (P.lieux !== 'long') { places = {}; Object.entries(tr.places).forEach(([id, pl]) => { const short = String(pl.name || '').split(',')[0].trim() || pl.name; places[id] = {...pl, name: P.lieux === 'county' && pl.county && fold(pl.county) !== fold(short) ? `${short} (${pl.county})` : short}; }); }
        const nameChange = P.last !== 'asis' || P.first !== 'all' || P.order !== 'fl';
        people.forEach(p => {
            if (p.father && !ids.has(p.father)) p.father = null;
            if (p.mother && !ids.has(p.mother)) p.mother = null;
            if (P.wars) delete p.mpf;
            if (nameChange) { p.name = nameOf(p, P); if (P.first === 'usual') p.first = usualFirst(p.first); if (P.last === 'upper') p.last = (p.last || '').toLocaleUpperCase('fr'); else if (P.last === 'title') p.last = titleCase(p.last); }
        });
        return indexed({...raw(tr), people, families, events, places});
    }

    /* ═════════ Le branchement sur le noyau commun (T) ═════════ */
    let langSwap = '';
    function hook() {
        const T = ext.tresors?.T; if (!T || T.__trp) return !!T; T.__trp = true;
        const o = {tree: T.tree, dateFr: T.dateFr, on: T.on, life: T.life, name: T.name, place: T.place, start: T.start, story: T.story};
        T.tree = async function (force = false) {
            const key = curKey(), P = key ? prefsOf(key) : null;
            if (P) { if (!force) use('personnes'); langFor(P); } // (l'ouverture de la page relit l'arbre avec force : seul le trésor lui-même compte)
            let tr = await o.tree.call(T, force);
            if (!P) return tr;
            if (P.fige && P._figeFrom && !kiosk()) { const fz = await frozenGet(P._figeFrom); if (fz?.data?.people) { if (!fz.tree) fz.tree = indexed(fz.data); tr = fz.tree; } } // consultation : jamais la copie (elle a les vivants)
            return changed(P, FAMILY_KEYS) ? transform(tr, P) : tr;
        };
        T.dateFr = function (d, y) {
            const P = curPrefs(); if (P) use('dates');
            if (!P || !d || P.dates === 'long') return o.dateFr.call(T, d, y);
            const [yy, m, dd] = String(d).split('-').map(Number); if (P.dates === 'year' || !m) return String(yy || y || '');
            const lg = T.lang();
            if (lg !== 'fr' && window.LCNDA_I18N?.fmtDate) { const x = new Date(2000, m - 1, dd || 1); x.setFullYear(yy); return window.LCNDA_I18N.fmtDate(x, {day: '2-digit', month: '2-digit', year: 'numeric'}); }
            return `${String(dd).padStart(2, '0')}/${String(m).padStart(2, '0')}/${yy}`;
        };
        T.on = function (d, y) { const P = curPrefs(); if (P && d && P.dates === 'year') return o.on.call(T, null, y || Number(String(d).slice(0, 4))); return o.on.call(T, d, y); };
        T.life = function (p) {
            const s = o.life.call(T, p), P = curPrefs(); if (P) use('dates');
            if (!P?.age || !p?.by || (!p.dy && !p.living)) return s;
            const a = (p.dy || new Date().getFullYear()) - p.by; return a >= 0 && a < 130 ? `${s} (${i18n('{n} ans', {n: String(a)})})` : s;
        };
        T.name = function (p) { if (curKey()) use('noms'); return o.name.call(T, p); };
        T.place = function (tr, id) { if (curKey()) use('lieux'); return o.place.call(T, tr, id); };
        T.start = function (tr) { if (curKey()) use('départ'); return o.start.call(T, tr); };
        T.story = function (tr, p) { if (curKey()) use('dates'); return o.story.call(T, tr, p); };
        return true;
    }
    if (!hook()) document.addEventListener('DOMContentLoaded', hook, {once: true});

    /* ═════════ 7 La langue d'un trésor ═════════ */
    function langFor(P) {
        const I = window.LCNDA_I18N; if (!I?.setLang) return;
        const want = P?.lang || '', home = I.storedLang ? I.storedLang() : I.lang;
        if (want && want !== I.lang) { langSwap = langSwap || home; I.setLang(want, {persist: false, silent: true}); }
        else if (!want && langSwap) { const back = langSwap; langSwap = ''; if (I.lang !== back) setTimeout(() => I.setLang(back, {persist: false}), 0); } // l'écran est redessiné dans la langue de l'app
    }
    /** en quittant le trésor : l'app revient à sa langue ; la version enfants est posée sur la page */
    function watchPage() {
        const k = curKey(), page = document.querySelector('#workspace section[data-tr-page]');
        if (langSwap && (!k || !prefsOf(k).lang)) { const back = langSwap; langSwap = ''; if (window.LCNDA_I18N?.lang !== back) window.LCNDA_I18N?.setLang(back, {persist: false}); } // (l'app redessine l'écran dans sa langue)
        if (page && k) page.classList.toggle('trp-kids', !!prefsOf(k).kids);
    }
    window.addEventListener('lcnda:lang', () => { langSwap = ''; }); // la personne a choisi une langue : c'est la sienne
    const startWatch = () => { const ws = document.getElementById('workspace'); if (!ws) return; new MutationObserver(watchPage).observe(ws, {childList: true}); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startWatch, {once: true}); else startWatch();
    window.addEventListener('popstate', () => setTimeout(watchPage, 0));

    /* ═════════ 10 Mes réglages tout prêts ═════════ */
    const READY = [
        {id: 'enfants', name: '👶 Pour les enfants', p: {kids: true}},
        {id: 'cousin', name: '🤝 Pour un cousin (partage prudent)', p: {living: false, shPhotos: false, shDates: 'year', shLieux: 'county'}},
        {id: 'proches', name: '🏡 Les proches seulement', p: {qui: 'famille', gens: 3, cousins: false}},
    ];
    const profiles = () => { try { const l = JSON.parse(localStorage.getItem(PKEY) || '[]'); return Array.isArray(l) ? l.filter(x => isObj(x) && typeof x.name === 'string' && x.name.trim()).map(x => ({name: x.name.trim().slice(0, 60), p: clean(x.p)})) : []; } catch (_) { return []; } };
    const setProfiles = l => { try { if (l.length) localStorage.setItem(PKEY, JSON.stringify(l.slice(0, 40))); else localStorage.removeItem(PKEY); } catch (_) {} };

    /* ═════════ 15 Ce qui part au partage ═════════ */
    let lastTree = null; // le dernier arbre vu (pour reconnaître les lieux dans un texte)
    const MONTHS_RE = '(?:janvier|f[ée]vrier|mars|avril|mai|juin|juillet|ao[uû]t|septembre|octobre|novembre|d[ée]cembre)';
    const DATE_RE = new RegExp(`\\b(?:le\\s+)?(?:1er|\\d{1,2})\\s+${MONTHS_RE}\\s+(\\d{3,4})\\b|\\b\\d{1,2}[/.]\\d{1,2}[/.](\\d{3,4})\\b|\\b(\\d{4})-\\d{2}-\\d{2}\\b`, 'gi');
    function textClean(s, P) {
        let t = String(s ?? '');
        if (P.shDates !== 'full') { t = t.replace(DATE_RE, (m, a, b, c) => (P.shDates === 'year' ? (/^le\s/i.test(m) ? 'en ' : '') + (a || b || c) : ''));
            if (P.shDates === 'none') t = t.replace(/\b(?:en|vers|in)\s+1\d{3}\b|\b1[0-9]{3}\s*[–-]\s*(?:1[0-9]{3}|20\d\d)?\b|\b(?:1[0-9]{3}|20[0-4]\d)\b/g, ''); }
        if (P.shLieux !== 'full' && lastTree) {
            const pls = Object.values(lastTree.places || {}).filter(pl => pl?.name && pl.name.length > 2).sort((a, b) => b.name.length - a.name.length);
            pls.forEach(pl => { const n = pl.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), rep = P.shLieux === 'county' ? (pl.county || '') : '';
                t = t.replace(new RegExp(`(\\s(?:à|a|in|at)\\s+)?${n}`, 'g'), (m, pre) => (rep ? (pre || '') + rep : '')); });
        }
        return t.replace(/[ \t]{2,}/g, ' ').replace(/\s+([,.;:])/g, '$1');
    }
    /** ce qui part (📤 Envoyer vers…, le fichier de partage) : nettoyé selon « Ce qui part au partage » du trésor */
    function shareClean(kind, payload, key = curKey()) {
        if (!key || payload == null) return payload;
        const P = prefsOf(key); if (P.shPhotos && P.shDates === 'full' && P.shLieux === 'full') return payload;
        if (kind === 'text' && isObj(payload)) { let html = String(payload.html || ''); if (!P.shPhotos) html = html.replace(/<img\b[^>]*>/gi, '').replace(/<figure\b[^>]*>\s*<\/figure>/gi, '');
            return {...payload, html: html.replace(/>([^<]+)</g, (m, x) => '>' + textClean(x, P) + '<')}; }
        if (kind === 'rows' && isObj(payload)) return {...payload, rows: (payload.rows || []).map((r, i) => (i ? (r || []).map(v => (typeof v === 'string' ? textClean(v, P) : v)) : r))};
        if (kind === 'images' && isObj(payload) && !P.shPhotos) return {...payload, medias: []};
        if (kind === 'people' && Array.isArray(payload)) return payload.map(p => ({...p, l: P.shDates === 'none' ? '' : P.shDates === 'year' ? String(p.l || '').replace(DATE_RE, (m, a, b, c) => a || b || c) : p.l, s: (p.s || []).map(x => textClean(x, P)).filter(x => x.trim())}));
        if (kind === 'string') return textClean(payload, P);
        return payload;
    }

    /* ═════════ 11 Le panneau « ⚙️ Réglages de ce trésor » ═════════ */
    let pop = null;
    const close = () => { if (!pop) return; const p = pop; pop = null; p.remove(); document.body.classList.remove('trp-pop-on'); };
    let rerenderT = 0;
    const rerender = key => { clearTimeout(rerenderT); rerenderT = setTimeout(() => { if (curKey() === key) ext.tresors?.open?.(key); }, 250); };
    const fOf = k => (ext.tresorFeatures || []).find(x => x.key === k);
    const WHAT = {personnes: 'les personnes', dates: 'les dates', noms: 'les noms', lieux: 'les lieux', 'départ': 'la personne de départ'};

    /** le panneau d'un trésor : dans el (s'il est donné), sinon à droite de la page (en bas sur un téléphone) */
    function panel(key, el = null) {
        key = key || curKey(); if (!key) return null;
        const inline = !!el, f = fOf(key);
        if (!inline) { if (ro()) return null; close(); ext.tresorDesign?.close?.(); el = document.createElement('div'); el.className = 'trp-pop'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', i18n('⚙️ Réglages de ce trésor')); el.setAttribute('data-ui-off', '1'); el.tabIndex = -1; pop = el; }
        el.dataset.trpKey = key;
        let scope = key; // « Ce trésor » (ou « Tous les trésors »)
        const hist = [];
        const snap = () => localStorage.getItem(KEY);
        const own = () => clean(read()[scope]);
        const commit = mut => { const before = snap(); const t = read(); mut(t); write(t); if (snap() === before) return draw(); hist.push(before); draw(); rerender(key); };
        const set = (k, v) => commit(t => { const d = clean(t[scope]); if (v === undefined) delete d[k]; else d[k] = v; t[scope] = d; });
        const ctx = {get scope() { return scope; }, prefs: () => prefsOf(key), set, read, write, redraw: () => draw()};
        const seg = (k, items, val) => `<div class="trp-seg" role="group">${items.map(([v, l]) => `<button type="button" data-trp-set="${k}" data-v="${esc(v)}" aria-pressed="${String(val) === String(v)}">${esc(i18n(l))}</button>`).join('')}</div>`;
        const chk = (k, label, val, help = '') => `<label class="trp-chk"><input type="checkbox" data-trp-bool="${k}"${val ? ' checked' : ''}> <span>${esc(i18n(label))}${help ? `<small>${esc(i18n(help))}</small>` : ''}</span></label>`;
        const row = (label, inner, id = '') => `<div class="trp-row"><span class="trp-lab"${id ? ` id="${id}"` : ''}>${esc(i18n(label))}</span>${inner}</div>`;
        let regions = null;
        const regionOpts = cur => { const tr = lastTree; if (!tr) return `<option value="${esc(cur)}">${esc(cur || i18n('Partout'))}</option>`;
            if (!regions) { const c = new Map(), pl = new Map(); Object.values(tr.places || {}).forEach(x => { if (x?.county) c.set(fold(x.county), x.county); if (x?.name) pl.set(fold(x.name), String(x.name).split(',')[0].trim()); }); regions = {c: [...c.values()].sort((a, b) => a.localeCompare(b, 'fr')), p: [...new Set(pl.values())].sort((a, b) => a.localeCompare(b, 'fr')).slice(0, 300)}; }
            const opt = v => `<option value="${esc(v)}"${fold(v) === fold(cur) ? ' selected' : ''}>${esc(v)}</option>`;
            return `<option value="">${esc(i18n('Partout'))}</option>${regions.c.length ? `<optgroup label="${esc(i18n('Départements'))}">${regions.c.map(opt).join('')}</optgroup>` : ''}${regions.p.length ? `<optgroup label="${esc(i18n('Lieux'))}">${regions.p.map(opt).join('')}</optgroup>` : ''}${cur && ![...regions.c, ...regions.p].some(v => fold(v) === fold(cur)) ? opt(cur) : ''}`; };
        const langOpts = cur => `<option value="">${esc(i18n('Celle de l’app'))}</option>${(window.LCNDA_I18N?.LANGS || []).map(l => `<option value="${esc(l.code)}"${l.code === cur ? ' selected' : ''}>${esc(`${l.flag} ${l.name}`)}</option>`).join('')}`;

        function draw() {
            const P = effective(scope === ALL ? ALL : key), o = own(), t = read(), allSet = Object.keys(clean(t[ALL])).length, ownN = Object.keys(clean(t[key])).length;
            const u = usage[key], follows = u ? Object.keys(WHAT).filter(w => u.has(w)) : null;
            const fz = P.fige && frozen.get(P._figeFrom || scope);
            const scroll = el.querySelector('.trp-body')?.scrollTop || 0;
            const extra = ext.tresorPanelSections.filter(s => s && s.id && typeof s.html === 'function');
            el.innerHTML = `${inline ? '' : `<div class="trp-head"><div><b>${esc(i18n('⚙️ Réglages de ce trésor'))}</b><small>${esc(f ? `${f.icon} ${i18n(f.title)}` : key)}</small></div><button type="button" class="trp-x" data-trp-close aria-label="${esc(i18n('Fermer'))}" title="${esc(i18n('Fermer'))}">×</button></div>`}
            <div class="trp-bar">${seg('_scope', [[key, 'Ce trésor'], [ALL, 'Tous les trésors']], scope)}<button type="button" class="button small secondary" data-trp-undo${hist.length ? '' : ' disabled'}>${esc(i18n('↶ Annuler'))}</button><button type="button" class="button small secondary" data-trp-reset${Object.keys(o).length ? '' : ' disabled'}>${esc(i18n('↺ Remettre comme au départ'))}</button></div>
            <div class="trp-body">
            <p class="trp-note">${scope === ALL ? esc(i18n('Ces réglages valent pour tous les trésors ; un trésor peut avoir les siens (« Ce trésor »).')) : allSet ? `${esc(i18n('Les réglages communs à tous les trésors s’appliquent ; ce que tu changes ici ne vaut que pour ce trésor.'))}${ownN ? ` <button type="button" class="trp-linkbtn" data-trp-reset>${esc(i18n('Revenir aux réglages communs'))}</button>` : ''}` : esc(i18n('Ce que tu changes ici ne vaut que pour ce trésor.'))}</p>
            ${follows ? `<p class="trp-follow" data-trp-follow>${follows.length ? esc(i18n('Ce trésor suit : {list}.', {list: follows.map(w => i18n(WHAT[w])).join(', ')})) : esc(i18n('Ce trésor lit ses données à sa façon : ces réglages ne le changent pas encore.'))}</p>` : ''}
            <section data-trp-sec="famille"><h3>${esc(i18n('La famille montrée'))}</h3>
              <div class="trp-row"><span class="trp-lab">${esc(i18n('Personne de départ'))}</span>${window.LCNDA_PICKER ? window.LCNDA_PICKER.pickerField({name: 'trp_start', kind: 'person', value: P.start || null}) : ''}<small class="trp-help">${esc(i18n('Vide : la personne de départ de l’arbre.'))}</small></div>
              ${row('Qui', seg('qui', [['tout', 'Toute la base'], ['famille', 'Sa famille']], P.qui))}
              ${row('Côté', seg('side', [['', 'Les deux'], ['pere', 'Côté du père'], ['mere', 'Côté de la mère']], P.side))}
              <div class="trp-grid">${row('Générations d’ancêtres', `<input type="number" min="0" max="30" data-trp-num="gens" value="${P.gens || ''}" placeholder="${esc(i18n('toutes'))}">`)}
              ${row('Depuis l’année', `<input type="number" min="0" max="2200" data-trp-num="from" value="${P.from || ''}" placeholder="—">`)}${row('Jusqu’à l’année', `<input type="number" min="0" max="2200" data-trp-num="to" value="${P.to || ''}" placeholder="—">`)}</div>
              ${row('Région', `<select data-trp-text="region">${regionOpts(P.region)}</select>`)}
            </section>
            <section data-trp-sec="qui"><h3>${esc(i18n('Qui on montre'))}</h3><div class="trp-checks">
              ${chk('spouses', 'Les conjoints', P.spouses)}${chk('siblings', 'Les frères et sœurs', P.siblings)}${chk('cousins', 'Les cousins, oncles et tantes', P.cousins)}
              ${chk('nodate', 'Les personnes sans date', P.nodate)}${chk('living', 'Les personnes vivantes', P.living, 'Jamais en consultation, ni dans ce qui part.')}</div>
              ${P.qui === 'tout' && !P.side && !P.gens ? `<small class="trp-help">${esc(i18n('Conjoints, frères et sœurs, cousins : pour « Sa famille ».'))}</small>` : ''}
            </section>
            <section data-trp-sec="delicat"><h3>${esc(i18n('Sujets délicats'))}</h3><div class="trp-checks">
              ${chk('kidsDead', 'Cacher les enfants morts jeunes', P.kidsDead, 'Avant 16 ans.')}${chk('wars', 'Cacher les guerres', P.wars, 'Batailles, déportations, « Mort pour la France ».')}${chk('ills', 'Cacher les maladies et les causes de décès', P.ills)}</div>
            </section>
            <section data-trp-sec="dates"><h3>${esc(i18n('Dates et lieux'))}</h3>
              ${row('Dates', seg('dates', [['long', '12 mars 1890'], ['short', '12/03/1890'], ['year', '1890']], P.dates))}
              <div class="trp-checks">${chk('age', 'Montrer l’âge à côté des années', P.age)}</div>
              ${row('Lieux', seg('lieux', [['long', 'Comme écrits'], ['short', 'Courts'], ['county', 'Avec le département']], P.lieux))}
            </section>
            <section data-trp-sec="noms"><h3>${esc(i18n('Noms'))}</h3>
              ${row('Nom de famille', seg('last', [['asis', 'Comme écrit'], ['upper', 'MAJUSCULES'], ['title', 'Majuscule au début']], P.last))}
              ${row('Prénoms', seg('first', [['all', 'Tous les prénoms'], ['usual', 'Le prénom usuel']], P.first))}
              ${row('Ordre', seg('order', [['fl', 'Prénom Nom'], ['lf', 'NOM Prénom']], P.order))}
            </section>
            <section data-trp-sec="enfants"><h3>${esc(i18n('Version enfants'))}</h3><div class="trp-checks">
              ${chk('kids', 'Version enfants', P.kids, 'Sujets délicats cachés, années seules, prénom usuel, texte plus grand.')}</div>
            </section>
            <section data-trp-sec="langue"><h3>${esc(i18n('Langue de ce trésor'))}</h3>
              ${row('Langue', `<select data-trp-text="lang" data-i18n-off>${langOpts(P.lang)}</select>`)}<small class="trp-help">${esc(i18n('Le temps du trésor, l’app passe dans cette langue, puis revient à la sienne.'))}</small>
            </section>
            <section data-trp-sec="fige"><h3>${esc(i18n('Figer ou mettre à jour'))}</h3>
              ${row('Les données', seg('_fige', [['', 'Toujours à jour'], ['1', 'Figées']], P.fige ? '1' : ''))}
              ${P.fige ? `<p class="trp-help">${fz ? esc(i18n('Copie de l’arbre gardée sur cet ordinateur le {date}.', {date: fz.at})) : esc(i18n('La copie figée n’est pas sur cet ordinateur : l’arbre à jour est montré.'))}${kiosk() ? ' ' + esc(i18n('En consultation, l’arbre à jour est toujours montré.')) : ''}</p><button type="button" class="button small secondary" data-trp-refreeze>${esc(i18n('🔄 Mettre à jour la copie figée'))}</button>` : `<small class="trp-help">${esc(i18n('Figer garde le trésor tel qu’il est aujourd’hui, même si l’arbre change.'))}</small>`}
            </section>
            <section data-trp-sec="partage"><h3>${esc(i18n('Ce qui part au partage'))}</h3>
              <div class="trp-checks">${chk('shPhotos', 'Les photos', P.shPhotos)}</div>
              ${row('Dates', seg('shDates', [['full', 'Complètes'], ['year', 'Années seules'], ['none', 'Aucune']], P.shDates))}
              ${row('Lieux', seg('shLieux', [['full', 'Complets'], ['county', 'Le département'], ['none', 'Aucun']], P.shLieux))}
              <small class="trp-help">${esc(i18n('Pour « 📤 Envoyer vers… » et les fichiers à partager. Les personnes vivantes et les fiches confidentielles ne partent jamais.'))}</small>
            </section>
            <section data-trp-sec="profils"><h3>${esc(i18n('Mes réglages tout prêts'))}</h3>
              <div class="trp-profs">${READY.map(r => `<div class="trp-prof"><button type="button" class="button small secondary" data-trp-ready="${esc(r.id)}">${esc(i18n(r.name))}</button></div>`).join('')}
              ${profiles().map((p, i) => `<div class="trp-prof"><button type="button" class="button small secondary" data-trp-prof="${i}">${esc(p.name)}</button><button type="button" class="trp-mini" data-trp-prof-del="${i}" title="${esc(i18n('Supprimer'))}" aria-label="${esc(i18n('Supprimer'))}">🗑</button></div>`).join('')}</div>
              <div class="trp-save"><label class="trp-lab" for="trp-pname-${esc(key)}">${esc(i18n('Enregistrer ces réglages sous un nom'))}</label><div class="trp-inline"><input id="trp-pname-${esc(key)}" type="text" maxlength="60" data-trp-pname placeholder="${esc(i18n('ex. Pour la cousinade'))}"><button type="button" class="button small" data-trp-psave>${esc(i18n('💾 Enregistrer'))}</button></div></div>
            </section>
            ${extra.map(s => { try { return `<section data-trp-sec="${esc(s.id)}" data-trp-extra><h3>${esc(i18n(s.title || s.id))}</h3>${s.html(key, ctx)}</section>`; } catch (e) { console.error(e); return ''; } }).join('')}
            </div>`;
            el.querySelector('.trp-body').scrollTop = scroll;
            extra.forEach(s => { try { s.bind?.(el.querySelector(`[data-trp-sec="${CSS.escape(s.id)}"]`), key, ctx); } catch (e) { console.error(e); } });
            if (P.fige && !frozen.has(P._figeFrom || scope)) frozenGet(P._figeFrom || scope).then(() => { if (el.isConnected) draw(); });
        }
        const toast = (m, k) => A()?.toast?.(m, k);
        const applyProfile = (p, name) => { commit(t => { t[scope] = {...clean(t[scope]), ...clean(p)}; }); toast(i18n('« {name} » appliqué.', {name}), 'success'); };
        el.addEventListener('click', async e => {
            if (e.target.closest('[data-trp-close]')) return close();
            const s = e.target.closest('[data-trp-set]');
            if (s) { const k = s.dataset.trpSet, v = s.dataset.v;
                if (k === '_scope') { scope = v; return draw(); }
                if (k === '_fige') {
                    if (!v) { const was = own().fige; set('fige', undefined); if (was) await frozenDel(scope); return; }
                    try { const T = ext.tresors.T; await frozenPut(scope, raw(await origTree(T))); set('fige', new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10)); toast(i18n('🧊 Trésor figé : il ne bouge plus, même si l’arbre change.'), 'success'); } catch (err) { toast(i18n('Impossible de figer : {err}', {err: err?.message || err}), 'error'); }
                    return;
                }
                return set(k, v); }
            if (e.target.closest('[data-trp-refreeze]')) { try { const sc = effective(scope === ALL ? ALL : key)._figeFrom || scope; await frozenPut(sc, raw(await origTree(ext.tresors.T))); commit(t => { const d = clean(t[sc]); d.fige = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10); t[sc] = d; }); toast(i18n('Copie figée mise à jour.'), 'success'); } catch (err) { toast(String(err?.message || err), 'error'); } return; }
            if (e.target.closest('[data-trp-undo]')) { const prev = hist.pop(); if (prev === undefined) return; try { if (prev == null) localStorage.removeItem(KEY); else localStorage.setItem(KEY, prev); } catch (_) {} ver++; draw(); rerender(key); return; }
            if (e.target.closest('[data-trp-reset]')) { const before = snap(); commit(t => { delete t[scope]; });
                A()?.undoToast?.(i18n('Réglages remis comme au départ.'), {undo: () => { try { if (before == null) localStorage.removeItem(KEY); else localStorage.setItem(KEY, before); } catch (_) {} ver++; if (el.isConnected) draw(); rerender(key); }}); return; }
            const r = e.target.closest('[data-trp-ready]'); if (r) { const p = READY.find(x => x.id === r.dataset.trpReady); if (p) applyProfile(p.p, i18n(p.name)); return; }
            const pr = e.target.closest('[data-trp-prof]'); if (pr) { const p = profiles()[Number(pr.dataset.trpProf)]; if (p) applyProfile(p.p, p.name); return; }
            const pd = e.target.closest('[data-trp-prof-del]'); if (pd) { const l = profiles(), i = Number(pd.dataset.trpProfDel), gone = l[i]; if (!gone) return; setProfiles(l.filter((_, j) => j !== i)); draw();
                A()?.undoToast?.(i18n('« {name} » supprimé.', {name: gone.name}), {undo: () => { const m = profiles(); m.splice(i, 0, gone); setProfiles(m); if (el.isConnected) draw(); }}); return; }
            if (e.target.closest('[data-trp-psave]')) { const inp = el.querySelector('[data-trp-pname]'), name = inp.value.trim();
                if (!name) { if (window.LCNDA_UI?.fail) window.LCNDA_UI.fail(inp, i18n('Donne un nom à ces réglages.')); else toast(i18n('Donne un nom à ces réglages.'), 'error'); return; }
                const P = effective(scope === ALL ? ALL : key), p = {}; Object.keys(DEFAULTS).forEach(k => { if (k !== 'fige' && P[k] !== DEFAULTS[k]) p[k] = P[k]; });
                setProfiles([...profiles().filter(x => x.name !== name), {name, p}]); draw(); toast(i18n('« {name} » enregistré dans tes réglages tout prêts.', {name}), 'success'); }
        });
        el.addEventListener('change', e => {
            const s = e.target;
            if (s.matches('[data-trp-bool]')) return set(s.dataset.trpBool, s.checked);
            if (s.matches('[data-trp-num]')) { const v = s.value === '' ? undefined : Number(s.value); return set(s.dataset.trpNum, v); }
            if (s.matches('[data-trp-text]')) return set(s.dataset.trpText, s.value);
            if (s.matches('input[type=hidden]') && s.closest('[data-picker]') && s.name === 'trp_start') return set('start', Number(s.value) || undefined);
        });
        el.addEventListener('keydown', e => { if (e.key === 'Escape' && !inline) { e.stopPropagation(); close(); } if (e.key === 'Enter' && e.target.matches('[data-trp-pname]')) { e.preventDefault(); el.querySelector('[data-trp-psave]')?.click(); } });
        draw();
        if (!inline) { document.body.appendChild(el); document.body.classList.add('trp-pop-on'); el.focus({preventScroll: true}); }
        else el.classList.add('trp-inline-panel');
        return el;
    }
    /** l'arbre à jour, sans les réglages (pour la copie figée) */
    const origTree = async T => { const fresh = await T.api('tresor_tree'); return fresh; };

    /* ═════════ Ouvrir le panneau : ⋯ de l'en-tête (data-trp-open), clic droit de la carte (app) ═════════ */
    document.addEventListener('click', e => { const b = e.target.closest('[data-trp-open]'); if (!b) return; e.preventDefault(); const k = b.dataset.trpOpen; if (curKey() === k) panel(k); else Promise.resolve(ext.tresors?.open?.(k)).then(() => panel(k)); });
    // en quittant la page du trésor, le panneau se ferme
    window.addEventListener('popstate', () => { if (pop && curKey() !== pop.dataset.trpKey) close(); });

    const api = key => prefsOf(key || curKey() || ALL);
    Object.assign(api, {KEY, PKEY, ALL, DEFAULTS, read, write, clean, effective, usage, profiles, READY, current: curKey, frozen: {get: frozenGet, put: frozenPut, del: frozenDel}, textClean: (s, key) => textClean(s, prefsOf(key || curKey() || ALL)),
        /** pour les essais et le panneau : l'arbre vu à travers les réglages d'un trésor */
        view: (tr, key) => { const P = prefsOf(key); return changed(P, FAMILY_KEYS) ? transform(tr, P) : tr; }});
    ext.tresorPrefs = api;
    ext.tresorPanel = panel;
    ext.tresorPanelClose = close;
    ext.tresorShareClean = shareClean;
    // le dernier arbre vu, à chaque ouverture d'un trésor (la liste des régions, les lieux d'un texte qui part)
    const T0 = () => ext.tresors?.T;
    const wrapLast = () => { const T = T0(); if (!T || T.__trpLast) return; T.__trpLast = true; const t = T.tree; T.tree = async (...a) => { const r = await t.apply(T, a); if (curKey()) lastTree = r; return r; }; };
    wrapLast(); if (!T0()) document.addEventListener('DOMContentLoaded', wrapLast, {once: true});
})();
