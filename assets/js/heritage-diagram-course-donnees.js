/* LCNDA — 🎢 Vidéos d'évolution : les données d'une course (« 📊 Partir des données » des six sortes de course).
 * Maquette validée : docs/design/videos-evolution.html. Calculs : app-course-core.js ; dessins : heritage-diagram-course.js.
 *
 *  Une course mêle jusqu'à 200 données (MAX_SOURCES, écrit à l'écran) ; chacune garde sa recette dans spec.o.course.sources :
 *   {id, type, label, named?, dateField, recipe, pop?, popOf?, color?, meta}
 *     tree    recipe = les options de « Compter dans ma base » (heritage-diagram-options.js) + step
 *     list    recipe = {cfg (celle de « Partir des données »), key: '_one'|'_name'|colonne, agg: 'n'|'open'|'sum:x'|'avg:x', step} ; dateField : '_period' ou une colonne ; endField
 *     ask     comme list, avec la question (recipe.ask)
 *     table   les lignes de spec.rows (src = id), ou recipe.sheet : une plage du Tableur, relue
 *     diagram recipe = {id} : un diagramme déjà fait, relu
 *  Beaucoup de données : lues trois par trois en rendant la main à l'écran (inTurn), une liste repliable avec recherche, et au plus MAX_PTS chiffres gardés (trim).
 *  « Tenir à jour » : spec.live = {course: true} ; à l'enregistrement les lignes relues ne sont pas gardées (slim), la recette suffit.
 *  Vivants et confidentiels : jamais comptés ici, même à l'écran — ce qu'on voit est exactement ce que la vidéo montrera (share=1, comme ld_famille?share=1).
 *  API : ext.course.resolve(spec, ro), hydrate, slim, refill, upgrade ; ext.courseData = {compute, canMove, toMotion, mountPane, …} */
(function () {
    'use strict';
    const root = window, ext = root.LCNDA_EXT = root.LCNDA_EXT || {}, X = ext.course;
    if (!X || !ext.diagramRender) return;
    const R = ext.diagramRender, K = R.KINDS, A = () => root.LCNDA_APP || {}, UI = () => root.LCNDA_UI || {}, DGO = () => ext.diagramAppOpts, DD = () => ext.diagramData, LE = () => ext.dataListsEngine || {}, DI = () => ext.diagramsInternals || {};
    const T = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const clone = v => (v === undefined ? v : JSON.parse(JSON.stringify(v))), obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
    const kiosk = () => !!(A().state?.bootstrap?.kiosk || document.documentElement?.classList?.contains('is-kiosk') || ext.courseMouvement?.kiosk?.());
    const nf = n => Number(n || 0).toLocaleString(root.LCNDA_I18N?.locale?.() || 'fr-FR'), toast = (t, k) => A().toast?.(t, k);
    const isKind = k => X.KINDS.includes(k), courseOn = s => !!s && isKind(s.kind) && (!!ext.courseDraw?.on?.(s) || !['barrace', 'bubblemove'].includes(s.kind));
    const MAX_SRC = X.MAX_SOURCES, MEM = 60000, KEEP_NAMES = 200, MAX_PTS = 30000, MANY = 12, PAGE = 30;
    const ICON = {tree: '🌳', list: '🧰', ask: '💬', table: '📋', diagram: '📈'};

    /* ═════════ Une donnée → ses lignes {name, year, value} ═════════ */
    const mem = new Map();
    /** une donnée qui ne fait qu'une barre (« Rien (un seul total) », « Toute la liste ») : la barre porte le nom de la donnée */
    const single = s => (s?.type === 'tree' ? obj(s.recipe).by === 'none' : (s?.type === 'list' || s?.type === 'ask') && obj(s.recipe).key === '_one');
    const srcKey = s => JSON.stringify([s.type, s.recipe || {}, s.dateField || '', s.endField || '', single(s) && s.named ? s.label || '' : '']);
    const pack = (rows, meta) => ({rows, meta});
    const whatLabel = w => { const O = DGO(), l = (O?.WHAT || []).find(x => x[0] === (w || 'persons')); return (l ? T(l[1]) : O?.mLabel?.(w) || String(w || '')).replace(/\s*\([^)]*\)$/, ''); };
    /** les noms que l'app écrit elle-même (« Hommes », « 20–24 ans », « 3 · grands-parents »…) suivent la langue ; un nom de famille, un prénom, un lieu, un métier, jamais */
    const OWN_BY = new Set(['sex', 'living', 'sourced', 'branch', 'generation', 'month', 'kids', 'unions', 'age5', 'age10', 'marr_age5', 'child_age5']);
    function ownName(n) {
        let m = n.match(/^(\d+)–(\d+) ans$/); if (m) return T('{a}–{b} ans', {a: m[1], b: m[2]}); if ((m = n.match(/^(\d+) et plus$/))) return T('{n} et plus', {n: m[1]});
        const t = T(n); if (t !== n || !(m = n.match(/^(\d+) · arrière-/))) return t; const g = T('{n} · génération {n}', {n: m[1]}); return g === `${m[1]} · génération ${m[1]}` ? n : g;
    }
    async function treeRows(s) {
        const O = DGO(), {step, ...q} = obj(s.recipe); if (!O?.params) throw new Error(T('« Compter dans ma base » n’est pas chargé.'));
        const p = O.params({...q, series: '', more: [], limit: 0, live: false}), r = await A().api('diagram_app_count', {...p, dg_rules: p.dg_rules || '[]', out: 'course', share: 1, tstep: Number(step) || 0}); // dg_rules écrit même vide : les critères d'un autre éditeur resté ouvert dessous ne s'y ajoutent pas
        if (r?.error) throw new Error(r.error);
        const nameOf = n => (q.by === 'none' ? (s.named && s.label) || whatLabel(q.what) : OWN_BY.has(q.by) ? ownName(String(n)) : String(n));
        const geo = obj(r.geo), first = new Set(), rows = (r.rows || []).map(([name, year, value]) => { const g = !first.has(name) && geo[name]; first.add(name); return {name: nameOf(name), year: String(year), value: String(value), ...(g ? {lat: g[0], lon: g[1]} : {})}; });
        (r.others || []).forEach(([y, v]) => rows.push({name: T('Autres'), year: String(y), value: String(v), rest: 1}));
        return pack(rows, {zero: !!r.zero, step: r.step, from: r.from, to: r.to, unit: r.unit_label || whatLabel(q.what).toLowerCase(), source: T('Ma généalogie'), names: r.keys || 0, n: r.counted || 0, noDate: r.no_date || 0});
    }
    const cell = (r, k) => { const v = r?.[k]; return Array.isArray(v) ? v[0] ?? '' : v ?? ''; };
    const listOf = id => DD()?.listById?.(id) || (LE().list?.() || []).find(d => d.id === id) || null;
    const fieldsOf = d => (d?.fields || []).filter(f => f?.key && f.type !== 'url' && !f.hidden && f.key !== 'sources');
    /** 📅 les dates utilisables d'une liste : la sienne d'abord, puis ses colonnes */
    function datesOf(d, rows) {
        const out = []; if (d?.period) { let a = Infinity, b = -Infinity, n = 0, e = 0; rows.slice(0, 5000).forEach(r => { const p = LE().periodOf?.(d, r); if (p && Number.isFinite(p[0])) { n++; a = Math.min(a, p[0]); b = Math.max(b, Number.isFinite(p[1]) ? p[1] : p[0]); if (Number.isFinite(p[1]) && p[1] > p[0]) e++; } }); if (n >= 2) out.push({key: '_period', label: T('La date de la liste'), n, from: a, to: b, ends: e > 0}); }
        X.dateFields(fieldsOf(d).map(f => ({...f, label: T(f.label || f.key)})), rows).forEach(f => out.push(f)); return out;
    }
    const nKeys = (rows, k) => { const s = new Set(); for (const r of rows.slice(0, 5000)) { const v = cell(r, k); if (v !== '') s.add(String(v)); if (s.size > 400) break; } return s.size; };
    /** les colonnes qui peuvent donner un nom aux barres */
    const groupsOf = (d, rows) => fieldsOf(d).filter(f => ['enum', 'place', 'bool', 'text', undefined, ''].includes(f.type)).map(f => ({key: f.key, label: T(f.label || f.key), n: nKeys(rows, f.key), enumLike: ['enum', 'place', 'bool'].includes(f.type)})).filter(f => f.n >= 2 && f.n <= 400);
    async function listData(cfg) {
        const D = DD(); if (!D?.listRows) throw new Error(T('Les listes de données ne sont pas chargées.'));
        const r = await D.listRows(cfg, true); if (r.note) throw new Error(r.note); return r;
    }
    /** les réglages proposés pour une liste : la date, ce qui donne un nom aux barres */
    function guess(s, d, rows) {
        const D = datesOf(d, rows), G = groupsOf(d, rows), rc = s.recipe = obj(s.recipe);
        if (!s.dateField || !D.some(x => x.key === s.dateField)) s.dateField = D[0]?.key || '';
        if (!rc.key || (!['_one', '_name'].includes(rc.key) && !G.some(g => g.key === rc.key))) rc.key = (G.find(g => g.enumLike && g.n <= 60) || G.find(g => g.n <= 60 && g.n < rows.length * .5))?.key || '_one';
        rc.agg = rc.agg || 'n'; return {D, G};
    }
    async function listRowsOf(s) {
        const {d, rows: L} = await listData(obj(s.recipe?.cfg)); const {D, G} = guess(s, d, L), rc = s.recipe;
        if (!D.length) { const e = new Error(T('« {l} » n’a pas de date utilisable : ni date, ni année de construction, d’ouverture ou de fermeture. Choisis une autre liste, ou croise-la dans un tableau avec une colonne « Année ».', {l: T(d.label)})); e.noDate = true; throw e; }
        const now = new Date().getFullYear(), agg = String(rc.agg), num = agg.replace(/^(sum|avg):/, ''), mode = agg.startsWith('sum:') ? 'sum' : agg.startsWith('avg:') ? 'avg' : agg === 'open' ? 'open' : 'n', geo = new Map(); let no = 0;
        const items = L.map(r => { const p = LE().periodOf?.(d, r), y = s.dateField === '_period' ? p?.[0] : X.yearOf(cell(r, s.dateField)); if (!Number.isFinite(y)) { no++; return null; }
            const end = s.endField ? X.yearOf(cell(r, s.endField)) : s.dateField === '_period' ? p?.[1] : null, key = rc.key === '_one' ? (s.named && s.label) || T(d.label) : rc.key === '_name' ? String(cell(r, fieldsOf(d)[0]?.key)) : String(cell(r, rc.key)), g = d.geo ? LE().geoOf?.(d, r) : null;
            if (g && key) { const e = geo.get(key) || [0, 0, 0]; e[0] += g[0]; e[1] += g[1]; e[2]++; geo.set(key, e); }
            return {y: Math.min(y, now + 5), end: Number.isFinite(end) ? Math.min(end, now) : now, key, v: mode === 'n' || mode === 'open' ? 1 : cell(r, num)}; }).filter(Boolean);
        const a = X.aggregate(items, {step: Number(rc.step) || 0, agg: mode, max: KEEP_NAMES}), first = new Set();
        a.rows.forEach(r => { if (first.has(r.name)) return; first.add(r.name); const g = geo.get(r.name); if (g) { r.lat = Math.round(g[0] / g[2] * 1e4) / 1e4; r.lon = Math.round(g[1] / g[2] * 1e4) / 1e4; } });
        const nl = f => T(fieldsOf(d).find(x => x.key === f)?.label || f), dl = D.find(x => x.key === s.dateField);
        return pack(a.rows, {...a.meta, unit: mode === 'sum' || mode === 'avg' ? nl(num) : T(d.label).toLowerCase(), source: d.source || T(d.label), names: a.keys, n: a.n, noDate: no, dates: D.map(({key, label, from, to, ends}) => ({key, label, from: Math.floor(from), to: Math.floor(to), ends: !!ends})), groups: G.map(({key, label, n}) => ({key, label, n})), date: dl?.label || ''});
    }
    async function sheetRows(s) {
        const r = await ext.sheetLink?.cells?.(s.recipe.sheet); if (!r) throw new Error(T('Ce classeur du Tableur est introuvable (supprimé ?).'));
        const c = X.fromCells(r.cells); if (!c.rows.length) throw new Error(c.why); return pack(c.rows, {...(c.meta || {}), unit: s.meta?.unit || '', source: r.label, how: c.how});
    }
    async function diagramRows(s, ro) {
        const id = Number(s.recipe?.id), I = DI(); if (!id || !I.get) throw new Error(T('Choisis un diagramme.'));
        if ((ro?.crs || 0) >= 2) throw new Error(T('Ce diagramme se sert de lui-même : impossible de le lire.'));
        const d = await I.get(id); if (!d) throw new Error(T('Ce diagramme n’existe plus.'));
        const f = X.fromSpec(await I.resolveLive(I.specOf(d), {share: true, crs: (ro?.crs || 0) + 1})); if (!f.ok) throw new Error(f.why);
        return pack(f.rows.map(({src, ...r}) => r), {...(f.meta || {}), unit: d.spec?.o?.unit || '', source: d.name});
    }
    /** compute(source) → {rows, meta} ; une erreur dit pourquoi (liste sans date, pas téléchargée…). Une minute de mémoire, jusqu'à cinq quand il y a beaucoup de données. */
    async function read(s, ro = {}) {
        const run = () => (s.type === 'tree' ? treeRows(s) : s.type === 'list' || s.type === 'ask' ? listRowsOf(s) : s.type === 'diagram' ? diagramRows(s, ro) : s.recipe?.sheet ? sheetRows(s) : Promise.resolve(null));
        const key = srcKey(s); let hit = mem.get(key);
        if (!hit || Date.now() - hit.t > MEM * Math.min(5, Math.max(1, mem.size / 20))) { hit = {t: Date.now(), p: run()}; mem.set(key, hit); if (mem.size > MAX_SRC * 2 + 60) mem.delete(mem.keys().next().value); hit.p.catch(() => mem.delete(key)); }
        const r = await hit.p; if (r) mem.set(srcKey(s), hit); return r;
    }
    const compute = (s, ro) => read(s, ro).then(r => (r ? {rows: r.rows.map(x => ({...x})), meta: {...r.meta}} : null));
    /* 🐢 beaucoup de données : trois à la fois, en rendant la main à l'écran entre deux ; l'avancement est dit (work.on) */
    const work = {runs: [], on: new Set()}, tell = () => work.on.forEach(f => f(work.runs[work.runs.length - 1] || null)), pause = () => new Promise(r => setTimeout(r));
    async function inTurn(L, fn) {
        const me = {n: L.length, k: 0, t0: Date.now()}; let i = 0; work.runs.push(me);
        let told = false, tm = setTimeout(function tick() { tell(); if (!told && L.length > MANY && Date.now() - me.t0 > 2400 && !work.on.size) { told = true; toast(T('Lecture de {n} données : encore un instant…', {n: nf(L.length)})); } tm = setTimeout(tick, 500); }, 500);
        const one = async () => { while (i < L.length) { const x = L[i++], t = Date.now(); await fn(x); me.k++; if (Date.now() - t > 8) await pause(); } };
        try { await Promise.all([one(), one(), one()]); } finally { clearTimeout(tm); work.runs = work.runs.filter(x => x !== me); setTimeout(tell, 30); }
    }
    const isStatic = s => s.type === 'table' && !s.recipe?.sheet;
    const sourcesOf = s => (Array.isArray(s?.o?.course?.sources) ? s.o.course.sources : []);
    /** les lignes rangées par donnée ; rowsSeen : la même chose, gardée pour écrire toutes les fiches d'un écran (jamais pour enregistrer) */
    const rowsBy = rows => { const m = new Map(); (rows || []).forEach(r => { const k = String(r?.src || ''); if (!m.has(k)) m.set(k, []); m.get(k).push(r); }); return m; };
    const IDX = new WeakMap(), rowsSeen = rows => { if (!rows) return new Map(); let m = IDX.get(rows); if (!m || m.n !== rows.length) { m = rowsBy(rows); m.n = rows.length; IDX.set(rows, m); } return m; };
    /** ✂️ trop de chiffres pour un écran vivant (plus de 30 000) : chaque donnée garde ses noms les plus haut placés, à une date au moins ; les autres s'ajoutent dans « Autres », qui compte dans les parts.
     *  Le premier de chaque date reste toujours, et tous ceux qu'on verrait à l'écran tant que cela tient dans quatre fois ce nombre. parts : [{rows, meta, own}] ; own : les chiffres de l'utilisateur, jamais touchés */
    function trim(parts, top) {
        const L = parts.map(p => { const by = new Map(); if (!p.own) p.rows.forEach(r => { if (!r.rest) { if (!by.has(r.name)) by.set(r.name, []); by.get(r.name).push(r); } }); const m = p.meta || {}, span = m.zero && m.step > 0 && m.to >= m.from ? (m.to - m.from) / m.step + 1 : 0; return {p, by, n: by.size, per: by.size ? Math.max(span, p.rows.length / by.size) : p.rows.length}; });
        const size = f => L.reduce((t, x) => t + (x.n ? Math.min(x.n, f(x)) : 1) * x.per, 0), low = Math.max(10, top || 10); if (size(x => x.n) <= MAX_PTS) return parts;
        L.forEach(x => { if (x.n <= low) return; const years = new Map(), tot = new Map(), best = x.best = new Map(); // le meilleur rang de chaque nom dans sa donnée
            x.by.forEach((rows, name) => { let t = 0; rows.forEach(r => { const v = X.num(r.value) || 0; t += Math.abs(v); if (!years.has(r.year)) years.set(r.year, []); years.get(r.year).push([name, v]); }); tot.set(name, t); });
            years.forEach(l => l.sort((a, b) => b[1] - a[1]).forEach(([name], k) => { if (k < (best.get(name) ?? Infinity)) best.set(name, k); })); x.names = [...x.by.keys()].sort((a, b) => best.get(a) - best.get(b) || tot.get(b) - tot.get(a)); });
        const need = (x, t) => (x.names ? x.names.filter(n => x.best.get(n) < t).length : x.n), t = [low, Math.ceil(low / 2), 3, 1].find(t => t === 1 || size(x => need(x, t)) <= MAX_PTS * 4); L.forEach(x => { x.need = need(x, t); });
        let N = Math.max(low, ...L.map(x => x.n)); while (N > low && size(x => Math.max(N, x.need)) > MAX_PTS) N = Math.max(low, Math.floor(N * .85));
        L.forEach(({p, n, names, need: k}) => { const max = Math.max(N, k); if (n <= max) return; const keep = new Set(names.slice(0, max)), rest = new Map();
            p.rows.forEach(r => { if (r.rest || !keep.has(r.name)) rest.set(r.year, (rest.get(r.year) || 0) + (X.num(r.value) || 0)); });
            p.rows = [...p.rows.filter(r => !r.rest && keep.has(r.name)), ...(p.meta?.zero ? [...rest].sort((a, b) => X.num(a[0]) - X.num(b[0])).map(([year, v]) => ({name: T('Autres'), year, value: String(Math.round(v * 100) / 100), rest: 1})) : [])]; p.meta = {...p.meta, kept: max}; });
        return parts;
    }
    /** les lignes d'une donnée à leur place, dans l'ordre des données */
    function put(spec, id, rows) { const by = rowsBy(spec.rows); if (rows) by.set(id, rows.map(r => ({...r, src: id}))); spec.rows = sourcesOf(spec).flatMap(s => by.get(s.id) || []); return spec; }

    const asked = new WeakMap(); // la recette de chaque donnée au moment où on l'a lue
    /** ext.course.resolve(spec, ro) → la course avec ses chiffres relus (une donnée qui ne répond pas garde les siens) */
    async function resolve(spec, ro = {}) {
        let out = spec;
        if (spec?.live?.course && isKind(spec.kind)) {
            const mine = rowsBy(spec.rows), ids = new Set(sourcesOf(spec).map(x => String(x.id))); out = clone({...spec, rows: []}); const S = sourcesOf(out), got = new Map(); asked.set(out, new Map(S.map(x => [x.id, srcKey(x)])));
            await inTurn(S.filter(s => !isStatic(s)), async s => { try { got.set(s.id, await read(s, ro)); } catch (e) { got.set(s.id, {err: e.message || String(e)}); } });
            const parts = S.map(s => { const g = got.get(s.id), old = mine.get(String(s.id)) || []; if (!g) return {s, rows: old, meta: s.meta, own: true}; if (g.err) return {s, rows: old, meta: {...obj(s.meta), err: g.err}, own: true}; return {s, rows: g.rows, meta: {...g.meta}}; });
            trim(parts, X.courseOf(out).top); const rows = []; parts.forEach(({s, rows: l, meta, own}) => { if (meta !== s.meta) s.meta = meta; l.forEach(r => rows.push({...r, src: own && !r.src ? r.src : s.id})); });
            mine.forEach((l, k) => { if (!ids.has(k)) l.forEach(r => rows.push({...r})); }); out.rows = rows; // des lignes sans donnée : gardées telles quelles
        }
        const kr = K[out?.kind]?.resolve; return kr ? kr(out, ro) : out;
    }
    /** l'éditeur garde sous la main les chiffres relus → true si une donnée vient d'en recevoir. Ce qui a changé pendant la lecture (donnée ajoutée, réglée autrement, tableau retouché) n'est pas écrasé. */
    function hydrate(spec, s) {
        if (!spec?.live?.course || !s || s === spec) return false; const got = rowsBy(s.rows), mine = rowsBy(spec.rows), was = asked.get(s), S = sourcesOf(spec), ids = new Set(S.map(x => String(x.id))), rows = []; let news = false;
        S.forEach(x => { const y = sourcesOf(s).find(q => q.id === x.id), id = String(x.id), ok = y && !isStatic(x) && (!was || was.get(x.id) === srcKey(x)), l = (ok ? got : mine).get(id) || []; if (ok) { x.meta = clone(y.meta); if (l.length && !mine.get(id)?.length) news = true; } l.forEach(r => rows.push({...r})); });
        mine.forEach((l, k) => { if (!ids.has(k)) rows.push(...l); }); spec.rows = rows; if (news) setTimeout(() => work.on.forEach(f => f(work.runs[work.runs.length - 1] || null, true))); return news;
    }
    /** ce qu'on enregistre : la recette ; les chiffres relus n'y sont pas, ceux des tableaux collés y restent */
    function slim(spec) { if (!spec?.live?.course) return spec; const keep = new Set(sourcesOf(spec).filter(isStatic).map(s => s.id)); return {...spec, rows: (spec.rows || []).filter(r => !r.src || keep.has(r.src))}; }

    /** ↶ ↷ : l'historique de l'éditeur ne garde que la recette (slim) ; les chiffres encore justes sont repris du dessin qu'on avait sous les yeux, le reste est relu */
    function refill(spec, from) {
        if (!spec?.live?.course || !from) return spec; const had = new Map(sourcesOf(from).filter(x => !isStatic(x)).map(x => [x.id, srcKey(x)])), theirs = rowsBy(from.rows), mine = rowsBy(spec.rows), ids = new Set(sourcesOf(spec).map(x => String(x.id))), rows = [];
        sourcesOf(spec).forEach(x => { const id = String(x.id), l = !isStatic(x) && had.get(x.id) === srcKey(x) ? theirs.get(id) : mine.get(id); (l || []).forEach(r => rows.push({...r})); }); mine.forEach((l, k) => { if (!ids.has(k)) rows.push(...l); }); spec.rows = rows; return spec;
    }

    /* ═════════ Mettre une donnée dans la course ═════════ */
    const sampleRows = k => { try { return [X.sample(k).rows, K[k]?.sample?.()?.rows].map(r => JSON.stringify((r || []).map(x => [x.name, String(x.year), String(x.value ?? x.x ?? '')]))); } catch (_) { return []; } };
    const isSample = s => { if (!(s.rows || []).length) return true; if (sourcesOf(s).length || s.rows.length > 2000) return false; const j = JSON.stringify((s.rows || []).map(x => [x.name, String(x.year), String(x.value ?? x.x ?? '')])); return sampleRows(s.kind).includes(j); };
    /** l'exemple s'en va avec son titre, sa source et ses noms d'axes ; ce qu'on a écrit soi-même reste */
    function dropSample(s) {
        const ex = [obj(X.sample(s.kind).o)]; try { ex.push(obj(K[s.kind]?.sample?.()?.o)); } catch (_) { /* une sorte sans exemple */ }
        ['title', 'subtitle', 'source', 'unit', 'xLabel', 'yLabel', 'sizeLabel'].forEach(k => { if (s.o[k] !== undefined && ex.some(o => o[k] !== undefined && [o[k], T(o[k])].includes(s.o[k]))) delete s.o[k]; });
    }
    /** 🫧 des bulles écrites sur une seule ligne (x, y, taille) → une donnée par chiffre : une autre donnée peut alors prendre la place de l'une d'elles ; le dessin ne change pas */
    function splitBubbles(s) {
        const has = v => String(v ?? '').trim() !== '', nat = (s.rows || []).filter(r => has(r.x) || has(r.y)); if (!nat.some(r => has(r.x) && has(r.y))) return;
        const C = s.o.course, old = new Set(nat.map(r => String(r.src || ''))), made = [], rows = [], axes = {}, from = s.o.source || T('Chiffres du tableau');
        [['x', 'x', s.o.xLabel || T('De gauche à droite')], ['y', 'y', s.o.yLabel || T('De bas en haut')], ['size', 'size', s.o.sizeLabel || T('La taille')], ['color', 'tint', T('La couleur')]].forEach(([k, col, label]) => {
            const L = nat.filter(r => has(r[col]) && Number.isFinite(X.num(r[col]))), id = 'b' + k; if (!L.length) { if (k === 'size') axes.size = ''; return; }
            axes[k] = id; made.push({id, type: 'table', label, named: 1, dateField: '', recipe: {}, meta: {unit: '', source: from}});
            L.forEach(r => rows.push({name: r.name, year: r.year, value: String(r[col]), src: id, ...(has(r.color) ? {color: r.color} : {}), ...(has(r.group) ? {group: r.group} : {}), ...(has(r.img) ? {img: r.img} : {})}));
        });
        C.sources = [...made, ...C.sources.filter(x => !old.has(x.id))]; C.axes = {...axes, ...Object.fromEntries(Object.entries(obj(C.axes)).filter(([, v]) => v === '' || (!old.has(v) && C.sources.some(x => x.id === v))))};
        s.rows = [...rows, ...s.rows.filter(r => !nat.includes(r))]; ['xLabel', 'yLabel', 'sizeLabel'].forEach(k => delete s.o[k]); // ces noms sont maintenant ceux des données
    }
    /** une course prête à recevoir des données : les chiffres déjà là deviennent la première donnée ; l'exemple s'en va (drop) */
    function adopt(spec, drop = false) {
        const s = clone(spec); s.o = s.o || {}; s.o.course = {show: 'one', calc: 'n', gap: 'smooth', top: 10, order: 'rank', ...obj(s.o.course)}; const C = s.o.course, ids = new Set(); C.sources = sourcesOf(s).filter(x => x && typeof x === 'object');
        C.sources.forEach((x, i) => { let id = String(x.id || '').slice(0, 40) || 's' + (i + 1); while (ids.has(id)) id += '_'; ids.add(x.id = id); }); // un fichier importé peut avoir oublié ses numéros
        if (C.live === undefined && !s.live && C.sources.some(x => !isStatic(x)) && (s.rows || []).length) C.live = false; // figée, ou retouchée à la main dans « Données » : elle le reste tant qu'on ne remet pas « Tenir à jour »
        const smp = isSample(s); if (drop && !smp && s.kind === 'bubblemove') splitBubbles(s);
        const lone = (s.rows || []).filter(r => !r.src || !C.sources.some(x => x.id === r.src));
        if (drop && smp) { dropSample(s); s.rows = (s.rows || []).filter(r => !lone.includes(r)); return s; }
        if (lone.length && !smp) { C.sources.unshift({id: 't0', type: 'table', label: T('Chiffres du tableau'), recipe: {}, meta: {unit: s.o.unit || '', source: s.o.source || T('Chiffres du tableau')}}); lone.forEach(r => { r.src = 't0'; }); }
        return s;
    }
    const newId = s => { let i = sourcesOf(s).length + 1; while (sourcesOf(s).some(x => x.id === 's' + i)) i++; return 's' + i; };
    /** ✨ une ancienne course (barrace, bubblemove) → la nouvelle, avec les mêmes chiffres */
    function upgrade(spec) {
        const s = clone(spec); s.o = {...obj(s.o)}; if (!isKind(s.kind)) return s;
        if (!s.o.course) s.o.course = {sources: [], show: 'one', calc: s.o.cumul ? 'cumul' : 'n', gap: 'smooth', top: X.num(s.o.top) || (s.kind === 'bubblemove' ? 60 : 8), order: 'rank'};
        return s;
    }
    const autoLabel = (s, m) => { if (s.type === 'tree') return whatLabel(s.recipe?.what); if (s.type === 'list' || s.type === 'ask') return T(listOf(s.recipe?.cfg?.list)?.label || 'Liste'); return m?.source || s.label || T('Tableau'); };
    /** le titre, quand on n'en a pas écrit */
    function autoTitle(s) { const L = sourcesOf(s).filter(x => x.label); if (!L.length || (s.o.title || '') !== (s.o.course.autoT || '')) return; // écrit ou effacé à la main : on n'y touche plus
        const b = X.build(s), l = L.slice(0, 2).map(x => x.label).join(' ; ') + (L.length > 2 ? '…' : ''); s.o.title = s.o.course.autoT = Number.isFinite(b.from) && b.to > b.from ? T('{l}, de {a} à {b}', {l, a: Math.floor(b.from), b: Math.floor(b.to)}) : l; }

    /* ═════════ 🎞 Mettre en mouvement un diagramme déjà fait ═════════ */
    const KIND_FOR = {line: 'courselines', area: 'courselines', stackarea: 'courselines', stream: 'courselines', bump: 'courselines', pie: 'coursering', donut: 'coursering', columns: 'coursecols', histogram: 'coursecols', scatter: 'bubblemove', bubble: 'bubblemove'};
    /** canMove(spec) → {ok, source, rows, kind} ou {ok: false, why} */
    async function toMotion(spec, {id = 0, name = ''} = {}) {
        const f = X.fromSpec(await DI().resolveLive(clone(spec), {share: true})), label = spec.o?.title || name || T('Diagramme'), kind = K[spec.kind]?.group === 'Cartes' ? 'coursemap' : KIND_FOR[spec.kind] || 'barrace';
        let src = null, rows = null;
        if (f.ok) { rows = f.rows; src = id && spec.live ? {type: 'diagram', recipe: {id}} : {type: 'table', recipe: {}, meta: {...(f.meta || {}), unit: spec.o?.unit || '', source: spec.o?.source || label}}; }
        else if (spec.live?.q) src = {type: 'tree', recipe: {...clone(spec.live.q), series: '', more: []}};
        else if (spec.live?.data?.list) { const c = clone(spec.live.data); src = {type: 'list', recipe: {cfg: {list: c.list, from: c.from, to: c.to, fam: c.fam, km: c.km, famOnly: c.famOnly, filt: c.filt, near: c.near}, key: c.x && !String(c.x).startsWith('_') ? c.x : ''}}; }
        else return {ok: false, why: f.why};
        src = {id: 's1', label, named: 1, meta: {}, dateField: '', ...src};
        if (!isStatic(src)) { try { const r = await compute(src); rows = r.rows; src.meta = r.meta; } catch (e) { return {ok: false, why: e.message}; } }
        if (new Set((rows || []).map(r => X.yearOf(r.year))).size < 2) return {ok: false, why: f.why || T('Il faut au moins deux années différentes.')};
        const k = kind === 'bubblemove' || (kind === 'coursemap' && !rows.some(r => r.lat !== undefined)) ? 'barrace' : kind, keep = {}; ['font', 'fg', 'bg', 'bgColor', 'subtitle', 'palette', 'colors', 'source'].forEach(x => { if (spec.o?.[x] !== undefined) keep[x] = clone(spec.o[x]); });
        const out = {kind: k, o: {...keep, title: label, course: {sources: [src], show: 'one', calc: 'n', gap: 'smooth', top: 10, order: 'rank'}, motion: {dur: 20, hold: 2, ease: 'inout'}}, rows: []};
        put(out, 's1', rows); if (!isStatic(src)) out.live = {course: true, label}; return {ok: true, spec: out, kind: k};
    }
    /** le bouton « 🎞 Mettre en mouvement » de l'éditeur : un nouveau diagramme s'ouvre, l'ancien reste comme il est */
    async function openMotion(spec, x = {}) {
        const r = await toMotion(spec, x); if (!r.ok) { ext.openDialog?.({eyebrow: T('MOUVEMENT'), title: '🎞 ' + T('Ce diagramme ne peut pas bouger'), body: `<p data-crs-why>${esc(r.why)}</p>`}); if (!ext.openDialog) toast(r.why, 'error'); return null; }
        toast(T('Une course est faite à partir de ce diagramme ; l’original n’est pas changé.')); return ext.openDiagramEditor(null, {spec: r.spec, name: T('{n} en mouvement', {n: x.name || r.spec.o.title})});
    }

    /* ═════════ L'écran ═════════ */
    const opt = (list, cur) => list.map(([v, l]) => `<option value="${esc(v)}"${String(v) === String(cur ?? '') ? ' selected' : ''}>${esc(l)}</option>`).join('');
    const btn = (at, html, cls = 'small secondary') => `<button type="button" class="button ${cls}" ${at}>${html}</button>`;
    let nPane = 0; const radios = (name, cur, list, uid) => `<div class="h-crs-choices" role="radiogroup">${list.map(([v, l, plus, minus]) => `<label class="h-crs-choice"><input type="radio" name="crs-${name}-${uid}" data-crs-set="${name}" value="${v}"${v === cur ? ' checked' : ''}><span><b>${esc(T(l))}</b>${plus ? `<small>✓ ${esc(T(plus))} · ✗ ${esc(T(minus))}</small>` : ''}</span></label>`).join('')}</div>`;
    const CALC = [['n', 'Le nombre', 'le chiffre vrai', 'une grande donnée écrase les petites'], ['pct', 'La part, en %', 'compare des époques où l’on compte plus ou moins', 'on ne voit plus si le total monte'], ['per100', 'Pour 100 habitants', 'compare des lieux de tailles différentes', 'il faut dire la population'], ['base100', 'Base 100 au départ', 'montre qui a le plus grandi', 'cache qui est le plus grand'], ['cumul', 'Le total qui s’ajoute', 'la course avance toujours, sans à-coups', 'on ne voit pas les années creuses'], ['avg', 'La moyenne sur plusieurs années', 'calme les chiffres qui sautent', 'les années rares sont lissées']];
    const GAP = [['smooth', 'Avancer en douceur', 'le mouvement est régulier', 'des valeurs sont calculées (c’est écrit dans la vidéo)'], ['hold', 'Garder la dernière valeur', 'rien n’est inventé entre deux dates', 'la barre avance par à-coups'], ['empty', 'Laisser vide', 'seulement ce qu’on sait', 'des barres disparaissent puis reviennent']];
    const SHOW = [['one', 'Tout dans la même course', 'tout se compare d’un coup d’œil', 'demande la même unité, ou un calcul qui rend comparable'], ['split', 'Un dessin par donnée', 'chaque donnée garde son unité ; une seule horloge', 'plus petit : quatre dessins au plus']];
    const STEPS = [['', 'Le mieux pour ces dates'], ['1', 'Chaque année'], ['5', 'Tous les 5 ans'], ['10', 'Tous les 10 ans'], ['25', 'Tous les 25 ans'], ['50', 'Tous les 50 ans']];
    const stepSel = v => `<label>${esc(T('Un chiffre'))}<select data-crs-r="step">${opt(STEPS.map(([k, l]) => [k, T(l)]), v ?? '')}</select></label>`;
    const TREE_F = ['what', 'by', 'rules', 'pop', 'period', 'distinct', 'empty', 'unit'];
    const treeCfg = () => ({fields: TREE_F, period: 'event', noSaved: true, units: ['count', 'avg', 'median', 'share']});

    const rowsText = (spec, id) => { const L = (spec.rows || []).filter(r => String(r.src || '') === id || (id === 't0' && !r.src)), ys = [...new Set(L.map(r => String(r.year)))].sort((a, b) => X.yearOf(a) - X.yearOf(b)), by = new Map(); L.forEach(r => { if (!by.has(r.name)) by.set(r.name, {}); by.get(r.name)[r.year] = r.value; }); return L.length ? [[T('Nom'), ...ys], ...[...by].map(([n, m]) => [n, ...ys.map(y => m[y] ?? '')])].map(r => r.join('\t')).join('\n') : ''; };

    function mountPane(pane, api) {
        const st = pane.__crs || (pane.__crs = {open: '', add: false, adv: false, busy: new Set(), err: {}, draft: {}}), ro = kiosk(), seq = {}, uid = ++nPane;
        const box = document.createElement('div'); box.className = 'h-dg-app h-crs'; box.dataset.crs = ''; pane.replaceChildren(box);
        const cur = () => adopt(api.spec()), C = s => X.courseOf(s);
        const save = (s, {quiet = false} = {}) => { const live = s.o.course.live !== false && sourcesOf(s).some(x => !isStatic(x)); if (live) s.live = {course: true, label: sourcesOf(s).map(x => x.label).join(' ; ').slice(0, 120)}; else delete s.live; autoTitle(s); api.setSpec(s); if (!quiet) paint(); };
        const undoable = (msg, before) => A().undoToast?.(msg, {undo: () => { api.setSpec(before); paint(); }});
        const setC = patch => { const s = cur(); Object.assign(s.o.course, patch); Object.keys(patch).forEach(k => { if (patch[k] === undefined) delete s.o.course[k]; }); save(s); };
        /** une donnée change : ses chiffres seuls sont repris, les autres ne bougent pas */
        async function refresh(id) {
            const my = seq[id] = (seq[id] || 0) + 1, src = sourcesOf(cur()).find(x => x.id === id); if (!src || isStatic(src)) return;
            st.busy.add(id); delete st.err[id]; status(id);
            try { const work = clone(src), r = await compute(work); if (my !== seq[id] || !box.isConnected) return; const s = cur(), t = sourcesOf(s).find(x => x.id === id); if (!t) return;
                Object.assign(t, {recipe: work.recipe, dateField: work.dateField || '', meta: r.meta}); if (!t.named) t.label = autoLabel(t, r.meta); put(s, id, r.rows); st.busy.delete(id); if (!r.rows.length) st.err[id] = T('Rien ne correspond à ces réglages, avec une date.'); save(s, {quiet: t.type === 'tree' && st.open === id}); if (t.type === 'tree') { status(id); head(id); } }
            catch (e) { if (my !== seq[id] || !box.isConnected) return; st.busy.delete(id); st.err[id] = e.message || String(e); const s = cur(); put(s, id, []); api.setSpec(s); status(id); }
        }
        const card = id => [...box.querySelectorAll('[data-crs-src]')].find(x => x.dataset.crsSrc === id);
        const infoOf = (s, src) => { const m = obj(src.meta), L = rowsSeen(s.rows).get(String(src.id)) || [], ys = L.map(r => X.yearOf(r.year)).filter(Number.isFinite); if (!L.length) return ''; let a = Infinity, b = -Infinity; ys.forEach(y => { a = Math.min(a, y); b = Math.max(b, y); }); const n = new Set(L.filter(r => !r.rest).map(r => r.name)).size;
            return [T(n > 1 ? '{n} noms' : '{n} nom', {n: nf(n)}), `${Math.floor(a)}–${Math.floor(b)}`, m.unit, m.noDate ? T('{n} sans date, laissés de côté', {n: nf(m.noDate)}) : '', m.kept ? T(m.zero ? 'les {n} plus haut placés, les autres réunis dans « Autres »' : 'les {n} plus haut placés, les autres laissés de côté', {n: nf(m.kept)}) : '', m.source && m.source !== src.label ? T('Source : {s}', {s: m.source}) : ''].filter(Boolean).join(' · '); };
        const statusHtml = (s, src) => (st.busy.has(src.id) ? (UI().spinner?.(T('Lecture des données…'), {inline: true}) || '…') : st.err[src.id] || src.meta?.err ? `<span class="h-crs-err">⚠️ ${esc(st.err[src.id] || src.meta.err)}</span>` : esc(infoOf(s, src)));
        const status = id => { const el = card(id)?.querySelector('[data-crs-status]'), s = el ? api.spec() : null, src = s && sourcesOf(s).find(x => x.id === id); if (el && src) el.innerHTML = statusHtml(s, src); };
        const head = id => { const src = sourcesOf(api.spec()).find(x => x.id === id), el = card(id)?.querySelector('[data-crs-label]'); if (el && src && document.activeElement !== el) el.value = src.label || ''; };

        /* une donnée ouverte : sa recette */
        function recipeHtml(s, src) {
            const rc = obj(src.recipe), m = obj(src.meta), pct = C(s).calc === 'per100', others = sourcesOf(s).filter(x => x.id !== src.id);
            let h = '';
            if (src.type === 'tree') h = `<div data-crs-dgo>${DGO()?.html?.({...DGO().DEF, ...rc, limit: 0}, treeCfg()) || ''}</div>${stepSel(rc.step)}`;
            else if (src.type === 'list' || src.type === 'ask') {
                const d = listOf(rc.cfg?.list), D = DD(); if (src.type === 'ask' || !d) h += '';
                if (src.type === 'ask') h += `<label>${esc(T('Ta question'))}<input type="search" data-crs-ask value="${esc(rc.ask || '')}"></label>${btn('data-crs-askgo', '💬 ' + esc(T('Comprendre')))}`;
                if (d) { h += `<p class="h-crs-line"><b>${esc(d.icon || '📋')} ${esc(T(d.label))}</b> ${src.type === 'list' ? `<button type="button" class="link-button" data-crs-relist>${esc(T('Changer'))}</button>` : ''}</p><div data-crs-picker hidden></div>`;
                    if (D?.chipsHtml) h += `<div class="dgd-chips">${D.chipsHtml(d, obj(rc.cfg))}</div><div data-dgd-addf hidden></div>`;
                    if (m.dates?.length) h += `<label>📅 ${esc(T('La date utilisée'))}<select data-crs-r="date">${opt(m.dates.map(x => [x.key, `${x.label} (${x.from}–${x.to})`]), src.dateField)}</select></label>`;
                    const nums = (D?.numFields?.(d) || []).filter(f => f.key !== src.dateField), canOpen = m.dates?.length > 1 || m.dates?.some(x => x.ends);
                    h += `<label>${esc(T('Une barre par'))}<select data-crs-r="key">${opt([...(m.groups || []).map(g => [g.key, `${g.label} (${nf(g.n)})`]), ['_name', T('Ligne de la liste')], ['_one', T('Toute la liste (une seule barre)')]], rc.key)}</select></label>
                        <label>${esc(T('Ce qu’on montre'))}<select data-crs-r="agg">${opt([['n', T('Combien, à cette date')], ...(canOpen ? [['open', T('Combien existent cette année-là')]] : []), ...nums.flatMap(f => [['sum:' + f.key, T('Somme de {f}', {f: T(f.label)})], ['avg:' + f.key, T('Moyenne de {f}', {f: T(f.label)})]])], rc.agg)}</select></label>
                        ${rc.agg === 'open' && (m.dates || []).length > 1 ? `<label>${esc(T('La fin (fermeture, décès…)'))}<select data-crs-r="end">${opt([['', T('Celle de la liste, sinon toujours là')], ...m.dates.filter(x => x.key !== src.dateField && x.key !== '_period').map(x => [x.key, x.label])], src.endField)}</select></label>` : ''}${stepSel(rc.step)}`; }
                else if (src.type === 'list') h += '<div data-crs-picker></div>';
            } else if (src.type === 'diagram') h = btn('data-crs-pickdg', '📈 ' + esc(T('Choisir un autre diagramme')));
            else if (rc.sheet) h = `<p class="h-crs-line">🧾 ${esc(m.source || '')}</p>${btn('data-crs-picksheet', '🧾 ' + esc(T('Choisir une autre plage')))}`;
            else h = `<label>${esc(T('Une ligne par nom, une colonne par année'))}<textarea rows="7" data-crs-text spellcheck="false" placeholder="${esc(`${T('Nom')}\t1800\t1810\t1820\nMAZAUD\t4\t7\t9\nLACOMBE\t6\t5\t8`)}">${esc(st.draft[src.id] ?? rowsText(s, src.id))}</textarea></label><p class="ui-hint">${esc(T('Colle depuis Excel, ou écris à la main. Une colonne « Année » et une colonne par nom marchent aussi.'))}</p><div class="h-crs-row">${btn('data-crs-textok', '✓ ' + esc(T('Prendre ces chiffres')), 'small')}<label class="button small secondary h-crs-file">⤒ ${esc(T('Fichier CSV'))}<input type="file" accept=".csv,.tsv,.txt,text/csv" data-crs-csv hidden></label></div><label>${esc(T('Unité'))}<input type="text" maxlength="40" data-crs-unit value="${esc(m.unit || '')}" placeholder="${esc(T('ex. habitants'))}"></label>`;
            if (pct) h += `<label>${esc(T('Population, pour « pour 100 habitants »'))}<select data-crs-pop>${opt([['', T('Pas encore dite')], ['=', T('Un nombre fixe')], ...others.map(x => [x.id, `${T('La donnée')} « ${x.label} »`])], src.popOf || (src.pop ? '=' : st.pop === src.id ? '=' : ''))}</select></label>${src.pop || (st.pop === src.id && !src.popOf) ? `<label>${esc(T('Habitants'))}<input type="number" min="1" data-crs-popn value="${esc(src.pop || '')}"></label>` : ''}`;
            return h;
        }
        const srcHtml = (s, src, i, n) => { const open = st.open === src.id, byS = C(s).colorBy === 'src'; return `<article class="h-crs-src${open ? ' is-open' : ''}" data-crs-src="${esc(src.id)}"><header><span aria-hidden="true">${ICON[src.type] || '📋'}</span><input type="text" data-crs-label value="${esc(src.label || '')}" maxlength="120" aria-label="${esc(T('Nom de cette donnée'))}"${ro ? ' readonly' : ''}>${byS ? `<span data-crs-col="${esc(src.color || '')}"></span>` : ''}${ro ? '' : `<span class="h-crs-tools">${n > 4 && i > 1 ? `<button type="button" class="mini" data-crs-first title="${esc(T('Mettre en premier'))}" aria-label="${esc(T('Mettre en premier'))}">⇈</button>` : ''}${n > 1 ? `<button type="button" class="mini" data-crs-up title="${esc(T('Monter'))}" aria-label="${esc(T('Monter'))}"${i ? '' : ' disabled'}>↑</button>` : ''}<button type="button" class="mini" data-crs-open aria-expanded="${open}" title="${esc(T('Régler'))}" aria-label="${esc(T('Régler'))}">⚙️</button><button type="button" class="mini" data-crs-del title="${esc(T('Retirer de la course'))}" aria-label="${esc(T('Retirer de la course'))}">×</button></span>`}</header>
            <p class="h-crs-status" data-crs-status aria-live="polite">${statusHtml(s, src)}</p>${open && !ro ? `<div class="h-crs-recipe" data-crs-recipe>${recipeHtml(s, src)}</div>` : ''}</article>`; };
        /* la liste des données : au-delà de douze, elle se replie, se cherche et s'écrit trente par trente ; la donnée ouverte reste visible */
        const WORD = {tree: 'Mon arbre', list: 'Une liste', ask: 'Une question', table: 'Tableau', diagram: 'Diagramme'}, isBad = x => !!(st.err[x.id] || x.meta?.err);
        function cardsHtml(s, S) {
            const q = S.length > MANY ? X.fold(st.q) : '', found = S.map((x, i) => [x, i]).filter(([x]) => x.id === st.open || ((!st.bad || isBad(x)) && (!q || X.fold([x.label, T(WORD[x.type] || ''), x.meta?.source, x.meta?.unit].join(' ')).includes(q)))), lim = S.length > MANY ? st.n || PAGE : S.length, L = found.filter(([x], k) => k < lim || x.id === st.open), more = found.length - L.length;
            return `${L.map(([x, i]) => srcHtml(s, x, i, S.length)).join('')}${found.length ? '' : `<p class="h-crs-line">${esc(T('Aucune donnée ne porte ce nom dans la course.'))}</p>`}${more > 0 ? btn('data-crs-more', esc(T('Montrer {n} de plus (il en reste {k})', {n: Math.min(PAGE, more), k: more}))) : ''}`;
        }
        function listHtml(s, S) {
            const cards = `<div class="h-crs-list" data-crs-list>${cardsHtml(s, S)}</div>`; if (S.length <= MANY) return cards; const bad = S.filter(isBad).length; if (!bad) st.bad = false;
            return `<details class="h-crs-fold" data-crs-fold${st.fold ? '' : ' open'}><summary>${esc(T('{n} données', {n: nf(S.length)}))}${bad ? ` · ⚠️ ${bad}` : ''}</summary><label>${esc(T('Chercher une donnée de la course'))}<input type="search" data-crs-find value="${esc(st.q || '')}" autocomplete="off"></label>${bad ? `<button type="button" class="link-button" data-crs-bad aria-pressed="${!!st.bad}">${esc(st.bad ? T('Montrer toutes les données') : T('Montrer seulement celles qui n’ont pas pu être lues ({n})', {n: nf(bad)}))}</button>` : ''}${cards}</details>`;
        }
        const paintList = () => { const s = cur(), el = box.querySelector('[data-crs-list]'); if (el) { el.innerHTML = cardsHtml(s, sourcesOf(s)); wire(s); } };
        /** 🐢 où en est la lecture ; rien pour une lecture d'un clin d'œil */
        const calm = () => { const f = document.activeElement; return !box.contains(f) || !f.matches('input, textarea, select'); }, statuses = () => box.querySelectorAll('[data-crs-src]').forEach(c => status(c.dataset.crsSrc)); // on n'efface jamais un champ où l'on écrit
        const reading = (run, news) => { if (!box.isConnected) { work.on.delete(reading); return; } if (news) { if (calm()) return paint(); statuses(); } const el = box.querySelector('[data-crs-work]'); if (!el) return; const t = run ? Date.now() - run.t0 : 0, on = !!run && run.n > 1 && t > 400, was = !el.hidden; el.hidden = !on;
            if (on) el.textContent = T('Lecture des données : {a} sur {n}.', {a: nf(run.k), n: nf(run.n)}) + (t > 4000 ? ' ' + T('C’est long parce qu’il y en a beaucoup ; tu peux continuer pendant ce temps.') : ''); else if (was) { if (S0(api.spec()) !== st.seen && calm()) paint(); else statuses(); } };
        const S0 = s => sourcesOf(s).filter(isBad).map(x => x.id).join(' ');
        const addHtml = () => `<div class="h-crs-add" data-crs-addbox><b>🌳 ${esc(T('Mon arbre'))}</b>${btn('data-crs-new="tree"', '🌳 ' + esc(T('Compter dans mon arbre')))}<b>🧰 ${esc(T('Une liste'))}</b>${btn('data-crs-new="list"', '🧰 ' + esc(T('Une liste de données de l’app')))}<b>💬 ${esc(T('Et aussi…'))}</b>${[['ask', '💬', 'Une question écrite avec tes mots'], ['table', '📋', 'Un tableau collé, un CSV'], ['sheet', '🧾', 'Un classeur du Tableur'], ['diagram', '📈', 'Un diagramme déjà fait'], ['hand', '✍️', 'Des chiffres écrits à la main']].map(([k, ic, l]) => btn(`data-crs-new="${k}"`, `${ic} ${esc(T(l))}`)).join('')}</div>`;
        function namesHtml(s) {
            const tb = X.build(s), c = obj(s.o.course), cols = obj(c.cols), imgs = obj(c.imgs), L = [...tb.series].sort((a, b) => b.max - a.max).slice(0, Math.max(12, tb.top)), seen = new Set(), hide = Array.isArray(c.hide) ? c.hide : [];
            return `<div class="h-crs-names">${L.filter(x => !seen.has(x.name) && seen.add(x.name)).map(x => `<div class="h-crs-name" data-crs-name="${esc(x.name)}"><span data-crs-ncol="${esc(cols[x.name] || x.color)}"></span><span class="h-crs-nm">${esc(x.name)}</span>${ext.barShapes?.okImg(x.img || imgs[x.name]) ? `<img src="${esc(ext.barShapes.okImg(x.img || imgs[x.name]))}" alt="">` : ''}<button type="button" class="mini" data-crs-img title="${esc(T('Une image de l’app'))}" aria-label="${esc(T('Une image de l’app'))}">🖼</button><label class="mini h-crs-file" title="${esc(T('Un fichier image'))}">⤒<input type="file" accept="image/png,image/jpeg,image/webp" data-crs-imgfile hidden aria-label="${esc(T('Un fichier image'))}"></label>${imgs[x.name] ? `<button type="button" class="mini" data-crs-imgdel title="${esc(T('Retirer l’image'))}" aria-label="${esc(T('Retirer l’image'))}">⌫</button>` : ''}<button type="button" class="mini" data-crs-hide title="${esc(T('Ne pas montrer'))}" aria-label="${esc(T('Ne pas montrer'))}">×</button></div>`).join('')}</div>${hide.length ? `<p class="h-crs-line">${esc(T('Pas montrés :'))} ${hide.map(h => `<button type="button" class="link-button" data-crs-unhide="${esc(h)}">${esc(h)} ↶</button>`).join(' ')}</p>` : ''}`;
        }
        function paint() {
            if (!box.isConnected && pane.firstChild !== box) return; const s = cur(), S = sourcesOf(s), c = C(s), y0 = pane.scrollTop, axes = obj(s.o.course.axes), smp = !S.length, f0 = document.activeElement, at = box.contains(f0) && f0.matches('[data-crs-find]') ? f0.selectionStart : null;
            box.innerHTML = `<h4>🏁 ${esc(T('Dans la course'))}</h4><p class="ui-hint">${esc(T('Mêle jusqu’à {n} données : chacune garde ses réglages. Les personnes vivantes et confidentielles ne sont jamais comptées ici : ce que tu vois est ce que la vidéo montrera.', {n: nf(MAX_SRC)}))}</p><p class="h-crs-line" data-crs-work role="status" hidden></p>
                ${ro ? `<p class="ui-hint">🖥 ${esc(T('Mode consultation : lecture seule.'))}</p>` : ''}${smp ? `<p class="h-crs-line">${esc(T('Pour l’instant : un exemple inventé.'))}</p>` : listHtml(s, S)}
                ${ro ? '' : st.add || smp ? addHtml() : btn('data-crs-add', '＋ ' + esc(T('Ajouter une donnée')), 'small')}
                ${ro ? '' : `${S.length > 1 && s.kind !== 'bubblemove' ? `<h4>${esc(T('Montrer'))}</h4>${radios('show', c.show, SHOW, uid)}${c.show === 'split' ? `<label>${esc(T('Les dessins'))}<select data-crs-c="dir">${opt([['', T('Comme la place le permet')], ['row', T('Côte à côte')], ['col', T('L’un sous l’autre')]], c.dir)}</select></label>${S.length > 4 ? `<p class="ui-hint">${esc(T('Quatre dessins au plus par image : les données suivantes ne sont pas montrées.'))}</p>` : ''}` : ''}` : ''}
                ${s.kind === 'bubblemove' && S.length > 1 ? `<h4>${esc(T('Qui place les bulles'))}</h4>${[['x', 'De gauche à droite', 0], ['y', 'De bas en haut', 1], ['size', 'La taille', 2], ['color', 'La couleur', -1]].map(([k, l, d]) => `<label>${esc(T(l))}<select data-crs-axis="${k}">${opt([...(k === 'x' || k === 'y' ? [] : [['', T(k === 'size' ? 'Toutes pareilles' : 'Une par nom')]]), ...S.map(x => [x.id, x.label])], axes[k] ?? S[d]?.id ?? '')}</select></label>`).join('')}` : ''}
                <label>${esc(T('Combien à l’écran'))} <output>${c.top}</output><input type="range" min="3" max="30" value="${c.top}" data-crs-c="top"></label>
                <h4>${esc(T('Compter'))}</h4>${radios('calc', c.calc, CALC, uid)}${c.calc === 'avg' ? `<label>${esc(T('Sur combien d’années'))}<input type="number" min="2" max="200" value="${c.window}" data-crs-c="window"></label>` : ''}${c.calc === 'per100' && S.some(x => !x.pop && !x.popOf) ? `<p class="ui-hint">${esc(T('Dis la population de chaque donnée avec ⚙️ : un nombre, ou une autre donnée de la course.'))}</p>` : ''}
                <h4>${esc(T('Quand il manque des années'))}</h4>${radios('gap', c.gap, GAP, uid)}
                <details class="h-crs-adv" data-crs-adv${st.adv ? ' open' : ''}><summary>⚙️ ${esc(T('Réglages avancés'))}</summary>
                    ${s.kind === 'bubblemove' ? '' : `<label>${esc(T('Ordre'))}<select data-crs-c="order">${opt([['rank', T('Du plus grand au plus petit : on se dépasse')], ['fixed', T('Toujours à la même place')]], c.order)}</select></label>`}
                    <div class="h-crs-row"><label>${esc(T('Commencer en'))}<input type="text" inputmode="numeric" size="6" data-crs-c="from" value="${esc(c.from ?? '')}"></label><label>${esc(T('Finir en'))}<input type="text" inputmode="numeric" size="6" data-crs-c="to" value="${esc(c.to ?? '')}"></label></div>
                    ${S.length > 1 && s.kind !== 'bubblemove' ? `<label class="ui-toggle"><input type="checkbox" data-crs-c="merge"${c.merge ? ' checked' : ''}><i></i>${esc(T('Additionner les mêmes noms de plusieurs données'))}</label><label class="ui-toggle"><input type="checkbox" data-crs-c="colorBy"${c.colorBy === 'src' ? ' checked' : ''}><i></i>${esc(T('Une couleur par donnée'))}</label>` : ''}
                    ${smp ? '' : `<h5>${esc(T('Couleur et image de chaque nom'))}</h5>${namesHtml(s)}`}</details>
                ${S.some(x => !isStatic(x)) ? `<label class="ui-toggle"><input type="checkbox" data-crs-live${s.o.course.live !== false ? ' checked' : ''}><i></i>${esc(T('Tenir à jour'))}</label><p class="ui-hint">${esc(T('Les chiffres sont relus à chaque ouverture. Sans cela, ils restent tels qu’aujourd’hui.'))}</p>` : ''}`}`;
            st.seen = S0(s); wire(s); pane.scrollTop = y0; if (at !== null) { const i = box.querySelector('[data-crs-find]'); i?.focus(); try { i?.setSelectionRange(at, at); } catch (_) { /* rien */ } } reading(work.runs[work.runs.length - 1]);
        }
        /** les pièces communes de l'app dans la page qu'on vient d'écrire */
        function wire(s) {
            if (ro) return; const src = sourcesOf(s).find(x => x.id === st.open), dg = box.querySelector('[data-crs-dgo] [data-dgo-box]');
            if (dg && src) { let t = 0; const onChange = () => { clearTimeout(t); t = setTimeout(() => { if (!dg.isConnected || (DGO().check && !DGO().check(dg))) return; const q = DGO().read(dg), n = cur(), x = sourcesOf(n).find(y => y.id === src.id); if (!x) return; const keep = x.recipe?.step; const d = DGO().DEF, r = {}; Object.keys(q).forEach(k => { if (JSON.stringify(q[k]) !== JSON.stringify(d[k]) || k === 'what' || k === 'by') r[k] = q[k]; }); if (keep) r.step = keep; x.recipe = r; api.setSpec(n); refresh(src.id); }, 250); }; DGO().bind?.(dg, {cfg: treeCfg(), onChange}); }
            const pk = box.querySelector('[data-crs-picker]:not([hidden])'); if (pk && src) picker(pk, src.id, src.recipe?.cfg?.list);
            const cf = (ph, value, on) => { const F = UI().colorField; if (!F) return; const f = F({value: /^#[0-9a-f]{6}$/i.test(value) ? value : '#4e79a7', compact: true}), inp = f.input || f.querySelector('input'); ph.replaceWith(f); inp?.addEventListener('change', () => on(inp.value)); };
            box.querySelectorAll('[data-crs-col]').forEach(ph => { const id = ph.closest('[data-crs-src]').dataset.crsSrc; cf(ph, ph.dataset.crsCol, v => { const n = cur(); sourcesOf(n).find(x => x.id === id).color = v; save(n, {quiet: true}); }); });
            box.querySelectorAll('[data-crs-ncol]').forEach(ph => { const name = ph.closest('[data-crs-name]').dataset.crsName; cf(ph, ph.dataset.crsNcol, v => { const n = cur(); n.o.course.cols = {...obj(n.o.course.cols), [name]: v}; save(n, {quiet: true}); }); });
        }
        function picker(el, id, selected) { if (!ext.dataListPicker) { el.textContent = T('Les listes de données ne sont pas chargées.'); return; } ext.dataListPicker(el, {compact: true, onlyInstalled: true, filter: DD()?.eligible || (() => true), selected, onPick: d => { const n = cur(), x = sourcesOf(n).find(y => y.id === id); if (!x) return; x.recipe = {cfg: {list: d.id, km: DD()?.kmFor?.(d)}, key: '', agg: 'n'}; x.dateField = ''; delete x.endField; x.meta = {}; x.named = 0; x.label = T(d.label); put(n, id, []); api.setSpec(n); st.busy.add(id); paint(); refresh(id); }}); }
        /** ajouter : l'exemple s'en va, la nouvelle donnée s'ouvre */
        function add(src, rows = []) { const before = clone(api.spec()), s = adopt(api.spec(), true); if (sourcesOf(s).length >= MAX_SRC) return toast(T('{n} données au plus dans une course : retires-en une pour en ajouter une autre.', {n: nf(MAX_SRC)}), 'error'), ''; const id = newId(s); s.o.course.sources.push({id, label: '', dateField: '', recipe: {}, meta: {}, ...src}); put(s, id, rows); st.open = id; st.add = false; save(s); undoable(T('Donnée ajoutée à la course.'), before); return id; }
        const takeCells = (cells, id) => { const r = X.fromCells(cells); if (!r.rows.length) { st.err[id] = r.why; status(id); return; } const n = cur(), x = sourcesOf(n).find(y => y.id === id); x.meta = {...(r.meta || {}), unit: x.meta?.unit || '', source: x.label}; delete st.err[id]; delete st.draft[id]; put(n, id, r.rows); save(n); };
        async function ask(id, q) { st.busy.add(id); status(id); try { const u = await DD().understand(q); if (!u.cfg.list) throw new Error(T('Je n’ai pas trouvé de liste pour cette question.')); const n = cur(), x = sourcesOf(n).find(y => y.id === id); x.recipe = {ask: q, cfg: u.cfg, key: '', agg: 'n'}; x.dateField = ''; if (!x.named) x.label = q.slice(0, 120), x.named = 1; api.setSpec(n); await refresh(id); } catch (e) { st.busy.delete(id); st.err[id] = e.message || String(e); status(id); } }
        /** une seule barre : son nom, sa couleur et son image suivent le nom de la donnée */
        const renameBar = (n, id, to) => { let old = ''; (n.rows || []).forEach(r => { if (r.src === id && !r.rest) { old = r.name; r.name = to; } }); if (!old || old === to) return; ['cols', 'imgs'].forEach(k => { const m = n.o.course[k]; if (m && typeof m === 'object' && old in m) { m[to] = m[old]; delete m[old]; } }); };
        const setSrc = (id, fn, again = true) => { const n = cur(), x = sourcesOf(n).find(y => y.id === id); if (!x) return; fn(x, n); if (again) { api.setSpec(n); refresh(id); } else save(n); };

        box.addEventListener('click', async e => {
            const b = e.target.closest('button'), has = k => b.hasAttribute('data-crs-' + k); if (!b) return;
            if (has('more')) { st.n = (st.n || PAGE) + PAGE; return paintList(); }
            if (has('bad')) { st.bad = !st.bad; st.n = 0; return paint(); }
            if (ro) return; const d = b.dataset, id = b.closest('[data-crs-src]')?.dataset.crsSrc;
            if (has('add')) { st.add = true; return paint(); }
            if (d.crsNew) { const k = d.crsNew, map = api.spec().kind === 'coursemap';
                if (k === 'tree') { const i = add({type: 'tree', recipe: {what: 'births', by: map ? 'commune' : 'last_name'}, label: T('Naissances')}); return i && refresh(i); }
                if (k === 'list') return add({type: 'list', label: T('Une liste')}); if (k === 'ask') return add({type: 'ask', label: T('Une question')});
                if (k === 'table' || k === 'hand') return add({type: 'table', label: T(k === 'hand' ? 'Mes chiffres' : 'Tableau collé'), named: 1});
                if (k === 'sheet') return sheet(''); if (k === 'diagram') return diagram(''); return; }
            if (has('open')) { st.open = st.open === id ? '' : id; return paint(); }
            if (has('del')) { const before = clone(api.spec()), s = cur(); s.o.course.sources = sourcesOf(s).filter(x => x.id !== id); sourcesOf(s).forEach(x => { if (x.popOf === id) delete x.popOf; }); Object.entries(obj(s.o.course.axes)).forEach(([k, v]) => { if (v === id) delete s.o.course.axes[k]; }); put(s, '', null); save(s); return undoable(T('Donnée retirée de la course.'), before); }
            if (has('first')) { const s = cur(), S = sourcesOf(s), i = S.findIndex(x => x.id === id); if (i > 0) { S.unshift(S.splice(i, 1)[0]); put(s, '', null); save(s); } return; }
            if (has('up')) { const s = cur(), S = sourcesOf(s), i = S.findIndex(x => x.id === id); if (i > 0) { [S[i - 1], S[i]] = [S[i], S[i - 1]]; put(s, '', null); save(s); } return; }
            if (has('relist')) { const p = box.querySelector('[data-crs-picker]'); p.hidden = false; return picker(p, id); }
            if (has('askgo')) { const q = box.querySelector('[data-crs-ask]').value.trim(); return q && ask(id, q); }
            if (has('pickdg')) return diagram(id); if (has('picksheet')) return sheet(id);
            if (has('textok')) return takeCells(DI().parseTable?.(box.querySelector('[data-crs-text]').value) || [], id);
            const nm = b.closest('[data-crs-name]')?.dataset.crsName;
            if (has('img')) { const u = await ext.barShapes.pick(); return u && image(nm, u); }
            if (has('imgdel')) { const s = cur(); delete s.o.course.imgs[nm]; return save(s); }
            if (has('hide')) { const h = nm, before = clone(api.spec()); setC({hide: [...(cur().o.course.hide || []), h]}); return undoable(T('{n} n’est plus montré.', {n: h}), before); }
            if (d.crsUnhide !== undefined) return setC({hide: (cur().o.course.hide || []).filter(x => x !== d.crsUnhide)});
            // les pastilles d'une liste (période, rayon, filtres) : les mêmes que « Partir des données »
            const src = id && sourcesOf(cur()).find(x => x.id === id), cfg = obj(src?.recipe?.cfg); if (!src) return;
            if (d.dgdX !== undefined) return setSrc(id, x => { const c = x.recipe.cfg, k = d.dgdX; if (k === 'period') { c.from = ''; c.to = ''; } else if (k.startsWith('f:')) c.filt = (c.filt || []).filter(f => f.key !== k.slice(2)); else delete c[k]; });
            if (d.dgdOn) return setSrc(id, x => { x.recipe.cfg[d.dgdOn] = true; });
            if (d.dgdKm) { const near = b.closest('[data-dgd-kmfor]')?.dataset.dgdKmfor === 'near', dir = Number(d.dgdKm), S = [1, 2, 5, 10, 15, 20, 30, 50, 75, 100, 150, 200, 300, 500, 1000, 2000], nx = v => (dir > 0 ? S.find(q => q > v) || 2000 : [...S].reverse().find(q => q < v) || 1); return setSrc(id, x => { const c = x.recipe.cfg; if (near && c.near) c.near.km = nx(Number(c.near.km) || 30); else c.km = nx(Number(c.km) || DD().kmFor(listOf(c.list))); }); }
            if (b.hasAttribute('data-dgd-addfilter')) { const h = box.querySelector('[data-dgd-addf]'); h.hidden = false; h.innerHTML = await DD().addFilterHtml(listOf(cfg.list), cfg); return; }
            if (b.hasAttribute('data-dgd-addok')) { const h = box.querySelector('[data-dgd-addf]'), key = h.querySelector('[data-dgd-fkey]')?.value, v = h.querySelector('[data-dgd-fval]')?.value; if (key && v) setSrc(id, x => { x.recipe.cfg.filt = [...(x.recipe.cfg.filt || []).filter(f => f.key !== key), {key, values: [v]}]; }); }
        });
        async function sheet(id) { const r = await ext.chooseSheetRange?.({title: T('Prendre un classeur du Tableur'), link: true}); if (!r || !box.isConnected) return; const label = r.link?.name || T('Classeur');
            if (r.mode === 'link') { if (!id) id = add({type: 'table', label, recipe: {sheet: r.link}}); else setSrc(id, x => { x.recipe = {sheet: r.link}; }, false); return id && refresh(id); }
            const c = X.fromCells(r.cells); if (!c.rows.length) return toast(c.why, 'error'); const meta = {...(c.meta || {}), source: label};
            if (!id) return add({type: 'table', label, meta}, c.rows); const before = clone(api.spec()), n = cur(), x = sourcesOf(n).find(y => y.id === id); if (!x) return; x.recipe = {}; x.meta = {...meta, unit: x.meta?.unit || ''}; if (!x.named) x.label = label; put(n, id, c.rows); save(n); undoable(T('Donnée remplacée.'), before); }
        async function diagram(id) { const n = await ext.pickDiagram?.({title: T('Quel diagramme mettre dans la course ?')}); if (!n || !box.isConnected) return; if (n === Number(api.id?.())) return toast(T('C’est ce diagramme-ci : choisis-en un autre.'), 'error'); const d = await DI().get?.(n); if (!id) id = add({type: 'diagram', recipe: {id: n}, label: d?.name || '', named: 1}); else setSrc(id, x => { x.recipe = {id: n}; x.label = d?.name || x.label; }, false); return id && refresh(id); }
        async function image(name, src) { try { const u = await ext.barShapes.shrink(src), s = cur(); s.o.course.imgs = {...obj(s.o.course.imgs), [name]: u}; save(s); } catch (_) { toast(T('Image illisible.'), 'error'); } }
        /** « Tenir à jour » : remis, tout est relu ; retiré, les chiffres sont écrits dans le diagramme, s'ils y tiennent */
        const relive = async on => {
            const s = cur(); if (!on && JSON.stringify(s.rows).length > 1.4e6) { toast(T('Trop de chiffres pour les garder tels quels : laisse « Tenir à jour », ou retire des données.'), 'error'); return paint(); }
            if (on) { mem.clear(); st.err = {}; } s.o.course.live = on; save(s); if (!on) return;
            sourcesOf(s).forEach(x => { if (!isStatic(x)) st.busy.add(x.id); }); paint(); const out = await resolve(api.spec()); if (!box.isConnected) return; st.busy.clear(); const n = cur(); hydrate(n, out); save(n);
        };
        box.addEventListener('input', e => { const t = e.target, id = t.closest('[data-crs-src]')?.dataset.crsSrc; if (t.hasAttribute('data-crs-text')) st.draft[id] = t.value; if (t.hasAttribute('data-crs-find')) { st.q = t.value; st.n = 0; clearTimeout(st.tq); st.tq = setTimeout(paintList, 150); } if (t.dataset.crsC === 'top') { const o = t.closest('label').querySelector('output'); if (o) o.textContent = t.value; } e.stopPropagation(); });
        box.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('[data-crs-ask]')) { e.preventDefault(); e.stopPropagation(); box.querySelector('[data-crs-askgo]')?.click(); } });
        box.addEventListener('toggle', e => { if (e.target.hasAttribute?.('data-crs-adv')) st.adv = e.target.open; if (e.target.hasAttribute?.('data-crs-fold')) st.fold = !e.target.open; }, true);
        box.addEventListener('change', async e => {
            const t = e.target, d = t.dataset, id = t.closest('[data-crs-src]')?.dataset.crsSrc; if (ro) return; e.stopPropagation();
            if (t.hasAttribute('data-crs-find')) return; if (d.crsSet) return setC({[d.crsSet]: t.value});
            if (d.crsC) { const k = d.crsC, v = t.value.trim(); if (k === 'merge') return setC({merge: t.checked}); if (k === 'colorBy') { const s = cur(); if (t.checked) { const P = R.PALETTES?.vive || ['#4e79a7', '#f28e2b', '#59a14f']; sourcesOf(s).forEach((x, i) => { x.color = x.color || P[i % P.length]; }); } s.o.course.colorBy = t.checked ? 'src' : 'key'; return save(s); }
                if (k === 'from' || k === 'to') { if (v && X.yearOf(v) === null) { t.setCustomValidity(T('Une année, ex. 1789')); return t.reportValidity(); } t.setCustomValidity(''); return setC({[k]: v || undefined}); } return setC({[k]: k === 'top' || k === 'window' ? Number(v) : v}); }
            if (d.crsAxis) { const s = cur(); s.o.course.axes = {...obj(s.o.course.axes), [d.crsAxis]: t.value}; return save(s); }
            if (t.hasAttribute('data-crs-live')) return relive(t.checked);
            if (t.hasAttribute('data-crs-imgfile') && t.files?.[0]) return image(t.closest('[data-crs-name]').dataset.crsName, t.files[0]);
            if (!id) return;
            if (t.hasAttribute('data-crs-label')) return setSrc(id, (x, n) => { const v = t.value.trim(); x.named = v ? 1 : 0; x.label = v || autoLabel(x, x.meta); if (single(x)) renameBar(n, id, x.label); }, false);
            if (d.crsR) { const k = d.crsR, v = t.value; return setSrc(id, x => { if (k === 'date') x.dateField = v; else if (k === 'end') { if (v) x.endField = v; else delete x.endField; } else x.recipe = {...obj(x.recipe), [k]: v}; }); }
            if (t.hasAttribute('data-crs-unit')) return setSrc(id, x => { x.meta = {...obj(x.meta), unit: t.value.trim()}; }, false);
            if (t.hasAttribute('data-crs-pop')) { st.pop = t.value === '=' ? id : ''; return setSrc(id, x => { delete x.pop; delete x.popOf; if (t.value && t.value !== '=') x.popOf = t.value; }, false); }
            if (t.hasAttribute('data-crs-popn')) return setSrc(id, x => { x.pop = Math.max(0, Number(t.value) || 0) || undefined; }, false);
            if (t.hasAttribute('data-crs-csv') && t.files?.[0]) { const f = t.files[0]; return takeCells(DI().parseTable?.((window.LCNDA_SHEET?.decodeBytes ? window.LCNDA_SHEET.decodeBytes(await f.arrayBuffer()).text : await f.text())) || [], id); } // accents des vieux fichiers Excel
            if (d.dgdF) { const v = t.value.trim(); if (v && !/^-?\d{1,4}$/.test(v)) { t.setCustomValidity(T('Une année, ex. 1789')); return t.reportValidity(); } t.setCustomValidity(''); return setSrc(id, x => { x.recipe.cfg[d.dgdF] = v; }); }
            if (d.dgdFkey !== undefined) { const c = obj(sourcesOf(cur()).find(x => x.id === id)?.recipe?.cfg); box.querySelector('[data-dgd-addf]').innerHTML = await DD().addFilterHtml(listOf(c.list), c, t.value); }
        });
        work.on.add(reading); paint();
    }

    /* ═════════ Branché dans « 📊 Partir des données » ═════════ */
    ['coursecols', 'courselines', 'coursering', 'coursemap'].forEach(k => { if (K[k]) K[k].fromApp = {html: () => `<div class="h-dg-app" data-crs-wait>${UI().spinner?.(T('Chargement…')) || ''}</div>`, bind: () => {}}; });
    const wrapMount = () => { const D = DD(); if (!D || D.mount.__course) return; const old = D.mount; D.mount = (pane, api) => {
        const s = api.spec(); if (courseOn(s)) return mountPane(pane, api); old(pane, api);
        if (isKind(s?.kind) && !kiosk()) { const b = document.createElement('div'); b.className = 'h-crs-up'; b.innerHTML = `<p>${esc(T('La nouvelle course mêle plusieurs données, calcule des %, dessine côte à côte et se règle dans 🎢 Mouvement.'))}</p>${btn('data-crs-upgrade', esc(T('✨ Passer à la nouvelle course')), 'small')}`; pane.prepend(b);
            b.querySelector('button').addEventListener('click', () => { const before = clone(api.spec()); api.setSpec((ext.courseMouvement?.upgrade || upgrade)(before)); api.goTab('app'); A().undoToast?.(T('✨ Nouvelle course : tes chiffres n’ont pas changé.'), {undo: () => { api.setSpec(before); api.goTab('app'); }}); }); } }; D.mount.__course = true; };
    wrapMount(); if (!DD()) document.addEventListener('DOMContentLoaded', wrapMount, {once: true});

    Object.assign(X, {resolve, hydrate, slim, refill, upgrade});
    ext.courseData = {compute, toMotion, openMotion, mountPane, adopt, put, autoTitle, single, datesOf, groupsOf, guess, isSample, slim, rowsText, trim, inTurn, MAX_PTS, forget: () => mem.clear()};
})();
