/* LCNDA — 🗂 Cartes séparées : le SOCLE (rangement des données, lignes, classeur, réglages communs ou propres).
 *  Maquette validée : docs/design/cartes-separees-qgis.html (fonctions 1 à 8). Écrans : heritage-cartes-separees-ui.js.
 *  Serveur : lib/cartes_separees.php (tables csep_*). Moteur de dessin : heritage-carte-libre.js. Essai : tests/test-cartes-separees.js.
 *
 *  ┌─ POUR LES AUTRES MODULES (API stable) : window.LCNDA_EXT.cartesSep ────────────────────────────────────────────────────────┐
 *  │ RIEN NE CHANGE EN MÉMOIRE : dans l'outil, un calque de données garde L.data = FeatureCollection, comme avant ; tool.spec(),    │
 *  │ tool.set(spec) et tool.dataOf(lid) marchent comme avant. Le rangement à part se fait seulement à l'enregistrement (on n'envoie │
 *  │ que les lignes changées) et à l'ouverture. En plus :                                                                           │
 *  │   · chaque entité a un numéro stable f.rid (à garder quand on transforme une entité ; perdu = retrouvée par son contenu,       │
 *  │     sinon elle compte comme une nouvelle ligne) ; f.ref = 'e:12' / 'c:7' : ligne venue de l'arbre, lecture seule ici ;          │
 *  │   · L.store = {set, map, fc} : où ses lignes sont rangées (posé par le socle, ne pas y toucher). Une Spec lue dans la liste    │
 *  │     des diagrammes a L.store sans L.data : passer par render() / collect() / hydrate(), qui chargent les lignes.               │
 *  │ `tool` = la poignée de CL.open() (ou CL.current()). `lid` = le numéro du calque.                                               │
 *  │                                                                                                                              │
 *  │ LIGNES (synchrone, une seule étape ↶ par appel)                                                                               │
 *  │   layers(tool) → [{id, name, type, kind: 'rows'|'tree'|'live', editable, n, set}]   tree = l'arbre, live = autre source         │
 *  │   rows(tool, lid) → [{rid, ref, ro, props, geometry, i}]                                                                       │
 *  │   setRows(tool, lid, {set: [{rid, props?, geometry?}], add: [{props, geometry}], remove: [rid]}) → {added: [rid], refused: n}   │
 *  │        set.props se fond dans les valeurs d'avant (null = effacer la case) ; une ligne de l'arbre est refusée                  │
 *  │   replaceRows(tool, lid, features)                      toutes les entités d'un coup (les f.rid présents sont gardés)          │
 *  │   refreshRows(tool, lid, features) → {added, changed, removed, kept}   relire le même fichier : corrections à la main gardées      │
 *  │   addTo([idCarte], [calques], {linked}) ; undoAddTo(r)  poser des calques sur d'autres cartes                                    │
 *  │   addLayer(tool, {name, features, type?, style?, fields?, origin?, meta?}) → lid                                               │
 *  │   columns(tool, lid) → [{key, label, type: 'text'|'number'|'year'|'date', …}]   setColumns(tool, lid, colonnes)                  │
 *  │        (gardées dans L.meta.fields ; ajoute librement choices, required, def, min, max… : tout est conservé)                    │
 *  │ CARTES ET CLASSEUR (asynchrone)                                                                                               │
 *  │   info(tool) → {id, rev, book: {id, name, common, maps: [{id, name, position}]} | null}                                        │
 *  │   maps(tool) → [{id, name, current}]        (les cartes du classeur, ou la carte seule)                                         │
 *  │   loadMap(id) → {id, name, rev, spec}       Spec complète (lignes comprises), pour lire une autre carte                          │
 *  │   save(id, name, spec) → id                 enregistre une Spec complète sans l'ouvrir (id = 0 : nouvelle carte)                  │
 *  │   patchMap(id, fn(spec) → spec|void) → {id, before}      changer une carte fermée ; undoPatch(r) la remet                        │
 *  │   hydrate(spec) → spec                      charge les lignes d'une Spec allégée (sur place)                                     │
 *  │   flush(tool) → Promise                     enregistre maintenant ; sync(tool) : prend ce qu'une autre fenêtre a changé          │
 *  │ RÉPARTITION   assign(tool, {map, on, rows: [{lid, rid}|{ref}]}) ; assignment(tool) → {maps, rows: [{key, name, …, on: {[map]: bool}}]}│
 *  │   rules(tool) ; saveRule(tool, {map, test, name}) ; deleteRule(tool, id) ; test = {all: [{k, op, v}]} ; matches(props, test)      │
 *  │ RÉGLAGES      SETTINGS → [{key, label}] ; setting(tool, key) → {own, value, common, inBook} ; setOwn(tool, key, bool)            │
 *  │   Lire la valeur en vigueur : toujours dans la Spec (tool.spec().theme…), elle est déjà à jour. spec.own = [clés propres].       │
 *  │ ÉVÉNEMENTS    on(nom, fn) → arrêter()   noms : 'rows' {tool, lid}, 'saved' {tool, id, rev}, 'loaded' {tool, id}, 'map' {tool, id},   │
 *  │   'assign' {tool}, 'settings' {tool, key}, 'book' {book}, 'conflict' {tool}                                                    │
 *  │ LIMITS = {rows, bytes, rowBytes} : par carte ; au-delà, message clair et rien n'est perdu.                                     │
 *  └──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┘
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const A = () => root.LCNDA_APP || {};
    const T = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? String(v[k]) : m)));
    const CL = () => ext.carteLibre;
    const clone = v => JSON.parse(JSON.stringify(v ?? null));
    const LIMITS = {rows: 200000, bytes: 120 * 1048576, rowBytes: 8 * 1048576, chunk: 2500000};
    const FC = f => ({type: 'FeatureCollection', features: f || []});
    let seq = 0;
    const newRid = () => 'r' + Date.now().toString(36) + (seq++).toString(36) + Math.floor(Math.random() * 1679616).toString(36);
    const get = (op, params = {}) => A().api('cartes_sep', {op, ...params});
    const post = async (op, body = {}) => { const r = await A().api('cartes_sep_write', {}, {method: 'POST', body: {...body, op}}); return r?.result ?? r; };

    /* ═════════ événements ═════════ */
    const subs = {};
    const on = (name, fn) => { (subs[name] = subs[name] || new Set()).add(fn); return () => subs[name].delete(fn); };
    const emit = (name, d) => { (subs[name] || []).forEach(fn => { try { fn(d || {}); } catch (e) { console.error(e); } }); };

    /* ═════════ une entité ↔ le texte rangé ═════════ */
    const hasRows = L => !!L && !L.source && Array.isArray(L.data?.features);
    /** le texte rangé d'une entité : tout sauf son numéro ; une ligne de l'arbre ne garde que son renvoi (le reste se relit dans la base) */
    const packFeature = f => { if (f?.ref) return JSON.stringify({type: 'Feature', ref: String(f.ref)}); if (f && 'rid' in f) { const {rid, ...rest} = f; void rid; return JSON.stringify(rest); } return JSON.stringify(f); };
    const fcExtra = fc => { const {type, features, ...x} = fc || {}; void type; void features; return Object.keys(x).length ? x : null; };
    const unpack = rows => rows.map(r => { const f = typeof r[2] === 'string' ? JSON.parse(r[2]) : r[2]; f.rid = r[0]; return f; });

    /** ce qui a changé entre la dernière version rangée (base : Map rid → {s, p}) et les entités d'aujourd'hui.
     *  Pose les f.rid manquants (retrouvés par le contenu, sinon neufs). → {up: [[rid, pos, texte]], pos: [[rid, pos]], del: [rid], now: Map} */
    function diffRows(features, base = new Map()) {
        const used = new Set(), strs = new Array(features.length), left = new Map(), miss = [];
        features.forEach((f, i) => { strs[i] = packFeature(f); const id = f.rid; if (id && !used.has(id)) used.add(id); else miss.push(i); });
        if (miss.length) {
            base.forEach((b, rid) => { if (!used.has(rid)) { const a = left.get(b.s); if (a) a.push(rid); else left.set(b.s, [rid]); } });
            for (const i of miss) { const a = left.get(strs[i]); const rid = a?.length ? a.shift() : newRid(); features[i].rid = rid; used.add(rid); }
        }
        // les places : celles d'avant si l'ordre n'a pas bougé, les nouvelles entre leurs voisines ; sinon tout est renuméroté
        const n = features.length, pos = new Array(n).fill(null); let last = -Infinity, ordered = true;
        features.forEach((f, i) => { const b = base.get(f.rid); if (b) { if (b.p <= last) ordered = false; pos[i] = b.p; last = b.p; } });
        if (ordered) {
            for (let i = 0; i < n;) { if (pos[i] != null) { i++; continue; } let j = i; while (j < n && pos[j] == null) j++;
                const lo = i ? pos[i - 1] : null, hi = j < n ? pos[j] : null, k = j - i;
                for (let m = 0; m < k; m++) pos[i + m] = lo == null && hi == null ? (m + 1) * 1024 : hi == null ? lo + (m + 1) * 1024 : lo == null ? hi - (k - m) * 1024 : lo + (hi - lo) * (m + 1) / (k + 1);
                if (lo != null && hi != null && (hi - lo) / (k + 1) < 1e-6) { ordered = false; break; } i = j; }
        }
        if (!ordered) for (let i = 0; i < n; i++) pos[i] = (i + 1) * 1024;
        const up = [], mv = [], now = new Map();
        features.forEach((f, i) => { const b = base.get(f.rid); now.set(f.rid, {s: strs[i], p: pos[i]}); if (!b || b.s !== strs[i]) up.push([f.rid, pos[i], strs[i]]); else if (b.p !== pos[i]) mv.push([f.rid, pos[i]]); });
        const del = []; base.forEach((_, rid) => { if (!now.has(rid)) del.push(rid); });
        return {up, pos: mv, del, now};
    }

    /** la Spec sans ses lignes, et la liste des jeux de lignes à ranger : {spec, parts: [{lid, slot, key, set, name, fc, origin}]} */
    function split(spec, mapId = 0) {
        const parts = [], seen = new Set(), light = {...spec}; delete light.__cl;
        const take = (lid, slot, fc, st, L) => {
            let set = Number(st?.set) || 0; if (seen.has(set) || (set && Number(st.map || 0) !== Number(mapId || 0))) set = 0; if (set) seen.add(set);
            const key = `${slot}:${lid}`, x = fcExtra(fc); parts.push({lid, slot, key, set, fc, name: String(L?.name || '').slice(0, 120), origin: L?.meta?.origin || ''});
            return {set: set || `new:${key}`, map: mapId || 0, ...(x ? {fc: x} : {})};
        };
        light.layers = (spec.layers || []).map(L => {
            if (hasRows(L)) { const {data, store, ...rest} = L; return {...rest, store: take(L.id, 'data', data, store, L)}; }
            if (L.source && (L.data || L.store)) { const {data, store, ...rest} = L; void data; void store; return rest; }
            return L; });
        if (spec.frozen && typeof spec.frozen === 'object') {
            const st = {...(spec.frozen.store || {})}, rest = {}, ids = new Set((spec.layers || []).map(L => L.id));
            Object.entries(spec.frozen.data || {}).forEach(([lid, fc]) => { if (Array.isArray(fc?.features) && (ids.has(lid) || !spec.layers)) st[lid] = take(lid, 'frozen', fc, st[lid], (spec.layers || []).find(L => L.id === lid)); else if (ids.has(lid)) rest[lid] = fc; });
            light.frozen = {...spec.frozen, data: rest}; if (Object.keys(st).length) light.frozen.store = st;
        }
        light.o = light.o || {};
        return {spec: light, parts};
    }
    const loose = spec => (spec?.layers || []).some(L => L?.store && !L.data) || Object.keys(spec?.frozen?.store || {}).some(k => !spec.frozen.data?.[k]);

    /* ═════════ lire les lignes ═════════ */
    const cache = new Map(); // « jeu|carte » → {t, p: Promise<{fc, base}>, v}
    const forget = () => cache.clear();
    async function fetchRows(set, map) {
        const all = []; let after = '', rev = 0;
        for (;;) { const r = await get('rows', {set, map, after}); all.push(...(r.rows || [])); rev = Math.max(rev, Number(r.rev) || 0); if (!r.next) break; after = r.next; }
        return {rows: all, rev};
    }
    function readStore(st, {fresh = false} = {}) {
        const k = `${st.set}|${st.map || 0}`, hit = cache.get(k);
        if (hit && !fresh && Date.now() - hit.t < 15000) return hit.p;
        const e = {t: Date.now(), v: hit?.v || null}; e.p = fetchRows(st.set, st.map || 0).then(({rows}) => (e.v = rows)); e.p.catch(() => { if (cache.get(k) === e) cache.delete(k); });
        cache.set(k, e); if (cache.size > 200) cache.delete(cache.keys().next().value); return e.p;
    }
    const fcOf = (rows, st) => ({...FC(unpack(rows)), ...(st.fc || {})});
    /** les lignes déjà en mémoire (dessin immédiat), sinon null et on les demande */
    function storeSync(st) { if (!st?.set || !Number(st.set)) return FC([]); const hit = cache.get(`${st.set}|${st.map || 0}`); if (hit?.v) { if (!hit.fc) hit.fc = fcOf(hit.v, st); return hit.fc; } readStore(st).catch(() => {}); return null; }
    const storeLoad = async st => (Number(st?.set) ? fcOf(await readStore(st), st) : FC([]));
    async function hydrate(spec, {fresh = false, sets = null} = {}) {
        if (!spec || !loose(spec)) return spec;
        const one = async (st, put) => { if (!Number(st.set)) return put(FC([])); const rows = await readStore(st, {fresh}); if (sets) sets.set(Number(st.set), baseOf(rows)); put(fcOf(rows, st)); };
        const jobs = (spec.layers || []).filter(L => L?.store && !L.data).map(L => one(L.store, fc => { L.data = fc; }));
        Object.entries(spec.frozen?.store || {}).forEach(([lid, st]) => { spec.frozen.data = spec.frozen.data || {}; if (!spec.frozen.data[lid]) jobs.push(one(st, fc => { spec.frozen.data[lid] = fc; })); });
        await Promise.all(jobs); return spec;
    }
    const baseOf = rows => { const m = new Map(); rows.forEach(r => { let s = r[2]; if (typeof s === 'string' && s.includes('"ref"')) { const f = JSON.parse(s); if (f.ref) s = packFeature(f); } m.set(r[0], {s, p: r[1]}); }); return m; };

    /* ═════════ enregistrer (seulement ce qui a changé) ═════════ */
    const freshSync = (id = 0) => ({id, rev: 0, light: null, sets: new Map(), book: null, state: null});
    const sizeText = b => (b / 1048576).toLocaleString('fr-FR', {maximumFractionDigits: 1});
    /** range une Spec complète. sync = ce qu'on sait du serveur (créé par load() ou freshSync()). Pose L.store et f.rid sur `spec`. */
    async function store(spec, sync, {name = '', force = false} = {}) {
        const {spec: light, parts} = split(spec, sync.id), body = {id: sync.id, base: sync.rev, name, force: force ? 1 : 0}, next = new Map(); let count = 0, bytes = 0;
        const out = parts.map(p => { const d = diffRows(p.fc.features, p.set ? sync.sets.get(p.set) || new Map() : new Map()); next.set(p.key, d.now);
            d.now.forEach(r => { bytes += r.s.length; if (r.s.length > LIMITS.rowBytes) throw new Error(T('Une forme est trop détaillée ({n} Mo) : simplifie-la d’abord (🧰 Outils).', {n: sizeText(r.s.length)})); }); count += d.now.size;
            return {set: p.set || `new:${p.key}`, slot: p.slot, name: p.name, up: d.up, pos: d.pos, del: d.del, fresh: !p.set}; });
        if (count > LIMITS.rows) throw new Error(T('Cette carte a {n} lignes, c’est plus que la limite ({m}) : partage-la en plusieurs cartes d’un classeur. Rien n’est perdu, mais elle n’est plus enregistrée tant qu’elle dépasse.', {n: count.toLocaleString('fr-FR'), m: LIMITS.rows.toLocaleString('fr-FR')}));
        if (bytes > LIMITS.bytes) throw new Error(T('Cette carte pèse {n} Mo, c’est plus que la limite ({m} Mo) : simplifie les formes ou partage-la en plusieurs cartes d’un classeur. Rien n’est perdu, mais elle n’est plus enregistrée tant qu’elle dépasse.', {n: sizeText(bytes), m: sizeText(LIMITS.bytes)}));
        const lightJson = JSON.stringify(light); if (lightJson !== sync.light || force) body.spec_json = lightJson;
        body.sets = out.filter(s => s.fresh || s.up.length || s.pos.length || s.del.length);
        // de grosses données : en morceaux, gardés à part jusqu'au dernier (tout ou rien)
        if (body.sets.reduce((n, s) => n + s.up.reduce((m, r) => m + r[2].length, 0), 0) > LIMITS.chunk) {
            const token = 't' + newRid(); let part = [], size = 0, no = 0; const send = async () => { if (part.length) await post('stage', {token, seq: no++, sets: part}); part = []; size = 0; };
            for (const s of body.sets) { let cur = null; for (const r of s.up) { if (!cur) { cur = {set: s.set, up: []}; part.push(cur); } cur.up.push(r); size += r[2].length; if (size > LIMITS.chunk) { await send(); cur = null; } } s.up = []; }
            await send(); body.token = token;
        }
        const r = await post('save', body), was = sync.id; sync.id = Number(r.id) || sync.id;
        const idOf = p => p.set || Number(r.sets?.[`new:${p.key}`]) || 0, L0 = new Map((spec.layers || []).map(L => [L.id, L]));
        parts.forEach(p => { const st = {set: idOf(p), map: sync.id}, x = fcExtra(p.fc); if (x) st.fc = x; if (p.slot === 'data') { const L = L0.get(p.lid); if (L) L.store = st; } else (spec.frozen.store = spec.frozen.store || {})[p.lid] = st; sync.sets.set(st.set, next.get(p.key)); });
        sync.light = JSON.stringify(split(spec, sync.id).spec); sync.stale = !!r.stale; if (!r.stale) sync.rev = Number(r.rev) || sync.rev; else sync.after = Number(r.rev) || 0;
        if (r.common && sync.book) sync.book.common = r.common; sync.followed = Number(r.followed) || 0;
        forget();
        if (r.converted) await verify(spec, sync);
        announce(sync.id); return {id: sync.id, created: !was, followed: sync.followed, stale: sync.stale};
    }
    /** après une première mise en ordre (carte d'avant) : on relit tout ; identique → l'ancienne copie peut partir, sinon la carte d'avant est remise */
    async function verify(spec, sync) {
        const {parts} = split(spec, sync.id); let ok = true;
        for (const p of parts) { const {rows} = await fetchRows(p.set, sync.id), mine = p.fc.features; if (rows.length !== mine.length || rows.some((r, i) => r[0] !== mine[i].rid || (mine[i].ref ? false : r[2] !== packFeature(mine[i])))) { ok = false; break; } }
        if (ok) { await post('checked', {id: sync.id}); return true; }
        await post('rollback', {id: sync.id}); sync.rev = 0; sync.light = null; sync.sets = new Map(); (spec.layers || []).forEach(L => { delete L.store; }); if (spec.frozen) delete spec.frozen.store; forget();
        throw new Error(T('Le rangement relu n’était pas identique : la carte d’avant a été remise, rien n’est perdu. Réessaie.'));
    }

    /* ═════════ ouvrir ═════════ */
    async function load(id) {
        const r = await get('map', {id}); const spec = JSON.parse(r.spec_json || '{}'), sync = freshSync(Number(id)); sync.rev = Number(r.rev) || 0; sync.book = r.book || null; sync.unchecked = !!r.unchecked;
        await hydrate(spec, {fresh: true, sets: sync.sets}); sync.light = r.stored ? JSON.stringify(split(CL()?.normalize ? CL().normalize(spec) : spec, sync.id).spec) : null;
        return {id: Number(id), name: r.name || '', rev: sync.rev, spec, sync};
    }
    async function loadMap(id) { const m = await load(id); if (CL()?.normalize) m.spec = CL().normalize(m.spec); return {id: m.id, name: m.name, rev: m.rev, spec: m.spec, sync: m.sync}; }
    async function patchMap(id, fn) { const m = await loadMap(id), before = clone(m.spec), r = fn(m.spec), spec = r && typeof r === 'object' ? r : m.spec; await store(spec, m.sync, {name: m.name}); return {id: m.id, before, name: m.name}; }
    /** enregistre une Spec complète sans l'ouvrir (id = 0 : nouvelle carte) → id */
    async function save(id, name, spec) { const s = id ? (await load(id)).sync : freshSync(0); return (await store(spec, s, {name})).id; }
    async function undoPatch(r) { const m = await loadMap(r.id); await store(r.before, m.sync, {name: r.name}); return {id: r.id}; }

    /* ═════════ fusionner deux versions (deux fenêtres) ═════════ */
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
    const byId = a => Array.isArray(a) && a.length && a.every(x => isObj(x) && x.id != null);
    /** base, la mienne, la leur → la réunion ; clash.push(chemin) quand les deux ont changé la même chose autrement (la mienne reste) */
    function merge3(b, m, t, path = '', clash = []) {
        if (same(m, t) || same(b, t)) return m; if (same(b, m)) return t;
        if (isObj(m) && isObj(t)) { const out = {}; new Set([...Object.keys(m), ...Object.keys(t)]).forEach(k => { const bv = isObj(b) ? b[k] : undefined, v = merge3(bv, m[k], t[k], path ? `${path}.${k}` : k, clash); if (v !== undefined) out[k] = v; }); return out; }
        if ((byId(m) || byId(t)) && Array.isArray(m) && Array.isArray(t)) { const B = new Map((Array.isArray(b) ? b : []).map(x => [x.id, x])), M = new Map(m.map(x => [x.id, x])), Th = new Map(t.map(x => [x.id, x])), out = [];
            m.forEach(x => { const th = Th.get(x.id); if (th) out.push(merge3(B.get(x.id), x, th, `${path}.${x.id}`, clash)); else if (!B.has(x.id)) out.push(x); else if (!same(B.get(x.id), x)) { clash.push(`${path}.${x.id}`); out.push(x); } });
            t.forEach((x, i) => { if (M.has(x.id)) return; if (!B.has(x.id)) out.splice(Math.min(i, out.length), 0, x); else if (!same(B.get(x.id), x)) { clash.push(`${path}.${x.id}`); } }); return out; }
        clash.push(path); return m;
    }

    /* ═════════ l'outil ouvert ═════════ */
    const ctxs = new WeakMap(); // tool → {sync, ready}
    const ctxOf = tool => ctxs.get(tool) || null;
    const uiErr = e => A().toast?.(e.message || String(e), 'error');
    /** appelé par CL.open() : relit la carte (lignes, classeur), sans bloquer l'affichage */
    function attach(tool) {
        const id = tool.id(), c = {sync: freshSync(id), ready: null}; ctxs.set(tool, c);
        c.ready = (async () => {
            if (!id) { if (loose(tool.live())) { await hydrate(tool.live(), {}); tool.filled(); } return; }
            const m = await load(id); c.sync = m.sync;
            if (tool.pristine()) tool.reset(m.spec); else tool.fill(m.spec);
            if (c.sync.unchecked && !tool.ro) { try { await verify(tool.live(), c.sync); } catch (e) { uiErr(e); } }
            emit('loaded', {tool, id});
        })().catch(e => { c.error = e; uiErr(e); });
        return c.ready;
    }
    /** l'enregistrement de l'outil ; en cas de changement ailleurs : réunit tout seul, ou demande si la même chose a changé des deux côtés */
    async function saveTool(tool, name) {
        const c = ctxOf(tool) || (attach(tool), ctxOf(tool)); await c.ready; if (c.error) throw c.error;
        const live = tool.live(); let r;
        try { r = await store(live, c.sync, {name}); }
        catch (e) {
            if (!e.conflict || !c.sync.id) throw e; emit('conflict', {tool});
            const m = await load(c.sync.id), clash = []; m.spec = CL().normalize(m.spec);
            const merged = mergeSpecs(c.sync, live, m, clash);
            if (clash.length) { const pick = await (A().conflictBox?.({copy: false, hints: [T('L’autre version est gardée comme une carte à part.'), T('La tienne est gardée comme une carte à part.')]}) ?? Promise.resolve(null));
                const nm = name || m.name || T('Carte'); // 🔁 rien ne se perd : la version écartée devient une carte à part
                if (pick === 'overwrite') await post('copy', {id: c.sync.id, name: T('{name} (version remplacée)', {name: nm})});
                if (pick === 'reload') await A().api('save_diagram', {}, {method: 'POST', body: {name: T('{name} (ma version)', {name: nm}), kind: 'cartelibre', spec: tool.live()}});
                if (pick === 'reload') { c.sync = m.sync; tool.reset(m.spec); return {id: m.id}; }
                if (pick !== 'overwrite') { const x = new Error(T('Pas encore enregistrée : la carte a aussi changé dans une autre fenêtre.')); x.asked = true; throw x; } }
            c.sync = m.sync; tool.merge(merged); r = await store(tool.live(), c.sync, {name}); tool.redraw();
        }
        if (r.stale) await sync(tool, {force: true});
        if (r.followed) { A().toast?.(T('Réglage commun changé : {n} autre(s) carte(s) du classeur suivent.', {n: r.followed})); emit('settings', {tool}); }
        emit('saved', {tool, id: r.id, rev: c.sync.rev}); return r;
    }
    /** la mienne + la leur, lignes comprises (f.rid) */
    function mergeSpecs(sync0, mine, their, clash) {
        const strip = s => split(s, sync0.id).spec, b = sync0.light ? JSON.parse(sync0.light) : strip(their.spec), out = merge3(b, clone(strip(mine)), clone(strip(their.spec)), '', clash);
        const TL = new Map((their.spec.layers || []).map(L => [L.id, L])), ML = new Map((mine.layers || []).map(L => [L.id, L]));
        const join = (mf, tf, base, lid) => { if (!mf) return tf; if (!tf) return mf; const B = base || new Map(), Mx = new Map(mf.features.map(f => [f.rid || newRid(), f])), Tx = new Map(tf.features.map(f => [f.rid, f])), fs = [];
            Mx.forEach((f, rid) => { const t = Tx.get(rid), bs = B.get(rid)?.s, ms = packFeature(f); if (!t) { if (bs == null || ms !== bs) { if (bs != null) clash.push(`${lid}.${rid}`); fs.push(f); } return; } const ts = packFeature(t); if (ms !== ts && ms !== bs && ts !== bs) clash.push(`${lid}.${rid}`); fs.push(ms === bs ? t : f); });
            Tx.forEach((t, rid) => { if (!Mx.has(rid) && !B.has(rid)) fs.push(t); }); return {...mf, features: fs}; };
        out.layers.forEach(L => { if (!L.store) return; const m = ML.get(L.id), t = TL.get(L.id); L.data = join(m?.data, t?.data, sync0.sets.get(Number(L.store.set)), L.id) || FC([]); });
        if (out.frozen?.store) { out.frozen.data = out.frozen.data || {}; Object.keys(out.frozen.store).forEach(k => { out.frozen.data[k] = their.spec.frozen?.data?.[k] || mine.frozen?.data?.[k] || FC([]); }); }
        return out;
    }
    /** prend ce qui a changé ailleurs (autre fenêtre, autre carte du classeur) sans toucher à ce qui n'est pas encore enregistré ici */
    async function sync(tool, {force = false} = {}) {
        const c = ctxOf(tool); if (!c) return false; await c.ready; if (!c.sync.id || !tool.el?.isConnected) return false;
        if (!force) { const r = await get('rev', {id: c.sync.id}); if (Number(r.rev) === c.sync.rev && JSON.stringify(r.book || null) === JSON.stringify(c.sync.book || null)) return false; }
        const m = await load(c.sync.id); m.spec = CL().normalize(m.spec); const clash = [], merged = mergeSpecs(c.sync, tool.live(), m, clash);
        if (clash.length) { emit('conflict', {tool}); return false; } // réglé au prochain enregistrement
        c.sync = m.sync; tool.merge(merged); tool.redraw(); emit('loaded', {tool, id: m.id}); return true;
    }
    async function flush(tool) { const c = ctxOf(tool); if (c) await c.ready; if (tool.ro) return tool.id(); return tool.id() && !tool.dirty() ? tool.id() : tool.save(); }
    /* deux fenêtres de l'app sur le même ordinateur : prévenues tout de suite (l'enregistrement reste vérifié par le serveur) */
    let chan = null; const me = newRid();
    try { if (typeof BroadcastChannel !== 'undefined' && typeof document !== 'undefined') { chan = new BroadcastChannel('lcnda-cartes'); chan.onmessage = e => { if (e.data?.from === me) return; forget(); const t = CL()?.current?.(); if (t && !t.ro) sync(t).catch(() => {}); }; } } catch (_) { chan = null; }
    const announce = id => { try { chan?.postMessage({from: me, id}); } catch (_) {} };

    /* ═════════ LIGNES ═════════ */
    const TREE = ['famille', 'clo-genea', 'lieux_famille'];
    /** le renvoi vers l'arbre d'une entité calculée (événement ou recensement) ; '' quand elle en regroupe plusieurs */
    const refOf = f => { if (f?.ref) return String(f.ref); const p = f?.properties || {}; return p.id && p.person_id && p.tag ? `${p.tag === 'CENS' ? 'c' : 'e'}:${Number(p.id)}` : ''; };
    const layerIn = (tool, lid) => tool.live().layers.find(L => L.id === lid) || null;
    const kindOf = L => (hasRows(L) || (L?.store && !L.source) || L?.source === 'inline' ? 'rows' : TREE.includes(L?.source) || (['points', 'heat', 'hex'].includes(L?.type) && !L?.source) ? 'tree' : 'live');
    const layers = tool => tool.live().layers.filter(L => ['source', 'points', 'heat', 'hex'].includes(L.type)).map(L => ({id: L.id, name: L.name || '', type: L.type, kind: kindOf(L), editable: !tool.ro && kindOf(L) === 'rows' && !L.locked, n: tool.dataOf(L.id)?.features?.length || 0, set: Number(L.store?.set) || 0}));
    function rows(tool, lid) {
        const L = layerIn(tool, lid); if (!L) return []; const k = kindOf(L), fs = tool.dataOf(lid)?.features || [];
        return fs.map((f, i) => { if (k === 'rows' && !f.rid) f.rid = newRid(); const ref = k === 'rows' ? f.ref || '' : refOf(f); return {rid: f.rid || ref || `i${i}`, ref, ro: tool.ro || k !== 'rows' || !!f.ref, props: f.properties || {}, geometry: f.geometry || null, i}; });
    }
    /** change les entités d'un calque dans une seule étape ↶ ; le calque de points « donnés » (inline) devient un calque de lignes */
    function replaceRows(tool, lid, features, {meta = null} = {}) {
        if (tool.ro) return false;
        const L0 = layerIn(tool, lid); if (!L0 || kindOf(L0) !== 'rows') return false; const extra = fcExtra(L0.data) || L0.store?.fc || {};
        tool.mutate(s => { const L = s.layers.find(x => x.id === lid); if (L.source === 'inline') { delete L.source; L.params = {}; } L.data = {...FC(features), ...extra}; if (L.meta && 'count' in L.meta) L.meta = {...L.meta, count: features.length}; if (meta) L.meta = {...(L.meta || {}), ...meta}; });
        emit('rows', {tool, lid}); return true;
    }
    /** l'empreinte d'une ligne telle que lue dans son fichier (« remettre à jour » reconnaît ce qui a été corrigé à la main) */
    const sigOf = f => { const s = JSON.stringify([f.geometry || null, f.properties || {}]); let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909); return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36); };
    const GONE = 50000 /* lignes retirées à la main, retenues pour la prochaine remise à jour */, fromFile = L => L?.meta?.origin === 'fichier';
    /** « remettre à jour » : les lignes du fichier d'aujourd'hui prennent la place des anciennes ; corrigées ou ajoutées à la main : gardées ; retirées à la main : ne reviennent pas ;
     *  une ligne changée dans le fichier garde son numéro (donc ses cartes). → {added, changed, removed, kept} */
    function refreshRows(tool, lid, features, {meta = {}} = {}) {
        const L = layerIn(tool, lid), old = tool.dataOf(lid)?.features || [], gone = new Set(L?.meta?.gone || []), left = new Map(), out = [], r = {added: 0, changed: 0, removed: 0, kept: 0}; if (!L || tool.ro) return null;
        const nameKey = f => fold(nameOfRow(f.properties || {})); let fresh = features.filter(f => !gone.has(sigOf(f))); fresh.forEach(f => { const h = sigOf(f), a = left.get(h); if (a) a.push(f); else left.set(h, [f]); });
        const used = new Set(), lost = []; const slots = old.map(f => { if (f.main && !f.was) { r.kept++; return f; } const h = f.was?.h || sigOf(f), a = left.get(h); if (a?.length) { used.add(a.shift()); return f; } const s = {f, name: f.was ? f.was.n : nameKey(f)}; lost.push(s); return s; });
        const rest = new Map(); fresh.forEach(f => { if (used.has(f)) return; const k = nameKey(f), a = rest.get(k); if (a) a.push(f); else rest.set(k, [f]); });
        lost.forEach(s => { const a = s.name ? rest.get(s.name) : null, x = a?.length ? a.shift() : null; if (x) used.add(x); if (s.f.was) { r.kept++; s.out = x ? {...s.f, was: {h: sigOf(x), n: nameKey(x)}} : s.f; } else if (x) { r.changed++; s.out = {...x, rid: s.f.rid}; } else r.removed++; });
        slots.forEach(s => { if (s.type === 'Feature') out.push(s); else if (s.out) out.push(s.out); }); fresh.forEach(f => { if (!used.has(f)) { r.added++; out.push(f); } });
        replaceRows(tool, lid, out, {meta}); return r;
    }
    function setRows(tool, lid, {set = [], add = [], remove = []} = {}) {
        const cur = rows(tool, lid), src = tool.dataOf(lid)?.features || [], S = new Map(set.map(x => [x.rid, x])), R = new Set(remove), out = []; let refused = 0;
        const file = fromFile(layerIn(tool, lid)), gone = file ? [...(layerIn(tool, lid).meta.gone || [])] : null, g0 = gone?.length;
        cur.forEach((r, i) => { const f = src[i]; if (R.has(r.rid)) { if (gone && !f.main) gone.push(f.was?.h || sigOf(f)); return; } const x = S.get(r.rid); if (!x) { out.push(f); return; } if (r.ro) { refused++; out.push(f); return; }
            const props = {...(f.properties || {}), ...(x.props || {})}; Object.keys(x.props || {}).forEach(k => { if (x.props[k] === null || x.props[k] === undefined) delete props[k]; });
            out.push({...f, properties: props, ...(x.geometry !== undefined ? {geometry: x.geometry} : {}), ...(file && !f.was && !f.main ? {was: {h: sigOf(f), n: fold(nameOfRow(f.properties || {}))}} : {})}); });
        const added = add.map(a => { const f = {type: 'Feature', geometry: a.geometry || null, properties: {...(a.props || {})}, rid: newRid(), ...(file ? {main: 1} : {})}; out.push(f); return f.rid; });
        if (gone && gone.length > GONE && gone.length !== g0) A().toast?.(T('Plus de {n} lignes retirées à la main : les plus anciennes pourront revenir en remettant le fichier à jour.', {n: GONE.toLocaleString('fr-FR')}));
        if (!replaceRows(tool, lid, out, gone && gone.length !== g0 ? {meta: {gone: gone.slice(-GONE)}} : {})) return {added: [], refused: set.length + add.length + remove.length};
        return {added, refused};
    }
    function addLayer(tool, {name = '', features = [], type = 'source', style = null, fields = null, origin = '', meta = {}} = {}) {
        if (tool.ro) return ''; const id = 'd' + newRid().slice(1); features.forEach(f => { if (!f.rid) f.rid = newRid(); });
        const L = {id, type, name: String(name).slice(0, 80), visible: true, locked: false, opacity: 1, blend: 'normal', style: style || {role: 'none', strokeWidth: 0, pointSize: 5, shape: 'rond', color: '#055dff', labels: true}, data: FC(features), meta: {...meta, ...(origin ? {origin} : {}), ...(fields ? {fields} : {})}};
        tool.mutate(s => { s.layers.push(L); }); tool.select(id); emit('rows', {tool, lid: id}); return id;
    }
    /** pose des calques sur d'autres cartes. ids : numéros de cartes ; dans un même classeur, les lignes sont les mêmes (sans copie). → [{id, lids}] pour undoAddTo() */
    async function addTo(ids, list, {linked = false} = {}) {
        const out = []; let first = null; if (!ids.length || !list.length) return out;
        for (const id of ids) { if (!first || !linked) { const add = clone(list).map(L => ({...L, id: 'd' + newRid().slice(1)})); await patchMap(id, s => { s.layers.push(...add); }); const o = {id, lids: add.map(L => L.id)}; out.push(o); first = first || o; }
            else { const o = {id, lids: []}; for (const lid of first.lids) o.lids.push((await post('layer_copy', {id: first.id, lid, to: id, linked: 1})).lid); out.push(o); } }
        forget(); ids.forEach(announce); return out;
    }
    const undoAddTo = async list => { for (const x of [...list].reverse()) await patchMap(x.id, s => { s.layers = s.layers.filter(L => !x.lids.includes(L.id)); }); };
    function columns(tool, lid) {
        const L = layerIn(tool, lid); if (!L) return []; const known = Array.isArray(L.meta?.fields) ? L.meta.fields : [], fc = tool.dataOf(lid), O = ext.carteLibreOutils;
        const found = O?.fieldsOf ? O.fieldsOf(fc) : [...new Set((fc?.features || []).slice(0, 500).flatMap(f => Object.keys(f.properties || {})))].filter(k => !k.startsWith('_')).map(k => ({key: k, label: k, type: 'text'}));
        { const F = fc?.features || [], has = new Set([...known, ...found].map(c => c.key)); for (let i = 500; i < F.length; i++) for (const k in F[i].properties || {}) if (!has.has(k) && !k.startsWith('_')) { has.add(k); found.push({key: k, label: k, type: 'text'}); } } // une colonne remplie seulement plus bas compte aussi
        const seen = new Set(known.map(c => c.key)); return [...known.map(c => ({label: c.key, type: 'text', ...c})), ...found.filter(c => !seen.has(c.key))];
    }
    function setColumns(tool, lid, cols) { if (tool.ro) return false; tool.mutate(s => { const L = s.layers.find(x => x.id === lid); if (L) L.meta = {...(L.meta || {}), fields: clone(cols)}; }); emit('rows', {tool, lid}); return true; }

    /* ═════════ règles : { all: [{k, op, v}] } — les mêmes ici et sur le serveur (csep_match) ═════════ */
    const fold = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
    const YEAR = ['_year', 'year', 'annee', 'an', '_date', 'date'], KIND = ['label', 'type', 'quoi', 'kind', 'cat', 'tag'], WHO = ['person', 'name', 'nom', 'family', 'famille'], PLACE = ['place', 'lieu', 'commune', '_zname'];
    const GROUPS = {'@annee': YEAR, '@quoi': KIND, '@qui': WHO, '@lieu': PLACE};
    function valuesOf(props, k) {
        const p = props || {}; if (!GROUPS[k]) return p[k] == null ? [] : [p[k]]; const by = new Map(Object.keys(p).map(x => [fold(x), p[x]])); const v = GROUPS[k].map(x => (x in p ? p[x] : by.get(x))).filter(x => x != null && x !== '');
        if (k === '@annee') { const y = v.map(x => /-?\d{3,4}/.exec(String(x))?.[0]).find(Boolean); return y ? [Number(y)] : []; } return v;
    }
    function matches(props, test) {
        const list = test?.all || []; if (!list.length) return false;
        return list.every(({k, op, v}) => { const vals = valuesOf(props, k), q = fold(v), n = Number(String(v ?? '').replace(',', '.')); if (op === 'empty') return !vals.some(x => fold(x) !== ''); if (op === 'notempty') return vals.some(x => fold(x) !== '');
            return op === 'ne' ? vals.every(x => fold(x) !== q) : vals.some(x => { const m = Number(String(x).replace(',', '.')); return op === 'eq' ? fold(x) === q : op === 'has' ? q !== '' && fold(x).includes(q) : !Number.isFinite(m) || !Number.isFinite(n) || String(v ?? '').trim() === '' ? false : op === 'lt' ? m < n : op === 'le' ? m <= n : op === 'gt' ? m > n : op === 'ge' ? m >= n : false; }); });
    }
    /** crochet du dessin : lignes de l'arbre décochées (L.off) et couches suivant une règle (L.rule) */
    function treeFilter(fc, L) { const off = Array.isArray(L.off) && L.off.length ? new Set(L.off) : null; if (!off && !L.rule) return fc; return {...fc, features: fc.features.filter(f => !(off && off.has(refOf(f))) && (!L.rule || matches(f.properties, L.rule)))}; }

    /* ═════════ classeur, répartition ═════════ */
    const info = tool => { const s = ctxOf(tool)?.sync; return {id: s?.id || tool.id() || 0, rev: s?.rev || 0, book: s?.book || null}; };
    const maps = tool => { const i = info(tool); return i.book ? i.book.maps.map(m => ({id: m.id, name: m.name, current: m.id === i.id})) : [{id: i.id, name: tool.name?.() || '', current: true}]; };
    const nameOfRow = p => String(p.name || p.nom || p.person || p.label || p.place || '').slice(0, 160);
    /** toutes les données du classeur : lignes rangées (sans copie) et lignes de l'arbre montrées par chaque carte */
    async function assignment(tool) {
        await flush(tool); const i = info(tool), ids = i.book ? i.book.maps.map(m => m.id) : [i.id], r = await get('sets', {book: i.book?.id || 0, map: i.id}), out = [], refs = new Map();
        for (const s of r.sets || []) { let after = ''; for (;;) { const pg = await get('rows', {set: s.id, map: 0, states: 1, after}); (pg.rows || []).forEach(x => { const f = JSON.parse(x[2]), on = {}; (x[3] || []).forEach(m => { if (ids.includes(m)) on[m] = true; }); const row = {key: f.ref || `${s.id}/${x[0]}`, set: s.id, rid: x[0], ref: f.ref || '', name: nameOfRow(f.properties || {}), props: f.properties || {}, from: s.name, on, dyn: {}}; if (f.ref) { if (refs.has(f.ref)) return; refs.set(f.ref, row); } out.push(row); }); if (!pg.next) break; after = pg.next; } }
        for (const id of ids) { const spec = id === i.id ? tool.live() : (await loadMap(id)).spec; for (const L of spec.layers.filter(x => kindOf(x) === 'tree')) { let fc = null; try { fc = (await CL().collect({...clone({...spec, layers: []}), layers: [clone(L)]}))[L.id]; } catch (_) {} const off = new Set(L.off || []);
            (fc?.features || []).forEach(f => { const ref = refOf(f); if (!ref || (L.rule && !matches(f.properties, L.rule))) return; let row = refs.get(ref); if (!row) { row = {key: ref, set: 0, rid: '', ref, name: nameOfRow(f.properties), props: f.properties, from: T('Mon arbre'), on: {}, dyn: {}}; refs.set(ref, row); out.push(row); } (row.dyn[id] = row.dyn[id] || []).push(L.id); if (!off.has(ref)) row.on[id] = true; }); } }
        return {maps: maps(tool), rows: out};
    }
    /** rows : lignes de assignment(), ou {lid, rid} de la carte ouverte, ou {ref} */
    async function assign(tool, {map, on: yes, rows: list}) {
        await flush(tool); const items = list.map(r => { const L = r.lid ? layerIn(tool, r.lid) : null; return {set: Number(r.set || L?.store?.set) || 0, rid: r.rid || '', ref: r.ref || '', dyn: r.dyn?.[map] || (L && Number(map) === info(tool).id && kindOf(L) === 'tree' ? [L.id] : [])}; });
        let r = null; for (let k = 0; k === 0 || k < items.length; k += 20000) r = await post('assign', {map: Number(map), on: yes ? 1 : 0, items: items.slice(k, k + 20000)}); forget(); announce(map); await sync(tool); emit('assign', {tool}); return r;
    }
    const rules = async tool => { const b = info(tool).book; return b ? (await get('rules', {book: b.id})).rules || [] : []; };
    async function saveRule(tool, {map, test, name = '', tree = true}) { await flush(tool); const r = await post('rule_save', {map: Number(map), test, name, tree: tree ? 1 : 0}); forget(); announce(map); await sync(tool); emit('assign', {tool}); return r; }
    async function deleteRule(tool, id) { const r = await post('rule_delete', {id}); forget(); await sync(tool); emit('assign', {tool}); return r; }

    /* ═════════ réglages : communs au classeur, ou propres à la carte (mêmes chemins que CSEP_SETTINGS, lib/cartes_separees.php) ═════════ */
    const SETTINGS = [
        {key: 'fond', label: 'Fond', paths: ['theme.bg', 'theme.fond', 'theme.fondImage', 'theme.fondOpacity', 'theme.land']},
        {key: 'projection', label: 'Projection', paths: ['view.projection']},
        {key: 'couleurs', label: 'Couleurs', paths: ['preset', 'modified', 'theme.ink', 'theme.water', 'theme.park', 'theme.acc', 'theme.labelColor']},
        {key: 'noms', label: 'Écriture des noms', paths: ['theme.font', 'theme.weight', 'theme.italic', 'theme.caps', 'theme.ls', 'theme.halo', 'theme.overlap']},
        {key: 'legende', label: 'Légende, échelle, nord', paths: ['deco.visible', 'deco.legend.show', 'deco.legend.title', 'deco.scale.show', 'deco.north.show', 'deco.title.show', 'deco.attribution']},
        {key: 'langue', label: 'Langue des noms de villes', paths: ['mapCities.lang']},
        {key: 'taille', label: 'Taille des points', paths: ['@points']},
        {key: 'format', label: 'Format de la carte', paths: ['view.width', 'view.height']},
    ];
    const ptKey = L => (L.type === 'points' ? 'size' : L.type === 'source' && L.style?.pointSize != null ? 'pointSize' : '');
    const pGet = (s, p) => { if (p === '@points') { const L = (s.layers || []).find(ptKey); return L ? L.style[ptKey(L)] ?? null : null; } let o = s; for (const k of p.split('.')) o = o == null ? undefined : o[k]; return o ?? null; };
    const pPut = (s, p, v) => { if (p === '@points') { if (v != null) (s.layers || []).forEach(L => { const k = ptKey(L); if (k) L.style = {...L.style, [k]: v}; }); return; } const ks = p.split('.'), last = ks.pop(); let o = s; for (const k of ks) { if (o[k] == null) { if (v == null || p === 'mapCities.lang') return; o[k] = {}; } o = o[k]; } if (v == null) delete o[last]; else o[last] = v; };
    const readSetting = (spec, key) => { const S = SETTINGS.find(x => x.key === key), o = {}; S?.paths.forEach(p => { o[p] = pGet(spec, p); }); return o; };
    const writeSetting = (spec, key, val) => { SETTINGS.find(x => x.key === key)?.paths.forEach(p => { if (val && p in val) pPut(spec, p, val[p]); }); return spec; };
    function setting(tool, key) { const b = info(tool).book, s = tool.live(), own = !b || (s.own || []).includes(key), value = readSetting(s, key); return {own, value, common: b?.common?.[key] || value, inBook: !!b}; }
    /** « propre à cette carte » garde l'allure d'aujourd'hui ; « revenir au commun » reprend les valeurs communes (une étape ↶) */
    function setOwn(tool, key, own) { const b = info(tool).book; if (!b || tool.ro) return false; tool.mutate(s => { const o = new Set(s.own || []); if (own) o.add(key); else { o.delete(key); if (b.common?.[key]) writeSetting(s, key, b.common[key]); } s.own = [...o]; }); emit('settings', {tool, key}); return true; }

    ext.cartesSep = {LIMITS, SETTINGS, on, emit, layers, rows, setRows, replaceRows, refreshRows, addTo, undoAddTo, addLayer, columns, setColumns, info, maps, load, loadMap, patchMap, undoPatch, hydrate, flush, sync,
        save, assign, assignment, rules, saveRule, deleteRule, matches, valuesOf, setting, setOwn, readSetting, writeSetting, refOf, kindOf, get, post, forget, attach, saveTool, storeSync, storeLoad, loose, ctxOf,
        internals: {diffRows, split, store, freshSync, merge3, mergeSpecs, packFeature, unpack, baseOf, treeFilter, verify, newRid, readStore}};
    const install = () => { if (!CL()?.addHook || install.done) return; install.done = true; CL().addHook('filter', treeFilter); if (typeof document !== 'undefined') CL().onOpen(tool => screens(tool)); };
    // les écrans (onglets, tableur, toutes les données, réglages, imports, côte à côte, copier) : chargés à l'ouverture d'une carte
    const screens = tool => { root.LCNDA_LAZY?.load?.('cartesSeparees').then(ok => { if (ok && tool.el.isConnected) ext.cartesSepUi?.mount(tool); }); };
    install(); if (typeof document !== 'undefined' && !install.done) document.addEventListener('lcnda:carte-libre-ready', install, {once: true});
    if (typeof module !== 'undefined' && module.exports) module.exports = ext.cartesSep;
})();
