/**
 * 📚 Recueil ↔ 📑 Dépouillements (maquette docs/design/recueil-depouillement.html ; serveur : lib/recueil_depouillement.php, actions rcdp_*).
 * Un recueil peut être dépouillé en entier, en partie ou en plusieurs morceaux ; un dépouillement peut couvrir plusieurs recueils.
 * Certains recueils sont des feuilles sans numérotation : une page se nomme par son nom (« f° 3 r° ») ou, sans nom, « vue 12 »
 * (sa place dans le recueil) ; le lien se fait page par page (recueil_digest_pages), jamais par un numéro imprimé.
 *  - dans le recueil (onglet Pages) : la bande des pages dépouillées (un clic ouvre le dépouillement ; le gris sélectionne ces pages),
 *    les pastilles ↗ sur les vignettes, « 📑 Dépouiller ces pages… », « 🔗 Relier un dépouillement existant… » ;
 *  - une page du recueil : le dépouillement où elle est relevée, les personnes (→ fiche), les foyers, la transcription ;
 *  - Listes › Dépouillements : « 📚 recueil, vues a–b ↗ » sur la carte, ou « 🔗 Relier à un recueil… » ; dans un dépouillement ouvert,
 *    ses recueils ; dans une page, « 📚 Voir dans le recueil ↗ », chaque photo → sa page du recueil, chaque personne → fiche et page.
 * Et aussi : « ＋ Relever ici » depuis une page du recueil ; une seule transcription (la page du recueil est la référence, le dépouillement
 * la montre ; deux textes différents → on voit les deux et l'on choisit, rien n'est écrasé en silence) ; « 📑 n % dépouillé » et la
 * mini-bande sur les cartes des recueils ; les pages absentes hachurées ; « 📑 Dépouiller ce morceau » depuis le sommaire ;
 * « ↩ Reprendre où j'en étais » (sur cet appareil) ; la meilleure photo de la page du recueil d'abord ; chercher un nom dans le recueil
 * trouve aussi les personnes relevées dans ses dépouillements.
 * Mode consultation / invité / base en lecture seule : on regarde seulement, et jamais le nom d'une fiche confidentielle.
 *   ext.recueilDepouillement.pages(body, ctx) · pageBox(el, page, ctx) · digestList(section) · digestHead(host, row, o) · digestPage(host, row, n, media)
 * Essai : tests/test-recueil-depouillement.js.
 */
(() => {
    'use strict';
    const A = () => window.LCNDA_APP;
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const T = (k, v) => (window.LCNDA_I18N?.t ? window.LCNDA_I18N.t(k, v) : String(k).replace(/\{(\w+)\}/g, (m, x) => (v && v[x] != null ? v[x] : m)));
    const esc = v => A().escapeHtml(v ?? '');
    const plural = (n, one, many) => (window.LCNDA_I18N && window.LCNDA_I18N.lang !== 'fr' ? window.LCNDA_I18N.plural(n, one, many) : `${Number(n || 0).toLocaleString('fr-FR')} ${n > 1 ? many : one}`);
    const get = (a, q = {}) => A().api(a, q);
    const post = (a, body) => A().api(a, {}, {method: 'POST', body}).then(r => r?.result ?? r);
    const toast = (...a) => A().toast(...a);
    const undoToast = (m, o) => (A().undoToast ? A().undoToast(m, o) : toast(m));
    const ro = () => !!(document.body?.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly') || window.LCNDA_GUEST);
    const S = () => A().state;
    const NCOL = 4; // rcdp-c0 … rcdp-c3 (assets/css/recueil-depouillement.css)
    const thumbOf = i => (i ? `media/${encodeURIComponent(i.thumbnail || i.filename)}` : '');

    /* ─── les noms des pages : « f° 3 r° » s'il y en a un, sinon « vue 12 » ─── */
    const vueName = (num, label) => (String(label || '').trim() || T('vue {n}', {n: String(num)}));
    const rangeName = part => {
        if (!part) return '';
        const a = part.from_num, b = part.to_num ?? part.from_num;
        if (!String(part.from_label || '').trim() && !String(part.to_label || '').trim()) return a === b ? T('vue {n}', {n: String(a)}) : T('vues {a}–{b}', {a: String(a), b: String(b)});
        return a === b ? vueName(a, part.from_label) : `${vueName(a, part.from_label)} – ${vueName(b, part.to_label)}`;
    };
    const dRange = part => (String(part.digest_from) === String(part.digest_to) ? T('page {p}', {p: String(part.digest_from)}) : T('pages {a}–{b}', {a: String(part.digest_from), b: String(part.digest_to)}));
    /** des pages (dans l'ordre du recueil) → les plages qui se suivent */
    const runs = (pages, ids) => {
        const out = []; let cur = null;
        pages.forEach(p => { if (!ids.has(p.id)) { cur = null; return; } if (!cur) { cur = {from_num: p.num, from_label: p.label, from_page_id: p.id}; out.push(cur); } Object.assign(cur, {to_num: p.num, to_label: p.label, to_page_id: p.id}); });
        return out;
    };

    /* ─── ↩ Reprendre où j'en étais : la dernière page vue, par recueil et par dépouillement (sur cet appareil seulement) ─── */
    const HERE = 'lcnda-rcdp-ici';
    const hereRead = () => { try { const v = JSON.parse(localStorage.getItem(HERE) || '{}'); return {r: v.r || {}, d: v.d || {}}; } catch (_) { return {r: {}, d: {}}; } };
    const hereWrite = (k, id, v) => { try { const h = hereRead(); h[k][String(id)] = v; localStorage.setItem(HERE, JSON.stringify(h)); } catch (_) {} };
    const sameText = (a, b) => String(a || '').replace(/\s+/g, ' ').trim() === String(b || '').replace(/\s+/g, ' ').trim();

    /* ─── ouvrir une fiche ─── */
    document.addEventListener('click', e => {
        const b = e.target.closest?.('[data-rcdp-person]');
        if (!b) return;
        e.preventDefault(); e.stopPropagation();
        S().currentPersonId = Number(b.dataset.rcdpPerson); A().setModule('personnes');
    });
    const openDigest = (id, page) => ext.openDepouillement?.(id, page || '');

    /* ════════════ Dans le recueil ════════════ */
    const SEL = {rid: 0, ids: new Set()};
    const selFor = rid => { if (SEL.rid !== rid) { SEL.rid = rid; SEL.ids = new Set(); } return SEL.ids; };
    let CACHE = {rid: 0, data: {digests: []}};

    async function pages(body, ctx) {
        const D = ctx.D(), rid = D?.recueil?.id;
        if (!rid || !body.querySelector('.h-rc-toolbar')) return;
        let host = body.querySelector('.rcdp-bar');
        if (!host) { host = document.createElement('section'); host.className = 'rcdp-bar'; body.querySelector('.h-rc-toolbar').after(host); }
        if (CACHE.rid === rid) paintBar(host, body, ctx, CACHE.data); // tout de suite ce qu'on sait, puis la mise à jour
        let data;
        try { data = await get('rcdp_recueil', {id: rid}); } catch (_) { data = {digests: []}; }
        if (!host.isConnected || ctx.D() !== D) return;
        CACHE = {rid, data};
        paintBar(host, body, ctx, data);
    }
    function coverMap(data) {
        const m = new Map(); // page_id → [{d, k, dp}]
        (data.digests || []).forEach((d, k) => (d.pages || []).forEach(([pid, dp]) => { if (!m.has(pid)) m.set(pid, []); m.get(pid).push({d, k, dp}); }));
        return m;
    }
    function paintBar(host, body, ctx, data) {
        const D = ctx.D(), all = D.pages || [], sel = selFor(D.recueil.id), cov = coverMap(data), digests = data.digests || [];
        [...sel].forEach(id => { if (!all.some(p => p.id === id)) sel.delete(id); });
        if (!all.length) { host.hidden = true; return; }
        host.hidden = false;
        // la bande : des morceaux qui se suivent (le même dépouillement, ou pas encore dépouillé)
        const segs = [];
        const absent = p => !!p.absent && p.absent !== 'blanche'; // une page blanche n'est pas absente (heritage-recueil-etat.js)
        all.forEach(p => { const c = (cov.get(p.id) || [])[0] || null, key = c ? 'd' + c.d.id : absent(p) ? 'a' : 'x'; const last = segs[segs.length - 1];
            if (last && last.key === key) { last.to = p; last.list.push(p); } else segs.push({key, c, abs: !c && absent(p), from: p, to: p, list: [p]}); });
        const free = all.filter(p => !cov.has(p.id) && !absent(p)).length, nAbs = all.filter(p => !cov.has(p.id) && absent(p)).length;
        const hereId = hereRead().r[String(D.recueil.id)], herePage = all.find(p => p.id === Number(hereId));
        const segName = s => rangeName({from_num: s.from.num, to_num: s.to.num, from_label: s.from.label, to_label: s.to.label});
        const selRuns = runs(all, sel);
        const wasFound = host.querySelector('[data-rcdp-found]'), findText = body.querySelector('[data-rc-q2]')?.value || '';
        host.innerHTML = `<div class="rcdp-head"><b>📑 ${esc(T('Dépouillements de ce recueil'))}</b> <small class="muted">${esc(T('{a} sur {b} dans un dépouillement', {a: plural(all.filter(p => cov.has(p.id)).length, 'page', 'pages'), b: String(all.length)}))}</small></div>
            <div class="rcdp-strip" role="group" aria-label="${esc(T('Les pages dépouillées'))}">${segs.map((s, i) => `<button type="button" class="rcdp-seg ${s.c ? 'rcdp-c' + (s.c.k % NCOL) : s.abs ? 'rcdp-abs' : 'rcdp-none'}" style="flex:${s.list.length} 1 0" data-rcdp-seg="${i}" title="${esc(s.c ? T('Ouvrir {d}, {r} ↗', {d: s.c.d.title, r: segName(s)}) : s.abs ? T('{r} : pages absentes (voir l’onglet État)', {r: segName(s)}) : T('{r} : pas encore dépouillées. Un clic les sélectionne.', {r: segName(s)}))}">${esc(segName(s))}</button>`).join('')}</div>
            <div class="rcdp-legend">${digests.map((d, k) => `<span class="rcdp-leg"><i class="rcdp-sw rcdp-c${k % NCOL}"></i><button type="button" class="link-button" data-open-depouillement="${d.id}" data-depouillement-page="${esc(d.parts?.[0]?.digest_from ?? '')}">${esc(d.title)} ↗</button> <small class="muted">${esc((d.parts || []).map(rangeName).join(', '))} · ${esc(T('{n} % dépouillé', {n: String(d.pct)}))}</small>${ro() ? '' : `<button type="button" class="rcdp-x" data-rcdp-unlink="${d.id}" title="${esc(T('Délier ce dépouillement du recueil (ses photos y restent)'))}" aria-label="${esc(T('Délier'))}">✕</button>`}</span>`).join('')}
                ${free ? `<span class="rcdp-leg"><i class="rcdp-sw rcdp-none"></i><small class="muted">${esc(plural(free, 'page pas encore dépouillée', 'pages pas encore dépouillées'))}</small></span>` : ''}${nAbs ? `<span class="rcdp-leg"><i class="rcdp-sw rcdp-abs"></i><small class="muted">${esc(plural(nAbs, 'page absente', 'pages absentes'))}</small></span>` : ''}</div>
            ${herePage ? `<p class="rcdp-here"><button type="button" class="button small secondary" data-rcdp-here="${herePage.id}">↩ ${esc(T('Reprendre où j’en étais : {v}', {v: vueName(herePage.num, herePage.label)}))}</button></p>` : ''}
            <div class="rcdp-found" data-rcdp-found hidden></div>
            <div class="rcdp-more" data-rcdp-more></div>
            <p class="muted rcdp-why">${esc(T('Un clic sur un morceau ouvre le dépouillement. Un clic sur le gris sélectionne ces pages, prêtes à être dépouillées.'))}</p>
            ${ro() ? '' : `<div class="rcdp-actions"><button type="button" class="button small" data-rcdp-make>📑 ${esc(T('Dépouiller ces pages…'))}</button><button type="button" class="button small secondary" data-rcdp-linkdlg>🔗 ${esc(T('Relier un dépouillement existant…'))}</button>
                <span class="muted" data-rcdp-selc>${sel.size ? esc(T('Sélection : {r}', {r: selRuns.map(rangeName).join(', ')})) : esc(T('Sélection : aucune page'))}</span>${sel.size ? `<button type="button" class="link-button" data-rcdp-selclear>${esc(T('Tout désélectionner'))}</button>` : ''}</div>`}`;
        host.querySelectorAll('[data-rcdp-seg]').forEach(b => b.addEventListener('click', () => {
            const s = segs[Number(b.dataset.rcdpSeg)];
            if (s.c) return openDigest(s.c.d.id, s.c.dp);
            if (ro() || s.abs) return;
            sel.clear(); s.list.forEach(p => sel.add(p.id)); paintBar(host, body, ctx, data);
        }));
        host.querySelectorAll('[data-rcdp-unlink]').forEach(b => b.addEventListener('click', () => unlink(ctx, Number(b.dataset.rcdpUnlink))));
        host.querySelector('[data-rcdp-make]')?.addEventListener('click', () => makeDialog(ctx, data));
        host.querySelector('[data-rcdp-here]')?.addEventListener('click', e => ctx.openPage?.(Number(e.currentTarget.dataset.rcdpHere)));
        const found = host.querySelector('[data-rcdp-found]'); if (wasFound && !wasFound.hidden && wasFound.dataset.q === findText.trim()) { found.innerHTML = wasFound.innerHTML; found.dataset.q = wasFound.dataset.q; found.hidden = false; } // redessinée : la liste trouvée ne clignote pas
        searchHits(found, D.recueil.id, findText);
        moreBox(host.querySelector('[data-rcdp-more]'), ctx, data, cov);
        host.querySelector('[data-rcdp-linkdlg]')?.addEventListener('click', () => linkDialog({D: ctx.D(), rdata: data, after: () => ctx.reload()}));
        host.querySelector('[data-rcdp-selclear]')?.addEventListener('click', () => { sel.clear(); paintBar(host, body, ctx, data); });
        decorateCards(body, all, cov, sel);
    }
    /** les pastilles ↗ sur les vignettes, et la sélection */
    function decorateCards(body, all, cov, sel) {
        body.querySelectorAll('[data-rc-page]').forEach(card => {
            const pid = Number(card.dataset.rcPage), list = cov.get(pid) || [];
            card.querySelectorAll('.rcdp-pas').forEach(x => x.remove());
            card.classList.toggle('is-rcdp-sel', sel.has(pid));
            const th = card.querySelector('.h-rc-thumb'); if (!th || !list.length) return;
            const p = all.find(x => x.id === pid);
            th.insertAdjacentHTML('beforeend', `<span class="rcdp-pases">${list.slice(0, 2).map(({d, k, dp}) => `<span class="rcdp-pas rcdp-c${k % NCOL}" role="link" tabindex="0" data-rcdp-go="${d.id}" data-rcdp-dp="${esc(dp)}" title="${esc(T('Ouvrir {d}, page {p} ↗', {d: d.title, p: String(dp)}))}" aria-label="${esc(T('Ouvrir {d}, page {p} ↗', {d: d.title, p: String(dp)}))} (${esc(vueName(p?.num, p?.label))})">${esc(String(d.year_text || d.record_label || '').slice(0, 9))} ↗</span>`).join('')}</span>`);
        });
        body.querySelectorAll('.rcdp-pas').forEach(x => {
            const go = e => { e.preventDefault(); e.stopPropagation(); openDigest(Number(x.dataset.rcdpGo), x.dataset.rcdpDp); };
            x.addEventListener('click', go);
            x.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') go(e); });
            x.addEventListener('dragstart', e => e.stopPropagation());
        });
    }
    /** 🔎 le nom cherché dans le recueil : aussi les personnes relevées dans ses dépouillements, avec la page du recueil */
    async function searchHits(box, rid, q) {
        if (!box) return;
        q = String(q || '').trim();
        box.dataset.ask = q; if (q.length < 2) { box.hidden = true; box.innerHTML = ''; return; }
        let res = {hits: []};
        try { res = await get('rcdp_search', {recueil_id: rid, q}); } catch (_) { return; }
        if (!box.isConnected || box.dataset.ask !== q) return; // une réponse en retard n'efface pas la bonne
        const hits = res.hits || []; box.dataset.q = q;
        box.hidden = !hits.length;
        box.innerHTML = hits.length ? `<b>🔎 ${esc(T('« {q} » dans les dépouillements de ce recueil :', {q}))}</b><ul class="rcdp-ul">${hits.map(h => `<li>👤 ${esc([h.name, h.age && T('{n} ans', {n: h.age})].filter(Boolean).join(', '))} · <button type="button" class="link-button" data-open-depouillement="${h.digest_id}" data-depouillement-page="${esc(h.digest_page)}">${esc(T('{d} · page {p}', {d: h.title, p: String(h.digest_page)}))} ↗</button> · <button type="button" class="link-button" data-open-recueil="${rid}" data-recueil-page="${h.page_id}">📚 ${esc(vueName(h.num, h.label))} ↗</button>${h.person_id ? ` · <button type="button" class="link-button" data-rcdp-person="${Number(h.person_id)}">${esc(T('sa fiche ↗'))}</button>` : ''}</li>`).join('')}</ul>` : '';
    }
    async function unlink(ctx, did) {
        const D = ctx.D();
        let res;
        try { res = await post('rcdp_unlink', {recueil_id: D.recueil.id, archive_digest_id: did}); } catch (e) { return toast(e.message, 'error'); }
        await ctx.reload();
        undoToast(T('Dépouillement délié de ce recueil (ses photos y restent).'), {undo: async () => { await post('rcdp_restore', {rows: res.rows || []}); await ctx.reload(); }});
    }

    /* ─── les champs « de la page… à la page… » (marchent aussi pour des feuilles sans numéro) ─── */
    const pageOpts = (pages, cur) => pages.map(p => `<option value="${p.id}" ${p.id === cur ? 'selected' : ''}>${esc(p.label ? `${p.label} · ${T('vue {n}', {n: String(p.num)})}` : T('vue {n}', {n: String(p.num)}))}</option>`).join('');
    const rangeFields = (pages, from, to) => `<div class="rcdp-two"><label>${esc(T('De la page'))}<select name="from">${pageOpts(pages, from)}</select></label><label>${esc(T('À la page'))}<select name="to">${pageOpts(pages, to)}</select></label></div>
        <div class="rcdp-prev" data-rcdp-prev></div>`;
    const shownImage = (D, p) => (D.images || []).find(i => i.id === p.shown_image_id) || null;
    function readRange(form, pages) {
        const a = Number(form.querySelector('[name=from]').value), b = Number(form.querySelector('[name=to]').value);
        let i = pages.findIndex(p => p.id === a), j = pages.findIndex(p => p.id === b);
        if (i < 0) i = 0; if (j < 0) j = i; if (i > j) [i, j] = [j, i];
        return pages.slice(i, j + 1);
    }
    const imgCount = (D, list) => new Set((D.images || []).filter(i => list.some(p => p.id === i.page_id)).map(i => i.media_id)).size;
    const paintPrev = (form, D, list) => {
        const box = form.querySelector('[data-rcdp-prev]'); if (!box) return;
        const one = p => { const i = shownImage(D, p); return `<figure>${i ? `<img src="${esc(thumbOf(i))}" alt="">` : `<span class="rcdp-nophoto">${esc(T('pas de photo'))}</span>`}<figcaption>${esc(vueName(p.num, p.label))}</figcaption></figure>`; };
        box.innerHTML = list.length ? `${one(list[0])}${list.length > 1 ? `<span aria-hidden="true">→</span>${one(list[list.length - 1])}` : ''}<small class="muted">${esc(plural(list.length, 'page', 'pages'))}</small>` : '';
    };
    /** ⚠ des pages déjà dans un dépouillement du même type (rien n'est bloqué) */
    function overlapText(rdata, list, type, exceptId = 0) {
        if (!type) return '';
        const ids = new Set(list.map(p => p.id)), msgs = [];
        (rdata.digests || []).forEach(d => {
            if (d.id === exceptId || d.record_type !== type) return;
            const hit = new Set((d.pages || []).map(x => x[0]).filter(id => ids.has(id)));
            if (hit.size) msgs.push(T('Les pages {p} sont déjà dans {d}.', {p: runs(list, hit).map(rangeName).join(', '), d: d.title}));
        });
        return msgs.length ? `⚠ ${msgs.join(' ')} ${T('Rien n’est bloqué : vérifie seulement que ce n’est pas un doublon.')}` : '';
    }
    const digestOpts = (list, cur, none = '') => `${none ? `<option value="">${esc(none)}</option>` : ''}${list.map(d => `<option value="${d.id}" ${d.id === cur ? 'selected' : ''}>${esc([d.title, d.place].filter(Boolean).join(' — '))}</option>`).join('')}`;
    const maxNum = arr => arr.reduce((m, x) => (/^\d+$/.test(String(x)) ? Math.max(m, Number(x)) : m), 0);

    /* ─── 📑 Dépouiller ces pages… ─── */
    // une sorte d'acte du sommaire (TRANSCRIPTION_KINDS) → le type d'un dépouillement
    const KIND_TYPE = {naissance: 'naissance', bapteme: 'bapteme', mariage: 'mariage', deces: 'deces', sepulture: 'deces', recensement: 'recensement', militaire: 'fiche_militaire'};
    /** preset (facultatif) : {from, to (ids de pages), kind (sorte d'acte), years, title} — « 📑 Dépouiller ce morceau » du sommaire, une seule page… */
    async function makeDialog(ctx, rdata = null, preset = null) {
        const D = ctx.D(), all = D?.pages || [];
        if (!all.length || ro()) return;
        if (!rdata) { try { rdata = await get('rcdp_recueil', {id: D.recueil.id}); } catch (_) { rdata = {digests: []}; } }
        const sel = selFor(D.recueil.id), cov = coverMap(rdata);
        const inSel = all.filter(p => sel.has(p.id));
        const firstFree = all.find(p => !cov.has(p.id)) || all[0];
        let freeEnd = firstFree; for (let i = all.indexOf(firstFree) + 1; i < all.length && !cov.has(all[i].id); i++) freeEnd = all[i];
        const pFrom = preset && all.find(p => p.id === Number(preset.from)), pTo = preset && (all.find(p => p.id === Number(preset.to)) || pFrom);
        const from = pFrom || inSel[0] || firstFree, to = pTo || inSel[inSel.length - 1] || freeEnd;
        let info = {digests: [], types: {}};
        try { info = await get('rcdp_digests'); } catch (_) {}
        const types = info.types || {}, digests = info.digests || [];
        const guessType = (preset?.kind && types[KIND_TYPE[preset.kind] || ''] ? KIND_TYPE[preset.kind] : '') || Object.keys(types).find(k => new RegExp(String(types[k]).split(' ')[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i').test(`${D.recueil.title} ${D.recueil.description || ''}`)) || 'recensement';
        let touched = false, dpages = [];
        ext.openDialog({eyebrow: T('📑 DÉPOUILLEMENT'), title: preset?.title ? T('Dépouiller « {t} »', {t: preset.title}) : T('Nouveau dépouillement depuis ce recueil'), submitLabel: T('Créer'),
            body: `<div class="rcdp-dlg">${rangeFields(all, from.id, to.id)}
                <label>${esc(T('Type'))}<select name="record_type">${Object.entries(types).map(([k, l]) => `<option value="${esc(k)}" ${k === guessType ? 'selected' : ''}>${esc(T(l))}</option>`).join('')}</select></label>
                <label>${esc(T('Années'))}<input name="year_text" maxlength="80" value="${esc(preset?.years || D.recueil.date_text || '')}"></label>
                <label class="rcdp-opt is-on"><input type="radio" name="mode" value="new" checked><span><b>${esc(T('Nouveau dépouillement'))}</b><small>${esc(T('✓ simple, un registre = un dépouillement · ✗ un de plus dans la liste'))}</small></span></label>
                <label class="rcdp-opt ${digests.length ? '' : 'is-off'}"><input type="radio" name="mode" value="add" ${digests.length ? '' : 'disabled'}><span><b>${esc(T('Ajouter à un dépouillement'))}</b> <select name="archive_digest_id" aria-label="${esc(T('Dépouillement'))}">${digestOpts(digests, 0)}</select><small>${esc(T('✓ tout au même endroit · ✗ il faut qu’il parle bien des mêmes années'))}</small></span></label>
                <label>${esc(T('Première page dans le dépouillement'))}<input name="start_page" maxlength="40" value="${esc(String(from.num))}"><small class="muted">${esc(T('Les suivantes se numérotent à la suite, même pour des feuilles sans numéro.'))}</small></label>
                <p class="rcdp-warn" data-rcdp-warn hidden></p><p class="muted" data-rcdp-note></p></div>`,
            onOpen: dl => {
                const form = dl.querySelector('form');
                const mode = () => form.querySelector('[name=mode]:checked')?.value || 'new';
                const target = () => Number(form.querySelector('[name=archive_digest_id]').value) || 0;
                const update = async () => {
                    const list = readRange(form, all), m = mode();
                    form.querySelectorAll('.rcdp-opt').forEach(o => o.classList.toggle('is-on', !!o.querySelector('input:checked')));
                    form.querySelector('[name=record_type]').disabled = m === 'add'; form.querySelector('[name=year_text]').disabled = m === 'add';
                    paintPrev(form, D, list);
                    if (!touched && list.length) {
                        const n = String(list[0].num);
                        form.querySelector('[name=start_page]').value = m === 'add' && dpages.includes(n) ? String(maxNum(dpages) + 1) : n;
                    }
                    const td = digests.find(d => d.id === target());
                    const w = overlapText(rdata, list, m === 'add' ? td?.record_type : form.querySelector('[name=record_type]').value, m === 'add' ? target() : 0), box = form.querySelector('[data-rcdp-warn]');
                    box.textContent = w; box.hidden = !w;
                    const n = imgCount(D, list);
                    form.querySelector('[data-rcdp-note]').textContent = (m === 'new' ? T('La commune, le service d’archives et la cote viennent du recueil.') + ' ' : '') + (n ? T('Les {n} sont reliées, pas copiées.', {n: plural(n, 'photo', 'photos')}) : T('Ces pages n’ont pas encore de photo.'));
                };
                const loadPages = async () => { dpages = []; if (mode() === 'add' && target()) { try { dpages = (await get('rcdp_dpages', {id: target()})).pages || []; } catch (_) {} } update(); };
                form.querySelector('[name=start_page]').addEventListener('input', () => { touched = true; });
                form.querySelectorAll('[name=from],[name=to],[name=record_type]').forEach(x => x.addEventListener('change', update));
                form.querySelectorAll('[name=mode]').forEach(x => x.addEventListener('change', loadPages));
                form.querySelector('[name=archive_digest_id]').addEventListener('change', () => { const r = form.querySelector('[name=mode][value=add]'); if (!r.disabled) r.checked = true; loadPages(); });
                update();
            },
            onSubmit: async form => {
                const f = new FormData(form), list = readRange(form, all), m = f.get('mode') || 'new';
                const res = await post('rcdp_create', {recueil_id: D.recueil.id, from_page_id: list[0].id, to_page_id: list[list.length - 1].id, mode: m, archive_digest_id: Number(f.get('archive_digest_id')) || 0,
                    record_type: f.get('record_type') || form.querySelector('[name=record_type]').value, year_text: f.get('year_text') ?? '', start_page: String(f.get('start_page') || '').trim()});
                sel.clear();
                await ctx.reload();
                await preset?.after?.();
                const r = rangeName({from_num: list[0].num, to_num: list[list.length - 1].num, from_label: list[0].label, to_label: list[list.length - 1].label});
                undoToast(res.created ? T('📑 Dépouillement créé : {r}', {r}) : T('📑 Pages ajoutées au dépouillement : {r}', {r}), {undo: async () => { await post('rcdp_undo', {undo: res.undo}); await ctx.reload(); }});
            }});
    }

    /* ─── 🔗 Relier un dépouillement existant… (depuis le recueil) / Relier à un recueil… (depuis le dépouillement) ─── */
    async function linkDialog({D = null, rdata = null, digestId = 0, digestTitle = '', after = null}) {
        let info = {digests: []}, recs = [];
        if (!digestId) { try { info = await get('rcdp_digests'); } catch (_) {} if (!(info.digests || []).length) return toast(T('Pas encore de dépouillement : « 📑 Dépouiller ces pages… » en crée un.')); }
        else { try { recs = (await get('recueils')).recueils || []; } catch (_) {} if (!recs.length) return toast(T('Pas encore de recueil.')); }
        let cur = {D, rdata: rdata || {digests: []}}, dpages = [], touched = false;
        const sel = D ? selFor(D.recueil.id) : new Set(), inSel = D ? D.pages.filter(p => sel.has(p.id)) : [];
        const fieldsFor = () => { const all = cur.D?.pages || []; const a = inSel[0] || all[0], b = inSel[inSel.length - 1] || all[all.length - 1]; return all.length ? rangeFields(all, a?.id, b?.id) : `<p class="muted">${esc(T('Ce recueil n’a pas encore de page.'))}</p>`; };
        ext.openDialog({eyebrow: T('🔗 RELIER'), title: digestId ? T('Relier « {d} » à un recueil', {d: digestTitle}) : T('Relier un dépouillement existant'), submitLabel: T('Relier'),
            body: `<div class="rcdp-dlg">${digestId ? `<label>${esc(T('Recueil'))}<select name="recueil_id"><option value="">${esc(T('Choisis le recueil…'))}</option>${recs.map(r => `<option value="${r.id}">${esc(`${r.icon || '📚'} ${r.title}`)}</option>`).join('')}</select></label>`
                    : `<label>${esc(T('Dépouillement'))}<select name="archive_digest_id">${digestOpts(info.digests, 0)}</select></label>`}
                <div data-rcdp-range>${D ? fieldsFor() : ''}</div>
                <label>${esc(T('Première page dans le dépouillement'))}<input name="start_page" maxlength="40" list="rcdp-dpages"><datalist id="rcdp-dpages"></datalist><small class="muted">${esc(T('Les pages suivantes du dépouillement viennent dans l’ordre.'))}</small></label>
                <label class="checkbox-line"><input type="checkbox" name="photos" checked> ${esc(T('Relier aussi les photos du recueil (elles ne sont pas copiées)'))}</label>
                <p class="rcdp-warn" data-rcdp-warn hidden></p></div>`,
            onOpen: async dl => {
                const form = dl.querySelector('form');
                const did = () => digestId || Number(form.querySelector('[name=archive_digest_id]').value) || 0;
                const update = () => {
                    const all = cur.D?.pages || [], list = all.length && form.querySelector('[name=from]') ? readRange(form, all) : [];
                    if (cur.D) paintPrev(form, cur.D, list);
                    if (!touched) form.querySelector('[name=start_page]').value = dpages[0] ?? (list[0] ? String(list[0].num) : '1');
                    const type = digestId ? (cur.digestType || '') : (info.digests.find(d => d.id === did())?.record_type || '');
                    const w = overlapText(cur.rdata, list, type, did()), box = form.querySelector('[data-rcdp-warn]'); box.textContent = w; box.hidden = !w;
                };
                const bindRange = () => form.querySelectorAll('[name=from],[name=to]').forEach(x => x.addEventListener('change', update));
                const loadDigest = async () => {
                    dpages = []; try { dpages = (await get('rcdp_dpages', {id: did()})).pages || []; } catch (_) {}
                    form.querySelector('#rcdp-dpages').innerHTML = dpages.map(n => `<option value="${esc(n)}">`).join('');
                    update();
                };
                form.querySelector('[name=start_page]').addEventListener('input', () => { touched = true; });
                form.querySelector('[name=archive_digest_id]')?.addEventListener('change', () => { touched = false; loadDigest(); });
                form.querySelector('[name=recueil_id]')?.addEventListener('change', async e => {
                    const id = Number(e.target.value), box = form.querySelector('[data-rcdp-range]');
                    cur = {D: null, rdata: {digests: []}, digestType: cur.digestType}; box.innerHTML = '';
                    if (!id) return update();
                    try { const [d, r] = await Promise.all([get('recueil', {id}), get('rcdp_recueil', {id})]); cur = {D: d, rdata: r, digestType: cur.digestType}; } catch (err) { return toast(err.message, 'error'); }
                    box.innerHTML = fieldsFor(); bindRange(); update();
                });
                if (digestId) { try { const x = (await get('rcdp_digests')).digests || []; cur.digestType = x.find(d => d.id === digestId)?.record_type || ''; } catch (_) {} }
                bindRange(); loadDigest();
            },
            onSubmit: async form => {
                const f = new FormData(form), all = cur.D?.pages || [];
                if (!cur.D || !all.length) return window.LCNDA_UI?.fail ? window.LCNDA_UI.fail(form.querySelector('[name=recueil_id]') || form, T('Choisis un recueil qui a des pages.')) : (toast(T('Choisis un recueil qui a des pages.'), 'error'), false);
                const list = readRange(form, all), did = digestId || Number(f.get('archive_digest_id')) || 0;
                const res = await post('rcdp_link', {recueil_id: cur.D.recueil.id, from_page_id: list[0].id, to_page_id: list[list.length - 1].id, archive_digest_id: did, start_page: String(f.get('start_page') || '').trim(), photos: f.get('photos') ? 1 : 0});
                sel.clear();
                await after?.();
                undoToast(T('🔗 Relié : {r} → {p}', {r: rangeName({from_num: list[0].num, to_num: list[list.length - 1].num, from_label: list[0].label, to_label: list[list.length - 1].label}), p: dRange(res)}), {undo: async () => { await post('rcdp_undo', {undo: res.undo}); await after?.(); }});
            }});
    }

    /* ─── 👤 « Jean MAZAUD ? peut-être ta fiche ↗ » : seulement une suggestion, l'utilisateur relie lui-même ─── */
    const maybeHtml = (adpId, list) => (list || []).map(m => ` <span class="rcdp-maybe">${esc(T('{n} ? peut-être ta fiche', {n: m.name}))} <button type="button" class="link-button" data-rcdp-person="${Number(m.person_id)}">↗</button>${ro() ? '' : ` <button type="button" class="link-button" data-rcdp-maybe="${Number(adpId)}" data-rcdp-maybe-p="${Number(m.person_id)}">✓ ${esc(T('C’est sa fiche'))}</button>`}</span>`).join('');
    function bindMaybe(root, after) {
        root.querySelectorAll('[data-rcdp-maybe]').forEach(b => b.addEventListener('click', async e => {
            e.stopPropagation(); b.disabled = true;
            const id = Number(b.dataset.rcdpMaybe), pid = Number(b.dataset.rcdpMaybeP);
            let res; try { res = await post('rcdp_person_link', {id, person_id: pid}); } catch (err) { b.disabled = false; return toast(err.message, 'error'); }
            DG = {id: 0, p: null, v: null}; await after?.();
            undoToast(T('👤 Reliée à sa fiche.'), {undo: async () => { if ((res.cite?.links || []).length) await post('rcdp_cite_undo', {undo: res.cite}); await post('rcdp_person_link', {id, person_id: res.old_person_id || 0, no_cite: 1}); DG = {id: 0, p: null, v: null}; await after?.(); }});
        }));
    }
    const personLine = x => x.hidden ? `<li>👤 ${esc(T('Personne confidentielle'))}</li>` : `<li>${x.person_id ? `<button type="button" class="link-button" data-rcdp-person="${x.person_id}">👤 ${esc([x.name, x.age && T('{n} ans', {n: x.age}), x.occupation].filter(Boolean).join(', '))} ↗</button>` : `👤 ${esc([x.name || T('Sans nom'), x.age && T('{n} ans', {n: x.age}), x.occupation].filter(Boolean).join(', '))} <small class="muted">${esc(T('pas encore de fiche'))}</small>${maybeHtml(x.id, x.maybe)}`}</li>`;
    /** 🏠 un foyer qui continue sur une autre page : un seul foyer, des liens vers chaque page */
    const hhPages = (did, pages) => (pages || []).length ? ` <small class="muted">${esc(T('aussi'))}</small> ${pages.map(n => `<button type="button" class="link-button" data-open-depouillement="${did}" data-depouillement-page="${esc(n)}">${esc(T('page {p}', {p: String(n)}))} ↗</button>`).join(' ')}` : '';

    /* ─── une page du recueil : où elle est relevée, et qui ─── */
    async function pageBox(el, p, ctx) {
        if (!el || !p) return;
        const rid = ctx?.D?.()?.recueil?.id;
        if (rid) hereWrite('r', rid, p.id); // ↩ Reprendre où j'en étais
        let data = {entries: []};
        try { data = await get('rcdp_rpage', {page_id: p.id}); } catch (_) { return; }
        if (!el.isConnected) return;
        const es = data.entries || [], again = () => pageBox(el, p, ctx);
        if (!es.length) {
            el.innerHTML = ro() ? '' : `<p class="muted rcdp-rnone">📑 ${esc(T('Cette page n’est pas encore dans un dépouillement.'))} <button type="button" class="link-button" data-rcdp-makeone>${esc(T('＋ Relever ici : d’abord dépouiller cette page…'))}</button></p>`;
            el.querySelector('[data-rcdp-makeone]')?.addEventListener('click', () => makeDialog(ctx, null, {from: p.id, to: p.id}));
            return;
        }
        el.innerHTML = es.map((e, k) => {
            const open = `data-open-depouillement="${e.digest_id}" data-depouillement-page="${esc(e.digest_page)}"`;
            const who = personLine;
            return `<div class="rcdp-rpage"><span class="rcdp-row"><button type="button" class="rcdp-from" ${open}>📑 ${esc(T('Relevée dans {d} · page {p} ↗', {d: e.title, p: String(e.digest_page)}))}</button><button type="button" class="button small secondary" data-rcdp-sbs="${e.digest_id}" data-rcdp-sbsp="${esc(e.digest_page)}">⇆ ${esc(T('Côte à côte'))}</button></span>
                ${e.people.length ? `<span class="muted">${esc(T('Sur cette page, déjà relevés :'))}</span><ul class="rcdp-ul">${e.people.map(who).join('')}</ul>` : `<span class="muted">${esc(T('Personne relevée sur cette page pour l’instant.'))}</span>`}
                ${e.households.length ? `<ul class="rcdp-ul">${e.households.map(h => `<li><button type="button" class="link-button" ${open}>🏠 ${esc([h.key ? T('Foyer n° {k}', {k: h.key}) : T('Foyer sans n°'), h.address].filter(Boolean).join(', '))} ↗</button>${hhPages(e.digest_id, h.pages)}</li>`).join('')}</ul>` : ''}
                ${e.lines ? `<button type="button" class="link-button" ${open}>✍️ ${esc(T('La transcription de la page ({n}) ↗', {n: plural(e.lines, 'ligne', 'lignes')}))}</button>` : ''}
                ${e.photos ? `<small class="muted">🖼 ${esc(T('{n} dans ce dépouillement', {n: plural(e.photos, 'photo', 'photos')}))}</small>` : ''}
                <div class="rcdp-tx" data-rcdp-tx="${k}"></div></div>`;
        }).join('') + (ro() ? '' : `<p class="rcdp-addhere"><button type="button" class="button small" data-rcdp-addhere>＋ ${esc(T('Relever ici'))}</button> <small class="muted">${esc(T('Ajoute une personne relevée sur cette page, directement dans le dépouillement.'))}</small></p>`);
        el.querySelector('[data-rcdp-addhere]')?.addEventListener('click', () => relever(es, () => again()));
        bindMaybe(el, () => again());
        el.querySelectorAll('[data-rcdp-sbs]').forEach(b => b.addEventListener('click', () => sideBySide(Number(b.dataset.rcdpSbs), b.dataset.rcdpSbsp)));
        // ✍️ une seule transcription
        const area = () => el.closest('.h-rc, #workspace')?.querySelector('[data-rc-field=transcription]');
        es.forEach((e, k) => txBox(el.querySelector(`[data-rcdp-tx="${k}"]`), {
            side: 'recueil', page_id: p.id, digest_id: e.digest_id, digest_page: e.digest_page,
            recueil: () => (area() ? area().value : p.transcription || ''), digest: e.lines_text || '',
            flush: async () => { const t = area(); if (t && !ro()) await post('save_recueil_page', {id: p.id, transcription: t.value}); },
            after: async () => { await ctx.reload?.(); }}));
    }

    /** « ＋ Relever ici » : une personne relevée sur cette page, dans le dépouillement relié (au choix s'il y en a plusieurs) */
    function relever(es, after) {
        ext.openDialog({eyebrow: T('📑 RELEVER'), title: T('Relever une personne sur cette page'), submitLabel: T('Ajouter'),
            body: `<div class="rcdp-dlg">${es.length > 1 ? `<label>${esc(T('Dans le dépouillement'))}<select name="entry">${es.map((e, i) => `<option value="${i}">${esc(T('{d} · page {p}', {d: e.title, p: String(e.digest_page)}))}</option>`).join('')}</select></label>`
                : `<p class="muted">${esc(T('Dans {d} · page {p}', {d: es[0].title, p: String(es[0].digest_page)}))}</p>`}
                <div class="rcdp-two"><label>${esc(T('Prénom'))}<input name="first_name" maxlength="120" autocomplete="off"></label><label>${esc(T('Nom', {ctx: 'surname'}))}<input name="last_name" maxlength="120" autocomplete="off"></label></div>
                <div class="rcdp-two"><label>${esc(T('Âge'))}<input name="age_text" maxlength="40"></label><label>${esc(T('Métier'))}<input name="occupation" maxlength="160"></label></div>
                <label>${esc(T('N° du foyer (facultatif)'))}<input name="household_key" maxlength="40"></label>
                <div data-rcdp-suite></div></div>`,
            onOpen: dl => {
                const form = dl.querySelector('form'), box = form.querySelector('[data-rcdp-suite]');
                const paintSuite = () => { const e = es[Number(form.querySelector('[name=entry]')?.value || 0)] || es[0]; box.innerHTML = suiteHtml(e.prev_household); bindSuite(form); };
                form.querySelector('[name=entry]')?.addEventListener('change', paintSuite); paintSuite();
            },
            onSubmit: async form => {
                const f = new FormData(form), e = es[Number(f.get('entry') || 0)] || es[0];
                const first = String(f.get('first_name') || '').trim(), last = String(f.get('last_name') || '').trim();
                if (!first && !last) return window.LCNDA_UI?.fail ? window.LCNDA_UI.fail(form.querySelector('[name=first_name]'), T('Indique au moins un prénom ou un nom.')) : (toast(T('Indique au moins un prénom ou un nom.'), 'error'), false);
                const res = await post('save_archive_digest_person', {archive_digest_id: e.digest_id, page_number: e.digest_page, person_mode: 'manual', first_name: first, last_name: last,
                    age_text: String(f.get('age_text') || '').trim(), occupation: String(f.get('occupation') || '').trim(), household_key: String(f.get('household_key') || '').trim(), ...suiteUid(form, e.prev_household)});
                DG = {id: 0, p: null, v: null};
                await after();
                undoToast(T('👤 {n} relevé(e) dans {d} · page {p}', {n: `${first} ${last}`.trim(), d: e.title, p: String(e.digest_page)}), {undo: async () => { await post('delete_archive_digest_person', {id: res.id}); await after(); }});
            }});
    }

    /** 🏠 « Suite du foyer n° 12 (page 2) » : le même foyer continue sur cette page (même household_uid, donc un seul foyer) */
    const suiteHtml = h => (h && (h.key || h.uid) ? `<label class="checkbox-line"><input type="checkbox" name="suite" data-rcdp-suitekey="${esc(h.key)}"> 🏠 ${esc(T('Suite du foyer {k} de la page {p}', {k: h.key ? T('n° {k}', {k: h.key}) : (h.address || ''), p: String(h.page)}))}</label>` : '');
    const bindSuite = form => form.querySelector('[name=suite]')?.addEventListener('change', e => { const k = form.querySelector('[name=household_key]'); if (e.target.checked) { k.value = e.target.dataset.rcdpSuitekey || ''; k.readOnly = true; } else { k.readOnly = false; } });
    const suiteUid = (form, h) => (form.querySelector('[name=suite]')?.checked && h ? {household_uid: h.uid || (h.key ? 'k:' + h.key : ''), address: h.address || ''} : {});

    /** ✍️ La transcription d'une page reliée, des deux côtés. La page du recueil est la référence : le dépouillement la montre tant qu'il
     *  n'a pas de lignes. Un seul côté écrit → l'autre peut le reprendre en un clic ; deux textes différents → les deux, et l'on choisit. */
    function txBox(box, o) {
        if (!box) return;
        const R = String(o.recueil() || ''), L = String(o.digest || '');
        if (!R.trim() && !L.trim()) { box.innerHTML = ''; return; }
        const btn = (keep, label) => ro() ? '' : `<button type="button" class="button small secondary" data-rcdp-keep="${keep}">${esc(label)}</button>`;
        const pre = (t, title) => `<div class="rcdp-txcol"><b>${esc(title)}</b><pre class="rcdp-pre">${esc(t)}</pre></div>`;
        if (sameText(R, L)) box.innerHTML = `<small class="muted">✓ ${esc(T('Même transcription dans le recueil et le dépouillement.'))}</small>`;
        else if (!L.trim()) box.innerHTML = o.side === 'recueil'
            ? `<small class="muted">✍️ ${esc(T('Le dépouillement montre la transcription de cette page (elle n’est écrite qu’une fois, ici).'))}</small> ${btn('recueil', T('↥ En faire aussi les lignes du dépouillement'))}`
            : `<div class="rcdp-txhead">✍️ ${esc(T('La transcription, depuis la page du recueil'))} <button type="button" class="link-button" data-open-recueil="${o.recueil_id}" data-recueil-page="${o.page_id}">✎ ${esc(T('la modifier dans le recueil ↗'))}</button></div><pre class="rcdp-pre">${esc(R)}</pre>${btn('recueil', T('↥ En faire aussi les lignes du dépouillement'))}`;
        else if (!R.trim()) box.innerHTML = o.side === 'recueil'
            ? `<div class="rcdp-txhead">✍️ ${esc(T('Le dépouillement a déjà la transcription de cette page :'))}</div><pre class="rcdp-pre">${esc(L)}</pre>${btn('digest', T('↧ La reprendre dans cette page'))}`
            : `<small class="muted">✍️ ${esc(T('La page du recueil n’a pas encore de transcription.'))}</small> ${btn('digest', T('↧ La mettre aussi dans la page du recueil'))}`;
        else box.innerHTML = `<div class="rcdp-txhead rcdp-warn">⚠ ${esc(T('Les deux transcriptions sont différentes. Rien n’est écrasé sans ton choix.'))}</div>
            <div class="rcdp-two">${pre(R, T('📚 Dans le recueil'))}${pre(L, T('📑 Dans le dépouillement'))}</div>
            ${ro() ? '' : `<div class="rcdp-actions">${btn('recueil', T('Garder celle du recueil'))}${btn('digest', T('Garder celle du dépouillement'))}</div>`}`;
        box.querySelectorAll('[data-rcdp-keep]').forEach(b => b.addEventListener('click', async () => {
            const keep = b.dataset.rcdpKeep;
            if (!sameText(o.recueil(), R)) return txBox(box, o); // le texte a changé depuis : on remontre d'abord
            b.disabled = true;
            let res;
            try { if (keep === 'recueil') await o.flush?.(); res = await post('rcdp_tx', {page_id: o.page_id, archive_digest_id: o.digest_id, keep}); } catch (e) { b.disabled = false; return toast(e.message, 'error'); }
            DG = {id: 0, p: null, v: null};
            await o.after?.();
            undoToast(keep === 'recueil' ? T('✍️ Les lignes du dépouillement reprennent la transcription du recueil.') : T('✍️ La page du recueil reprend la transcription du dépouillement.'),
                {undo: async () => { await post('rcdp_tx_undo', {undo: res.undo}); DG = {id: 0, p: null, v: null}; await o.after?.(); }});
        }));
    }

    /* ════════════ Dans Listes › Dépouillements ════════════ */
    const partsText = list => list.map(rc => `${rc.title}, ${(rc.parts || []).map(rangeName).join(', ')}`).join(' · ');
    async function digestList(sec) {
        if (!sec) return;
        let data = {digests: {}};
        try { data = await get('rcdp_cards'); } catch (_) { return; }
        if (!sec.isConnected) return;
        sec.querySelectorAll('[data-dp-card]').forEach(card => {
            const id = Number(card.dataset.dpCard), list = data.digests?.[id] || [], body = card.querySelector('.ui-card-body, .ui-row-main');
            if (!body || body.querySelector('.rcdp-chips')) return;
            const html = list.length ? list.map(rc => `<button type="button" class="rcdp-from" data-open-recueil="${rc.recueil_id}" data-recueil-page="${rc.parts?.[0]?.from_page_id || 0}" title="${esc(T('Ouvrir le recueil à cette page ↗'))}">📚 ${esc(`${rc.title}, ${(rc.parts || []).map(rangeName).join(', ')}`)} ↗</button>`).join('')
                : ro() ? '' : `<button type="button" class="rcdp-from is-empty" data-rcdp-linkto="${id}" data-rcdp-title="${esc(card.querySelector('.ui-card-name, .ui-row-name')?.textContent || '')}">🔗 ${esc(T('Relier à un recueil…'))}</button>`;
            if (html) body.insertAdjacentHTML('beforeend', `<span class="rcdp-chips">${html}</span>`);
        });
        sec.querySelectorAll('[data-rcdp-linkto]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); linkDialog({digestId: Number(b.dataset.rcdpLinkto), digestTitle: b.dataset.rcdpTitle, after: () => ext.lists.depouillements?.(++S().workspaceToken)}); }));
    }
    let DG = {id: 0, p: null, v: null};
    const loadDigest = (id, fresh) => {
        if (fresh || DG.id !== id || !DG.p) { const cur = {id, p: null, v: DG.id === id ? DG.v : null}; cur.p = get('rcdp_digest', {id}).catch(() => ({recueils: [], pages: {}, media: {}, hidden_people: []})).then(v => { cur.v = v; return v; }); DG = cur; }
        return DG.p;
    };
    /** 🖼 la meilleure photo de la page du recueil d'abord (ce qu'on sait déjà ; digestPage redessine si cela change) */
    function bestFirst(did, number, ms) {
        const v = DG.id === did ? DG.v : null, best = Number((v?.pages?.[number] || [])[0]?.best_media_id || 0);
        const i = best ? ms.findIndex(m => Number(m.id) === best) : -1;
        return i > 0 ? [ms[i], ...ms.slice(0, i), ...ms.slice(i + 1)] : ms;
    }
    async function digestHead(host, row, {reload, title = ''} = {}) {
        if (!host || !row) return;
        const data = await loadDigest(row.id, true);
        if (!host.isConnected) return;
        const recs = data.recueils || [];
        if (!recs.length && ro() && !hereRead().d[String(row.id)]) { host.hidden = true; return; }
        const here = hereRead().d[String(row.id)];
        host.innerHTML = `${here ? `<p class="rcdp-here"><button type="button" class="button small secondary" data-open-depouillement="${row.id}" data-depouillement-page="${esc(here)}">↩ ${esc(T('Reprendre où j’en étais : page {p}', {p: String(here)}))}</button></p>` : ''}<span class="rcdp-chips">${recs.map(rc => (rc.parts || []).map(pt => `<span class="rcdp-chipbox"><button type="button" class="rcdp-from" data-open-recueil="${rc.recueil_id}" data-recueil-page="${pt.from_page_id}">${esc(rc.icon || '📚')} ${esc(`${rc.title}, ${rangeName(pt)} → ${dRange(pt)}`)} ↗</button>${ro() ? '' : `<button type="button" class="rcdp-x" data-rcdp-dunlink="${rc.recueil_id}" data-rcdp-pids="${esc(JSON.stringify([pt.from_page_id, pt.to_page_id]))}" title="${esc(T('Délier ces pages du recueil (les photos restent)'))}" aria-label="${esc(T('Délier'))}">✕</button>`}</span>`).join('')).join('')}
            ${ro() ? '' : `<button type="button" class="rcdp-from is-empty" data-rcdp-linkto="${row.id}">🔗 ${esc(T('Relier à un recueil…'))}</button>`}${recs.length ? `<button type="button" class="rcdp-from is-empty" data-rcdp-pdf>⤓ ${esc(T('Le relevé avec les photos (PDF)'))}</button>` : ''}</span><div class="rcdp-revbox" data-rcdp-drev></div>`;
        const again = async () => { await reload?.(); };
        host.querySelector('[data-rcdp-pdf]')?.addEventListener('click', () => printReleve(row.id));
        reviewInto(host.querySelector('[data-rcdp-drev]'), {archive_digest_id: row.id});
        host.querySelector('[data-rcdp-linkto]')?.addEventListener('click', () => linkDialog({digestId: row.id, digestTitle: title, after: again}));
        host.querySelectorAll('[data-rcdp-dunlink]').forEach(b => b.addEventListener('click', async () => {
            const rid = Number(b.dataset.rcdpDunlink), [a, z] = JSON.parse(b.dataset.rcdpPids), rc = recs.find(x => x.recueil_id === rid);
            let ids = [];
            try { const d = await get('recueil', {id: rid}); const all = d.pages || [], i = all.findIndex(p => p.id === a), j = all.findIndex(p => p.id === z); ids = all.slice(Math.min(i, j), Math.max(i, j) + 1).map(p => p.id); } catch (e) { return toast(e.message, 'error'); }
            let res; try { res = await post('rcdp_unlink', {recueil_id: rid, archive_digest_id: row.id, page_ids: ids}); } catch (e) { return toast(e.message, 'error'); }
            await again();
            undoToast(T('Délié de « {r} » (les photos restent).', {r: rc?.title || ''}), {undo: async () => { await post('rcdp_restore', {rows: res.rows || []}); await again(); }});
        }));
    }
    async function digestPage(host, row, number, media = [], o = {}) {
        if (!host || !row) return;
        hereWrite('d', row.id, String(number)); // ↩ Reprendre où j'en étais
        const data = await loadDigest(row.id, false);
        if (!host.isConnected) return;
        if (o.repaint && media.length > 1 && bestFirst(row.id, number, media)[0] !== media[0] && !o.picked) return o.repaint(); // la meilleure photo d'abord
        const maps = (data.pages || {})[number] || [], hidden = new Set(data.hidden_people || []), mm = data.media || {};
        const ppl = (row.people || []).filter(x => String(x.page_number || '').trim() === String(number));
        const photos = media.filter(m => (mm[m.id] || []).length);
        if (!maps.length && !photos.length) { host.innerHTML = ''; host.hidden = true; return; }
        const m0 = maps[0];
        host.hidden = false;
        const go = x => `data-open-recueil="${x.recueil_id}" data-recueil-page="${x.page_id}"`;
        const maybe = data.maybe || {};
        host.innerHTML = `${maps.map(x => `<button type="button" class="rcdp-from" ${go(x)}>📚 ${esc(T('Voir dans le recueil, {v} ↗', {v: vueName(x.num, x.label)}))}</button>`).join('')}${maps.length ? ` <button type="button" class="button small secondary" data-rcdp-sbs>⇆ ${esc(T('Côte à côte'))}</button>` : ''}
            ${photos.length ? `<span class="muted">${esc(T('Chaque photo de la page :'))}</span><ul class="rcdp-ul">${photos.map((m, i) => `<li><button type="button" class="link-button" ${go(mm[m.id][0])}>🖼 ${esc(T('Photo {i}/{n} → dans le recueil ({v}) ↗', {i: String(i + 1), n: String(photos.length), v: vueName(mm[m.id][0].num, mm[m.id][0].label)}))}</button></li>`).join('')}</ul>` : ''}
            ${ppl.length && maps.length ? `<span class="muted">${esc(T('Chaque personne relevée :'))}</span><ul class="rcdp-ul">${ppl.map(x => hidden.has(Number(x.id)) ? `<li>👤 ${esc(T('Personne confidentielle'))}</li>` : `<li>👤 ${esc(x.person_name || A().personName(x) || T('Sans nom'))} → ${x.person_id ? `<button type="button" class="link-button" data-rcdp-person="${Number(x.person_id)}">${esc(T('sa fiche ↗'))}</button>` : `<small class="muted">${esc(T('pas encore de fiche'))}</small>${maybeHtml(x.id, maybe[x.id])}`} · <button type="button" class="link-button" ${go(maps[0])}>📚 ${esc(T('la page du recueil ↗'))}</button></li>`).join('')}</ul>` : ''}
            ${m0 ? '<div class="rcdp-tx" data-rcdp-dtx></div>' : ''}`;
        if (m0) txBox(host.querySelector('[data-rcdp-dtx]'), {side: 'digest', page_id: m0.page_id, recueil_id: m0.recueil_id, digest_id: row.id, digest_page: String(number),
            recueil: () => m0.text || '', digest: m0.lines_text || '', after: async () => { await o.reload?.(); }});
        host.querySelector('[data-rcdp-sbs]')?.addEventListener('click', () => sideBySide(row.id, String(number)));
        bindMaybe(host, async () => { await o.reload?.(); });
    }

    /* ════════════ ⇆ Côte à côte : la photo de la page du recueil à gauche, le relevé à droite ; les pages tournent ensemble ════════════ */
    async function sideBySide(did, page) {
        let d;
        try { d = await get('rcdp_sbs', {id: did, page: page || ''}); } catch (e) { return toast(e.message, 'error'); }
        const ws = A().$('#workspace'); if (!ws) return;
        hereWrite('d', did, d.page); if (d.recueil) hereWrite('r', d.recueil.id, d.recueil.page_id);
        const rc = d.recueil, again = () => sideBySide(did, d.page);
        const nav = (n, lab, dir) => `<button type="button" class="button small secondary" data-rcdp-sbsgo="${esc(n || '')}" ${n ? '' : 'disabled'} title="${esc(lab)}">${dir < 0 ? '‹ ' : ''}${esc(lab)}${dir > 0 ? ' ›' : ''}</button>`;
        const vnav = (x, dir) => x ? `<button type="button" class="button small secondary" data-rcdp-sbsgo="${esc(x.digest_page)}" ${x.digest_page ? '' : 'disabled'} title="${esc(x.digest_page ? T('{v} → page {p} du dépouillement', {v: vueName(x.num, x.label), p: x.digest_page}) : T('{v} : pas dans ce dépouillement', {v: vueName(x.num, x.label)}))}">${dir < 0 ? '‹ ' : ''}${esc(vueName(x.num, x.label))}${dir > 0 ? ' ›' : ''}</button>` : '';
        ws.innerHTML = `<section class="page collection-page rcdp-sbs" data-rcdp-sbsroot>
            <header class="page-header"><div><button type="button" class="back-link" data-open-depouillement="${did}" data-depouillement-page="${esc(d.page)}">← ${esc(T('Retour au dépouillement'))}</button><span class="eyebrow">⇆ ${esc(T('CÔTE À CÔTE'))}</span>
                <h2>${esc(T('{d} · page {p}', {d: d.digest.title, p: String(d.page)}))}${rc ? ` <small class="muted">${esc(`${rc.title}, ${vueName(rc.num, rc.label)}`)}</small>` : ''}</h2></div></header>
            <div class="rcdp-sbsnav"><span>📑 ${nav(d.prev, T('Page précédente'), -1)} ${nav(d.next, T('Page suivante'), 1)}</span>${rc ? `<span>📚 ${vnav(rc.before, -1)} ${vnav(rc.after, 1)}</span>` : ''}
                <small class="muted">${esc(T('Les deux pages tournent ensemble.'))}</small></div>
            <div class="rcdp-sbsgrid">
                <figure class="rcdp-sbsimg">${rc?.image ? `<img src="media/${encodeURIComponent(rc.image.filename)}" alt="${esc(rc.image.title || vueName(rc.num, rc.label))}">` : `<span class="rcdp-nophoto">${esc(rc ? T('pas de photo') : T('Cette page n’est reliée à aucune page de recueil.'))}</span>`}
                    ${rc ? `<figcaption><button type="button" class="link-button" data-open-recueil="${rc.id}" data-recueil-page="${rc.page_id}">📚 ${esc(`${rc.title}, ${vueName(rc.num, rc.label)}`)} ↗</button></figcaption>` : ''}</figure>
                <div class="rcdp-sbsform">
                    <b>${esc(T('Relevés sur cette page'))}</b>
                    ${d.people.length ? `<ul class="rcdp-ul">${d.people.map(x => personLine(x).replace('</li>', () => `${x.household_key ? ` <small class="muted">🏠 ${esc(T('Foyer n° {k}', {k: x.household_key}))}</small>${hhPages(did, x.household_pages)}` : ''}</li>`)).join('')}</ul>` : `<p class="muted">${esc(T('Personne relevée sur cette page pour l’instant.'))}</p>`}
                    ${ro() ? '' : `<form class="rcdp-dlg" data-rcdp-sbsadd>
                        <div class="rcdp-two"><label>${esc(T('Prénom'))}<input name="first_name" maxlength="120" autocomplete="off"></label><label>${esc(T('Nom', {ctx: 'surname'}))}<input name="last_name" maxlength="120" autocomplete="off"></label></div>
                        <div class="rcdp-two"><label>${esc(T('Âge'))}<input name="age_text" maxlength="40"></label><label>${esc(T('Métier'))}<input name="occupation" maxlength="160"></label></div>
                        <label>${esc(T('N° du foyer (facultatif)'))}<input name="household_key" maxlength="40"></label>${suiteHtml(d.prev_household)}
                        <p class="rcdp-actions"><button type="submit" class="button small">＋ ${esc(T('Ajouter'))}</button></p></form>`}
                </div></div></section>`;
        const root = ws.querySelector('[data-rcdp-sbsroot]');
        root.querySelectorAll('[data-rcdp-sbsgo]').forEach(b => b.addEventListener('click', () => { if (b.dataset.rcdpSbsgo) sideBySide(did, b.dataset.rcdpSbsgo); }));
        // ⌨ Page↓ / Page↑ : la page suivante / précédente (pas dans un texte long, ni quand une fenêtre est ouverte)
        const keys = e => {
            if (!root.isConnected) return document.removeEventListener('keydown', keys);
            if ((e.key !== 'PageDown' && e.key !== 'PageUp') || e.altKey || e.ctrlKey || e.metaKey || e.target.closest?.('textarea, select, [contenteditable]') || document.querySelector('dialog[open]')) return;
            const to = e.key === 'PageDown' ? d.next : d.prev; if (to) { e.preventDefault(); sideBySide(did, to); }
        };
        document.removeEventListener('keydown', ext._rcdpSbsKeys || (() => {})); ext._rcdpSbsKeys = keys; document.addEventListener('keydown', keys);
        bindMaybe(root, again);
        const form = root.querySelector('[data-rcdp-sbsadd]');
        if (form) {
            bindSuite(form);
            form.addEventListener('submit', async e => {
                e.preventDefault();
                const f = new FormData(form), first = String(f.get('first_name') || '').trim(), last = String(f.get('last_name') || '').trim();
                if (!first && !last) return window.LCNDA_UI?.fail ? window.LCNDA_UI.fail(form.querySelector('[name=first_name]'), T('Indique au moins un prénom ou un nom.')) : toast(T('Indique au moins un prénom ou un nom.'), 'error');
                let res;
                try { res = await post('save_archive_digest_person', {archive_digest_id: did, page_number: d.page, person_mode: 'manual', first_name: first, last_name: last, age_text: String(f.get('age_text') || '').trim(),
                    occupation: String(f.get('occupation') || '').trim(), household_key: String(f.get('household_key') || '').trim(), ...suiteUid(form, d.prev_household)}); } catch (err) { return toast(err.message, 'error'); }
                DG = {id: 0, p: null, v: null};
                await again();
                ws.querySelector('[data-rcdp-sbsadd] [name=first_name]')?.focus();
                undoToast(T('👤 {n} relevé(e) dans {d} · page {p}', {n: `${first} ${last}`.trim(), d: d.digest.title, p: String(d.page)}), {undo: async () => { await post('delete_archive_digest_person', {id: res.id}); await again(); }});
            });
        }
    }

    /* ════════════ 🏛 La cote partagée : la cote ou le service du recueil changent → le proposer aux dépouillements reliés ════════════ */
    const REFSEEN = new Map(); // recueil → « cote|fonds|service » vus la dernière fois
    async function refWatch(sec, r) {
        if (!sec || !r?.id) return;
        const sig = [r.reference || '', r.fonds || '', r.archive_service_id || ''].join('|'), was = REFSEEN.get(r.id);
        REFSEEN.set(r.id, sig);
        if (was == null || was === sig || ro()) return;
        const [oRef, oFonds, oSvc] = was.split('|'), fields = [];
        if (oRef !== String(r.reference || '') || oFonds !== String(r.fonds || '')) fields.push('reference');
        if (oSvc !== String(r.archive_service_id || '')) fields.push('service');
        let diff; try { diff = await get('rcdp_refdiff', {recueil_id: r.id}); } catch (_) { return; }
        const list = diff.digests || [];
        if (!list.length || !sec.isConnected) return;
        const what = [fields.includes('reference') && diff.reference ? T('la cote « {c} »', {c: diff.reference}) : '', fields.includes('service') && diff.service ? T('le service « {s} »', {s: diff.service}) : ''].filter(Boolean).join(T(' et '));
        if (!what) return;
        const box = document.createElement('div'); box.className = 'rcdp-refban'; box.setAttribute('role', 'status');
        box.innerHTML = `<span>🏛 ${esc(T('Mettre aussi {w} dans {n} relié(s) ?', {w: what, n: plural(list.length, 'dépouillement', 'dépouillements')}))} <small class="muted">${esc(list.map(x => x.title).join(' · '))}</small></span>
            <span class="rcdp-actions"><button type="button" class="button small" data-rcdp-refyes>${esc(T('Mettre à jour'))}</button><button type="button" class="button small secondary" data-rcdp-refno>${esc(T('Non merci'))}</button></span>`;
        (sec.querySelector('.page-header') || sec.firstElementChild)?.after(box);
        box.querySelector('[data-rcdp-refno]').addEventListener('click', () => box.remove());
        box.querySelector('[data-rcdp-refyes]').addEventListener('click', async () => {
            let res; try { res = await post('rcdp_refsync', {recueil_id: r.id, fields}); } catch (e) { return toast(e.message, 'error'); }
            box.remove();
            undoToast(T('🏛 Cote mise à jour dans {n}.', {n: plural((res.rows || []).length, 'dépouillement', 'dépouillements')}), {undo: async () => { await post('rcdp_refsync_undo', {rows: res.rows || []}); }});
        });
    }

    /* ════════════ 🏘️ La fiche d'un village : « 3 recueils · 5 dépouillements · 62 % dépouillé » ════════════ */
    (ext.villageSectionDefs = ext.villageSectionDefs || []).push({id: 'rcdp_village', host: '[data-rcdp-vhost]', icon: '📑', label: 'Recueils et dépouillements de la commune', group: 'Le village'});
    async function decorateVillage() {
        const village = document.getElementById('workspace')?.querySelector('.h-village:not([data-rcdp-v])');
        if (!village) return;
        village.dataset.rcdpV = '1';
        const pli = village.querySelector('[data-pli-host]'), key = village.querySelector('[data-vsec="recueils"]')?.dataset.rcKey || '';
        const placeId = Number(pli?.dataset.pliPlace) || 0, name = pli?.dataset.pliName || '';
        if (!placeId && !name) return;
        let v; try { v = await get('rcdp_village', {key, place_id: placeId, name}); } catch (_) { return; }
        if (!village.isConnected || (!v.recueils.length && !v.digests.length)) return;
        const box = document.createElement('section'); box.className = 'maintenance-panel rcdp-village'; box.dataset.rcdpVhost = ''; box.dataset.vsec = 'rcdp_village';
        box.innerHTML = `<h3>📑 ${esc(T('Recueils et dépouillements de la commune'))}</h3>
            <p class="rcdp-vline"><b>${esc([plural(v.recueils.length, 'recueil', 'recueils'), plural(v.digests.length, 'dépouillement', 'dépouillements'), v.pages ? T('{n} % dépouillé', {n: String(v.pct)}) : ''].filter(Boolean).join(' · '))}</b></p>
            ${v.recueils.length ? `<p class="rcdp-chips">${v.recueils.map(r => `<button type="button" class="rcdp-from" data-open-recueil="${r.id}" data-recueil-page="0">${esc(`${r.icon} ${r.title}`)} <small>${esc(T('{n} % dépouillé', {n: String(r.pct)}))}</small> ↗</button>`).join('')}</p>` : ''}
            ${v.digests.length ? `<p class="rcdp-chips">${v.digests.map(x => `<button type="button" class="rcdp-from is-empty" data-open-depouillement="${x.id}" data-depouillement-page="">📑 ${esc(x.title)} ↗</button>`).join('')}</p>` : ''}`;
        const anchor = village.querySelector('[data-vsec="recueils"]') || village.querySelector('.h-village-grid');
        if (anchor) anchor.after(box); else village.appendChild(box);
    }
    let vPending = 0;
    new MutationObserver(() => { if (vPending) return; vPending = requestAnimationFrame(() => { vPending = 0; decorateVillage().catch(() => {}); }); }).observe(document.documentElement, {childList: true, subtree: true});

    /* ════════════ 🔁 à revoir · 🗓 années · ⚠ doublons · 📊 chiffres · ⚖ deux recensements · 🖨 feuille vierge ════════════ */
    const WHY = {review: 'À revoir (dépouillement)', incomplete: 'Incomplète (dépouillement)', redo: 'Photo à refaire (recueil)'};
    const reviewHtml = items => (items.length ? `<div class="rcdp-rev"><b>🔁 ${esc(T('Pages à revoir ({n})', {n: String(items.length)}))}</b><ul class="rcdp-ul">${items.map(x => `<li><button type="button" class="link-button" data-open-recueil="${x.recueil_id}" data-recueil-page="${x.page_id}">📚 ${esc(vueName(x.num, x.label))} ↗</button> · <button type="button" class="link-button" data-open-depouillement="${x.digest_id}" data-depouillement-page="${esc(x.digest_page)}">📑 ${esc(T('{d} · page {p}', {d: x.title, p: x.digest_page}))} ↗</button> <small class="muted">${esc(x.why.map(w => T(WHY[w] || w)).join(' · '))}</small></li>`).join('')}</ul></div>` : '');
    async function reviewInto(box, q) {
        if (!box) return;
        let r; try { r = await get('rcdp_review', q); } catch (_) { return; }
        if (box.isConnected) box.innerHTML = reviewHtml(r.items || []);
    }
    const INS = new Map();
    async function moreBox(box, ctx, data, cov) {
        if (!box) return;
        const D = ctx.D(), rid = D.recueil.id;
        const paint = x => {
            const y = x.years || {all: [], done: []}, done = new Set(y.done), st = x.stats;
            box.innerHTML = `${reviewHtml(x.review || [])}
                ${y.all.length > 1 ? `<div class="rcdp-years"><b>🗓 ${esc(T('Les années du recueil'))}</b> <small class="muted">${esc(T('{a} sur {b} dans un dépouillement', {a: plural(y.all.filter(v => done.has(v)).length, 'année', 'années'), b: String(y.all.length)}))}</small>
                    <div class="rcdp-yrow" role="list">${y.all.map(v => `<span role="listitem" class="rcdp-y ${done.has(v) ? 'is-done' : ''}" title="${esc(done.has(v) ? T('{y} : dépouillée', {y: String(v)}) : T('{y} : pas encore dépouillée', {y: String(v)}))}">${v}</span>`).join('')}</div></div>` : ''}
                ${(x.dups || []).length ? `<div class="rcdp-warn rcdp-dups">⚠ ${esc(T('Peut-être relevé deux fois (à vérifier, rien n’est bloqué) :'))}<ul class="rcdp-ul">${x.dups.map(dp => `<li>👤 ${esc(dp.name)} : ${dp.at.map(a => `<button type="button" class="link-button" data-open-depouillement="${a.digest_id}" data-depouillement-page="${esc(a.digest_page)}">${esc(T('{d} · page {p}', {d: a.title, p: a.digest_page}))}</button> <small>(${esc(vueName(a.num, a.label))})</small>`).join(' · ')}</li>`).join('')}</ul></div>` : ''}
                ${st ? `<details class="rcdp-stats"><summary>📊 ${esc(T('Ce que disent les dépouillements : {n}', {n: plural(st.people, 'personne relevée', 'personnes relevées')}))}</summary>
                    ${st.ages ? `<p>${esc(T('Âges : de {a} à {b} ans, {m} ans en moyenne.', {a: String(st.ages.min), b: String(st.ages.max), m: String(st.ages.avg)}))}</p><div class="rcdp-bands">${Object.entries(st.ages.bands).map(([b, n]) => `<span><i style="height:${Math.max(4, Math.round(n / Math.max(...Object.values(st.ages.bands)) * 40))}px"></i><small>${b * 10}${b === '9' ? '+' : ''}</small></span>`).join('')}</div>` : ''}
                    ${st.jobs.length ? `<p><b>${esc(T('Métiers les plus cités'))}</b> : ${st.jobs.map(j => `${esc(j.name)} (${j.n})`).join(' · ')}</p>` : ''}
                    ${st.households.length ? `<p><b>${esc(T('Plus grands foyers'))}</b> : ${st.households.map(h => `<button type="button" class="link-button" data-open-depouillement="${h.digest_id}" data-depouillement-page="${esc(h.digest_page)}">🏠 ${esc(h.key ? T('Foyer n° {k}', {k: h.key}) : T('Foyer sans n°'))} (${h.n})</button>`).join(' · ')}</p>` : ''}</details>` : ''}
                <p class="rcdp-actions">${(x.censuses || []).length > 1 ? `<button type="button" class="button small secondary" data-rcdp-cmp>⚖ ${esc(T('Comparer deux recensements…'))}</button>` : ''}<button type="button" class="button small secondary" data-rcdp-blank>🖨 ${esc(T('Feuille vierge pour les archives'))}</button></p>`;
            box.querySelector('[data-rcdp-cmp]')?.addEventListener('click', () => compareDialog(x.censuses));
            box.querySelector('[data-rcdp-blank]')?.addEventListener('click', () => printBlank(D, cov));
        };
        if (INS.has(rid)) paint(INS.get(rid));
        let x; try { x = await get('rcdp_insights', {recueil_id: rid}); } catch (_) { return; }
        INS.set(rid, x);
        if (box.isConnected) paint(x);
    }
    function compareDialog(list) {
        const opts = cur => list.map(d => `<option value="${d.id}" ${d.id === cur ? 'selected' : ''}>${esc(d.title)}</option>`).join('');
        ext.openDialog({eyebrow: '⚖', title: T('Comparer deux recensements'), wide: true, submitLabel: null,
            body: `<div class="rcdp-dlg"><div class="rcdp-two"><label>${esc(T('Le premier'))}<select name="a">${opts(list[0].id)}</select></label><label>${esc(T('Le second'))}<select name="b">${opts(list[1].id)}</select></label></div><div data-rcdp-cmpout></div></div>`,
            onOpen: dl => {
                const f = dl.querySelector('form'), out = f.querySelector('[data-rcdp-cmpout]');
                const who = x => `<li>${x.person_id ? `<button type="button" class="link-button" data-rcdp-person="${x.person_id}">👤 ${esc(x.name)} ↗</button>` : `👤 ${esc(x.name || T('Sans nom'))}`}${x.age ? ` <small class="muted">${esc(T('{n} ans', {n: x.age}))}</small>` : ''}</li>`;
                const run = async () => {
                    let r; try { r = await get('rcdp_compare', {a: f.querySelector('[name=a]').value, b: f.querySelector('[name=b]').value}); } catch (e) { out.innerHTML = `<p class="rcdp-warn">${esc(e.message)}</p>`; return; }
                    out.innerHTML = `<p>${esc(T('{n} dans les deux.', {n: plural(r.stayed, 'personne', 'personnes')}))}</p>
                        <div class="rcdp-two"><div><b>⬅ ${esc(T('Partis (dans {a}, plus dans {b})', {a: r.a.title, b: r.b.title}))} · ${r.left.length}</b><ul class="rcdp-ul">${r.left.map(who).join('')}</ul></div>
                        <div><b>➡ ${esc(T('Arrivés (dans {b}, pas dans {a})', {a: r.a.title, b: r.b.title}))} · ${r.arrived.length}</b><ul class="rcdp-ul">${r.arrived.map(who).join('')}</ul></div></div>
                        <b>⚒ ${esc(T('Ont changé de métier'))} · ${r.changed.length}</b><ul class="rcdp-ul">${r.changed.map(x => `<li>👤 ${esc(x.name)} : ${esc(x.occupation || '—')} → ${esc(x.occupation_b || '—')}</li>`).join('')}</ul>`;
                };
                f.querySelectorAll('select').forEach(x => x.addEventListener('change', run)); run();
            }});
    }
    /** 🖨 la fenêtre « Imprimer » de l'app (aperçu, ⤓ PDF) */
    const printDoc = (title, css, body) => `<!doctype html><html lang="${esc(window.LCNDA_I18N?.lang || 'fr')}"><head><meta charset="utf-8"><title>${esc(title)}</title><base href="${esc(location.href.replace(/[#?].*$/, '').replace(/[^/]*$/, ''))}"><style>body{margin:0;font:12px/1.35 system-ui,sans-serif;color:#000}h1{font-size:18px;margin:0 0 4px}h2{font-size:14px;margin:0 0 6px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #000;padding:3px 5px;text-align:left;vertical-align:top}.pg{page-break-after:always;break-after:page;padding:10mm}${css}</style></head><body>${body}</body></html>`;
    const printOpen = (title, doc, key) => { const UI = window.LCNDA_UI; if (UI?.openPrintDialog) return UI.openPrintDialog({title, icon: '🖨', key, html: doc, photos: false}); toast(T('La fenêtre d’impression n’est pas prête.'), 'error'); return null; };
    async function printReleve(did) {
        let r; try { r = await get('rcdp_sheet', {id: did}); } catch (e) { return toast(e.message, 'error'); }
        const page = p => `<section class="pg"><h2>${esc(T('{d} · page {p}', {d: r.title, p: p.page}))}${p.recueil ? ` — ${esc(`${p.recueil.title}, ${vueName(p.recueil.num, p.recueil.label)}`)}` : ''}</h2><div class="two">
            <div class="ph">${p.recueil?.image ? `<img src="media/${encodeURIComponent(p.recueil.image.filename)}" alt="">` : `<em>${esc(T('pas de photo'))}</em>`}</div>
            <table><thead><tr><th>${esc(T('Foyer'))}</th><th>${esc(T('Nom', {ctx: 'surname'}))}</th><th>${esc(T('Âge'))}</th><th>${esc(T('Métier'))}</th></tr></thead><tbody>${p.people.map(x => `<tr><td>${esc(x.household_key)}</td><td>${esc(x.hidden ? T('Personne confidentielle') : x.name)}</td><td>${esc(x.age)}</td><td>${esc(x.occupation)}</td></tr>`).join('') || `<tr><td colspan="4"><em>${esc(T('Personne relevée sur cette page pour l’instant.'))}</em></td></tr>`}</tbody></table></div></section>`;
        printOpen(r.title, printDoc(r.title, '.two{display:grid;grid-template-columns:1fr 1fr;gap:8mm}.ph img{width:100%;max-height:250mm;object-fit:contain;border:1px solid #000}',
            `<section class="pg"><h1>📑 ${esc(r.title)}</h1><p>${esc([r.place, r.reference].filter(Boolean).join(' · '))}</p><p>${esc(plural(r.pages.length, 'page', 'pages'))}</p></section>${r.pages.map(page).join('')}`), 'rcdp-releve');
    }
    function printBlank(D, cov) {
        const sel = selFor(D.recueil.id), all = D.pages || [];
        const list = sel.size ? all.filter(p => sel.has(p.id)) : all.filter(p => !cov.has(p.id) && !(p.absent && p.absent !== 'blanche'));
        if (!list.length) return toast(T('Toutes les vues sont déjà dans un dépouillement.'));
        const rows = '<tr><td></td><td></td><td></td><td></td><td></td><td></td></tr>'.repeat(22);
        const title = T('Feuille de relevé : {t}', {t: D.recueil.title});
        printOpen(title, printDoc(title, 'td{height:9mm}.meta{display:flex;gap:10mm;margin:0 0 6px}',
            list.map(p => `<section class="pg"><h2>${esc(`${D.recueil.title} — ${vueName(p.num, p.label)}`)}</h2><p class="meta"><span>${esc(T('Cote'))} : ${esc(D.recueil.reference || '……………')}</span><span>${esc(T('Date'))} : ……………</span><span>${esc(T('Lignes sur la photo'))} : ……</span></p>
                <table><thead><tr><th style="width:12%">${esc(T('Foyer'))}</th><th style="width:24%">${esc(T('Nom', {ctx: 'surname'}))}</th><th style="width:20%">${esc(T('Prénom'))}</th><th style="width:8%">${esc(T('Âge'))}</th><th style="width:18%">${esc(T('Métier'))}</th><th>${esc(T('Note'))}</th></tr></thead><tbody>${rows}</tbody></table></section>`).join('')), 'rcdp-vierge');
    }

    /* ════════════ Listes › Recueils : « 📑 n % dépouillé » et la mini-bande ════════════ */
    async function recueilList(sec) {
        if (!sec) return;
        let data = {recueils: {}};
        try { data = await get('rcdp_rcards'); } catch (_) { return; }
        if (!sec.isConnected) return;
        const seen = new Set();
        sec.querySelectorAll('[data-open-recueil]').forEach(b => {
            const card = b.closest('.ui-card, .ui-row'), id = Number(b.dataset.openRecueil), x = data.recueils?.[id];
            if (!card || !x || seen.has(card)) return; seen.add(card);
            const body = card.querySelector('.ui-card-body, .ui-row-main');
            if (!body || body.querySelector('.rcdp-mini')) return;
            const total = x.segs.reduce((n, sg) => n + sg[1], 0) || 1;
            body.insertAdjacentHTML('beforeend', `<span class="rcdp-mini" title="${esc(T('{n} % des pages sont dans un dépouillement', {n: String(x.pct)}))}"><small>📑 ${esc(T('{n} % dépouillé', {n: String(x.pct)}))}</small><span class="rcdp-ministrip" aria-hidden="true">${x.segs.map(([k, n]) => `<i class="${k >= 0 ? 'rcdp-c' + (k % NCOL) : k === -2 ? 'rcdp-abs' : 'rcdp-none'}" style="flex:${n} 1 0;max-width:${(n / total * 100).toFixed(2)}%"></i>`).join('')}</span></span>`);
        });
    }

    ext.recueilDepouillement = {pages, pageBox, digestList, digestHead, digestPage, linkDialog, makeDialog, recueilList, bestFirst, sideBySide, refWatch, rangeName, vueName};
})();
