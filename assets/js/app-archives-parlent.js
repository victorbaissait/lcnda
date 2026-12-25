/* LCNDA — 🗃 Les archives qui parlent : ce qui reste chargé au démarrage (petit).
 * Tu recopies UNE ligne d'archive, avec sa cote et son image ; l'app dit ce qu'elle prouve, ce qu'elle ferme, où aller ensuite, et à quel
 * point : ✓ sûr, ≈ probable, 🔍 à chercher, ⚠ à vérifier. Rien n'entre dans l'arbre sans un oui, et tout s'annule.
 * Ici : les réglages, les places à remplir (une lecture se dessine quand elle est visible), les entrées (Listes, ⌘K, 🧭 Je veux…, menu ⋯ de
 * la fiche, un dépouillement), le bloc de l'enquête et celui de la fiche, ce que lisent « 🗑 Ce que j'ai écarté » et le Plan de recherche, et
 * les noms des diagrammes. Le reste arrive à la demande (LCNDA_LAZY, groupe « archivesParlent ») : app-archives-parlent-core.js (le cœur),
 * app-archives-parlent-dessin.js, app-archives-feu.js, -fisc.js, -famille.js, -terre.js (les lectures), heritage-archives-parlent.js (l'écran).
 *   LCNDA_EXT.archivesParlent = {open({cle, person, mate, place, inv, id, v, src, digest, exemple, onSave}), openPage(partie), openSettings(cle),
 *     settings(), save(patch), rows(q), row(id), post(corps), fromDigest(ligne), canAdd(fiche), pieceOf(bloc), closedRows(H), openRows(H), openList(H)}
 * Serveur : lib/archives_parlent.php (apa_list, apa_ctx, apa_deja, apa_revue, apa_question ; apa_write). Personne vivante : jamais.
 * Maquette validée : docs/design/archives-qui-parlent.html. Essai : tests/test-archives-parlent.js. */
(function () {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {}, UI = () => window.LCNDA_UI || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, {ctx: 'archives', ...v}) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const arr = v => (Array.isArray(v) ? v : []), obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
    const nb = s => String(s ?? '').replace(/ (?=[:;?!»%])/g, '\u00a0').replace(/« /g, '«\u00a0');
    const RO = () => document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST || document.documentElement.classList.contains('base-readonly');
    const KEY = 'genealogie-archives-parlent', LIST = 'archives_parlent', BLOCK = 'archives_parlent', KIND = 'archive', TAB = ['archives_parlent', '25m1', '🗃 Les archives qui parlent'], NAME = 'Une archive qui parle';

    /* ═════════ les réglages (une clé, page Réglages → 🗃 Les archives qui parlent) ═════════ */
    const DEF = {ou: 'deux', montrer: 'tout', ecrire: 'propose', fermer: 'propose', registre: 1, dessin: 1, phrase: 1, preuve: 1, enplus: 1, deja: 1, sources: 1, etroit: 0, size: 15, hl: '', papier: '', ordre: [], off: [], noms: {}, a: {}, modeles: []};
    const CHOIX = {ou: ['deux', 'enquete', 'fiche'], montrer: ['tout', 'sur'], ecrire: ['propose', 'sur'], fermer: ['propose', 'sur', 'jamais']};
    let memo = null, raw = null;
    function settings() {
        let r = ''; try { r = localStorage.getItem(KEY) || ''; } catch (_) {}
        if (memo && raw === r) return memo;
        let o = {}; try { o = JSON.parse(r || '{}') || {}; } catch (_) {}
        const s = {...DEF, ...obj(o)};
        for (const [k, l] of Object.entries(CHOIX)) if (!l.includes(s[k])) s[k] = DEF[k];
        for (const k of ['ordre', 'off', 'modeles']) s[k] = arr(s[k]); for (const k of ['noms', 'a']) s[k] = obj(s[k]);
        const z = Math.round(Number(s.size)); s.size = Number.isFinite(z) ? Math.min(20, Math.max(13, z)) : DEF.size; for (const k of ['hl', 'papier']) if (!/^#[0-9a-f]{6}$/i.test(s[k])) s[k] = '';
        raw = r; return (memo = s);
    }
    /** garde seulement ce qui change du départ ; sans rien : ↺ comme au départ (tes modèles de ligne restent : ils sont à toi) */
    function save(patch) {
        const s = patch ? {...settings(), ...patch} : {...DEF, modeles: settings().modeles}, o = {};
        for (const k of Object.keys(DEF)) if (JSON.stringify(s[k]) !== JSON.stringify(DEF[k])) o[k] = s[k];
        try { if (Object.keys(o).length) localStorage.setItem(KEY, JSON.stringify(o)); else localStorage.removeItem(KEY); } catch (_) {}
        memo = null; window.dispatchEvent(new CustomEvent('lcnda:archives-settings')); return settings();
    }

    /* ═════════ les lectures gardées ═════════ */
    const ROWS = new Map();
    const res = r => r?.result ?? r;
    const keep = l => { arr(l).forEach(r => ROWS.set(Number(r.id), r)); return arr(l); };
    const get = async (a, q = {}) => res(await A().api(a, q));
    const rows = async (q = {}) => keep((await get('apa_list', q)).rows);
    const post = async body => { const r = res(await A().api('apa_write', {}, {method: 'POST', body})); if (r?.row) keep([r.row]); return r; };
    const row = id => ROWS.get(Number(id)) || null;
    /** « Archives départementales, 3 Q 145, bureau de Villeneuve, page 12, image 27 » */
    const refOf = s => { const x = obj(s), i = String(x.img || '').trim(); return [x.arch, x.cote, x.reg, x.page, i ? (/^\d/.test(i) ? T('image {n}', {n: i}) : i) : ''].map(y => String(y ?? '').trim()).filter(Boolean).join(', '); };

    async function ensure() {
        if (ext.archivesUi?.live) return true;
        const ok = window.LCNDA_LAZY?.load ? await window.LCNDA_LAZY.load('archivesParlent') : false;
        return ok && !!ext.archivesUi?.live;
    }
    const broken = () => { const m = T('Cet écran n’a pas pu se charger. Recharge la page.'); return UI().notice ? UI().notice('error', m) : `<p>${esc(m)}</p>`; };
    const need = async run => { if (await ensure()) return run(ext.archivesUi); A().toast?.(T('Cet écran n’a pas pu se charger. Recharge la page.'), 'error'); return null; };

    /* ═════════ en attendant (ou pour un invité) : ce que la lecture a dit la dernière fois ═════════ */
    const ST = {sur: ['✓', 'sûr'], prob: ['≈', 'probable'], voir: ['🔍', 'à chercher'], att: ['⚠', 'à vérifier']};
    const tag = d => { const k = ST[d] ? d : 'att'; return `<span class="apa-st is-${k}">${ST[k][0]} ${esc(T(ST[k][1]))}</span>`; };
    const pale = h => { const n = parseInt(h.slice(1), 16); return .299 * (n >> 16) + .587 * ((n >> 8) & 255) + .114 * (n & 255) > 150; };
    const look = () => { const s = settings(), l = [`--apa-z:${s.size}px`]; for (const [k, v] of [['hl', s.hl], ['papier', s.papier]]) if (v) l.push(`--apa-${k}:${v}`, `--apa-${k}-encre:${pale(v) ? '#111111' : '#ffffff'}`); return l.join(';'); };
    const conclusions = r => { const s = settings(), e = obj(r?.etat); return arr(obj(r?.resume).l).filter(c => !obj(e[c.id]).non && (s.montrer !== 'sur' || c.d === 'sur')); };
    function light(r) {
        const m = obj(r.resume), l = conclusions(r), ref = refOf(r.src), s = settings();
        return nb(`${l.map(c => `<article class="apa-c is-${esc(c.d)}"><header><b>${esc(c.t)}</b>${tag(c.d)}</header>${c.p ? `<p>${esc(c.p)}</p>` : ''}</article>`).join('')}${m.phrase && s.phrase ? `<div class="apa-phr"><small>${esc(T('La phrase prête pour ton rapport'))}</small><p>${esc(m.phrase)}</p></div>` : ''}${ref ? `<p class="apa-ref">📎 ${esc(ref)}</p>` : ''}`);
    }

    /* ═════════ les places à remplir ═════════ */
    const HOST = new Map(); let io = null, tm = 0, watching = false, seq = 0;
    async function fill(el) {
        const id = Number(el.dataset.apaSlot), o = HOST.get(el.dataset.apaKey) || {}; let r = row(id);
        if (!r) { try { await rows({ids: id}); r = row(id); } catch (_) {} }
        if (!el.isConnected) return;
        if (!r) { el.innerHTML = `<p class="muted">${esc(T('Cette lecture n’existe plus.'))}</p>`; return; }
        if (!el.dataset.apaOk) el.innerHTML = light(r); el.dataset.apaOk = '1';
        if (RO()) return; if (await ensure()) { if (el.isConnected) ext.archivesUi.live(el, r, o); } else el.insertAdjacentHTML('beforeend', broken());
    }
    function scan() {
        document.querySelectorAll('.apa-slot:not([data-apa-on])').forEach(el => {
            el.dataset.apaOn = '1'; if (!('IntersectionObserver' in window)) { fill(el); return; }
            io = io || new IntersectionObserver(l => l.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); fill(e.target); } }), {rootMargin: '240px 0px', scrollMargin: '240px 0px'}); io.observe(el);
        });
    }
    function soon() {
        if (!tm) tm = setTimeout(() => { tm = 0; scan(); }, 60);
        if (watching) return; const ws = document.getElementById('workspace'); if (!ws) return; watching = true; new MutationObserver(soon).observe(ws, {childList: true, subtree: true});
    }
    /** le dernier dessin complet de chaque place : une page qui se refait le remontre tel quel, sans sauter */
    const VU = new Map(), vuDe = (id, o) => `${Number(id)}|${o?.host || ''}`, garde = (id, o, html) => { if (VU.size > 200) VU.clear(); VU.set(vuDe(id, o), html); };
    /** la place d'une lecture : ce qu'on en sait tout de suite, puis la lecture vivante quand elle est à l'écran */
    function slot(id, o = {}) { const k = `s${++seq}`; if (HOST.size > 600) HOST.clear(); HOST.set(k, o); soon(); const r = row(id), vu = r && !RO() && VU.get(vuDe(id, o)); return `<div class="apa apa-slot" data-apa-slot="${Number(id)}" data-apa-key="${k}" style="${look()}"${r ? ' data-apa-ok="1"' : ''}>${vu ? vu : r ? light(r) : (UI().spinner?.(T('Lecture de la ligne…')) || '')}</div>`; }
    /** une lecture a changé : toutes ses places se refont */
    const refill = id => document.querySelectorAll(`.apa-slot[data-apa-slot="${Number(id)}"]`).forEach(fill);

    /* ═════════ 🕵️ l'enquête : « ＋ Ajouter un bloc » → « Pour chercher » ═════════ */
    const isA = c => c?.kind === KIND;
    const numOf = (P, c) => { const x = arr(P?.list).find(y => y.k === `c:${c.id}`); return x ? (ext.fiscDeces?.numLabel?.(P.st, x.n) || `P${x.n}`) : ''; };
    const icoDe = r => obj(r?.resume).ico || '🗃';
    const nomDe = r => settings().noms[r?.cle] || obj(r?.resume).nom || '';
    /** pour la liste des pièces, à la fin du rapport */
    const pieceOf = c => { const r = isA(c) ? row(c.rid) : null; return r ? {title: r.title || c.title || T(NAME), ref: refOf(r.src)} : null; };
    const ouDe = r => (CHOIX.ou.includes(r?.ou) ? r.ou : settings().ou);
    function enqBody(c, o, H) {
        if (c.hid) return o.plain ? '' : A().empty ? A().empty(T('Masqué en consultation.'), {icon: '🔒'}) : '';
        const r = row(c.rid);
        if (o.plain) return r && ext.archivesUi?.reportHtml ? ext.archivesUi.reportHtml(r, {num: numOf(obj(H.rpt?.()).pieces || H.pieces?.(), c), title: c.title}) : r ? light(r) : '';
        if (!Number(c.rid)) return `<div class="apa-vide">${A().empty ? A().empty(T('Quelle archive as-tu sous les yeux ? Recopie une ligne : l’app dit ce qu’elle prouve.'), {icon: '🗃'}) : ''}${o.ro ? '' : `<p class="apa-row"><button type="button" class="button small" data-apa-choisir>＋ ${esc(T('Choisir l’archive'))}</button></p>`}</div>`;
        // « seulement sur la fiche » : ici la phrase et sa cote, le reste est sous le nom de la personne (dans le rapport imprimé, la pièce reste entière)
        if (r && r.person_id && ouDe(r) === 'fiche') { const m = obj(r.resume), ref = refOf(r.src); return nb(`<div class="apa" style="${look()}">${m.phrase ? `<p>${esc(m.phrase)}</p>` : ''}${ref ? `<p class="apa-ref">📎 ${esc(ref)}</p>` : ''}<p class="apa-row"><button type="button" class="button small secondary" data-apa-voirfiche="${Number(r.person_id)}">👤 ${esc(T('Lire sur la fiche de {n}', {n: r.nom || '?'}))}</button></p></div>`); }
        return slot(c.rid, {host: 'enquete', ref: c.id, H, ro: !!o.ro});
    }
    function enqBind(page, H, {rerender, refOf: refDe, ro}) {
        if (H.host !== 'enquete') return; let asked = false;
        const refs = () => [...page.querySelectorAll('[data-enq-cbody]')].map(el => el.dataset.enqCbody).filter(r => isA(H.getC(r)));
        const hydrate = () => {
            refs().forEach(ref => { const c = H.getC(ref), h = page.querySelector(`[data-enq-blk="${CSS.escape(ref)}"] .enq-blk-head h3`), n = numOf(H.pieces?.(), c); if (!h) return; h.querySelector('.fisc-num')?.remove(); if (n) h.insertAdjacentHTML('beforeend', ` <span class="fisc-num is-mini">${esc(n)}</span>`); });
            if (asked || !arr(obj(H.ctx?.()).custom).some(c => isA(c) && Number(c.rid))) return; asked = true;
            const had = [...ROWS.keys()].join(); rows({inv: H.invId?.() || 0}).then(() => { if (page.isConnected && [...ROWS.keys()].join() !== had) page.querySelectorAll('[data-enq-cbody]').forEach(el => { const k = H.getC(el.dataset.enqCbody)?.kind; if (['discard', 'handover', 'rplan'].includes(k)) rerender(el.dataset.enqCbody); }); }, () => {});
        };
        hydrate(); page.addEventListener('enq-k-drawn', hydrate);
        page.addEventListener('click', ev => {
            const t = ev.target.closest('[data-apa-choisir]'); if (!t || !page.contains(t) || ro()) return; const ref = refDe(t); if (!ref) return; ev.preventDefault();
            open({cle: H.getC(ref)?.cle || '', inv: H.invId?.() || 0, person: Number(obj(H.ctx?.()).personId) || 0, bloc: true, onSave: (r, nom) => H.saveC(ref, x => { x.rid = r.id; x.cle = r.cle; if (!x.title || x.title === T(NAME)) x.title = r.title || nom; if (nom && (!x.icon || x.icon === '🗃')) x.icon = icoDe(r); }, T('« {t} » enregistré', {t: r.title || nom}))});
        });
    }
    /** les conclusions qui portent une piste fermée, ou une piste ouverte, dans les lectures d'une enquête */
    const deLEnquete = (H, plain) => arr((plain && H?.rpt?.()) ? H.rpt().custom : obj(H?.ctx?.()).custom).filter(c => isA(c) && !c.hid && row(c.rid)).map(c => [c, row(c.rid)]);
    /** 🗑 « Ce que j'ai écarté et pourquoi » : [{what, why, num, title}] */
    const closedRows = (H, plain = false) => deLEnquete(H, plain).flatMap(([c, r]) => arr(obj(r.resume).f).filter(x => obj(obj(r.etat)[x.id]).ferme).map(x => ({what: x.t, why: x.p, num: numOf((plain && H.rpt?.() ? H.rpt().pieces : H.pieces?.()) || {}, c), title: c.title || nomDe(r) || T(NAME), ico: '🗃'})));
    const plat = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
    /** 🧭 le Plan de recherche et « 🤲 Ce qui reste ouvert » : les pistes qu'une ligne ouvre, pas encore dans le journal : [texte] */
    const openList = H => { const have = new Set(arr(obj(H?.ctx?.()).items).map(i => plat(i.title))); return deLEnquete(H).flatMap(([, r]) => arr(obj(r.resume).o).filter(x => { const e = obj(obj(r.etat)[x.id]); return !e.non && !e.vu && !have.has(plat(x.t)); }).map(x => ({src: x.t, p: x.p || ''}))); };
    const openRows = H => openList(H).map(x => (x.proves ? `${x.src} : ${x.proves}` : x.src));
    const reportCss = '.apa-piece{border:1.5pt solid #111;padding:7pt 9pt;margin:8pt 0;break-inside:avoid}.apa-piece h3{margin:0 0 3pt;font-size:12.5pt}.apa-piece .apa-num{display:inline-block;padding:1pt 5pt;margin-right:5pt;font:bold 11pt sans-serif;color:#fff;background:#055dff;-webkit-print-color-adjust:exact;print-color-adjust:exact}.apa-piece .apa-rl{margin:4pt 0;padding:4pt 7pt;border:1pt solid #111}.apa-piece .apa-rl b{font-size:10.5pt}.apa-piece .apa-rl i{font-style:normal;font-size:8.5pt;color:#444}.apa-piece .apa-rf{font-size:9pt;color:#444}'
        + '.apa-piece figure{display:block;float:none;width:auto;max-width:100%;margin:6pt 0;font-size:inherit}.apa-piece svg{max-width:100%;height:auto}.apa-piece img{display:block;width:auto;height:auto;max-width:100%;max-height:120mm;object-fit:contain}.apa-reg{margin:6pt 0;border:1pt solid #111}.apa-reg figcaption{padding:3pt 6pt;border-bottom:1pt solid #111;font-weight:bold;font-size:9.5pt}.apa-reg table{width:100%;border-collapse:collapse;font-size:9pt}.apa-reg th,.apa-reg td{border:.5pt solid #888;padding:2pt 4pt;text-align:left;vertical-align:top}.apa-reg p{margin:0;padding:5pt 7pt}.apa-reg tr.is-hl td{font-weight:bold}.apa-reg mark{background:#dce8ff;color:#111;font-weight:bold;-webkit-print-color-adjust:exact;print-color-adjust:exact}';
    const prep = async (list, H) => { const l = arr(list).filter(c => isA(c) && Number(c.rid)); if (!l.length) return; await Promise.all([rows({ids: l.map(c => c.rid).join(',')}).catch(() => 0), ensure()]); if (ext.archivesUi?.prep) await ext.archivesUi.prep(l.map(c => row(c.rid)).filter(Boolean), H); };
    ext.blocsCommuns?.add?.({KINDS: {[KIND]: ['🗃', NAME]}, HOSTS: {[KIND]: ['enquete']}, GROUP: {[KIND]: 'sourcer'}, ENQ_GROUP: {[KIND]: 'search'}, LIB: [[KIND, 'Recopie une ligne d’archive : ce qu’elle prouve, ce qu’elle ferme, où aller ensuite, et la phrase du rapport']], NOPART: [KIND], NOHEAD: [KIND], WIDE: [KIND],
        fresh: () => ({rid: 0}), skeleton: c => ({rid: 0, ...(c.cle ? {cle: c.cle} : {})}), body: enqBody, bind: enqBind, prep, reportCss});

    /* ═════════ 👤 la fiche d'une personne décédée ═════════ */
    const canAdd = d => !!Number(d?.person?.id) && d.person.kind !== 'animal' && d.person.living_status !== 'living' && !Number(d.person.is_locked) && !RO();
    const surFiche = l => { const s = settings(); return arr(l).filter(r => !Number(r.inv) || (CHOIX.ou.includes(r.ou) ? r.ou : s.ou) !== 'enquete'); };
    ext.personBlocks = ext.personBlocks || {};
    ext.personBlocks[BLOCK] = (index, detail, {isLocked = false} = {}) => {
        const p = detail?.person, l = p?.living_status === 'living' ? [] : surFiche(detail?.archives); if (!l.length || !A().card) return ''; keep(l);
        const one = r => `<article class="apa-one" data-apa-one="${Number(r.id)}"><header class="apa-one-h"><h4>${esc(icoDe(r))} ${esc(r.title || nomDe(r) || T(NAME))}</h4>${Number(r.inv) && r.inv_titre ? `<button type="button" class="table-link" data-apa-inv="${Number(r.inv)}">🕵️ ${esc(T('De l’enquête « {t} »', {t: r.inv_titre}))}</button>` : ''}</header>${slot(r.id, {host: 'fiche', pid: Number(p.id), ro: isLocked || RO()})}</article>`;
        return A().card(index, T('🗃 Les archives qui parlent'), l.length > 1 ? l.length : '', nb(l.map(one).join('')), 'span-12', canAdd(detail) ? `<button type="button" class="button small secondary" data-apa-new="${Number(p.id)}">＋ ${esc(T('Une lecture'))}</button>` : '');
    };

    /* ═════════ ouvrir ═════════ */
    /** 🗃 la fenêtre : sans « cle », choisir l'archive d'abord ; avec « id », une lecture gardée */
    const open = (o = {}) => { if (RO() && !o.exemple) { A().toast?.(T('Mode consultation : rien ne peut être modifié.'), 'error'); return Promise.resolve(null); } return need(u => u.open(o)); };
    const goto = fn => { const st = A().state; if (!st) return; document.querySelectorAll('dialog[open]').forEach(d => d.close()); fn(st); };
    let seul = '';
    const openSettings = (cle = '') => goto(st => { seul = cle; st.maintenanceTab = TAB[0]; A().persistUiState?.(); A().setModule?.('maintenance'); });
    let part = '';
    const openPage = (p = '') => goto(st => { part = p; st.listType = LIST; if (st.module === 'listes') { A().renderSidebar?.(); render(++st.workspaceToken); } else A().setModule?.('listes'); });
    const openInv = id => goto(st => { if (!Number(id)) return; st.enquetesTab = 'enquetes'; st.currentInvestigationId = Number(id); st.investigationFolderId = 0; A().setModule?.('enquetes'); });
    async function render(token) {
        const w = document.getElementById('workspace'); if (!w) return; const p = part; part = '';
        w.innerHTML = `<section class="page apa-page">${UI().spinner ? UI().spinner(T('Chargement…')) : ''}</section>`;
        const ok = await ensure(); if (token !== undefined && token !== A().state?.workspaceToken) return;
        const pg = w.querySelector('.apa-page'); if (!pg) return; if (!ok) { pg.innerHTML = broken(); return; }
        return ext.archivesUi.page(pg, {part: p, token});
    }
    ext.maintenance = ext.maintenance || {};
    ext.maintenance[TAB[0]] = async token => {
        const w = document.getElementById('workspace'); if (!w) return; w.innerHTML = `<section class="page">${UI().spinner ? UI().spinner(T('Chargement…')) : ''}</section>`;
        const ok = await ensure(); if (token !== undefined && token !== A().state?.workspaceToken) return; if (!ok) { w.innerHTML = `<section class="page">${broken()}</section>`; return; }
        const c = seul; seul = ''; return ext.archivesUi.settings(token, c);
    };
    /** un clic sur un dessin remontré tel quel, avant que la lecture vivante soit prête : gardé, puis rejoué */
    document.addEventListener('click', e => {
        const el = e.target.closest?.('.apa-slot'); if (!el || el._apaVif || RO()) return; const t = e.target.closest('button, input, summary'), a = t && [...t.attributes].find(x => x.name.startsWith('data-apa-')); if (!a) return;
        e.preventDefault(); el._apaAttend = `[${a.name}="${CSS.escape(a.value)}"]${t.type === 'radio' ? `[value="${CSS.escape(t.value)}"]` : ''}`;
    });
    document.addEventListener('click', e => {
        const b = e.target.closest?.('[data-apa-new], [data-apa-inv], [data-apa-list], [data-apa-set], [data-apa-voirfiche]'); if (!b) return; e.preventDefault(); const d = b.dataset;
        if (d.apaNew !== undefined) open({person: Number(d.apaNew) || 0}); else if (d.apaInv !== undefined) openInv(d.apaInv); else if (d.apaSet !== undefined) openSettings(d.apaSet); else if (d.apaVoirfiche !== undefined) A().openPersonById?.(Number(d.apaVoirfiche)); else openPage(d.apaList);
    });
    /** 🗃 un dépouillement → « Ce que cette ligne prouve » : la cote, l'image et les personnes sont reprises */
    const fromDigest = r => open({digest: r});

    /* ═════════ Listes, Réglages, le bloc de la fiche ═════════ */
    function register() {
        const app = A(), L = app.defaultListTypes, tabs = app.defaultMaintenanceTabs, B = app.defaultPersonBlocks; if (!Array.isArray(L)) return false;
        if (!L.some(x => x[0] === LIST)) L.push([LIST, '10f', '🗃 Les archives qui parlent']);
        const g = (ext.listGroupDefaults || []).find(x => x[0] === 'g_research'); if (g && !g[3].includes(LIST)) { const i = g[3].indexOf('regarde_la'); g[3].splice(i < 0 ? g[3].length : i + 1, 0, LIST); }
        if (Array.isArray(tabs) && !tabs.some(t => t[0] === TAB[0])) { const i = tabs.findIndex(t => t[0] === 'archives_dispo'); tabs.splice(i < 0 ? tabs.length : i + 1, 0, TAB); }
        if (ext.maintKeywords) ext.maintKeywords[TAB[0]] ||= 'archives lecture ligne registre conclusions preuve feu veuf succession table des décès tirage au sort conseil de famille dispense hypothèques délais lois règles modèles de ligne bureau phrase rapport surligneur';
        if (Array.isArray(B) && !B.some(b => b[0] === BLOCK)) { let i = B.findIndex(b => b[0] === 'fisc'); if (i < 0) i = B.findIndex(b => b[0] === 'probate'); B.splice(i < 0 ? B.length : i + 1, 0, [BLOCK, '🗃 Les archives qui parlent']); }
        if (app.defaultPersonBlockSpans) app.defaultPersonBlockSpans[BLOCK] ||= '12';
        let f = ext.listHandler; for (let n = 0; f && n < 80; n++, f = f._prev) if (f._apa) return true;
        const prev = ext.listHandler, h = type => (type === LIST ? (tok => render(tok)) : prev?.(type) || null); h._apa = true; h._prev = prev; ext.listHandler = h;
        return true;
    }
    if (!register()) document.addEventListener('DOMContentLoaded', register, {once: true});
    document.addEventListener('DOMContentLoaded', () => { setTimeout(register, 0); setTimeout(register, 1500); setTimeout(register, 4000); }, {once: true});

    /* ═════════ le menu ⋯ de la fiche, ⌘K, 🧭 Je veux… ═════════ */
    (ext.personMoreItems = ext.personMoreItems || []).push(detail => (canAdd(detail) ? {key: 'archives-parlent', icon: '🗃', label: T('Faire parler une archive'), run: () => open({person: Number(detail.person.id)})} : null));
    const MOTS = 'archives parlent lecture ligne registre preuve prouve conclusion deduire feu veuf defunt vivant deces encadrer succession table declaration tirage au sort conscrit conseil de famille dispense temoins mariage secours soldat hypotheques cadastre voisins adresse an iv habitants copies acte perdu eglise clandestin enregistre';
    const WAYS = [['🗃', 'Faire parler une archive', MOTS, 'Recopie une ligne : l’app dit ce qu’elle prouve', () => open()], ['🗃', 'Mes lectures d’archives', 'archives parlent lectures lignes recopiees preuves gardees', 'Listes', () => openPage('lectures')],
        ['🔎', 'Passer toute ma base en revue', 'archives parlent revue base deces encadres controler relire', 'Ce que tes fiches disent déjà sans que tu l’aies vu', () => openPage('revue')]];
    function provider(q) {
        const w = plat(q).replace(/[’']/g, ' ').split(/[^a-z0-9]+/).filter(x => x.length >= 3); if (!w.length) return [];
        return WAYS.filter(x => w.every(y => plat(`${T(x[1])} ${x[1]} ${x[2]}`).includes(y))).map(x => ({label: `${x[0]} ${T(x[1])}`, hint: T(x[3]), go: x[4]}));
    }
    ext.quickSearchProviders = ext.quickSearchProviders || []; if (!ext.quickSearchProviders.includes(provider)) ext.quickSearchProviders.push(provider);
    (ext.intentsHand = ext.intentsHand || []).push(H => [
        H('apa_open', 'chercher', '🗃', 'Savoir ce qu’une ligne d’archive prouve', 'Recopie la ligne, avec sa cote : l’app dit ce qui est sûr, ce qui est probable, ce qui reste à chercher, et prépare la phrase du rapport.', ['Listes', '🗃 Les archives qui parlent'], {act: ['trouver', 'verifier'], obj: ['archive', 'acte', 'deces'], words: MOTS, phrases: ['que prouve cet acte', 'comment lire cette ligne', 'que veut dire feu dans un acte', 'encadrer un décès'], ro: false, go: () => open(), module: 'listes'}),
        H('apa_revue', 'verifier', '🔎', 'Passer toute ma base en revue', 'L’app relit tes fiches et montre ce qu’elles disent déjà : un décès encadré, un père mort avant un mariage, un papier à ouvrir.', ['Listes', '🗃 Les archives qui parlent', 'Toute ma base'], {act: ['verifier', 'trouver'], obj: ['deces', 'arbre'], words: WAYS[2][2], phrases: ['relire toute ma base', 'quels décès sont encadrés'], go: () => openPage('revue'), module: 'listes'})]);

    /* ═════════ 📊 les vrais diagrammes (« 🎨 Refaire le dessin ») : les noms ici, le dessin dans heritage-diagram-archives.js ═════════ */
    const TD = ext.diagramTard, HD = ext.diagramLot17?.H;
    if (TD?.declare && HD?.C) {
        const {C} = HD, ETAT = [['', 'Normal'], ['sur', 'Sûr (bleu)'], ['prob', 'Probable (bleu clair)'], ['voir', 'À trouver (pointillé)'], ['mort', 'Mort (noir)'], ['exclu', 'Écarté (rayé)'], ['moi', 'Mis en valeur']], S = C('s', 'État', 'select', {choices: ETAT}), t = C('t', 'Texte'), p = C('p', 'Petit texte');
        const COUL = [C('encre', 'Traits et texte', 'color', {def: '#111111'}), C('fond', 'Le fond', 'color', {def: '#ffffff'}), C('bleu', 'Sûr', 'color', {def: '#055dff'}), C('clair', 'Probable', 'color', {def: '#dce8ff'})], G = 'Vie et mort', L = 'Liens', U = 'Un dessin raconte une seule lecture : pour en comparer deux, fais deux dessins côte à côte.';
        const place = l => C('ou', 'Position', 'select', {choices: l}), P = {fond: 'Le fond', titre: 'Le titre', case: 'Les cases', trait: 'Les traits', texte: 'Les textes', annee: 'Les années', legende: 'La légende'};
        // « 📊 Partir des données » : le même dessin rempli depuis l’arbre ou la base (les fonctions : heritage-diagram-archives.js)
        const QUI = [['moi', '🌳 Ma personne de départ (vivante : son ancêtre le plus proche)'], ['pere', 'Côté du père'], ['mere', 'Côté de la mère']];
        const APPS = {arcotes: [['anc:3', 'Mes ancêtres sur 3 générations'], ['anc:4', 'Mes ancêtres sur 4 générations']], arlibre: [...QUI, ['anc:3', 'Mes ancêtres sur 3 générations']], arcourbe: [['births_decade', 'Naissances par décennie'], ['marriages_decade', 'Mariages par décennie'], ['deaths_decade', 'Décès par décennie']],
            arbarres: [['occupations', 'Métiers'], ['surnames', 'Noms de famille'], ['firstnames', 'Prénoms'], ['causes', 'Causes de décès'], ['births_place', 'Lieux de naissance (communes)'], ['events_type', 'Événements par sorte']]};
        const avec = defs => Object.fromEntries(Object.entries(defs).map(([k, d]) => [k, {...d, apps: APPS[k] || QUI}]));
        const un = (icon, label, group, help, cols, options, sample) => ({icon, label, group, help, grids: [{key: 'rows', label: 'Les cases', cols}], options: [...options, ...COUL], pieces: P, multi: false, multiWhy: U, noLegend: true, vector: true, noCrit: true, sample: () => sample});
        TD.declare('archivesDessin', avec({
            arfrise: un('⏳', 'Frise : vivant ou mort, année par année', G, 'Une case par année : ce qui est sûr, ce qui est possible, ce qui est exclu. Un repère dit quel acte le prouve.', [C('y', 'Année', 'number'), C('j', 'Jusqu’à', 'number'), S, C('t', 'Ce qui le prouve')], [C('de', 'De', 'number'), C('a', 'À', 'number'), ...[['rien', 'case normale'], ['prob', 'bleu clair'], ['sur', 'bleu'], ['mort', 'noir'], ['voir', 'pointillé'], ['exclu', 'rayé']].map(([k, l]) => C(`l_${k}`, `Légende : ${l}`))], {o: {title: 'Quand Antoine DURAND est-il mort ?', de: 1809, a: 1818, l_rien: 'vivant', l_prob: 'mort possible', l_mort: 'déjà mort'}, rows: [{y: 1812, s: 'prob'}, {y: 1813, j: 1818, s: 'mort'}, {y: 1811, t: 'présent au mariage de Pierre'}, {y: 1812, t: 'dit « feu » au mariage de Marie'}]}),
            ararbre: un('👪', 'Petit arbre d’un acte', L, 'Une personne en haut, ses branches dessous, et leurs enfants. « Sous la branche » dit de quelle branche dépend une case.', [t, p, S, C('sous', 'Sous la branche')], [C('haut', 'Tout en haut'), C('hautp', 'Petit texte du haut')], {o: {title: 'Les héritiers de Léonard DURAND', haut: 'Léonard DURAND', hautp: 'mort en 1824'}, rows: [{t: 'Jean', p: '1/3', s: 'sur'}, {t: 'Marie', p: '1/3', s: 'sur'}, {t: 'un fils', p: 'déjà mort', s: 'mort'}, {t: 'Pierre', p: '1/6', s: 'sur', sous: 'un fils'}, {t: 'Anne', p: '1/6', s: 'sur', sous: 'un fils'}]}),
            arechelle: un('🪜', 'Échelle d’une dispense', L, 'Le couple commun en haut, puis chaque génération, de chaque côté, jusqu’aux mariés.', [place([['c', 'Couple commun'], ['g', 'À gauche'], ['d', 'À droite']]), t, p, S], [], {o: {title: 'Dispense du 3e au 3e degré'}, rows: [{ou: 'c', t: 'Jean MAZAUD et Marie DURAND', s: 'voir'}, {ou: 'g', t: 'Pierre MAZAUD'}, {ou: 'g', t: 'Le marié', s: 'moi'}, {ou: 'd', t: 'Anne MAZAUD'}, {ou: 'd', t: 'La mariée', s: 'moi'}]}),
            arcotes: un('⚖️', 'Deux côtés autour d’une personne', L, 'Une personne au milieu, les gens du côté du père à gauche, ceux du côté de la mère à droite.', [place([['c', 'Au milieu'], ['g', 'À gauche'], ['d', 'À droite']]), t, p, S], [C('tg', 'Titre de gauche'), C('td', 'Titre de droite')], {o: {title: 'Le conseil de famille', tg: 'Côté du père', td: 'Côté de la mère'}, rows: [{ou: 'c', t: 'Les enfants MAZAUD', s: 'moi'}, {ou: 'g', t: 'Jean MAZAUD', p: 'oncle'}, {ou: 'g', t: 'Louis DURAND', p: 'oncle par alliance'}, {ou: 'd', t: 'Pierre LACOMBE', p: 'oncle'}, {ou: 'd', t: 'Antoine VALOMBRE', p: 'ami'}]}),
            arplan: un('🧭', 'Une terre et ses voisins', 'Cartes', 'La terre au milieu, ce qui la touche au nord, à l’est, au sud et à l’ouest.', [place([['c', 'La terre'], ['n', 'Au nord'], ['o', 'À l’ouest'], ['e', 'À l’est'], ['s', 'Au sud']]), t, p, S], [], {o: {title: 'Le champ de la Croix, 1788'}, rows: [{ou: 'c', t: 'Le champ', p: 'de la Croix', s: 'moi'}, {ou: 'n', t: 'les héritiers VALOMBRE'}, {ou: 'o', t: 'la veuve DURAND'}, {ou: 'e', t: 'Jean LACOMBE'}, {ou: 's', t: 'le chemin'}]}),
            arbarres: un('📊', 'Sommes d’une archive', G, 'Une barre par ligne : une valeur, un impôt, une dette. Le texte à droite est écrit tel quel.', [t, C('v', 'Valeur', 'number'), C('vt', 'Écrit comme ça'), S], [], {o: {title: 'Ce qu’il laissait'}, rows: [{t: 'Meubles', v: 310, vt: '310 francs'}, {t: 'Terres', v: 1400, vt: '1 400 francs', s: 'sur'}]}),
            archemin: un('🛤', 'De page en page, d’adresse en adresse', G, 'Une étape après l’autre : une page du registre, une adresse, un volume, avec l’année.', [C('y', 'Année', 'number'), t, p, S], [], {o: {title: 'Une terre, de compte en compte'}, rows: [{y: 1841, t: 'Pierre MAZAUD', p: 'folio 112'}, {y: 1863, t: 'Jean MAZAUD', p: 'folio 245', s: 'sur'}, {y: 1890, t: 'Antoine DURAND', p: 'folio 388', s: 'voir'}]}),
            arlibre: un('✏️', 'Dessin libre d’une archive', 'Cartes', 'Les formes une par une : cases, traits, textes, ronds, tracés, images. Le plus simple : « 🎨 Refaire le dessin ».', [C('q', 'Forme', 'select', {choices: [['rect', 'Rectangle'], ['trait', 'Trait'], ['texte', 'Texte'], ['rond', 'Rond'], ['trace', 'Tracé'], ['image', 'Image']]}), t, C('x', 'À droite', 'number'), C('y', 'En bas', 'number'), C('w', 'Largeur', 'number'), C('h', 'Hauteur', 'number'), C('z', 'Taille ou épaisseur', 'number')], [C('lw', 'Largeur du dessin', 'number'), C('lh', 'Hauteur du dessin', 'number')], {o: {title: 'De Villeneuve à Montval', lw: 320, lh: 120}, rows: [{q: 'trait', x: 50, y: 70, w: 200, h: 0, z: 3, c: '#055dff', m: 'trajet', n: 'Le trajet'}, {q: 'rond', x: 50, y: 70, w: 14, h: 14, f: '#055dff', c: '#111111', z: 2, m: 'lieu-1', n: 'Villeneuve'}, {q: 'texte', x: 50, y: 50, t: 'Villeneuve, 1872', z: 14, f: '#111111', m: 'lieu-1', n: 'Villeneuve'}, {q: 'rond', x: 250, y: 70, w: 14, h: 14, f: '#055dff', c: '#111111', z: 2, m: 'lieu-2', n: 'Montval'}, {q: 'texte', x: 250, y: 50, t: 'Montval, 1880', z: 14, f: '#111111', m: 'lieu-2', n: 'Montval'}]}),
            arcourbe: un('📈', 'Une somme, année après année', G, 'Une ligne qui monte ou qui baisse : un impôt, un loyer, un rang dans la liste.', [C('y', 'Année', 'number'), C('v', 'Valeur', 'number'), C('vt', 'Écrit comme ça'), S], [], {o: {title: 'La taille des MAZAUD'}, rows: [{y: 1781, v: 14}, {y: 1782, v: 15}, {y: 1783, v: 15}, {y: 1784, v: 9, s: 'mort', vt: '9 livres'}, {y: 1785, v: 9}]}),
        }));
    }

    ext.archivesParlent = {open, openPage, openList, openSettings, openInv, settings, save, ensure, rows, row, get, post, keep, garde, refill, slot, light, conclusions, look, tag, refOf, icoDe, nomDe, surFiche, fromDigest, canAdd, pieceOf, closedRows, openRows, RO, DEF, CHOIX, LIST, BLOCK, KIND, KEY, TAB, NAME, ST};
})();
