/* LCNDA — 🗂 Les modèles d'enquête (docs/design/recherche-origines.html, parties A et A bis).
 *  - 362 modèles fournis en 34 familles (+ « Enquête vide »), chargés à la demande (app-a-la-demande.js, groupe « enqModeles » :
 *    enquete-modeles-data-guerres.js, -metiers.js, -autres.js). Chaque modèle : clé, icône, famille, nom, une ligne « quand s'en servir »,
 *    sa question de départ ({name}), sa page de départ (les blocs de la page à la carte, heritage-enquete-perso.js), ses pistes préparées
 *    (sources officielles nommées, jamais d'adresse web), « sobre » (sujet sensible : archives officielles seulement, pas d'annonce d'office)
 *    et « confidentiel d'office » (🧭 origines, 🤝 cousin vivant). Les 3 modèles de toujours gardent leur clé (parents, soldat, emigre, vide).
 *  - 🗂 « Nouvelle enquête depuis un modèle » (openPicker) : ⭐ les plus utilisés et mes modèles en haut, puis les familles pliées sous
 *    « 🎖 Guerres et armées » (par période), « 🛠 Métiers » (par sous-famille) et les autres ; 🔍 cherche dans les noms, usages et pistes.
 *  - 🗂 « Modèles d'enquête » (openManager) : ＋ Créer (vierge ou à partir d'un modèle, sans créer d'enquête), ✎ Modifier (onglets Blocs /
 *    Pistes préparées / Question et réglages ; bandeau « Tu modifies un modèle, pas une enquête »), ⧉ Dupliquer, 🎨 Icône, 🙈 Cacher un
 *    modèle fourni, ↺ Remettre comme à l'origine (modèle fourni « modifié » ; une mise à jour de l'app n'écrase jamais ma version, elle
 *    est signalée « nouveautés disponibles »), 🗑 Supprimer (↶ Annuler), ⤓ Exporter / ⤒ Importer (.lcnda-modele, sans contenu privé).
 *  - Mes modèles sont rangés dans la généalogie (lib/enquete_modeles.php) ; ceux du navigateur (localStorage genealogie-enquete-modeles)
 *    y passent une fois, sans rien perdre (le navigateur garde sa copie).
 *  - 🧭 « Retrouver ses origines / un proche perdu » : « Quelle est ta situation ? » coche les démarches, 14 blocs posés, ⛔ non retirable,
 *    🔐 confidentiel d'office (jamais en consultation ni pour les invités du réseau local ; le site de famille et le partage n'ont pas
 *    d'enquêtes), et un mot de passe en plus, facultatif (comme celui de la généalogie, lib/verrou.php).
 * API : window.LCNDA_EXT.enqModeles. Essais : tests/test-enquete-modeles.js */
(() => {
    'use strict';
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const UI = () => window.LCNDA_UI || {};
    const X = () => ext.blocsCommuns;
    const X7 = () => ext.blocsCommuns7;
    const EP = () => ext.enqPerso;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const arr = v => (Array.isArray(v) ? v : []);
    const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
    const clone = o => JSON.parse(JSON.stringify(o ?? null));
    const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const fold = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    const kiosk = () => document.body.classList.contains('is-kiosk');
    const toast = (m, k) => A().toast?.(m, k);
    const MKEY = 'genealogie-enquete-modeles', UIKEY = 'genealogie-enquete-modeles-ui';
    const lsGet = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v ?? d; } catch (_) { return d; } };
    const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} };
    const postR = (action, body) => A().api(action, {}, {method: 'POST', body}).then(r => (r && r.result !== undefined ? r.result : r));
    const confCache = new Map(); // 🔐 ce qu'on sait déjà de chaque enquête (confidentielle, mot de passe)
    const mPost = (op, body = {}) => { if (body.investigation_id) confCache.delete(Number(body.investigation_id)); return postR('enquete_modeles', {op, ...body}); };
    const btn = (attrs, html, cls = 'button small secondary', title = '') => `<button type="button" class="${cls}" ${attrs}${title ? ` title="${esc(title)}" aria-label="${esc(title)}"` : ''}>${html}</button>`;
    const mini = (attrs, html, title) => btn(attrs, html, 'icon-button small', title);

    /* ═════════ les familles et leurs grands titres ═════════ */
    const GROUPS = [['guerres', '🎖', 'Guerres et armées', 'par période'], ['metiers', '🛠', 'Métiers', 'par sous-famille'], ['autres', '📚', 'Autres familles', '']];
    const FAV = ['parents', 'soldat', 'emigre', 'origines', 'vide']; // ⭐ les plus utilisés (en haut, toujours ouverts)
    const CONF_KEYS = ['origines', 'cousin'];
    const DEMARCH_FOR = {'fusille-et-sa-rehabilitation': ['shd', 'decl'], 'pupille-de-la-nation': ['onac', 'ad'], 'veuve-de-guerre-pensions': ['pens', 'onac'], 'francais-de-l-etranger': ['scec'],
        'etranger-naturalise': ['natur', 'ad'], disparu: ['decl', 'ad'], 'changement-de-nom': ['nom'], 'sejour-en-asile': ['hosp'], 'genealogie-successorale-une-recherche-d': ['notaire', 'ad']};
    const SITUATIONS = [['sousx', 'Je suis né(e) sous X', ['cnaop', 'ase', 'mat', 'acte', 'ad']], ['adopte', 'J’ai été adopté(e)', ['cnaop', 'acte', 'jug', 'ase', 'ad']],
        ['ase', 'J’ai été placé(e) à l’aide sociale à l’enfance', ['ase', 'acte', 'ad', 'cnaop']], ['parent', 'Je cherche un parent', ['acte', 'ad', 'cnaop']],
        ['fratrie', 'Je cherche un frère ou une sœur', ['cnaop', 'ase', 'acte', 'ad']], ['enfant', 'Je cherche mon enfant', ['cnaop', 'ase', 'jug', 'ad']]];
    const NEG_WHY = [['', '—'], ['gap', 'Registre lacunaire ou manquant'], ['illegible', 'Illisible ou abîmé'], ['wrong_place', 'Mauvaise commune ou mauvaise paroisse'], ['dates', 'Dates incompatibles'], ['not_online', 'Pas encore en ligne'], ['other', 'Autre raison']];

    /* ═════════ les données (à la demande) ═════════ */
    let DATA = null, dataP = null;
    function loadData() {
        if (DATA) return Promise.resolve(DATA);
        if (dataP) return dataP;
        const L = window.LCNDA_LAZY;
        const done = () => { const D = window.LCNDA_ENQ_MODELES_DATA || {}; if (!D.guerres || !D.metiers || !D.autres) throw new Error(T('Les modèles d’enquête n’ont pas pu être chargés.'));
            const fams = [...D.guerres.fams, ...D.metiers.fams, ...D.autres.fams], tpls = [...D.guerres.tpls, ...D.metiers.tpls, ...D.autres.tpls];
            DATA = {fams, tpls, q: {...D.autres.q, ...D.guerres.q, ...D.metiers.q}, byKey: Object.fromEntries(tpls.map(t => [t.k, t])), famOf: Object.fromEntries(fams.map(f => [f.id, f]))}; return DATA; };
        dataP = (L?.load ? L.load('enqModeles') : Promise.resolve(false)).then(done).catch(e => { dataP = null; throw e; });
        return dataP;
    }

    /* ═════════ la mémoire : mes modèles, mes modèles fournis modifiés, cachés (lib/enquete_modeles.php) ═════════ */
    let STORE = {mine: [], edits: {}, hidden: [], migrated: []}, storeP = null, storeOk = false;
    async function loadStore(force = false) {
        if (storeOk && !force) return STORE;
        if (storeP && !force) return storeP;
        storeP = (async () => {
            try { const r = await A().api('enquete_modeles', {op: 'list'}); setStore(r); } catch (_) { /* hors ligne : rien */ }
            if (!kiosk()) await migrate().catch(() => {});
            storeOk = true; storeP = null; return STORE;
        })();
        return storeP;
    }
    const setStore = r => { if (r && r.mine) STORE = {mine: arr(r.mine), edits: obj(r.edits), hidden: arr(r.hidden), migrated: arr(r.migrated)}; };
    /** 🚚 une fois : les modèles du navigateur passent dans la généalogie (le navigateur garde sa copie : rien n'est perdu) */
    async function migrate() {
        const local = arr(lsGet(MKEY, [])).filter(m => m && /^m_[A-Za-z0-9]{1,40}$/.test(String(m.id)) && m.name);
        const todo = local.filter(m => !STORE.migrated.includes(m.id));
        if (!todo.length) return 0;
        const r = await mPost('migrate', {models: todo}); setStore(r.list);
        if (r.migrated) toast(T('{n} modèle(s) de ce navigateur rangé(s) dans la généalogie', {n: r.migrated}));
        return r.migrated;
    }
    const mine = () => STORE.mine.slice();

    /* ═════════ un modèle, tel qu'on le montre ═════════ */
    const sig = rec => { const s = JSON.stringify(rec); let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
    function builtin(rec) {
        const f = DATA?.famOf[rec.f] || {};
        const t = {key: rec.k, src: 'builtin', rec, icon: rec.i, name: T(rec.n), use: T(rec.u), fam: rec.f, group: f.g || 'autres',
            question: rec.q ? T(rec.q) : (DATA?.q[f.g === 'autres' ? rec.f : f.g] ? T(DATA.q[f.g === 'autres' ? rec.f : f.g]) : ''), title: rec.t || '',
            items: arr(rec.p).map(([k, ti, st]) => [k, T(ti), st, '']), perso: null, conf: !!rec.c, sobre: !!rec.s, keep: !!rec.x, edited: false, hidden: STORE.hidden.includes(rec.k), news: false};
        const e = STORE.edits[rec.k];
        if (e) Object.assign(t, {name: e.name || t.name, icon: e.icon || t.icon, use: e.use ?? t.use, question: e.question ?? t.question, items: arr(e.items), perso: obj(e.perso), conf: !!e.conf, sobre: !!e.sobre, edited: true, news: !!e.base && e.base !== sig(rec)});
        return t;
    }
    const mineTpl = m => ({key: 'm:' + m.id, model: m.id, src: 'mine', icon: m.icon || '🧩', name: m.name, use: m.use || '', fam: m.fam || '', group: 'mine', question: m.question || '', title: m.title || '',
        items: arr(m.items), perso: obj(m.perso), conf: !!m.conf, sobre: !!m.sobre, keep: false, edited: false, hidden: false, news: false,
        hint: [T('mon modèle'), arr(m.items).length ? T('{n} pistes préparées', {n: arr(m.items).length}) : ''].filter(Boolean).join(' · ')});
    /** tous les modèles fournis (même cachés), puis les miens */
    const builtins = () => (DATA ? DATA.tpls.map(builtin) : []);
    const all = ({withHidden = false} = {}) => [...builtins().filter(t => withHidden || !t.hidden), ...STORE.mine.map(mineTpl)];
    const byKey = key => (String(key).startsWith('m:') ? (STORE.mine.find(m => 'm:' + m.id === key) ? mineTpl(STORE.mine.find(m => 'm:' + m.id === key)) : null) : DATA?.byKey[key] ? builtin(DATA.byKey[key]) : null);
    const searchText = t => fold([t.name, t.use, ...t.items.map(x => x[1]), DATA?.famOf[t.fam] ? T(DATA.famOf[t.fam].n) : ''].join(' '));
    function search(q, list = all()) { const w = fold(q).split(/\s+/).filter(Boolean); return w.length ? list.filter(t => { const s = searchText(t); return w.every(x => s.includes(x)); }) : list; }

    /* ═════════ la page de départ d'un modèle fourni ═════════ */
    const keysOf = () => { const P = EP(); return {BK: arr(P?.BUILTIN).map(b => b[0]), MOREK: arr(P?.MORE).map(m => m[0]), W: Object.fromEntries(arr(P?.BUILTIN).map(b => [b[0], b[4]]))}; };
    const layoutV = () => { try { return EP()?.eff ? EP().eff({layout: {order: [], hidden: []}}).layout.v : 2; } catch (_) { return 2; } };
    function customOf(kind, title, icon, extra = {}) {
        const L = X(), k = L?.KINDS?.[kind] ? kind : ['list', 'text', 'budget'].includes(kind) ? kind : 'text';
        return {id: uid('c_'), kind: k, title: String(title || T(L?.KINDS?.[k]?.[1] || 'Cadre')).slice(0, 80), icon: String(icon || L?.KINDS?.[k]?.[0] || '📝').slice(0, 8), text: '', items: [], ...(L?.KINDS?.[k] ? L.fresh(k) : {}), ...extra};
    }
    function pageOfBlocks(blocks, key) {
        const {BK, MOREK} = keysOf(), OFF0 = ['progress', ...MOREK], L = X();
        const order = ['persons', 'question', 'known', 'documents'], hidden = OFF0.slice(), custom = [], widths = {}, folded = [], added = [], top = [];
        const show = k => { if (!BK.includes(k)) return; const i = hidden.indexOf(k); if (i >= 0) hidden.splice(i, 1); if (OFF0.includes(k) && !added.includes(k)) added.push(k); if (!order.includes(k)) order.push(k); };
        for (const b of arr(blocks)) {
            if (typeof b === 'string') { if (b.startsWith('@')) show(b.slice(1)); continue; }
            const [kind, icon, title, fields] = b;
            let extra = {};
            if (kind === 'fields' && Array.isArray(fields)) extra = {fields: fields.map(n => ({id: uid('k'), n: T(n), t: 'text', v: ''}))};
            if (kind === 'demarch' && DEMARCH_FOR[key] && X7()) { const steps = DEMARCH_FOR[key].map(X7().stepOf).filter(Boolean); extra = {steps, tasks: []}; }
            if (kind === 'limits') extra = {keep: CONF_KEYS.includes(key)};
            const c = customOf(kind, T(title), icon, extra);
            custom.push(c);
            if (kind === 'limits') { top.push(c.id); folded.push(c.id); widths[c.id] = '12'; continue; }
            order.push(c.id);
            if (arr(L?.WIDE).includes(c.kind)) widths[c.id] = '12';
        }
        const tail = ['journal', 'negatives', 'pieces', 'diagrams', 'boards', 'conclusion'];
        const fin = [...top, ...order, ...tail.filter(k => !order.includes(k)), ...BK.filter(k => !order.includes(k) && !tail.includes(k))];
        return {layout: {order: fin, hidden, widths, folded, parent: {}, added, v: layoutV()}, custom, groups: [], fb: [], ...(key ? {tpl: {key}} : {})};
    }
    /** 🧭 « Retrouver ses origines / un proche perdu » : 14 blocs déjà posés ; sit : la situation choisie (les démarches qui vont avec) */
    function pageOrigines(sit = 'sousx') {
        const {BK, MOREK} = keysOf(), OFF0 = ['progress', ...MOREK], K7 = X7();
        const s = SITUATIONS.find(x => x[0] === sit) || SITUATIONS[0];
        const lim = customOf('limits', T('Ce que l’outil ne fera jamais'), '⛔', {keep: true});
        const kan = customOf('kanban', T('Tableau d’avancement'), '🧷', {cols: ['À faire', 'En cours', '⏳ En attente de réponse', 'Fait', '✅ Bonnes pistes', '❌ Fausses pistes'].map(n => ({id: uid('k'), n: T(n)})), cards: []});
        const dem = customOf('demarch', T('Démarches officielles'), '🏛', {steps: K7 ? s[2].map(K7.stepOf).filter(Boolean) : [], tasks: []});
        const fri = customOf('timeline', T('Frise et journal'), '📅');
        const sec = customOf('more', T('Le secret de la mère'), '🤝', {lock: true, sum: T('Le secret de la mère est respecté'), text: [
            T('En France, une femme peut accoucher dans le secret. Ce choix est protégé par la loi.'),
            T('Le CNAOP fait l’intermédiaire : s’il retrouve la mère, il lui demande si elle accepte que son identité soit donnée. Son identité n’est révélée que si elle est d’accord (les cas particuliers, comme un parent décédé, sont expliqués par le CNAOP ↗).'),
            T('Une mère peut aussi, à tout moment, lever le secret elle-même ou laisser des renseignements qui ne disent pas qui elle est.'),
            T('Notre outil ne cherche jamais à contourner ce secret. Il t’aide à faire les démarches officielles, à ranger ce que tu reçois et à suivre où tu en es.'),
            T('Chaque étape est à vérifier sur le site officiel ↗ : les règles peuvent changer.')].join('\n\n')});
        const doc = customOf('files', T('Documents reçus'), '📄');
        const nid = customOf('fields', T('Éléments non identifiants'), '🧩', {fields: ['Âge de la mère à la naissance', 'Région', 'Circonstances', 'Santé', 'Métier ou études', 'Description', 'D’où vient chaque élément (pièce, page)'].map(n => ({id: uid('k'), n: T(n), t: 'text', v: ''}))});
        const mail = customOf('mail', T('Courriers et contacts'), '✉️');
        const adn = customOf('more', T('ADN : la loi'), '🧬', {lock: true, sum: T('ADN : la loi française d’abord'), text: [
            T('En France, faire un test génétique en dehors d’un cadre médical ou judiciaire est interdit (une amende est prévue). Les tests vendus en ligne pour trouver de la famille n’y sont donc pas légaux.'),
            T('Si tu as déjà des résultats, l’app peut les ranger (onglet 🧬 ADN de la fiche de la personne : rien n’est envoyé ailleurs). L’app n’encourage jamais à faire un test, ne propose pas de lien pour en acheter un et n’envoie aucun fichier ADN où que ce soit.'),
            T('À vérifier sur le site officiel ↗ : les règles peuvent changer.')].join('\n\n')});
        const priv = customOf('priv', T('Journal intime'), '📔');
        const meet = customOf('list', T('Préparer une rencontre'), '🤝', {items: K7 ? K7.readyItems('meet') : []});
        const shown = [lim.id, 'question', kan.id, dem.id, fri.id, 'journal', sec.id, doc.id, nid.id, 'proscons', mail.id, adn.id, priv.id, meet.id];
        const order = [...shown, ...BK.filter(k => !shown.includes(k))];
        const hidden = BK.filter(k => !shown.includes(k));
        const widths = {[lim.id]: '12', [kan.id]: '12', [dem.id]: '12', [fri.id]: '12', journal: '12', [sec.id]: '6', [doc.id]: '6', [nid.id]: '6', proscons: '12', [mail.id]: '12', [adn.id]: '6', [priv.id]: '6', [meet.id]: '6'};
        return {layout: {order, hidden, widths, folded: [lim.id, adn.id], parent: {}, added: OFF0.filter(k => shown.includes(k)), v: layoutV()},
            custom: [lim, kan, dem, fri, sec, doc, nid, mail, adn, priv, meet], groups: [], fb: [], tpl: {key: 'origines', sobre: 1}};
    }
    /** la page de départ d'un modèle (fourni ou à moi) ; un bloc « annonces » (📣) n'est posé que s'il existe */
    function pageOf(t, opts = {}) {
        if (t.perso && Object.keys(t.perso).length) { const p = clone(t.perso); renewIds(p); return p; }
        if (t.src !== 'builtin') return null;
        if (t.key === 'vide') return null;
        if (t.key === 'origines') return pageOrigines(opts.sit);
        const p = pageOfBlocks(t.rec.b, t.key);
        if (t.sobre) p.tpl = {...obj(p.tpl), sobre: 1}; // 🕊 sujet sensible : le bouton 📣 peut ne rien proposer d'office (heritage-annonce.js)
        return p;
    }
    /** de nouveaux numéros pour les cadres (une page de modèle sert plusieurs fois) */
    function renewIds(p) {
        const map = {};
        p.custom = arr(p.custom).map(c => { const id = uid('c_'); map[c.id] = id; return {...c, id}; });
        const L = obj(p.layout); const sw = k => map[k] || k;
        if (L.order) L.order = arr(L.order).map(sw); if (L.hidden) L.hidden = arr(L.hidden).map(sw); if (L.folded) L.folded = arr(L.folded).map(sw); if (L.added) L.added = arr(L.added).map(sw);
        if (L.widths) L.widths = Object.fromEntries(Object.entries(obj(L.widths)).map(([k, v]) => [sw(k), v]));
        if (L.parent) L.parent = Object.fromEntries(Object.entries(obj(L.parent)).map(([k, v]) => [sw(k), v]));
        return p;
    }

    /* ═════════ créer une enquête depuis un modèle ═════════ */
    async function createFrom(t, {pid, title, pname = '', sit = '', lock = null} = {}) {
        if (kiosk()) throw new Error(T('Mode consultation : rien ne peut être modifié.'));
        const question = t.question ? T(t.question, {name: pname || title}) : '';
        const r = await postR('save_investigation', {person_id: pid, title, question, known_facts: '', documents: '', status: 'open'});
        const id = Number(r.id);
        for (const [kind, ttl, status, url] of t.items) await postR('add_investigation_item', {investigation_id: id, kind, title: ttl, status, url: url || ''});
        const perso = pageOf(t, {sit});
        if (perso) await postR('enquetes_plus', {op: 'perso_save', investigation_id: id, perso});
        if (t.conf) await mPost('conf_set', {investigation_id: id, conf: 1, tpl: t.key});
        if (lock && lock.password) { try { await mPost('lock_set', {investigation_id: id, password: lock.password, password2: lock.password2}); } catch (e) { toast(e.message, 'error'); } }
        return id;
    }
    function goTo(id) {
        const st = A().state; if (!st) return;
        st.module = st.module || 'enquetes'; st.enquetesTab = 'enquetes'; st.currentInvestigationId = id; st.investigationFolderId = 0;
        A().persistUiState?.(); A().renderSidebar?.(); window.LCNDA_PARTS?.renderInvestigations?.();
    }

    /* ═════════ 🗂 « Nouvelle enquête depuis un modèle » ═════════ */
    const uiPrefs = () => obj(lsGet(UIKEY, {}));
    const cardHtml = (t, checked) => {
        const badges = [t.sobre ? `<span class="enqm-badge is-sobre" title="${esc(T('Sujet sensible : archives officielles seulement, ton neutre'))}">🕊 ${esc(T('sobre'))}</span>` : '', t.conf ? `<span class="enqm-badge is-conf">🔐 ${esc(T('confidentiel'))}</span>` : '', t.edited ? `<span class="enqm-badge is-edit">${esc(T('modifié'))}</span>` : ''].join('');
        const sub = t.src === 'mine' ? t.hint : [t.use, t.items.length ? T('{n} pistes préparées', {n: t.items.length}) : T('Rien de prérempli')].filter(Boolean).join(' · ');
        return `<label class="enq-tpl enqm-card${t.src === 'mine' ? ' is-model' : ''}" data-enqm-card data-enqm-s="${esc(searchText(t))}"><input type="radio" name="tpl" value="${esc(t.key)}"${checked ? ' checked' : ''}><span class="enq-tpl-ico" aria-hidden="true">${esc(t.icon)}</span><span class="enqm-card-t"><b>${esc(t.name)}</b>${badges}<small class="muted">${esc(sub)}</small></span>${t.src === 'mine' ? `<span class="enq-tpl-acts">${mini(`data-enq-tpl-ren="${esc(t.model)}"`, '✎', T('Renommer ce modèle'))}${mini(`data-enq-tpl-del="${esc(t.model)}"`, '🗑', T('Supprimer ce modèle'))}</span>` : ''}</label>`;
    };
    function listHtml(cur) {
        const list = all(), favs = FAV.map(byKey).filter(t => t && !t.hidden), mines = list.filter(t => t.src === 'mine');
        const open = arr(uiPrefs().open);
        const famBlock = f => { const ts = list.filter(t => t.src === 'builtin' && t.fam === f.id && !FAV.includes(t.key)); if (!ts.length) return '';
            return `<details class="enqm-fam" data-enqm-fam="${esc(f.id)}"${open.includes(f.id) ? ' open' : ''}><summary><span aria-hidden="true">${esc(f.i)}</span> ${esc(T(f.n))} <small>· ${ts.length}</small></summary>${f.note ? `<p class="muted enqm-note">ℹ️ ${esc(T(f.note))}</p>` : ''}<div class="enqm-cards">${ts.map(t => cardHtml(t, t.key === cur)).join('')}</div></details>`; };
        const grp = ([g, ic, n, sub]) => { const fs = DATA.fams.filter(f => f.g === g).map(famBlock).filter(Boolean); if (!fs.length) return '';
            const cnt = list.filter(t => t.src === 'builtin' && t.group === g && !FAV.includes(t.key)).length;
            return `<section class="enqm-grp" data-enqm-grp="${g}"><h3>${ic} ${esc(T(n))} <small>· ${cnt}${sub ? ' · ' + esc(T(sub)) : ''}</small></h3>${fs.join('')}</section>`; };
        return `<section class="enqm-grp is-fav" data-enqm-grp="fav"><h3>⭐ ${esc(T('Les plus utilisés'))}</h3><div class="enqm-cards">${favs.map(t => cardHtml(t, t.key === cur)).join('')}</div></section>
            ${mines.length ? `<section class="enqm-grp is-mine" data-enqm-grp="mine"><h3>🧩 ${esc(T('Mes modèles'))} <small>· ${mines.length}</small></h3><div class="enqm-cards">${mines.map(t => cardHtml(t, t.key === cur)).join('')}</div></section>` : ''}
            ${GROUPS.map(grp).join('')}<p class="muted enqm-none" data-enqm-none hidden>${esc(T('Aucun modèle ne correspond.'))} ${btn('data-enqm-create', `＋ ${esc(T('Créer un modèle'))}`)}</p>`;
    }
    function filterList(box, q) {
        const w = fold(q).split(/\s+/).filter(Boolean); let shown = 0;
        box.querySelectorAll('[data-enqm-card]').forEach(c => { const ok = w.every(x => c.dataset.enqmS.includes(x)); c.hidden = !ok; if (ok) shown++; });
        box.querySelectorAll('[data-enqm-fam]').forEach(d => { const any = !!d.querySelector('[data-enqm-card]:not([hidden])'); d.hidden = !any; if (w.length && any) d.open = true; });
        box.querySelectorAll('[data-enqm-grp]').forEach(g => { g.hidden = !g.querySelector('[data-enqm-card]:not([hidden])'); });
        const none = box.querySelector('[data-enqm-none]'); if (none) none.hidden = shown > 0;
        return shown;
    }
    async function openPicker() {
        if (kiosk()) return;
        try { await Promise.all([loadData(), loadStore()]); } catch (e) { toast(e.message, 'error'); return; }
        const P = window.LCNDA_PICKER, st = A().state || {};
        const dlg = document.createElement('dialog'); dlg.className = 'modal enq-tpl-dialog enqm-picker';
        dlg.innerHTML = `<form method="dialog" novalidate><div class="modal-head"><div><span class="eyebrow">${esc(T('ENQUÊTES'))}</span><h2>🗂 ${esc(T('Nouvelle enquête depuis un modèle'))}</h2></div><button type="button" class="icon-button" data-x aria-label="${esc(T('Fermer'))}">×</button></div>
            <label class="enqm-search"><span class="sr-only">${esc(T('Chercher un modèle'))}</span><input type="search" data-enqm-q placeholder="${esc(T('🔍 Chercher un modèle (nom, usage, piste)…'))}" autocomplete="off"></label>
            <div class="enq-tpl-list enqm-list" role="radiogroup" aria-label="${esc(T('Les modèles'))}">${listHtml('parents')}</div>
            <div class="enqm-orig" data-enqm-orig hidden><label>${esc(T('Quelle est ta situation ?'))}<select name="enqm_sit">${SITUATIONS.map(([k, n]) => `<option value="${k}">${esc(T(n))}</option>`).join('')}</select></label><small class="muted">${esc(T('La réponse coche les bonnes démarches. L’enquête sera confidentielle d’office.'))}</small>
                <label class="checkbox-line"><input type="checkbox" name="enqm_lock"> 🔐 ${esc(T('Demander un mot de passe pour ouvrir ce dossier (facultatif)'))}</label>
                <div class="form-grid" data-enqm-lockf hidden><label>${esc(T('Mot de passe'))}<input type="password" name="enqm_pw" autocomplete="new-password" minlength="8"></label><label>${esc(T('Encore une fois'))}<input type="password" name="enqm_pw2" autocomplete="new-password" minlength="8"></label><small class="muted span-2">${esc(T('Le fichier de la généalogie n’est pas chiffré : pour plus de sûreté, chiffre ton disque.'))}</small></div></div>
            <div class="form-grid"><div class="span-2"><span class="pk-lab">${esc(T('Personne cherchée'))}</span>${P?.pickerField ? P.pickerField({name: 'enq_tpl_person', kind: 'person', value: Number(st.currentPersonId) || null}) : '<input name="enq_tpl_person" type="number">'}</div>
            <label class="span-2">${esc(T('Titre'))}<input name="title" data-enq-tpl-title maxlength="300"></label></div>
            <div class="modal-actions">${btn('data-enqm-manager', `🗂 ${esc(T('Modèles d’enquête…'))}`)}<span class="spacer"></span><button type="button" class="button secondary" data-x>${esc(T('Annuler'))}</button><button type="submit" class="button" data-enq-tpl-go>${esc(T('Créer l’enquête'))}</button></div></form>`;
        document.body.appendChild(dlg);
        const box = dlg.querySelector('.enq-tpl-list'), q = dlg.querySelector('[data-enqm-q]'), titleIn = dlg.querySelector('[data-enq-tpl-title]');
        const tpl = () => byKey(dlg.querySelector('[name=tpl]:checked')?.value) || byKey('parents');
        const relist = () => { const cur = dlg.querySelector('[name=tpl]:checked')?.value; box.innerHTML = listHtml(byKey(cur) ? cur : 'parents'); filterList(box, q.value); };
        let pname = '', touched = false;
        const fill = () => { const t = tpl(); dlg.querySelector('[data-enqm-orig]').hidden = t.key !== 'origines'; if (touched) return; titleIn.value = t.title ? T(t.title, {name: pname || T('…')}) : t.key === 'vide' ? '' : `${t.name}${pname ? ' — ' + pname : ''}`; };
        q.addEventListener('input', () => filterList(box, q.value));
        q.addEventListener('keydown', ev => { if (ev.key === 'Enter') ev.preventDefault(); });
        box.addEventListener('toggle', ev => { const d = ev.target.closest?.('[data-enqm-fam]'); if (!d || q.value) return; const o = new Set(arr(uiPrefs().open)); d.open ? o.add(d.dataset.enqmFam) : o.delete(d.dataset.enqmFam); lsSet(UIKEY, {...uiPrefs(), open: [...o].slice(0, 40)}); }, true);
        dlg.addEventListener('click', async e => {
            if (e.target.closest('[data-x]')) { dlg.close(); return; }
            if (e.target.closest('[data-enqm-manager]')) { dlg.close(); openManager(); return; }
            if (e.target.closest('[data-enqm-create]')) { dlg.close(); openCreate(); return; }
            const r = e.target.closest('[data-enq-tpl-ren]'), d = e.target.closest('[data-enq-tpl-del]'); if (!r && !d) return; e.preventDefault();
            if (r) { await renameMine(r.dataset.enqTplRen); relist(); } else { await deleteMine(d.dataset.enqTplDel, relist); relist(); }
        });
        dlg.addEventListener('picker-change', e => { pname = e.detail?.item?.title || e.detail?.item?.name || ''; fill(); });
        titleIn.addEventListener('input', () => { touched = true; });
        dlg.addEventListener('change', e => { if (e.target.name === 'tpl') { touched = false; fill(); } if (e.target.name === 'enqm_lock') dlg.querySelector('[data-enqm-lockf]').hidden = !e.target.checked; });
        dlg.addEventListener('close', () => dlg.remove());
        const cur = st.currentPerson?.person; if (cur && Number(cur.id) === Number(st.currentPersonId)) pname = A().personName ? A().personName(cur) : '';
        fill();
        dlg.querySelector('form').addEventListener('submit', async e => {
            e.preventDefault();
            const t = tpl(), pid = Number(dlg.querySelector('[name=enq_tpl_person]')?.value) || 0, title = titleIn.value.trim() || t.name;
            if (!pid) { toast(T('Choisis la personne cherchée.'), 'error'); return; }
            const f = e.target; let lock = null;
            if (t.key === 'origines' && f.enqm_lock.checked) {
                if (String(f.enqm_pw.value).length < 8) { UI().fail ? UI().fail(f.enqm_pw, T('Le mot de passe doit faire au moins 8 caractères.')) : toast(T('Le mot de passe doit faire au moins 8 caractères.'), 'error'); return; }
                if (f.enqm_pw.value !== f.enqm_pw2.value) { UI().fail ? UI().fail(f.enqm_pw2, T('Les deux mots de passe ne sont pas les mêmes.')) : toast(T('Les deux mots de passe ne sont pas les mêmes.'), 'error'); return; }
                lock = {password: f.enqm_pw.value, password2: f.enqm_pw2.value};
            }
            const go = dlg.querySelector('[data-enq-tpl-go]'); go.disabled = true;
            try {
                const id = await createFrom(t, {pid, title, pname, sit: f.enqm_sit?.value || '', lock});
                dlg.close(); goTo(id);
                A().undoToast?.(T('Enquête « {title} » créée', {title}), {undo: async () => { await postR('delete_investigation', {id}); const s = A().state; if (Number(s?.currentInvestigationId) === id) s.currentInvestigationId = 0; if (s?.module === 'enquetes') window.LCNDA_PARTS?.renderInvestigations?.(); }});
            } catch (error) { go.disabled = false; toast(error.message, 'error'); }
        });
        dlg.showModal();
        return dlg;
    }

    /* ═════════ mes modèles : enregistrer (depuis une enquête), renommer, supprimer (↶) ═════════ */
    async function saveMine(m, msg) {
        if (kiosk()) return null;
        await loadStore();
        const r = await mPost('save_mine', {id: m.id && STORE.mine.some(x => x.id === m.id) ? m.id : '', tpl: m});
        setStore(r.list);
        const id = r.id;
        A().undoToast?.(msg || T('Modèle « {n} » enregistré : « 🗂 Depuis un modèle… »', {n: m.name}), {
            undo: async () => { const x = r.before ? await mPost('save_mine', {id, tpl: r.before}) : await mPost('delete', {id}); setStore(x.list); refreshOpen(); },
            redo: async () => { const x = await mPost('save_mine', {id, tpl: m}); setStore(x.list); refreshOpen(); }});
        refreshOpen();
        return id;
    }
    async function renameMine(id) {
        const m = STORE.mine.find(x => x.id === id); if (!m) return;
        const name = A().askText ? await A().askText({title: T('Renommer le modèle'), message: T('Nom du modèle'), value: m.name}) : null;
        const n = String(name ?? '').trim(); if (!n || n === m.name) return;
        await saveMine({...m, name: n.slice(0, 80)}, T('Modèle renommé'));
    }
    async function deleteMine(id, after) {
        const m = STORE.mine.find(x => x.id === id); if (!m) return;
        const r = await mPost('delete', {id}); setStore(r.list);
        A().undoToast?.(T('Modèle « {n} » supprimé', {n: m.name}), {undo: async () => { const x = await mPost('restore', {id}); setStore(x.list); after?.(); refreshOpen(); }, redo: async () => { const x = await mPost('delete', {id}); setStore(x.list); after?.(); refreshOpen(); }});
        refreshOpen();
    }
    /** le ⭐ « Enregistrer comme modèle » de la page d'une enquête (heritage-enquete-perso.js) : le modèle part dans la généalogie */
    const modelTemplates = () => STORE.mine.map(mineTpl);

    /* ═════════ 🗂 le gestionnaire « Modèles d'enquête » ═════════ */
    let mgr = null;
    const refreshOpen = () => { if (mgr?.open) mgr.paint(); };
    async function openManager() {
        try { await Promise.all([loadData(), loadStore()]); } catch (e) { toast(e.message, 'error'); return; }
        const ro = kiosk();
        const dlg = document.createElement('dialog'); dlg.className = 'modal enqm-manager';
        dlg.innerHTML = `<div class="modal-head"><div><span class="eyebrow">${esc(T('ENQUÊTES'))}</span><h2>🗂 ${esc(T('Modèles d’enquête'))}</h2></div><button type="button" class="icon-button" data-x aria-label="${esc(T('Fermer'))}">×</button></div>
            <div class="enqm-mtools"><label class="enqm-search"><span class="sr-only">${esc(T('Chercher un modèle'))}</span><input type="search" data-enqm-mq placeholder="${esc(T('🔍 Chercher un modèle (nom, usage, piste)…'))}" autocomplete="off"></label>
            ${ro ? '' : `${btn('data-enqm-new', `＋ ${esc(T('Créer un modèle'))}`, 'button small')}${btn('data-enqm-import', `⤒ ${esc(T('Importer un modèle…'))}`)}<input type="file" data-enqm-file accept=".lcnda-modele,application/json" hidden>`}</div>
            <div class="enqm-mbody" data-enqm-mbody></div>`;
        document.body.appendChild(dlg);
        const body = dlg.querySelector('[data-enqm-mbody]'), q = dlg.querySelector('[data-enqm-mq]');
        const row = t => {
            const badges = [t.src === 'mine' ? `<span class="enqm-badge">${esc(T('mon modèle'))}</span>` : `<span class="enqm-badge is-builtin">${esc(T('fourni'))}</span>`, t.edited ? `<span class="enqm-badge is-edit">${esc(T('modifié'))}</span>` : '', t.news ? `<span class="enqm-badge is-news" title="${esc(T('L’app a amélioré ce modèle : ta version est gardée. ↺ pour prendre la nouvelle.'))}">✨ ${esc(T('nouveautés disponibles'))}</span>` : '', t.hidden ? `<span class="enqm-badge is-hidden">🙈 ${esc(T('caché'))}</span>` : '', t.sobre ? `<span class="enqm-badge is-sobre">🕊 ${esc(T('sobre'))}</span>` : '', t.conf ? `<span class="enqm-badge is-conf">🔐 ${esc(T('confidentiel'))}</span>` : ''].join('');
            const k = esc(t.key);
            const acts = ro ? '' : [mini(`data-enqm-edit="${k}"`, '✎', T('Modifier')), mini(`data-enqm-dup="${k}"`, '⧉', T('Dupliquer')), t.src === 'mine' ? mini(`data-enqm-icon="${k}"`, '🎨', T('Icône')) : '', mini(`data-enqm-export="${k}"`, '⤓', T('Exporter')),
                t.src === 'builtin' ? mini(`data-enqm-hide="${k}"`, t.hidden ? '👁' : '🙈', T(t.hidden ? 'Remontrer ce modèle' : 'Cacher ce modèle')) : '', t.edited ? btn(`data-enqm-reset="${k}"`, `↺ ${esc(T('Remettre comme à l’origine'))}`) : '',
                t.src === 'mine' ? mini(`data-enqm-del="${k}"`, '🗑', T('Supprimer')) : ''].join('');
            return `<li class="enqm-row${t.hidden ? ' is-hidden' : ''}" data-enqm-card data-enqm-key="${k}" data-enqm-s="${esc(searchText(t))}"><span class="enqm-row-ico" aria-hidden="true">${esc(t.icon)}</span><span class="enqm-row-t"><b>${esc(t.name)}</b> ${badges}<small class="muted">${esc(t.use || t.hint || '')}</small></span><span class="enqm-row-a">${acts}</span></li>`;
        };
        const paint = () => {
            const list = all({withHidden: true}), mines = list.filter(t => t.src === 'mine');
            const fam = f => { const ts = list.filter(t => t.src === 'builtin' && t.fam === f.id); return ts.length ? `<details class="enqm-fam" data-enqm-fam="${esc(f.id)}"><summary><span aria-hidden="true">${esc(f.i)}</span> ${esc(T(f.n))} <small>· ${ts.length}</small></summary><ul class="enqm-rows">${ts.map(row).join('')}</ul></details>` : ''; };
            body.innerHTML = `<section class="enqm-grp is-mine" data-enqm-grp="mine"><h3>🧩 ${esc(T('Mes modèles'))} <small>· ${mines.length}</small></h3>${mines.length ? `<ul class="enqm-rows">${mines.map(row).join('')}</ul>` : `<p class="muted">${esc(T('Aucun modèle à toi pour l’instant : ＋ Créer un modèle, ou « 🗂 Enregistrer comme modèle » depuis une enquête.'))}</p>`}</section>
                ${GROUPS.map(([g, ic, n]) => `<section class="enqm-grp" data-enqm-grp="${g}"><h3>${ic} ${esc(T(n))}</h3>${DATA.fams.filter(f => f.g === g).map(fam).join('')}</section>`).join('')}<p class="muted" data-enqm-none hidden>${esc(T('Aucun modèle ne correspond.'))}</p>`;
            if (q.value) filterList(body, q.value);
        };
        mgr = {open: true, paint, dlg};
        paint();
        q.addEventListener('input', () => filterList(body, q.value));
        dlg.addEventListener('close', () => { if (mgr?.dlg === dlg) mgr = null; dlg.remove(); });
        const file = dlg.querySelector('[data-enqm-file]');
        file?.addEventListener('change', async () => { const f = file.files?.[0]; file.value = ''; if (!f) return; if (f.size > 200000) return toast(T('Fichier refusé : trop gros (200 Ko au plus) ou vide.'), 'error'); importText(await f.text()); });
        dlg.addEventListener('click', async ev => {
            if (ev.target.closest('[data-x]')) return dlg.close();
            const b = ev.target.closest('button'); if (!b || ro) return;
            const d = b.dataset;
            try {
                if (d.enqmNew !== undefined) return openCreate();
                if (d.enqmImport !== undefined) return file?.click();
                const t = byKey(d.enqmEdit || d.enqmDup || d.enqmIcon || d.enqmExport || d.enqmHide || d.enqmReset || d.enqmDel || ''); if (!t) return;
                if (d.enqmEdit) return openEditor(t);
                if (d.enqmDup) return openEditor(t, {dup: true});
                if (d.enqmExport) return exportTpl(t);
                if (d.enqmIcon) return pickIcon(b, t);
                if (d.enqmHide) return hideBuiltin(t.key, !t.hidden);
                if (d.enqmReset) return resetBuiltin(t.key);
                if (d.enqmDel) return deleteMine(t.model);
            } catch (e) { toast(e.message, 'error'); }
        });
        dlg.showModal();
        return dlg;
    }
    async function hideBuiltin(key, on) {
        const r = await mPost('hide', {key, on: on ? 1 : 0}); setStore(r.list); refreshOpen();
        const t = byKey(key);
        A().undoToast?.(T(on ? 'Modèle « {n} » caché' : 'Modèle « {n} » remontré', {n: t?.name || key}), {undo: async () => { const x = await mPost('hide', {key, on: on ? 0 : 1}); setStore(x.list); refreshOpen(); }, redo: async () => { const x = await mPost('hide', {key, on: on ? 1 : 0}); setStore(x.list); refreshOpen(); }});
    }
    async function resetBuiltin(key) {
        const r = await mPost('reset', {key}); setStore(r.list); refreshOpen();
        const before = r.before;
        A().undoToast?.(T('Modèle remis comme à l’origine'), {undo: async () => { if (!before) return; const x = await mPost('save_edit', {key, tpl: before}); setStore(x.list); refreshOpen(); }, redo: async () => { const x = await mPost('reset', {key}); setStore(x.list); refreshOpen(); }});
    }
    function pickIcon(anchor, t) {
        const apply = async v => { const icon = String(typeof v === 'string' ? v : v?.emoji || v?.value || '').slice(0, 16); if (!icon) return; const m = STORE.mine.find(x => x.id === t.model); if (m) await saveMine({...m, icon}, T('Icône changée')); };
        if (UI().iconPicker) return UI().iconPicker({anchor, emoji: true, value: t.icon, title: T('Icône du modèle'), onPick: apply});
        return A().askText?.({title: T('Icône du modèle'), value: t.icon}).then(v => v && apply(v));
    }

    /* ═════════ ＋ Créer un modèle : partir de quoi ? ═════════ */
    function openCreate() {
        if (kiosk()) return;
        const list = all();
        const dlg = document.createElement('dialog'); dlg.className = 'modal enqm-create';
        dlg.innerHTML = `<div class="modal-head"><div><span class="eyebrow">${esc(T('MODÈLES D’ENQUÊTE'))}</span><h2>＋ ${esc(T('Créer un modèle'))}</h2></div><button type="button" class="icon-button" data-x aria-label="${esc(T('Fermer'))}">×</button></div>
            <p>${esc(T('Partir de quoi ?'))} <small class="muted">${esc(T('Rien n’est créé dans la liste des enquêtes.'))}</small></p>
            <div class="enqm-cards">${btn('data-enqm-from=""', `📄 ${esc(T('Une page vierge'))}`, 'button small')}</div>
            <label class="enqm-search"><span class="sr-only">${esc(T('Chercher un modèle'))}</span><input type="search" data-enqm-cq placeholder="${esc(T('🔍 ou partir d’un modèle…'))}" autocomplete="off"></label>
            <ul class="enqm-rows enqm-from">${list.map(t => `<li data-enqm-card data-enqm-s="${esc(searchText(t))}"><button type="button" class="enqm-pick" data-enqm-from="${esc(t.key)}"><span aria-hidden="true">${esc(t.icon)}</span> ${esc(t.name)} <small class="muted">${esc(T(t.src === 'mine' ? '(à moi)' : '(fourni)'))}</small></button></li>`).join('')}</ul>`;
        document.body.appendChild(dlg);
        const q = dlg.querySelector('[data-enqm-cq]'), ul = dlg.querySelector('.enqm-from');
        const run = () => { const w = fold(q.value).split(/\s+/).filter(Boolean); ul.querySelectorAll('[data-enqm-card]').forEach(li => { li.hidden = !w.every(x => li.dataset.enqmS.includes(x)); }); };
        q.addEventListener('input', run);
        dlg.addEventListener('click', ev => {
            if (ev.target.closest('[data-x]')) return dlg.close();
            const b = ev.target.closest('[data-enqm-from]'); if (!b) return;
            const k = b.dataset.enqmFrom; dlg.close();
            if (!k) return openEditor(null, {blank: true});
            const t = byKey(k); if (t) openEditor(t, {dup: true});
        });
        dlg.addEventListener('close', () => dlg.remove());
        dlg.showModal();
        run();
        return dlg;
    }

    /* ═════════ ✎ l'éditeur de modèle : Blocs · Pistes préparées · Question et réglages ═════════ */
    const WIDTHS = [['12', 'Pleine largeur'], ['8', '⅔'], ['6', '½'], ['4', '⅓']];
    const ITEM_KINDS = [['source', '📚 Source'], ['link', '↗ Site officiel'], ['lead', '🔦 Piste'], ['document', '📄 Document'], ['note', '📝 Note']];
    const ITEM_ST = [['to_explore_priority', 'À explorer en priorité'], ['to_explore', 'À explorer']];
    function openEditor(t, {dup = false, blank = false} = {}) {
        if (kiosk()) return;
        const src = blank ? null : t;
        const pBase = src ? pageOf(src) : null;
        const {BK, MOREK, W} = keysOf();
        const perso = pBase || {layout: {order: [...BK], hidden: ['progress', ...MOREK], widths: {}, folded: [], parent: {}, added: [], v: layoutV()}, custom: [], groups: [], fb: []};
        perso.layout = {order: [], hidden: [], widths: {}, folded: [], parent: {}, added: [], ...obj(perso.layout)}; perso.custom = arr(perso.custom);
        BK.forEach(k => { if (!perso.layout.order.includes(k)) { perso.layout.order.push(k); if (!perso.layout.hidden.includes(k)) perso.layout.hidden.push(k); } });
        const draft = {name: src ? (dup ? T('Copie de « {name} »', {name: src.name}) : src.name) : T('Mon modèle'), icon: src?.icon || '🧩', use: src?.use || '', question: src?.question || '', title: src?.title || '',
            fam: src?.fam || '', items: clone(src?.items || []).map(x => [x[0], x[1], x[2], '']), conf: !!src?.conf, sobre: !!src?.sobre, perso};
        const editing = src && !dup ? src : null; // ✎ ce modèle-ci (sinon : un nouveau modèle à moi)
        const dlg = document.createElement('dialog'); dlg.className = 'modal enqm-editor';
        dlg.innerHTML = `<form method="dialog" novalidate><div class="modal-head"><div><span class="eyebrow">${esc(T('MODÈLES D’ENQUÊTE'))}</span><h2>✎ <span data-enqm-etitle></span></h2></div><button type="button" class="icon-button" data-x aria-label="${esc(T('Fermer'))}">×</button></div>
            <p class="enqm-banner">✏️ ${esc(T('Tu modifies un modèle, pas une enquête'))}${editing?.src === 'builtin' ? ` · <span>${esc(T(editing.edited ? 'modèle fourni modifié' : 'modèle fourni'))}</span>` : ''}</p>
            <div class="enqm-tabs" role="tablist">${[['blocs', '🧱 Blocs'], ['pistes', '🔦 Pistes préparées'], ['reglages', '❓ Question et réglages']].map(([k, n], i) => `<button type="button" role="tab" data-enqm-tab="${k}" aria-selected="${i === 0}">${esc(T(n))}</button>`).join('')}</div>
            <div class="enqm-pane" data-enqm-pane="blocs"></div><div class="enqm-pane" data-enqm-pane="pistes" hidden></div><div class="enqm-pane" data-enqm-pane="reglages" hidden></div>
            <div class="modal-actions">${editing?.edited ? btn('data-enqm-ereset', `↺ ${esc(T('Remettre comme à l’origine'))}`) : ''}<span class="spacer"></span><button type="button" class="button secondary" data-x>${esc(T('Annuler'))}</button><button type="submit" class="button" data-enqm-save>${esc(T('Enregistrer le modèle'))}</button></div></form>`;
        document.body.appendChild(dlg);
        const pane = k => dlg.querySelector(`[data-enqm-pane="${k}"]`);
        const label = k => { const c = draft.perso.custom.find(x => x.id === k); if (c) return `${c.icon || ''} ${c.title || ''}`; const b = arr(EP()?.BUILTIN).find(x => x[0] === k); if (b) return `${b[1]} ${T(b[2])}`; const g = arr(draft.perso.groups).find(x => x.id === k); return g ? `🗂 ${g.title}` : k; };
        const shownKeys = () => draft.perso.layout.order.filter(k => !draft.perso.layout.hidden.includes(k));
        const paintBlocs = () => {
            const L = draft.perso.layout, ks = shownKeys();
            pane('blocs').innerHTML = `<ol class="enqm-blocks">${ks.map((k, i) => { const c = draft.perso.custom.find(x => x.id === k), keep = c?.keep; const w = L.widths[k] || W[k] || '6';
                return `<li data-enqm-b="${esc(k)}"><span class="enqm-b-t">${esc(label(k))}${keep ? ` <small class="muted">🔒 ${esc(T('non retirable'))}</small>` : ''}</span><span class="enqm-b-a">${i ? mini(`data-enqm-bup="${esc(k)}"`, '↑', T('Plus haut')) : ''}${i < ks.length - 1 ? mini(`data-enqm-bdown="${esc(k)}"`, '↓', T('Plus bas')) : ''}<select data-enqm-bw="${esc(k)}" aria-label="${esc(T('Largeur'))}">${WIDTHS.map(([v, n]) => `<option value="${v}"${v === String(w) ? ' selected' : ''}>${esc(T(n))}</option>`).join('')}</select>${c ? mini(`data-enqm-bren="${esc(k)}"`, '🏷', T('Titre')) : ''}${keep ? '' : mini(`data-enqm-bdel="${esc(k)}"`, '✕', T('Retirer de ce modèle'))}</span></li>`; }).join('')}</ol>
                <p>${btn('data-enqm-badd', `＋ ${esc(T('Ajouter un bloc'))}`, 'button small')}</p>`;
        };
        const paintPistes = () => {
            pane('pistes').innerHTML = `<p class="muted">${esc(T('Les sources officielles sont nommées, sans adresse web : ↗ = un site officiel à ouvrir toi-même.'))}</p><ol class="enqm-items">${draft.items.map((it, i) => `<li data-enqm-i="${i}"><select data-enqm-ik="${i}" aria-label="${esc(T('Sorte'))}">${ITEM_KINDS.map(([v, n]) => `<option value="${v}"${v === it[0] ? ' selected' : ''}>${esc(T(n))}</option>`).join('')}</select><input data-enqm-it="${i}" maxlength="300" value="${esc(it[1])}" aria-label="${esc(T('La piste'))}"><select data-enqm-is="${i}" aria-label="${esc(T('État'))}">${ITEM_ST.map(([v, n]) => `<option value="${v}"${v === it[2] ? ' selected' : ''}>${esc(T(n))}</option>`).join('')}</select>${mini(`data-enqm-idel="${i}"`, '✕', T('Retirer'))}</li>`).join('')}</ol>
                <p>${btn('data-enqm-iadd', `＋ ${esc(T('Ajouter une piste'))}`, 'button small')}</p>`;
        };
        const paintReg = () => {
            const fams = DATA.fams;
            pane('reglages').innerHTML = `<div class="form-grid"><label class="span-2">${esc(T('Nom du modèle'))}<input name="enqm_name" maxlength="80" required value="${esc(draft.name)}"></label>
                <div><span class="pk-lab">${esc(T('Icône'))}</span> <button type="button" class="button small secondary enqm-iconbtn" data-enqm-picon>${esc(draft.icon)}</button></div>
                <label>${esc(T('Famille'))}<select name="enqm_fam"><option value="">—</option>${fams.map(f => `<option value="${esc(f.id)}"${f.id === draft.fam ? ' selected' : ''}>${esc(f.i)} ${esc(T(f.n))}</option>`).join('')}</select></label>
                <label class="span-2">${esc(T('Quand s’en servir (une ligne)'))}<input name="enqm_use" maxlength="300" value="${esc(draft.use)}"></label>
                <label class="span-2">${esc(T('Question de départ ({name} : la personne cherchée)'))}<textarea name="enqm_q" rows="3" maxlength="1000">${esc(draft.question)}</textarea></label>
                <label class="checkbox-line span-2"><input type="checkbox" name="enqm_conf"${draft.conf ? ' checked' : ''}> 🔐 ${esc(T('Confidentiel d’office (jamais en consultation ni pour les invités du réseau)'))}</label>
                <label class="checkbox-line span-2"><input type="checkbox" name="enqm_sobre"${draft.sobre ? ' checked' : ''}> 🕊 ${esc(T('Sujet sensible (sobre) : archives officielles seulement, pas d’annonce proposée d’office'))}</label></div>`;
        };
        const readReg = () => { const f = dlg.querySelector('form'); if (!f.enqm_name) return; draft.name = f.enqm_name.value.trim().slice(0, 80); draft.fam = f.enqm_fam.value; draft.use = f.enqm_use.value.trim().slice(0, 300); draft.question = f.enqm_q.value.trim().slice(0, 1000); draft.conf = f.enqm_conf.checked; draft.sobre = f.enqm_sobre.checked; };
        const head = () => { dlg.querySelector('[data-enqm-etitle]').textContent = `${draft.icon} ${draft.name}`; };
        paintBlocs(); paintPistes(); paintReg(); head();
        const L = () => draft.perso.layout;
        const move = (k, dir) => { const ks = shownKeys(), i = ks.indexOf(k), j = i + dir; if (j < 0 || j >= ks.length) return; const o = L().order, a = o.indexOf(ks[i]), b = o.indexOf(ks[j]); [o[a], o[b]] = [o[b], o[a]]; paintBlocs(); };
        const removeB = k => { const c = draft.perso.custom.find(x => x.id === k); if (c?.keep) return; if (c) { draft.perso.custom = draft.perso.custom.filter(x => x.id !== k); L().order = L().order.filter(x => x !== k); } else if (!L().hidden.includes(k)) L().hidden.push(k); L().added = L().added.filter(x => x !== k); paintBlocs(); };
        const addB = anchor => {
            const lib = arr(X()?.libFor?.('enquete')), hid = arr(EP()?.MORE).filter(m => L().hidden.includes(m[0])).concat(arr(EP()?.BUILTIN).filter(b => !arr(EP()?.MORE).some(m => m[0] === b[0]) && L().hidden.includes(b[0])));
            const items = [...hid.map(b => ({icon: b[1], label: T(b[2]), run: () => { L().hidden = L().hidden.filter(x => x !== b[0]); if (['progress', ...MOREK].includes(b[0]) && !L().added.includes(b[0])) L().added.push(b[0]); paintBlocs(); }})),
                '-', ...lib.map(([k]) => { const kk = X().kindOf(k, 'enquete'); return {icon: kk[0], label: T(kk[1]), run: () => { const c = customOf(k, T(kk[1]), kk[0]); draft.perso.custom.push(c); L().order.push(c.id); if (arr(X()?.WIDE).includes(k)) L().widths[c.id] = '12'; paintBlocs(); }}; })];
            UI().menuAt?.(anchor, items, {title: T('Ajouter un bloc')});
        };
        dlg.addEventListener('click', async ev => {
            if (ev.target.closest('[data-x]')) return dlg.close();
            const b = ev.target.closest('button'); if (!b) return; const d = b.dataset;
            if (d.enqmTab) { readReg(); dlg.querySelectorAll('[data-enqm-tab]').forEach(x => x.setAttribute('aria-selected', String(x === b))); dlg.querySelectorAll('[data-enqm-pane]').forEach(p => { p.hidden = p.dataset.enqmPane !== d.enqmTab; }); return; }
            if (d.enqmBup) return move(d.enqmBup, -1);
            if (d.enqmBdown) return move(d.enqmBdown, 1);
            if (d.enqmBdel) return removeB(d.enqmBdel);
            if (d.enqmBadd !== undefined) return addB(b);
            if (d.enqmBren) { const c = draft.perso.custom.find(x => x.id === d.enqmBren); if (!c) return; const v = await A().askText?.({title: T('Titre du bloc'), value: c.title}); if (v) { c.title = String(v).trim().slice(0, 80); paintBlocs(); } return; }
            if (d.enqmIadd !== undefined) { draft.items.push(['lead', '', 'to_explore', '']); paintPistes(); pane('pistes').querySelector(`[data-enqm-it="${draft.items.length - 1}"]`)?.focus(); return; }
            if (d.enqmIdel !== undefined) { draft.items.splice(Number(d.enqmIdel), 1); paintPistes(); return; }
            if (d.enqmPicon !== undefined) { const apply = v => { const ic = String(typeof v === 'string' ? v : v?.emoji || v?.value || '').slice(0, 16); if (ic) { draft.icon = ic; b.textContent = ic; head(); } }; if (UI().iconPicker) UI().iconPicker({anchor: b, emoji: true, value: draft.icon, title: T('Icône du modèle'), onPick: apply}); else { const v = await A().askText?.({title: T('Icône du modèle'), value: draft.icon}); if (v) apply(v); } return; }
            if (d.enqmEreset !== undefined) { dlg.close(); return resetBuiltin(editing.key); }
        });
        dlg.addEventListener('change', ev => {
            const t2 = ev.target, d = t2.dataset;
            if (d.enqmBw) { L().widths[d.enqmBw] = t2.value; return; }
            if (d.enqmIk !== undefined) draft.items[Number(d.enqmIk)][0] = t2.value;
            if (d.enqmIs !== undefined) draft.items[Number(d.enqmIs)][2] = t2.value;
        });
        dlg.addEventListener('input', ev => { const d = ev.target.dataset; if (d.enqmIt !== undefined) draft.items[Number(d.enqmIt)][1] = ev.target.value.slice(0, 300); if (ev.target.name === 'enqm_name') { draft.name = ev.target.value; head(); } });
        dlg.addEventListener('close', () => dlg.remove());
        dlg.querySelector('form').addEventListener('submit', async ev => {
            ev.preventDefault(); readReg();
            if (!draft.name) { const f = dlg.querySelector('[name=enqm_name]'); dlg.querySelector('[data-enqm-tab="reglages"]').click(); UI().fail ? UI().fail(f, T('Donne un nom au modèle.')) : toast(T('Donne un nom au modèle.'), 'error'); return; }
            const tpl = {name: draft.name, icon: draft.icon, use: draft.use, question: draft.question, title: draft.title, fam: draft.fam, conf: draft.conf, sobre: draft.sobre,
                items: draft.items.filter(x => String(x[1]).trim()).map(x => [x[0], String(x[1]).trim(), x[2], '']), perso: draft.perso, from: src?.key || ''};
            try {
                if (editing?.src === 'builtin') {
                    const before = STORE.edits[editing.key] || null;
                    const r = await mPost('save_edit', {key: editing.key, tpl: {...tpl, base: sig(editing.rec)}}); setStore(r.list); dlg.close(); refreshOpen();
                    A().undoToast?.(T('Modèle « {n} » modifié', {n: tpl.name}), {undo: async () => { const x = before ? await mPost('save_edit', {key: editing.key, tpl: before}) : await mPost('reset', {key: editing.key}); setStore(x.list); refreshOpen(); }});
                } else { dlg.close(); await saveMine(editing ? {...STORE.mine.find(m => m.id === editing.model), ...tpl, id: editing.model} : tpl, editing ? T('Modèle « {n} » modifié', {n: tpl.name}) : T('Modèle « {n} » créé (aucune enquête créée)', {n: tpl.name})); }
            } catch (e) { toast(e.message, 'error'); }
        });
        dlg.showModal();
        return dlg;
    }

    /* ═════════ ⤓ exporter, ⤒ importer (sans aucun contenu) ═════════ */
    function exportData(t) {
        const p = pageOf(t) || {};
        const S = X()?.skeleton;
        const perso = {layout: p.layout, groups: arr(p.groups), custom: arr(p.custom).filter(c => c.kind !== 'priv').map(c => ({...(S ? S(c) : {}), id: c.id, kind: c.kind, title: c.title, icon: c.icon, ...(c.keep ? {keep: true} : {}), ...(c.kind === 'list' ? {items: arr(c.items).map(x => ({t: x.t, done: false}))} : {}), ...(c.kind === 'more' ? {sum: c.sum, text: c.text, lock: !!c.lock} : {})}))};
        return {format: 'lcnda-modele-enquete', v: 1, modele: {name: t.name, icon: t.icon, use: t.use, question: t.question, fam: t.fam, conf: t.conf, sobre: t.sobre, items: t.items.map(x => [x[0], x[1], x[2], '']), perso}};
    }
    function exportTpl(t) {
        const text = JSON.stringify(exportData(t), null, 1);
        const name = (fold(t.name).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'modele') + '.lcnda-modele';
        try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], {type: 'application/json'})); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); } catch (_) {}
        toast(T('Modèle exporté : {f} (sans aucun contenu)', {f: name}));
        return text;
    }
    async function importText(text) {
        try {
            const r = await mPost('import', {file: String(text || '')}); setStore(r.list); refreshOpen();
            const id = r.id;
            A().undoToast?.(T('Modèle « {n} » importé', {n: r.name}), {undo: async () => { const x = await mPost('delete', {id}); setStore(x.list); refreshOpen(); }});
            return id;
        } catch (e) { toast(e.message, 'error'); return null; }
    }

    /* ═════════ 🔐 ouvrir une enquête confidentielle protégée ═════════ */
    async function confOf(id) { try { const r = await A().api('enquete_modeles', {op: 'conf', investigation_id: id}); confCache.set(Number(id), r); return r; } catch (_) { return {conf: false, lock: false, unlocked: true}; } }
    /** appelé avant d'ouvrir une enquête (app-enquetes.js) : false si on n'a pas donné le mot de passe */
    async function beforeOpen(id) {
        const known = confCache.get(Number(id)); // une enquête déjà vue non confidentielle : pas d'aller-retour de plus à chaque ouverture
        const c = known && !known.conf && !known.lock ? known : await confOf(id);
        if (c.conf) setTimeout(() => badge(id, c), 60);
        if (!c.lock || c.unlocked) return true;
        const ok = await askUnlock(id);
        if (!ok) { const st = A().state; if (st && Number(st.currentInvestigationId) === Number(id)) { st.currentInvestigationId = 0; A().persistUiState?.(); setTimeout(() => window.LCNDA_PARTS?.renderInvestigations?.(), 0); } return false; }
        setTimeout(() => badge(id, {...c, unlocked: true}), 60);
        return true;
    }
    function askUnlock(id) {
        return new Promise(resolve => {
            const dlg = document.createElement('dialog'); dlg.className = 'modal small-modal enqm-unlock';
            dlg.innerHTML = `<form method="dialog" novalidate><div class="modal-head"><div><span class="eyebrow">${esc(T('ENQUÊTES'))}</span><h2>🔐 ${esc(T('Dossier protégé'))}</h2></div><button type="button" class="icon-button" data-x aria-label="${esc(T('Fermer'))}">×</button></div>
                <div class="form-grid one-column"><label>${esc(T('Mot de passe'))}<input type="password" name="pw" autocomplete="current-password" required></label></div>
                <div class="modal-actions"><span class="spacer"></span><button type="button" class="button secondary" data-x>${esc(T('Annuler'))}</button><button type="submit" class="button">${esc(T('Ouvrir'))}</button></div></form>`;
            document.body.appendChild(dlg);
            let done = false;
            const end = v => { if (done) return; done = true; dlg.close(); resolve(v); };
            dlg.addEventListener('click', ev => { if (ev.target.closest('[data-x]')) end(false); });
            dlg.addEventListener('close', () => { dlg.remove(); if (!done) { done = true; resolve(false); } });
            dlg.querySelector('form').addEventListener('submit', async ev => { ev.preventDefault(); const pw = ev.target.pw.value; try { await mPost('unlock', {investigation_id: id, password: pw}); end(true); } catch (e) { UI().fail ? UI().fail(ev.target.pw, e.message) : toast(e.message, 'error'); } });
            dlg.showModal(); dlg.querySelector('[name=pw]').focus();
        });
    }
    /** 🔐 l'étiquette « confidentiel » dans l'en-tête de l'enquête, et son petit menu (mot de passe en plus, ne plus être confidentielle) */
    function badge(id, c, tries = 0) {
        const h = document.querySelector('.investigation-detail .page-header h2');
        if (!h || Number(A().state?.currentInvestigationId) !== Number(id)) { if (tries < 30) setTimeout(() => badge(id, c, tries + 1), 100); return; }
        if (h.querySelector('[data-enqm-conf]')) return;
        h.insertAdjacentHTML('beforeend', ` <button type="button" class="enqm-badge is-conf enqm-conf-btn" data-enqm-conf title="${esc(T('Jamais en consultation ni pour les invités du réseau local'))}">🔐 ${esc(T('confidentiel'))}${c.lock ? ' · ' + esc(T('mot de passe')) : ''}</button>`);
        h.querySelector('[data-enqm-conf]').addEventListener('click', ev => {
            if (kiosk()) return;
            const items = c.lock ? [{icon: '🔓', label: T('Retirer le mot de passe…'), run: () => lockDialog(id, 'remove')}, {icon: '🔁', label: T('Changer le mot de passe…'), run: () => lockDialog(id, 'change')}]
                : [{icon: '🔐', label: T('Demander un mot de passe pour ouvrir ce dossier…'), run: () => lockDialog(id, 'set')}, {icon: '👁', label: T('Ne plus être confidentielle'), run: () => setConf(id, false)}];
            UI().menuAt?.(ev.currentTarget, items, {title: T('Enquête confidentielle')});
        });
    }
    async function setConf(id, on) {
        try { await mPost('conf_set', {investigation_id: id, conf: on ? 1 : 0}); } catch (e) { return toast(e.message, 'error'); }
        A().undoToast?.(T(on ? 'Enquête confidentielle' : 'Enquête plus confidentielle'), {undo: async () => { await mPost('conf_set', {investigation_id: id, conf: on ? 0 : 1}); window.LCNDA_PARTS?.renderInvestigationDetail?.(id); }});
        window.LCNDA_PARTS?.renderInvestigationDetail?.(id);
    }
    function lockDialog(id, mode) {
        const dlg = document.createElement('dialog'); dlg.className = 'modal small-modal enqm-unlock';
        const f1 = (n, l, ac) => `<label>${esc(T(l))}<input type="password" name="${n}" autocomplete="${ac}"></label>`;
        dlg.innerHTML = `<form method="dialog" novalidate><div class="modal-head"><div><span class="eyebrow">${esc(T('ENQUÊTE CONFIDENTIELLE'))}</span><h2>🔐 ${esc(T(mode === 'remove' ? 'Retirer le mot de passe' : 'Mot de passe du dossier'))}</h2></div><button type="button" class="icon-button" data-x aria-label="${esc(T('Fermer'))}">×</button></div>
            <div class="form-grid one-column">${mode !== 'set' ? f1('old', mode === 'remove' ? 'Mot de passe' : 'Mot de passe actuel', 'current-password') : ''}${mode !== 'remove' ? f1('pw', 'Nouveau mot de passe (8 caractères au moins)', 'new-password') + f1('pw2', 'Encore une fois', 'new-password') : ''}
            <small class="muted">${esc(T('Le fichier de la généalogie n’est pas chiffré : pour plus de sûreté, chiffre ton disque.'))}</small></div>
            <div class="modal-actions"><span class="spacer"></span><button type="button" class="button secondary" data-x>${esc(T('Annuler'))}</button><button type="submit" class="button">${esc(T('Enregistrer'))}</button></div></form>`;
        document.body.appendChild(dlg);
        dlg.addEventListener('click', ev => { if (ev.target.closest('[data-x]')) dlg.close(); });
        dlg.addEventListener('close', () => dlg.remove());
        dlg.querySelector('form').addEventListener('submit', async ev => {
            ev.preventDefault(); const f = ev.target;
            try {
                if (mode === 'remove') await mPost('lock_remove', {investigation_id: id, password: f.old.value});
                else await mPost('lock_set', {investigation_id: id, password: f.pw.value, password2: f.pw2.value, old: f.old?.value || ''});
                dlg.close(); toast(T(mode === 'remove' ? 'Mot de passe retiré' : 'Mot de passe enregistré'));
                window.LCNDA_PARTS?.renderInvestigationDetail?.(id);
            } catch (e) { toast(e.message, 'error'); }
        });
        dlg.showModal();
    }

    /* ═════════ ❓ « Recherches sans résultat » : pourquoi rien ═════════ */
    const whyLabel = k => T(NEG_WHY.find(x => x[0] === k)?.[1] || '');
    const whySelect = v => `<label>${esc(T('Pourquoi rien ?'))}<select name="why">${NEG_WHY.map(([k, n]) => `<option value="${k}"${k === (v || '') ? ' selected' : ''}>${esc(T(n))}</option>`).join('')}</select></label>`;

    /* 🗂 « Modèles d'enquête… » (menu ⋯ d'une enquête, etc.) : le dialogue du choix a son propre bouton */
    document.addEventListener('click', e => { const b = e.target.closest?.('[data-enqm-manager]'); if (!b || b.closest('.enqm-picker')) return; e.preventDefault(); openManager(); });

    /* ═════════ ⏳ préchargement discret : la liste des modèles à moi (pour « Mes modèles » de la page d'une enquête) ═════════ */
    if (!kiosk()) setTimeout(() => { if (A().api && A().state?.bootstrap) loadStore().catch(() => {}); }, 4000);

    ext.enqModeles = {loadData, loadStore, setStore, migrate, mine, modelTemplates, all, builtins, byKey, search, searchText, pageOf, pageOrigines, pageOfBlocks, createFrom,
        openPicker, openManager, openCreate, openEditor, saveMine, renameMine, deleteMine, hideBuiltin, resetBuiltin, exportData, exportTpl, importText,
        beforeOpen, confOf, setConf, sig, whyLabel, whySelect, NEG_WHY, SITUATIONS, FAV, GROUPS, DEMARCH_FOR, store: () => STORE, data: () => DATA};
})();
