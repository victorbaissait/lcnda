/* LCNDA — les greffes des archives, posées sur ce qui existe déjà (petit fichier, toujours chargé) :
 *  🔤 « D’où vient la faute ? » pour une naissance, un baptême, un mariage : la même mécanique que dans « 🧾 La mort vue par le fisc »
 *     (heritage-blocs-fisc.js : etat, famOf, fault), depuis l’événement de la fiche, « Variantes de nom » ou le menu de la fiche ;
 *  📝 le champ « Mention marginale » : chaque mention ouvre sa piste, avec l’acte à demander ;
 *  🏛 « Quel bureau pour quelle commune ? » : l’écran (heritage-bureaux.js) est chargé quand on l’ouvre.
 * Serveur : lib/greffes.php. Essais : tests/test-greffes.js */
(root => {
    'use strict';
    const C = root.LCNDA_EXT?.fiscDeces || (typeof require === 'function' ? require('./heritage-blocs-fisc.js') : null); if (!C) return;
    const I = () => root.LCNDA_I18N || (typeof require === 'function' ? require('./app-i18n.js') : null);
    const T = (s, v) => (I() ? I().t(s, {ctx: 'archives', ...v}) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const arr = v => (Array.isArray(v) ? v : []);

    /* ═════════ 🔤 la chaîne des copies d’un acte ═════════ */
    const SRC_43 = 'https://archive.org/details/10548846bsb', SRC_92 = 'https://archive.org/details/bub_gb_9UYUAAAAYAAJ';
    /** la sorte de chaîne d’un événement : {par : avant 1792, les registres de la paroisse, mar} */
    // de 1793 à 1803, un des deux registres partait au district, puis au département (loi du 20 septembre 1792, titre II, art. 9 et 11) ; ensuite au greffe
    const sortOf = ev => ({mar: ev?.tag === 'MARR', dis: ev?.tag !== 'CHR' && ev?.tag !== 'BAPM' && (y => y > 1792 && y < 1804)(C.yearIn(ev?.date_text) || Number(ev?.year) || 0), par: ev?.tag === 'CHR' || ev?.tag === 'BAPM' || (C.yearIn(ev?.date_text) || Number(ev?.year) || 9999) < 1793});
    /** les quatre fois où le nom a été écrit : [{k, i, t, d, w, faute, pasvu, v, e}] */
    function chain(ev, data, who) {
        const s = sortOf(ev), date = C.dateOf(ev?.date_text), y = date.y || Number(ev?.year) || 0;
        const E = [
            {k: 'acte', i: '📜', t: s.par ? T('Le registre de la paroisse') : T('Le registre de la commune'), d: date.t || (y ? String(y) : ''), w: s.par ? T('écrit par le curé') : T('écrit par la mairie'),
                faute: s.par ? ['La faute « {mot} » est déjà dans le registre de la paroisse ({d}).', 'La faute « {mot} » est déjà dans le registre de la paroisse.'] : ['La faute « {mot} » est déjà dans le registre de la commune ({d}).', 'La faute « {mot} » est déjà dans le registre de la commune.'],
                pasvu: s.par ? 'Elle a pu naître juste avant : le registre de la paroisse n’a pas été vu.' : 'Elle a pu naître juste avant : le registre de la commune n’a pas été vu.'},
            s.dis ? {k: 'greffe', i: '⚖️', t: T('Le double du registre'), d: '', w: T('envoyé au district, puis au département'),
                faute: ['La faute « {mot} » est dans le double du registre ({d}).', 'La faute « {mot} » est dans le double du registre.'], pasvu: 'Elle a pu naître juste avant : le double du registre n’a pas été vu.'}
                : {k: 'greffe', i: '⚖️', t: T('Le double du greffe'), d: !s.par && y > 1805 ? T('début {y}', {y: String(y + 1)}) : '', w: s.par ? T('le second registre, quand il existe') : T('le second registre, envoyé au tribunal'),
                    faute: ['La faute « {mot} » est dans le double du greffe ({d}).', 'La faute « {mot} » est dans le double du greffe.'], pasvu: 'Elle a pu naître juste avant : le double du greffe n’a pas été vu.'},
            {k: 'table', i: '🗂', t: s.par ? T('La table du registre') : T('La table décennale'), d: '', w: T('dressée plus tard, d’après les registres'),
                faute: ['La faute « {mot} » est dans la table ({d}).', 'La faute « {mot} » est dans la table.'], pasvu: 'Elle a pu naître juste avant : la table n’a pas été vue.'},
            {k: 'index', i: '🌐', t: T('L’index en ligne'), d: T('aujourd’hui'), w: T('lu par quelqu’un d’autre')},
        ];
        return E.map(x => ({...x, v: String(data?.[x.k] || ''), e: C.etat(data?.[x.k], who)}));
    }
    /** {E, f, dit} : la même règle que pour le fisc */
    const faultOf = (ev, data, who) => C.fault({acte: '', st: ''}, who, chain(ev, data, who));

    /* ═════════ 📝 la mention en marge ═════════ */
    const fold = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
    /** la piste d’une mention {sorte, marge, date, lieu} pour {nom} ; null si la sorte n’en a pas */
    function mention(m, nom) {
        const k = fold(m.sorte), lieu = String(m.lieu || '').trim(), date = String(m.date || '').trim(), M = ['mariage', 'divorce', 'décès', 'reconnaissance', 'légitimation'].map(x => fold(T(x))); // le mot, dans la langue de l’écran
        const mots = () => {
            const acte = k.startsWith('mariage') || k === M[0] ? T('l’acte de mariage') : k.startsWith('divorce') || k === M[1] ? T('l’acte ou le jugement de divorce') : k.startsWith('deces') || k === M[2] ? T('l’acte de décès')
                : k.startsWith('reconnaissance') || k === M[3] ? T('l’acte de reconnaissance') : k.startsWith('legitim') || k === M[4] ? T('l’acte de mariage des parents') : '';
            if (!acte) return null;
            const iso = /^(\d{4})-(\d\d)-(\d\d)$/.exec(date), dit = iso ? I().fmtDate(new Date(Date.UTC(+iso[1], iso[2] - 1, +iso[3])), {day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'}) : date;
            const who = nom || T('cette personne'), ou = lieu || T('commune à trouver'), quand = dit || T('date à trouver');
            return {acte, n: who, ou, quand};
        };
        const x = mots(); if (!x) return null; const enFr = I()?.enFrancais || (f => f());
        // la piste est dans la langue de l’écran ; la lettre reste en français : elle part dans une mairie de France
        return {acte: x.acte, lieu, date, titre: T('Demander {acte} de {n}', x), texte: T('D’après la mention en marge : {acte}, {ou}, {quand}.', x), ...enFr(() => { const y = mots(); return {
            a: lieu ? T('Mairie de {c}', {c: lieu}) : T('Mairie'), objet: T('Demande de copie : {acte} de {n}', y),
            lettre: T('Madame, Monsieur,\n\nPouvez-vous m’envoyer une copie intégrale de {acte} de {n} ({quand}) ? La mention en marge d’un autre acte l’indique.\n\nAvec mes remerciements.', y)}; })};
    }
    const core = {sortOf, chain, faultOf, mention, SRC_43};
    if (typeof module === 'object' && module.exports) module.exports = core;
    if (!root.document) return;

    /* ═════════ l’écran ═════════ */
    const doc = root.document, ext = root.LCNDA_EXT, A = () => root.LCNDA_APP || {};
    const res = r => (r && r.result !== undefined ? r.result : r);
    const get = (action, q) => A().api(action, q).then(res);
    const post = (action, body = {}) => A().api(action, {}, {method: 'POST', body}).then(res);
    const kiosk = () => doc.body?.classList.contains('is-kiosk') || !!root.LCNDA_GUEST;
    const toast = (m, k) => A().toast?.(m, k);
    const undoToast = (m, o) => (A().undoToast ? A().undoToast(m, o) : toast(m));
    const dialog = o => (ext.openDialog || A().openDialog)(o);
    const btn = (attrs, html, cls = 'button small secondary') => `<button type="button" class="${cls}" ${attrs}>${html}</button>`;
    /** ranger par le serveur, avec ↶ */
    async function ranger(items, source, msg) {
        const body = {items, source}; let r = await post('grf_do', body);
        const redraw = () => ext.refreshView?.();
        await redraw();
        undoToast(r.already ? T('Déjà rangé.') : msg, {undo: async () => { await post('grf_undo', {rid: r.rid}); await redraw(); }, redo: async () => { r = await post('grf_do', body); await redraw(); }});
        return r;
    }

    async function openFaute(pid, evId = 0) {
        let R; try { R = await get('grf_faute', {pid, ev: evId}); } catch (e) { return toast(e.message, 'error'); }
        if (!R.who?.id) return toast(T('Personne introuvable : la fiche a peut-être été supprimée.'), 'error');
        const who = R.who, events = arr(R.events);
        const ev = () => events.find(x => Number(x.id) === Number(evId)) || events[0] || {tag: 'BIRT', date_text: '', id: 0};
        if (!evId && events.length) { evId = Number(events[0].id); R = await get('grf_faute', {pid, ev: evId}); }
        let D = {acte: '', greffe: '', table: '', index: '', typ: 'lecture', ...(R.data || {})};
        const name = e => ({BIRT: T('Naissance'), CHR: T('Baptême'), BAPM: T('Baptême'), MARR: T('Mariage')})[e.tag] || e.tag;
        const ro = kiosk();
        const bad = () => { const seen = new Set(); return chain(ev(), D, who).filter(s => s.e === 'ko').map(s => ({k: s.k, w: C.famOf(s.v, who)})).filter(x => !seen.has(C.plat(x.w)) && seen.add(C.plat(x.w))); };
        const note = k => [chain(ev(), D, who).find(s => s.k === k)?.t, C.yearIn(ev().date_text) || ''].filter(Boolean).join(', ');
        const dg = dialog({eyebrow: T('L’ÉCRITURE DU NOM'), title: `🔤 ${T('D’où vient la faute ?')}`, wide: true, submitLabel: ro ? T('Fermer') : T('Enregistrer'),
            body: `<div class="grf-faute"><p>${esc(T('Son nom a été recopié plusieurs fois. Écris ce que tu lis à chaque étape (vide = pas vu). L’app montre où la faute commence.'))}</p>
                ${events.length > 1 ? `<label>${esc(T('L’acte'))}<select data-grf-sel>${events.map(e => `<option value="${Number(e.id)}"${Number(e.id) === Number(evId) ? ' selected' : ''}>${esc([name(e), e.date_text].filter(Boolean).join(', '))}</option>`).join('')}</select></label>` : ''}
                <div data-grf-chain></div></div>`,
            onSubmit: async () => {
                if (ro) return true;
                const r = await post('grf_faute_save', {pid, ev: ev().id || 0, data: D}), was = r.before, now = {...D}, id = ev().id || 0;
                undoToast(T('Lecture enregistrée.'), {undo: () => post('grf_faute_save', {pid, ev: id, data: was}), redo: () => post('grf_faute_save', {pid, ev: id, data: now})});
                return true;
            }});
        const box = dg.querySelector('[data-grf-chain]');
        const paint = () => {
            const F = faultOf(ev(), D, who);
            F.E.forEach((s, j) => { const li = box.querySelector(`[data-grf-step="${s.k}"]`); li.className = `${s.e === 'ko' ? 'is-ko' : ''}${j === F.f ? ' is-first' : ''}`; const r = li.querySelector('.fisc-r'); r.className = `fisc-r is-${s.e}`; r.textContent = s.e === 'ok' ? `✓ ${T('juste')}` : s.e === 'ko' ? `✗ ${T('faute')}` : `? ${T('pas vu')}`; li.querySelector('.fisc-flag').hidden = j !== F.f; });
            box.querySelector('[data-grf-dit]').textContent = F.dit;
            const have = new Set(arr(who.vars).map(v => C.plat(v.last)));
            box.querySelector('[data-grf-put]').innerHTML = ro ? '' : bad().map(x => (have.has(C.plat(x.w)) ? `<span class="fisc-pc">✓ ${esc(T('« {mot} » est déjà dans ses variantes de nom.', {mot: x.w}))}</span>` : btn(`data-grf-var="${x.k}"`, `＋ ${esc(T('Ranger « {mot} » dans ses variantes', {mot: x.w}))}`, 'button small'))).join('');
        };
        const draw = () => {
            box.innerHTML = `<ol class="fisc-chain">${chain(ev(), D, who).map(s => `<li data-grf-step="${s.k}"><b>${s.i} ${esc(s.t)}</b><small>${esc([s.d, s.w].filter(Boolean).join(' · '))}</small><input data-grf-k="${s.k}" maxlength="120" value="${esc(s.v)}" placeholder="${esc(T('pas vu'))}" aria-label="${esc(T('Le nom lu : {t}', {t: s.t}))}" autocomplete="off"${ro ? ' readonly' : ''}><span class="fisc-r"></span><span class="fisc-flag" hidden>${esc(T('première fois'))}</span></li>`).join('')}</ol>
                <p class="fisc-note" data-grf-dit role="status"></p>
                <label>${esc(T('Une écriture différente, c’est quoi ?'))}<select data-grf-typ><option value="lecture">${esc(T('Une mauvaise lecture'))}</option><option value="autre"${D.typ === 'autre' ? ' selected' : ''}>${esc(T('Un autre nom porté'))}</option></select></label>
                <p class="fisc-acts" data-grf-put></p>
                ${sortOf(ev()).par ? '' : sortOf(ev()).dis ? `<p class="fisc-pc">${esc(T('De 1793 à 1803, l’un des deux registres part au district, puis au département.'))} <a href="${SRC_92}" target="_blank" rel="noopener noreferrer">${esc(T('Loi du 20 septembre 1792, titre II, articles 9 et 11'))} ↗</a></p>`
                    : `<p class="fisc-pc">${esc(T('Depuis 1804, chaque année le registre est clos, et l’un des deux doubles part au greffe.'))} <a href="${SRC_43}" target="_blank" rel="noopener noreferrer">${esc(T('Code civil de 1804, article 43'))} ↗</a></p>`}`;
            paint();
        };
        draw();
        dg.addEventListener('input', e => { const k = e.target.dataset?.grfK; if (k) { D[k] = e.target.value; paint(); } });
        dg.addEventListener('change', async e => {
            if (e.target.dataset?.grfTyp !== undefined) D.typ = e.target.value;
            if (e.target.dataset?.grfSel !== undefined) { evId = Number(e.target.value); try { const n = await get('grf_faute', {pid, ev: evId}); D = {acte: '', greffe: '', table: '', index: '', typ: 'lecture', ...(n.data || {})}; draw(); } catch (err) { toast(err.message, 'error'); } }
        });
        dg.addEventListener('click', async e => {
            const t = e.target.closest('[data-grf-var]'); if (!t) return;
            const x = bad().find(b => b.k === t.dataset.grfVar); if (!x) return;
            const b = {person_id: who.id, type: D.typ === 'autre' ? 'variant' : 'misread', last_name: x.w, date_text: String(C.yearIn(ev().date_text) || ''), source_note: note(x.k)};
            t.disabled = true;
            try {
                let id = Number((await post('add_variant', b)).id) || 0;
                const reload = async () => { const n = await get('grf_faute', {pid, ev: evId}); who.vars = arr(n.who?.vars); if (dg.isConnected) paint(); await ext.refreshView?.(); };
                await reload();
                undoToast(T('« {mot} » est rangé dans ses variantes.', {mot: x.w}), {undo: async () => { await post('delete_variant', {id}); await reload(); }, redo: async () => { id = Number((await post('add_variant', b)).id) || 0; await reload(); }});
            } catch (err) { t.disabled = false; toast(err.message, 'error'); }
        });
        return dg;
    }
    (ext.personMoreItems = ext.personMoreItems || []).push(detail => { const p = detail?.person || {}; return p.id && p.kind !== 'animal' ? {key: 'grf-faute', icon: '🔤', label: T('D’où vient la faute ?'), run: () => openFaute(Number(p.id))} : null; });

    /* ── 📝 le champ « Mention marginale » ── */
    const MENTIONS = new Map(); let nM = 0;
    function mentionHtml(f, v) {
        const F = root.LCNDA_FIELDS, subs = arr(f.sub), text = (s, row) => (s ? String(F.get(s.type)?.toText?.(s, row?.[s.key], {}) || '') : '');
        const sel = subs.find(s => s.type === 'select'), date = subs.find(s => s.type === 'date'), place = subs.find(s => s.type === 'place');
        const p = A().state?.currentPerson?.person, nom = p ? [p.first_name, p.last_name].filter(Boolean).join(' ') : '';
        return arr(v).map(row => {
            const m = mention({sorte: text(sel, row), date: text(date, row), lieu: text(place, row)}, nom); if (!m) return '';
            const id = `m${++nM}`; MENTIONS.set(id, {m, pid: Number(p?.id) || 0}); if (MENTIONS.size > 300) MENTIONS.delete(MENTIONS.keys().next().value);
            return `<div class="grf-mention"><p><b>📝 ${esc(m.titre)}</b><br><span class="muted">${esc(m.texte)}</span></p>${kiosk() || !p?.id ? '' : `<p class="fisc-acts">${btn(`data-grf-piste="${id}"`, `＋ ${esc(T('Une piste'))}`)}${btn(`data-grf-lettre="${id}"`, `📮 ${esc(T('Actes à demander'))}`)}</p>`}</div>`;
        }).join('');
    }
    const wrapGroup = () => {
        const G = root.LCNDA_FIELDS?.get?.('group'); if (!G || G._grf) return; G._grf = true; const rh = G.renderHtml;
        G.renderHtml = function (f, v, ctx) { const h = rh.call(this, f, v, ctx); return f?.tf === 'margin' && h && !f.priv ? h + mentionHtml(f, v) : h; };
    };
    wrapGroup(); doc.addEventListener('DOMContentLoaded', wrapGroup, {once: true});
    /** une piste toute prête : dans une enquête, ou dans le journal de la fiche (pid) */
    const piste = (titre, texte, pid = 0, eyebrow = '') => pisteDialog({pid, m: {titre, texte}}, eyebrow);
    async function pisteDialog(x, eyebrow = T('MENTION MARGINALE')) {
        let list = []; try { list = arr((await get('investigations', {status: 'all'})).investigations); } catch (_) {}
        const mine = list.filter(i => Number(i.person_id) === x.pid), rest = list.filter(i => Number(i.person_id) !== x.pid), opt = i => `<option value="${Number(i.id)}">🕵️ ${esc(i.title)}</option>`;
        dialog({eyebrow, title: `📝 ${T('Ouvrir la piste')}`, submitLabel: T('Ajouter'),
            body: `<div class="grf-faute"><p><b>${esc(x.m.titre)}</b><br>${esc(x.m.texte)}</p><label>${esc(T('Où la mettre ?'))}<select name="inv">${mine.map(opt).join('')}${x.pid ? `<option value="0">👤 ${esc(T('Le journal de sa fiche'))}</option>` : ''}${rest.length ? `<optgroup label="${esc(T('Les autres enquêtes'))}">${rest.slice(0, 300).map(opt).join('')}</optgroup>` : ''}</select></label></div>`,
            onSubmit: async form => { if (!x.pid && !Number(form.elements.inv.value)) { toast(T('Choisis une enquête où ranger ça.'), 'error'); return false; } await ranger([{dest: 'piste', person_id: x.pid, investigation_id: Number(form.elements.inv.value) || 0, title: x.m.titre, text: x.m.texte}], x.m.titre, T('Piste ajoutée.')); return true; }});
    }

    /* ── les clics ── */
    doc.addEventListener('click', async ev => {
        const t = ev.target.closest?.('[data-grf-faute], [data-grf-piste], [data-grf-lettre]'); if (!t) return;
        ev.preventDefault(); ev.stopPropagation(); const d = t.dataset;
        if (d.grfFaute !== undefined) return openFaute(Number(d.grfFaute), Number(d.grfEv) || 0);
        const x = MENTIONS.get(d.grfPiste || d.grfLettre); if (!x || kiosk()) return;
        try {
            if (d.grfPiste) return await pisteDialog(x);
            t.disabled = true; await ranger([{dest: 'courrier', person_id: x.pid, title: x.m.objet, text: x.m.lettre, to: x.m.a}], T('Mention marginale'), T('La lettre est dans « 📮 Actes à demander ».'));
        } catch (err) { t.disabled = false; toast(err.message, 'error'); }
    }, true);

    /* ── 🏛 Quel bureau pour quelle commune ? : les portes (l’écran est chargé à la demande) ── */
    const ensureBur = async () => { if (!ext.bureauxUi) await root.LCNDA_LAZY?.load('bureaux'); if (!ext.bureauxUi) throw new Error(T('Cet écran n’a pas pu se charger. Recharge la page.')); return ext.bureauxUi; };
    const openBur = (start = {}) => ensureBur().then(u => u.open(start)).catch(e => toast(e.message, 'error'));
    const BUR = 'bureaux';
    const burList = () => {
        const L = A().defaultListTypes; if (!Array.isArray(L)) return false;
        if (!L.some(x => x[0] === BUR)) L.push([BUR, '10g', '🏛 Quel bureau pour quelle commune ?']);
        const g = arr(ext.listGroupDefaults).find(x => x[0] === 'g_research'); if (g && !g[3].includes(BUR)) g[3].push(BUR);
        let f = ext.listHandler; for (let n = 0; f && n < 80; n++, f = f._prev) if (f._bur) return true;
        const prev = ext.listHandler, h = type => (type === BUR ? (token => {
            const w = doc.getElementById('workspace'); if (!w) return;
            w.innerHTML = `<section class="page">${root.LCNDA_UI?.pageHeader ? root.LCNDA_UI.pageHeader({title: `🏛 ${T('Quel bureau pour quelle commune ?')}`, help: T('Tu écris le bureau une fois : l’app le retient et range tes ancêtres.')}) : ''}<div data-bur-page></div></section>`;
            ensureBur().then(u => (token === undefined || token === A().state?.workspaceToken ? u.mount(w.querySelector('[data-bur-page]')) : null)).catch(e => toast(e.message, 'error'));
        }) : prev?.(type) || null); h._bur = true; h._prev = prev; ext.listHandler = h; return true;
    };
    if (!burList()) doc.addEventListener('DOMContentLoaded', burList, {once: true});
    doc.addEventListener('DOMContentLoaded', () => { setTimeout(burList, 0); setTimeout(burList, 1500); setTimeout(burList, 4000); }, {once: true});
    const WORDS = 'quel bureau enregistrement justice de paix hypotheques recrutement commune 3 q 4 u 4 q salle de lecture carte visite';
    (ext.quickSearchProviders = ext.quickSearchProviders || []).push(q => { const w = fold(q).split(/\s+/).filter(x => x.length >= 3), hay = fold(`${T('Quel bureau pour quelle commune ?')} ${WORDS}`); return w.length && w.every(x => hay.includes(x)) ? [{label: `🏛 ${T('Quel bureau pour quelle commune ?')}`, hint: T('Listes'), go: () => openBur()}] : []; });
    /* la fiche d’un lieu */
    (ext.monographSections = ext.monographSections || []).push({id: 'bureaux', icon: '🏛', label: 'Ses bureaux', group: 'Le lieu', defaultOn: true, source: '',
        render: async (pl, host) => {
            if (pl.country && !/^(france|fr|fra)$/i.test(String(pl.country).trim())) return false;
            const u = await ensureBur(); await u.load(); const town = String(pl.name || '').split(/[,(]/)[0].trim(); if (!town) return false;
            host.innerHTML = `<div class="bur"><div class="bur-grid">${['enr', 'jp', 'hyp', 'rec'].map(k => u.answer(k, town, 0)).join('')}</div><p>${btn(`data-bur-go="${esc(town)}"`, `🏛 ${esc(T('Écrire ou changer ses bureaux'))}`)}</p></div>`;
            return true;
        }});
    /* 🌍 Où chercher ? : le bon bureau, là où la personne est morte */
    const oucBur = async (view, body) => {
        const pid = Number(view?.pid) || 0; if (!pid || !body || body.querySelector('.bur-home')) return;
        try {
            const u = await ensureBur(); const d = await u.load(), who = d.people.find(x => x.id === pid), pl = who && d.places[who.place];
            if (!who || !pl || !body.isConnected || body.querySelector('.bur-home')) return;
            const lines = ['enr', 'jp'].map(k => [k, u.find(k, pl.name, who.y)]).map(([k, r]) => (r.state === 'ok' ? `${k === 'enr' ? T('Bureau de l’enregistrement') : T('Justice de paix')} : ${r.list[0].office.alias || r.list[0].office.name}` : '')).filter(Boolean);
            const box = doc.createElement('p'); box.className = 'bur-home'; box.innerHTML = `🏛 <b>${esc(pl.name)}</b> ${esc(lines.join(' · ') || T('bureau pas encore écrit'))} ${btn(`data-bur-go="${esc(pl.name)}" data-bur-y="${who.y || ''}"`, esc(T('Quel bureau ?')))}`;
            (body.querySelector('.ouc-facts') || body.firstElementChild)?.after(box);
        } catch (_) {}
    };
    const hookOuc = (n = 0) => { const O = ext.ouChercher; if (!O) { if (n < 100) setTimeout(() => hookOuc(n + 1), 200); return; } O.afterRedraw = O.afterRedraw || []; if (!O.afterRedraw.includes(oucBur)) O.afterRedraw.push(oucBur); };
    hookOuc();
    doc.addEventListener('click', e => { const t = e.target.closest?.('[data-bur-go]'); if (!t) return; e.preventDefault(); openBur({town: t.dataset.burGo, year: t.dataset.burY || ''}); });

    ext.greffes = {...core, openBur, ensureBur, openFaute, ranger, mentionHtml, piste};
})(typeof window !== 'undefined' ? window : globalThis);
