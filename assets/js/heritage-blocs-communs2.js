/* LCNDA — 🧱 La bibliothèque commune des blocs riches, deuxième partie (branchée sur heritage-blocs-communs.js par add()).
 *  Pour l'enquête ET les fiches (HOSTS) :
 *  🗺 Carte                : des lieux de la base (coordonnées relues dans la base) ou des points libres, une note chacun ;
 *                            le même fond de carte hors ligne que « Carte des pistes » (rien ne part sur Internet) ;
 *  🔎 Recherche enregistrée : une question en français sur la base (le moteur de « Poser une question », ask_question),
 *                            relancée à chaque ouverture ; en consultation, ni vivant ni fiche confidentielle ;
 *  ✂ Extrait d'acte        : les lignes choisies d'un acte de l'Atelier de transcription (la fenêtre des tableaux,
 *                            heritage-board-tx.js) : la bande de l'image et sa transcription dessous ;
 *  ⚖ Grille des sources    : des faits (lignes) × des sources de la base (colonnes) ; chaque case dit ce que dit la source,
 *                            vert quand les sources s'accordent, rouge quand l'une dit autre chose ;
 *  🌳 Petit arbre          : des personnes choisies, reliées par leurs liens de parenté calculés dans la base (clic = la fiche) ;
 *  🔀 Arbre des hypothèses : « si … alors … » en branches, indices pour / contre (sources, pièces), état — « Débat / hypothèses »
 *                            dans une fiche ;
 *  🔗 Lien vers une enquête : son état, ses pistes faites, sa conclusion ; un clic l'ouvre ;
 *  🎙 Note vocale          : enregistrée dans le navigateur (MediaRecorder), gardée sur ce poste avec l'enquête ou la fiche ;
 *                            le bouton n'apparaît pas si le navigateur ne sait pas enregistrer ;
 *  ✍️ Croquis              : un dessin à main levée (le pinceau des tableaux, boardsInternals.drawSvg), imprimé tel quel.
 *  Pour l'enquête seulement : 🧷 Kanban (glisser, ou ← → / Alt + ← → au clavier ; colonnes renommables) · 📅 Échéancier (chaque
 *  tâche a son rappel : les Rappels de l'app) · ✉️ Courriers (réponse attendue → un rappel ; la lettre de demande aux archives
 *  à remplir, 🖨 imprimer, 📋 copier) · ⏱ Temps passé (▶ / ■ et des séances notées à la main, le total).
 *  📊 Diagramme : pas de sorte en plus — le bloc « Diagramme » des Fiches (« Comme dans les fiches » dans l'enquête).
 * Vérifié côté serveur par lib/enquetes_plus.php (enqp_custom_clean / enqp_custom_kiosk), pour les deux hôtes. Chaque geste : ↶ Annuler. */
(() => {
    'use strict';
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m))); // 🌐 app-i18n.js
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const UI = () => window.LCNDA_UI || {};
    const P = () => window.LCNDA_PICKER || {};
    const BT = () => ext.boardTx || null;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const arr = v => (Array.isArray(v) ? v : []);
    const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
    const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const kioskOn = () => document.body.classList.contains('is-kiosk');
    const get = (op, q = {}) => A().api('enquetes_plus', {op, ...q});
    const post = (op, body = {}) => A().api('enquetes_plus', {}, {method: 'POST', body: {op, ...body}}).then(r => (r && r.result !== undefined ? r.result : r));
    const btn = (attrs, html, cls = 'button small secondary', title = '') => `<button type="button" class="${cls}" ${attrs}${title ? ` title="${esc(title)}" aria-label="${esc(title)}"` : ''}>${html}</button>`;
    const mini = (attrs, html, title) => btn(attrs, html, 'icon-button small', title);
    const empty = (ico, text) => `<p class="empty-line"><span class="empty-line-ico" aria-hidden="true">${ico}</span><span class="empty-line-text">${esc(text)}</span></p>`;
    const tools = (o, html) => (o.ro || o.plain ? '' : `<div class="enq-k-tools">${html}</div>`);
    const pad = n => String(n).padStart(2, '0');
    const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
    const ymd = v => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : '');
    const dateFr = v => { const d = ymd(v); if (!d) return ''; try { return new Date(d + 'T12:00:00').toLocaleDateString(document.documentElement.lang || 'fr-FR', {day: 'numeric', month: 'long', year: 'numeric'}); } catch (_) { return d; } };
    const hm = min => { const m = Math.max(0, Math.round(Number(min) || 0)); return m >= 60 ? T('{h} h {m}', {h: Math.floor(m / 60), m: pad(m % 60)}) : T('{m} min', {m}); };
    /** « 90 », « 1 h 30 », « 1h30 », « 1:30 » → des minutes ; null si illisible */
    const readMinutes = v => { const s = String(v || '').trim().toLowerCase().replace(',', '.'); let m;
        if ((m = s.match(/^(\d+(?:\.\d+)?)\s*(?:min|mn|m)?$/))) return Math.round(Number(m[1]));
        if ((m = s.match(/^(\d+)\s*(?:h|:)\s*(\d{1,2})?\s*(?:min|mn)?$/))) return Number(m[1]) * 60 + Number(m[2] || 0);
        if ((m = s.match(/^(\d+(?:\.\d+)?)\s*h$/))) return Math.round(Number(m[1]) * 60);
        return null; };
    const askText = async (title, label, value = '', multi = false) => { if (A().askText) return A().askText({title, label, value, multiline: multi}); const v = window.prompt(label, value); return v; };
    const fold = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[\s.,;:!?'’"«»()-]+/g, ' ').trim();

    const KINDS = {map: ['🗺', 'Carte de l’enquête'], query: ['🔎', 'Recherche enregistrée'], excerpt: ['✂', 'Extrait d’acte'], grid: ['⚖', 'Grille des sources'], kanban: ['🧷', 'Kanban'],
        sched: ['📅', 'Échéancier'], mail: ['✉️', 'Courriers'], chrono: ['⏱', 'Temps passé'], ptree: ['🌳', 'Petit arbre'], htree: ['🔀', 'Arbre des hypothèses'],
        inv: ['🔗', 'Lien vers une enquête'], voice: ['🎙', 'Note vocale'], sketch: ['✍️', 'Croquis']};
    const LIB = [
        ['map', 'Les lieux candidats et ceux déjà cherchés, en couleur, sur une carte hors ligne'],
        ['query', 'Une question sur la base, relancée à chaque ouverture'],
        ['excerpt', 'Les lignes d’un acte transcrit : la bande de l’image et le texte dessous'],
        ['grid', 'Des faits × des sources : ce que dit chacune, en vert quand elles s’accordent'],
        ['kanban', 'Des cartes à glisser : À faire, En cours, Fait'],
        ['sched', 'Des tâches datées, chacune avec son rappel'],
        ['mail', 'Suivi des courriers (envoyé, reçu, relance) et courrier type prêt à envoyer aux archives ou à la mairie'],
        ['chrono', 'Ton chronomètre et des séances notées à la main, le total'],
        ['ptree', 'Des personnes choisies, reliées par leurs liens de parenté'],
        ['htree', 'Si … alors … : des branches, leurs indices pour et contre'],
        ['inv', 'Une autre enquête : son état, ses pistes, sa conclusion'],
        ['voice', 'Une note dite au micro, gardée avec l’enquête'],
        ['sketch', 'Un dessin à main levée'],
    ];
    const BOTH = ['enquete', 'fiche'], ENQ = ['enquete'];
    const HOSTS = {map: BOTH, query: BOTH, excerpt: BOTH, grid: BOTH, kanban: ENQ, sched: ENQ, mail: ENQ, chrono: ENQ, ptree: BOTH, htree: BOTH, inv: BOTH, voice: BOTH, sketch: BOTH};
    const LABELS = {fiche: {htree: ['🔀', 'Débat / hypothèses']}};
    const GROUP = {map: 'montrer', query: 'relier', excerpt: 'sourcer', grid: 'sourcer', kanban: 'organiser', sched: 'organiser', mail: 'organiser', chrono: 'organiser', ptree: 'montrer', htree: 'debattre', inv: 'relier', voice: 'montrer', sketch: 'montrer'};
    const ENQ_GROUP = {map: 'search', query: 'search', excerpt: 'conclude', grid: 'conclude', kanban: 'organize', sched: 'organize', mail: 'organize', chrono: 'organize', ptree: 'person', htree: 'conclude', inv: 'search', voice: 'organize', sketch: 'organize'};
    const COLS0 = () => [{id: uid('k'), n: T('À faire')}, {id: uid('k'), n: T('En cours')}, {id: uid('k'), n: T('Fait')}];
    function fresh(kind) {
        switch (kind) {
            case 'map': return {pts: []};
            case 'query': return {q: '', max: 20};
            case 'excerpt': return {its: []};
            case 'grid': return {facts: ['Naissance', 'Parents', 'Lieu'].map(n => ({id: uid('k'), n: T(n)})), srcs: [], cells: {}};
            case 'kanban': return {cols: COLS0(), cards: []};
            case 'sched': return {tasks: []};
            case 'mail': return {mails: [], tpl: {}};
            case 'chrono': return {run: '', ents: []};
            case 'ptree': return {pp: []};
            case 'htree': return {nodes: []};
            case 'inv': return {iid: 0, n: ''};
            case 'voice': return {notes: []};
            case 'sketch': return {strokes: [], vw: 800, vh: 400};
        }
        return {};
    }
    /** ⭐ Par défaut, modèles sans contenu : la forme seulement (faits de la grille, colonnes du kanban, question, modèle de lettre) */
    function skeleton(c) {
        switch (c.kind) {
            case 'grid': return {facts: arr(c.facts).map(f => ({id: f.id, n: f.n})), srcs: [], cells: {}};
            case 'kanban': return {cols: arr(c.cols).map(x => ({id: x.id, n: x.n})), cards: []};
            case 'query': return {q: String(c.q || ''), max: Number(c.max) || 20};
            case 'mail': return {mails: [], tpl: {...obj(c.tpl)}};
        }
        return fresh(c.kind);
    }

    /* ═════════ ce qui est lu dans la base : gardé le temps d'une ouverture de la page ═════════ */
    const cache = new Map(), pending = new Map();
    const needOf = c => {
        switch (c.kind) {
            case 'query': return String(c.q || '').trim() ? [[`q:${String(c.q).trim()}`, () => get('kq', {q: String(c.q).trim(), max: Number(c.max) || 20})]] : [];
            case 'ptree': { const ids = arr(c.pp).map(p => Number(p.id)).filter(Boolean); return ids.length ? [[`kin:${ids.join(',')}`, () => get('kin', {ids: ids.join(',')})]] : []; }
            case 'inv': return Number(c.iid) ? [[`inv:${Number(c.iid)}`, () => get('kinv', {iid: Number(c.iid)})]] : [];
            case 'compose': return arr(c.parts).flatMap(needOf);
        }
        return [];
    };
    function load(key, fn) {
        if (cache.has(key)) return Promise.resolve(cache.get(key));
        if (!pending.has(key)) pending.set(key, Promise.resolve().then(fn).then(r => ({ok: true, r: r && r.result !== undefined ? r.result : r}), e => ({ok: false, err: e?.message || String(e)})).then(v => { cache.set(key, v); pending.delete(key); return v; }));
        return pending.get(key);
    }
    const prep = list => Promise.all(arr(list).flatMap(needOf).map(([k, fn]) => load(k, fn)));
    const wait = key => `<p class="muted enq-k-wait" data-enq-k-load="${esc(key)}">⏳ ${esc(T('Chargement…'))}</p>`;
    const failed = v => empty('⚠️', v.err || T('Introuvable.'));

    /* ═════════ 🗺 Carte de l'enquête ═════════ */
    const hasGeo = p => p.lat !== null && p.lat !== '' && p.lon !== null && p.lon !== '' && Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lon));
    /* 🎯 chaque lieu : candidat (à chercher), cherché sans résultat, trouvé — en couleur sur la carte et dans la liste (heritage-blocs-enquetes-3.js) */
    const PT_ST = [['', '📍', 'Lieu'], ['cand', '❔', 'Lieu candidat'], ['none', '∅', 'Cherché : rien'], ['found', '✅', 'Trouvé ici']];
    const ptSt = p => PT_ST.find(x => x[0] === (p.st || '')) || PT_ST[0];
    function mapHtml(c, o, H) {
        const pts = arr(c.pts), geo = pts.filter(hasGeo), anySt = pts.some(p => p.st);
        const t = tools(o, `${btn('data-enq-k-map-place', `＋ 📍 ${esc(T('Un lieu de la base'))}`, 'button small')}${btn('data-enq-k-map-free', `＋ ⌖ ${esc(T('Un point libre'))}`)}`);
        if (!pts.length) return empty('🗺', T('Aucun lieu sur la carte.')) + t;
        const map = !o.plain && geo.length && H.pinsMap ? H.pinsMap(geo.map(p => ({lat: Number(p.lat), lon: Number(p.lon), name: p.n, labels: [...(p.st ? [T(ptSt(p)[2])] : []), ...(p.note ? [p.note] : [])], kind: p.st ? `pt is-st-${p.st}` : 'pt'})), 700) : '';
        const stBtn = p => { const [, ic, l] = ptSt(p); return o.ro || o.plain ? (p.st ? ` <span class="enq-k-ptst is-${esc(p.st)}">${ic} ${esc(T(l))}</span>` : '') : ` <button type="button" class="enq-k-ptst is-${esc(p.st || 'none-set')}" data-enq-k-pt-st="${esc(p.id)}" title="${esc(T('Changer : candidat, cherché sans résultat, trouvé'))}">${ic} ${esc(T(l))}</button>`; };
        const legend = anySt ? `<p class="enq-k-ptlegend">${PT_ST.slice(1).map(([k, ic, l]) => `<span class="enq-k-ptst is-${k}">${ic} ${esc(T(l))} · ${pts.filter(p => p.st === k).length}</span>`).join('')}</p>` : '';
        const list = `${legend}<ol class="enq-map-legend enq-k-maplist">${pts.map(p => `<li data-enq-k-pt="${esc(p.id)}" class="${p.st ? `is-st-${esc(p.st)}` : ''}">📍 ${Number(p.pl) > 0 && !o.plain ? `<button type="button" class="enq-link-btn" data-enq-k-open="place:${Number(p.pl)}"><b>${esc(p.n)}</b></button>` : `<b>${esc(p.n)}</b>`}${p.note ? ` — ${esc(p.note)}` : ''}${hasGeo(p) ? '' : ` <small class="muted">${esc(T('(sans coordonnées)'))}</small>`}${stBtn(p)}${o.ro || o.plain ? '' : ` ${mini(`data-enq-k-pt-note="${esc(p.id)}"`, '✎', T('Note'))}${mini(`data-enq-k-pt-del="${esc(p.id)}"`, '×', T('Retirer'))}`}</li>`).join('')}</ol>`;
        return `${map}${list}${o.plain ? '' : `<small class="muted">${esc(T('Fond de carte hors ligne : rien ne part sur Internet.'))}</small>`}${t}`;
    }
    /** « 45,27 ; 1,77 » ou « 45.27, 1.77 » → [lat, lon] */
    const readLatLon = s => { const m = String(s || '').trim().match(/^(-?\d+(?:[.,]\d+)?)\s*[;,\s]\s*(-?\d+(?:[.,]\d+)?)$/); if (!m) return null; const lat = Number(m[1].replace(',', '.')), lon = Number(m[2].replace(',', '.')); return Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? [lat, lon] : null; };
    function freePointDialog(H, ref) {
        const dlg = H.dialog('enq-k-pt-dlg', T('CARTE DE L’ENQUÊTE'), `⌖ ${T('Un point libre')}`, `<div class="form-grid"><label class="span-2">${esc(T('Nom'))}<input name="n" maxlength="120" required></label><label class="span-2">${esc(T('Latitude, longitude'))}<input name="ll" maxlength="60" inputmode="decimal" placeholder="45,267 ; 1,771"></label><label class="span-2">${esc(T('Note'))}<input name="note" maxlength="300"></label></div><small class="muted">${esc(T('Les coordonnées se lisent sur la carte de l’app (clic droit) ou sur une carte papier.'))}</small>`);
        dlg.querySelector('form').addEventListener('submit', ev => {
            ev.preventDefault(); const f = ev.target, n = f.n.value.trim(); if (!n) return H.fail(f.n, T('Donne un nom au point.'));
            const ll = f.ll.value.trim() ? readLatLon(f.ll.value) : null; if (f.ll.value.trim() && !ll) return H.fail(f.ll, T('Deux nombres : la latitude puis la longitude (ex. 45,267 ; 1,771).'));
            dlg.close(); H.saveC(ref, x => { x.pts = [...arr(x.pts), {id: uid('m'), pl: 0, n: n.slice(0, 120), lat: ll ? ll[0] : null, lon: ll ? ll[1] : null, note: f.note.value.trim().slice(0, 300)}]; }, T('Point « {n} » ajouté', {n}));
        });
    }

    /* ═════════ 🔎 Recherche enregistrée ═════════ */
    function queryHtml(c, o) {
        const q = String(c.q || '').trim();
        const t = tools(o, `${btn('data-enq-k-q-edit', `✎ ${esc(T(q ? 'Changer la question' : 'Écrire la question'))}`, q ? 'button small secondary' : 'button small')}${q ? btn('data-enq-k-q-run', `↻ ${esc(T('Relancer', {ctx: 'run-again'}))}`) : ''}`);
        if (!q) return empty('🔎', T('Aucune question : par exemple « nés à Tulle entre 1850 et 1900 ».')) + t;
        const key = `q:${q}`, v = cache.get(key), head = `<p class="enq-k-qhead">🔎 <b>« ${esc(q)} »</b></p>`;
        if (!v) return head + wait(key) + t;
        if (!v.ok) return head + failed(v) + t;
        const r = obj(v.r), people = arr(r.people);
        const list = people.length ? `<ul class="enq-xlist enq-k-qres">${people.map(p => `<li>${Number(p.id) > 0 && !o.plain ? `<button type="button" class="enq-pp table-link" data-enq-pp="${Number(p.id)}">👤 ${esc(p.name)}</button>` : `👤 ${esc(p.name)}`}${p.years ? ` <small class="muted">${esc(p.years)}</small>` : ''}</li>`).join('')}</ul>` : '';
        return `${head}${r.answer ? `<p class="enq-k-qans">${esc(r.answer)}</p>` : ''}<p class="muted">${esc(T('{n} fiche(s) trouvée(s)', {n: Number(r.count) || 0}))}${Number(r.count) > people.length ? ` · ${esc(T('les {n} premières', {n: people.length}))}` : ''}${Number(r.hidden) ? ` · ${esc(T('{n} masquée(s) en consultation', {n: Number(r.hidden)}))}` : ''}</p>${list}${t}`;
    }

    /* ═════════ ✂ Extrait d'acte ═════════ */
    const mediaSrc = f => `media/${String(f || '').split('/').map(encodeURIComponent).join('/')}`;
    function txOne(it, o) {
        const f = it.f, iw = Number(it.iw) || 1000, ih = Number(it.ih) || 1400, lines = arr(it.txl), many = lines.length > 1;
        let pic = '';
        if (f) {
            if (it.tx === 'excerpt') {
                const sw = Math.max(2, Math.min(iw, ih) / 300);
                pic = `<svg class="enq-k-txpic is-full" viewBox="0 0 ${iw} ${ih}" role="img" aria-label="${esc(it.title || T('Extrait d’acte'))}"><image href="${esc(mediaSrc(f))}" width="${iw}" height="${ih}"/>${lines.flatMap(l => arr(l.z).map(r => `<rect x="${+r[0]}" y="${+r[1]}" width="${+r[2]}" height="${+r[3]}" fill="rgba(255,212,59,.35)" stroke="#e67700" stroke-width="${sw}"/>`)).join('')}</svg>`;
            } else {
                const cr = arr(it.crop).length === 4 ? it.crop.map(Number) : [0, 0, iw, ih];
                pic = `<svg class="enq-k-txpic" viewBox="${cr.join(' ')}" preserveAspectRatio="xMidYMid meet" style="aspect-ratio:${Math.max(1, cr[2])}/${Math.max(1, cr[3])}" role="img" aria-label="${esc(it.title || T('Extrait d’acte'))}"><image href="${esc(mediaSrc(f))}" width="${iw}" height="${ih}"/></svg>`;
            }
        } else pic = empty('🖼', T('Image de l’acte introuvable'));
        const text = it.showText !== false && lines.length ? `<div class="enq-k-txtext" data-i18n-off>${lines.map(l => `<p>${many ? `<b>${Number(l.n)}.</b> ` : ''}${esc(l.t)}</p>`).join('')}</div>` : '';
        return `<figure class="enq-k-tx">${pic}${text}${it.title ? `<figcaption><small>📜 ${esc(it.title)}</small>${o.plain || !Number(it.act_id) ? '' : ` ${mini(`data-enq-k-tx-act="${Number(it.act_id)}"`, '📜', T('Ouvrir dans l’Atelier de transcription'))}`}</figcaption>` : ''}</figure>`;
    }
    function excerptHtml(c, o) {
        const its = arr(c.its);
        const t = tools(o, `${btn('data-enq-k-tx-pick', `✂ ${esc(T(its.length ? 'Choisir d’autres lignes…' : 'Choisir un acte…'))}`, its.length ? 'button small secondary' : 'button small')}${its.length ? btn('data-enq-k-tx-clear', `× ${esc(T('Vider'))}`) : ''}`);
        if (!its.length) return empty('✂', T('Aucun extrait : choisis un acte transcrit, puis ses lignes.')) + t;
        return `<div class="enq-k-txs">${its.map(it => txOne(it, o)).join('')}</div>${t}`;
    }
    async function pickExcerpt(H, ref) {
        if (!BT()) return H.toast(T('L’Atelier de transcription n’est pas chargé.'), 'error');
        const c = H.getC(ref), had = arr(c?.its)[0];
        let actId = Number(had?.act_id) || 0;
        if (!actId) { const it = P().openPicker ? await P().openPicker({kind: 'act', title: T('Un acte transcrit')}) : null; actId = Number(it?.id) || 0; }
        if (!actId) return;
        let act; try { act = await BT().loadAct(actId); } catch (error) { return H.toast(error.message, 'error'); }
        act = act?.item || act?.act || act;
        const choice = await BT().pickLines(act, {eyebrow: T('EXTRAIT D’ACTE'), okLabel: T('Mettre dans le bloc'), pre: arr(c?.its).flatMap(it => arr(it.txl).map(l => l.n)), mode: had?.tx === 'excerpt' ? 'excerpt' : 'line'});
        if (!choice) return;
        const cx = await BT().cxFromAct(act, choice), its = cx.map(x => BT().specOf(x)).map(it => ({act_id: it.act_id, media_id: it.media_id, tx: it.tx, iw: it.iw, ih: it.ih, ...(it.crop ? {crop: it.crop} : {}), txl: it.txl, showText: it.showText, title: it.title, f: ''})).slice(0, 12);
        if (!its.length) return;
        H.saveC(ref, x => { x.its = its; }, T('Extrait d’acte : {n} ligne(s)', {n: its.reduce((n, it) => n + arr(it.txl).length, 0)}));
    }

    /* ═════════ ⚖ Grille des sources ═════════ */
    /** l'accord d'une ligne : la valeur la plus dite est « ok », les autres « diff » (rien quand une seule source parle) */
    function agree(vals) {
        const said = vals.filter(v => fold(v)); if (said.length < 2) return vals.map(() => '');
        const n = new Map(); said.forEach(v => n.set(fold(v), (n.get(fold(v)) || 0) + 1));
        const top = [...n.entries()].sort((a, b) => b[1] - a[1]), best = top[0][1], tie = top.filter(x => x[1] === best).length > 1;
        return vals.map(v => (!fold(v) ? '' : n.size === 1 ? 'ok' : tie ? 'diff' : fold(v) === top[0][0] ? 'ok' : 'diff'));
    }
    function gridHtml(c, o) {
        const facts = arr(c.facts), srcs = arr(c.srcs), cells = obj(c.cells);
        const t = tools(o, `${btn('data-enq-k-g-fact', `＋ ${esc(T('Un fait'))}`)}${btn('data-enq-k-g-src', `＋ 📚 ${esc(T('Une source'))}`, 'button small')}`);
        if (!facts.length && !srcs.length) return empty('⚖', T('Aucun fait ni source.')) + t;
        if (!srcs.length) return empty('📚', T('Ajoute une source de la base : chaque colonne dit ce qu’elle affirme.')) + `<ul class="enq-xlist">${facts.map(f => `<li>${esc(f.n)}</li>`).join('')}</ul>` + t;
        const head = `<th>${esc(T('Fait'))}</th>${srcs.map(s => `<th>${o.plain || !Number(s.ref) ? `📚 ${esc(s.n)}` : `<button type="button" class="enq-link-btn" data-enq-k-open="source:${Number(s.ref)}">📚 ${esc(s.n)}</button>`}${o.ro || o.plain ? '' : mini(`data-enq-k-g-srcdel="${esc(s.id)}"`, '×', T('Retirer'))}</th>`).join('')}`;
        const rows = facts.map(f => { const vals = srcs.map(s => String(obj(cells[f.id])[s.id] || '')), ag = agree(vals);
            return `<tr data-enq-k-g-row="${esc(f.id)}"><th scope="row">${esc(f.n)}${o.ro || o.plain ? '' : `<span class="enq-k-acts">${mini(`data-enq-k-g-factren="${esc(f.id)}"`, '✎', T('Renommer'))}${mini(`data-enq-k-g-factdel="${esc(f.id)}"`, '×', T('Retirer'))}</span>`}</th>${srcs.map((s, i) => `<td class="enq-k-gc${ag[i] ? ' is-' + ag[i] : ''}">${o.ro || o.plain ? (esc(vals[i]) || '<span class="muted">—</span>') : `<button type="button" class="enq-k-gcell" data-enq-k-g-cell="${esc(f.id)}:${esc(s.id)}" title="${esc(T('Ce que dit « {s} »', {s: s.n}))}">${esc(vals[i]) || '<span class="muted">＋</span>'}</button>`}${ag[i] ? `<span class="sr-only"> (${esc(T(ag[i] === 'ok' ? 'concorde' : 'diffère'))})</span>` : ''}</td>`).join('')}</tr>`; }).join('');
        return `<div class="data-table-wrap enq-k-tablewrap"><table class="data-table enq-k-table enq-k-grid"><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div><p class="enq-k-legend"><span class="enq-k-gc is-ok">${esc(T('concorde'))}</span> <span class="enq-k-gc is-diff">${esc(T('diffère'))}</span></p>${t}`;
    }

    /* ═════════ 🧷 Kanban ═════════ */
    function kanbanHtml(c, o) {
        const cols = arr(c.cols), cards = arr(c.cards);
        if (!cols.length) return empty('🧷', T('Aucune colonne.')) + tools(o, btn('data-enq-k-kb-coladd', `＋ ${esc(T('Une colonne'))}`));
        return `<div class="enq-k-kb" style="--kb-n:${cols.length}">${cols.map((col, ci) => { const mine = cards.filter(x => x.c === col.id || (ci === 0 && !cols.some(y => y.id === x.c)));
            return `<section class="enq-k-kbcol" data-enq-k-kbcol="${esc(col.id)}" aria-label="${esc(col.n)}"><header class="enq-k-kbh"><b>${esc(col.n)}</b> <small class="muted">${mine.length}</small>${o.ro || o.plain ? '' : `<span class="enq-k-acts">${mini(`data-enq-k-kb-colren="${esc(col.id)}"`, '✎', T('Renommer la colonne'))}${cols.length > 1 ? mini(`data-enq-k-kb-coldel="${esc(col.id)}"`, '×', T('Retirer la colonne')) : ''}</span>`}</header>
                <ul class="enq-k-kbcards">${mine.map(x => `<li class="enq-k-kbcard" data-enq-k-kbcard="${esc(x.id)}"${o.ro || o.plain ? '' : ' draggable="true" tabindex="0"'} aria-label="${esc(x.t)}"><span class="enq-k-kbt">${esc(x.t)}</span>${o.ro || o.plain ? '' : `<span class="enq-k-acts">${ci ? mini(`data-enq-k-kb-mv="${esc(x.id)}:-1"`, '←', T('Vers « {c} »', {c: cols[ci - 1].n})) : ''}${ci < cols.length - 1 ? mini(`data-enq-k-kb-mv="${esc(x.id)}:1"`, '→', T('Vers « {c} »', {c: cols[ci + 1].n})) : ''}${mini(`data-enq-k-kb-ren="${esc(x.id)}"`, '✎', T('Modifier'))}${mini(`data-enq-k-kb-del="${esc(x.id)}"`, '×', T('Retirer'))}</span>`}</li>`).join('') || `<li class="enq-k-kbnone muted">—</li>`}</ul>
                ${o.ro || o.plain ? '' : btn(`data-enq-k-kb-add="${esc(col.id)}"`, `＋ ${esc(T('Une carte'))}`, 'button small secondary enq-k-kbadd')}</section>`; }).join('')}</div>${tools(o, btn('data-enq-k-kb-coladd', `＋ ${esc(T('Une colonne'))}`))}${o.ro || o.plain ? '' : `<small class="muted">${esc(T('Glisse une carte, ou ← → (Alt + ← / → au clavier).'))}</small>`}`;
    }
    const kbMove = (x, id, d) => { const cols = arr(x.cols), card = arr(x.cards).find(y => y.id === id); if (!card) return false; let i = cols.findIndex(y => y.id === card.c); if (i < 0) i = 0; const j = i + d; if (j < 0 || j >= cols.length) return false; card.c = cols[j].id; x.cards = [...arr(x.cards).filter(y => y !== card), card]; return cols[j].n; };

    /* ═════════ 📅 Échéancier ═════════ */
    function schedHtml(c, o) {
        const now = today(), tasks = arr(c.tasks).slice().sort((a, b) => (a.done ? 1 : 0) - (b.done ? 1 : 0) || String(a.d || '9999').localeCompare(String(b.d || '9999')));
        const form = o.ro || o.plain ? '' : `<form class="enq-bx-form enq-k-sch-add" data-enq-k-sch-add><input name="d" type="date" aria-label="${esc(T('Date'))}" value="${esc(now)}"><input name="t" maxlength="200" placeholder="${esc(T('Une tâche…'))}" aria-label="${esc(T('Tâche'))}"><button type="submit" class="button small secondary">＋ ${esc(T('Ajouter'))}</button></form>`;
        if (!tasks.length) return empty('📅', T('Aucune tâche datée.')) + form;
        return `<ul class="enq-k-sch">${tasks.map(x => { const late = !x.done && x.d && x.d < now;
            return `<li class="enq-k-schi${x.done ? ' is-done' : ''}${late ? ' is-late' : ''}" data-enq-k-task="${esc(x.id)}">${o.plain ? (x.done ? '☑ ' : '☐ ') : `<input type="checkbox" data-enq-k-sch-done="${esc(x.id)}"${x.done ? ' checked' : ''}${o.ro ? ' disabled' : ''} aria-label="${esc(T('Fait'))}">`}<time>${esc(dateFr(x.d) || '—')}</time><span>${esc(x.t)}</span>${late ? `<span class="ui-badge is-red">${esc(T('en retard'))}</span>` : ''}${!x.done && Number(x.rid) && !o.plain ? `<small class="muted" title="${esc(T('Un rappel est prévu ce jour-là (Rappels)'))}">⏰</small>` : ''}${o.ro || o.plain ? '' : mini(`data-enq-k-sch-del="${esc(x.id)}"`, '×', T('Retirer'))}</li>`; }).join('')}</ul>${form}`;
    }

    /* ═════════ ✉️ Courriers ═════════ */
    function mailHtml(c, o) {
        const now = today(), l = arr(c.mails).slice().sort((a, b) => String(b.d || '').localeCompare(String(a.d || '')));
        const t = tools(o, `${btn('data-enq-k-mail-add', `＋ ✉️ ${esc(T('Un courrier'))}`, 'button small')}${btn('data-enq-k-mail-tpl', `📝 ${esc(T('Courrier type prêt à envoyer…'))}`)}`);
        const tplBtn = o.ro && !o.plain ? `<div class="enq-k-tools">${btn('data-enq-k-mail-tpl', `📝 ${esc(T('Courrier type prêt à envoyer…'))}`)}</div>` : '';
        if (!l.length) return empty('✉️', T('Aucun courrier noté.')) + t + tplBtn;
        return `<ul class="enq-k-mails">${l.map(m => { const late = !m.got && ((m.rel && m.rel < now) || (!m.rel && m.exp && m.exp < now)); // 🔁 une relance prévue passe avant la réponse attendue
            return `<li class="enq-k-mail${late ? ' is-late' : ''}" data-enq-k-mail="${esc(m.id)}"><span class="enq-k-mdir" title="${esc(T(m.dir === 'in' ? 'Reçu' : 'Envoyé'))}">${m.dir === 'in' ? '📥' : '📤'}</span><span class="enq-k-mbody"><b>${esc(m.subj || T('(sans objet)'))}</b><small>${esc(m.dir === 'in' ? T('de {w}', {w: m.who || '?'}) : T('à {w}', {w: m.who || '?'}))}${m.d ? ` · ${esc(dateFr(m.d))}` : ''}</small>${m.dir !== 'in' ? `<small>${m.got ? `✅ ${esc(m.gotd ? T('réponse reçue le {d}', {d: dateFr(m.gotd)}) : T('réponse reçue'))}` : m.rel ? `${m.rel < now ? '⚠️' : '🔁'} ${esc(T(m.rel < now ? 'relance à faire depuis le {d}' : 'relance prévue le {d}', {d: dateFr(m.rel)}))}` : m.exp ? `${late ? '⚠️' : '⏰'} ${esc(T(late ? 'en retard : réponse attendue le {d}' : 'réponse attendue le {d}', {d: dateFr(m.exp)}))}` : ''}</small>` : ''}</span>${o.ro || o.plain ? '' : `<span class="enq-k-acts">${mini(`data-enq-k-mail-edit="${esc(m.id)}"`, '✎', T('Modifier'))}${mini(`data-enq-k-mail-del="${esc(m.id)}"`, '×', T('Retirer'))}</span>`}</li>`; }).join('')}</ul>${t}${tplBtn}`;
    }
    function mailDialog(H, ref, mid) {
        const c = H.getC(ref), m = arr(c?.mails).find(x => x.id === mid) || {dir: 'out', d: today()};
        const dlg = H.dialog('enq-k-mail-dlg', T('COURRIERS'), mid ? `✎ ${T('Modifier le courrier')}` : `✉️ ${T('Un courrier')}`, `<div class="form-grid"><label>${esc(T('Sens'))}<select name="dir"><option value="out"${m.dir !== 'in' ? ' selected' : ''}>📤 ${esc(T('Envoyé'))}</option><option value="in"${m.dir === 'in' ? ' selected' : ''}>📥 ${esc(T('Reçu'))}</option></select></label><label>${esc(T('Date'))}<input name="d" type="date" value="${esc(ymd(m.d))}"></label><label class="span-2">${esc(T('À qui / de qui'))}<input name="who" maxlength="160" value="${esc(m.who || '')}" placeholder="${esc(T('Ex. AD de la Corrèze'))}"></label><label class="span-2">${esc(T('Objet', {ctx: 'subject'}))}<input name="subj" maxlength="200" value="${esc(m.subj || '')}"></label><label>${esc(T('Réponse attendue le'))}<input name="exp" type="date" value="${esc(ymd(m.exp))}"></label><label>${esc(T('Relancer le'))}<input name="rel" type="date" value="${esc(ymd(m.rel))}"></label><label>${esc(T('Réponse reçue le'))}<input name="gotd" type="date" value="${esc(ymd(m.gotd))}"></label><label class="checkbox-line"><input type="checkbox" name="got"${m.got ? ' checked' : ''}> ${esc(T('Réponse reçue'))}</label></div><small class="muted">${esc(T('Une date « réponse attendue » ou « relancer le » ajoute un rappel (Rappels) ; il s’en va quand la réponse est reçue.'))}</small>`);
        dlg.querySelector('form').addEventListener('submit', ev => {
            ev.preventDefault(); const f = ev.target, who = f.who.value.trim(), subj = f.subj.value.trim();
            if (!who && !subj) return H.fail(f.who, T('Écris à qui, ou l’objet du courrier.'));
            const v = {dir: f.dir.value === 'in' ? 'in' : 'out', d: ymd(f.d.value), who: who.slice(0, 160), subj: subj.slice(0, 200), exp: ymd(f.exp.value), rel: ymd(f.rel.value), gotd: ymd(f.gotd.value), got: f.got.checked || !!ymd(f.gotd.value)};
            dlg.close();
            if (mid) H.saveC(ref, x => { const y = arr(x.mails).find(z => z.id === mid); if (y) Object.assign(y, v); }, T('Courrier : {s}', {s: subj || who}));
            else H.saveC(ref, x => { x.mails = [...arr(x.mails), {id: uid('w'), ...v, rid: 0}]; }, T('Courrier ajouté'));
        });
    }
    const ACTS = [['naissance', 'acte de naissance'], ['bapteme', 'acte de baptême'], ['mariage', 'acte de mariage'], ['deces', 'acte de décès'], ['sepulture', 'acte de sépulture'], ['autre', 'document']];
    const LETTER_TO = [['ad', '🏛', 'Archives départementales'], ['mairie', '🏢', 'Mairie (état civil)']];
    function letterText(v) {
        const act = T(ACTS.find(x => x[0] === v.act)?.[1] || 'document'), mairie = v.kind === 'mairie';
        const to = v.to || (mairie ? T('Mairie de {l} — service de l’état civil', {l: v.place || '…'}) : T('Archives départementales'));
        return [v.from || [T('Prénom NOM'), T('Adresse'), T('Code postal Ville')].join('\n'), '', to, '', `${T('Le {d}', {d: dateFr(today())})}`, '',
            mairie ? T('Objet : demande de copie intégrale d’un {a}', {a: act}) : T('Objet : demande de copie d’un {a}', {a: act}), '', T('Madame, Monsieur,'), '',
            T('Dans le cadre de mes recherches généalogiques, je vous serais reconnaissant(e) de bien vouloir me faire parvenir une copie de l’{a} de {p}, {d} à {l}.', {a: act, p: v.who || '…', d: v.date || '…', l: v.place || '…'}),
            ...(mairie ? ['', T('S’agissant d’une recherche généalogique, une copie intégrale (avec la filiation) me serait très utile.')] : []),
            ...(v.why ? ['', v.why] : []), '', T('Je joins une enveloppe timbrée à mon adresse pour la réponse. Je reste à votre disposition pour tout renseignement complémentaire.'), '',
            T('Je vous prie d’agréer, Madame, Monsieur, l’expression de mes salutations distinguées.'), '', v.sign || ''].join('\n');
    }
    function letterDialog(H, ref) {
        const c = H.getC(ref), v0 = obj(c?.tpl), ro = kioskOn();
        const dlg = H.dialog('enq-k-letter-dlg', T('COURRIERS'), `📝 ${T('Courrier type prêt à envoyer')}`, `<div class="form-grid"><label>${esc(T('À qui écrire'))}<select name="kind">${LETTER_TO.map(([k, ic, l]) => `<option value="${k}"${k === (v0.kind || 'ad') ? ' selected' : ''}>${ic} ${esc(T(l))}</option>`).join('')}</select></label><label>${esc(T('Destinataire'))}<input name="to" maxlength="300" value="${esc(v0.to || '')}" placeholder="${esc(T('Archives départementales'))}"></label><label>${esc(T('Acte demandé'))}<select name="act">${ACTS.map(([k, l]) => `<option value="${k}"${k === (v0.act || 'naissance') ? ' selected' : ''}>${esc(T(l))}</option>`).join('')}</select></label><label>${esc(T('Personne concernée'))}<input name="who" maxlength="160" value="${esc(v0.who || '')}"></label><label>${esc(T('Date de l’acte'))}<input name="date" maxlength="80" value="${esc(v0.date || '')}" placeholder="${esc(T('7 mai 1925, an II…'))}"></label><label>${esc(T('Lieu'))}<input name="place" maxlength="120" value="${esc(v0.place || '')}"></label><label>${esc(T('Signature'))}<input name="sign" maxlength="120" value="${esc(v0.sign || '')}"></label><label class="span-2">${esc(T('Mon adresse'))}<textarea name="from" rows="3" maxlength="400">${esc(v0.from || '')}</textarea></label><label class="span-2">${esc(T('Précisions (facultatif)'))}<textarea name="why" rows="2" maxlength="1000">${esc(v0.why || '')}</textarea></label><label class="span-2">${esc(T('La lettre'))}<textarea name="txt" rows="12" class="enq-k-letter" data-i18n-off></textarea></label></div><div class="page-actions"><button type="button" class="button small secondary" data-k-print>🖨 ${esc(T('Imprimer'))}</button><button type="button" class="button small secondary" data-k-copy>📋 ${esc(T('Copier'))}</button><button type="button" class="button small secondary" data-k-redo>↺ ${esc(T('Refaire d’après les champs'))}</button></div><small class="muted">${esc(T('Rien n’est envoyé par l’app : tu imprimes ou tu copies la lettre.'))}</small>`, {okLabel: T(ro ? 'Fermer' : 'Garder ces champs')});
        const f = dlg.querySelector('form'), read = () => Object.fromEntries(['kind', 'to', 'act', 'who', 'date', 'place', 'sign', 'from', 'why'].map(k => [k, String(f.elements[k].value || '').trim()]));
        let touched = !!v0.txt; const fill = () => { if (!touched) f.txt.value = letterText(read()); };
        if (v0.txt) f.txt.value = v0.txt; else fill(); // ✎ le texte retouché est gardé (« ↺ » pour le refaire d'après les champs)
        dlg.querySelector('[data-k-redo]')?.addEventListener('click', () => { touched = false; fill(); });
        // 👤 prérempli d'après la personne de l'enquête : son nom, sa naissance (date comme dans l'acte, lieu) — seulement les cases vides
        const pid = Number(H.ctx?.()?.personId) || 0;
        if (pid && !v0.who) get('k8who', {pid}).then(r => { const w = r?.result ?? r; if (!w?.who || !Number(w.who.id) || !dlg.open) return; const b = w.birth || {};
            const put = (k, v) => { if (v && !f.elements[k].value.trim()) f.elements[k].value = v; }; put('who', w.who.n); put('date', b.d); put('place', b.pn); fill(); }).catch(() => {}); f.addEventListener('input', ev => { if (ev.target.name === 'txt') touched = true; else fill(); }); f.addEventListener('change', ev => { if (ev.target.name !== 'txt') fill(); });
        dlg.querySelector('[data-k-copy]').addEventListener('click', async () => { try { await navigator.clipboard.writeText(f.txt.value); H.toast(T('Lettre copiée.')); } catch (_) { f.txt.select(); document.execCommand?.('copy'); H.toast(T('Lettre copiée.')); } });
        dlg.querySelector('[data-k-print]').addEventListener('click', () => {
            const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${esc(T('Lettre de demande aux archives'))}</title><style>@page{size:A4;margin:22mm 20mm}body{font:12pt/1.5 Georgia,"Times New Roman",serif;color:#111;margin:0}.l{white-space:pre-wrap;max-width:170mm;margin:0 auto}</style></head><body><div class="l">${esc(f.txt.value)}</div></body></html>`;
            // 🖨 la fenêtre commune d'impression (aperçu, format) ; sinon le navigateur
            if (window.LCNDA_UI?.openPrintDialog) return window.LCNDA_UI.openPrintDialog({title: T('Lettre de demande aux archives'), key: 'lettre-archives', zone: T('Lettre de demande aux archives'), margin: 20, options: [], html: () => html});
            const w = window.open('', '_blank'); if (!w) return H.toast(T('Le navigateur a bloqué la fenêtre d’impression.'), 'error');
            w.document.write(html);
            w.document.close(); w.focus(); setTimeout(() => { try { w.print(); } catch (_) {} }, 120); // secours (sans LCNDA_UI)
        });
        f.addEventListener('submit', ev => { ev.preventDefault(); dlg.close(); if (ro) return; const v = {...read(), txt: touched ? f.txt.value.trim().slice(0, 6000) : ''}; H.saveC(ref, x => { x.tpl = Object.fromEntries(Object.entries(v).filter(([, y]) => y)); }, T('Lettre : champs gardés')); });
    }

    /* ═════════ ⏱ Temps passé ═════════ */
    const runMin = run => { const t = Date.parse(run || ''); return Number.isFinite(t) ? Math.max(0, Math.round((Date.now() - t) / 60000)) : 0; };
    function chronoHtml(c, o) {
        const ents = arr(c.ents).slice().sort((a, b) => String(b.d || '').localeCompare(String(a.d || ''))), total = ents.reduce((n, x) => n + (Number(x.min) || 0), 0);
        const run = !!c.run && Number.isFinite(Date.parse(c.run));
        const head = `<p class="enq-k-count"><b data-enq-k-total>${esc(hm(total + (run ? runMin(c.run) : 0)))}</b> <small class="muted">${esc(T('{n} séance(s)', {n: ents.length}))}</small></p>`;
        const runL = run ? `<p class="enq-k-run">⏱ ${esc(T('En cours depuis {t}', {t: new Date(Date.parse(c.run)).toLocaleTimeString(document.documentElement.lang || 'fr-FR', {hour: '2-digit', minute: '2-digit'})}))} · <span data-enq-k-run="${esc(c.run)}">${esc(hm(runMin(c.run)))}</span></p>` : '';
        const t = tools(o, run ? btn('data-enq-k-ch-stop', `■ ${esc(T('Arrêter'))}`, 'button small') : btn('data-enq-k-ch-start', `▶ ${esc(T('Démarrer'))}`, 'button small'));
        const form = o.ro || o.plain ? '' : `<form class="enq-bx-form enq-k-ch-add" data-enq-k-ch-add><input name="d" type="date" value="${esc(today())}" aria-label="${esc(T('Date'))}"><input name="m" maxlength="12" placeholder="${esc(T('1 h 30'))}" aria-label="${esc(T('Durée'))}" inputmode="text"><input name="n" maxlength="200" placeholder="${esc(T('Ce que j’ai fait'))}" aria-label="${esc(T('Note'))}"><button type="submit" class="button small secondary">＋ ${esc(T('Ajouter'))}</button></form>`;
        const list = ents.length ? `<ul class="enq-k-chl">${ents.map(x => `<li data-enq-k-ent="${esc(x.id)}"><time>${esc(dateFr(x.d) || '—')}</time><b>${esc(hm(x.min))}</b><span>${esc(x.note || '')}</span>${o.ro || o.plain ? '' : mini(`data-enq-k-ch-del="${esc(x.id)}"`, '×', T('Retirer'))}</li>`).join('')}</ul>` : empty('⏱', T('Aucune séance notée.'));
        return `${head}${runL}${t}${list}${form}`;
    }

    /* ═════════ 🌳 Petit arbre ═════════ */
    const NW = 150, NH = 46, GX = 22, GY = 54;
    function treeLayout(nodes, edges) {
        const lvl = new Map(nodes.map(n => [n.id, 0]));
        for (let k = 0; k < nodes.length + 2; k++) {
            let moved = false;
            edges.forEach(e => { if (e.k === 'parent') { const need = lvl.get(e.a) + 1; if (lvl.get(e.b) < need) { lvl.set(e.b, need); moved = true; } } else if (e.k === 'spouse') { const m = Math.max(lvl.get(e.a), lvl.get(e.b)); if (lvl.get(e.a) !== m || lvl.get(e.b) !== m) { lvl.set(e.a, m); lvl.set(e.b, m); moved = true; } } });
            if (!moved) break;
        }
        const rows = new Map(); nodes.forEach(n => { const l = Math.min(lvl.get(n.id), 12); if (!rows.has(l)) rows.set(l, []); rows.get(l).push(n); });
        const levels = [...rows.keys()].sort((a, b) => a - b), wide = Math.max(...[...rows.values()].map(r => r.length)), W = wide * (NW + GX) + GX, pos = new Map();
        levels.forEach((l, li) => { const r = rows.get(l), off = (W - r.length * (NW + GX) - GX) / 2; r.forEach((n, i) => pos.set(n.id, {x: GX + off + i * (NW + GX), y: 10 + li * (NH + GY)})); });
        return {W, H: 20 + levels.length * (NH + GY) - GY, pos};
    }
    function ptreeHtml(c, o) {
        const pp = arr(c.pp);
        const t = tools(o, btn('data-enq-k-pt-add', `＋ 👤 ${esc(T('Une personne'))}`, 'button small'));
        if (!pp.length) return empty('🌳', T('Aucune personne : ajoute-en deux ou plus, leurs liens sont calculés dans la base.')) + t;
        const chips = o.ro || o.plain ? '' : `<p class="enq-k-chips">${pp.map(p => `<span class="ui-badge">👤 ${esc(p.n)} ${mini(`data-enq-k-pt-rm="${Number(p.id)}"`, '×', T('Retirer'))}</span>`).join(' ')}</p>`;
        const key = `kin:${pp.map(p => Number(p.id)).filter(Boolean).join(',')}`, v = cache.get(key);
        if (!v) return wait(key) + chips + t;
        if (!v.ok) return failed(v) + chips + t;
        const nodes = arr(v.r?.nodes), edges = arr(v.r?.edges);
        if (!nodes.length) return empty('🌳', T('Ces personnes ne sont plus dans la base.')) + chips + t;
        const {W, H, pos} = treeLayout(nodes, edges), cx = id => pos.get(id).x + NW / 2;
        const lines = edges.filter(e => pos.has(e.a) && pos.has(e.b)).map(e => { const a = pos.get(e.a), b = pos.get(e.b);
            if (e.k === 'parent') { const y1 = a.y + NH, y2 = b.y, ym = (y1 + y2) / 2; return `<path d="M${cx(e.a)} ${y1} V${ym} H${cx(e.b)} V${y2}" class="enq-k-tl-p"/>`; }
            if (e.k === 'spouse') { const [l, r] = a.x < b.x ? [a, b] : [b, a]; const y = l.y + NH / 2; return `<path d="M${l.x + NW} ${y - 2} H${r.x} M${l.x + NW} ${y + 2} H${r.x}" class="enq-k-tl-s"/>`; }
            const x1 = cx(e.a), y1 = a.y + NH / 2, x2 = cx(e.b), y2 = b.y + NH / 2; return `<path d="M${x1} ${y1} L${x2} ${y2}" class="enq-k-tl-f"/><text x="${(x1 + x2) / 2}" y="${(y1 + y2) / 2 - 4}" text-anchor="middle" class="enq-k-tl-ft">${esc(e.n ? T('{n} pas', {n: e.n}) : '')}</text>`; }).join('');
        const boxes = nodes.map(n => { const p = pos.get(n.id), style = `left:${p.x}px;top:${p.y}px;width:${NW}px;height:${NH}px`, inner = `<b>${esc(n.name)}</b><small>${esc(n.years || '')}</small>`;
            return Number(n.id) > 0 && !o.plain ? `<button type="button" class="enq-k-tn enq-pp" data-enq-pp="${Number(n.id)}" style="${style}" title="${esc(T('Ouvrir la fiche'))}">${inner}</button>` : `<span class="enq-k-tn" style="${style}">${inner}</span>`; }).join('');
        const rel = edges.map(e => { const a = nodes.find(n => n.id === e.a), b = nodes.find(n => n.id === e.b); if (!a || !b) return ''; return `<li>${esc(a.name)} — ${esc(e.k === 'parent' ? T('parent de') : e.k === 'spouse' ? T('conjoint de') : T('lié à ({n})', {n: e.n ? T('{n} pas', {n: e.n}) : '?'}))} — ${esc(b.name)}</li>`; }).join('');
        return `<div class="enq-k-treewrap"><div class="enq-k-tree" style="width:${W}px;height:${H}px" role="img" aria-label="${esc(T('Petit arbre'))}"><svg width="${W}" height="${H}" aria-hidden="true">${lines}</svg>${boxes}</div></div>${o.plain || !rel ? '' : `<details class="enq-k-rel"><summary>${esc(T('Les liens'))}</summary><ul class="enq-xlist">${rel}</ul></details>`}${o.plain && rel ? `<ul class="enq-xlist">${rel}</ul>` : ''}${chips}${t}`;
    }

    /* ═════════ 🔀 Arbre des hypothèses ═════════ */
    const HST = [['open', '🟡', 'À vérifier'], ['ok', '✅', 'Confirmée'], ['ko', '❌', 'Écartée']];
    function htreeHtml(c, o) {
        const nodes = arr(c.nodes), ids = new Set(nodes.map(n => n.id));
        const t = tools(o, btn('data-enq-k-h-add=""', `＋ ${esc(T('Une hypothèse (si … alors …)'))}`, 'button small'));
        if (!nodes.length) return empty('🔀', T('Aucune hypothèse : « si … alors … », puis ses branches.')) + t;
        const evHtml = e => `<li class="enq-k-hev is-${e.s === '-' ? 'con' : 'pro'}">${e.s === '-' ? '➖' : '➕'} ${esc(e.t)}${Number(e.ref) > 0 ? ` ${o.plain ? `<small>(${e.k === 'media' ? '🖼' : '📚'} ${esc(e.n)})</small>` : `<button type="button" class="enq-link-btn" data-enq-k-open="${e.k === 'media' ? 'media' : 'source'}:${Number(e.ref)}">${e.k === 'media' ? '🖼' : '📚'} ${esc(e.n)}</button>`}` : ''}${o.ro || o.plain ? '' : mini(`data-enq-k-h-evdel="${esc(e.id)}"`, '×', T('Retirer'))}</li>`;
        const one = (n, depth) => { const st = HST.find(x => x[0] === n.st) || HST[0], ev = arr(n.ev), kids = nodes.filter(k => k.par === n.id);
            return `<li class="enq-k-hn is-${st[0]}" data-enq-k-hn="${esc(n.id)}"><div class="enq-k-hbox"><p class="enq-k-hq"><b>${esc(T('Si'))}</b> ${esc(n.si || '…')} <b>${esc(T('alors'))}</b> ${esc(n.alors || '…')}</p>
                <p class="enq-k-hmeta">${o.ro || o.plain ? `<span class="ui-badge${st[0] === 'ok' ? ' is-green' : st[0] === 'ko' ? ' is-red' : ' is-yellow'}">${st[1]} ${esc(T(st[2]))}</span>` : `<select data-enq-k-h-st="${esc(n.id)}" aria-label="${esc(T('État de la branche'))}">${HST.map(([k, i, l]) => `<option value="${k}"${k === st[0] ? ' selected' : ''}>${i} ${esc(T(l))}</option>`).join('')}</select>`} <small class="muted">${esc(T('{p} pour · {c} contre', {p: ev.filter(e => e.s !== '-').length, c: ev.filter(e => e.s === '-').length}))}</small></p>
                ${ev.length ? `<ul class="enq-k-hevs">${ev.map(evHtml).join('')}</ul>` : ''}
                ${o.ro || o.plain ? '' : `<div class="enq-k-tools">${btn(`data-enq-k-h-ev="${esc(n.id)}:+"`, `➕ ${esc(T('Pour'))}`)}${btn(`data-enq-k-h-ev="${esc(n.id)}:-"`, `➖ ${esc(T('Contre'))}`)}${depth < 6 ? btn(`data-enq-k-h-add="${esc(n.id)}"`, `↳ ${esc(T('Une branche'))}`) : ''}${mini(`data-enq-k-h-edit="${esc(n.id)}"`, '✎', T('Modifier'))}${mini(`data-enq-k-h-del="${esc(n.id)}"`, '×', T('Retirer (avec ses branches)'))}</div>`}</div>
                ${kids.length ? `<ul class="enq-k-ht">${kids.map(k => one(k, depth + 1)).join('')}</ul>` : ''}</li>`; };
        return `<ul class="enq-k-ht is-root">${nodes.filter(n => !n.par || !ids.has(n.par)).map(n => one(n, 0)).join('')}</ul>${t}`;
    }
    function hNodeDialog(H, ref, nid, par) {
        const c = H.getC(ref), n = arr(c?.nodes).find(x => x.id === nid) || {};
        const dlg = H.dialog('enq-k-h-dlg', T('ARBRE DES HYPOTHÈSES'), nid ? `✎ ${T('Modifier la branche')}` : `🔀 ${T(par ? 'Une branche' : 'Une hypothèse')}`, `<div class="form-grid"><label class="span-2">${esc(T('Si'))}<input name="si" maxlength="300" value="${esc(n.si || '')}" placeholder="${esc(T('Ex. Pierre est né à Tulle'))}"></label><label class="span-2">${esc(T('alors'))}<input name="alors" maxlength="300" value="${esc(n.alors || '')}" placeholder="${esc(T('Ex. son baptême est dans les registres de Tulle'))}"></label><label>${esc(T('État'))}<select name="st">${HST.map(([k, i, l]) => `<option value="${k}"${k === (n.st || 'open') ? ' selected' : ''}>${i} ${esc(T(l))}</option>`).join('')}</select></label></div>`);
        dlg.querySelector('form').addEventListener('submit', ev => {
            ev.preventDefault(); const f = ev.target, si = f.si.value.trim(), alors = f.alors.value.trim(); if (!si) return H.fail(f.si, T('Écris l’hypothèse.'));
            const v = {si: si.slice(0, 300), alors: alors.slice(0, 300), st: HST.some(x => x[0] === f.st.value) ? f.st.value : 'open'}; dlg.close();
            if (nid) H.saveC(ref, x => { const y = arr(x.nodes).find(z => z.id === nid); if (y) Object.assign(y, v); }, T('Hypothèse : {s}', {s: si}));
            else H.saveC(ref, x => { x.nodes = [...arr(x.nodes), {id: uid('h'), par: par || '', ...v, ev: []}]; }, T('Hypothèse ajoutée'));
        });
    }
    function hEvDialog(H, ref, nid, sign) {
        let link = null;
        const dlg = H.dialog('enq-k-hev-dlg', T('ARBRE DES HYPOTHÈSES'), sign === '-' ? `➖ ${T('Un indice contre')}` : `➕ ${T('Un indice pour')}`, `<div class="form-grid"><label class="span-2">${esc(T('Indice'))}<input name="t" maxlength="400" required></label><div class="span-2"><span class="pk-lab">${esc(T('Source de la base (facultatif)'))}</span>${P().pickerField ? P().pickerField({name: 'src', kind: 'source'}) : ''}</div><p class="span-2"><button type="button" class="button small secondary" data-k-media>🖼 ${esc(T('Ou une pièce (document de la base)…'))}</button> <small data-k-media-n class="muted"></small></p></div>`);
        let srcName = '';
        dlg.addEventListener('picker-change', ev => { const d = ev.detail || {}; if (d.name === 'src') srcName = d.item ? String(d.item.title || d.item.name || '') : ''; });
        dlg.querySelector('[data-k-media]').addEventListener('click', async () => { const pick = P().openMediaPicker || A().openMediaPicker; const m = pick ? await pick({title: T('Un document de la base')}) : null; if (m && Number(m.id)) { link = {k: 'media', ref: Number(m.id), n: String(m.title || m.filename || '').slice(0, 120)}; dlg.querySelector('[data-k-media-n]').textContent = `🖼 ${link.n}`; } });
        dlg.querySelector('form').addEventListener('submit', ev => {
            ev.preventDefault(); const f = ev.target, t = f.t.value.trim(); if (!t) return H.fail(f.t, T('Écris l’indice.'));
            const sid = Number(f.elements.src?.value) || 0, l = link || (sid ? {k: 'source', ref: sid, n: srcName.slice(0, 120)} : {k: '', ref: 0, n: ''}); dlg.close();
            H.saveC(ref, x => { const y = arr(x.nodes).find(z => z.id === nid); if (y) y.ev = [...arr(y.ev), {id: uid('v'), s: sign === '-' ? '-' : '+', t: t.slice(0, 400), ...l}]; }, T(sign === '-' ? 'Indice contre ajouté' : 'Indice pour ajouté'));
        });
    }

    /* ═════════ 🔗 Lien vers une autre enquête ═════════ */
    const INV_ST = {closed: ['Terminée', 'is-green'], paused: ['En pause', 'is-yellow'], open: ['En cours', 'is-blue']};
    function invHtml(c, o, H) {
        const iid = Number(c.iid) || 0;
        const t = tools(o, btn('data-enq-k-inv-pick', `🔍 ${esc(T(iid ? 'Choisir une autre enquête…' : 'Choisir une enquête…'))}`, iid ? 'button small secondary' : 'button small'));
        if (!iid) return empty('🔗', T('Aucune enquête choisie.')) + t;
        const key = `inv:${iid}`, v = cache.get(key);
        if (!v) return wait(key) + t;
        if (!v.ok) return failed(v) + t;
        const r = obj(v.r);
        if (r.hidden) return empty('🔒', T('Enquête confidentielle : pas montrée en consultation.')) + t;
        const st = INV_ST[r.status] || INV_ST.open, pct = r.total ? Math.round(r.done * 100 / r.total) : 0;
        const title = o.plain ? `<b>🔍 ${esc(r.title)}</b>` : `<button type="button" class="enq-link-btn enq-k-invt" data-enq-k-inv-open="${iid}" title="${esc(T('Ouvrir l’enquête'))}">🔍 <b>${esc(r.title)}</b></button>`;
        return `<div class="enq-k-inv"><p>${title} <span class="ui-badge ${st[1]}">${esc(T(st[0]))}</span></p>${r.person ? `<p class="muted">👤 ${esc(r.person)}</p>` : ''}
            <p class="enq-k-count"><small>${esc(T('{d} piste(s) faite(s) sur {n}', {d: r.done || 0, n: r.total || 0}))}</small></p>${r.total ? `<div class="enq-k-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-label="${esc(T('Avancement'))}"><span style="width:${pct}%"></span></div>` : ''}
            ${r.conclusion ? `<div class="enq-k-invc"><b>${esc(T('Conclusion'))}</b>${H.rich ? H.rich(r.conclusion, {plain: !!o.plain}) : `<p>${esc(r.conclusion)}</p>`}</div>` : `${window.LCNDA_APP.empty(T('Pas encore de conclusion.'))}`}</div>${t}`;
    }

    /* ═════════ 🎙 Note vocale ═════════ */
    const canRecord = () => !!(window.MediaRecorder && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
    const mmss = s => `${Math.floor((Number(s) || 0) / 60)}:${pad(Math.round(Number(s) || 0) % 60)}`;
    function voiceHtml(c, o) {
        const notes = arr(c.notes);
        const t = o.ro || o.plain || !canRecord() ? '' : `<div class="enq-k-tools">${btn('data-enq-k-rec', `● ${esc(T('Enregistrer'))}`, 'button small enq-k-recb')}<small class="muted" data-enq-k-rec-t aria-live="polite"></small></div>`;
        const none = !canRecord() && !o.ro && !o.plain ? `<p class="muted"><small>${esc(T('Ce navigateur ne sait pas enregistrer le son.'))}</small></p>` : '';
        if (!notes.length) return empty('🎙', T('Aucune note vocale.')) + t + none;
        return `<ul class="enq-k-voice">${notes.map(n => `<li data-enq-k-note="${esc(n.id)}"><span class="enq-k-vh">🎙 <b>${esc(n.cap || T('Note du {d}', {d: dateFr(n.at)}))}</b> <small class="muted">${esc(mmss(n.dur))}${n.cap && n.at ? ` · ${esc(dateFr(n.at))}` : ''}</small>${o.ro || o.plain ? '' : `<span class="enq-k-acts">${mini(`data-enq-k-note-cap="${esc(n.id)}"`, '✎', T('Légende'))}${mini(`data-enq-k-note-del="${esc(n.id)}"`, '×', T('Retirer'))}</span>`}</span>${o.plain ? '' : `<audio controls preload="none" src="${esc(mediaSrc(n.f))}"></audio>`}</li>`).join('')}</ul>${t}${none}`;
    }
    let rec = null; // l'enregistrement en cours {mr, chunks, t0, timer, ref, stream}
    async function recToggle(H, ref, page) {
        if (rec) { rec.mr.stop(); return; }
        let stream; try { stream = await navigator.mediaDevices.getUserMedia({audio: true}); } catch (error) { return H.toast(T('Micro refusé ou absent : {e}', {e: error.message || ''}), 'error'); }
        const types = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/webm', 'audio/mp4'], type = types.find(x => MediaRecorder.isTypeSupported?.(x)) || '';
        const mr = new MediaRecorder(stream, {...(type ? {mimeType: type} : {}), audioBitsPerSecond: 32000});
        rec = {mr, chunks: [], t0: Date.now(), ref, stream};
        const lab = () => page.querySelector(`[data-enq-cbody="${CSS.escape(ref)}"] [data-enq-k-rec-t]`), b = () => page.querySelector(`[data-enq-cbody="${CSS.escape(ref)}"] [data-enq-k-rec]`);
        rec.timer = setInterval(() => { const s = (Date.now() - rec.t0) / 1000; if (lab()) lab().textContent = `● ${mmss(s)} / 5:00`; if (s >= 300) mr.stop(); }, 500);
        if (b()) { b().textContent = `■ ${T('Arrêter')}`; b().classList.add('is-on'); }
        mr.addEventListener('dataavailable', e => { if (e.data && e.data.size) rec?.chunks.push(e.data); });
        mr.addEventListener('stop', async () => {
            const r = rec; rec = null; clearInterval(r.timer); r.stream.getTracks().forEach(x => x.stop());
            const blob = new Blob(r.chunks, {type: mr.mimeType || type || 'audio/webm'}), dur = Math.round((Date.now() - r.t0) / 1000);
            if (!blob.size) return H.toast(T('Rien d’enregistré.'), 'error');
            if (blob.size > 4e6) return H.toast(T('Note trop longue (4 Mo au plus).'), 'error');
            const data = await new Promise(res => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(',')[1] || ''); fr.readAsDataURL(blob); });
            let out; try { out = await post('perso_audio', {investigation_id: H.invId?.() || 0, sheet_id: H.sheetId?.() || 0, mime: blob.type, data}); } catch (error) { return H.toast(error.message, 'error'); }
            H.saveC(r.ref, x => { x.notes = [...arr(x.notes), {id: uid('a'), f: out.f, dur, at: today(), cap: ''}]; }, T('Note vocale enregistrée ({d})', {d: mmss(dur)}));
        });
        mr.start(1000);
    }

    /* ═════════ ✍️ Croquis ═════════ */
    const SK_COLORS = [['#111111', 'Noir'], ['#055dff', 'Bleu'], ['#d92d20', 'Rouge'], ['#1aa34a', 'Vert'], ['#e67700', 'Orange']];
    const SK_W = [[2, 'Fin'], [4, 'Moyen'], [8, 'Épais']];
    const strokeSvg = (s, i) => { const pts = arr(s.p).map(p => [Number(p[0]) || 0, Number(p[1]) || 0]); if (!pts.length) return '';
        const D = ext.boardsInternals?.drawSvg; if (D) { try { return D({id: 'k' + i, points: pts, color: s.c || '#111', sw: Number(s.w) || 3, brush: 'pen'}); } catch (_) {} }
        return `<polyline points="${pts.map(p => p.join(',')).join(' ')}" fill="none" stroke="${esc(s.c || '#111')}" stroke-width="${Number(s.w) || 3}" stroke-linecap="round" stroke-linejoin="round"/>`; };
    const sketchSvg = (c, cls = '') => `<svg class="enq-k-sk ${cls}" viewBox="0 0 ${Number(c.vw) || 800} ${Number(c.vh) || 400}" role="img" aria-label="${esc(c.title || T('Croquis'))}">${arr(c.strokes).map(strokeSvg).join('')}</svg>`;
    function sketchHtml(c, o) {
        const t = tools(o, btn('data-enq-k-sk-edit', `✍️ ${esc(T(arr(c.strokes).length ? 'Reprendre le dessin…' : 'Dessiner…'))}`, 'button small'));
        if (!arr(c.strokes).length) return empty('✍️', T('Aucun dessin.')) + t;
        return `<div class="enq-k-skbox">${sketchSvg(c)}</div>${t}`;
    }
    function sketchDialog(H, ref) {
        const c = H.getC(ref); if (!c) return;
        const vw = Number(c.vw) || 800, vh = Number(c.vh) || 400; let strokes = arr(c.strokes).map(s => ({...s, p: arr(s.p).map(p => p.slice())})), col = SK_COLORS[0][0], w = 4, cur = null;
        const dlg = H.dialog('enq-k-sk-dlg', T('CROQUIS'), `✍️ ${c.title || T('Croquis')}`, `<div class="enq-k-skbar"><span role="group" aria-label="${esc(T('Couleur'))}">${SK_COLORS.map(([v, l], i) => `<button type="button" class="enq-k-skc${i ? '' : ' is-on'}" data-k-c="${v}" style="--c:${v}" title="${esc(T(l))}" aria-label="${esc(T(l))}"></button>`).join('')}</span><span role="group" aria-label="${esc(T('Épaisseur'))}">${SK_W.map(([v, l]) => `<button type="button" class="button small secondary${v === 4 ? ' is-on' : ''}" data-k-w="${v}">${esc(T(l))}</button>`).join('')}</span><button type="button" class="button small secondary" data-k-undo>↶ ${esc(T('Dernier trait'))}</button><button type="button" class="button small secondary" data-k-clear>${esc(T('Tout effacer'))}</button></div><div class="enq-k-skpad"><svg class="enq-k-sk is-pad" viewBox="0 0 ${vw} ${vh}" data-k-pad></svg></div><small class="muted">${esc(T('Dessine à la souris, au doigt ou au stylet.'))}</small>`);
        const pad = dlg.querySelector('[data-k-pad]'), draw = () => { pad.innerHTML = strokes.map(strokeSvg).join('') + (cur ? strokeSvg(cur, 'cur') : ''); };
        const at = ev => { const r = pad.getBoundingClientRect(); return [Math.round((ev.clientX - r.left) * vw / r.width), Math.round((ev.clientY - r.top) * vh / r.height)]; };
        pad.addEventListener('pointerdown', ev => { ev.preventDefault(); pad.setPointerCapture?.(ev.pointerId); cur = {c: col, w, p: [at(ev)]}; draw(); });
        pad.addEventListener('pointermove', ev => { if (!cur) return; const p = at(ev), l = cur.p[cur.p.length - 1]; if (Math.abs(p[0] - l[0]) + Math.abs(p[1] - l[1]) >= 2) { cur.p.push(p); draw(); } });
        const end = () => { if (cur) { if (cur.p.length) strokes.push(cur); cur = null; draw(); } };
        pad.addEventListener('pointerup', end); pad.addEventListener('pointercancel', end); pad.addEventListener('pointerleave', end);
        dlg.addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b) return;
            if (b.dataset.kC) { col = b.dataset.kC; dlg.querySelectorAll('[data-k-c]').forEach(x => x.classList.toggle('is-on', x === b)); }
            if (b.dataset.kW) { w = Number(b.dataset.kW); dlg.querySelectorAll('[data-k-w]').forEach(x => x.classList.toggle('is-on', x === b)); }
            if (b.dataset.kUndo !== undefined) { strokes.pop(); draw(); }
            if (b.dataset.kClear !== undefined) { strokes = []; draw(); } });
        draw();
        dlg.querySelector('form').addEventListener('submit', ev => { ev.preventDefault(); dlg.close(); let n = 0; const keep = strokes.filter(s => (n += s.p.length) <= 6000).slice(0, 400); H.saveC(ref, x => { x.strokes = keep; x.vw = vw; x.vh = vh; }, T('Croquis enregistré')); });
        return dlg;
    }

    /* ═════════ les corps ═════════ */
    function body(c, o, H, ref) {
        switch (c.kind) {
            case 'map': return mapHtml(c, o, H);
            case 'query': return queryHtml(c, o, H);
            case 'excerpt': return excerptHtml(c, o, H);
            case 'grid': return gridHtml(c, o, H);
            case 'kanban': return kanbanHtml(c, o, H);
            case 'sched': return schedHtml(c, o, H);
            case 'mail': return mailHtml(c, o, H);
            case 'chrono': return chronoHtml(c, o, H);
            case 'ptree': return ptreeHtml(c, o, H);
            case 'htree': return htreeHtml(c, o, H);
            case 'inv': return invHtml(c, o, H);
            case 'voice': return voiceHtml(c, o, H, ref);
            case 'sketch': return sketchHtml(c, o, H);
        }
        return '';
    }
    const reportCss = '.enq-k-grid .is-ok{background:#dcf5e3}.enq-k-grid .is-diff{background:#fde2df}.enq-k-kb{display:flex;gap:6pt}.enq-k-kbcol{flex:1;border:1px solid #bbb;padding:3pt}.enq-k-kbcards{margin:0;padding-left:12pt}'
        + '.enq-k-sch,.enq-k-mails,.enq-k-chl,.enq-k-voice{margin:3pt 0;padding-left:14pt}.enq-k-sk{width:100%;max-height:120mm;border:1px solid #bbb}.enq-k-txpic{display:block;width:100%;max-height:120mm}.enq-k-tree{position:relative}'
        + '.enq-k-tn{position:absolute;border:1px solid #333;padding:2pt;font-size:8pt;display:flex;flex-direction:column;overflow:hidden}.enq-k-tree svg path{fill:none;stroke:#333}.enq-k-tl-f{stroke-dasharray:4 3}.enq-k-ht{padding-left:12pt}.enq-k-hbox{border:1px solid #bbb;padding:3pt;margin:3pt 0}';

    /* ═════════ les gestes ═════════ */
    function bind(page, H, K) {
        const {rerender, refOf, ro} = K;
        const cOf = el => { const ref = refOf(el); return ref ? [ref, H.getC(ref)] : ['', null]; };
        // 🔄 relu à chaque ouverture : les recherches, l'arbre, l'autre enquête
        for (const k of [...cache.keys()]) if (/^(q|kin|inv):/.test(k)) cache.delete(k);
        const hydrate = () => page.querySelectorAll('[data-enq-k-load]:not([data-enq-k-busy])').forEach(el => {
            const [ref, c] = cOf(el); if (!c || !KINDS[c.kind]) return; // les sortes des lots 3 et 4 se lisent dans leur fichier (heritage-blocs-communs3.js / 4.js)
            const all = needOf(c), want = all.find(x => x[0] === el.dataset.enqKLoad) || all[0]; if (!want) return; el.dataset.enqKBusy = '1';
            load(want[0], want[1]).then(() => rerender(ref));
        });
        hydrate(); page.addEventListener('enq-k-drawn', hydrate);
        const tick = setInterval(() => { if (!page.isConnected) return clearInterval(tick); page.querySelectorAll('[data-enq-k-run]').forEach(el => { el.textContent = hm(runMin(el.dataset.enqKRun)); }); }, 20000);
        page.addEventListener('click', async ev => {
            const t = ev.target.closest('button'); if (!t || !page.contains(t)) return;
            const d = t.dataset, [ref, c] = cOf(t); if (!ref || !c) return;
            if (d.enqKQRun !== undefined) { cache.delete(`q:${String(c.q || '').trim()}`); return rerender(ref); }
            if (d.enqKInvOpen) { if (ext.shortcuts?.openTarget) return ext.shortcuts.openTarget(`investigation:${Number(d.enqKInvOpen)}`, {}); const s = A().state || {}; s.currentInvestigationId = Number(d.enqKInvOpen); return A().setModule?.('enquetes'); }
            if (d.enqKTxAct) return BT()?.openAct({act_id: Number(d.enqKTxAct)});
            if (d.enqKMailTpl !== undefined) return letterDialog(H, ref);
            if (ro()) return;
            // 🗺
            if (d.enqKMapPlace !== undefined) { const it = P().openPicker ? await P().openPicker({kind: 'place', title: T('Un lieu de la base')}) : null; if (!it || !Number(it.id)) return; const n = String(it.title || it.name || '').slice(0, 120);
                return H.saveC(ref, x => { x.pts = [...arr(x.pts), {id: uid('m'), pl: Number(it.id), n, lat: null, lon: null, note: ''}]; }, T('Lieu « {n} » ajouté', {n})); }
            if (d.enqKMapFree !== undefined) return freePointDialog(H, ref);
            if (d.enqKPtNote) { const p = arr(c.pts).find(x => x.id === d.enqKPtNote); if (!p) return; const v = await askText(T('Note'), T('Note'), p.note || ''); if (v === null || v === undefined) return; return H.saveC(ref, x => { const y = arr(x.pts).find(z => z.id === d.enqKPtNote); if (y) y.note = String(v).trim().slice(0, 300); }, T('Note enregistrée')); }
            if (d.enqKPtSt) return H.saveC(ref, x => { const y = arr(x.pts).find(z => z.id === d.enqKPtSt); if (y) y.st = PT_ST[(PT_ST.findIndex(s => s[0] === (y.st || '')) + 1) % PT_ST.length][0]; }, '', {quiet: true}); // 🎯 candidat → cherché → trouvé → rien
            if (d.enqKPtDel) return H.saveC(ref, x => { x.pts = arr(x.pts).filter(p => p.id !== d.enqKPtDel); }, T('Lieu retiré de la carte'));
            // 🔎
            if (d.enqKQEdit !== undefined) { const v = await askText(T('Recherche enregistrée'), T('Ta question sur la base'), c.q || ''); const q = String(v ?? '').trim(); if (!q || q === c.q) return; return H.saveC(ref, x => { x.q = q.slice(0, 300); }, T('Question : « {q} »', {q})); }
            // ✂
            if (d.enqKTxPick !== undefined) return pickExcerpt(H, ref);
            if (d.enqKTxClear !== undefined) return H.saveC(ref, x => { x.its = []; }, T('Extrait retiré'));
            // ⚖
            if (d.enqKGFact !== undefined) { const v = await askText(T('Un fait'), T('Le fait (ex. date de naissance)'), ''); const n = String(v ?? '').trim(); if (!n) return; return H.saveC(ref, x => { x.facts = [...arr(x.facts), {id: uid('k'), n: n.slice(0, 80)}].slice(0, 40); }, T('Fait « {n} » ajouté', {n})); }
            if (d.enqKGSrc !== undefined) { const it = P().openPicker ? await P().openPicker({kind: 'source', title: T('Une source de la base')}) : null; if (!it || !Number(it.id)) return; const n = String(it.title || it.name || '').slice(0, 120);
                if (arr(c.srcs).some(s => Number(s.ref) === Number(it.id))) return H.toast(T('Cette source est déjà dans la grille.')); return H.saveC(ref, x => { x.srcs = [...arr(x.srcs), {id: uid('s'), ref: Number(it.id), n}].slice(0, 12); }, T('Source « {n} » ajoutée', {n})); }
            if (d.enqKGSrcdel) return H.saveC(ref, x => { x.srcs = arr(x.srcs).filter(s => s.id !== d.enqKGSrcdel); Object.values(obj(x.cells)).forEach(r => { if (r && typeof r === 'object') delete r[d.enqKGSrcdel]; }); }, T('Source retirée de la grille'));
            if (d.enqKGFactdel) return H.saveC(ref, x => { x.facts = arr(x.facts).filter(f => f.id !== d.enqKGFactdel); if (x.cells) delete x.cells[d.enqKGFactdel]; }, T('Fait retiré'));
            if (d.enqKGFactren) { const f0 = arr(c.facts).find(f => f.id === d.enqKGFactren); if (!f0) return; const v = await askText(T('Renommer'), T('Le fait'), f0.n); const n = String(v ?? '').trim(); if (!n) return; return H.saveC(ref, x => { const y = arr(x.facts).find(f => f.id === f0.id); if (y) y.n = n.slice(0, 80); }, T('Fait renommé')); }
            if (d.enqKGCell) { const [fid, sid] = d.enqKGCell.split(':'), f0 = arr(c.facts).find(f => f.id === fid), s0 = arr(c.srcs).find(s => s.id === sid); if (!f0 || !s0) return;
                const v = await askText(`${f0.n} — ${s0.n}`, T('Ce que dit la source'), String(obj(obj(c.cells)[fid])[sid] || '')); if (v === null || v === undefined) return;
                return H.saveC(ref, x => { x.cells = obj(x.cells); x.cells[fid] = obj(x.cells[fid]); const s = String(v).trim().slice(0, 300); if (s) x.cells[fid][sid] = s; else delete x.cells[fid][sid]; }, T('« {f} » selon « {s} »', {f: f0.n, s: s0.n})); }
            // 🧷
            if (d.enqKKbAdd) { const v = await askText(T('Une carte'), T('Ce qu’il y a à faire'), ''); const n = String(v ?? '').trim(); if (!n) return; return H.saveC(ref, x => { x.cards = [...arr(x.cards), {id: uid('c'), t: n.slice(0, 300), c: d.enqKKbAdd}].slice(0, 300); }, T('Carte ajoutée')); }
            if (d.enqKKbMv) { const [id, dd] = d.enqKKbMv.split(':'); let to = ''; await H.saveC(ref, x => { to = kbMove(x, id, Number(dd)) || ''; }, T('Carte déplacée')); return page.querySelector(`[data-enq-cbody="${CSS.escape(ref)}"] [data-enq-k-kbcard="${CSS.escape(id)}"]`)?.focus(); }
            if (d.enqKKbRen) { const x0 = arr(c.cards).find(x => x.id === d.enqKKbRen); if (!x0) return; const v = await askText(T('Modifier'), T('Ce qu’il y a à faire'), x0.t); const n = String(v ?? '').trim(); if (!n) return; return H.saveC(ref, x => { const y = arr(x.cards).find(z => z.id === x0.id); if (y) y.t = n.slice(0, 300); }, T('Carte modifiée')); }
            if (d.enqKKbDel) return H.saveC(ref, x => { x.cards = arr(x.cards).filter(y => y.id !== d.enqKKbDel); }, T('Carte retirée'));
            if (d.enqKKbColren) { const col = arr(c.cols).find(x => x.id === d.enqKKbColren); if (!col) return; const v = await askText(T('Renommer la colonne'), T('Nom'), col.n); const n = String(v ?? '').trim(); if (!n) return; return H.saveC(ref, x => { const y = arr(x.cols).find(z => z.id === col.id); if (y) y.n = n.slice(0, 60); }, T('Colonne renommée')); }
            if (d.enqKKbColdel) return H.saveC(ref, x => { const cols = arr(x.cols), i = cols.findIndex(y => y.id === d.enqKKbColdel); if (i < 0 || cols.length < 2) return; const to = cols[i ? i - 1 : 1].id; arr(x.cards).forEach(y => { if (y.c === d.enqKKbColdel) y.c = to; }); x.cols = cols.filter(y => y.id !== d.enqKKbColdel); }, T('Colonne retirée (ses cartes passent à côté)'));
            if (d.enqKKbColadd !== undefined) { const v = await askText(T('Une colonne'), T('Nom'), ''); const n = String(v ?? '').trim(); if (!n) return; return H.saveC(ref, x => { x.cols = [...arr(x.cols), {id: uid('k'), n: n.slice(0, 60)}].slice(0, 8); }, T('Colonne « {n} » ajoutée', {n})); }
            // 📅
            if (d.enqKSchDel) return H.saveC(ref, x => { x.tasks = arr(x.tasks).filter(y => y.id !== d.enqKSchDel); }, T('Tâche retirée'));
            // ✉️
            if (d.enqKMailAdd !== undefined) return mailDialog(H, ref, '');
            if (d.enqKMailEdit) return mailDialog(H, ref, d.enqKMailEdit);
            if (d.enqKMailDel) return H.saveC(ref, x => { x.mails = arr(x.mails).filter(y => y.id !== d.enqKMailDel); }, T('Courrier retiré'));
            // ⏱
            if (d.enqKChStart !== undefined) return H.saveC(ref, x => { x.run = new Date().toISOString(); }, T('Chronomètre lancé'));
            if (d.enqKChStop !== undefined) { const min = runMin(c.run); return H.saveC(ref, x => { if (x.run) x.ents = [...arr(x.ents), {id: uid('t'), d: today(), min: Math.max(1, min), note: ''}]; x.run = ''; }, T('Séance de {t} notée', {t: hm(Math.max(1, min))})); }
            if (d.enqKChDel) return H.saveC(ref, x => { x.ents = arr(x.ents).filter(y => y.id !== d.enqKChDel); }, T('Séance retirée'));
            // 🌳
            if (d.enqKPtAdd !== undefined) { const it = P().openPicker ? await P().openPicker({kind: 'person', title: T('Une personne')}) : null; if (!it || !Number(it.id)) return; if (arr(c.pp).some(p => Number(p.id) === Number(it.id))) return H.toast(T('Déjà dans l’arbre.')); const n = String(it.title || it.name || '').slice(0, 120);
                return H.saveC(ref, x => { x.pp = [...arr(x.pp), {id: Number(it.id), n}].slice(0, 24); }, T('« {n} » ajouté(e) à l’arbre', {n})); }
            if (d.enqKPtRm) return H.saveC(ref, x => { x.pp = arr(x.pp).filter(p => Number(p.id) !== Number(d.enqKPtRm)); }, T('Personne retirée de l’arbre'));
            // 🔀
            if (d.enqKHAdd !== undefined) return hNodeDialog(H, ref, '', d.enqKHAdd);
            if (d.enqKHEdit) return hNodeDialog(H, ref, d.enqKHEdit, '');
            if (d.enqKHEv) { const [nid, s] = d.enqKHEv.split(':'); return hEvDialog(H, ref, nid, s); }
            if (d.enqKHEvdel) return H.saveC(ref, x => { arr(x.nodes).forEach(n => { n.ev = arr(n.ev).filter(e => e.id !== d.enqKHEvdel); }); }, T('Indice retiré'));
            if (d.enqKHDel) return H.saveC(ref, x => { const gone = new Set([d.enqKHDel]); let more = true; while (more) { more = false; arr(x.nodes).forEach(n => { if (gone.has(n.par) && !gone.has(n.id)) { gone.add(n.id); more = true; } }); } x.nodes = arr(x.nodes).filter(n => !gone.has(n.id)); }, T('Branche retirée'));
            // 🔗
            if (d.enqKInvPick !== undefined) { const it = P().openPicker ? await P().openPicker({kind: 'investigation', title: T('Une autre enquête')}) : null; if (!it || !Number(it.id)) return; if (Number(it.id) === Number(H.invId?.() || 0)) return H.toast(T('C’est cette enquête-ci.'), 'error'); const n = String(it.title || it.name || '').slice(0, 120); return H.saveC(ref, x => { x.iid = Number(it.id); x.n = n; }, T('Enquête « {n} » reliée', {n})); }
            // 🎙
            if (d.enqKRec !== undefined) return recToggle(H, ref, page);
            if (d.enqKNoteCap) { const n0 = arr(c.notes).find(x => x.id === d.enqKNoteCap); if (!n0) return; const v = await askText(T('Légende'), T('Légende'), n0.cap || ''); if (v === null || v === undefined) return; return H.saveC(ref, x => { const y = arr(x.notes).find(z => z.id === n0.id); if (y) y.cap = String(v).trim().slice(0, 200); }, T('Légende enregistrée')); }
            if (d.enqKNoteDel) return H.saveC(ref, x => { x.notes = arr(x.notes).filter(y => y.id !== d.enqKNoteDel); }, T('Note vocale retirée'));
            // ✍️
            if (d.enqKSkEdit !== undefined) return sketchDialog(H, ref);
        });
        page.addEventListener('change', ev => {
            const el = ev.target, [ref] = cOf(el); if (!ref || ro()) return;
            if (el.matches('[data-enq-k-sch-done]')) { const id = el.dataset.enqKSchDone, on = el.checked; return H.saveC(ref, x => { const y = arr(x.tasks).find(z => z.id === id); if (y) y.done = on; }, T(on ? 'Tâche faite' : 'Tâche remise à faire')); }
            if (el.matches('[data-enq-k-h-st]')) { const id = el.dataset.enqKHSt, v = HST.find(x => x[0] === el.value) || HST[0]; return H.saveC(ref, x => { const y = arr(x.nodes).find(z => z.id === id); if (y) y.st = v[0]; }, T('Branche : {s}', {s: T(v[2])})); }
        });
        page.addEventListener('submit', ev => {
            const f = ev.target.closest('[data-enq-k-sch-add], [data-enq-k-ch-add]'); if (!f) return;
            ev.preventDefault(); const ref = refOf(f); if (!ref || ro()) return;
            if (f.matches('[data-enq-k-sch-add]')) {
                const t = f.elements.t.value.trim(), dd = ymd(f.elements.d.value); if (!t) return H.fail(f.elements.t, T('Écris la tâche.')); if (!dd) return H.fail(f.elements.d, T('Choisis la date.'));
                return H.saveC(ref, x => { x.tasks = [...arr(x.tasks), {id: uid('t'), t: t.slice(0, 200), d: dd, done: false, rid: 0}].slice(0, 200); }, T('Tâche du {d} ajoutée (avec son rappel)', {d: dateFr(dd)}));
            }
            const m = readMinutes(f.elements.m.value); if (!m || m <= 0) return H.fail(f.elements.m, T('Une durée : 45, 1 h 30 ou 1:30'));
            return H.saveC(ref, x => { x.ents = [...arr(x.ents), {id: uid('t'), d: ymd(f.elements.d.value) || today(), min: Math.min(m, 24 * 60), note: f.elements.n.value.trim().slice(0, 200)}].slice(0, 500); }, T('Séance de {t} notée', {t: hm(m)}));
        });
        // 🧷 glisser une carte d'une colonne à l'autre ; Alt + ← / → au clavier
        let dragId = '';
        page.addEventListener('dragstart', ev => { const card = ev.target.closest?.('[data-enq-k-kbcard]'); if (!card || ro()) return; dragId = card.dataset.enqKKbcard; ev.dataTransfer.effectAllowed = 'move'; try { ev.dataTransfer.setData('text/plain', dragId); } catch (_) {} card.classList.add('is-drag'); });
        page.addEventListener('dragend', ev => { ev.target.closest?.('[data-enq-k-kbcard]')?.classList.remove('is-drag'); page.querySelectorAll('.enq-k-kbcol.is-over').forEach(x => x.classList.remove('is-over')); dragId = ''; });
        page.addEventListener('dragover', ev => { const col = ev.target.closest?.('[data-enq-k-kbcol]'); if (!col || !dragId) return; ev.preventDefault(); col.classList.add('is-over'); });
        page.addEventListener('dragleave', ev => { const col = ev.target.closest?.('[data-enq-k-kbcol]'); if (col && !col.contains(ev.relatedTarget)) col.classList.remove('is-over'); });
        page.addEventListener('drop', ev => { const col = ev.target.closest?.('[data-enq-k-kbcol]'); if (!col || !dragId) return; ev.preventDefault(); const ref = refOf(col), id = dragId, to = col.dataset.enqKKbcol; dragId = ''; if (!ref) return;
            const c = H.getC(ref), card = arr(c?.cards).find(x => x.id === id); if (!card || card.c === to) return; const name = arr(c.cols).find(x => x.id === to)?.n || '';
            H.saveC(ref, x => { const y = arr(x.cards).find(z => z.id === id); if (y) { y.c = to; x.cards = [...arr(x.cards).filter(z => z !== y), y]; } }, T('Carte mise dans « {c} »', {c: name})); });
        page.addEventListener('keydown', async ev => {
            const card = ev.target.closest?.('[data-enq-k-kbcard]'); if (!card || !ev.altKey || !['ArrowLeft', 'ArrowRight'].includes(ev.key) || ro()) return;
            ev.preventDefault(); const ref = refOf(card), id = card.dataset.enqKKbcard; if (!ref) return;
            await H.saveC(ref, x => { kbMove(x, id, ev.key === 'ArrowLeft' ? -1 : 1); }, T('Carte déplacée'));
            page.querySelector(`[data-enq-cbody="${CSS.escape(ref)}"] [data-enq-k-kbcard="${CSS.escape(id)}"]`)?.focus();
        });
    }

    const X = ext.blocsCommuns;
    if (!X?.add) { console.warn('LCNDA : heritage-blocs-communs.js doit être chargé avant heritage-blocs-communs2.js'); return; }
    X.add({KINDS, HOSTS, LABELS, GROUP, ENQ_GROUP, LIB, fresh, skeleton, body, bind, prep, reportCss});
    ext.blocsCommuns2 = {KINDS, HOSTS, LIB, fresh, skeleton, body, agree, readMinutes, readLatLon, letterText, treeLayout, canRecord}; // pour les essais
})();
