/* LCNDA — 🧱 La bibliothèque commune des blocs riches, lot 4 (branché sur heritage-blocs-communs.js par add()).
 *  Pour l'enquête ET les fiches : 🛤 Parcours d'une vie (les événements datés et placés d'une personne, et les recensements, reliés
 *  dans l'ordre par un trait sur le fond de carte hors ligne) · 🏠 Histoire d'une adresse (qui a vécu là : recensements et actes de la
 *  base où l'adresse est écrite, et ce qu'on note à la main) · 📐 Plan cadastral annoté (une image de la base, des parcelles
 *  entourées à la souris ou au clavier, une note chacune) · 🗣 Témoignage oral (les questions préparées, l'enregistrement — rangé comme
 *  la « Note vocale », media/enquetes-audio/ —, la transcription) · 📸 Photo à dater (les indices de l'aide à dater les photos de
 *  l'Enquête photo, heritage-enquete-photo-guides-data.js : chacun « pas avant / pas après » avec sa page ↗ ; la fourchette qui en sort) ·
 *  📚 Bibliographie (livres, articles, pages web ; une source de la base ; 📋 copier) · 🌐 Où chercher pour ce lieu (les Archives
 *  du département, les registres en ligne et leurs années, la mairie, Mémoire des hommes… chacun ↗, un état chacun) · 🧠 Carte mentale
 *  (des bulles à glisser — ou à déplacer au clavier : flèches, Maj + flèches —, des flèches nommées) · 🗂 Sommaire (les blocs de
 *  la page, un clic y va) · 🔁 Ce qui a changé (le journal de l'app pour les personnes reliées, depuis une date).
 *  Pour l'enquête seulement : 🔤 Mots illisibles (un mot découpé dans l'image, les lectures possibles, celle qu'on garde ; une
 *  feuille à imprimer) · 📊 Niveau de confiance par fait (chaque fait et le nombre de ses sources : rouge quand une seule) ·
 *  📆 Calendrier de l'enquête (un mois : pistes, demandes, réponses attendues, recherches, tâches, et ce qu'on y ajoute).
 * Vérifié côté serveur par lib/blocs_communs3.php (appelé par lib/enquetes_plus.php). Chaque geste : ↶ Annuler. Essais : tests/test-blocs-communs34.js */
(() => {
    'use strict';
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m))); // 🌐 app-i18n.js
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const P = () => window.LCNDA_PICKER || {};
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const arr = v => (Array.isArray(v) ? v : []);
    const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
    const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const get = (op, q = {}) => A().api('enquetes_plus', {op, ...q});
    const post = (op, body = {}) => A().api('enquetes_plus', {}, {method: 'POST', body: {op, ...body}}).then(r => (r && r.result !== undefined ? r.result : r));
    const btn = (attrs, html, cls = 'button small secondary', title = '') => `<button type="button" class="${cls}" ${attrs}${title ? ` title="${esc(title)}" aria-label="${esc(title)}"` : ''}>${html}</button>`;
    const mini = (attrs, html, title) => btn(attrs, html, 'icon-button small', title);
    const empty = (ico, text) => `<p class="empty-line"><span class="empty-line-ico" aria-hidden="true">${ico}</span><span class="empty-line-text">${esc(text)}</span></p>`;
    const tools = (o, html) => (o.ro || o.plain ? '' : `<div class="enq-k-tools">${html}</div>`);
    const pad = n => String(n).padStart(2, '0');
    const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
    const ymd = v => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || '').slice(0, 10)) ? String(v).slice(0, 10) : '');
    const lang = () => document.documentElement.lang || 'fr-FR';
    const dateFr = v => { const d = ymd(v); if (!d) return String(v || ''); try { return new Date(d + 'T12:00:00').toLocaleDateString(lang(), {day: 'numeric', month: 'long', year: 'numeric'}); } catch (_) { return d; } };
    const askText = async (title, label, value = '', multi = false) => { if (A().askText) return A().askText({title, label, value, multiline: multi}); return window.prompt(label, value); };
    const pickOne = async (kind, title) => { const it = P().openPicker ? await P().openPicker({kind, title}) : null; return it && Number(it.id) ? {id: Number(it.id), n: String(it.title || it.name || '').slice(0, 120)} : null; };
    const personBtn = (p, o) => (Number(p?.id) > 0 && !o.plain ? `<button type="button" class="enq-pp table-link" data-enq-pp="${Number(p.id)}">👤 ${esc(p.n || p.name)}</button>` : `👤 ${esc(p?.n || p?.name || '?')}`);
    const srcLink = (H, url, label, o) => (url && /^https?:\/\//i.test(url) ? `${H.linkHtml ? H.linkHtml(url, label || T('source'), o.plain) : esc(label)}` : label ? `<small class="muted">(${esc(label)})</small>` : '');
    const mediaSrc = f => `media/${String(f || '').split('/').map(encodeURIComponent).join('/')}`;
    const ctxOf = H => obj(H.ctx?.());
    const kioskOn = () => document.body.classList.contains('is-kiosk');

    const KINDS = {route: ['🛤', 'Parcours d’une vie'], addr: ['🏠', 'Histoire d’une adresse'], cadas: ['📐', 'Plan cadastral annoté'], oral: ['🗣', 'Témoignage oral'], photod: ['📸', 'Photo à dater'],
        illeg: ['🔤', 'Mots illisibles'], biblio: ['📚', 'Bibliographie'], where2: ['🌐', 'Où chercher pour ce lieu'], mind: ['🧠', 'Carte mentale'], toc: ['🗂', 'Sommaire'],
        conf: ['📊', 'Niveau de confiance par fait'], changes: ['🔁', 'Ce qui a changé'], cal: ['📆', 'Calendrier de l’enquête']};
    const LIB = [
        ['route', 'Les lieux d’une personne, dans l’ordre, reliés par un trait sur une carte hors ligne'],
        ['addr', 'Qui a vécu à une adresse, d’après les recensements et les actes'],
        ['cadas', 'Le plan du lieu ou un cadastre (une image de la base) : des points ou parcelles numérotés et leur légende'],
        ['oral', 'Les questions à poser, l’enregistrement d’un proche, sa transcription'],
        ['photod', 'Les indices d’une photo (habits, support, objets) et les années possibles'],
        ['illeg', 'Un mot difficile découpé dans l’image, ses lectures possibles, une feuille à imprimer'],
        ['biblio', 'Livres, articles et pages web, présentés proprement, à copier'],
        ['where2', 'Archives du département, registres en ligne, mairie… pour un lieu, chacun vu ou à voir'],
        ['mind', 'Des bulles à glisser et des flèches, pour réfléchir'],
        ['toc', 'Les intertitres et les blocs de la page, tenus à jour : un clic y va'],
        ['conf', 'Chaque fait et ses sources : en rouge quand il n’en a qu’une'],
        ['changes', 'Ce qui a bougé dans la base pour ces personnes, depuis une date'],
        ['cal', 'Un mois : demandes, réponses attendues, recherches, tâches'],
    ];
    const BOTH = ['enquete', 'fiche'], ENQ = ['enquete'];
    const HOSTS = {route: BOTH, addr: BOTH, cadas: BOTH, oral: BOTH, photod: BOTH, illeg: ENQ, biblio: BOTH, where2: BOTH, mind: BOTH, toc: BOTH, conf: ENQ, changes: BOTH, cal: ENQ};
    const GROUP = {route: 'montrer', addr: 'montrer', cadas: 'montrer', oral: 'sourcer', photod: 'sourcer', biblio: 'sourcer', where2: 'relier', mind: 'debattre', toc: 'mise', changes: 'relier'};
    const ENQ_GROUP = {route: 'person', addr: 'search', cadas: 'search', oral: 'search', photod: 'search', illeg: 'conclude', biblio: 'conclude', where2: 'search', mind: 'conclude', toc: 'organize', conf: 'conclude', changes: 'organize', cal: 'organize'};
    const NOPART = ['toc'];
    const ORAL_Q = ['Où et quand es-tu né(e) ?', 'Comment s’appelaient tes parents et tes grands-parents ?', 'Quel métier faisaient-ils ?', 'Dans quelle maison, quel village as-tu grandi ?', 'Quelles photos ou quels papiers as-tu gardés ?'];
    function fresh(kind) {
        switch (kind) {
            case 'route': return {pid: 0, pn: '', steps: []};
            case 'addr': return {q: '', pl: 0, pn: '', own: []};
            case 'cadas': return {mid: 0, f: '', iw: 0, ih: 0, marks: [], src: ''};
            case 'oral': return {who: '', d: '', qs: ORAL_Q.map(q => ({id: uid('q'), q: T(q), done: false})), notes: [], tx: ''};
            case 'photod': return {mid: 0, f: '', iw: 0, ih: 0, clues: [], note: ''};
            case 'illeg': return {mid: 0, f: '', iw: 0, ih: 0, words: []};
            case 'biblio': return {refs: []};
            case 'where2': return {pl: 0, n: '', st: {}};
            case 'mind': return {nodes: [], arrows: []};
            case 'toc': return {num: true};
            case 'conf': return {p: {id: 0, n: ''}};
            case 'changes': return {since: ''};
            case 'cal': return {own: []};
        }
        return {};
    }
    /** ⭐ Par défaut, modèles sans contenu : les questions du témoignage, les bulles de la carte mentale (sans flèche), la numérotation */
    function skeleton(c) {
        switch (c.kind) {
            case 'oral': return {...fresh('oral'), qs: arr(c.qs).map(q => ({id: q.id, q: q.q, done: false}))};
            case 'mind': return {nodes: arr(c.nodes).map(n => ({...n})), arrows: arr(c.arrows).map(a => ({...a}))};
            case 'toc': return {num: c.num !== false};
        }
        return fresh(c.kind);
    }

    /* ═════════ ce qui est lu dans la base ═════════ */
    const cache = new Map(), pending = new Map();
    let lastH = null;
    function needOf(c, H) {
        const iid = Number(H?.invId?.() || 0), sid = Number(H?.sheetId?.() || 0);
        switch (c.kind) {
            case 'addr': return String(c.q || '').trim() || Number(c.pl) ? [[`kaddr:${String(c.q || '').trim()}:${Number(c.pl) || 0}`, () => get('kaddr', {q: String(c.q || '').trim(), pl: Number(c.pl) || 0})]] : [];
            case 'where2': return Number(c.pl) ? [[`kwhere:${Number(c.pl)}`, () => get('kwhere', {pl: Number(c.pl)})]] : [];
            case 'conf': { const pid = Number(obj(c.p).id) || 0; return pid || iid ? [[`kconf:${pid || 'i' + iid}`, () => get('kconf', {pid, iid})]] : []; }
            case 'changes': { const ids = arr(H?.peopleIds?.()).map(Number).filter(Boolean).slice(0, 200).join(','); return iid || sid || ids ? [[`kchg:${iid}:${sid}:${ids}:${c.since || ''}`, () => get('kchg', {iid, sheet: sid, ids, since: c.since || ''})]] : []; }
        }
        return [];
    }
    function load(key, fn) {
        if (cache.has(key)) return Promise.resolve(cache.get(key));
        if (!pending.has(key)) pending.set(key, Promise.resolve().then(fn).then(r => ({ok: true, r: r && r.result !== undefined ? r.result : r}), e => ({ok: false, err: e?.message || String(e)})).then(v => { cache.set(key, v); pending.delete(key); return v; }));
        return pending.get(key);
    }
    const prep = (list, H) => { if (H) lastH = H; return Promise.all(arr(list).flatMap(c => needOf(c, H || lastH)).map(([k, fn]) => load(k, fn))); };
    const wait = key => `<p class="muted enq-k-wait" data-enq-k-load="${esc(key)}">⏳ ${esc(T('Chargement…'))}</p>`;
    const failed = v => empty('⚠️', v.err || T('Introuvable.'));
    const loaded = (c, H) => { const n = needOf(c, H)[0]; if (!n) return {none: true}; const v = cache.get(n[0]); return v ? (v.ok ? {r: obj(v.r)} : {err: v}) : {wait: n[0]}; };

    /* ═════════ une image de la base, et un rectangle tracé dessus (📐 🔤) ═════════ */
    const natural = f => new Promise(res => { const im = new Image(); im.onload = () => res([im.naturalWidth || 0, im.naturalHeight || 0]); im.onerror = () => res([0, 0]); im.src = mediaSrc(f); });
    async function pickImage(H, ref, msg) {
        const pick = P().openMediaPicker || A().openMediaPicker; if (!pick) return H.toast(T('Le choix des médias n’est pas disponible.'), 'error');
        const it = await pick({types: ['image'], title: T('Une image de la base')}); if (!it || !Number(it.id)) return;
        const f = String(it.filename || it.f || ''), [iw, ih] = f ? await natural(f) : [0, 0];
        H.saveC(ref, x => { x.mid = Number(it.id); x.f = f; x.iw = iw; x.ih = ih; }, msg);
    }
    const pctBox = r => `left:${(r[0] * 100).toFixed(2)}%;top:${(r[1] * 100).toFixed(2)}%;width:${(r[2] * 100).toFixed(2)}%;height:${(r[3] * 100).toFixed(2)}%`;
    /** la fenêtre pour tracer un rectangle : glisser sur l'image, ou écrire les 4 nombres (en % : gauche, haut, largeur, hauteur) */
    function rectDialog(H, c, {eyebrow, title, rect, extra = '', ok}) {
        let r = rect && rect.length === 4 ? rect.slice() : [0.25, 0.25, 0.5, 0.5];
        const f4 = n => Math.round(n * 1000) / 10;
        const dlg = H.dialog('enq-k-rect-dlg', eyebrow, title, `<div class="enq-k-rectpad" data-k-pad><img src="${esc(mediaSrc(c.f))}" alt="" draggable="false"><span class="enq-k-rect" data-k-rect></span></div>
            <small class="muted">${esc(T('Glisse sur l’image pour entourer, ou écris les nombres (en % de l’image).'))}</small>
            <div class="form-grid enq-k-form enq-k-rectnums">${['x', 'y', 'w', 'h'].map((k, i) => `<label>${esc(T({x: 'Gauche', y: 'Haut', w: 'Largeur', h: 'Hauteur'}[k]))}<input name="${k}" data-unit="%" type="number" min="0" max="100" step="0.1" value="${f4(r[i])}"></label>`).join('')}${extra}</div>`);
        const pad = dlg.querySelector('[data-k-pad]'), box = dlg.querySelector('[data-k-rect]'), form = dlg.querySelector('form');
        const show = () => { box.setAttribute('style', pctBox(r)); ['x', 'y', 'w', 'h'].forEach((k, i) => { form.elements[k].value = f4(r[i]); }); };
        const at = ev => { const b = pad.getBoundingClientRect(); return [Math.min(1, Math.max(0, (ev.clientX - b.left) / b.width)), Math.min(1, Math.max(0, (ev.clientY - b.top) / b.height))]; };
        let s = null;
        pad.addEventListener('pointerdown', ev => { ev.preventDefault(); pad.setPointerCapture?.(ev.pointerId); s = at(ev); });
        pad.addEventListener('pointermove', ev => { if (!s) return; const p = at(ev); r = [Math.min(s[0], p[0]), Math.min(s[1], p[1]), Math.abs(p[0] - s[0]), Math.abs(p[1] - s[1])]; show(); });
        const end = () => { s = null; }; pad.addEventListener('pointerup', end); pad.addEventListener('pointercancel', end);
        ['x', 'y', 'w', 'h'].forEach((k, i) => form.elements[k].addEventListener('input', () => { const v = Number(form.elements[k].value); if (Number.isFinite(v)) { r[i] = Math.min(1, Math.max(0, v / 100)); box.setAttribute('style', pctBox(r)); } }));
        show();
        form.addEventListener('submit', ev => { ev.preventDefault(); if (r[2] < 0.005 || r[3] < 0.005) return H.fail(form.elements.w, T('Entoure une zone un peu plus grande.')); const rr = [r[0], r[1], Math.min(r[2], 1 - r[0]), Math.min(r[3], 1 - r[1])].map(n => Math.round(n * 10000) / 10000); if (ok(rr, form) !== false) dlg.close(); });
        return dlg;
    }
    /** un morceau d'une image (rectangle en fractions) : un SVG qui garde les proportions */
    const cropSvg = (c, r, label) => { const iw = Number(c.iw) || 1000, ih = Number(c.ih) || 1000, v = [r[0] * iw, r[1] * ih, Math.max(1, r[2] * iw), Math.max(1, r[3] * ih)].map(n => Math.round(n));
        return `<svg class="enq-k-crop" viewBox="${v.join(' ')}" preserveAspectRatio="xMidYMid meet" style="aspect-ratio:${v[2]}/${v[3]}" role="img" aria-label="${esc(label)}"><image href="${esc(mediaSrc(c.f))}" width="${iw}" height="${ih}"/></svg>`; };

    /* ═════════ 🛤 Parcours d'une vie ═════════ */
    const geo = s => s.lat !== null && s.lat !== undefined && s.lon !== null && s.lon !== undefined && Number.isFinite(Number(s.lat)) && Number.isFinite(Number(s.lon));
    function routeHtml(c, o, H) {
        const steps = arr(c.steps), cx = ctxOf(H), pid = Number(c.pid) || 0;
        const t = tools(o, `${!pid && Number(cx.personId) ? btn('data-enq-k-rt-me', `👤 ${esc(T('La personne de l’enquête'))}`, 'button small') : ''}${btn('data-enq-k-rt-pick', `👤 ${esc(T(pid ? 'Une autre personne' : 'Choisir une personne'))}`, pid || Number(cx.personId) ? 'button small secondary' : 'button small')}${pid ? btn('data-enq-k-rt-reload', `↻ ${esc(T('Relire dans la base'))}`) : ''}${btn('data-enq-k-rt-add', `＋ ${esc(T('Une étape à la main'))}`)}`);
        if (!steps.length) return (pid ? `<p class="enq-k-qhead">${personBtn({id: pid, n: c.pn}, o)}</p>` : '') + empty('🛤', T(pid ? 'Aucun événement daté et placé pour cette personne.' : 'Choisis une personne : ses lieux, dans l’ordre, sur la carte.')) + t;
        const pts = steps.filter(geo), many = new Set(pts.map(s => `${Number(s.lat).toFixed(3)},${Number(s.lon).toFixed(3)}`)).size;
        const map = !o.plain && pts.length && H.pinsMap ? H.pinsMap(pts.map((s, i) => ({lat: Number(s.lat), lon: Number(s.lon), name: s.pn || '', labels: [`${s.d} ${s.t}`.trim()], kind: 'step', num: i + 1})), 700, {line: many > 1}) : '';
        const list = `<ol class="enq-k-route">${steps.map(s => `<li><b>${esc(s.d || '?')}</b> ${esc(T(s.t))}${s.pn ? ` — ${Number(s.pl) > 0 && !o.plain ? `<button type="button" class="enq-link-btn" data-enq-k-open="place:${Number(s.pl)}">📍 ${esc(s.pn)}</button>` : `📍 ${esc(s.pn)}`}` : ''}${geo(s) ? '' : ` <small class="muted">${esc(T('(sans coordonnées)'))}</small>`}${o.ro || o.plain ? '' : ` ${mini(`data-enq-k-rt-del="${esc(s.id)}"`, '×', T('Retirer'))}`}</li>`).join('')}</ol>`;
        return `${pid ? `<p class="enq-k-qhead">${personBtn({id: pid, n: c.pn}, o)} <small class="muted">${esc(T('{n} étape(s)', {n: steps.length}))}</small></p>` : ''}${map}${list}${o.plain ? '' : `<small class="muted">${esc(T('Fond de carte hors ligne : rien ne part sur Internet.'))}</small>`}${t}`;
    }
    async function routeLoad(H, ref, p) {
        let r; try { r = await get('kroute', {pid: p.id}); r = r?.result || r; } catch (error) { return H.toast(error.message, 'error'); }
        if (r.hidden) return H.toast(T('Personne vivante ou fiche confidentielle : son parcours n’est pas montré.'), 'error');
        const steps = arr(r.steps).map(s => ({id: uid('s'), d: s.d, k: s.k, t: s.t, pl: Number(s.pl) || 0, pn: s.pn || '', lat: s.lat, lon: s.lon}));
        H.saveC(ref, x => { x.pid = p.id; x.pn = r.name || p.n; x.steps = steps; }, T('Parcours de {n} : {k} étape(s)', {n: r.name || p.n, k: steps.length}));
    }
    function routeStepDialog(H, ref) {
        const dlg = H.dialog('enq-k-rt-dlg', T('PARCOURS D’UNE VIE'), `🛤 ${T('Une étape')}`, `<div class="form-grid enq-k-form"><label>${esc(T('Date'))}<input name="d" maxlength="80" required placeholder="vers 1850" data-i18n-off></label><label>${esc(T('Ce qui s’est passé'))}<input name="t" maxlength="200" required></label><div class="span-2">${esc(T('Lieu'))} : <b data-k-pn>—</b> ${btn('data-k-pl', `📍 ${esc(T('Choisir…'))}`)}</div></div>`);
        let pl = null;
        dlg.querySelector('[data-k-pl]').addEventListener('click', async () => { const it = await pickOne('place', T('Un lieu de la base')); if (!it) return; pl = it; dlg.querySelector('[data-k-pn]').textContent = it.n; });
        dlg.querySelector('form').addEventListener('submit', ev => {
            ev.preventDefault(); const f = ev.target, d = f.d.value.trim(), tt = f.t.value.trim(); if (!d) return H.fail(f.d, T('Écris la date.')); if (!tt) return H.fail(f.t, T('Écris ce qui s’est passé.'));
            const r = A().readDate?.(d) || window.LCNDA_UI?.readDate?.(d), k = r && r.ok && Number.isFinite(r.k) ? r.k : null;
            dlg.close(); H.saveC(ref, x => { x.steps = [...arr(x.steps), {id: uid('s'), d, k, t: tt, pl: pl ? pl.id : 0, pn: pl ? pl.n : '', lat: null, lon: null}].sort((a, b) => (a.k ?? 9e9) - (b.k ?? 9e9)).slice(0, 100); }, T('Étape ajoutée'));
        });
    }

    /* ═════════ 🏠 Histoire d'une adresse ═════════ */
    function addrHtml(c, o, H) {
        const t = tools(o, `${btn('data-enq-k-ad-set', `✎ ${esc(T(c.q || Number(c.pl) ? 'Changer l’adresse' : 'Écrire l’adresse'))}`, c.q || Number(c.pl) ? 'button small secondary' : 'button small')}${btn('data-enq-k-ad-own', `＋ ${esc(T('Un habitant à la main'))}`)}`);
        const L = loaded(c, H), own = arr(c.own).map(x => ({y: parseInt(x.y, 10) || 0, ys: x.y, src: T('noté à la main'), who: {id: 0, n: x.who}, role: x.note, id: x.id}));
        if (L.none && !own.length) return empty('🏠', T('Écris une adresse (rue, hameau, lieu-dit) : qui y a vécu, d’après la base.')) + t;
        if (L.wait) return wait(L.wait) + t; if (L.err) return failed(L.err) + t;
        const rows = [...arr(L.r?.list).map(x => ({...x, ys: String(x.y || '')})), ...own].sort((a, b) => (a.y || 0) - (b.y || 0));
        const head = `<p class="enq-k-qhead">🏠 <b>${esc(c.q || '')}</b>${c.pn ? ` · 📍 ${esc(c.pn)}` : ''} <small class="muted">${esc(T('{n} mention(s)', {n: rows.length}))}</small></p>`;
        if (!rows.length) return head + empty('🏠', T('Personne trouvé à cette adresse dans la base.')) + t;
        return `${head}<ol class="enq-k-addr">${rows.map(x => `<li><b>${esc(x.ys || '?')}</b> ${Number(x.who?.id) > 0 ? personBtn(x.who, o) : `👤 ${esc(x.who?.n || '?')}`}${x.role ? ` <small>${esc(x.role)}</small>` : ''} <small class="muted">· ${esc(x.src)}${x.addr ? ` · ${esc(x.addr)}` : ''}</small>${x.id && !o.ro && !o.plain ? ` ${mini(`data-enq-k-ad-del="${esc(x.id)}"`, '×', T('Retirer'))}` : ''}</li>`).join('')}</ol>${t}`;
    }

    /* ═════════ 📐 Plan cadastral annoté ═════════ */
    function cadasHtml(c, o) {
        const marks = arr(c.marks);
        const t = tools(o, `${btn('data-enq-k-img-pick', `🖼 ${esc(T(c.f ? 'Une autre image' : 'Choisir le plan'))}`, c.f ? 'button small secondary' : 'button small')}${c.f ? btn('data-enq-k-cd-add', `＋ ${esc(T('Une parcelle'))}`, 'button small') : ''}${btn('data-enq-k-cd-src', `✎ ${esc(T('Source du plan'))}`)}`);
        if (!c.f) return empty('📐', T(Number(c.mid) ? 'Image privée ou introuvable.' : 'Choisis le plan (une image de la base), puis entoure les parcelles.')) + t;
        const pic = `<div class="enq-k-plan"><img src="${esc(mediaSrc(c.f))}" alt="${esc(c.title || T('Plan cadastral'))}" loading="lazy">${marks.map((m, i) => `<span class="enq-k-mark" style="${pctBox([m.x, m.y, m.w, m.h])}"><b>${esc(m.n || i + 1)}</b></span>`).join('')}</div>`;
        const list = marks.length ? `<ol class="enq-k-marks">${marks.map((m, i) => `<li><b>${esc(m.n || String(i + 1))}</b>${m.note ? ` — ${esc(m.note)}` : ''}${o.ro || o.plain ? '' : ` ${mini(`data-enq-k-cd-edit="${esc(m.id)}"`, '✎', T('Modifier'))}${mini(`data-enq-k-cd-del="${esc(m.id)}"`, '×', T('Retirer'))}`}</li>`).join('')}</ol>` : empty('📐', T('Aucune parcelle entourée.'));
        return `${pic}${c.src ? `<p class="muted"><small>📜 ${esc(c.src)}</small></p>` : ''}${list}${t}`;
    }
    function cadasMark(H, ref, mid) {
        const c = H.getC(ref); if (!c?.f) return; const m = arr(c.marks).find(x => x.id === mid) || {};
        rectDialog(H, c, {eyebrow: T('PLAN CADASTRAL'), title: `📐 ${T(mid ? 'La parcelle' : 'Une parcelle')}`, rect: mid ? [m.x, m.y, m.w, m.h] : null,
            extra: `<label>${esc(T('N° de parcelle'))}<input name="n" maxlength="40" value="${esc(m.n || '')}"></label><label class="span-2">${esc(T('Note'))}<input name="note" maxlength="400" value="${esc(m.note || '')}"></label>`,
            ok: (r, f) => { const row = {x: r[0], y: r[1], w: r[2], h: r[3], n: f.elements.n.value.trim().slice(0, 40), note: f.elements.note.value.trim().slice(0, 400)};
                H.saveC(ref, x => { x.marks = arr(x.marks); const y = x.marks.find(z => z.id === mid); if (y) Object.assign(y, row); else x.marks.push({id: uid('p'), ...row}); }, T(mid ? 'Parcelle modifiée' : 'Parcelle {n} entourée', {n: row.n || ''})); }});
    }

    /* ═════════ 🗣 Témoignage oral ═════════ */
    const canRecord = () => !!(window.MediaRecorder && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
    const mmss = s => { const n = Math.max(0, Math.round(Number(s) || 0)); return `${Math.floor(n / 60)}:${pad(n % 60)}`; };
    function oralHtml(c, o, H) {
        const qs = arr(c.qs), notes = arr(c.notes);
        const head = `<p class="enq-k-qhead">🗣 <b>${esc(c.who || T('Qui témoigne ?'))}</b>${c.d ? ` · ${esc(dateFr(c.d))}` : ''}${o.ro || o.plain ? '' : ` ${mini('data-enq-k-or-who', '✎', T('Qui, et quand'))}`}</p>`;
        const qHtml = `<h4 class="enq-k-h4">${esc(T('Les questions'))}</h4>${qs.length ? `<ul class="enq-k-qs">${qs.map(q => `<li class="${q.done ? 'is-done' : ''}">${o.ro || o.plain ? `<span aria-hidden="true">${q.done ? '☑' : '☐'}</span>` : `<input type="checkbox" data-enq-k-or-q="${esc(q.id)}"${q.done ? ' checked' : ''} aria-label="${esc(q.q)}">`} ${esc(q.q)}${o.ro || o.plain ? '' : ` ${mini(`data-enq-k-or-qdel="${esc(q.id)}"`, '×', T('Retirer'))}`}</li>`).join('')}</ul>` : empty('❓', T('Aucune question préparée.'))}${o.ro || o.plain ? '' : `<form class="enq-k-inlineform" data-enq-k-or-qadd><input name="q" maxlength="300" placeholder="${esc(T('Une question à poser, puis Entrée'))}" aria-label="${esc(T('Une question'))}"><button type="submit" class="button small">＋</button></form>`}`;
        const rec = o.ro || o.plain ? '' : canRecord() ? `<div class="enq-k-tools">${btn('data-enq-k-or-rec', `● ${esc(T('Enregistrer'))}`, 'button small enq-k-recb')}<small class="muted" data-enq-k-rec-t aria-live="polite"></small></div>` : `<p class="muted"><small>${esc(T('Ce navigateur ne sait pas enregistrer le son.'))}</small></p>`;
        const nHtml = `<h4 class="enq-k-h4">${esc(T('Les enregistrements'))}</h4>${notes.length ? `<ul class="enq-k-voice">${notes.map(n => `<li><span class="enq-k-vh">🎙 <b>${esc(n.cap || T('Enregistrement du {d}', {d: dateFr(n.at)}))}</b> <small class="muted">${esc(mmss(n.dur))}</small>${o.ro || o.plain ? '' : `<span class="enq-k-acts">${mini(`data-enq-k-or-cap="${esc(n.id)}"`, '✎', T('Légende'))}${mini(`data-enq-k-or-ndel="${esc(n.id)}"`, '×', T('Retirer'))}</span>`}</span>${o.plain ? '' : `<audio controls preload="none" src="${esc(mediaSrc(n.f))}"></audio>`}</li>`).join('')}</ul>` : empty('🎙', T('Aucun enregistrement.'))}${rec}`;
        const tx = `<h4 class="enq-k-h4">${esc(T('La transcription'))}</h4>${String(c.tx || '').trim() ? `<div class="enq-k-tx2">${H.rich ? H.rich(c.tx) : esc(c.tx)}</div>` : empty('✍️', T('Rien de transcrit.'))}${tools(o, btn('data-enq-k-or-tx', `✎ ${esc(T('Transcrire'))}`))}`;
        return head + qHtml + nHtml + tx;
    }
    let rec = null;
    async function oralRec(H, ref, page) {
        if (rec) { rec.mr.stop(); return; }
        let stream; try { stream = await navigator.mediaDevices.getUserMedia({audio: true}); } catch (error) { return H.toast(T('Enregistrement refusé ou impossible : {e}', {e: error.message || ''}), 'error'); }
        const types = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/webm', 'audio/mp4'], type = types.find(x => MediaRecorder.isTypeSupported?.(x)) || '';
        const mr = new MediaRecorder(stream, {...(type ? {mimeType: type} : {}), audioBitsPerSecond: 32000});
        rec = {mr, chunks: [], t0: Date.now(), ref, stream};
        const q = sel => page.querySelector(`[data-enq-cbody="${CSS.escape(ref)}"] ${sel}`);
        rec.timer = setInterval(() => { const s = (Date.now() - rec.t0) / 1000; const l = q('[data-enq-k-rec-t]'); if (l) l.textContent = `● ${mmss(s)} / 10:00`; if (s >= 600) mr.stop(); }, 500);
        const b = q('[data-enq-k-or-rec]'); if (b) { b.textContent = `■ ${T('Arrêter')}`; b.classList.add('is-on'); }
        mr.addEventListener('dataavailable', e => { if (e.data && e.data.size) rec?.chunks.push(e.data); });
        mr.addEventListener('stop', async () => {
            const r = rec; rec = null; clearInterval(r.timer); r.stream.getTracks().forEach(x => x.stop());
            const blob = new Blob(r.chunks, {type: mr.mimeType || type || 'audio/webm'}), dur = Math.round((Date.now() - r.t0) / 1000);
            if (!blob.size) return H.toast(T('Rien d’enregistré.'), 'error');
            if (blob.size > 4e6) return H.toast(T('Enregistrement trop long (4 Mo au plus) : fais-en plusieurs.'), 'error');
            const data = await new Promise(res => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(',')[1] || ''); fr.readAsDataURL(blob); });
            let out; try { out = await post('perso_audio', {investigation_id: H.invId?.() || 0, sheet_id: H.sheetId?.() || 0, mime: blob.type, data}); } catch (error) { return H.toast(error.message, 'error'); }
            H.saveC(r.ref, x => { x.notes = [...arr(x.notes), {id: uid('a'), f: out.f, dur, at: today(), cap: ''}].slice(0, 20); }, T('Enregistrement gardé ({d})', {d: mmss(dur)}));
        });
        mr.start(1000);
    }

    /* ═════════ 📸 Photo à dater ═════════ */
    const PG = () => ext.enquetePhotoGuidesData || null;
    const PSTEPS = [['support', '🖼', 'Le support'], ['gens', '👗', 'Les habits et les gens'], ['objets', '🚲', 'Les objets'], ['lieu', '🏘', 'Le lieu'], ['texte', '🔤', 'Ce qui est écrit']];
    /** la fourchette des indices : le plus tard des « pas avant », le plus tôt des « pas après » */
    const photoRange = clues => { const f = arr(clues).map(x => Number(x.from) || 0).filter(Boolean), t = arr(clues).map(x => Number(x.to) || 0).filter(Boolean); return {from: f.length ? Math.max(...f) : 0, to: t.length ? Math.min(...t) : 0}; };
    function photodHtml(c, o, H) {
        const clues = arr(c.clues), r = photoRange(clues);
        const t = tools(o, `${btn('data-enq-k-img-pick', `🖼 ${esc(T(c.f ? 'Une autre photo' : 'Choisir la photo'))}`, c.f ? 'button small secondary' : 'button small')}${btn('data-enq-k-pd-add', `＋ ${esc(T('Un indice'))}`, 'button small')}${btn('data-enq-k-pd-own', `＋ ${esc(T('Un indice à moi'))}`)}${btn('data-enq-k-pd-note', `✎ ${esc(T('Note'))}`)}`);
        const pic = c.f ? `<figure class="enq-k-pdpic"><img src="${esc(mediaSrc(c.f))}" alt="${esc(c.title || T('Photo à dater'))}" loading="lazy"></figure>` : Number(c.mid) ? empty('🖼', T('Image privée ou introuvable.')) : '';
        const verdict = r.from && r.to && r.from > r.to ? `<p class="enq-k-warn">❗ ${esc(T('Les indices se contredisent : pas avant {a}, mais pas après {b}.', {a: r.from, b: r.to}))}</p>`
            : r.from || r.to ? `<p class="enq-k-okline">📅 <b>${esc(r.from && r.to ? T('Entre {a} et {b}', {a: r.from, b: r.to}) : r.from ? T('Pas avant {a}', {a: r.from}) : T('Pas après {b}', {b: r.to}))}</b></p>` : '';
        const list = clues.length ? `<ul class="enq-k-clues">${clues.map(x => `<li>🔎 ${esc(x.n)}${x.from || x.to ? ` <span class="ui-badge">${esc([x.from ? T('pas avant {a}', {a: x.from}) : '', x.to ? T('pas après {b}', {b: x.to}) : ''].filter(Boolean).join(', '))}</span>` : ''} ${srcLink(H, x.url, 'Wikipédia', o)}${o.ro || o.plain ? '' : ` ${mini(`data-enq-k-pd-del="${esc(x.id)}"`, '×', T('Retirer'))}`}</li>`).join('')}</ul>` : empty('📸', T('Aucun indice : « ＋ Un indice » propose ceux de l’aide à dater les photos.'));
        return `${pic}${verdict}${list}${c.note ? `<p class="enq-k-note">📝 ${esc(c.note)}</p>` : ''}${t}`;
    }
    function photoClueDialog(H, ref) {
        const D = PG(); if (!D?.DATA) return H.toast(T('L’aide à dater les photos n’est pas chargée.'), 'error');
        const c = H.getC(ref), have = new Set(arr(c?.clues).map(x => x.n));
        const grp = PSTEPS.map(([k, ic, n]) => { const g = arr(D.DATA[k]?.groups); if (!g.length) return '';
            return `<details class="enq-k-pdg"><summary>${ic} ${esc(T(n))}</summary>${g.map((gr, gi) => `<fieldset><legend>${esc(gr.icon || '')} ${esc(T(gr.n))}</legend>${arr(gr.items).map((it, ii) => `<label class="checkbox-line"><input type="checkbox" name="c" value="${esc(`${k}:${gi}:${ii}`)}"${have.has(it.n) ? ' checked disabled' : ''}> ${esc(T(it.n))}${it.from || it.to ? ` <small class="muted">${esc([it.from ? T('pas avant {a}', {a: it.from}) : '', it.to ? T('pas après {b}', {b: it.to}) : ''].filter(Boolean).join(', '))}</small>` : ''}</label>`).join('')}</fieldset>`).join('')}</details>`; }).join('');
        const dlg = H.dialog('enq-k-pd-dlg', T('PHOTO À DATER'), `📸 ${T('Les indices vus sur la photo')}`, `${grp}<small class="muted">${esc(T('Les indices et leurs années viennent de l’aide à dater les photos (Enquête photo), chacun avec sa page.'))}</small>`, {okLabel: T('Ajouter')});
        dlg.querySelector('form').addEventListener('submit', ev => {
            ev.preventDefault(); const picked = [...ev.target.querySelectorAll('input[name=c]:checked:not([disabled])')].map(x => x.value.split(':')); dlg.close(); if (!picked.length) return;
            const add = picked.map(([k, gi, ii]) => { const gr = D.DATA[k].groups[Number(gi)], it = gr.items[Number(ii)]; return {id: uid('c'), g: k, n: it.n, from: Number(it.from) || 0, to: Number(it.to) || 0, url: it.w ? D.URL.w(it.w) : gr.main ? D.URL.w(gr.main) : ''}; });
            H.saveC(ref, x => { x.clues = [...arr(x.clues), ...add].slice(0, 30); }, T('{n} indice(s) ajouté(s)', {n: add.length}));
        });
    }
    function photoOwnDialog(H, ref) {
        const dlg = H.dialog('enq-k-pd-dlg', T('PHOTO À DATER'), `📸 ${T('Un indice à moi')}`, `<div class="form-grid enq-k-form"><label class="span-2">${esc(T('Ce que je vois'))}<input name="n" maxlength="160" required></label><label>${esc(T('Pas avant (année)'))}<input name="from" type="number" min="1800" max="2100"></label><label>${esc(T('Pas après (année)'))}<input name="to" type="number" min="1800" max="2100"></label><label class="span-2">${esc(T('Source (lien)'))}<input name="url" type="url" maxlength="2000" placeholder="https://"></label></div>`);
        dlg.querySelector('form').addEventListener('submit', ev => {
            ev.preventDefault(); const f = ev.target, n = f.n.value.trim(); if (!n) return H.fail(f.n, T('Écris l’indice.'));
            const u = f.url.value.trim(); if (u && !/^https?:\/\/\S+$/i.test(u)) return H.fail(f.url, T('Une adresse qui commence par https://'));
            dlg.close(); H.saveC(ref, x => { x.clues = [...arr(x.clues), {id: uid('c'), g: 'own', n, from: Number(f.from.value) || 0, to: Number(f.to.value) || 0, url: H.cleanUrl ? H.cleanUrl(u) : u}].slice(0, 30); }, T('Indice ajouté'));
        });
    }

    /* ═════════ 🔤 Mots illisibles ═════════ */
    function illegHtml(c, o) {
        const words = arr(c.words);
        const t = tools(o, `${btn('data-enq-k-img-pick', `🖼 ${esc(T(c.f ? 'Une autre image' : 'Choisir l’image de l’acte'))}`, c.f ? 'button small secondary' : 'button small')}${c.f ? btn('data-enq-k-il-add', `＋ ${esc(T('Un mot difficile'))}`, 'button small') : ''}${words.length ? btn('data-enq-k-il-print', `🖨 ${esc(T('La feuille à imprimer'))}`) : ''}`);
        if (!c.f) return empty('🔤', T(Number(c.mid) ? 'Image privée ou introuvable.' : 'Choisis l’image de l’acte, puis découpe les mots difficiles.')) + t;
        if (!words.length) return empty('🔤', T('Aucun mot découpé.')) + t;
        return `<ol class="enq-k-words">${words.map((w, i) => `<li><div class="enq-k-wcrop">${w.crop ? cropSvg(c, w.crop, T('Mot {n}', {n: i + 1})) : ''}</div><div class="enq-k-wr">${arr(w.r).length ? `<ul class="enq-k-reads">${arr(w.r).map((r, j) => `<li class="${Number(w.pick) === j ? 'is-pick' : ''}">${o.ro || o.plain ? (Number(w.pick) === j ? '✅ ' : '◻ ') : `<button type="button" class="enq-k-readb" data-enq-k-il-pick="${esc(w.id)}:${j}" aria-pressed="${Number(w.pick) === j}" title="${esc(T('Garder cette lecture'))}">${Number(w.pick) === j ? '✅' : '◻'}</button> `}${esc(r)}</li>`).join('')}</ul>` : `${window.LCNDA_APP.empty(T('Aucune lecture proposée.'))}`}${w.note ? `<small>📝 ${esc(w.note)}</small>` : ''}${o.ro || o.plain ? '' : `<span class="enq-k-acts">${mini(`data-enq-k-il-read="${esc(w.id)}"`, '＋', T('Une lecture possible'))}${mini(`data-enq-k-il-edit="${esc(w.id)}"`, '✂', T('Redécouper'))}${mini(`data-enq-k-il-note="${esc(w.id)}"`, '✎', T('Note'))}${mini(`data-enq-k-il-del="${esc(w.id)}"`, '×', T('Retirer'))}</span>`}</div></li>`).join('')}</ol>${t}`;
    }
    function illegCrop(H, ref, wid) {
        const c = H.getC(ref); if (!c?.f) return; const w = arr(c.words).find(x => x.id === wid);
        rectDialog(H, c, {eyebrow: T('MOTS ILLISIBLES'), title: `🔤 ${T('Découper le mot')}`, rect: w?.crop || null, extra: wid ? '' : `<label class="span-2">${esc(T('Ce que tu crois lire'))}<input name="r" maxlength="80"></label>`,
            ok: (r, f) => { const first = wid ? '' : f.elements.r.value.trim().slice(0, 80);
                H.saveC(ref, x => { x.words = arr(x.words); const y = x.words.find(z => z.id === wid); if (y) y.crop = r; else x.words.push({id: uid('w'), crop: r, r: first ? [first] : [], pick: first ? 0 : -1, note: ''}); }, T(wid ? 'Mot redécoupé' : 'Mot découpé')); }});
    }
    function illegPrint(c, H) {
        const words = arr(c.words), abs = u => new URL(u, location.href).href;
        const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${esc(c.title || T('Mots illisibles'))}</title><style>body{font-family:Georgia,serif;margin:0;color:#111}ol{padding-left:18pt}li{break-inside:avoid;margin:0 0 12pt}svg{display:block;max-width:100%;max-height:40mm;border:1px solid #333}.lines span{display:inline-block;width:45%;border-bottom:1px solid #999;margin:8pt 8pt 0 0}</style></head><body>
            <h1>🔤 ${esc(c.title || T('Mots illisibles'))}</h1><p>${esc(T('Pour chaque mot : coche la bonne lecture, ou écris la tienne.'))}</p><ol>${words.map((w, i) => `<li>${w.crop ? cropSvg({...c, f: c.f}, w.crop, T('Mot {n}', {n: i + 1})).replace(`href="${esc(mediaSrc(c.f))}"`, `href="${esc(abs(mediaSrc(c.f)))}"`) : ''}<p>${arr(w.r).map(r => `☐ ${esc(r)}`).join(' &nbsp; ')}</p><p class="lines"><span>&nbsp;</span><span>&nbsp;</span></p></li>`).join('')}</ol></body></html>`;
        const UIx = window.LCNDA_UI;
        if (UIx?.openPrintDialog) return UIx.openPrintDialog({title: c.title || T('Mots illisibles'), key: 'mots-illisibles', zone: T('Mots illisibles'), margin: 12, options: [], html: () => html});
        const w = window.open('', '_blank'); if (!w) return H.toast(T('La fenêtre d’impression est bloquée.'), 'error'); w.document.write(html); w.document.close(); w.print(); // secours (sans LCNDA_UI)
    }

    /* ═════════ 📚 Bibliographie ═════════ */
    const BIB_TY = [['book', '📕', 'Livre'], ['article', '📰', 'Article'], ['web', '🌐', 'Page web']];
    /** une référence écrite proprement : AUTEUR, Titre, lieu, éditeur, année, pages (le lien à part) */
    function bibText(r) {
        const au = String(r.a || '').trim(), A1 = au ? au.replace(/^([^,]+)(,.*)?$/, (m, n, rest) => n.toUpperCase() + (rest || '')) : '';
        const p = r.p ? (/^\d/.test(r.p) ? `p. ${r.p}` : r.p) : '';
        if (r.ty === 'article') return [A1, `« ${r.t} »`, r.in ? `${r.in}` : '', r.y, p].filter(Boolean).join(', ') + '.';
        if (r.ty === 'web') return [A1, `« ${r.t} »`, r.in || r.pub, r.y].filter(Boolean).join(', ') + '.';
        return [A1, r.t, r.place, r.pub, r.y, p].filter(Boolean).join(', ') + '.';
    }
    function biblioHtml(c, o, H) {
        const refs = arr(c.refs).slice().sort((a, b) => String(a.a || a.t).localeCompare(String(b.a || b.t), 'fr'));
        const t = tools(o, `${btn('data-enq-k-bi-add=""', `＋ ${esc(T('Une référence'))}`, 'button small')}${btn('data-enq-k-bi-src', `＋ 📚 ${esc(T('Une source de la base'))}`)}${refs.length ? btn('data-enq-k-bi-copy', `📋 ${esc(T('Copier la liste'))}`) : ''}`);
        if (!refs.length) return empty('📚', T('Aucune référence : livres, articles, pages web lus pour cette recherche.')) + t;
        return `<ul class="enq-k-bib">${refs.map(r => { const ty = BIB_TY.find(x => x[0] === r.ty) || BIB_TY[0];
            return `<li><span aria-hidden="true">${ty[1]}</span> <span class="enq-k-bibt">${esc(bibText(r)).replace(esc(r.t), () => r.ty === 'book' ? `<i>${esc(r.t)}</i>` : esc(r.t))}</span>${r.url ? ` ${srcLink(H, r.url, '', o)}` : ''}${Number(r.sid) > 0 && !o.plain ? ` <button type="button" class="enq-link-btn" data-enq-k-open="source:${Number(r.sid)}">📚</button>` : ''}${o.ro || o.plain ? '' : `<span class="enq-k-acts">${mini(`data-enq-k-bi-add="${esc(r.id)}"`, '✎', T('Modifier'))}${mini(`data-enq-k-bi-del="${esc(r.id)}"`, '×', T('Retirer'))}</span>`}</li>`; }).join('')}</ul>${t}`;
    }
    function bibDialog(H, ref, rid, pre = {}) {
        const r = {...(arr(H.getC(ref)?.refs).find(x => x.id === rid) || {ty: 'book'}), ...pre};
        const dlg = H.dialog('enq-k-bi-dlg', T('BIBLIOGRAPHIE'), `📚 ${T(rid ? 'Modifier la référence' : 'Une référence')}`, `<div class="form-grid enq-k-form">
            <label>${esc(T('Sorte'))}<select name="ty">${BIB_TY.map(x => `<option value="${x[0]}"${x[0] === r.ty ? ' selected' : ''}>${x[1]} ${esc(T(x[2]))}</option>`).join('')}</select></label>
            <label>${esc(T('Auteur (NOM, Prénom)'))}<input name="a" maxlength="200" value="${esc(r.a || '')}"></label>
            <label class="span-2">${esc(T('Titre'))}<input name="t" maxlength="300" value="${esc(r.t || '')}" required></label>
            <label>${esc(T('Dans (revue, site)'))}<input name="in" maxlength="200" value="${esc(r.in || '')}"></label><label>${esc(T('Éditeur'))}<input name="pub" maxlength="200" value="${esc(r.pub || '')}"></label>
            <label>${esc(T('Lieu d’édition'))}<input name="place" maxlength="120" value="${esc(r.place || '')}"></label><label>${esc(T('Année'))}<input name="y" maxlength="20" value="${esc(r.y || '')}"></label>
            <label>${esc(T('Pages'))}<input name="p" maxlength="40" value="${esc(r.p || '')}"></label><label>${esc(T('Adresse (lien)'))}<input name="url" type="url" maxlength="2000" value="${esc(r.url || '')}" placeholder="https://"></label></div>`);
        dlg.querySelector('form').addEventListener('submit', ev => {
            ev.preventDefault(); const f = ev.target, v = k => f.elements[k].value.trim(); if (!v('t')) return H.fail(f.elements.t, T('Écris le titre.'));
            if (v('url') && !/^https?:\/\/\S+$/i.test(v('url'))) return H.fail(f.elements.url, T('Une adresse qui commence par https://'));
            const row = {ty: v('ty'), a: v('a'), t: v('t'), in: v('in'), pub: v('pub'), place: v('place'), y: v('y'), p: v('p'), url: H.cleanUrl ? H.cleanUrl(v('url')) : v('url'), sid: Number(r.sid) || 0};
            dlg.close(); H.saveC(ref, x => { x.refs = arr(x.refs); const y = x.refs.find(z => z.id === rid); if (y) Object.assign(y, row); else x.refs.push({id: uid('b'), ...row}); }, T(rid ? 'Référence modifiée' : 'Référence ajoutée'));
        });
    }

    /* ═════════ 🌐 Où chercher pour ce lieu ═════════ */
    const WH_ST = [['todo', '⬜', 'À voir'], ['done', '👀', 'Vu'], ['none', '🚫', 'Rien trouvé'], ['found', '✅', 'Trouvé']];
    function where2Html(c, o, H) {
        const t = tools(o, btn('data-enq-k-wh-place', `📍 ${esc(T(Number(c.pl) ? 'Un autre lieu' : 'Choisir le lieu'))}`, Number(c.pl) ? 'button small secondary' : 'button small'));
        const L = loaded(c, H); if (L.none) return empty('🌐', T('Choisis un lieu : où chercher ses registres, en ligne et sur place.')) + t;
        if (L.wait) return wait(L.wait) + t; if (L.err) return failed(L.err) + t;
        const r = L.r, list = arr(r.list), st = obj(c.st); if (!r.place) return empty('🌐', T('Ce lieu n’est pas dans la base.')) + t;
        return `<p class="enq-k-qhead">📍 <b>${esc(r.place.name)}</b>${r.place.dept ? ` <small class="muted">(${esc(r.place.dept)})</small>` : ''}</p><ul class="enq-k-where">${list.map(x => { const s = WH_ST.find(y => y[0] === (st[x.k] || 'todo')) || WH_ST[0];
            const ctl = o.ro || o.plain ? `<span class="enq-k-st is-${s[0]}">${s[1]} ${esc(T(s[2]))}</span>` : `<select data-enq-k-wh-st="${esc(x.k)}" aria-label="${esc(T('État'))}">${WH_ST.map(y => `<option value="${y[0]}"${y[0] === s[0] ? ' selected' : ''}>${y[1]} ${esc(T(y[2]))}</option>`).join('')}</select>`;
            return `<li class="is-${s[0]}"><span>${esc(x.ico)} <b>${esc(T(x.n))}</b>${x.what ? `<br><small>${esc(T(x.what))}</small>` : ''} ${srcLink(H, x.url, x.src || T('site'), o)}</span>${ctl}</li>`; }).join('')}</ul>${t}`;
    }

    /* ═════════ 🧠 Carte mentale ═════════ */
    const MW = 1000, MH = 600, MCOL = ['', '#ffd43b', '#74c0fc', '#8ce99a', '#ffa8a8', '#d0bfff'];
    const nodeW = n => Math.min(240, Math.max(70, 18 + String(n.t || '').length * 7.4));
    function mindSvg(c, o) {
        const nodes = arr(c.nodes), by = Object.fromEntries(nodes.map(n => [n.id, n]));
        const mk = `<defs><marker id="enq-k-arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="currentColor"/></marker></defs>`;
        const lines = arr(c.arrows).map(a => { const p = by[a.a], q = by[a.b]; if (!p || !q) return ''; const x1 = p.x, y1 = p.y, x2 = q.x, y2 = q.y, dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1, cut = Math.min(L / 2, Math.abs(dx) / L * nodeW(q) / 2 + Math.abs(dy) / L * 20 + 4);
            const ex = x2 - dx / L * cut, ey = y2 - dy / L * cut;
            return `<g class="enq-k-mar"><line x1="${x1}" y1="${y1}" x2="${Math.round(ex)}" y2="${Math.round(ey)}" marker-end="url(#enq-k-arr)"/>${a.t ? `<text x="${Math.round((x1 + ex) / 2)}" y="${Math.round((y1 + ey) / 2) - 6}" text-anchor="middle">${esc(a.t)}</text>` : ''}</g>`; }).join('');
        const boxes = nodes.map(n => { const w = nodeW(n); return `<g class="enq-k-mn" data-enq-k-mn="${esc(n.id)}" transform="translate(${n.x} ${n.y})"${o.ro || o.plain ? '' : ` tabindex="0" role="button" aria-label="${esc(T('Bulle « {t} » : flèches pour déplacer', {t: n.t}))}"`}><rect x="${-w / 2}" y="-20" width="${w}" height="40" ${n.c ? `style="fill:${esc(n.c)}"` : ''}/><text x="0" y="5" text-anchor="middle">${esc(n.t)}</text></g>`; }).join('');
        return `<svg class="enq-k-mind" viewBox="0 0 ${MW} ${MH}" role="img" aria-label="${esc(c.title || T('Carte mentale'))}">${mk}${lines}${boxes}</svg>`;
    }
    function mindHtml(c, o) {
        const nodes = arr(c.nodes), arrows = arr(c.arrows), by = Object.fromEntries(nodes.map(n => [n.id, n]));
        const t = tools(o, `${btn('data-enq-k-mm-add', `＋ ${esc(T('Une bulle'))}`, 'button small')}${nodes.length > 1 ? btn('data-enq-k-mm-arrow', `→ ${esc(T('Une flèche'))}`) : ''}`);
        if (!nodes.length) return empty('🧠', T('Aucune bulle : « ＋ Une bulle », puis glisse-les et relie-les.')) + t;
        const list = o.plain ? `<ul class="enq-k-mlist">${nodes.map(n => `<li>${esc(n.t)}${arrows.filter(a => a.a === n.id).map(a => ` → ${esc(by[a.b]?.t || '')}${a.t ? ` (${esc(a.t)})` : ''}`).join('')}</li>`).join('')}</ul>`
            : `<details class="enq-k-mlist"><summary>${esc(T('Les bulles et les flèches ({n})', {n: nodes.length + arrows.length}))}</summary><ul>${nodes.map(n => `<li>💭 ${esc(n.t)}${o.ro ? '' : `<span class="enq-k-acts">${mini(`data-enq-k-mm-edit="${esc(n.id)}"`, '✎', T('Modifier'))}${mini(`data-enq-k-mm-del="${esc(n.id)}"`, '×', T('Retirer'))}</span>`}</li>`).join('')}${arrows.map(a => `<li>➜ ${esc(by[a.a]?.t || '')} → ${esc(by[a.b]?.t || '')}${a.t ? ` <small>(${esc(a.t)})</small>` : ''}${o.ro ? '' : `<span class="enq-k-acts">${mini(`data-enq-k-mm-adel="${esc(a.id)}"`, '×', T('Retirer'))}</span>`}</li>`).join('')}</ul></details>`;
        return `<div class="enq-k-mindbox">${mindSvg(c, o)}</div>${o.ro || o.plain ? '' : `<small class="muted">${esc(T('Glisse une bulle ; au clavier : Tab jusqu’à elle, puis les flèches (Maj : plus loin).'))}</small>`}${list}${t}`;
    }
    function mindNodeDialog(H, ref, nid) {
        const n = arr(H.getC(ref)?.nodes).find(x => x.id === nid) || {};
        const dlg = H.dialog('enq-k-mm-dlg', T('CARTE MENTALE'), `🧠 ${T(nid ? 'La bulle' : 'Une bulle')}`, `<div class="form-grid enq-k-form"><label class="span-2">${esc(T('Texte'))}<input name="t" maxlength="120" value="${esc(n.t || '')}" required></label><fieldset class="span-2"><legend>${esc(T('Couleur'))}</legend>${MCOL.map(col => `<label class="enq-k-swatch"><input type="radio" name="c" value="${col}"${(n.c || '') === col ? ' checked' : ''}> <span style="${col ? `background:${col}` : ''}">${col ? '' : esc(T('aucune'))}</span></label>`).join('')}</fieldset></div>`);
        dlg.querySelector('form').addEventListener('submit', ev => {
            ev.preventDefault(); const f = ev.target, tt = f.t.value.trim(); if (!tt) return H.fail(f.t, T('Écris le texte.')); const col = f.querySelector('[name=c]:checked')?.value || '';
            dlg.close(); H.saveC(ref, x => { x.nodes = arr(x.nodes); const y = x.nodes.find(z => z.id === nid); if (y) { y.t = tt; y.c = col; } else { const k = x.nodes.length; x.nodes.push({id: uid('n'), t: tt, c: col, x: 140 + (k * 190) % 760, y: 70 + Math.floor(k / 4) * 110 % 480}); } }, T(nid ? 'Bulle modifiée' : 'Bulle « {t} » ajoutée', {t: tt}));
        });
    }
    function mindArrowDialog(H, ref) {
        const nodes = arr(H.getC(ref)?.nodes), opt = nodes.map(n => `<option value="${esc(n.id)}">${esc(n.t)}</option>`).join('');
        const dlg = H.dialog('enq-k-mm-dlg', T('CARTE MENTALE'), `→ ${T('Une flèche')}`, `<div class="form-grid enq-k-form"><label>${esc(T('De'))}<select name="a">${opt}</select></label><label>${esc(T('Vers'))}<select name="b">${opt}</select></label><label class="span-2">${esc(T('Ce qu’elle dit (facultatif)'))}<input name="t" maxlength="60" placeholder="${esc(T('donc, mais, parce que…'))}"></label></div>`);
        if (nodes[1]) dlg.querySelector('[name=b]').value = nodes[1].id;
        dlg.querySelector('form').addEventListener('submit', ev => {
            ev.preventDefault(); const f = ev.target; if (f.a.value === f.b.value) return H.fail(f.b, T('Deux bulles différentes.'));
            dlg.close(); H.saveC(ref, x => { x.arrows = [...arr(x.arrows), {id: uid('f'), a: f.a.value, b: f.b.value, t: f.t.value.trim().slice(0, 60)}].slice(0, 160); }, T('Flèche ajoutée'));
        });
    }

    /* ═════════ 🗂 Sommaire ═════════ */
    function tocHtml(c, o, H) {
        const all = arr(H.toc?.()).filter(x => x.id !== c.id && x.kind !== 'toc'), list = c.only ? all.filter(x => Number(x.lvl) === 1).map(x => ({...x, label: x.t || x.label})) : all; // 🔖 seulement les intertitres (heritage-blocs-fiches-3.js)
        const t = tools(o, `<label class="checkbox-line enq-k-inline"><input type="checkbox" data-enq-k-toc-num${c.num !== false ? ' checked' : ''}> ${esc(T('Numéroter'))}</label><label class="checkbox-line enq-k-inline"><input type="checkbox" data-enq-k-toc-only${c.only ? ' checked' : ''}> ${esc(T('Seulement les intertitres'))}</label>`);
        if (!list.length) return empty('🗂', T(c.only && all.length ? 'La page n’a pas encore d’intertitre.' : 'La page n’a pas encore d’autre bloc.')) + t;
        const tag = c.num !== false ? 'ol' : 'ul';
        return `<${tag} class="enq-k-toc">${list.map(x => `<li class="lvl-${Number(x.lvl) || 2}">${o.plain || !x.sel ? esc(x.label) : `<button type="button" class="enq-link-btn" data-enq-k-toc-go="${esc(x.sel)}">${esc(x.label)}</button>`}</li>`).join('')}</${tag}>${t}`;
    }

    /* ═════════ 📊 Niveau de confiance par fait ═════════ */
    function confHtml(c, o, H) {
        const t = tools(o, btn('data-enq-k-cf-pick', `👤 ${esc(T('Une autre personne'))}`));
        const L = loaded(c, H); if (L.none) return empty('📊', T('Choisis une personne.')) + t;
        if (L.wait) return wait(L.wait) + t; if (L.err) return failed(L.err) + t;
        const r = L.r, facts = arr(r.facts); if (!r.person) return empty('📊', T('Fiche introuvable.')) + t;
        const one = facts.filter(f => Number(f.n) === 1).length, none = facts.filter(f => !Number(f.n)).length;
        const lvl = n => (n >= 2 ? ['ok', '🟢', T('{n} sources', {n})] : n === 1 ? ['one', '🔴', T('une seule source')] : ['zero', '⚪', T('aucune source')]);
        return `<p class="enq-k-qhead">${personBtn({id: r.person.id, n: r.person.name}, o)} <small class="muted">${esc(T('{n} fait(s) · {a} avec une seule source · {z} sans source', {n: facts.length, a: one, z: none}))}</small></p>
            ${facts.length ? `<div class="enq-k-scroll"><table class="enq-k-table enq-k-conf"><thead><tr><th>${esc(T('Fait', {ctx: 'fact'}))}</th><th>${esc(T('Date'))}</th><th>${esc(T('Lieu'))}</th><th>${esc(T('Sources'))}</th></tr></thead><tbody>${facts.map(f => { const l = lvl(Number(f.n));
                return `<tr class="is-${l[0]}"><td>${esc(T(f.label))}</td><td>${esc(f.date)}</td><td>${esc(f.place)}</td><td><span class="enq-k-conf-b is-${l[0]}">${l[1]} ${esc(l[2])}</span>${arr(f.srcs).length ? `<br><small>${arr(f.srcs).map(s => (o.plain ? esc(s.title) : `<button type="button" class="enq-link-btn" data-enq-k-open="source:${Number(s.id)}">📚 ${esc(s.title)}</button>`)).join(' · ')}</small>` : ''}</td></tr>`; }).join('')}</tbody></table></div>` : empty('📊', T('Aucun fait noté.'))}${t}`;
    }

    /* ═════════ 🔁 Ce qui a changé ═════════ */
    const ACT = {create: '＋', update: '✎', delete: '×', merge: '⇄'};
    function changesHtml(c, o, H) {
        const t = o.ro || o.plain ? '' : `<form class="enq-k-inlineform" data-enq-k-ch-since><label>${esc(T('Depuis le'))} <input type="date" name="d" value="${esc(c.since || '')}"></label><button type="submit" class="button small secondary">${esc(T('Voir'))}</button></form>`;
        const L = loaded(c, H); if (L.none) return empty('🔁', T('Aucune personne reliée.')) + t;
        if (L.wait) return wait(L.wait) + t; if (L.err) return failed(L.err) + t;
        const r = L.r, list = arr(r.list);
        const head = `<p class="muted"><small>${esc(r.since ? T('Depuis le {d}, pour {n} personne(s)', {d: dateFr(r.since), n: r.people || 0}) : T('Pour {n} personne(s)', {n: r.people || 0}))}</small></p>`;
        if (!list.length) return head + empty('🔁', T('Rien n’a changé.')) + t;
        return `${head}<ol class="enq-k-chg">${list.map(x => `<li><small class="muted">${esc(dateFr(x.at))}</small> <span aria-hidden="true">${ACT[x.action] || '•'}</span> ${esc(x.summary)} <small class="muted">(${esc(T(x.what === 'event' ? 'événement' : 'fiche'))})</small></li>`).join('')}</ol>${t}`;
    }

    /* ═════════ 📆 Calendrier de l'enquête ═════════ */
    const calMonth = new Map();
    /** les choses datées de l'enquête : [{d: 'AAAA-MM-JJ', ic, t}] */
    function calEvents(c, cx) {
        const out = [], push = (d, ic, t) => { const x = ymd(d); if (x) out.push({d: x, ic, t}); };
        arr(cx.items).forEach(i => { push(window.LCNDA_I18N.jourIci(i.created_at), '📌', T('Piste : {t}', {t: i.title})); const f = obj(cx.fields?.(i.id)); push(f.asked, '📤', T('Demande : {t}', {t: i.title})); if (!f.answered) push(f.due, '⏰', T('Réponse attendue : {t}', {t: i.title})); });
        arr(cx.neg).forEach(n => push(n.searched_on, '🚫', T('Recherche sans résultat : {t}', {t: [n.repository, n.cote].filter(Boolean).join(' ')})));
        arr(cx.custom).forEach(b => { if (b.kind === 'sched') arr(b.tasks).forEach(x => push(x.d, x.done ? '✅' : '📅', x.t)); if (b.kind === 'mail') arr(b.mails).forEach(m => { push(m.d, '✉️', T('Courrier : {t}', {t: [m.who, m.subj].filter(Boolean).join(' — ')})); if (!m.got) push(m.exp, '⏰', T('Réponse au courrier : {t}', {t: m.who || m.subj || ''})); }); });
        arr(c.own).forEach(x => push(x.d, '📍', x.t));
        return out;
    }
    /** le mois montré : celui choisi (‹ ›), sinon ce mois-ci, ou le dernier mois où il s'est passé quelque chose */
    const calStart = (c, H, ref) => { if (calMonth.has(ref)) return calMonth.get(ref); const ev = calEvents(c, ctxOf(H)), td = today().slice(0, 7); return ev.length && !ev.some(e => e.d.slice(0, 7) === td) ? ev.map(e => e.d).sort().pop().slice(0, 7) : td; };
    function calHtml(c, o, H, ref) {
        const ev = calEvents(c, ctxOf(H)), td = today();
        const m0 = calStart(c, H, ref || c.id);
        const [y, m] = m0.split('-').map(Number), first = new Date(Date.UTC(y, m - 1, 1)), days = new Date(Date.UTC(y, m, 0)).getUTCDate(), lead = (first.getUTCDay() + 6) % 7;
        const mine = ev.filter(e => e.d.slice(0, 7) === m0).sort((a, b) => a.d.localeCompare(b.d));
        const by = {}; mine.forEach(e => { (by[Number(e.d.slice(8))] = by[Number(e.d.slice(8))] || []).push(e); });
        let title = m0; try { title = first.toLocaleDateString(lang(), {month: 'long', year: 'numeric', timeZone: 'UTC'}); } catch (_) {}
        const wd = [...Array(7)].map((_, i) => { try { return new Date(Date.UTC(2024, 0, 1 + i)).toLocaleDateString(lang(), {weekday: 'short', timeZone: 'UTC'}); } catch (_) { return ''; } });
        const cells = [...Array(lead).fill('<td></td>'), ...[...Array(days)].map((_, i) => { const d = i + 1, l = by[d] || [], key = `${m0}-${pad(d)}`;
            return `<td class="${key === td ? 'is-today' : ''}${l.length ? ' has-ev' : ''}"><span class="enq-k-cald">${d}</span>${l.length ? `<span class="enq-k-calev" title="${esc(l.map(e => e.t).join(' · '))}">${l.slice(0, 3).map(e => e.ic).join('')}${l.length > 3 ? '…' : ''}</span>` : ''}</td>`; })];
        while (cells.length % 7) cells.push('<td></td>');
        const rows = []; for (let i = 0; i < cells.length; i += 7) rows.push(`<tr>${cells.slice(i, i + 7).join('')}</tr>`);
        const nav = o.plain ? '' : `<span class="enq-k-calnav">${mini(`data-enq-k-cal-go="-1"`, '‹', T('Mois d’avant'))}${mini(`data-enq-k-cal-go="0"`, '•', T('Ce mois-ci'))}${mini(`data-enq-k-cal-go="1"`, '›', T('Mois d’après'))}</span>`;
        const form = o.ro || o.plain ? '' : `<form class="enq-k-inlineform" data-enq-k-cal-add><input type="date" name="d" value="${esc(`${m0}-01` <= td && td.slice(0, 7) === m0 ? td : `${m0}-01`)}" aria-label="${esc(T('Date'))}"><input name="t" maxlength="200" placeholder="${esc(T('Ce qui est prévu'))}" aria-label="${esc(T('Ce qui est prévu'))}"><button type="submit" class="button small">＋</button></form>`;
        return `<div class="enq-k-calh"><b>${esc(title)}</b>${nav}</div><table class="enq-k-cal"><thead><tr>${wd.map(w => `<th>${esc(w)}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>
            ${mine.length ? `<ul class="enq-k-callist">${mine.map(e => `<li><b>${esc(String(Number(e.d.slice(8))))}</b> ${e.ic} ${esc(e.t)}${!o.ro && !o.plain && e.ic === '📍' ? ` ${mini(`data-enq-k-cal-del="${esc(arr(c.own).find(x => x.d === e.d && x.t === e.t)?.id || '')}"`, '×', T('Retirer'))}` : ''}</li>`).join('')}</ul>` : empty('📆', T('Rien ce mois-ci.'))}${form}`;
    }

    /* ═════════ les corps ═════════ */
    function body(c, o, H, ref = c.id) {
        lastH = H;
        switch (c.kind) {
            case 'route': return routeHtml(c, o, H);
            case 'addr': return addrHtml(c, o, H);
            case 'cadas': return cadasHtml(c, o, H);
            case 'oral': return oralHtml(c, o, H);
            case 'photod': return photodHtml(c, o, H);
            case 'illeg': return illegHtml(c, o, H);
            case 'biblio': return biblioHtml(c, o, H);
            case 'where2': return where2Html(c, o, H);
            case 'mind': return mindHtml(c, o, H);
            case 'toc': return tocHtml(c, o, H);
            case 'conf': return confHtml(c, o, H);
            case 'changes': return changesHtml(c, o, H);
            case 'cal': return calHtml(c, o, H, ref);
        }
        return '';
    }
    const reportCss = '.enq-k-route,.enq-k-addr,.enq-k-marks,.enq-k-qs,.enq-k-clues,.enq-k-words,.enq-k-bib,.enq-k-where,.enq-k-toc,.enq-k-chg,.enq-k-callist,.enq-k-mlist{margin:3pt 0;padding-left:14pt}'
        + '.enq-k-plan{position:relative;display:inline-block;max-width:100%}.enq-k-plan img{display:block;max-width:100%;max-height:120mm}.enq-k-mark{position:absolute;border:2px solid #d92d20}.enq-k-mark b{background:#fff;font-size:8pt;padding:0 2pt}'
        + '.enq-k-crop{display:block;max-width:60mm;max-height:20mm;border:1px solid #333}.enq-k-reads .is-pick{font-weight:bold}.enq-k-mind{width:100%;max-height:110mm;border:1px solid #bbb}.enq-k-mn rect{fill:#fff;stroke:#111}.enq-k-mar line{stroke:#111}.enq-k-mind text{font-size:15px}'
        + '.enq-k-conf .is-one{background:#fde2df}.enq-k-cal{border-collapse:collapse;width:100%}.enq-k-cal td,.enq-k-cal th{border:1px solid #bbb;padding:1pt 2pt;vertical-align:top;height:12mm;font-size:8pt}.enq-k-pdpic img{max-width:100%;max-height:90mm}';

    /* ═════════ les gestes ═════════ */
    function bind(page, H, K) {
        const {rerender, refOf, ro} = K;
        lastH = H;
        const cOf = el => { const ref = refOf(el); return ref ? [ref, H.getC(ref)] : ['', null]; };
        for (const k of [...cache.keys()]) if (/^(kaddr|kconf|kchg):/.test(k)) cache.delete(k); // 🔄 relu à chaque ouverture
        const hydrate = () => page.querySelectorAll('[data-enq-k-load]:not([data-enq-k-busy])').forEach(el => {
            const [ref, c] = cOf(el); if (!c || !KINDS[c.kind]) return; el.dataset.enqKBusy = '1';
            const all = needOf(c, H), want = all.find(x => x[0] === el.dataset.enqKLoad) || all[0]; if (!want) return;
            load(want[0], want[1]).then(() => rerender(ref));
        });
        hydrate(); page.addEventListener('enq-k-drawn', hydrate);
        page.addEventListener('click', async ev => {
            const t = ev.target.closest('button'); if (!t || !page.contains(t)) return;
            const d = t.dataset, [ref, c] = cOf(t); if (!ref || !c || !KINDS[c.kind]) return;
            if (d.enqKTocGo) { const el = document.querySelector(d.enqKTocGo); if (el) { el.scrollIntoView({behavior: 'smooth', block: 'start'}); el.setAttribute('tabindex', '-1'); el.focus?.({preventScroll: true}); } return; }
            if (d.enqKCalGo !== undefined) { const step = Number(d.enqKCalGo), td = today().slice(0, 7), cur = calStart(c, H, ref);
                if (!step) calMonth.set(ref, td); else { const [yy, mm] = cur.split('-').map(Number), nd = new Date(Date.UTC(yy, mm - 1 + step, 1)); calMonth.set(ref, `${nd.getUTCFullYear()}-${pad(nd.getUTCMonth() + 1)}`); }
                return rerender(ref); }
            if (d.enqKIlPrint !== undefined) return illegPrint(c, H);
            if (d.enqKBiCopy !== undefined) { const txt = arr(c.refs).slice().sort((a, b) => String(a.a || a.t).localeCompare(String(b.a || b.t), 'fr')).map(r => bibText(r) + (r.url ? ` ${r.url}` : '')).join('\n'); try { await navigator.clipboard.writeText(txt); H.toast(T('Bibliographie copiée.')); } catch (_) { H.toast(T('Copie impossible ici : sélectionne le texte.'), 'error'); } return; }
            if (ro()) return;
            // 🛤
            if (d.enqKRtMe !== undefined) { const pid = Number(ctxOf(H).personId); if (pid) return routeLoad(H, ref, {id: pid, n: ''}); return; }
            if (d.enqKRtPick !== undefined) { const it = await pickOne('person', T('Une personne')); if (it) routeLoad(H, ref, it); return; }
            if (d.enqKRtReload !== undefined) return routeLoad(H, ref, {id: Number(c.pid), n: c.pn});
            if (d.enqKRtAdd !== undefined) return routeStepDialog(H, ref);
            if (d.enqKRtDel) return H.saveC(ref, x => { x.steps = arr(x.steps).filter(s => s.id !== d.enqKRtDel); }, T('Étape retirée'));
            // 🏠
            if (d.enqKAdSet !== undefined) { const dlg = H.dialog('enq-k-ad-dlg', T('HISTOIRE D’UNE ADRESSE'), `🏠 ${T('L’adresse')}`, `<div class="form-grid enq-k-form"><label class="span-2">${esc(T('Rue, hameau, lieu-dit'))}<input name="q" maxlength="200" value="${esc(c.q || '')}"></label><div class="span-2">${esc(T('Commune'))} : <b data-k-pn>${esc(c.pn || '—')}</b> ${btn('data-k-pl', `📍 ${esc(T('Choisir…'))}`)}</div></div>`);
                let pl = Number(c.pl) || 0, pn = c.pn || ''; dlg.querySelector('[data-k-pl]').addEventListener('click', async () => { const it = await pickOne('place', T('La commune')); if (!it) return; pl = it.id; pn = it.n; dlg.querySelector('[data-k-pn]').textContent = pn; });
                dlg.querySelector('form').addEventListener('submit', e2 => { e2.preventDefault(); const q = e2.target.q.value.trim(); if (!q && !pl) return H.fail(e2.target.q, T('Écris l’adresse ou choisis la commune.')); dlg.close(); H.saveC(ref, x => { x.q = q.slice(0, 200); x.pl = pl; x.pn = pn; }, T('Adresse : {a}', {a: [q, pn].filter(Boolean).join(', ')})); }); return; }
            if (d.enqKAdOwn !== undefined) { const dlg = H.dialog('enq-k-ad-dlg', T('HISTOIRE D’UNE ADRESSE'), `🏠 ${T('Un habitant')}`, `<div class="form-grid enq-k-form"><label>${esc(T('Année ou période'))}<input name="y" maxlength="40" required></label><label>${esc(T('Qui'))}<input name="who" maxlength="160" required></label><label class="span-2">${esc(T('Note (d’où vient l’information)'))}<input name="note" maxlength="300"></label></div>`);
                dlg.querySelector('form').addEventListener('submit', e2 => { e2.preventDefault(); const f = e2.target; if (!f.y.value.trim()) return H.fail(f.y, T('Écris l’année.')); if (!f.who.value.trim()) return H.fail(f.who, T('Écris qui.')); dlg.close(); H.saveC(ref, x => { x.own = [...arr(x.own), {id: uid('o'), y: f.y.value.trim(), who: f.who.value.trim(), note: f.note.value.trim()}].slice(0, 100); }, T('Habitant ajouté')); }); return; }
            if (d.enqKAdDel) return H.saveC(ref, x => { x.own = arr(x.own).filter(y => y.id !== d.enqKAdDel); }, T('Habitant retiré'));
            // 🖼 📐 📸 🔤
            if (d.enqKImgPick !== undefined) return pickImage(H, ref, T('Image choisie'));
            if (d.enqKCdAdd !== undefined) return cadasMark(H, ref, '');
            if (d.enqKCdEdit) return cadasMark(H, ref, d.enqKCdEdit);
            if (d.enqKCdDel) return H.saveC(ref, x => { x.marks = arr(x.marks).filter(m => m.id !== d.enqKCdDel); }, T('Parcelle retirée'));
            if (d.enqKCdSrc !== undefined) { const v = await askText(T('Source du plan'), T('Cote, section, feuille, année'), c.src || ''); if (v === null || v === undefined) return; return H.saveC(ref, x => { x.src = String(v).trim().slice(0, 200); }, T('Source enregistrée')); }
            // 🗣
            if (d.enqKOrWho !== undefined) { const dlg = H.dialog('enq-k-or-dlg', T('TÉMOIGNAGE ORAL'), `🗣 ${T('Qui, et quand')}`, `<div class="form-grid enq-k-form"><label>${esc(T('Qui témoigne'))}<input name="who" maxlength="120" value="${esc(c.who || '')}"></label><label>${esc(T('Date'))}<input name="d" type="date" value="${esc(c.d || '')}"></label></div>`);
                dlg.querySelector('form').addEventListener('submit', e2 => { e2.preventDefault(); const f = e2.target; dlg.close(); H.saveC(ref, x => { x.who = f.who.value.trim().slice(0, 120); x.d = ymd(f.d.value); }, T('Témoin enregistré')); }); return; }
            if (d.enqKOrQdel) return H.saveC(ref, x => { x.qs = arr(x.qs).filter(q => q.id !== d.enqKOrQdel); }, T('Question retirée'));
            if (d.enqKOrRec !== undefined) return oralRec(H, ref, page);
            if (d.enqKOrCap) { const n0 = arr(c.notes).find(x => x.id === d.enqKOrCap); if (!n0) return; const v = await askText(T('Légende'), T('Légende'), n0.cap || ''); if (v === null || v === undefined) return; return H.saveC(ref, x => { const y = arr(x.notes).find(z => z.id === n0.id); if (y) y.cap = String(v).trim().slice(0, 200); }, T('Légende enregistrée')); }
            if (d.enqKOrNdel) return H.saveC(ref, x => { x.notes = arr(x.notes).filter(n => n.id !== d.enqKOrNdel); }, T('Enregistrement retiré'));
            if (d.enqKOrTx !== undefined) { const v = await askText(T('La transcription'), T('Ce qui a été dit'), c.tx || '', true); if (v === null || v === undefined) return; return H.saveC(ref, x => { x.tx = String(v).slice(0, 60000); }, T('Transcription enregistrée')); }
            // 📸
            if (d.enqKPdAdd !== undefined) return photoClueDialog(H, ref);
            if (d.enqKPdOwn !== undefined) return photoOwnDialog(H, ref);
            if (d.enqKPdDel) return H.saveC(ref, x => { x.clues = arr(x.clues).filter(y => y.id !== d.enqKPdDel); }, T('Indice retiré'));
            if (d.enqKPdNote !== undefined) { const v = await askText(T('Note'), T('Note'), c.note || '', true); if (v === null || v === undefined) return; return H.saveC(ref, x => { x.note = String(v).trim().slice(0, 2000); }, T('Note enregistrée')); }
            // 🔤
            if (d.enqKIlAdd !== undefined) return illegCrop(H, ref, '');
            if (d.enqKIlEdit) return illegCrop(H, ref, d.enqKIlEdit);
            if (d.enqKIlDel) return H.saveC(ref, x => { x.words = arr(x.words).filter(w => w.id !== d.enqKIlDel); }, T('Mot retiré'));
            if (d.enqKIlRead) { const v = await askText(T('Une lecture possible'), T('Ce que tu crois lire'), ''); const s = String(v ?? '').trim(); if (!s) return; return H.saveC(ref, x => { const w = arr(x.words).find(y => y.id === d.enqKIlRead); if (w) { w.r = [...arr(w.r), s.slice(0, 80)].slice(0, 8); if (Number(w.pick) < 0) w.pick = w.r.length - 1; } }, T('Lecture « {r} » ajoutée', {r: s})); }
            if (d.enqKIlPick) { const [wid, j] = d.enqKIlPick.split(':'); return H.saveC(ref, x => { const w = arr(x.words).find(y => y.id === wid); if (w) w.pick = Number(w.pick) === Number(j) ? -1 : Number(j); }, T('Lecture choisie')); }
            if (d.enqKIlNote) { const w0 = arr(c.words).find(x => x.id === d.enqKIlNote); if (!w0) return; const v = await askText(T('Note'), T('Note'), w0.note || ''); if (v === null || v === undefined) return; return H.saveC(ref, x => { const w = arr(x.words).find(y => y.id === w0.id); if (w) w.note = String(v).trim().slice(0, 300); }, T('Note enregistrée')); }
            // 📚
            if (d.enqKBiAdd !== undefined) return bibDialog(H, ref, d.enqKBiAdd);
            if (d.enqKBiSrc !== undefined) { const it = await pickOne('source', T('Une source de la base')); if (!it) return; return bibDialog(H, ref, '', {t: it.n, sid: it.id, ty: 'book'}); }
            if (d.enqKBiDel) return H.saveC(ref, x => { x.refs = arr(x.refs).filter(r => r.id !== d.enqKBiDel); }, T('Référence retirée'));
            // 🌐
            if (d.enqKWhPlace !== undefined) { const it = await pickOne('place', T('Un lieu de la base')); if (!it) return; return H.saveC(ref, x => { x.pl = it.id; x.n = it.n; x.st = {}; }, T('Où chercher pour « {n} »', {n: it.n})); }
            // 🧠
            if (d.enqKMmAdd !== undefined) return mindNodeDialog(H, ref, '');
            if (d.enqKMmEdit) return mindNodeDialog(H, ref, d.enqKMmEdit);
            if (d.enqKMmArrow !== undefined) return mindArrowDialog(H, ref);
            if (d.enqKMmDel) return H.saveC(ref, x => { x.nodes = arr(x.nodes).filter(n => n.id !== d.enqKMmDel); x.arrows = arr(x.arrows).filter(a => a.a !== d.enqKMmDel && a.b !== d.enqKMmDel); }, T('Bulle retirée'));
            if (d.enqKMmAdel) return H.saveC(ref, x => { x.arrows = arr(x.arrows).filter(a => a.id !== d.enqKMmAdel); }, T('Flèche retirée'));
            // 📊
            if (d.enqKCfPick !== undefined) { const it = await pickOne('person', T('Une personne')); if (!it) return; return H.saveC(ref, x => { x.p = it; }, T('Confiance : {n}', {n: it.n})); }
            // 📆
            if (d.enqKCalDel) return H.saveC(ref, x => { x.own = arr(x.own).filter(y => y.id !== d.enqKCalDel); }, T('Date retirée'));
        });
        page.addEventListener('change', ev => {
            const el = ev.target, [ref, c] = cOf(el); if (!ref || !c || !KINDS[c.kind] || ro()) return;
            if (el.matches('[data-enq-k-wh-st]')) { const k = el.dataset.enqKWhSt, v = WH_ST.find(x => x[0] === el.value) || WH_ST[0]; return H.saveC(ref, x => { x.st = obj(x.st); if (v[0] === 'todo') delete x.st[k]; else x.st[k] = v[0]; }, T('Où chercher : {s}', {s: T(v[2])})); }
            if (el.matches('[data-enq-k-or-q]')) { const id = el.dataset.enqKOrQ, on = el.checked; return H.saveC(ref, x => { const q = arr(x.qs).find(y => y.id === id); if (q) q.done = on; }, T(on ? 'Question posée' : 'Question à poser')); }
            if (el.matches('[data-enq-k-toc-num]')) { const on = el.checked; return H.saveC(ref, x => { x.num = on; }, T(on ? 'Sommaire numéroté' : 'Sommaire sans numéros')); }
            if (el.matches('[data-enq-k-toc-only]')) { const on = el.checked; return H.saveC(ref, x => { x.only = on; }, T(on ? 'Sommaire : les intertitres' : 'Sommaire : tous les blocs')); }
        });
        page.addEventListener('submit', ev => {
            const f = ev.target.closest('[data-enq-k-or-qadd], [data-enq-k-ch-since], [data-enq-k-cal-add]'); if (!f) return;
            ev.preventDefault(); const ref = refOf(f); if (!ref || ro()) return;
            if (f.matches('[data-enq-k-or-qadd]')) { const q = f.elements.q.value.trim(); if (!q) return H.fail(f.elements.q, T('Écris la question.')); return H.saveC(ref, x => { x.qs = [...arr(x.qs), {id: uid('q'), q: q.slice(0, 300), done: false}].slice(0, 100); }, T('Question ajoutée')); }
            if (f.matches('[data-enq-k-ch-since]')) { const dd = ymd(f.elements.d.value); return H.saveC(ref, x => { x.since = dd; }, T(dd ? 'Depuis le {d}' : 'Depuis le début', {d: dateFr(dd)})); }
            const dd = ymd(f.elements.d.value), tt = f.elements.t.value.trim(); if (!dd) return H.fail(f.elements.d, T('Choisis la date.')); if (!tt) return H.fail(f.elements.t, T('Écris ce qui est prévu.'));
            calMonth.set(ref, dd.slice(0, 7));
            return H.saveC(ref, x => { x.own = [...arr(x.own), {id: uid('e'), d: dd, t: tt.slice(0, 200)}].slice(0, 200); }, T('Ajouté au {d}', {d: dateFr(dd)}));
        });
        // 🧠 glisser une bulle (souris, doigt) ; au clavier : flèches (Maj : plus loin)
        let drag = null;
        const svgPt = (svg, ev) => { const p = svg.createSVGPoint(); p.x = ev.clientX; p.y = ev.clientY; const m = svg.getScreenCTM(); return m ? p.matrixTransform(m.inverse()) : {x: 0, y: 0}; };
        const moveTo = (ref, id, x, y, focus) => H.saveC(ref, z => { const n = arr(z.nodes).find(q => q.id === id); if (n) { n.x = Math.round(Math.max(40, Math.min(MW - 40, x))); n.y = Math.round(Math.max(24, Math.min(MH - 24, y))); } }, T('Bulle déplacée')).then(() => { if (focus) page.querySelector(`[data-enq-cbody="${CSS.escape(ref)}"] [data-enq-k-mn="${CSS.escape(id)}"]`)?.focus(); });
        page.addEventListener('pointerdown', ev => { const g = ev.target.closest?.('[data-enq-k-mn]'); if (!g || ro() || kioskOn()) return; const svg = g.ownerSVGElement, ref = refOf(g); if (!svg || !ref) return;
            const c = H.getC(ref), n = arr(c?.nodes).find(x => x.id === g.dataset.enqKMn); if (!n) return; ev.preventDefault(); const p = svgPt(svg, ev); drag = {g, svg, ref, id: n.id, dx: n.x - p.x, dy: n.y - p.y, x: n.x, y: n.y, moved: false}; g.setPointerCapture?.(ev.pointerId); g.classList.add('is-drag'); });
        page.addEventListener('pointermove', ev => { if (!drag) return; const p = svgPt(drag.svg, ev); drag.x = p.x + drag.dx; drag.y = p.y + drag.dy; drag.moved = true; drag.g.setAttribute('transform', `translate(${Math.round(drag.x)} ${Math.round(drag.y)})`); });
        const drop = () => { if (!drag) return; const dd = drag; drag = null; dd.g.classList.remove('is-drag'); if (dd.moved) moveTo(dd.ref, dd.id, dd.x, dd.y, false); };
        page.addEventListener('pointerup', drop); page.addEventListener('pointercancel', drop);
        page.addEventListener('keydown', ev => { const g = ev.target.closest?.('[data-enq-k-mn]'); if (!g || ro() || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(ev.key)) return;
            ev.preventDefault(); const ref = refOf(g), c = H.getC(ref), n = arr(c?.nodes).find(x => x.id === g.dataset.enqKMn); if (!n) return; const s = ev.shiftKey ? 60 : 20;
            moveTo(ref, n.id, n.x + (ev.key === 'ArrowLeft' ? -s : ev.key === 'ArrowRight' ? s : 0), n.y + (ev.key === 'ArrowUp' ? -s : ev.key === 'ArrowDown' ? s : 0), true); });
    }

    const X = ext.blocsCommuns;
    if (!X?.add) { console.warn('LCNDA : heritage-blocs-communs.js doit être chargé avant heritage-blocs-communs4.js'); return; }
    X.add({KINDS, HOSTS, GROUP, ENQ_GROUP, LIB, NOPART, fresh, skeleton, body, bind, prep, reportCss});
    ext.blocsCommuns4 = {KINDS, HOSTS, LIB, NOPART, fresh, skeleton, body, bibText, photoRange, calEvents, nodeW, rectDialog, cropSvg}; // pour les essais (et ✂ le découpage d’une image : heritage-blocs-enquetes-2b.js)
})();
