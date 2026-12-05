/* LCNDA — ⭐ « Mes blocs » dans les Enquêtes et les Fiches (branché sur la bibliothèque commune des blocs riches, heritage-blocs-communs.js, par add()).
 *  Un bloc à soi se fabrique dans Réglages → Éditeur de blocs (heritage-more.js) : « Pour quoi fabriques-tu ce bloc ? » ☐ Personnes ☐ Enquêtes ☐ Fiches.
 *  Pour les Enquêtes et les Fiches, il est fait de morceaux : des sortes de la bibliothèque commune (tableau, fiche à champs, questions-réponses,
 *  carte, extrait d'acte…), seulement celles qui vont dans TOUTES les cibles cochées, gardées sans contenu (la forme : colonnes, champs, objectif…).
 *  Posé dans une enquête ou une fiche (« ＋ Ajouter un bloc » → « ⭐ Mes blocs »), c'est un bloc de sorte « mine » qui renvoie à sa définition :
 *  {id, kind: 'mine', def, title, icon, dn, di, parts: [{id (celui du morceau de la définition), kind, … le contenu}]}.
 *  ✎ Changer la définition change le bloc partout : les morceaux, leur ordre, leurs titres, leur forme viennent de la définition, le contenu
 *  reste (relié par l'id du morceau) ; le titre et l'icône suivent la définition tant qu'on ne les a pas changés sur la page (dn / di).
 *  La mise à jour est enregistrée sans bruit à l'ouverture (une fois par définition), jamais en consultation.
 *  🗑 Définition supprimée (↶ Annuler dans l'éditeur) : le bloc posé reste lisible, avec « 🧩 Bloc supprimé de « Mes blocs » ».
 *  Le serveur vérifie la sorte « mine » comme un bloc composé (lib/enquetes_plus.php, enqp_custom_one ; lib/topic_sheets.php, bloc kit).
 *  Modèles et « ⭐ Par défaut » : la forme sans le contenu (skeleton). Consultation : lecture seule. Rapport / impression : body(…, {plain}).
 * API : window.LCNDA_EXT.mesBlocs = {load(force), loaded(), defs(), defsFor(host), byId(id), instance(def), sync(c, def), openEditor({targets}), TARGETS, cardsFor(host)}.
 * Essais : tests/test-mes-blocs.js */
(() => {
    'use strict';
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m))); // 🌐 app-i18n.js
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const X = () => ext.blocsCommuns;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const arr = v => (Array.isArray(v) ? v : []);
    const clone = o => JSON.parse(JSON.stringify(o ?? null));
    const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const kioskOn = () => document.body.classList.contains('is-kiosk');
    /** les cibles : clé, icône, nom */
    const TARGETS = [['person', '👤', 'Personnes'], ['enquete', '🔍', 'Enquêtes'], ['fiche', '🗂', 'Fiches']];

    /* ═════════ les définitions (Réglages → Éditeur de blocs, lib/heritage_more.php) ═════════ */
    let DEFS = null, loading = null;
    const waiters = new Set(); // les pages à redessiner quand les définitions arrivent
    async function load(force = false) {
        if (DEFS && !force) return DEFS;
        if (loading && !force) return loading;
        loading = (async () => {
            try { const r = await A().api('custom_blocks_defs'); DEFS = arr(r?.blocks).map(d => ({...d, id: Number(d.id), targets: arr(d.targets).length ? arr(d.targets) : ['person'], parts: arr(d.parts)})); }
            catch (_) { DEFS = DEFS || []; }
            loading = null;
            waiters.forEach(fn => { try { fn(); } catch (e) { console.error(e); } }); waiters.clear();
            return DEFS;
        })();
        return loading;
    }
    const defsFor = host => arr(DEFS).filter(d => d.targets.includes(host) && arr(d.parts).length);
    const byId = id => arr(DEFS).find(d => d.id === Number(id)) || null;

    /** un bloc tout neuf d'après une définition (le contenu vide, la forme de chaque morceau) */
    function instance(def) {
        return {id: uid('c_'), kind: 'mine', title: String(def.name || '').slice(0, 80), icon: String(def.icon || '').slice(0, 16), def: Number(def.id), dn: String(def.name || '').slice(0, 80), di: String(def.icon || '').slice(0, 16),
            parts: arr(def.parts).map(p => ({...clone(X()?.skeleton ? X().skeleton(p) : p), id: p.id}))};
    }
    const full = v => (v === null || v === undefined || v === '' || v === false || v === 0 ? false : Array.isArray(v) ? v.length > 0 : typeof v === 'object' ? Object.keys(v).length > 0 : true);
    /** un morceau rempli remis à la forme de la définition : ce que la définition dit (colonnes, champs, objectif…) l'emporte, le contenu reste */
    function partSync(ip, dp) {
        const sk = X()?.skeleton ? X().skeleton(dp) : {...dp};
        if (!ip || ip.kind !== dp.kind) return {...clone(sk), id: dp.id};
        const out = {...clone(ip), id: dp.id, kind: dp.kind, title: dp.title || '', icon: dp.icon || ''};
        if (dp.color) out.color = dp.color; else delete out.color;
        for (const [k, v] of Object.entries(sk)) {
            if (['id', 'title', 'icon', 'kind', 'color', 'text', 'items'].includes(k)) continue;
            if (k === 'fields' && Array.isArray(v)) { out.fields = v.map(f => { const o = arr(ip.fields).find(y => y && y.id === f.id); return {...clone(f), v: o && o.t === f.t ? o.v : f.v}; }); continue; }
            if (full(v)) out[k] = clone(v);
        }
        return out;
    }
    /** le bloc posé remis à jour d'après sa définition (une copie) */
    function sync(c, def) {
        const x = clone(c), old = new Map(arr(x.parts).filter(p => p && p.id).map(p => [p.id, p]));
        x.parts = arr(def.parts).map(dp => partSync(old.get(dp.id), dp));
        if (!x.title || x.title === x.dn) x.title = String(def.name || '').slice(0, 80);
        if (!x.icon || x.icon === x.di) x.icon = String(def.icon || '').slice(0, 16);
        x.dn = String(def.name || '').slice(0, 80); x.di = String(def.icon || '').slice(0, 16);
        return x;
    }
    const stable = v => (Array.isArray(v) ? `[${v.map(stable).join(',')}]` : v && typeof v === 'object' ? `{${Object.keys(v).sort().map(k => `${JSON.stringify(k)}:${stable(v[k])}`).join(',')}}` : JSON.stringify(v ?? null));
    const done = new Set(); // une mise à jour par bloc et par version de la définition
    function syncLater(H, ref, c, def) {
        const key = `${H.host}:${ref}:${def.id}:${def.version || ''}:${def.updated_at || ''}`;
        if (done.has(key) || kioskOn() || !H.saveC) return;
        done.add(key);
        setTimeout(() => { H.saveC(ref, x => { const y = sync(x, def); Object.keys(x).forEach(k => delete x[k]); Object.assign(x, y); }, '', {quiet: true}); }, 0);
    }

    /* ═════════ le dessin ═════════ */
    const empty = (ico, text) => `<p class="empty-line"><span class="empty-line-ico" aria-hidden="true">${ico}</span><span class="empty-line-text">${esc(text)}</span></p>`;
    function partsHtml(c, o, H, ref) {
        const parts = arr(c.parts);
        if (!parts.length) return empty('⭐', T('Ce bloc n’a aucun morceau.'));
        return `<div class="enq-k-parts mb-parts">${parts.map(p => {
            const k = X()?.kindOf ? X().kindOf(p.kind, H.host) : ['🧩', ''], r = `${ref}/${p.id}`;
            const tools = o.ro || o.plain || p.kind !== 'text' ? '' : `<span class="enq-k-part-tools"><button type="button" class="icon-action icon-edit" data-enq-ctext="${esc(r)}" title="${esc(T('Écrire ici'))}" aria-label="${esc(T('Écrire ici'))}">✎</button></span>`;
            const inner = H.body ? H.body(p, o, r) : '';
            return o.plain ? `<h3>${esc(p.icon || k[0])} ${esc(p.title || T(k[1]))}</h3>${inner}` : `<section class="enq-k-part" data-enq-k-part="${esc(p.id)}" data-enq-cbody="${esc(r)}"><div class="enq-k-part-h"><h4>${esc(p.icon || k[0])} ${esc(p.title || T(k[1]))}</h4>${tools}</div><div class="enq-k-part-b">${inner}</div></section>`;
        }).join('')}</div>`;
    }
    function body(c, o, H, ref = c.id) {
        if (!DEFS || (loading && !byId(c.def))) { load().catch(() => {}); return `<div class="mb-wait" data-mb-wait="${esc(ref)}">${window.LCNDA_UI?.spinner ? window.LCNDA_UI.spinner(T('Chargement…')) : esc(T('Chargement…'))}</div>`; }
        const def = byId(c.def);
        if (!def) return `<p class="mb-gone" role="note">🧩 ${esc(T('Bloc supprimé de « Mes blocs » : on le lit encore, mais il ne change plus.'))}</p>${partsHtml(c, {...o, ro: true}, H, ref)}`;
        const m = sync(c, def);
        if (!o.ro && !o.plain && stable(m) !== stable(c)) syncLater(H, ref, c, def);
        return partsHtml(m, o, H, ref);
    }
    /** la forme sans le contenu (modèles, « ⭐ Par défaut ») */
    function skeleton(c) {
        return {def: Number(c.def) || 0, dn: c.dn || '', di: c.di || '', parts: arr(c.parts).map(p => ({...(X()?.skeleton ? X().skeleton(p) : {kind: p.kind}), id: p.id}))};
    }
    const fresh = () => ({def: 0, dn: '', di: '', parts: []});
    /** quand les définitions arrivent : les blocs en attente se redessinent */
    function bind(page, H, K) {
        const redraw = () => { if (!page.isConnected) return; page.querySelectorAll('[data-mb-wait]').forEach(el => { const ref = el.dataset.mbWait; try { K?.rerender?.(ref); } catch (e) { console.error(e); } }); };
        if (DEFS && !loading) redraw(); else { waiters.add(redraw); load().catch(() => {}); }
    }
    const prep = () => load().catch(() => null); // 🖨 le rapport attend les définitions
    const reportCss = '.mb-gone{font-style:italic;color:#666}';

    const plug = {KINDS: {mine: ['⭐', 'Mon bloc']}, HOSTS: {mine: ['enquete', 'fiche']}, GROUP: {mine: 'mise'}, ENQ_GROUP: {mine: 'organize'}, NOPART: ['mine'], LIB: [], fresh, skeleton, body, bind, prep, reportCss};
    if (X()?.add) X().add(plug);

    /* ═════════ pour les fenêtres « ＋ Ajouter un bloc » et l'éditeur ═════════ */
    /** ouvrir l'Éditeur de blocs pour un nouveau bloc, ces cibles déjà cochées ; on revient ensuite là d'où on vient */
    function openEditor({targets = ['person']} = {}) {
        const st = A().state || {};
        ext.blockEditorStart = {targets: targets.filter(t => TARGETS.some(x => x[0] === t)), from: {module: st.module, ficheId: st.ficheId}};
        st.maintenanceTab = 'block_editor';
        A().setModule?.('maintenance');
    }
    /** les tuiles « ⭐ Mes blocs » d'un hôte (pour l'aide des cartes : la liste des morceaux) */
    const cardsFor = host => defsFor(host).map(d => ({id: d.id, icon: d.icon || '⭐', name: d.name, hint: d.description || arr(d.parts).map(p => p.title || T(X()?.kindOf?.(p.kind, host)?.[1] || '')).filter(Boolean).join(', ')}));
    // l'éditeur prévient quand une définition change : tout se relit (les blocs posés suivront à leur prochain affichage)
    document.addEventListener('lcnda-mes-blocs-changed', () => { load(true).catch(() => {}); });

    ext.mesBlocs = {load, loaded: () => !!DEFS, defs: () => arr(DEFS), defsFor, byId, instance, sync, openEditor, TARGETS, cardsFor};
})();
