/* LCNDA — 🔎 Recherche › « Tout chercher » : le premier onglet de Recherche (maquette-tout-chercher.html, maquette-tout-chercher-complet.html).
 *  Une seule barre pour toute la base. Le langage (lu par le serveur, lib/tout_chercher.php : tc_parse) : des mots = tous ;
 *  "…" l'expression exacte ; ET ; OU ; -mot ou SAUF ; mot* (n'importe quelle fin) ; ( ) pour grouper ; et les critères « clé:valeur »
 *  (métier:meunier, année:1780..1830, autour:"Saint-Flour" 20km, pendant:guerre…). La barre est en couleur, ses fautes soulignées et
 *  dites tout de suite, ses propositions sont la liste standard du menu de choix (app-tout-chercher-barre.js). Sous la barre, une phrase
 *  redit toujours en français ce que la recherche va faire (api tout_chercher_explain, à chaque frappe).
 *  ⚡ Vite : le serveur cherche par un index (FTS5, lib/tout_chercher_index.php) ; ici, chaque partie est demandée à part et montrée dès
 *  qu'elle arrive ; une nouvelle frappe ou « ■ Arrêter » coupe la recherche en cours (AbortController) ; le temps est dit (« ⚡ 0,21 s ») ;
 *  une recherche déjà faite revient de la mémoire tant que les données n'ont pas changé (api tout_chercher_ver).
 *  « ＋ Ajouter un critère » : le volet en onglets et cartes (app-tout-chercher-criteres.js) ; chaque critère est une étiquette ✕ (↶ Annuler).
 *  🧰 Données installées (éteint au départ) : l'index léger des jeux installés (titres, lieux, années) ; chaque résultat ouvre sa liste, ↗ sa source.
 *  « ? Comment chercher » : toute l'aide, en familles → sous-familles → fonctions, avec sa case de recherche (app-tout-chercher-aide.js) ;
 *  chaque exemple se met dans la barre d'un clic.
 *  Les façons de voir (app-tout-chercher-vues.js) : ☰ Liste (groupée par partie, année, nom, lieu, type) · 📅 Frise · 📊 Compter ;
 *  ⚖ Comparer avec…, 🔔 Me prévenir (alertes), 📍 Mettre dans…, 📤 Envoyer vers…, et des essais d'un clic quand rien n'est trouvé.
 *  Résultats rangés par partie (repliables), mots surlignés (<mark>, le texte est TOUJOURS échappé d'abord), triés par
 *  pertinence, date ou nom ; 🧺 tout dans un panier, 📋 faire une liste (Mes listes), 💾 enregistrer cette recherche
 *  (« genealogie-tout-chercher » : aussi dans les « 💾 Réglages enregistrés »), ⤓ exporter. Chaque résultat ouvre son écran.
 *  Consultation (kiosque, invités) : le serveur ne rend ni vivants ni confidentiels ; ici ni 🧺, ni 📋, ni 💾.
 *  API : LCNDA_EXT.toutChercher = {page(token), run(q, o), stop(), highlight(texte, termes)}.   Essais : tests/test-tout-chercher*.js
 */
(() => {
    'use strict';
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const UI = () => window.LCNDA_UI || {};
    const S = () => A().state || {};
    const BAR = () => ext.tcBar;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const fold = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
    const kiosk = () => document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly');
    const toast = (m, k) => A().toast?.(m, k);
    const loc = () => (document.documentElement.lang === 'fr' || !document.documentElement.lang ? 'fr-FR' : document.documentElement.lang);
    const nf = n => Number(n || 0).toLocaleString(loc());
    const secs = ms => (ms / 1000).toLocaleString(loc(), {minimumFractionDigits: 2, maximumFractionDigits: 2});
    const KEY = 'genealogie-tout-chercher'; // {prefs: {accents, phon, word, casse, parts, sort, view, group, countBy, one, helpLv}, saved: [{id, name, q, o, at}], crit: [{id, name, bar, o, at}], alerts: [{id, name, q, o, seen, at}]}
    const VUES = () => ext.tcVues;
    const DEF_PARTS = ['persons', 'sources', 'documents', 'investigations', 'sheets', 'places', 'work'];
    const ORDER = ['persons', 'sources', 'documents', 'investigations', 'sheets', 'places', 'work', 'succession', 'data', 'maps', 'games', 'trash'];
    const PARTS = [['persons', 'Personnes (noms, métiers, notes)'], ['sources', 'Sources et transcriptions'], ['documents', 'Documents et photos (titres, textes lus)'], ['investigations', 'Enquêtes'],
        ['sheets', 'Fiches'], ['places', 'Lieux'], ['work', 'Atelier, Journal, Paniers'], ['succession', 'Successions'], ['data', 'Données installées'],
        ['maps', 'Cartes et diagrammes'], ['games', 'Trésors'], ['trash', 'Corbeille']];
    const PART_NAME = {persons: 'Personnes', sources: 'Sources et transcriptions', documents: 'Documents et photos', investigations: 'Enquêtes', sheets: 'Fiches', places: 'Lieux', work: 'Atelier, Journal, Paniers', succession: 'Successions', data: 'Données', maps: 'Cartes et diagrammes', games: 'Trésors', trash: 'Corbeille'};
    const DANS = {personnes: 'persons', personne: 'persons', sources: 'sources', source: 'sources', transcriptions: 'sources', documents: 'documents', document: 'documents', photos: 'documents',
        enquetes: 'investigations', enquete: 'investigations', fiches: 'sheets', fiche: 'sheets', lieux: 'places', lieu: 'places', atelier: 'work', journal: 'work', paniers: 'work', travail: 'work',
        successions: 'succession', succession: 'succession', donnees: 'data', data: 'data', cartes: 'maps', carte: 'maps', diagrammes: 'maps', tresors: 'games', tresor: 'games', jeux: 'games', corbeille: 'trash'};
    const SHOW = 10; // résultats montrés par partie avant « Voir les autres »
    const readK = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); return v && typeof v === 'object' ? v : {}; } catch (_) { return {}; } };
    const writeK = mut => { if (kiosk()) return; const v = readK(); mut(v); try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (_) {} };
    const blankO = () => ({parts: [...DEF_PARTS], accents: 1, phon: 0, phon_est: 0 /* 🔤 + Europe de l'Est (heritage-idees36-a2.js) */, word: 0, casse: 0, who: {mode: 'all', ref: '', id: 0, gens: 30, from: 1, to: ''}, when: {from: '', to: '', on: 'event', type: 0, days: 0},
        where: {place_id: 0, km: 20, text: ''}, docs: {kind: '', fmt: [], mo: '', px: ''}, state: {src: '', txt: '', photo: ''}, f: {}});
    const clone = o => JSON.parse(JSON.stringify(o));
    function initialO() {
        const o = blankO(), p = readK().prefs || {};
        ['accents', 'phon', 'phon_est', 'word', 'casse'].forEach(k => { if (p[k] != null) o[k] = p[k] ? 1 : 0; });
        if (Array.isArray(p.parts) && p.parts.length) o.parts = p.parts.filter(k => PARTS.some(x => x[0] === k));
        return o;
    }
    const savePrefs = () => writeK(v => { v.prefs = {accents: cur.o.accents, phon: cur.o.phon, phon_est: cur.o.phon_est ? 1 : 0, word: cur.o.word, casse: cur.o.casse, parts: cur.o.parts, sort: cur.sort,
        view: cur.view, group: cur.group, countBy: cur.countBy, one: cur.one ? 1 : 0, helpLv: cur.hs.lv}; });
    const P0 = readK().prefs || {}, pick = (v, ok, d) => (ok.includes(v) ? v : d);
    /** l'état de l'écran (cette séance) */
    const cur = {q: '', o: null, crit: false, help: false, res: null, sort: pick(P0.sort, ['rel', 'date', 'name', 'rand'], 'rel'), closed: new Set(), more: new Set(), choices: null, seq: 0, eseq: 0, say: null,
        ctl: null, loading: null, took: null, stopped: false, cached: false, crs: {tab: 'main', find: '', folded: new Set(), whoMode: '', suggests: []}, bar: null,
        view: pick(P0.view, ['list', 'frise', 'count', 'map', 'tree'], 'list'), group: pick(P0.group, ['part', 'year', 'name', 'place', 'type'], 'part'), countBy: pick(P0.countBy, ['metier', 'place', 'year', 'name', 'type'], 'metier'),
        one: !!P0.one, hs: {q: '', lv: pick(Number(P0.helpLv), [1, 2, 3], 3), open: new Set(['mots'])}, cmp: null, prev: null, alertHits: {}, alertsChecked: false};
    const cache = new Map(); // « q \n o \n partie » → {ver, r} (la mémoire de cette séance)

    /* ═════ ✨ surligner sans jamais faire confiance au texte : échappé morceau par morceau ═════ */
    function regexes(terms) {
        const out = [];
        (terms || []).forEach(t => { try { out.push(new RegExp(String(t.rx || t), 'giu')); } catch (_) {} });
        return out;
    }
    function highlight(text, rxs) {
        const s = String(text ?? '');
        if (!s || !rxs?.length) return esc(s);
        const ranges = [];
        rxs.forEach(r => { r.lastIndex = 0; let m, guard = 0; while ((m = r.exec(s)) && guard++ < 300) { if (!m[0].length) { r.lastIndex++; continue; } ranges.push([m.index, m.index + m[0].length]); } });
        if (!ranges.length) return esc(s);
        ranges.sort((a, b) => a[0] - b[0]);
        const merged = [];
        ranges.forEach(([a, b]) => { const last = merged[merged.length - 1]; if (last && a <= last[1]) last[1] = Math.max(last[1], b); else merged.push([a, b]); });
        let out = '', at = 0;
        merged.forEach(([a, b]) => { out += esc(s.slice(at, a)) + '<mark>' + esc(s.slice(a, b)) + '</mark>'; at = b; });
        return out + esc(s.slice(at));
    }

    /* ═════ les parties en service (la barre « dans: » passe avant le volet) ═════ */
    function partsFor(q, o) {
        const t = BAR()?.tokens(q).filter(x => x.canon === 'dans').pop();
        let ps = t ? [...new Set(fold(t.value).split(/[,+]/).map(w => DANS[w.trim()]).filter(Boolean))] : [];
        if (!ps.length) ps = Array.isArray(o?.parts) && o.parts.length ? o.parts : DEF_PARTS;
        if (kiosk()) ps = ps.filter(p => !['work', 'succession', 'maps', 'games', 'trash'].includes(p));
        return ps.length ? ps : ['persons'];
    }
    const partsNow = () => partsFor(cur.q, cur.o);

    /* ═════ le serveur ═════ */
    const api = (a, q, opt) => A().api(a, ext.tcMon?.wrap ? ext.tcMon.wrap(a, q) : q, opt); // 🔎 « mon » : mes critères (mon:…) partent avec la demande
    // 🔎 « work » : avec:vu-récemment → les fiches vues récemment (genealogie-dashboard-recent-people), envoyées avec la recherche
    const withSeen = o => { if (!BAR()?.hasFlag(cur.q, 'avec', 'vu-recemment')) return o; let ids = []; try { ids = JSON.parse(localStorage.getItem('genealogie-dashboard-recent-people') || '[]').map(x => Number(x?.id)).filter(Boolean).slice(0, 60); } catch (_) {} return {...o, f: {...(o.f || {}), vuids: ids}}; };
    // 👁 avec:jamais-regardé → les personnes de mes recherches enregistrées (cur.rsids, préparées par run : LCNDA_EXT.fichesOuvertes.savedIds)
    const withSaved = o => (cur.rsids && ext.fichesOuvertes?.needSaved?.(cur.q) ? {...o, f: {...(o.f || {}), rsids: cur.rsids}} : o);
    const params = () => ({q: cur.q, o: JSON.stringify(withSaved(withSeen(cur.o)))});
    let explainTimer = 0, searchTimer = 0;
    function scheduleExplain() { clearTimeout(explainTimer); explainTimer = setTimeout(explain, 220); }
    async function explain() {
        const seq = ++cur.eseq;
        let r; try { r = await api('tout_chercher_explain', params()); } catch (e) { return; }
        if (seq !== cur.eseq) return;
        cur.say = r; drawSay(r); drawChips(r.chips || []);
        if (cur.crit && !page$()?.querySelector('[data-tc-crit]')?.contains(document.activeElement)) drawCrit();
    }
    function scheduleSearch() { if (!cur.res) return; clearTimeout(searchTimer); searchTimer = setTimeout(() => run(), 400); }
    /** ■ Arrêter : la recherche en cours s'arrête ; ce qui est arrivé reste */
    function stop(quiet) {
        clearTimeout(searchTimer);
        if (!cur.ctl) return;
        cur.ctl.abort(); cur.ctl = null; cur.seq++;
        if (cur.loading) { cur.took = performance.now() - cur.loading.t0; cur.loading = null; cur.stopped = !quiet; }
        drawStop(); if (cur.res) drawResults();
    }
    function drawStop() { const b = page$()?.querySelector('[data-tc-stop]'); if (b) b.hidden = !cur.loading; }
    const cacheKey = part => `${cur.q}\n${JSON.stringify(cur.o)}\n${ext.tcMon?.sig?.() || ''}${ext.fichesOuvertes?.sig?.(cur.q, vctx) || ''}\n${part}`; // 🔎 « mon » : mes critères changés → à refaire (la partie reste à la fin : refreshSoon) ; 👁 une fiche ouverte depuis : avec:jamais-ouvert est à refaire
    async function run(q, o) {
        const was = cur.last;
        if (q != null) cur.q = String(q);
        if (o) cur.o = {...blankO(), ...clone(o)};
        if (was && (was.q !== cur.q || JSON.stringify(was.o) !== JSON.stringify(cur.o))) cur.prev = was;
        cur.last = {q: cur.q, o: clone(cur.o)}; cur.cmp = null;
        const root = page$(); if (!root) return;
        const input = root.querySelector('[data-tc-form] [name=q]'); if (input && input.value !== cur.q) { input.value = cur.q; cur.bar?.repaint(); }
        const box = root.querySelector('[data-tc-res]');
        if (cur.ctl) cur.ctl.abort();
        const ctl = cur.ctl = new AbortController(), seq = ++cur.seq, t0 = performance.now();
        cur.loading = {t0, left: []}; cur.stopped = false; cur.cached = false; drawStop();
        if (!cur.res) { box.hidden = false; box.innerHTML = UI().spinner ? UI().spinner(T('Recherche dans toute la base…')) : `<p>${esc(T('Recherche dans toute la base…'))}</p>`; }
        const live = () => seq === cur.seq && !!page$();
        // la version des données : une recherche déjà faite revient de la mémoire tant qu'elle ne change pas
        let ver = '';
        try { ver = (await api('tout_chercher_ver', {}, {signal: ctl.signal})).ver || ''; } catch (e) { if (e?.name === 'AbortError' || !live()) return; }
        const parts = ORDER.filter(p => partsNow().includes(p));
        if (parts.includes('data')) await dataFeed().checked.catch(() => {});
        cur.rsids = null; if (ext.fichesOuvertes?.needSaved?.(cur.q) && !kiosk()) { try { cur.rsids = await ext.fichesOuvertes.savedIds(vctx, ver); } catch (_) { cur.rsids = []; } } // 👁 avec:jamais-regardé
        if (!live()) return;
        if (!live()) return;
        cur.loading.left = [...parts];
        const merged = {groups: [], skipped: [], terms: [], kiosk: false, ok: true}, allHit = parts.every(p => cache.get(cacheKey(p))?.ver === ver && ver);
        let first = true;
        for (const part of parts) {
            let r, hit = cache.get(cacheKey(part));
            if (hit && ver && hit.ver === ver) r = hit.r;
            else {
                try { r = await api('tout_chercher', {...params(), part}, {signal: ctl.signal}); }
                catch (e) {
                    if (e?.name === 'AbortError' || !live()) return;
                    if (first) { box.hidden = false; box.innerHTML = `<p class="tc-say is-error">${esc(e.message)}</p>`; cur.loading = null; cur.ctl = null; drawStop(); return; }
                    continue;
                }
                if (r && r.ok !== false && ver) { cache.set(cacheKey(part), {ver, r}); if (cache.size > 60) cache.delete(cache.keys().next().value); }
            }
            if (!live()) return;
            if (first) {
                cur.say = r; drawSay(r); drawChips(r.chips || []);
                if (!r.ok || r.empty) { cur.res = r.ok ? r : null; cur.loading = null; cur.ctl = null; drawStop(); if (!r.ok || r.empty) { box.hidden = true; box.innerHTML = ''; } return; }
                Object.assign(merged, {sentence: r.sentence, chips: r.chips, terms: r.terms || [], kiosk: !!r.kiosk, parts: r.parts}); cur.more.clear(); first = false;
            }
            (r.groups || []).forEach(g => { if (g.key === 'data') g.items = (g.items || []).filter(dataItemOk); if (g.items?.length || g.n) merged.groups.push(g); });
            (r.skipped || []).forEach(s => { if (!merged.skipped.includes(s)) merged.skipped.push(s); });
            if (part === 'data' && r.data_pending?.length) dataBuild(r.data_pending);
            cur.loading.left = cur.loading.left.filter(p => p !== part);
            merged.groups.sort((a, b) => ORDER.indexOf(a.key) - ORDER.indexOf(b.key));
            cur.res = merged; drawResults();
        }
        if (!live()) return;
        cur.took = performance.now() - t0; cur.cached = allHit; cur.loading = null; cur.ctl = null; drawStop();
        // une partie que le critère ne vise pas : laissée de côté seulement si rien d'elle n'est revenu
        merged.skipped = merged.skipped.filter(s => !merged.groups.some(g => T(PART_NAME[g.key] || '') === s));
        drawResults();
    }

    /* ═════ 🧰 Données installées : l'index léger (lib/tout_chercher_index.php) ═════ */
    const engine = () => ext.dataListsEngine;
    const dsOf = src => { const id = String(src || '').replace(/^js:/, ''); return (engine()?.list?.() || []).find(x => x.id === id) || null; };
    const installedJs = new Set(); // les jeux de la page installés ici (vérifié à chaque séance)
    const dataItemOk = it => !String(it.src || '').startsWith('js:') || installedJs.has(String(it.src).slice(3));
    let feedDone = null;
    const ldVer = () => (document.querySelector('script[src*="app-listes-donnees.js"]')?.getAttribute('src') || '').replace(/^.*\?v=/, '') || '0';
    /** les petits jeux de la page (load()) : envoyés une fois au serveur pour son index, puis seulement s'ils changent.
     *  {checked} : on sait lesquels sont installés (vite, attendu avant la recherche) ; {done} : les envois, en fond (true si un jeu a été envoyé) */
    // un jeu vient d'être envoyé : la recherche des Données est refaite un peu après (ce qu'on a déjà montré reste, rien n'est attendu)
    let refreshT = 0;
    const refreshSoon = () => { clearTimeout(refreshT); refreshT = setTimeout(() => { [...cache.keys()].forEach(k => { if (k.endsWith('\ndata')) cache.delete(k); }); if (!page$() || !cur.res || !partsNow().includes('data')) return; if (cur.loading) { refreshSoon(); return; } run(); }, 2500); };
    function dataFeed() {
        if (feedDone) return feedDone;
        const E = engine();
        const checked = (async () => {
            if (!E?.list) return [];
            const cand = E.list().filter(d => d.load && !d.query && !d.link && !(d.enabled && !d.enabled()));
            const ok = await Promise.all(cand.map(d => Promise.resolve().then(() => E.isInstalled(d)).catch(() => false)));
            const inst = cand.filter((d, i) => ok[i]); inst.forEach(d => installedJs.add(d.id));
            return inst;
        })();
        const done = (async () => {
            const inst = await checked; if (!inst.length || kiosk()) return false;
            let fed = {}; try { fed = (await api('tout_chercher_data_fed', {})).fed || {}; } catch (_) {}
            const todo = inst.filter(d => fed[d.id] !== `${ldVer()}:${d.id}`).sort((a, b) => (b.installed ? 1 : 0) - (a.installed ? 1 : 0)); // les jeux installés à la main d'abord, puis ceux de l'app
            let sent = false;
            const one = async d => {
                try {
                    const rows = await E.loadAll(d);
                    const fs = d.fields || [], tk = (fs.find(f => f.type === 'text') || fs[0] || {}).key, pk = (fs.find(f => f.type === 'place') || {}).key, uk = (fs.find(f => f.type === 'url') || {}).key;
                    const out = rows.slice(0, 60000).map(r => { let p = null; try { p = d.period ? d.period(r) : null; } catch (_) {} return [String(r?.[tk] ?? ''), pk ? String(r?.[pk] ?? '') : '', p?.[0] ?? null, p?.[1] ?? p?.[0] ?? null, uk && /^https?:\/\//i.test(String(r?.[uk] || '')) ? String(r[uk]) : '']; });
                    await api('tout_chercher_data_feed', {}, {method: 'POST', body: {id: d.id, sig: `${ldVer()}:${d.id}`, rows: out}});
                    sent = true; refreshSoon();
                } catch (_) {}
            };
            const queue = [...todo]; // trois à la fois : un gros jeu ne fait pas attendre les petits
            await Promise.all([0, 1, 2].map(async () => { while (queue.length) await one(queue.shift()); }));
            return sent;
        })();
        feedDone = {checked, done};
        return feedDone;
    }
    /** les jeux du serveur pas encore indexés : l'index se fait par morceaux, en fond ; la recherche des Données est refaite après */
    let building = false;
    async function dataBuild(ids) {
        if (building || kiosk()) return; building = true;
        try {
            for (const id of ids) { for (let i = 0; i < 400; i++) { const r = await api('tout_chercher_data_build', {id}); if (r.done) break; } }
            cache.clear();
            if (cur.res && partsNow().includes('data') && !cur.loading) run();
        } catch (_) {} finally { building = false; }
    }
    window.addEventListener('lcnda:data-changed', e => { if (/_(finish|apply|undo|remove|restore)$/.test(String(e.detail?.action || ''))) { feedDone = null; installedJs.clear(); cache.clear(); } });

    /* ═════ l'écran ═════ */
    const page$ = () => document.querySelector('#workspace .tc-page');
    /* ═════ ? Comment chercher (app-tout-chercher-aide.js) ═════ */
    const helpCtx = {state: () => cur.hs, setLevel: () => savePrefs()};
    function drawHelp() {
        const h = page$()?.querySelector('[data-tc-helpbox]'); if (!h) return;
        h.hidden = !cur.help;
        if (!cur.help || !ext.tcAide) { h.innerHTML = ''; return; }
        h.innerHTML = ext.tcAide.html(helpCtx); ext.tcAide.mount(h, helpCtx);
    }
    const opt = (v, l, sel) => `<option value="${esc(v)}"${String(v) === String(sel) ? ' selected' : ''}>${esc(l)}</option>`;
    /* ═════ ＋ le volet (app-tout-chercher-criteres.js) ═════ */
    /** la barre change (depuis le volet) : la case, le calque, la phrase ; la recherche se refait si des résultats sont là */
    function setQ(q) {
        cur.q = q;
        const input = page$()?.querySelector('[data-tc-form] [name=q]'); if (input) { input.value = q; cur.bar?.repaint(); }
        changed();
    }
    function changed() { scheduleExplain(); scheduleSearch(); }
    const critCtx = {
        q: () => cur.q, o: () => cur.o, kiosk, state: () => cur.crs, choices: () => cur.choices, sort: () => cur.sort, partsNow, whoMode: () => cur.crs.whoMode,
        setQ, changed, redraw: () => drawCrit(),
        setO: mut => mut(cur.o),
        setOpt: (k, on) => { cur.o[k] = on ? 1 : 0; savePrefs(); const top = page$()?.querySelector(`[data-tc-o="${k}"]`); if (top) top.checked = !!on; changed(); },
        setPart: (p, on) => {
            const now = partsNow(), next = on ? [...new Set([...now, p])] : now.filter(x => x !== p);
            cur.o.parts = next.length ? next : ['persons'];
            const q = BAR().removeWhere(cur.q, t => t.canon === 'dans'); if (q !== cur.q) setQ(q); else changed();
            savePrefs();
        },
        setSort: v => { cur.sort = v; savePrefs(); const s = page$()?.querySelector('[data-tc-sort]'); if (s) s.value = v; if (cur.res) drawResults(); },
        clearAll, saveCrit, useCrit, delCrit, savedCrit: () => critList(),
        view: () => cur.view, group: () => cur.group, one: () => cur.one,
        setView: (k, v) => { cur[k] = v; savePrefs(); if (cur.res) drawResults(); },
        alert: () => VUES()?.addAlert(vctx),
    };
    function drawCrit() {
        const box = page$()?.querySelector('[data-tc-crit]'); if (!box) return;
        cur.crs.suggests.forEach(s => s.destroy?.()); cur.crs.suggests = [];
        box.hidden = !cur.crit;
        if (!cur.crit) { box.innerHTML = ''; } else if (ext.tcCrit && BAR()) {
            const focus = document.activeElement?.matches?.('[data-tc-find]') && box.contains(document.activeElement);
            const at = focus ? document.activeElement.selectionStart : 0;
            box.innerHTML = ext.tcCrit.html(critCtx);
            if (!box.dataset.bound) { box.dataset.bound = '1'; ext.tcCrit.bind(box, critCtx); }
            ext.tcCrit.mount(box, critCtx);
            if (focus) { const f = box.querySelector('[data-tc-find]'); f?.focus(); try { f?.setSelectionRange(at, at); } catch (_) {} }
        }
        page$().querySelectorAll('[data-tc-addcrit]').forEach(b => b.setAttribute('aria-expanded', String(cur.crit)));
    }
    /** ↶ Tout effacer : tous les critères (barre et volet), « ↶ Annuler » les remet */
    function clearAll() {
        const before = {q: cur.q, o: clone(cur.o)};
        const q = BAR().removeWhere(cur.q, () => true), o = {...blankO(), accents: cur.o.accents, phon: cur.o.phon, word: cur.o.word, casse: cur.o.casse};
        if (q === cur.q && JSON.stringify(o) === JSON.stringify(cur.o)) { toast(T('Aucun critère à effacer.')); return; }
        const apply = s => { cur.o = clone(s.o); savePrefs(); setQ(s.q); drawCrit(); };
        const after = {q, o};
        apply(after);
        A().undoToast?.(T('Critères effacés'), {undo: () => apply(before), redo: () => apply(after)});
    }
    /* 💾 les critères enregistrés (genealogie-tout-chercher : crit ; aussi dans les « 💾 Réglages enregistrés ») */
    const critList = () => (Array.isArray(readK().crit) ? readK().crit : []).filter(x => x && typeof x === 'object' && x.id);
    const barCrit = q => BAR().tokens(q).map(t => q.slice(t.start, t.end).trim()).join(' ');
    async function saveCrit() {
        if (kiosk()) return;
        const bar = barCrit(cur.q);
        const o = clone(cur.o);
        if (!bar && JSON.stringify({...o, parts: DEF_PARTS}) === JSON.stringify({...blankO(), accents: o.accents, phon: o.phon, word: o.word, casse: o.casse})) { toast(T('Ajoute d’abord un critère.')); return; }
        const name = await A().askText?.({title: T('💾 Enregistrer ces critères'), message: T('Ils resteront dans le volet « ＋ Ajouter un critère », et dans les « 💾 Réglages enregistrés ».'), value: (bar || T('Mes critères')).slice(0, 80), okLabel: T('Enregistrer')});
        if (!name || !String(name).trim()) return;
        const item = {id: `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, name: String(name).trim().slice(0, 80), bar, o, at: new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10)};
        const add = () => { writeK(v => { v.crit = [...critList().filter(x => x.id !== item.id), item]; }); drawCrit(); };
        const del = () => { writeK(v => { v.crit = critList().filter(x => x.id !== item.id); }); drawCrit(); };
        add();
        A().undoToast?.(T('💾 Critères « {n} » enregistrés', {n: item.name}), {undo: del, redo: add});
    }
    function useCrit(id) {
        const c = critList().find(x => x.id === id); if (!c) return;
        const before = {q: cur.q, o: clone(cur.o)};
        const words = BAR().removeWhere(cur.q, () => true), after = {q: `${words} ${c.bar || ''}`.trim(), o: {...blankO(), ...clone(c.o || {})}};
        const apply = s => { cur.o = clone(s.o); setQ(s.q); drawCrit(); };
        apply(after);
        A().undoToast?.(T('Critères « {n} » remis', {n: c.name}), {undo: () => apply(before), redo: () => apply(after)});
    }
    function delCrit(id) {
        const list = critList(), c = list.find(x => x.id === id), at = list.indexOf(c); if (!c) return;
        writeK(v => { v.crit = list.filter(x => x.id !== id); }); drawCrit();
        A().undoToast?.(T('Critères « {n} » supprimés', {n: c.name}), {undo: () => { const now = critList(); now.splice(Math.min(at, now.length), 0, c); writeK(v => { v.crit = now; }); drawCrit(); },
            redo: () => { writeK(v => { v.crit = critList().filter(x => x.id !== id); }); drawCrit(); }});
    }
    function drawSay(r) {
        const p = page$()?.querySelector('[data-tc-say]'); if (!p) return;
        p.classList.toggle('is-error', !!r && r.ok === false);
        p.textContent = r ? (r.ok === false ? `⚠️ ${r.problem}` : r.sentence || '') : '';
    }
    const CHIP_ICON = {parts: '📂', who: '👥', when: '📅', where: '📍', docs: '📄', state: '✔', 'f:pendant': '🌍', 'f:metier': '⚒', 'f:metierpere': '⚒', 'f:sexe': '👤', 'f:statut': '👤', 'f:nom': '👤', 'f:prenom': '👤',
        'f:enfants': '👪', 'f:mariages': '👪', 'f:sansparents': '👪', 'f:sansconjoint': '👪', 'f:agedeces': '⏳', 'f:agemariage': '⏳', 'f:distance': '📍', 'f:migration': '📍', 'f:etranger': '📍', 'f:lieude': '📍',
        'f:cote': '📜', 'f:sources2': '📜', 'f:correspondant': '🖼', 'f:enquete': '🧩', 'f:favori': '🧩', 'f:max': '📊', 'f:mpf': '⚔', 'f:succession': '💰'};
    // 🔎 « pers »
    Object.assign(CHIP_ICON, {'f:cousins': '👥', 'f:ligneepere': '👥', 'f:ligneemere': '👥', 'f:contemporains': '👥', 'f:memelieu': '👥', 'f:mois': '📅', 'f:jour': '📅', 'f:saison': '📅', 'f:calendrier': '📅',
        'f:ecartage': '⏳', 'f:dureemariage': '⏳', 'f:delaibapteme': '⏳', 'f:agemere': '⏳', 'f:agepere': '⏳', 'f:champ': '🔤', 'f:proche': '🔤', 'f:lfautes': '🔤', 'f:lprenoms': '🔤', 'f:lanciens': '🔤'});
    // 🔎 « fam »
    Object.assign(CHIP_ICON, {'f:zone': '📍', 'f:altitude': '📍', 'f:communedisparue': '📍', 'f:veuf': '👪', 'f:naturel': '👪', 'f:placement': '👪', 'f:jumeau': '👪', 'f:mariagecousins': '👪', 'f:recompose': '👪',
        'f:implexe': '👪', 'f:rang': '👪', 'f:acte': '📜', 'f:registre': '📜', 'f:cite': '📜', 'f:contradiction': '📜', 'f:preuve': '📜', 'f:signe': '📜', 'f:marge': '📜', 'f:langue': '📜',
        'f:famillemetier': '⚒', 'f:chgmetier': '⚒', 'f:metierdisparu': '⚒', 'f:proprietaire': '⚒', 'f:noble': '⚒', 'f:clerge': '⚒', 'f:elu': '⚒', 'f:saitlire': '⚒', 'f:diplome': '⚒'});
    // 🔎 « c2 »
    Object.assign(CHIP_ICON, {'f:morta': '⚰', 'f:sepulture': '⚰', 'f:mortproche': '⚰', 'f:mortnaissance': '⚰', 'f:decesgroupes': '⚰', 'f:accident': '⚰', 'f:agediff': '✔', 'f:sansnaissance': '✔', 'f:sansbapteme': '✔',
        'f:mariagefratrie': '👪', 'f:ecartfratrie': '👪', 'f:enfanttardif': '👪', 'f:chemins': '👪', 'f:eteinte': '👪', 'f:nemariage': '👪', 'f:horsdomicile': '👪', 'f:trouve': '👪', 'f:posthume': '👪',
        'f:epouseagee': '👪', 'f:veufveuve': '👪', 'f:echange': '👪', 'f:villageepoux': '👪', 'f:contrat': '👪', 'f:divorce': '👪', 'f:sosapair': '👥', 'f:sosaimpair': '👥',
        'f:portrait': '👤', 'f:sansportrait': '👤', 'f:prenomsexe': '👤', 'f:lettre': '🖼', 'f:memoire': '🖼'});
    // 🔎 « c3 »
    Object.assign(CHIP_ICON, {'f:exode': '📍', 'f:retour': '📍', 'f:enflieux': '📍', 'f:departement': '📍', 'f:memeadresse': '📍', 'f:metiercomme': '⚒', 'f:domainemetier': '⚒', 'f:metierfratrie': '⚒',
        'f:nbmetiers': '⚒', 'f:femmemetier': '⚒', 'f:service': '⚔', 'f:unesource': '📜', 'f:lienimage': '📜', 'f:releve': '📜', 'f:daterecens': '📜', 'f:autrearbre': '📜', 'f:transcritpar': '📜',
        'f:dateepar': '🖼', 'f:ocr': '🖼', 'f:voix': '🖼', 'f:troppetit': '🖼', 'f:isole': '👪'});
    // 🔎 « c1 »
    Object.assign(CHIP_ICON, {'f:surnom': '👤', 'f:prenomrecu': '👤', 'f:prenomepoque': '👤', 'f:sanssexe': '👤', 'f:sansnom': '👤', 'f:parraindu': '👥', 'f:memeanniv': '👥', 'f:actestemoin': '👥',
        'f:enfantsmorts': '👪', 'f:petitsenfants': '👪', 'f:mortecouches': '👪', 'f:survecuenfants': '👪', 'f:remarieannee': '👪', 'f:demifrere': '👪', 'f:doublesnoces': '👪', 'f:neavantmariage': '👪',
        'f:moismariage': '⏳', 'f:mortanneemariage': '⏳', 'f:ageen': '⏳', 'f:sansmigration': '📍', 'f:lieuxvie': '📍', 'f:conjointkm': '📍', 'f:conjointvillage': '📍', 'f:changepays': '📍', 'f:mortloin': '📍',
        'f:sanscote': '📜', 'f:citations': '📜', 'f:teinte': '🖼', 'f:sanspersonne': '🖼', 'f:danspanier': '🧺', 'f:avecetiquette': '🏷'});
    Object.assign(CHIP_ICON, {'f:mon': '🧩', 'f:pasmon': '🧩'}); // 🔎 « mon » : mes critères
    function drawChips(chips) {
        const box = page$()?.querySelector('[data-tc-chips]'); if (!box) return;
        box.innerHTML = `${chips.length ? `<span class="tc-note">${esc(T('Critères ajoutés :'))}</span>` : ''}${chips.map(c => `<span class="tc-chip" data-tc-chip="${esc(c.k)}">${CHIP_ICON[c.k] || '•'} ${esc(c.t)}<button type="button" class="tc-chip-x" data-tc-unchip="${esc(c.k)}" aria-label="${esc(T('Retirer ce critère : {x}', {x: c.t}))}">✕</button></span>`).join('')}
            <button type="button" class="tc-chip tc-chip-add" data-tc-addcrit aria-expanded="${cur.crit}">${esc(T('＋ Ajouter un critère'))}</button>`;
    }
    /** ✕ d'une étiquette : le critère revient à zéro (dans la barre et dans le volet), « ↶ Annuler » le remet */
    function unchip(k) {
        const before = {q: cur.q, o: clone(cur.o)}, b = blankO();
        const q = BAR() ? BAR().removeWhere(cur.q, t => BAR().chipOf(t) === k) : cur.q;
        const o = clone(cur.o);
        if (k === 'parts') o.parts = [...DEF_PARTS];
        else if (k.startsWith('f:')) { if (o.f) delete o.f[k.slice(2)]; }
        else if (b[k]) o[k] = k === 'who' ? {...b.who, gens: o.who?.gens || 30} : b[k];
        const after = {q, o};
        const apply = s => { cur.o = clone(s.o); if (k === 'parts') savePrefs(); setQ(s.q); drawCrit(); };
        apply(after);
        A().undoToast?.(T('Critère retiré'), {undo: () => apply(before), redo: () => apply(after)});
    }

    /* ═════ les résultats ═════ */
    const yearOf = it => (it.y == null ? Infinity : Number(it.y));
    function sorted(items) {
        const a = [...items], byName = (x, y) => String(x.t).localeCompare(String(y.t), 'fr', {sensitivity: 'base'});
        if (cur.sort === 'name') return one(a.sort(byName));
        if (cur.sort === 'rand') return one(a.sort((x, y) => rnd(x) - rnd(y)));
        if (cur.sort === 'date') return one(a.sort((x, y) => yearOf(x) - yearOf(y) || byName(x, y)));
        return one(a.sort((x, y) => (Number(y.r) || 0) - (Number(x.r) || 0) || byName(x, y)));
    }
    // 🎲 au hasard : un tirage par résultat, gardé tant qu'il est là (un nouveau dessin ne rebat pas les cartes)
    const rnds = new WeakMap(), rnd = it => { if (!rnds.has(it)) rnds.set(it, Math.random()); return rnds.get(it); };
    /** « un par nom » : une seule personne (ou un seul résultat) par nom */
    const one = a => { if (!cur.one) return a; const seen = new Set(); return a.filter(it => { const k = `${it.k}|${fold(it.t)}`; if (seen.has(k)) return false; seen.add(k); return true; }); };
    function dataLabel(src) { const d = dsOf(src); return d ? `${d.icon || '🧰'} ${T(d.label)}` : T('Données installées'); }
    const httpUrl = u => (/^https?:\/\/[^\s"'<>]+$/i.test(String(u || '')) ? String(u) : '');
    function itemHtml(it, gi, rx) {
        const ppl = (it.p || []).map(p => `<button type="button" class="table-link" data-tc-person="${Number(p.id)}">${esc(p.n)}</button>`).join(', ');
        const lbl = it.k === 'data' ? dataLabel(it.src) : it.l;
        const yrs = it.k === 'data' && it.y != null ? ` <span class="tc-sub">${esc(it.y)}${it.y2 != null ? `–${esc(it.y2)}` : ''}</span>` : '';
        const src = it.k === 'data' ? httpUrl(it.url) || httpUrl(dsOf(it.src)?.sourceUrl) : '';
        return `<li class="tc-it" data-tc-k="${esc(it.k)}">${lbl ? `<span class="tc-lbl">${esc(lbl)}</span>` : ''}<button type="button" class="tc-open" data-tc-open="${gi}">${highlight(it.t, rx)}</button>${it.s ? ` <span class="tc-sub">${highlight(it.s, rx)}</span>` : ''}${yrs}${it.x ? `<span class="tc-x">— « ${highlight(it.x, rx)} »</span>` : ''}${ppl ? `<span class="tc-ppl">→ ${ppl}</span>` : ''}${src ? ` <a class="tc-srclink" href="${esc(src)}" target="_blank" rel="noopener noreferrer" data-tc-src>↗ ${esc(T('source'))}</a>` : ''}</li>`;
    }
    function speedHtml(total, more) {
        if (cur.loading) return `<span class="tc-speed is-busy">⏳ ${esc(T('Recherche en cours : {x}…', {x: cur.loading.left.map(p => T(PART_NAME[p])).join(', ')}))}</span>`;
        if (cur.took == null) return '';
        const n = nf(total) + (more ? '+' : '');
        if (cur.stopped) return `<span class="tc-speed">■ ${esc(T('Arrêtée après {s} s · {n} résultats', {s: secs(cur.took), n}))}</span>`;
        return `<span class="tc-speed">⚡ ${esc(T('{s} s · {n} résultats', {s: secs(cur.took), n}))}${cur.cached ? ` · ${esc(T('en mémoire'))}` : ''}</span>`;
    }
    function drawResults() {
        const root = page$(), box = root?.querySelector('[data-tc-res]'), r = cur.res; if (!box || !r) return;
        const rx = regexes(r.terms), ro = kiosk();
        const total = (r.groups || []).reduce((n, g) => n + Number(g.n || 0), 0), more = (r.groups || []).some(g => g.more);
        const actions = [ro ? '' : `<button type="button" class="button secondary" data-tc-act="basket">🧺 ${esc(T('Tout mettre dans un panier'))}</button>`,
            ro ? '' : `<button type="button" class="button secondary" data-tc-act="list">📋 ${esc(T('Faire une liste'))}</button>`,
            ro ? '' : `<button type="button" class="button secondary" data-tc-act="save">💾 ${esc(T('Enregistrer cette recherche'))}</button>`,
            `<button type="button" class="button secondary" data-tc-act="export" data-rp-export>${esc(T('⤓ Exporter'))}</button>`,
            ro || !ext.connexions?.putInto ? '' : `<button type="button" class="button secondary" data-tc-do="put">📍 ${esc(T('Mettre dans…'))}</button>`,
            !ro && ext.sendTo ? `<button type="button" class="button secondary" data-tc-do="send">📤 ${esc(T('Envoyer vers…'))}</button>` : '',
            `<button type="button" class="button secondary" data-tc-do="compare">↔ ${esc(T('Comparer avec…'))}</button>`,
            ro ? '' : `<button type="button" class="button secondary" data-tc-do="alert">🔔 ${esc(T('Me prévenir'))}</button>`].join('');
        const V = VUES(), byPart = !V || (cur.view === 'list' && cur.group === 'part');
        const groups = !byPart ? V.bodyHtml(r.groups || [], cur, {sorted, itemHtml, rx, closed: cur.closed, more: cur.more, SHOW}) : (r.groups || []).map(g => {
            const open = !cur.closed.has(g.key), list = sorted(g.items || []), shown = cur.more.has(g.key) ? list : list.slice(0, SHOW);
            const rest = list.length - shown.length;
            return `<section class="tc-group" data-tc-group="${esc(g.key)}"><h3><button type="button" class="tc-toggle" data-tc-toggle="${esc(g.key)}" aria-expanded="${open}"><span class="tc-caret" aria-hidden="true">${open ? '▾' : '▸'}</span> ${esc(g.icon || '')} ${esc(g.label)} <span class="tc-count">(${nf(g.n)}${g.more ? '+' : ''})</span></button></h3>
                <div class="tc-body"${open ? '' : ' hidden'}><ul class="tc-list">${shown.map(it => itemHtml(it, `${g.key}:${(g.items || []).indexOf(it)}`, rx)).join('')}</ul>
                ${rest > 0 ? `<button type="button" class="button small secondary" data-tc-more="${esc(g.key)}">${esc(T('Voir les {n} autres', {n: nf(rest)}))}</button>` : ''}
                ${Number(g.n) > list.length ? `<p class="tc-note">${esc(T('Les {n} premiers seulement : ajoute un mot ou un critère pour voir les autres.', {n: nf(list.length)}))}</p>` : ''}</div></section>`;
        }).join('');
        box.hidden = false;
        box.innerHTML = `<div class="tc-res-head"><h2>${esc(T('Résultats : {n}', {n: nf(total) + (more ? '+' : '')}))}</h2>${speedHtml(total, more)}<label class="tc-sortwrap">${esc(T('triés par :'))} <select data-tc-sort>${opt('rel', T('pertinence'), cur.sort)}${opt('date', T('date'), cur.sort)}${opt('name', T('nom'), cur.sort)}${opt('rand', T('au hasard (échantillon)'), cur.sort)}</select></label></div>
            <div class="tc-actions">${actions}</div>
            ${V && (r.groups || []).length ? V.barHtml(cur) : ''}
            ${V ? V.compareHtml(cur.cmp) : ''}
            ${r.skipped?.length ? `<p class="tc-note">${esc(T('Laissé de côté (un critère ne s’y applique pas) : {x}', {x: r.skipped.join(', ')}))}</p>` : ''}
            ${r.kiosk ? `<p class="tc-note">${esc(T('Mode consultation : ni les personnes vivantes, ni ce qui est confidentiel.'))}</p>` : ''}
            ${groups || (cur.loading ? '' : V ? V.emptyHtml({q: cur.q, o: cur.o, hasFields: !!BAR()?.tokens(cur.q).length, fewParts: partsNow().length < DEF_PARTS.length}) : `<p class="tc-empty">${esc(T('Rien ne correspond. Essaie moins de mots, « Sons proches », ou retire un critère.'))}</p>`)}`;
        if (!groups && !cur.loading && V) { const dym = box.querySelector('[data-tc-dym]'); const w = plainWords(); if (dym && w.length) V.didYouMean(w, dym); }
        const bar = ext.researchBar;
        if (bar?.bindExportPrint) bar.bindExportPrint(box, exportTable);
    }
    /** rien trouvé : un essai d'un clic (la recherche est refaite) */
    function tryAgain(k) {
        const root = page$(), tick = (o, on) => { cur.o[o] = on ? 1 : 0; savePrefs(); const c = root?.querySelector(`[data-tc-o="${o}"]`); if (c) c.checked = !!on; };
        if (k === 'noquote') { run(cur.q.replace(/["«»“”]/g, ' ').replace(/\s{2,}/g, ' ').trim()); return; }
        if (k === 'phon') tick('phon', true);
        else if (k === 'accents') tick('accents', true);
        else if (k === 'word') tick('word', false);
        else if (k === 'nocrit') { run(BAR().removeWhere(cur.q, () => true)); scheduleExplain(); return; }
        else if (k === 'all') { cur.o.parts = PARTS.map(p => p[0]).filter(p => p !== 'data' && p !== 'trash'); savePrefs(); run(BAR().removeWhere(cur.q, t => t.canon === 'dans')); scheduleExplain(); if (cur.crit) drawCrit(); return; }
        if (cur.crit) drawCrit();
        run(); scheduleExplain();
    }
    /** les mots de la barre (sans critères, signes ni guillemets) : pour « Vouliez-vous dire … ? » */
    function plainWords() {
        const rest = BAR() ? BAR().removeWhere(cur.q, () => true) : cur.q;
        return rest.replace(/"[^"]*"?|«[^»]*»?/g, ' ').split(/[\s()]+/).filter(w => w.length >= 3 && !/^(ET|OU|SAUF|AND|OR|NOT)$/.test(w) && !/^[-+]/.test(w) && !/[*:]/.test(w) && !/^\d+$/.test(w));
    }
    /** les résultats d'une recherche quelconque (q, o), toutes ses parties : pour ⚖ Comparer et 🔔 les alertes (sans toucher à l'écran) */
    async function fetchAll(q, o) {
        const oo = {...blankO(), ...clone(o || {})}, parts = ORDER.filter(p => partsFor(q, oo).includes(p)), out = [];
        for (const part of parts) {
            const r = await api('tout_chercher', {q, o: JSON.stringify(oo), part});
            if (!r || r.ok === false) { if (r?.problem) throw new Error(r.problem); continue; }
            (r.groups || []).forEach(g => (g.items || []).forEach(it => { if (g.key !== 'data' || dataItemOk(it)) out.push({...it, g: g.label}); }));
        }
        return out;
    }
    const vctx = {cur: () => cur, items: () => allItems(), saved: () => savedList(), fetchAll, readK, writeK, kiosk, redraw: () => drawResults(), drawAlerts: () => drawAlerts(),
        runSearch: (q, o) => { cur.o = {...blankO(), ...clone(o || {})}; drawCrit(); run(q, null); scheduleExplain(); }};
    function drawAlerts() {
        const box = page$()?.querySelector('[data-tc-alerts]'); if (!box || !VUES()) return;
        const html = VUES().alertsHtml(vctx);
        box.hidden = !html; box.innerHTML = html;
    }
    /** 📍 Mettre dans… (le registre commun « Mettre dans… » : enquête, note, tableau, carte…) */
    function putItems() {
        const origin = {kind: 'research', label: `${T('Recherche')} · ${T('Tout chercher')} « ${cur.q} »`, url: ''};
        const KIND = {person: 'person', source: 'source', act: 'act', media: 'media', investigation: 'investigation', place: 'place'};
        return allItems().map(it => (KIND[it.k] ? {kind: KIND[it.k], ref_id: Number(it.id), title: it.t, value: [it.s, it.x].filter(Boolean).join(' — '), origin}
            : {kind: 'text', title: it.t, value: [it.g, it.s, it.x].filter(Boolean).join(' — '), origin}));
    }
    function allItems() { return (cur.res?.groups || []).flatMap(g => sorted(g.items || []).map(it => ({...it, g: g.label}))); }
    function exportTable() {
        const title = T('Tout chercher : {q}', {q: cur.q || T('critères')});
        return {title, head: [T('Partie'), T('Nom'), T('Détail'), T('Extrait'), T('Date')], rows: allItems().map(it => [it.g, it.t, [it.k === 'data' ? dataLabel(it.src) : it.l, it.s].filter(Boolean).join(' · '), it.x || '', it.y ?? ''])};
    }
    function findItem(ref) { const [k, i] = String(ref).split(':'); return (cur.res?.groups || []).find(g => g.key === k)?.items?.[Number(i)] || null; }
    /** 🧰 une ligne des Données : sa fiche (open) quand le jeu en a une, sinon sa liste, cherchée sur son nom */
    async function openData(it) {
        const E = engine(), d = dsOf(it.src); if (!E || !d) return toast(T('Ce jeu de données n’est pas chargé.'), 'error');
        if (String(it.src).startsWith('js:') && d.open && it.row && Number.isInteger(it.row.i)) {
            try { const rows = await E.loadAll(d), row = rows[it.row.i]; if (row) return d.open(row); } catch (_) {}
        }
        return E.open(d.id, {q: it.t || ''});
    }
    /** ouvrir l'écran d'un résultat */
    function openItem(it) {
        const app = A(), s = S(), id = Number(it.id) || 0;
        const go = (mod, set) => { Object.assign(s, set || {}); app.persistUiState?.(); app.setModule?.(mod); };
        const person = pid => { if (app.openPersonById) return app.openPersonById(pid); go('personnes', {currentPersonId: pid}); };
        switch (it.k) {
            case 'person': return person(id);
            case 'journal': return it.o?.person ? person(Number(it.o.person)) : null;
            case 'source': return go('listes', {listType: 'sources'});
            case 'act': if (ext.openActTranscriber) return ext.openActTranscriber({id}); return toast(T('L’Atelier de transcription n’est pas chargé.'), 'error');
            case 'media': if (ext.openDocMedia) return ext.openDocMedia(id); return app.openMedia?.(id);
            case 'investigation': return go('enquetes', {enquetesTab: 'enquetes', currentBattueId: 0, currentInvestigationId: id, investigationFolderId: 0});
            case 'sheet': return go('fiches', {ficheId: id});
            case 'place': return go('graphiques', {graphPlaceMonograph: {...(s.graphPlaceMonograph || {}), id, name: it.o?.name || it.t, county: it.o?.county || '', country: it.o?.country || ''}, graphMode: 'place_monograph'});
            case 'atelier': return go('enquetes', {enquetesTab: 'atelier', currentInvestigationId: 0, atelier: {...(s.atelier || {}), project: Number(it.o?.project) || 0, sel: [id]}});
            case 'reminder': return go('listes', {listType: 'reminders', precisePlaceKey: ''}); // ⏰ les Rappels (et « ✅ Ma liste à faire »)
            case 'basket': if (ext.connexions?.openBasketView) return ext.connexions.openBasketView(); return go('paniers');
            case 'succ_act': return ext.successions?.open?.(id);
            case 'succ_case': return ext.successoral?.openCase?.(id);
            case 'regline': return ext.rangerTrouve?.open('registre', {ligne: id}); // 📚 un nom d'un registre : sa photo, sa zone allumée (heritage-registre-entier.js)
            case 'data': return openData(it);
            // 🔎 « pers » : Cartes et diagrammes, Trésors, Corbeille
            case 'diagram': return ext.openDiagram?.(id);
            case 'cmap': return ext.mesCartes?.open?.(id);
            case 'oldmap': S().listType = 'old_maps'; return app.setModule?.('listes');
            case 'tresor': return ext.tresors?.open?.(it.o?.kind || '');
            case 'tresormes': return ext.tresors?.open?.(`atelier-${id}`);
            case 'tr_diagram': if (ext.diagrammesOnglet?.go) return ext.diagrammesOnglet.go( /* 📈 la corbeille de l'écran Diagrammes, toujours ouvrable (Graphiques → onglet « Diagrammes ») */{view: 'trash', nav: 'trash', id: 0, door: 'ask', model: -1});
                return toast(T('« {x} » est dans la corbeille des diagrammes (onglet 📈 Diagrammes) : on peut l’y remettre pendant 30 jours.', {x: it.t}));
            case 'tr_atelier': return go('enquetes', {enquetesTab: 'atelier', currentInvestigationId: 0, atelier: {...(s.atelier || {}), project: Number(it.o?.project) || 0}});
            case 'tr_cmap': case 'tr_layer': case 'tr_succ': case 'tr_sacte': // 🗑 la corbeille commune (app-corbeille.js), sur cette ligne
                if (ext.corbeille?.open) return ext.corbeille.open({table: {tr_cmap: 'custom_maps', tr_layer: 'map_layers', tr_succ: 'succ_cases', tr_sacte: 'succession_acts'}[it.k], id});
                return toast(T('« {x} » est dans la corbeille ({l}) : ouvre sa partie pour le remettre.', {x: it.t, l: it.l}));
        }
        return null;
    }
    /** 🧺 tout dans un panier (le panier commun : ext.connexions.take) */
    async function toBasket(btn) {
        if (kiosk()) return;
        const cx = ext.connexions; if (!cx?.take) return toast(T('Le panier n’est pas chargé.'), 'error');
        const items = putItems();
        if (!items.length) return toast(T('Rien à mettre.'));
        try { await cx.take(items, {anchor: btn, ask: 'multi'}); } catch (e) { toast(e.message, 'error'); }
    }
    /** 📋 faire une liste (Mes listes) : une ligne par résultat, avec son nom ; « ↶ Annuler » la supprime */
    async function toList() {
        if (kiosk()) return;
        const rows = allItems().map(it => [it.t, it.g, [it.k === 'data' ? dataLabel(it.src) : it.l, it.s].filter(Boolean).join(' · '), it.y ?? '']);
        if (!rows.length) return toast(T('Rien à mettre.'));
        const name = await A().askText?.({title: T('📋 Faire une liste'), message: T('Une liste dans « Mes listes », avec une ligne par résultat.'), value: T('Recherche : {q}', {q: cur.q || T('critères')}).slice(0, 80), okLabel: T('Créer la liste')});
        if (!name || !String(name).trim()) return;
        let r; try { r = await A().api('tout_chercher_liste', {}, {method: 'POST', body: {name: String(name).trim(), description: cur.say?.sentence || '', rows}}); } catch (e) { return toast(e.message, 'error'); }
        let id = Number(r?.id || r?.result?.id) || 0;
        A().undoToast?.(T('📋 Liste « {n} » créée : {k} lignes', {n: r?.name || name, k: nf(r?.rows || rows.length)}), {
            undo: async () => { if (id) await A().api('delete_my_list', {}, {method: 'POST', body: {id}}); },
            redo: async () => { const x = await A().api('tout_chercher_liste', {}, {method: 'POST', body: {name: String(name).trim(), description: cur.say?.sentence || '', rows}}); id = Number(x?.id || x?.result?.id) || 0; },
        });
    }
    /* ═════ 💾 recherches enregistrées (genealogie-tout-chercher : suit la base et les « 💾 Réglages enregistrés ») ═════ */
    const savedList = () => (Array.isArray(readK().saved) ? readK().saved : []).filter(x => x && typeof x === 'object' && x.id);
    async function saveSearch() {
        if (kiosk()) return;
        const name = await A().askText?.({title: T('💾 Enregistrer cette recherche'), message: T('Elle restera dans « Mes recherches enregistrées », ici, et dans les « 💾 Réglages enregistrés ».'), value: (cur.q || T('Mes critères')).slice(0, 80), okLabel: T('Enregistrer')});
        if (!name || !String(name).trim()) return;
        const item = {id: `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, name: String(name).trim().slice(0, 80), q: cur.q, o: clone(cur.o), at: new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10)};
        const add = () => { writeK(v => { v.saved = [...savedList().filter(x => x.id !== item.id), item]; }); drawSaved(); };
        const del = () => { writeK(v => { v.saved = savedList().filter(x => x.id !== item.id); }); drawSaved(); };
        add();
        A().undoToast?.(T('💾 Recherche « {n} » enregistrée', {n: item.name}), {undo: del, redo: add});
    }
    function drawSaved() {
        const box = page$()?.querySelector('[data-tc-saved]'); if (!box) return;
        const list = savedList(), ro = kiosk(), mon = ext.tcMon?.savedHtml?.() || ''; // 🔎 « mon » : mes critères, d'un clic
        if (!list.length && !mon) { box.innerHTML = ''; box.hidden = true; return; }
        box.hidden = false;
        box.innerHTML = `<details class="tc-box tc-saved"${cur.savedOpen === false ? '' : ' open'}><summary><b>💾 ${esc(T('Mes recherches enregistrées'))}</b> <span class="tc-count">(${nf(list.length)})</span></summary>
            <ul class="tc-saved-list">${list.map(s => `<li><button type="button" class="tc-open" data-tc-run="${esc(s.id)}">▶ ${esc(s.name)}</button>${s.q ? ` <code class="tc-q">${esc(s.q)}</code>` : ''}${ro ? '' : ` <button type="button" class="tc-chip-x" data-tc-del="${esc(s.id)}" aria-label="${esc(T('Supprimer « {n} »', {n: s.name}))}">✕</button>`}</li>`).join('')}</ul>${mon}</details>`;
        box.querySelector('details')?.addEventListener('toggle', e => { cur.savedOpen = e.target.open; });
    }
    function delSaved(id) {
        const list = savedList(), s = list.find(x => x.id === id), at = list.indexOf(s); if (!s) return;
        writeK(v => { v.saved = list.filter(x => x.id !== id); }); drawSaved();
        A().undoToast?.(T('Recherche « {n} » supprimée', {n: s.name}), {undo: () => { const now = savedList(); now.splice(Math.min(at, now.length), 0, s); writeK(v => { v.saved = now; }); drawSaved(); },
            redo: () => { writeK(v => { v.saved = savedList().filter(x => x.id !== id); }); drawSaved(); }});
    }

    /* ═════ la page ═════ */
    async function loadChoices() {
        try { cur.choices = await api('tout_chercher_choices', {}); } catch (_) { cur.choices = {}; }
        if (cur.crit) drawCrit();
    }
    async function page(token = S().workspaceToken) {
        if (token !== S().workspaceToken || S().module !== 'recherche') return;
        const ws = document.querySelector('#workspace'); if (!ws) return;
        if (!cur.o) cur.o = initialO();
        cur.o = {...blankO(), ...cur.o, f: cur.o.f || {}};
        const o = cur.o;
        const header = UI().pageHeader ? UI().pageHeader({where: T('Recherche'), icon: '🔎', title: T('Tout chercher'), help: esc(T('Une seule barre pour toute la base : personnes, sources, documents, enquêtes, fiches, lieux…'))}) : `<h1>🔎 ${esc(T('Tout chercher'))}</h1>`;
        ws.innerHTML = `<section class="page tc-page">${header}
            <div class="tc-box tc-top">
                <form class="tc-bar" data-tc-form role="search"><div class="tc-qwrap"><div class="tc-hl" aria-hidden="true"></div><input name="q" type="search" value="${esc(cur.q)}" aria-label="${esc(T('Ce que tu cherches'))}" placeholder="${esc(T('"moulin de la Rive" ET (meunier OU farinier) -Paris'))}" autocomplete="off" spellcheck="false"></div>
                    <button class="button" type="submit">${esc(T('Chercher'))}</button><button class="button secondary tc-stop" type="button" data-tc-stop hidden>${esc(T('■ Arrêter'))}</button><button class="button secondary" type="button" data-tc-help aria-expanded="${cur.help}">${esc(T('? Comment chercher'))}</button></form>
                <p class="tc-barerr" data-tc-barerr role="alert" hidden></p>
                <p class="tc-say" data-tc-say aria-live="polite"></p>
                <div class="tc-chips" data-tc-chips></div>
                <div class="tc-opts"><label><input type="checkbox" data-tc-o="accents"${o.accents ? ' checked' : ''}> ${esc(T('Sans tenir compte des accents'))}</label>
                    <label><input type="checkbox" data-tc-o="phon"${o.phon ? ' checked' : ''}> ${esc(T('Sons proches (Mazaud ≈ Mazaut, Masaud)'))}</label>
                    <label title="${esc(T('Une 2e règle phonétique (Daitch-Mokotoff) pour les noms polonais, allemands, yiddish : tout se calcule sur ton ordinateur.'))}"><input type="checkbox" data-tc-o="phon_est"${o.phon_est ? ' checked' : ''}> ${esc(T('🔤 + Europe de l’Est (Schmidt ≈ Szmit, Smit)'))}</label>
                    <label><input type="checkbox" data-tc-o="word"${o.word ? ' checked' : ''}> ${esc(T('Mot entier seulement'))}</label>${ext.sensSearch?.optHtml?.() || ''}</div>
            </div>
            <div class="tc-box tc-crit" data-tc-crit hidden></div>
            <div class="tc-box tc-help" data-tc-helpbox hidden></div>
            <div data-tc-alerts hidden></div>
            <div data-tc-saved hidden></div>
            <div class="tc-box tc-res" data-tc-res hidden></div></section>`;
        const root = page$();
        const form = root.querySelector('[data-tc-form]'), input = form.q;
        cur.crs.suggests = [];
        cur.bar = BAR()?.attach(input, {errBox: root.querySelector('[data-tc-barerr]'), onChange: v => { cur.q = v; scheduleExplain(); }}) || null;
        ext.sensSearch?.bind?.(root, () => input.value); // 🧠 Par le sens (heritage-recherche-sens.js)
        drawChips(cur.say?.chips || []); drawSay(cur.say); drawCrit(); drawHelp(); drawAlerts(); drawSaved();
        // 🔔 les alertes : refaites une fois par séance, en fond, après le premier dessin
        if (!cur.alertsChecked && VUES()?.alertList(vctx).length) { cur.alertsChecked = true; setTimeout(() => VUES().checkAlerts(vctx).catch(() => {}), 1200); }
        if (cur.res) drawResults();
        form.addEventListener('submit', e => { e.preventDefault(); cur.bar?.close(); cur.q = input.value.trim(); run(); });
        input.addEventListener('input', () => { cur.q = input.value; if (cur.ctl) stop(true); scheduleExplain(); });
        // « / » : revenir dans la barre (hors d'une case)
        root.addEventListener('keydown', e => { if (e.key === '/' && !e.target.matches('input, textarea, select, [contenteditable]')) { e.preventDefault(); input.focus(); } });
        root.addEventListener('change', e => {
            const t = e.target;
            if (t.matches('[data-tc-o]')) { cur.o[t.dataset.tcO] = t.checked ? 1 : 0; savePrefs(); if (cur.crit) drawCrit(); scheduleExplain(); scheduleSearch(); return; }
            if (t.matches('[data-tc-sort]')) { cur.sort = t.value; savePrefs(); drawResults(); }
            if (t.matches('[data-tc-groupby]')) { cur.group = t.value; savePrefs(); drawResults(); root.querySelector('[data-tc-groupby]')?.focus(); }
            if (t.matches('[data-tc-countby]')) { cur.countBy = t.value; savePrefs(); drawResults(); root.querySelector('[data-tc-countby]')?.focus(); }
        });
        root.addEventListener('click', e => {
            const t = e.target.closest('button, [data-tc-ex]'); if (!t || !root.contains(t) || t.closest('[data-tc-crit]')) return;
            if (t.matches('[data-tc-stop]')) { stop(); input.focus(); return; }
            if (t.matches('[data-tc-help]')) { cur.help = !cur.help; drawHelp(); t.setAttribute('aria-expanded', String(cur.help)); if (cur.help) root.querySelector('[data-tc-hq]')?.focus(); return; }
            if (t.matches('[data-tc-ex]')) {
                const k = t.dataset.tcExo; // un exemple de case à cocher : la case est cochée
                if (k && !cur.o[k]) { cur.o[k] = 1; savePrefs(); const c = root.querySelector(`[data-tc-o="${k}"]`); if (c) c.checked = true; if (cur.crit) drawCrit(); }
                input.value = cur.q = t.dataset.tcEx; cur.bar?.repaint(); input.focus(); run(); return;
            }
            if (t.matches('[data-tc-view]')) { cur.view = t.dataset.tcView; savePrefs(); drawResults(); root.querySelector(`[data-tc-view="${cur.view}"]`)?.focus(); return; }
            if (t.matches('[data-tc-countv]')) { const k = t.dataset.tcCountv, v = t.dataset.tcV; setQ(BAR().setField(cur.q, k, v, k === 'annee' ? ['annee', 'avant', 'apres', 'siecle', 'decennie'] : [k])); cur.view = 'list'; savePrefs(); run(); return; }
            if (t.matches('[data-tc-try]')) { tryAgain(t.dataset.tcTry); return; }
            if (t.matches('[data-tc-dym-w]')) { const w = t.dataset.tcDymW, v = t.dataset.tcDymV; const q = cur.q.replace(new RegExp(`(^|[\\s("«-])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=$|[\\s)"»])`, 'u'), (m, pre) => pre + v); run(q); return; }
            if (t.matches('[data-tc-do="put"]')) { ext.connexions?.putInto?.(putItems(), {anchor: t}); return; }
            if (t.matches('[data-tc-do="send"]')) { const tb = exportTable(); ext.sendTo?.('rows', {rows: [tb.head, ...tb.rows], name: tb.title}, {anchor: t, title: tb.title}); return; }
            if (t.matches('[data-tc-do="compare"]')) { VUES()?.compareMenu(t, vctx); return; }
            if (t.matches('[data-tc-do="alert"]')) { VUES()?.addAlert(vctx); return; }
            if (t.matches('[data-tc-cmpshow]')) { if (cur.cmp) { cur.cmp.show = t.dataset.tcCmpshow; drawResults(); } return; }
            if (t.matches('[data-tc-cmpclose]')) { cur.cmp = null; drawResults(); return; }
            if (t.matches('[data-tc-cmpopen]')) { const it = VUES()?.cmpItem(cur.cmp, t.dataset.tcCmpopen); if (it) openItem(it); return; }
            if (t.matches('[data-tc-alert-see]')) { VUES()?.seeAlert(t.dataset.tcAlertSee, vctx); return; }
            if (t.matches('[data-tc-alert-del]')) { VUES()?.delAlert(t.dataset.tcAlertDel, vctx); return; }
            if (t.matches('[data-tc-addcrit]')) { cur.crit = !cur.crit; drawCrit(); if (cur.crit) root.querySelector('[data-tc-crit]')?.scrollIntoView({block: 'nearest', behavior: 'smooth'}); return; }
            if (t.matches('[data-tc-unchip]')) { unchip(t.dataset.tcUnchip); return; }
            if (t.matches('[data-tc-toggle]')) { const k = t.dataset.tcToggle; if (cur.closed.has(k)) cur.closed.delete(k); else cur.closed.add(k); drawResults(); root.querySelector(`[data-tc-toggle="${k}"]`)?.focus(); return; }
            if (t.matches('[data-tc-more]')) { cur.more.add(t.dataset.tcMore); drawResults(); return; }
            if (t.matches('[data-tc-open]')) { const it = findItem(t.dataset.tcOpen); if (it) openItem(it); return; }
            if (t.matches('[data-tc-person]')) { openItem({k: 'person', id: Number(t.dataset.tcPerson)}); return; }
            if (t.matches('[data-tc-act="basket"]')) { toBasket(t); return; }
            if (t.matches('[data-tc-act="list"]')) { toList(); return; }
            if (t.matches('[data-tc-act="save"]')) { saveSearch(); return; }
            if (t.matches('[data-tc-act="export"]') && !ext.researchBar?.bindExportPrint) { const tb = exportTable(); ext.researchBar?.csvDownload?.('tout-chercher.csv', [tb.head, ...tb.rows]); return; }
            if (t.matches('[data-tc-run]')) { const s = savedList().find(x => x.id === t.dataset.tcRun); if (s) { cur.o = {...blankO(), ...clone(s.o || {})}; drawCrit(); run(s.q || '', null); scheduleExplain(); } return; }
            if (t.matches('[data-tc-del]')) { delSaved(t.dataset.tcDel); return; }
        });
        if (!cur.choices) loadChoices();
        scheduleExplain();
        if (!cur.res) input.focus();
    }
    ext.toutChercher = {page, run, openItem /* ▦ 🔎 du haut (app-carres-suite.js) */, stop: () => stop(), highlight: (text, terms) => highlight(text, regexes(terms)), state: () => cur, drawSaved: () => drawSaved(), drawHelp: () => drawHelp()}; // drawSaved/drawHelp : 🔎 « mon »
})();
