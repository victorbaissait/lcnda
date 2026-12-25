/* LCNDA — 🧱 La bibliothèque commune des blocs riches, lot 3 (branché sur heritage-blocs-communs.js par add()).
 *  Pour l'enquête seulement : 👥 Candidats côte à côte (jusqu'à trois fiches comparées à la personne de l'enquête : années,
 *  lieux, parents, conjoints, métiers, un score de ressemblance et ses raisons ; les homonymes de la base proposés) ·
 *  ⛪ Paroisses voisines à voir (les communes qui touchent le lieu — contours livrés avec l'app —, celles d'à côté, les lieux de la base
 *  dans le rayon ; un état chacune) · 📖 Dépouillement d'un registre (les actes relevés un à un, puis « Ajouter à la base » : une fiche
 *  et son événement chacun, en une fois ; ↶ Annuler les retire) · 🧬 Correspondances ADN (choisies dans l'onglet ADN ou notées à la
 *  main ; l'ancêtre commun supposé ; en consultation, sans leur nom) · ✅ Grille de la preuve (les 5 éléments de la norme de preuve
 *  généalogique ; ce qui manque est signalé) · 🎯 Prochaine étape conseillée (d'après les pistes, les courriers, les recherches vides).
 *  Pour l'enquête ET les fiches : 🌍 Contexte époque + lieu (monde-autour.json et tes propres événements, chacun avec sa source ↗) ·
 *  📰 Revue de presse (articles, journal, date, page, ↗) · 🧮 Calcul de dates (dans une fiche ; dans l'enquête c'est le bloc
 *  « 📆 Convertisseur de dates », heritage-enquete-blocs2.js, qu'on reprend ici) · 📤 Version à partager (le texte sans aucun vivant
 *  ni fiche confidentielle — revu par le serveur —, 📋 copier, 🖨 imprimer) · 📎 Fichiers joints (PDF, tableur, texte, courriel .eml ;
 *  8 Mo au plus ; le serveur lit le contenu et refuse le reste ; ⤓ télécharger) · 💬 Fil de discussion (en consultation, et pour un
 *  appareil invité du réseau local, lecture seule) · 🔐 Bloc privé (jamais en consultation, jamais imprimé, exporté ni partagé) ·
 *  🏷 Mots-clés (filtrent la liste des enquêtes et celle des fiches).
 * Vérifié côté serveur par lib/blocs_communs3.php (appelé par lib/enquetes_plus.php), pour les deux hôtes. Chaque geste : ↶ Annuler.
 * Essais : tests/test-blocs-communs34.js */
(() => {
    'use strict';
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m))); // 🌐 app-i18n.js
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const UI = () => window.LCNDA_UI || {};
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
    const ymd = v => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : '');
    const lang = () => document.documentElement.lang || 'fr-FR';
    const dateFr = v => { const d = ymd(String(v || '').slice(0, 10)); if (!d) return String(v || ''); try { return new Date(d + 'T12:00:00').toLocaleDateString(lang(), {day: 'numeric', month: 'long', year: 'numeric'}); } catch (_) { return d; } };
    const askText = async (title, label, value = '', multi = false) => { if (A().askText) return A().askText({title, label, value, multiline: multi}); return window.prompt(label, value); };
    const pickOne = async (kind, title) => { const it = P().openPicker ? await P().openPicker({kind, title}) : null; return it && Number(it.id) ? {id: Number(it.id), n: String(it.title || it.name || '').slice(0, 120)} : null; };
    const personBtn = (p, o) => (Number(p?.id) > 0 && !o.plain ? `<button type="button" class="enq-pp table-link" data-enq-pp="${Number(p.id)}">👤 ${esc(p.n || p.name)}</button>` : `👤 ${esc(p?.n || p?.name || '?')}`);
    const srcLink = (H, url, label, o) => (url && /^https?:\/\//i.test(url) ? `${H.linkHtml ? H.linkHtml(url, label || T('source'), o.plain) : esc(label)}` : label ? `<small class="muted">(${esc(label)})</small>` : '');
    const mediaSrc = f => `media/${String(f || '').split('/').map(encodeURIComponent).join('/')}`;
    const ctxOf = H => obj(H.ctx?.());

    const KINDS = {cands: ['👥', 'Candidats côte à côte'], parishes: ['⛪', 'Paroisses voisines à voir'], depouil: ['📖', 'Dépouillement d’un registre'], dnam: ['🧬', 'Correspondances ADN'],
        epoque: ['🌍', 'Contexte époque et lieu'], press: ['📰', 'Revue de presse'], datecalc: ['🧮', 'Calcul de dates'], proof: ['✅', 'Grille de la preuve'], next: ['🎯', 'Prochaine étape conseillée'],
        share: ['📤', 'Version à partager'], files: ['📎', 'Fichiers joints'], thread: ['💬', 'Fil de discussion'], priv: ['🔐', 'Bloc privé'], tags: ['🏷', 'Mots-clés']};
    const LIB = [
        ['cands', 'Deux ou trois fiches comparées à la personne : lieux, parents, âge, et laquelle ressemble le plus'],
        ['parishes', 'Les communes qui touchent le lieu et celles d’à côté, chacune vue ou à voir'],
        ['depouil', 'Les actes relevés dans un registre, puis ajoutés à la base en une fois'],
        ['dnam', 'Des cousins ADN choisis, leurs centimorgans et l’ancêtre commun supposé'],
        ['epoque', 'Guerres, épidémies, lois autour d’un lieu et d’années, chacune avec sa source'],
        ['press', 'Des articles de journaux anciens : titre, date, page, extrait et lien'],
        ['datecalc', 'Calendrier républicain, julien, âge → naissance, écart entre deux dates'],
        ['proof', 'Les 5 éléments de la norme de preuve, et ce qui manque encore'],
        ['next', 'Ce qu’il vaut mieux faire maintenant, d’après les pistes et les courriers'],
        ['share', 'Le texte à envoyer à la famille, sans aucune personne vivante'],
        ['files', 'PDF, tableur, texte ou courriel (.eml) gardés avec le reste, à télécharger'],
        ['thread', 'Des messages datés, l’un après l’autre, pour en parler à plusieurs'],
        ['priv', 'Des notes pour toi seul : jamais montrées, imprimées ni exportées'],
        ['tags', 'Des mots pour retrouver et filtrer dans la liste'],
    ];
    const BOTH = ['enquete', 'fiche'], ENQ = ['enquete'], FICHE = ['fiche'];
    const HOSTS = {cands: ENQ, parishes: ENQ, depouil: ENQ, dnam: ENQ, epoque: BOTH, press: BOTH, datecalc: FICHE, proof: ENQ, next: ENQ, share: BOTH, files: BOTH, thread: BOTH, priv: BOTH, tags: BOTH};
    const GROUP = {epoque: 'montrer', press: 'sourcer', datecalc: 'organiser', share: 'mise', files: 'sourcer', thread: 'debattre', priv: 'organiser', tags: 'organiser'};
    const ENQ_GROUP = {cands: 'person', parishes: 'search', depouil: 'search', dnam: 'person', epoque: 'person', press: 'search', proof: 'conclude', next: 'organize', share: 'conclude', files: 'organize', thread: 'organize', priv: 'organize', tags: 'organize'};
    const NOPART = ['priv', 'tags', 'share'];

    function fresh(kind) {
        switch (kind) {
            case 'cands': return {pp: [], note: ''};
            case 'parishes': return {pl: 0, n: '', km: 12, st: {}};
            case 'depouil': return {reg: {cote: '', lieu: '', ans: ''}, rows: []};
            case 'dnam': return {ms: []};
            case 'epoque': return {pl: 0, n: '', from: 0, to: 0, local: false};
            case 'press': return {arts: []};
            case 'datecalc': return {calcs: []};
            case 'proof': return {done: {}, notes: {}};
            case 'next': return {off: []};
            case 'share': return {intro: '', out: '', at: ''};
            case 'files': return {files: []};
            case 'thread': return {posts: []};
            case 'priv': return {text: ''};
            case 'tags': return {tags: []};
        }
        return {};
    }
    /** ⭐ Par défaut, modèles sans contenu : la forme (le rayon des paroisses, le registre et le lieu, l'époque choisie) */
    function skeleton(c) {
        switch (c.kind) {
            case 'parishes': return {...fresh('parishes'), km: Number(c.km) || 12};
            case 'epoque': return {...fresh('epoque'), local: !!c.local};
            case 'depouil': return {reg: {cote: '', lieu: '', ans: ''}, rows: []};
        }
        return fresh(c.kind);
    }

    /* ═════════ ce qui est lu dans la base : gardé le temps d'une ouverture de la page ═════════ */
    const cache = new Map(), pending = new Map();
    function needOf(c, H) {
        const iid = Number(H?.invId?.() || 0);
        switch (c.kind) {
            case 'cands': { const ids = arr(c.pp).map(p => Number(p.id)).filter(Boolean); return [[`kcand:${iid}:${ids.join(',')}`, () => get('kcand', {iid, ids: ids.join(',')})]]; }
            case 'parishes': return Number(c.pl) || iid ? [[`kpar:${Number(c.pl) || 'i' + iid}:${Number(c.km) || 12}`, () => get('kpar', {pl: Number(c.pl) || 0, iid, km: Number(c.km) || 12})]] : [];
            case 'epoque': return Number(c.from) && Number(c.to) ? [[`kepoque:${Number(c.pl) || 0}:${c.from}:${c.to}:${c.local ? 1 : 0}`, () => get('kepoque', {pl: Number(c.pl) || 0, from: c.from, to: c.to, local: c.local ? 1 : 0})]] : [];
        }
        return [];
    }
    function load(key, fn) {
        if (cache.has(key)) return Promise.resolve(cache.get(key));
        if (!pending.has(key)) pending.set(key, Promise.resolve().then(fn).then(r => ({ok: true, r: r && r.result !== undefined ? r.result : r}), e => ({ok: false, err: e?.message || String(e)})).then(v => { cache.set(key, v); pending.delete(key); return v; }));
        return pending.get(key);
    }
    let lastH = null;
    const prep = (list, H) => { if (H) lastH = H; return Promise.all(arr(list).flatMap(c => needOf(c, H || lastH)).map(([k, fn]) => load(k, fn))); };
    const wait = key => `<p class="muted enq-k-wait" data-enq-k-load="${esc(key)}">⏳ ${esc(T('Chargement…'))}</p>`;
    const failed = v => empty('⚠️', v.err || T('Introuvable.'));
    /** [html | null] : null = encore à lire (le bloc montre « Chargement… ») */
    const loaded = (c, H) => { const n = needOf(c, H)[0]; if (!n) return {none: true}; const v = cache.get(n[0]); return v ? (v.ok ? {r: obj(v.r)} : {err: v}) : {wait: n[0]}; };

    /* ═════════ 👥 Candidats côte à côte ═════════ */
    function candsHtml(c, o, H) {
        const pp = arr(c.pp);
        const t = tools(o, `${pp.length < 3 ? btn('data-enq-k-cand-add', `＋ 👤 ${esc(T('Un candidat'))}`, 'button small') : ''}${btn('data-enq-k-cand-note', `✎ ${esc(T('Note'))}`)}`);
        const L = loaded(c, H); if (L.wait) return wait(L.wait) + t; if (L.err) return failed(L.err) + t;
        const r = L.r || {}, base = r.base, list = arr(r.list);
        const sugg = !o.ro && !o.plain && pp.length < 3 ? arr(r.sugg).filter(s => !pp.some(p => Number(p.id) === Number(s.id))).slice(0, 6) : [];
        const sHtml = sugg.length ? `<p class="enq-k-sugg"><small class="muted">${esc(T('Homonymes de la base :'))}</small> ${sugg.map(s => btn(`data-enq-k-cand-sugg="${Number(s.id)}" data-n="${esc(s.name)}"`, `＋ ${esc(s.name)}${s.birth ? ` (${esc(s.birth)})` : ''}`, 'button small secondary')).join(' ')}</p>` : '';
        if (!pp.length) return empty('👥', T('Aucun candidat : ajoute deux ou trois fiches qui pourraient être la même personne.')) + sHtml + t;
        const cols = [...(base && !base.hidden ? [{...base, isBase: true}] : []), ...list];
        const row = (label, f) => `<tr><th scope="row">${esc(T(label))}</th>${cols.map(x => `<td${x.isBase ? ' class="is-base"' : ''}>${x.hidden ? '—' : f(x)}</td>`).join('')}</tr>`;
        const head = `<tr><th></th>${cols.map(x => `<th scope="col"${x.isBase ? ' class="is-base"' : ''}>${x.isBase ? `<small>${esc(T('La personne de l’enquête'))}</small><br>` : ''}${x.hidden ? esc(x.name) : personBtn({id: x.id, n: x.name}, o)}${!x.isBase && !o.ro && !o.plain ? ` ${mini(`data-enq-k-cand-rm="${Number(x.id)}"`, '×', T('Retirer'))}` : ''}</th>`).join('')}</tr>`;
        const score = x => (x.isBase ? '' : x.score === null || x.score === undefined ? '—' : `<b class="enq-k-score is-${x.score >= 60 ? 'hi' : x.score >= 30 ? 'mid' : 'lo'}">${Number(x.score)} %</b><br><small>${arr(x.why).map(w => esc(T(w))).join(' · ')}</small>`);
        const table = `<div class="enq-k-scroll"><table class="enq-k-table enq-k-cands"><thead>${head}</thead><tbody>
            ${row('Années', x => esc(x.years || ''))}${row('Naissance', x => esc(x.bplace || ''))}${row('Père', x => esc(x.father || ''))}${row('Mère', x => esc(x.mother || ''))}
            ${row('Conjoint(s)', x => esc(arr(x.spouses).join(', ')))}${row('Lieux', x => esc(arr(x.places).slice(0, 4).join(', ')))}${row('Métiers', x => esc(arr(x.jobs).join(', ')))}
            ${row('Ressemblance', score)}</tbody></table></div>`;
        return `${table}${c.note ? `<p class="enq-k-note">📝 ${esc(c.note)}</p>` : ''}${o.plain ? '' : `<small class="muted">${esc(T('Le score compare le nom, le prénom, l’année et le lieu de naissance, et le père ; il aide, il ne prouve rien.'))}</small>`}${sHtml}${t}`;
    }

    /* ═════════ ⛪ Paroisses voisines à voir ═════════ */
    const PAR_ST = [['todo', '⬜', 'À voir'], ['seen', '👀', 'En cours'], ['none', '🚫', 'Vue, rien trouvé'], ['found', '✅', 'Trouvé']];
    const RANK = {1: 'touche le lieu', 2: 'voisine d’une voisine', 3: 'dans le rayon'};
    function parishesHtml(c, o, H) {
        const t = tools(o, `${btn('data-enq-k-par-place', `📍 ${esc(T(Number(c.pl) ? 'Changer de lieu' : 'Choisir le lieu'))}`, Number(c.pl) ? 'button small secondary' : 'button small')}
            <label class="enq-k-inline">${esc(T('Rayon'))} <select data-enq-k-par-km>${[5, 8, 12, 20, 30, 40].map(k => `<option value="${k}"${Number(c.km || 12) === k ? ' selected' : ''}>${k} km</option>`).join('')}</select></label>`);
        const L = loaded(c, H); if (L.none) return empty('⛪', T('Choisis le lieu (la paroisse où on cherche).')) + t;
        if (L.wait) return wait(L.wait) + t; if (L.err) return failed(L.err) + t;
        const r = L.r, list = arr(r.list), st = obj(c.st);
        if (!r.center) return empty('⛪', T('Ce lieu n’est pas dans la base.')) + t;
        const n = k => list.filter(x => (st[x.k] || 'todo') === k).length;
        const lis = list.map(x => { const s = PAR_ST.find(y => y[0] === (st[x.k] || 'todo')) || PAR_ST[0];
            const ctl = o.ro || o.plain ? `<span class="enq-k-st is-${s[0]}">${s[1]} ${esc(T(s[2]))}</span>` : `<select data-enq-k-par-st="${esc(x.k)}" aria-label="${esc(T('État de {n}', {n: x.n}))}">${PAR_ST.map(y => `<option value="${y[0]}"${y[0] === s[0] ? ' selected' : ''}>${y[1]} ${esc(T(y[2]))}</option>`).join('')}</select>`;
            return `<li class="is-${s[0]}"><span>⛪ ${Number(x.pl) > 0 && !o.plain ? `<button type="button" class="enq-link-btn" data-enq-k-open="place:${Number(x.pl)}"><b>${esc(x.n)}</b></button>` : `<b>${esc(x.n)}</b>`} <small class="muted">${esc(T(RANK[x.rank] || ''))}${x.km !== null && x.km !== undefined ? ` · ${esc(String(x.km).replace('.', ','))} km` : ''}</small></span>${ctl}</li>`; }).join('');
        return `<p class="enq-k-qhead">📍 <b>${esc(r.center.name)}</b> <small class="muted">${esc(T('{n} lieu(x) · {a} à voir · {f} trouvé(s)', {n: list.length, a: n('todo') + n('seen'), f: n('found')}))}</small></p>
            ${list.length ? `<ul class="enq-k-par">${lis}</ul>` : empty('⛪', T('Aucune commune voisine connue (ni contour, ni lieu de la base dans le rayon).'))}
            ${o.plain ? '' : `<small class="muted">${esc(T('Voisines d’après les contours des communes livrés avec l’app (rien ne part sur Internet).'))}</small>`}${t}`;
    }

    /* ═════════ 📖 Dépouillement d'un registre ═════════ */
    const DEP_TY = [['bapteme', '👶', 'Baptême'], ['naissance', '🍼', 'Naissance'], ['mariage', '💍', 'Mariage'], ['deces', '✝️', 'Décès'], ['sepulture', '⚱️', 'Sépulture']];
    function depouilHtml(c, o) {
        const reg = obj(c.reg), rows = arr(c.rows), todo = rows.filter(r => !Number(r.pid) && (r.nom || r.pre));
        const t = tools(o, `${btn('data-enq-k-dep-reg', `✎ ${esc(T('Le registre'))}`)}${btn('data-enq-k-dep-add', `＋ ${esc(T('Un acte'))}`, 'button small')}${todo.length ? btn('data-enq-k-dep-base', `⇪ ${esc(T('Ajouter à la base ({n})', {n: todo.length}))}`, 'button small') : ''}`);
        const head = `<p class="enq-k-qhead">📖 <b>${esc(reg.cote || T('Registre sans cote'))}</b>${reg.lieu ? ` · ${esc(reg.lieu)}` : ''}${reg.ans ? ` · ${esc(reg.ans)}` : ''} <small class="muted">${esc(T('{n} acte(s) relevé(s), {d} dans la base', {n: rows.length, d: rows.filter(r => Number(r.pid)).length}))}</small></p>`;
        if (!rows.length) return head + empty('📖', T('Aucun acte relevé : « ＋ Un acte » pour chaque acte lu.')) + t;
        const tr = r => { const ty = DEP_TY.find(x => x[0] === r.ty) || DEP_TY[0];
            return `<tr><td>${ty[1]} ${esc(T(ty[2]))}</td><td>${esc(r.d)}</td><td>${Number(r.pid) > 0 ? personBtn({id: r.pid, n: `${r.pre} ${r.nom}`.trim()}, o) : `<b>${esc(r.nom)}</b> ${esc(r.pre)}`}</td><td>${esc(r.par)}${r.note ? `<br><small>${esc(r.note)}</small>` : ''}</td><td>${esc(r.vue)}</td>
                <td>${Number(r.pid) > 0 ? `<span class="enq-k-st is-found">✅ ${esc(T('dans la base'))}</span>` : `<span class="enq-k-st is-todo">⬜ ${esc(T('à ajouter'))}</span>`}${o.ro || o.plain || Number(r.pid) ? '' : ` ${mini(`data-enq-k-dep-edit="${esc(r.id)}"`, '✎', T('Modifier'))}${mini(`data-enq-k-dep-del="${esc(r.id)}"`, '×', T('Retirer'))}`}</td></tr>`; };
        return `${head}<div class="enq-k-scroll"><table class="enq-k-table enq-k-dep"><thead><tr><th>${esc(T('Acte'))}</th><th>${esc(T('Date'))}</th><th>${esc(T('Nom', {ctx: 'surname'}))}</th><th>${esc(T('Parents, témoins'))}</th><th>${esc(T('Vue'))}</th><th></th></tr></thead><tbody>${rows.map(tr).join('')}</tbody></table></div>${t}`;
    }
    function depRowDialog(H, ref, rid) {
        const c = H.getC(ref), r = arr(c?.rows).find(x => x.id === rid) || {ty: arr(c?.rows).slice(-1)[0]?.ty || 'bapteme', sx: 'unknown'};
        const dlg = H.dialog('enq-k-dep-dlg', T('DÉPOUILLEMENT'), `📖 ${T(rid ? 'Modifier l’acte' : 'Un acte')}`, `<div class="form-grid enq-k-form">
            <label>${esc(T('Acte'))}<select name="ty">${DEP_TY.map(x => `<option value="${x[0]}"${x[0] === r.ty ? ' selected' : ''}>${x[1]} ${esc(T(x[2]))}</option>`).join('')}</select></label>
            <label>${esc(T('Date'))}<input name="d" maxlength="80" value="${esc(r.d || '')}" placeholder="12 mars 1784"></label>
            <label>${esc(T('Nom', {ctx: 'surname'}))}<input name="nom" maxlength="80" value="${esc(r.nom || '')}" required></label><label>${esc(T('Prénom'))}<input name="pre" maxlength="80" value="${esc(r.pre || '')}"></label>
            <label>${esc(T('Sexe'))}<select name="sx"><option value="unknown">?</option><option value="male"${r.sx === 'male' ? ' selected' : ''}>${esc(T('Homme'))}</option><option value="female"${r.sx === 'female' ? ' selected' : ''}>${esc(T('Femme'))}</option></select></label>
            <label>${esc(T('Vue (page)'))}<input name="vue" maxlength="40" value="${esc(r.vue || '')}"></label>
            <label class="span-2">${esc(T('Parents, témoins'))}<input name="par" maxlength="200" value="${esc(r.par || '')}"></label><label class="span-2">${esc(T('Note'))}<input name="note" maxlength="400" value="${esc(r.note || '')}"></label></div>`);
        dlg.querySelector('form').addEventListener('submit', ev => {
            ev.preventDefault(); const f = ev.target, v = k => f.elements[k].value.trim();
            if (!v('nom') && !v('pre')) return H.fail(f.elements.nom, T('Écris au moins le nom.'));
            const row = {ty: v('ty'), d: v('d'), nom: v('nom'), pre: v('pre'), sx: v('sx'), vue: v('vue'), par: v('par'), note: v('note')};
            dlg.close();
            H.saveC(ref, x => { x.rows = arr(x.rows); const y = x.rows.find(z => z.id === rid); if (y) Object.assign(y, row); else x.rows.push({id: uid('r'), pid: 0, eid: 0, ...row}); }, T(rid ? 'Acte modifié' : 'Acte « {n} » relevé', {n: `${row.pre} ${row.nom}`.trim()}));
        });
    }
    /** ⇪ les actes pas encore dans la base : une fiche et son événement chacun (POST kdep_add) ; ↶ les retire (kdep_undo) */
    async function depToBase(H, ref) {
        const c = H.getC(ref); if (!c) return;
        const rows = arr(c.rows).filter(r => !Number(r.pid) && (r.nom || r.pre)); if (!rows.length) return;
        const reg = obj(c.reg), src = [reg.cote, reg.ans].filter(Boolean).join(', ');
        let r; try { r = await post('kdep_add', {investigation_id: H.invId?.() || 0, rows, lieu: reg.lieu || '', src: src ? T('Relevé dans {s}', {s: src}) : ''}); } catch (error) { return H.toast(error.message, 'error'); }
        const made = arr(r?.made); if (!made.length) return H.toast(T('Rien n’a été ajouté.'), 'error');
        const put = list => x => { arr(x.rows).forEach(y => { const m = list.find(z => z.row === y.id); if (m) { y.pid = m.pid; y.eid = m.eid; } }); };
        const msg = T('{n} fiche(s) ajoutée(s) à la base', {n: made.length});
        await H.saveC(ref, put(made), msg, {quiet: true});
        const undo = async () => { const g = await post('kdep_undo', {pids: made.map(m => m.pid), tok: r.tok || ''}); const gone = arr(g?.gone).map(Number);
            await H.saveC(ref, x => { arr(x.rows).forEach(y => { if (gone.includes(Number(y.pid))) { y.pid = 0; y.eid = 0; } }); }, '', {quiet: true});
            if (gone.length < made.length) H.toast(T('{n} fiche(s) gardée(s) : elles ont déjà de la famille.', {n: made.length - gone.length})); };
        const redo = () => depToBase(H, ref);
        (H.undoToast || A().undoToast)?.(msg, {undo, redo});
    }

    /* ═════════ 🧬 Correspondances ADN ═════════ */
    /** ce que disent les centimorgans partagés, en gros (Shared cM Project, Blaine Bettinger, 2020) */
    const cmGuess = cm => { const x = Number(cm) || 0; if (x >= 2300) return 'parent, enfant, frère ou sœur'; if (x >= 1300) return 'grand-parent, oncle, tante, demi-frère'; if (x >= 550) return 'cousin germain ou proche'; if (x >= 200) return 'cousin issu de germain'; if (x >= 75) return 'cousin au 3e degré environ'; if (x >= 20) return 'cousin lointain (4e à 6e)'; return x ? 'très lointain ou hasard' : ''; };
    const SCMP = 'https://dnapainter.com/tools/sharedcmv4';
    function dnamHtml(c, o, H) {
        const ms = arr(c.ms).slice().sort((a, b) => (Number(b.cm) || 0) - (Number(a.cm) || 0));
        const t = tools(o, `${btn('data-enq-k-dna-pick', `＋ 🧬 ${esc(T('De l’onglet ADN'))}`, 'button small')}${btn('data-enq-k-dna-hand', `＋ ${esc(T('À la main'))}`)}`);
        const sug = c.sug || !(o.ro || o.plain) ? `<p class="enq-k-dna-sug"><small class="muted">💡 ${esc(T('Ce qu’elles suggèrent :'))}</small> ${c.sug ? esc(c.sug) : `<span class="muted">${esc(T('rien d’écrit pour l’instant'))}</span>`} ${o.ro || o.plain ? '' : mini('data-enq-k-dna-sug', '✎', T('Écrire ce qu’elles suggèrent'))}</p>` : ''; // 💡 heritage-blocs-enquetes-3.js
        if (!ms.length) return empty('🧬', T('Aucune correspondance : choisis-en dans l’onglet ADN, ou note-la à la main.')) + (c.sug ? sug : '') + t;
        const lis = ms.map(m => `<li><span class="enq-k-vh">🧬 <b>${esc(m.n || T('Correspondance ADN'))}</b> <span class="ui-badge">${esc(String(m.cm).replace('.', ','))} cM</span> <small class="muted">${esc(m.rel || T(cmGuess(m.cm)))}</small>${o.ro || o.plain ? '' : `<span class="enq-k-acts">${mini(`data-enq-k-dna-anc="${esc(m.id)}"`, '👤', T('Ancêtre commun supposé'))}${mini(`data-enq-k-dna-note="${esc(m.id)}"`, '✎', T('Note'))}${mini(`data-enq-k-dna-del="${esc(m.id)}"`, '×', T('Retirer'))}</span>`}</span>
            ${m.anc && (Number(m.anc.id) || m.anc.n) ? `<br><small>${esc(T('Ancêtre commun supposé :'))}</small> ${Number(m.anc.id) ? personBtn(m.anc, o) : esc(m.anc.n)}` : ''}${m.note ? `<br><small>📝 ${esc(m.note)}</small>` : ''}</li>`).join('');
        return `<ul class="enq-k-dna">${lis}</ul>${sug}<p class="eb2-src muted"><small>${esc(T('Les parentés possibles selon les cM : Shared cM Project'))}</small> ${srcLink(H, SCMP, 'DNA Painter', o)}</p>${t}`;
    }
    async function dnaPickDialog(H, ref) {
        let list = []; try { list = arr((await get('kdnal'))?.list); } catch (error) { return H.toast(error.message, 'error'); }
        if (!list.length) return H.toast(T('Aucune correspondance dans l’onglet ADN : importe d’abord un fichier de correspondances.'));
        const c = H.getC(ref), have = new Set(arr(c?.ms).map(m => Number(m.mid)));
        const dlg = H.dialog('enq-k-dna-dlg', T('CORRESPONDANCES ADN'), `🧬 ${T('De l’onglet ADN')}`, `<input type="search" class="enq-k-filter" placeholder="${esc(T('Filtrer…'))}" data-k-filter aria-label="${esc(T('Filtrer'))}"><ul class="enq-k-pick">${list.slice(0, 300).map(m => `<li data-k-row="${esc(`${m.n} ${m.rel} ${m.kit}`.toLowerCase())}"><label class="checkbox-line"><input type="checkbox" name="m" value="${Number(m.id)}"${have.has(Number(m.id)) ? ' checked disabled' : ''}> <b>${esc(m.n)}</b> <small>${esc(String(m.cm).replace('.', ','))} cM${m.rel ? ' · ' + esc(m.rel) : ''}${m.kit ? ' · ' + esc(m.kit) : ''}</small></label></li>`).join('')}</ul>`, {okLabel: T('Ajouter')});
        dlg.querySelector('[data-k-filter]').addEventListener('input', ev => { const q = ev.target.value.trim().toLowerCase(); dlg.querySelectorAll('[data-k-row]').forEach(li => { li.hidden = !!q && !li.dataset.kRow.includes(q); }); });
        dlg.querySelector('form').addEventListener('submit', ev => {
            ev.preventDefault(); const ids = [...ev.target.querySelectorAll('input[name=m]:checked:not([disabled])')].map(x => Number(x.value)); dlg.close(); if (!ids.length) return;
            const add = ids.map(id => list.find(m => Number(m.id) === id)).filter(Boolean).map(m => ({id: uid('d'), mid: Number(m.id), n: m.n, cm: Number(m.cm) || 0, rel: m.rel || '', anc: {id: 0, n: ''}, note: ''}));
            H.saveC(ref, x => { x.ms = [...arr(x.ms), ...add].slice(0, 60); }, T('{n} correspondance(s) ajoutée(s)', {n: add.length}));
        });
    }
    function dnaHandDialog(H, ref) {
        const dlg = H.dialog('enq-k-dna-dlg', T('CORRESPONDANCES ADN'), `🧬 ${T('À la main')}`, `<div class="form-grid enq-k-form"><label class="span-2">${esc(T('Nom (ou pseudonyme)'))}<input name="n" maxlength="120" required></label><label>${esc(T('cM partagés'))}<input name="cm" inputmode="decimal" maxlength="8" required></label><label>${esc(T('Parenté estimée'))}<input name="rel" maxlength="120"></label></div>`);
        dlg.querySelector('form').addEventListener('submit', ev => {
            ev.preventDefault(); const f = ev.target, n = f.n.value.trim(), cm = Number(String(f.cm.value).replace(',', '.'));
            if (!n) return H.fail(f.n, T('Écris le nom.')); if (!Number.isFinite(cm) || cm <= 0 || cm > 4000) return H.fail(f.cm, T('Un nombre de cM entre 1 et 4000.'));
            dlg.close(); H.saveC(ref, x => { x.ms = [...arr(x.ms), {id: uid('d'), mid: 0, n: n.slice(0, 120), cm, rel: f.rel.value.trim().slice(0, 120), anc: {id: 0, n: ''}, note: ''}].slice(0, 60); }, T('Correspondance « {n} » ajoutée', {n}));
        });
    }

    /* ═════════ 🌍 Contexte époque + lieu ═════════ */
    function epoqueHtml(c, o, H) {
        const t = tools(o, `${btn('data-enq-k-ep-set', `✎ ${esc(T(Number(c.from) ? 'Changer le lieu et les années' : 'Choisir le lieu et les années'))}`, Number(c.from) ? 'button small secondary' : 'button small')}
            <label class="checkbox-line enq-k-inline"><input type="checkbox" data-enq-k-ep-local${c.local ? ' checked' : ''}> ${esc(T('Seulement près du lieu'))}</label>`);
        const L = loaded(c, H); if (L.none) return empty('🌍', T('Choisis un lieu et des années : les guerres, épidémies, lois de ce temps-là s’affichent.')) + t;
        if (L.wait) return wait(L.wait) + t; if (L.err) return failed(L.err) + t;
        const list = arr(L.r.list);
        const head = `<p class="enq-k-qhead">🌍 <b>${esc(c.n || L.r.place || T('France'))}</b> · ${esc(c.from)}–${esc(c.to)}${c.local ? ` · <small>${esc(T('près du lieu seulement'))}</small>` : ''}</p>`;
        if (!list.length) return head + empty('🌍', T(L.r.reason || 'Rien de noté pour ce lieu et ces années.')) + t;
        return `${head}<ul class="enq-xlist enq-ctx">${list.map(x => `<li${x.local ? ' class="is-local"' : ''}><b>${esc(x.from)}${x.to > x.from ? '–' + esc(x.to) : ''}</b> ${esc(x.title)}${x.local ? ` <span class="ui-badge is-green">${esc(T('près du lieu'))}</span>` : ''}${x.desc ? `<br><small>${esc(x.desc)}</small>` : ''} ${srcLink(H, x.url, x.src, o)}</li>`).join('')}</ul>${Number(L.r.total) > list.length ? `<small class="muted">${esc(T('les {n} premiers sur {t}', {n: list.length, t: L.r.total}))}</small>` : ''}${t}`;
    }
    async function epoqueDialog(H, ref) {
        const c = H.getC(ref) || {}, cx = ctxOf(H), y = Number(cx.birth) || 0;
        const dlg = H.dialog('enq-k-ep-dlg', T('CONTEXTE ÉPOQUE ET LIEU'), `🌍 ${T('Le lieu et les années')}`, `<div class="form-grid enq-k-form">
            <div class="span-2">${esc(T('Lieu'))} : <b data-k-pn>${esc(c.n || T('(la France entière)'))}</b> ${btn('data-k-pl', `📍 ${esc(T('Choisir…'))}`)}</div>
            <label>${esc(T('De (année)'))}<input name="from" type="number" min="1000" max="2100" value="${esc(Number(c.from) || (y ? y - 10 : ''))}" required></label>
            <label>${esc(T('À (année)'))}<input name="to" type="number" min="1000" max="2100" value="${esc(Number(c.to) || (y ? y + 70 : ''))}" required></label></div>`);
        let pl = Number(c.pl) || 0, n = c.n || '';
        dlg.querySelector('[data-k-pl]').addEventListener('click', async () => { const it = await pickOne('place', T('Un lieu de la base')); if (!it) return; pl = it.id; n = it.n; dlg.querySelector('[data-k-pn]').textContent = n; });
        dlg.querySelector('form').addEventListener('submit', ev => {
            ev.preventDefault(); const f = ev.target, a = Number(f.from.value), b = Number(f.to.value);
            if (!(a >= 1000 && a <= 2100)) return H.fail(f.from, T('Une année entre 1000 et 2100.')); if (!(b >= 1000 && b <= 2100)) return H.fail(f.to, T('Une année entre 1000 et 2100.'));
            dlg.close(); H.saveC(ref, x => { x.pl = pl; x.n = n; x.from = Math.min(a, b); x.to = Math.max(a, b); }, T('Contexte : {n}, {a}–{b}', {n: n || T('France'), a: Math.min(a, b), b: Math.max(a, b)}));
        });
    }

    /* ═════════ 📰 Revue de presse ═════════ */
    const PRESS_WHERE = [['https://gallica.bnf.fr/services/engine/search/sru?operation=searchRetrieve&query=dc.type%20all%20%22fascicule%22', 'Gallica (BnF)'], ['https://www.retronews.fr/', 'RetroNews'], ['https://www.europeana.eu/fr/collections/topic/18-newspapers', 'Europeana']];
    function pressHtml(c, o, H) {
        const arts = arr(c.arts);
        const t = tools(o, btn('data-enq-k-pr-add=""', `＋ 📰 ${esc(T('Un article'))}`, 'button small'));
        const where = o.plain ? '' : `<p class="eb2-src muted"><small>${esc(T('Où lire la presse ancienne :'))}</small> ${PRESS_WHERE.map(([u, n]) => srcLink(H, u, n, o)).join(' · ')}</p>`;
        if (!arts.length) return empty('📰', T('Aucun article : note ceux qui parlent de la famille ou du lieu.')) + where + t;
        return `<ul class="enq-k-press">${arts.map(a => `<li><p class="enq-k-prh">📰 <b>${esc(a.t || T('Article'))}</b>${o.ro || o.plain ? '' : `<span class="enq-k-acts">${mini(`data-enq-k-pr-add="${esc(a.id)}"`, '✎', T('Modifier'))}${mini(`data-enq-k-pr-del="${esc(a.id)}"`, '×', T('Retirer'))}</span>`}</p>
            <small class="muted">${[a.j, a.d, a.p ? T('page {p}', {p: a.p}) : ''].filter(Boolean).map(esc).join(' · ')}</small>${a.x ? `<blockquote class="enq-k-prx">${esc(a.x)}</blockquote>` : ''}${a.url ? `<p>${srcLink(H, a.url, a.j || T('l’article'), o)}</p>` : ''}</li>`).join('')}</ul>${where}${t}`;
    }
    function pressDialog(H, ref, aid) {
        const a = arr(H.getC(ref)?.arts).find(x => x.id === aid) || {};
        const dlg = H.dialog('enq-k-pr-dlg', T('REVUE DE PRESSE'), `📰 ${T(aid ? 'Modifier l’article' : 'Un article')}`, `<div class="form-grid enq-k-form">
            <label class="span-2">${esc(T('Titre'))}<input name="t" maxlength="200" value="${esc(a.t || '')}" required></label>
            <label>${esc(T('Journal', {ctx: 'newspaper'}))}<input name="j" maxlength="120" value="${esc(a.j || '')}"></label><label>${esc(T('Date'))}<input name="d" maxlength="80" value="${esc(a.d || '')}" placeholder="14 juillet 1902"></label>
            <label>${esc(T('Page'))}<input name="p" maxlength="40" value="${esc(a.p || '')}"></label><label>${esc(T('Adresse (lien)'))}<input name="url" type="url" maxlength="2000" value="${esc(a.url || '')}" placeholder="https://"></label>
            <label class="span-2">${esc(T('Extrait'))}<textarea name="x" rows="4" maxlength="3000">${esc(a.x || '')}</textarea></label></div>`);
        dlg.querySelector('form').addEventListener('submit', ev => {
            ev.preventDefault(); const f = ev.target, v = k => f.elements[k].value.trim();
            if (!v('t')) return H.fail(f.elements.t, T('Écris le titre.'));
            if (v('url') && !/^https?:\/\/\S+$/i.test(v('url'))) return H.fail(f.elements.url, T('Une adresse qui commence par https://'));
            const row = {t: v('t'), j: v('j'), d: v('d'), p: v('p'), url: H.cleanUrl ? H.cleanUrl(v('url')) : v('url'), x: v('x')};
            dlg.close(); H.saveC(ref, x => { x.arts = arr(x.arts); const y = x.arts.find(z => z.id === aid); if (y) Object.assign(y, row); else x.arts.push({id: uid('a'), ...row}); }, T(aid ? 'Article modifié' : 'Article « {t} » ajouté', {t: row.t}));
        });
    }

    /* ═════════ 🧮 Calcul de dates (fiche) — le calculateur du bloc « 📆 Convertisseur de dates » de l'enquête ═════════ */
    function datecalcHtml(c, o, H) {
        const calcs = arr(c.calcs), B2 = ext.enqBlocs2;
        const saved = calcs.length ? `<ul class="enq-k-calcs">${calcs.map(k => `<li>🧮 ${esc(k.t)}${o.ro || o.plain ? '' : ` ${mini(`data-enq-k-dc-del="${esc(k.id)}"`, '×', T('Retirer'))}`}</li>`).join('')}</ul>` : '';
        if (o.ro || o.plain) return saved || empty('🧮', T('Aucun calcul gardé.'));
        const tool = B2?.datesHtml ? B2.datesHtml(H, o) : `<p class="muted">${esc(T('Le calculateur n’est pas chargé.'))}</p>`;
        return `${tool}<div class="enq-k-tools">${btn('data-enq-k-dc-keep', `＋ ${esc(T('Garder ces résultats'))}`, 'button small')}</div>${saved}`;
    }

    /* ═════════ ✅ Grille de la preuve (norme de preuve généalogique, 5 éléments) ═════════ */
    const GPS = [['search', '🔎', 'Recherche raisonnablement complète', 'Toutes les sources qui pourraient répondre ont été cherchées (et les recherches vides notées).'],
        ['cite', '📚', 'Citations complètes et exactes', 'Chaque information dit d’où elle vient : dépôt, cote, page.'],
        ['analyse', '⚖', 'Analyse et corrélation', 'Les sources sont comparées entre elles : qui a écrit, quand, de première main ou non.'],
        ['resolve', '🧩', 'Contradictions résolues', 'Ce qui ne colle pas est expliqué, ou la conclusion dit pourquoi on l’écarte.'],
        ['write', '✍️', 'Conclusion écrite et argumentée', 'Le raisonnement est écrit, assez clair pour qu’un autre le suive.']];
    const GPS_URL = 'https://bcgcertification.org/ethics-standards/';
    /** ce que l'enquête montre déjà, pour chaque élément (indices, jamais une preuve) */
    function proofHints(cx) {
        const items = arr(cx.items), neg = arr(cx.neg), custom = arr(cx.custom), inv = obj(cx.inv);
        const explored = items.filter(i => ['explored', 'closed', 'done', 'dead'].includes(String(i.status))).length;
        const cited = items.filter(i => i.url || /\d/.test(String(obj(cx.fields?.(i.id)).cote || ''))).length;
        const grids = custom.filter(c => c.kind === 'grid' && arr(c.srcs).length >= 2).length + custom.filter(c => c.kind === 'cands' && arr(c.pp).length >= 2).length;
        const htree = custom.filter(c => c.kind === 'htree' && arr(c.nodes).some(n => n.st === 'ko' || n.st === 'ok')).length;
        return {search: [explored + neg.length >= 3, T('{a} piste(s) explorée(s), {n} recherche(s) sans résultat', {a: explored, n: neg.length})],
            cite: [cited >= 2, T('{n} piste(s) avec une cote ou un lien', {n: cited})],
            analyse: [grids > 0, T(grids ? '{n} comparaison(s) de sources' : 'aucune grille des sources ni comparaison', {n: grids})],
            resolve: [htree > 0 || String(cx.proof || '').trim().length > 40, T(htree ? 'des hypothèses tranchées' : 'rien d’écrit sur les contradictions')],
            write: [String(cx.conclusion || inv.conclusion || '').trim().length > 40, T(String(cx.conclusion || '').trim() ? 'la conclusion est écrite' : 'pas encore de conclusion')]};
    }
    function proofHtml(c, o, H) {
        const done = obj(c.done), notes = obj(c.notes), hints = proofHints(ctxOf(H));
        const missing = GPS.filter(([k]) => !done[k]);
        const lis = GPS.map(([k, ic, n, help]) => { const ok = !!done[k], h = hints[k] || [false, ''];
            return `<li class="enq-k-gps is-${ok ? 'ok' : 'miss'}"><div class="enq-k-gps-h">${o.ro || o.plain ? `<span aria-hidden="true">${ok ? '✅' : '❗'}</span>` : `<input type="checkbox" data-enq-k-gps="${k}"${ok ? ' checked' : ''} aria-label="${esc(T(n))}">`} <b>${ic} ${esc(T(n))}</b>${ok ? '' : ` <span class="ui-badge is-red">${esc(T('manque'))}</span>`}${o.ro || o.plain ? '' : `<span class="enq-k-acts">${mini(`data-enq-k-gps-note="${k}"`, '✎', T('Note'))}</span>`}</div>
                <small class="muted">${esc(T(help))}</small><br><small class="enq-k-hint${h[0] ? ' is-good' : ''}">💡 ${esc(h[1])}</small>${notes[k] ? `<p class="enq-k-note">📝 ${esc(notes[k])}</p>` : ''}</li>`; }).join('');
        const head = missing.length ? `<p class="enq-k-warn">❗ ${esc(T('Il manque {n} élément(s) sur 5 : {l}', {n: missing.length, l: missing.map(x => T(x[2]).toLowerCase()).join(', ')}))}</p>` : `<p class="enq-k-okline">✅ ${esc(T('Les 5 éléments de la preuve sont réunis.'))}</p>`;
        return `${head}<ol class="enq-k-gpsl">${lis}</ol><p class="eb2-src muted"><small>${esc(T('Source : la norme de preuve généalogique (Genealogical Proof Standard)'))}</small> ${srcLink(H, GPS_URL, 'Board for Certification of Genealogists', o)}</p>`;
    }

    /* ═════════ 🎯 Prochaine étape conseillée ═════════ */
    function nextSteps(cx) {
        const out = [], items = arr(cx.items), custom = arr(cx.custom), td = today();
        items.forEach(i => { const f = obj(cx.fields?.(i.id)); if (f.due && !f.answered && f.due < td) out.push({k: `late:${i.id}`, ic: '⏰', w: 9, t: T('Relancer : « {t} » (réponse attendue le {d})', {t: i.title, d: dateFr(f.due)})}); });
        custom.filter(c => c.kind === 'mail').forEach(c => arr(c.mails).forEach(m => { if (!m.got && m.exp && m.exp < td) out.push({k: `mail:${m.id}`, ic: '✉️', w: 8, t: T('Relancer le courrier « {t} »', {t: [m.who, m.subj].filter(Boolean).join(' — ')})}); }));
        const open = items.filter(i => ['to_explore', 'promising', 'todo', 'doing'].includes(String(i.status)));
        open.slice(0, 3).forEach((i, n) => out.push({k: `piste:${i.id}`, ic: '🧭', w: 6 - n, t: T('Explorer la piste « {t} »', {t: i.title})}));
        custom.filter(c => c.kind === 'parishes').forEach(c => { const st = obj(c.st); if (!Object.values(st).includes('found')) out.push({k: `par:${c.id}`, ic: '⛪', w: 4, t: T('Voir les paroisses voisines (« {t} »)', {t: c.title || T('Paroisses voisines à voir')})}); });
        custom.filter(c => c.kind === 'depouil').forEach(c => { const n = arr(c.rows).filter(r => !Number(r.pid) && (r.nom || r.pre)).length; if (n) out.push({k: `dep:${c.id}`, ic: '📖', w: 5, t: T('Ajouter à la base les {n} acte(s) relevé(s)', {n})}); });
        if (!items.length && !arr(cx.neg).length) out.push({k: 'start', ic: '🚀', w: 7, t: T('Commencer par l’état civil : naissance, mariage, décès de la personne')});
        custom.filter(c => c.kind === 'proof').forEach(c => { const miss = GPS.filter(([k]) => !obj(c.done)[k]); if (miss.length && !open.length) out.push({k: `gps:${miss[0][0]}`, ic: '✅', w: 5, t: T('Preuve : {n}', {n: T(miss[0][2])})}); });
        if (items.length && !open.length && !String(cx.conclusion || '').trim()) out.push({k: 'conclude', ic: '✍️', w: 6, t: T('Toutes les pistes sont vues : écrire la conclusion')});
        return out.sort((a, b) => b.w - a.w);
    }
    function nextHtml(c, o, H) {
        const off = new Set(arr(c.off)), all = nextSteps(ctxOf(H)), list = all.filter(x => !off.has(x.k));
        const t = tools(o, off.size ? btn('data-enq-k-nx-reset', `↺ ${esc(T('Remontrer les {n} cachée(s)', {n: off.size}))}`) : '');
        const mine = ext.blocsEnquetes3?.nextMine?.(c, o) || ''; // 🎯 « Ma prochaine action » : une seule, en évidence, avec son rappel (heritage-blocs-enquetes-3.js)
        if (!list.length) return mine + empty('🎯', T(all.length ? 'Tout est fait ou mis de côté.' : 'Rien à conseiller pour l’instant : ajoute des pistes.')) + t;
        const [first, ...rest] = list, act = x => (o.ro || o.plain ? '' : `<span class="enq-k-acts">${mini(`data-enq-k-nx-off="${esc(x.k)}"`, '✓', T('Fait, ou pas maintenant'))}</span>`);
        return `${mine}${mine && arr(c.tasks)[0]?.t ? `<small class="muted">${esc(T('Conseillé d’après la page :'))}</small>` : ''}<p class="enq-k-next1"><span aria-hidden="true">${first.ic}</span> <b>${esc(first.t)}</b>${act(first)}</p>${rest.length ? `<ol class="enq-k-nextl">${rest.slice(0, 6).map(x => `<li>${x.ic} ${esc(x.t)}${act(x)}</li>`).join('')}</ol>` : ''}<small class="muted">${esc(T('D’après les pistes, les courriers et les autres blocs de la page.'))}</small>${t}`;
    }

    /* ═════════ 📤 Version à partager ═════════ */
    function shareHtml(c, o) {
        const t = tools(o, `${btn('data-enq-k-sh-make', `⟳ ${esc(T(c.out ? 'Refaire la version' : 'Préparer la version'))}`, c.out ? 'button small secondary' : 'button small')}${btn('data-enq-k-sh-intro', `✎ ${esc(T('Le mot d’introduction'))}`)}`);
        const view = c.out ? `<pre class="enq-k-share" data-i18n-off>${esc(c.out)}</pre>` : empty('📤', T('Rien de prêt : « Préparer la version » fait un texte simple, sans aucune personne vivante ni fiche confidentielle.'));
        const acts = c.out && !o.plain ? `<div class="enq-k-tools">${btn('data-enq-k-sh-copy', `📋 ${esc(T('Copier'))}`)}${btn('data-enq-k-sh-print', `🖨 ${esc(T('Imprimer'))}`)}</div>` : '';
        return `${c.at ? `<p class="muted"><small>${esc(T('Préparée le {d}', {d: dateFr(c.at)}))}</small></p>` : ''}${view}${acts}${t}`;
    }
    async function shareMake(H, ref) {
        const c = H.getC(ref) || {}, raw = String(H.shareText?.() || '').trim();
        const text = [c.intro ? String(c.intro).trim() : '', raw].filter(Boolean).join('\n\n');
        if (!text) return H.toast(T('Rien à partager pour l’instant.'));
        let out; try { out = (await post('kmask', {text}))?.out; } catch (error) { return H.toast(error.message, 'error'); }
        H.saveC(ref, x => { x.out = String(out || ''); x.at = today(); }, T('Version à partager prête (sans personne vivante)'));
    }
    function sharePrint(c, H) {
        const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${esc(c.title || T('Version à partager'))}</title><style>body{font-family:Georgia,serif;margin:0;color:#111}pre{white-space:pre-wrap;font-family:inherit;line-height:1.5}</style></head><body><h1>${esc(c.title || T('Version à partager'))}</h1><pre>${esc(c.out)}</pre></body></html>`;
        if (UI().openPrintDialog) return UI().openPrintDialog({title: c.title || T('Version à partager'), key: 'partage', zone: T('Version à partager'), margin: 14, options: [], html: () => html});
        const w = window.open('', '_blank'); if (!w) return H.toast(T('La fenêtre d’impression est bloquée.'), 'error'); w.document.write(html); w.document.close(); w.print(); // secours (sans LCNDA_UI)
    }

    /* ═════════ 📎 Fichiers joints ═════════ */
    const FILE_EXT = {pdf: '📕', xlsx: '📊', ods: '📊', csv: '📊', docx: '📄', odt: '📄', txt: '📄', eml: '✉️'};
    const FILE_MAX = 8e6;
    const size = n => (n >= 1e6 ? T('{n} Mo', {n: (n / 1e6).toLocaleString(lang(), {maximumFractionDigits: 1})}) : T('{n} ko', {n: Math.max(1, Math.round(n / 1e3))}));
    /** le type d'un fichier choisi : son extension (le serveur lit aussi le contenu) ; '' = refusé */
    const fileType = name => { const e = String(name || '').toLowerCase().split('.').pop(); return FILE_EXT[e] ? e : ''; };
    function filesHtml(c, o) {
        const files = arr(c.files);
        const t = tools(o, `${btn('data-enq-k-fi-add', `📎 ${esc(T('Joindre un fichier'))}`, 'button small')}<input type="file" hidden data-enq-k-fi-input accept=".pdf,.xlsx,.ods,.csv,.docx,.odt,.txt,.eml"><small class="muted">${esc(T('PDF, tableur, texte ou courriel (.eml), 8 Mo au plus'))}</small>`);
        if (!files.length) return empty('📎', T('Aucun fichier joint.')) + t;
        return `<ul class="enq-k-files">${files.map(f => `<li><span>${FILE_EXT[f.ty] || '📄'} ${o.plain ? `<b>${esc(f.n)}</b>` : `<a href="${esc(mediaSrc(f.f))}" download="${esc(f.n)}" data-enq-k-fi-dl>⤓ <b>${esc(f.n)}</b></a>`} <small class="muted">${esc(String(f.ty).toUpperCase())} · ${esc(size(Number(f.size) || 0))}${f.at ? ` · ${esc(dateFr(f.at))}` : ''}</small>${f.mail && !o.plain && !o.ro ? `<br><small class="enq-k-mail">📧 ${esc([f.mail.le ? dateFr(f.mail.le) : '', f.mail.de, f.mail.objet ? `« ${f.mail.objet} »` : ''].filter(Boolean).join(' · '))}</small>` : ''}${f.note ? `<br><small>📝 ${esc(f.note)}</small>` : ''}</span>${o.ro || o.plain ? '' : `<span class="enq-k-acts">${f.ty === 'eml' && window.LCNDA_EXT?.rangerMail ? mini(`data-enq-k-fi-mail="${esc(f.id)}"`, '📧', T('Ranger ce mail')) : ''}${mini(`data-enq-k-fi-note="${esc(f.id)}"`, '✎', T('Note'))}${mini(`data-enq-k-fi-del="${esc(f.id)}"`, '×', T('Retirer'))}</span>`}</li>`).join('')}</ul>${t}`;
    }
    async function fileUpload(H, ref, file) {
        if (!file) return;
        const ty = fileType(file.name);
        if (!ty) return H.toast(T('Type de fichier refusé : PDF, tableur (xlsx, ods, csv), texte (docx, odt, txt) ou courriel (.eml).'), 'error');
        if (file.size > FILE_MAX) return H.toast(T('Fichier trop gros (8 Mo au plus).'), 'error');
        if (!file.size) return H.toast(T('Fichier vide.'), 'error');
        const data = await new Promise(res => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(',')[1] || ''); fr.onerror = () => res(''); fr.readAsDataURL(file); });
        // 📧 un courriel (.eml) est lu ici, sur l'ordinateur : sa date, son expéditeur, son objet (app-ranger-mail-lire.js)
        let mail = null;
        if (ty === 'eml' && window.LCNDA_MAIL?.parseEml) { try { const m = window.LCNDA_MAIL.parseEml(new Uint8Array(await file.arrayBuffer())); mail = {le: m.date?.iso || '', de: (m.from ? window.LCNDA_MAIL.addrText(m.from) : '').slice(0, 200), objet: String(m.subject || '').slice(0, 300)}; if (!mail.le && !mail.de && !mail.objet) mail = null; } catch (_) { mail = null; } }
        let out; try { out = await post('perso_file', {investigation_id: H.invId?.() || 0, sheet_id: H.sheetId?.() || 0, name: file.name, data}); } catch (error) { return H.toast(error.message, 'error'); }
        H.saveC(ref, x => { x.files = [...arr(x.files), {id: uid('f'), f: out.f, n: out.n || file.name, size: out.size, ty: out.ty, at: today(), note: '', ...(mail ? {mail} : {})}].slice(0, 40); }, T('Fichier « {n} » joint', {n: out.n || file.name}));
    }

    /* ═════════ 💬 Fil de discussion ═════════ */
    const WHO_KEY = 'lcnda-fil-nom';
    const whoMem = () => { try { return localStorage.getItem(WHO_KEY) || ''; } catch (_) { return ''; } };
    const fmtAt = at => { if (!at) return ''; try { return new Date(at).toLocaleString(lang(), {day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'}); } catch (_) { return at; } };
    function threadHtml(c, o) {
        const posts = arr(c.posts);
        const form = o.ro || o.plain ? (o.ro && !o.plain ? `<p class="muted"><small>🔒 ${esc(T('Lecture seule (consultation ou appareil invité) : pour écrire, ouvre l’app sur l’ordinateur de la famille.'))}</small></p>` : '')
            : `<form class="enq-k-thform" data-enq-k-th-add><input name="who" maxlength="80" placeholder="${esc(T('Ton nom'))}" value="${esc(whoMem())}" aria-label="${esc(T('Ton nom'))}"><textarea name="t" rows="2" maxlength="4000" placeholder="${esc(T('Écrire un message…'))}" aria-label="${esc(T('Message'))}"></textarea><button type="submit" class="button small">${esc(T('Envoyer'))}</button></form>`;
        const list = posts.length ? `<ol class="enq-k-thread">${posts.map(m => `<li><p class="enq-k-thh"><b>${esc(m.who || T('Quelqu’un'))}</b> <small class="muted">${esc(fmtAt(m.at))}</small>${o.ro || o.plain ? '' : `<span class="enq-k-acts">${mini(`data-enq-k-th-del="${esc(m.id)}"`, '×', T('Retirer'))}</span>`}</p><p class="enq-k-tht">${esc(m.t).replace(/\n/g, '<br>')}</p></li>`).join('')}</ol>` : empty('💬', T('Aucun message.'));
        return list + form;
    }

    /* ═════════ 🔐 Bloc privé ═════════ */
    function privHtml(c, o, H) {
        if (o.plain) return ''; // jamais imprimé ni exporté
        if (o.ro) return ''; // (le serveur ne l'envoie même pas en consultation)
        const rich = H.rich ? H.rich(c.text || '') : `<p>${esc(c.text || '')}</p>`;
        return `<p class="enq-k-privnote">🔐 ${esc(T('Pour toi seul : jamais montré en consultation, jamais imprimé, exporté ni partagé.'))}</p>${String(c.text || '').trim() ? `<div class="enq-k-privtext">${rich}</div>` : empty('🔐', T('Rien d’écrit.'))}<div class="enq-k-tools">${btn('data-enq-k-priv-edit', `✎ ${esc(T('Écrire'))}`, 'button small')}</div>`;
    }

    /* ═════════ 🏷 Mots-clés ═════════ */
    let allTags = null;
    function tagsHtml(c, o) {
        const tags = arr(c.tags);
        const chips = tags.length ? `<p class="enq-k-tags">${tags.map(t => `<span class="enq-k-tag">🏷 ${esc(t)}${o.ro || o.plain ? '' : `<button type="button" class="enq-k-tagx" data-enq-k-tag-del="${esc(t)}" title="${esc(T('Retirer « {t} »', {t}))}" aria-label="${esc(T('Retirer « {t} »', {t}))}">×</button>`}</span>`).join(' ')}</p>` : empty('🏷', T('Aucun mot-clé.'));
        if (o.ro || o.plain) return chips;
        const known = arr(allTags).filter(t => !tags.some(x => x.toLowerCase() === t.toLowerCase())).slice(0, 30);
        return `${chips}<form class="enq-k-tagform" data-enq-k-tag-add><input name="t" maxlength="40" list="enq-k-tagl" placeholder="${esc(T('Un mot-clé, puis Entrée'))}" aria-label="${esc(T('Un mot-clé'))}"><datalist id="enq-k-tagl">${known.map(t => `<option value="${esc(t)}">`).join('')}</datalist><button type="submit" class="button small">＋</button></form><small class="muted">${esc(T('Les mots-clés filtrent la liste (enquêtes ou fiches).'))}</small>`;
    }
    const loadTags = () => get('ktags').then(r => { const x = r?.result || r || {}; const s = new Set(); [...Object.values(obj(x.inv)), ...Object.values(obj(x.sheets))].forEach(l => arr(l).forEach(t => s.add(t))); allTags = [...s].sort((a, b) => a.localeCompare(b, 'fr')); return x; }).catch(() => null);

    /* ═════════ les corps ═════════ */
    function body(c, o, H, ref) {
        lastH = H;
        switch (c.kind) {
            case 'cands': return candsHtml(c, o, H);
            case 'parishes': return parishesHtml(c, o, H);
            case 'depouil': return depouilHtml(c, o, H);
            case 'dnam': return dnamHtml(c, o, H);
            case 'epoque': return epoqueHtml(c, o, H);
            case 'press': return pressHtml(c, o, H);
            case 'datecalc': return datecalcHtml(c, o, H);
            case 'proof': return proofHtml(c, o, H);
            case 'next': return nextHtml(c, o, H);
            case 'share': return shareHtml(c, o, H);
            case 'files': return filesHtml(c, o, H);
            case 'thread': return threadHtml(c, o, H);
            case 'priv': return privHtml(c, o, H, ref);
            case 'tags': return tagsHtml(c, o, H);
        }
        return '';
    }
    const reportCss = '.enq-k-cands td,.enq-k-cands th{vertical-align:top}.enq-k-cands .is-base{background:#eef3ff}.enq-k-par,.enq-k-dna,.enq-k-press,.enq-k-files,.enq-k-thread,.enq-k-gpsl,.enq-k-nextl,.enq-k-calcs{margin:3pt 0;padding-left:14pt}'
        + '.enq-k-gps.is-miss b{color:#b42318}.enq-k-share{white-space:pre-wrap;font-family:inherit}.enq-k-prx{border-left:2pt solid #999;margin:2pt 0;padding-left:6pt}.enq-k-tag{border:1px solid #333;padding:0 4pt;margin-right:3pt}';

    /* ═════════ les gestes ═════════ */
    function bind(page, H, K) {
        const {rerender, refOf, ro} = K;
        lastH = H;
        const cOf = el => { const ref = refOf(el); return ref ? [ref, H.getC(ref)] : ['', null]; };
        for (const k of [...cache.keys()]) if (/^(kcand|kpar|kepoque):/.test(k)) cache.delete(k); // 🔄 relu à chaque ouverture
        const hydrate = () => page.querySelectorAll('[data-enq-k-load]:not([data-enq-k-busy])').forEach(el => {
            const [ref, c] = cOf(el); if (!c || !KINDS[c.kind]) return; el.dataset.enqKBusy = '1';
            const all = needOf(c, H), want = all.find(x => x[0] === el.dataset.enqKLoad) || all[0]; if (!want) return;
            load(want[0], want[1]).then(() => rerender(ref));
        });
        const calc = () => page.querySelectorAll('.h-fi-kit [data-eb2-dates], .enq-k-part [data-eb2-dates]').forEach(b => ext.enqBlocs2?.datesCalc?.(b));
        hydrate(); calc(); page.addEventListener('enq-k-drawn', () => { hydrate(); calc(); });
        if (page.querySelector('[data-enq-k-tag-add]') && !allTags) loadTags().then(() => page.querySelectorAll('[data-enq-k-tag-add]').forEach(f => { const r = refOf(f); if (r) rerender(r); }));
        page.addEventListener('input', ev => { const t = ev.target; if (t.matches?.('[data-eb2-dt]') && t.closest('.h-fi-kit')) ext.enqBlocs2?.datesCalc?.(t.closest('[data-eb2-dates]')); });
        page.addEventListener('click', async ev => {
            const t = ev.target.closest('button'); if (!t || !page.contains(t)) return;
            const d = t.dataset, [ref, c] = cOf(t); if (!ref || !c || !KINDS[c.kind]) return;
            if (d.enqKShCopy !== undefined) { try { await navigator.clipboard.writeText(String(c.out || '')); H.toast(T('Copié : colle-le dans un courriel ou un message.')); } catch (_) { H.toast(T('Copie impossible ici : sélectionne le texte.'), 'error'); } return; }
            if (d.enqKShPrint !== undefined) return sharePrint(c, H);
            if (ro()) return;
            // 👥
            if (d.enqKCandAdd !== undefined) { const it = await pickOne('person', T('Un candidat')); if (!it) return; if (arr(c.pp).some(p => Number(p.id) === it.id)) return H.toast(T('Déjà comparé.')); if (Number(ctxOf(H).personId) === it.id) return H.toast(T('C’est la personne de l’enquête.'));
                return H.saveC(ref, x => { x.pp = [...arr(x.pp), it].slice(0, 3); }, T('« {n} » ajouté(e) aux candidats', {n: it.n})); }
            if (d.enqKCandSugg) { const id = Number(d.enqKCandSugg), n = d.n || ''; return H.saveC(ref, x => { if (!arr(x.pp).some(p => Number(p.id) === id)) x.pp = [...arr(x.pp), {id, n}].slice(0, 3); }, T('« {n} » ajouté(e) aux candidats', {n})); }
            if (d.enqKCandRm) return H.saveC(ref, x => { x.pp = arr(x.pp).filter(p => Number(p.id) !== Number(d.enqKCandRm)); }, T('Candidat retiré'));
            if (d.enqKCandNote !== undefined) { const v = await askText(T('Note'), T('Ce que tu en penses'), c.note || '', true); if (v === null || v === undefined) return; return H.saveC(ref, x => { x.note = String(v).trim().slice(0, 2000); }, T('Note enregistrée')); }
            // ⛪
            if (d.enqKParPlace !== undefined) { const it = await pickOne('place', T('Le lieu où on cherche')); if (!it) return; return H.saveC(ref, x => { x.pl = it.id; x.n = it.n; }, T('Paroisses autour de « {n} »', {n: it.n})); }
            // 📖
            if (d.enqKDepReg !== undefined) { const r = obj(c.reg), dlg = H.dialog('enq-k-dep-dlg', T('DÉPOUILLEMENT'), `📖 ${T('Le registre')}`, `<div class="form-grid enq-k-form"><label>${esc(T('Cote'))}<input name="cote" maxlength="80" value="${esc(r.cote || '')}" placeholder="3 E 145/2"></label><label>${esc(T('Années'))}<input name="ans" maxlength="40" value="${esc(r.ans || '')}" placeholder="1780-1792"></label><label class="span-2">${esc(T('Paroisse ou commune'))}<input name="lieu" maxlength="120" value="${esc(r.lieu || '')}"></label></div>`);
                dlg.querySelector('form').addEventListener('submit', e2 => { e2.preventDefault(); const f = e2.target, reg = {cote: f.cote.value.trim(), ans: f.ans.value.trim(), lieu: f.lieu.value.trim()}; dlg.close(); H.saveC(ref, x => { x.reg = reg; }, T('Registre enregistré')); }); return; }
            if (d.enqKDepAdd !== undefined) return depRowDialog(H, ref, '');
            if (d.enqKDepEdit) return depRowDialog(H, ref, d.enqKDepEdit);
            if (d.enqKDepDel) return H.saveC(ref, x => { x.rows = arr(x.rows).filter(r => r.id !== d.enqKDepDel); }, T('Acte retiré du relevé'));
            if (d.enqKDepBase !== undefined) return depToBase(H, ref);
            // 🧬
            if (d.enqKDnaPick !== undefined) return dnaPickDialog(H, ref);
            if (d.enqKDnaHand !== undefined) return dnaHandDialog(H, ref);
            if (d.enqKDnaDel) return H.saveC(ref, x => { x.ms = arr(x.ms).filter(m => m.id !== d.enqKDnaDel); }, T('Correspondance retirée'));
            if (d.enqKDnaAnc) { const it = await pickOne('person', T('Ancêtre commun supposé')); if (!it) return; return H.saveC(ref, x => { const m = arr(x.ms).find(y => y.id === d.enqKDnaAnc); if (m) m.anc = it; }, T('Ancêtre commun supposé : {n}', {n: it.n})); }
            if (d.enqKDnaSug !== undefined) { const v = await askText(T('Ce qu’elles suggèrent'), T('Ce que ces correspondances suggèrent'), c.sug || ''); if (v === null || v === undefined) return; return H.saveC(ref, x => { x.sug = String(v).trim().slice(0, 2000); }, T('Enregistré')); }
            if (d.enqKDnaNote) { const m0 = arr(c.ms).find(x => x.id === d.enqKDnaNote); if (!m0) return; const v = await askText(T('Note'), T('Note'), m0.note || ''); if (v === null || v === undefined) return; return H.saveC(ref, x => { const m = arr(x.ms).find(y => y.id === m0.id); if (m) m.note = String(v).trim().slice(0, 600); }, T('Note enregistrée')); }
            // 🌍
            if (d.enqKEpSet !== undefined) return epoqueDialog(H, ref);
            // 📰
            if (d.enqKPrAdd !== undefined) return pressDialog(H, ref, d.enqKPrAdd);
            if (d.enqKPrDel) return H.saveC(ref, x => { x.arts = arr(x.arts).filter(a => a.id !== d.enqKPrDel); }, T('Article retiré'));
            // 🧮
            if (d.enqKDcKeep !== undefined) { const box = page.querySelector(`[data-enq-cbody="${CSS.escape(ref)}"] [data-eb2-dates]`); if (!box) return;
                const lines = [...box.querySelectorAll('fieldset')].map(fs => { const out = fs.querySelector('output')?.textContent.trim(); return out ? `${fs.querySelector('legend')?.textContent.trim()} : ${[...fs.querySelectorAll('input, select')].map(i => (i.tagName === 'SELECT' ? i.selectedOptions[0]?.textContent : i.value)).join(' ')} ${out}` : ''; }).filter(Boolean);
                if (!lines.length) return; return H.saveC(ref, x => { x.calcs = [...arr(x.calcs), ...lines.map(l => ({id: uid('k'), t: l.slice(0, 300)}))].slice(-100); }, T('{n} résultat(s) gardé(s)', {n: lines.length})); }
            if (d.enqKDcDel) return H.saveC(ref, x => { x.calcs = arr(x.calcs).filter(k => k.id !== d.enqKDcDel); }, T('Calcul retiré'));
            // ✅
            if (d.enqKGpsNote) { const k = d.enqKGpsNote, g = GPS.find(x => x[0] === k); if (!g) return; const v = await askText(T(g[2]), T('Note'), obj(c.notes)[k] || '', true); if (v === null || v === undefined) return; return H.saveC(ref, x => { x.notes = obj(x.notes); const s = String(v).trim().slice(0, 1000); if (s) x.notes[k] = s; else delete x.notes[k]; }, T('Note enregistrée')); }
            // 🎯
            if (d.enqKNxOff) return H.saveC(ref, x => { x.off = [...new Set([...arr(x.off), d.enqKNxOff])].slice(-100); }, T('Étape mise de côté'));
            if (d.enqKNxReset !== undefined) return H.saveC(ref, x => { x.off = []; }, T('Toutes les étapes remontrées'));
            // 📤
            if (d.enqKShMake !== undefined) return shareMake(H, ref);
            if (d.enqKShIntro !== undefined) { const v = await askText(T('Le mot d’introduction'), T('Quelques mots pour la famille'), c.intro || '', true); if (v === null || v === undefined) return; return H.saveC(ref, x => { x.intro = String(v).trim().slice(0, 2000); }, T('Introduction enregistrée')); }
            // 📎
            if (d.enqKFiAdd !== undefined) return t.parentElement.querySelector('[data-enq-k-fi-input]')?.click();
            if (d.enqKFiMail) { const f0 = arr(c.files).find(x => x.id === d.enqKFiMail); if (!f0 || !window.LCNDA_EXT?.rangerMail) return; // 📧 le ranger (app-ranger-mail.js)
                try { const r = await fetch(mediaSrc(f0.f), {credentials: 'same-origin'}); if (!r.ok) throw new Error(T('Fichier introuvable.')); return window.LCNDA_EXT.rangerMail.openFile(new File([await r.blob()], f0.n || 'mail.eml', {type: 'message/rfc822'})); } catch (error) { return H.toast(error.message, 'error'); } }
            if (d.enqKFiDel) return H.saveC(ref, x => { x.files = arr(x.files).filter(f => f.id !== d.enqKFiDel); }, T('Fichier retiré du bloc'));
            if (d.enqKFiNote) { const f0 = arr(c.files).find(x => x.id === d.enqKFiNote); if (!f0) return; const v = await askText(T('Note'), T('Note'), f0.note || ''); if (v === null || v === undefined) return; return H.saveC(ref, x => { const f = arr(x.files).find(y => y.id === f0.id); if (f) f.note = String(v).trim().slice(0, 300); }, T('Note enregistrée')); }
            // 💬
            if (d.enqKThDel) return H.saveC(ref, x => { x.posts = arr(x.posts).filter(m => m.id !== d.enqKThDel); }, T('Message retiré'));
            // 🔐
            if (d.enqKPrivEdit !== undefined) { const v = await askText(T('Bloc privé'), T('Pour toi seul'), c.text || '', true); if (v === null || v === undefined) return; return H.saveC(ref, x => { x.text = String(v).slice(0, 60000); }, T('Bloc privé enregistré')); }
            // 🏷
            if (d.enqKTagDel) return H.saveC(ref, x => { x.tags = arr(x.tags).filter(y => y !== d.enqKTagDel); }, T('Mot-clé « {t} » retiré', {t: d.enqKTagDel}));
        });
        page.addEventListener('change', ev => {
            const el = ev.target, [ref, c] = cOf(el); if (!ref || !c || !KINDS[c.kind] || ro()) return;
            if (el.matches('[data-enq-k-par-st]')) { const k = el.dataset.enqKParSt, v = PAR_ST.find(x => x[0] === el.value) || PAR_ST[0]; return H.saveC(ref, x => { x.st = obj(x.st); if (v[0] === 'todo') delete x.st[k]; else x.st[k] = v[0]; }, T('Paroisse : {s}', {s: T(v[2])})); }
            if (el.matches('[data-enq-k-par-km]')) { const km = Number(el.value) || 12; return H.saveC(ref, x => { x.km = km; }, T('Rayon : {n} km', {n: km})); }
            if (el.matches('[data-enq-k-ep-local]')) { const on = el.checked; return H.saveC(ref, x => { x.local = on; }, T(on ? 'Seulement près du lieu' : 'Tout le pays')); }
            if (el.matches('[data-enq-k-gps]')) { const k = el.dataset.enqKGps, on = el.checked, g = GPS.find(x => x[0] === k); return H.saveC(ref, x => { x.done = obj(x.done); if (on) x.done[k] = true; else delete x.done[k]; }, T(on ? '« {n} » : fait' : '« {n} » : à faire', {n: T(g?.[2] || '')})); }
            if (el.matches('[data-enq-k-fi-input]')) { const f = el.files?.[0]; el.value = ''; return fileUpload(H, ref, f); }
        });
        page.addEventListener('submit', ev => {
            const f = ev.target.closest('[data-enq-k-th-add], [data-enq-k-tag-add]'); if (!f) return;
            ev.preventDefault(); const ref = refOf(f); if (!ref || ro()) return;
            if (f.matches('[data-enq-k-th-add]')) {
                const text = f.elements.t.value.trim(), who = f.elements.who.value.trim().slice(0, 80); if (!text) return H.fail(f.elements.t, T('Écris le message.'));
                try { localStorage.setItem(WHO_KEY, who); } catch (_) {}
                return H.saveC(ref, x => { x.posts = [...arr(x.posts), {id: uid('m'), at: new Date().toISOString(), who, t: text.slice(0, 4000)}].slice(-500); }, T('Message ajouté'));
            }
            const tag = f.elements.t.value.trim().replace(/[\s,;#]+/g, ' ').slice(0, 40); if (!tag) return H.fail(f.elements.t, T('Écris un mot-clé.'));
            const c = H.getC(ref); if (arr(c?.tags).some(x => x.toLowerCase() === tag.toLowerCase())) return H.toast(T('Déjà là.'));
            if (allTags && !allTags.includes(tag)) allTags.push(tag);
            return H.saveC(ref, x => { x.tags = [...arr(x.tags), tag].slice(0, 30); }, T('Mot-clé « {t} » ajouté', {t: tag}));
        });
    }

    const X = ext.blocsCommuns;
    if (!X?.add) { console.warn('LCNDA : heritage-blocs-communs.js doit être chargé avant heritage-blocs-communs3.js'); return; }
    X.add({KINDS, HOSTS, GROUP, ENQ_GROUP, LIB, NOPART, fresh, skeleton, body, bind, prep, reportCss});
    ext.blocsCommuns3 = {KINDS, HOSTS, LIB, NOPART, fresh, skeleton, body, cmGuess, fileType, nextSteps, proofHints, GPS, loadTags}; // pour les essais (et 🏷 les filtres des listes)
})();
