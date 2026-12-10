/* LCNDA — 📒 Fiches, 10 blocs de plus : branchés sur la bibliothèque commune des blocs riches (heritage-blocs-communs.js, add()).
 *  🍲 Recette de famille (ingrédients, étapes, qui la faisait, d'où elle vient, une photo) · 🏺 Objet de famille (description, ses
 *  propriétaires successifs et leurs dates, où il est aujourd'hui, des photos, son histoire) · ✉️ Lettre transcrite (l'image à côté de
 *  la transcription, l'expéditeur, le destinataire, la date, le lieu ; reliée à un document ou une source de la base s'il y en a un) ·
 *  🔢 Chiffres clés (quelques grands nombres calculés d'après la personne ou le lieu, chacun avec ↗ : d'où il vient) · 🌳 Arbre de la
 *  fiche (autour de la personne, générations au choix) · 🌍 Chronologie mondiale (sa vie à côté des événements du monde et du lieu :
 *  monde-autour.json et les miens, chacun avec sa source ↗) · 🗺 Carte de la fiche (les lieux de la personne ou de toutes les personnes
 *  de la fiche, sur le fond de carte hors ligne de l'enquête) · ¹ Notes de bas de page (numérotées ; un bloc Texte y renvoie avec [^1])
 *  · 💡 « Le saviez-vous ? » (une anecdote et sa source) · 🎧 Audio / vidéo (un média de l'app, ou importé ; un lien d'Internet n'est
 *  qu'un lien ; la transcription).
 *  🍲 et 💡 vont dans les Fiches ; les 8 autres aussi dans une enquête (HOSTS, ENQ_GROUP). La personne d'un bloc : la sienne, sinon
 *  celle de l'enquête, sinon la première personne de la fiche. Chaque geste : « ↶ Annuler » (H.saveC), jamais de question avant.
 *  En consultation (kiosque, appareil invité) : lecture seule ; vivants et fiches confidentielles masqués par le serveur.
 *  Serveur : lib/fiches_plus.php. La mise en page à l'impression, la page de garde, les modèles : heritage-fiches-plus2.js.
 *  Essais : tests/test-fiches-plus.js */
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
    const get = (op, q = {}) => A().api('enquetes_plus', {op, ...q}).then(r => (r && r.result !== undefined ? r.result : r));
    const btn = (attrs, html, cls = 'button small secondary', title = '') => `<button type="button" class="${cls}" ${attrs}${title ? ` title="${esc(title)}" aria-label="${esc(title)}"` : ''}>${html}</button>`;
    const mini = (attrs, html, title) => btn(attrs, html, 'icon-button small', title);
    const empty = (ico, text) => `<p class="empty-line"><span class="empty-line-ico" aria-hidden="true">${ico}</span><span class="empty-line-text">${esc(text)}</span></p>`;
    const tools = (o, html) => (o.ro || o.plain ? '' : `<div class="enq-k-tools">${html}</div>`);
    const ctxOf = H => obj(H?.ctx?.());
    const mediaSrc = f => `media/${String(f || '').split('/').map(encodeURIComponent).join('/')}`;
    const pickOne = async (kind, title) => { const it = P().openPicker ? await P().openPicker({kind, title}) : null; return it && Number(it.id) ? {id: Number(it.id), n: String(it.title || it.name || '').slice(0, 120)} : null; };
    const pickMedia = async (types, title, multiple = false) => { const pick = P().openMediaPicker || A().openMediaPicker; if (!pick) return null; return pick({types, title, multiple}); };
    /** une petite fenêtre « une valeur » (jamais window.prompt) : la valeur, ou null (Annuler) */
    const askText = (H, title, label, value = '', multiline = false) => new Promise(res => {
        const dlg = H.dialog('kf-dlg', title, title, `<label class="kf-txlab">${esc(label)}${multiline ? `<textarea name="v" rows="4" maxlength="1000">${esc(value)}</textarea>` : `<input name="v" maxlength="1000" value="${esc(value)}">`}</label>`); let out = null;
        dlg.querySelector('form').addEventListener('submit', ev => { ev.preventDefault(); out = ev.target.v.value; dlg.close(); });
        dlg.addEventListener('close', () => res(out));
        setTimeout(() => { try { dlg.querySelector('[name=v]')?.focus(); } catch (_) {} }, 30);
    });
    const extLink = (H, url, label, o) => (url && /^https?:\/\//i.test(url) ? (H?.linkHtml ? H.linkHtml(url, label || '', o.plain) : `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">↗ ${esc(label || url)}</a>`) : '');
    const personBtn = (p, o) => (Number(p?.id) > 0 && !o.plain ? `<button type="button" class="enq-pp table-link" data-enq-pp="${Number(p.id)}">👤 ${esc(p.n)}</button>` : `👤 ${esc(p?.n || '?')}`);
    const placeBtn = (pl, pn, o) => (Number(pl) > 0 && !o.plain ? `<button type="button" class="enq-link-btn" data-enq-k-open="place:${Number(pl)}">📍 ${esc(pn)}</button>` : `📍 ${esc(pn)}`);
    const BOTH = ['enquete', 'fiche'], FICHE = ['fiche'];
    const nf = n => Number(n).toLocaleString(document.documentElement.lang || 'fr-FR');

    /* ═════════ 👤 la personne d'un bloc : la sienne, sinon celle de l'enquête, sinon la première de la fiche ═════════ */
    const hostPeople = H => { const cx = ctxOf(H); if (H?.host === 'enquete') return [Number(cx.personId) || 0, ...arr(cx.persons).map(p => Number(p?.id || p?.person_id) || 0)].filter(Boolean); return arr(H?.peopleIds?.()).map(Number).filter(Boolean); };
    const defPid = H => hostPeople(H)[0] || 0;
    const pidOf = (c, H) => (c.p && !Number(c.p.id) && c.p.n ? 0 : Number(obj(c.p).id) || defPid(H)); // 🔒 masquée en consultation : rien à lire
    /** nm : le nom lu avec les données (la personne par défaut n'a que son numéro, qu'on ne montre jamais) */
    function whoBar(c, o, H, nm = '') {
        const own = Number(obj(c.p).id) > 0, pid = pidOf(c, H), masked = c.p && !Number(c.p.id) && c.p.n;
        const who = masked ? `👤 ${esc(c.p.n)}` : own ? personBtn(c.p, o) : pid ? personBtn({id: pid, n: nm || '…'}, o) : `<span class="muted">${esc(T('Aucune personne choisie.'))}</span>`;
        const def = !own && pid ? ` <small class="muted">${esc(H?.host === 'enquete' ? T('(la personne de l’enquête)') : T('(la première personne de la fiche)'))}</small>` : '';
        return `<p class="kf-who">${who}${def}${o.ro || o.plain ? '' : ` ${btn('data-kf-pick', `👤 ${esc(T('Choisir…'))}`)}${own && defPid(H) ? ` ${btn('data-kf-me', `↺ ${esc(T(H?.host === 'enquete' ? 'La personne de l’enquête' : 'La personne de la fiche'))}`)}` : ''}`}</p>`;
    }

    /* ═════════ ce qui est lu dans la base : gardé le temps d'une ouverture de la page ═════════ */
    const cache = new Map(), pending = new Map(), NEED = new Map();
    function load(key, fn) {
        if (cache.has(key)) return Promise.resolve(cache.get(key));
        if (!pending.has(key)) pending.set(key, Promise.resolve().then(fn).then(r => ({ok: true, r}), e => ({ok: false, err: e?.message || String(e)})).then(v => { cache.set(key, v); pending.delete(key); return v; }));
        return pending.get(key);
    }
    const got = (key, fn) => { const v = cache.get(key); if (v) return v.ok ? {r: obj(v.r)} : {err: v.err}; NEED.set(key, fn); return {wait: key}; };
    const wait = key => `<p class="muted enq-k-wait" data-kf-load="${esc(key)}">⏳ ${esc(T('Chargement…'))}</p>`;
    const failed = err => empty('⚠️', err || T('Introuvable.'));
    /** ce qu'un bloc lit : [clé, appel] (ou null) — aussi pour l'impression (prep) */
    function needOf(c, H) {
        const pid = pidOf(c, H);
        switch (c.kind) {
            case 'keyfig': if (c.mode === 'place') return Number(c.pl) ? [`kfnums:pl${Number(c.pl)}`, () => get('kfnums', {pl: Number(c.pl)})] : null; return pid ? [`kfnums:${pid}`, () => get('kfnums', {pid})] : null;
            case 'ftree': { if (!pid) return null; const up = Number(c.up ?? 2), down = Number(c.down ?? 1); return [`kftree:${pid}:${up}:${down}`, () => get('kftree', {pid, up, down})]; }
            case 'worldtl': return pid ? [`kfworld:${pid}:${c.local ? 1 : 0}`, () => get('kfworld', {pid, local: c.local ? 1 : 0})] : null;
            case 'fmap': { const ids = c.all !== false && !Number(obj(c.p).id) ? hostPeople(H) : [pid].filter(Boolean); return ids.length ? [`kfmap:${ids.join(',')}`, () => get('kfmap', {pids: ids.join(',')})] : null; }
        }
        return null;
    }
    const readOf = (c, H) => { const n = needOf(c, H); return n ? got(n[0], n[1]) : null; };

    /* ═════════ les lignes d'une liste (ingrédients, étapes, propriétaires, notes, chiffres à moi) : ↑ ↓ ✎ × ═════════ */
    const acts = (o, list, id, edit = true) => (o.ro || o.plain ? '' : `<span class="enq-k-acts">${mini(`data-kf-up="${list}:${esc(id)}"`, '↑', T('Monter'))}${mini(`data-kf-down="${list}:${esc(id)}"`, '↓', T('Descendre'))}${edit ? mini(`data-kf-edit="${list}:${esc(id)}"`, '✎', T('Modifier')) : ''}${mini(`data-kf-del="${list}:${esc(id)}"`, '×', T('Retirer'))}</span>`);
    const addForm = (o, list, ph, extra = '') => (o.ro || o.plain ? '' : `<form class="kf-addline" data-kf-addline="${list}"><input name="t" maxlength="${list === 'steps' ? 1000 : 200}" placeholder="${esc(ph)}" aria-label="${esc(ph)}">${extra}<button type="submit" class="button small secondary" aria-label="${esc(T('Ajouter'))}">＋</button></form>`);

    /* ═════════ 🍲 Recette de famille ═════════ */
    function recipeHtml(c, o, H) {
        const who = Number(obj(c.who).id) > 0 ? personBtn(c.who, o) : c.who?.n && !Number(c.who.id) ? `👤 ${esc(c.who.n)}` : c.whot ? `👤 ${esc(c.whot)}` : '';
        const meta = [who && `<span>${esc(T('Faite par'))} ${who}</span>`, c.from && `<span>🧭 ${esc(T('Vient de'))} ${esc(c.from)}</span>`, c.serves && `<span>🍽 ${esc(c.serves)}</span>`, c.time && `<span>⏱ ${esc(c.time)}</span>`, c.url && `<span>${extLink(H, c.url, T('la source'), o)}</span>`].filter(Boolean).join('');
        const photo = c.f ? `<figure class="kf-photo"><img src="${esc(mediaSrc(c.f))}" alt="${esc(c.title || T('Recette de famille'))}" loading="lazy">${o.ro || o.plain ? '' : mini('data-kf-photo-del', '×', T('Retirer la photo'))}</figure>` : '';
        const ings = arr(c.ings), steps = arr(c.steps);
        const sf = !!c.sf; // 🧰 un savoir-faire : des outils et matériaux au lieu des ingrédients (heritage-blocs-fiches-3.js)
        const ingHtml = `<section class="kf-col"><h4>${sf ? `🧰 ${esc(T('Outils et matériaux'))}` : `🧺 ${esc(T('Ingrédients'))}`}</h4>${ings.length ? `<ul class="kf-ings">${ings.map(x => `<li>${esc(x.t)}${acts(o, 'ings', x.id)}</li>`).join('')}</ul>` : `${window.LCNDA_APP.empty(T(sf ? 'Aucun outil.' : 'Aucun ingrédient.'))}`}${addForm(o, 'ings', T(sf ? 'Un outil ou un matériau (ex. une serpe, de l’osier)' : 'Un ingrédient (ex. 500 g de farine)'))}</section>`;
        const stepHtml = `<section class="kf-col"><h4>🥄 ${esc(T('Étapes'))}</h4>${steps.length ? `<ol class="kf-steps">${steps.map(x => `<li>${esc(x.t)}${acts(o, 'steps', x.id)}</li>`).join('')}</ol>` : `${window.LCNDA_APP.empty(T('Aucune étape.'))}`}${addForm(o, 'steps', T('Une étape'))}</section>`;
        const story = c.story ? `<p class="kf-story">${esc(c.story).replace(/\n/g, '<br>')}</p>` : '';
        return `<div class="kf-recipe">${photo}${meta ? `<p class="kf-meta">${meta}</p>` : ''}<div class="kf-cols">${ingHtml}${stepHtml}</div>${story}</div>`
            + tools(o, `${btn('data-kf-recipe-set', `⚙ ${esc(T('La recette'))}`, 'button small')}${btn('data-kf-photo', `📷 ${esc(T(c.f ? 'Changer la photo' : 'Une photo'))}`)}${btn('data-kf-recipe-who', `👤 ${esc(T('Qui la faisait'))}`)}${btn('data-kf-recipe-sf', sf ? `🍲 ${esc(T('C’est une recette'))}` : `🧰 ${esc(T('C’est un savoir-faire'))}`)}`);
    }
    function recipeDialog(H, ref) {
        const c = H.getC(ref); if (!c) return;
        const dlg = H.dialog('kf-dlg', T('RECETTE DE FAMILLE'), `⚙ ${T('La recette')}`, `<div class="form-grid enq-k-form"><label class="span-2">${esc(T('D’où elle vient'))}<input name="from" maxlength="200" value="${esc(c.from || '')}" placeholder="${esc(T('ex. le cahier de grand-mère, Corrèze'))}"></label>
            <label>${esc(T('Qui la faisait (si pas dans la base)'))}<input name="whot" maxlength="120" value="${esc(c.whot || '')}"></label><label>${esc(T('Pour combien'))}<input name="serves" maxlength="40" value="${esc(c.serves || '')}" placeholder="6"></label>
            <label>${esc(T('Temps'))}<input name="time" maxlength="60" value="${esc(c.time || '')}" placeholder="2 h"></label><label>${esc(T('Lien vers la source'))}<input name="url" type="url" maxlength="1000" value="${esc(c.url || '')}" placeholder="https://…"></label>
            <label class="span-2">${esc(T('Son histoire'))}<textarea name="story" rows="4" maxlength="4000">${esc(c.story || '')}</textarea></label></div>`);
        dlg.querySelector('form').addEventListener('submit', ev => {
            ev.preventDefault(); const f = ev.target, url = f.url.value.trim();
            if (url && !/^https?:\/\/\S+$/i.test(url)) return H.fail(f.url, T('Une adresse qui commence par http:// ou https://'));
            dlg.close(); H.saveC(ref, x => { x.from = f.from.value.trim().slice(0, 200); x.whot = f.whot.value.trim().slice(0, 120); x.serves = f.serves.value.trim().slice(0, 40); x.time = f.time.value.trim().slice(0, 60); x.url = url && H.cleanUrl ? H.cleanUrl(url) : url; x.story = f.story.value.trim().slice(0, 4000); }, T('Recette enregistrée'));
        });
    }

    /* ═════════ 🏺 Objet de famille ═════════ */
    function heirloomHtml(c, o, H) {
        const imgs = arr(c.imgs).filter(m => m.f);
        const gal = imgs.length ? `<div class="kf-gal">${imgs.map(m => `<figure class="kf-photo"><img src="${esc(mediaSrc(m.f))}" alt="${esc(m.cap || m.t || '')}" loading="lazy">${m.cap ? `<figcaption>${esc(m.cap)}</figcaption>` : ''}${o.ro || o.plain ? '' : mini(`data-kf-img-del="${Number(m.mid)}"`, '×', T('Retirer la photo'))}</figure>`).join('')}</div>` : '';
        const owners = arr(c.owners);
        const list = owners.length ? `<ol class="kf-owners">${owners.map(w => `<li><span class="kf-owner-d">${esc([w.from, w.to].filter(Boolean).join(' – ') || '?')}</span><span class="kf-owner-n">${Number(w.pid) > 0 ? personBtn({id: w.pid, n: w.n}, o) : `👤 ${esc(w.n)}`}${w.note ? `<br><small>${esc(w.note)}</small>` : ''}</span>${acts(o, 'owners', w.id)}</li>`).join('')}</ol>` : `${window.LCNDA_APP.empty(T('Aucun propriétaire noté : du premier au dernier.'))}`;
        return `${gal}${c.desc ? `<p class="kf-desc">${esc(c.desc).replace(/\n/g, '<br>')}</p>` : ''}${c.now ? `<p class="kf-now">📍 <b>${esc(T('Aujourd’hui :'))}</b> ${esc(c.now)}</p>` : ''}<h4>🔑 ${esc(T('Ses propriétaires successifs'))}</h4>${list}${c.story ? `<h4>📖 ${esc(T('Son histoire'))}</h4><p class="kf-story">${esc(c.story).replace(/\n/g, '<br>')}</p>` : ''}`
            + (!c.desc && !c.story && !owners.length && !imgs.length ? empty('🏺', T('Un objet transmis : décris-le, dis qui l’a eu, où il est aujourd’hui.')) : '')
            + tools(o, `${btn('data-kf-heir-set', `⚙ ${esc(T('L’objet'))}`, 'button small')}${btn('data-kf-owner-add', `＋ ${esc(T('Un propriétaire'))}`)}${btn('data-kf-imgs', `📷 ${esc(T('Des photos'))}`)}`);
    }
    function heirDialog(H, ref) {
        const c = H.getC(ref); if (!c) return;
        const dlg = H.dialog('kf-dlg', T('OBJET DE FAMILLE'), `⚙ ${T('L’objet')}`, `<div class="form-grid enq-k-form"><label class="span-2">${esc(T('Description'))}<textarea name="desc" rows="3" maxlength="2000">${esc(c.desc || '')}</textarea></label>
            <label class="span-2">${esc(T('Où il est aujourd’hui'))}<input name="now" maxlength="300" value="${esc(c.now || '')}"></label><label class="span-2">${esc(T('Son histoire'))}<textarea name="story" rows="5" maxlength="6000">${esc(c.story || '')}</textarea></label></div>`);
        dlg.querySelector('form').addEventListener('submit', ev => { ev.preventDefault(); const f = ev.target; dlg.close(); H.saveC(ref, x => { x.desc = f.desc.value.trim().slice(0, 2000); x.now = f.now.value.trim().slice(0, 300); x.story = f.story.value.trim().slice(0, 6000); }, T('Objet enregistré')); });
    }
    function ownerDialog(H, ref, id = '') {
        const c = H.getC(ref); if (!c) return; const w = arr(c.owners).find(x => x.id === id) || {};
        let pid = Number(w.pid) || 0;
        const dlg = H.dialog('kf-dlg', T('OBJET DE FAMILLE'), id ? `✎ ${T('Modifier')}` : `＋ ${T('Un propriétaire')}`, `<div class="form-grid enq-k-form"><label class="span-2">${esc(T('Nom'))}<input name="n" maxlength="120" value="${esc(w.n || '')}"></label>
            <div class="span-2">${btn('data-kf-dpick', `👤 ${esc(T('Une personne de la base…'))}`)} <small class="muted" data-kf-dpid>${pid ? esc(T('reliée à sa fiche')) : ''}</small></div>
            <label>${esc(T('De'))}<input name="from" maxlength="40" value="${esc(w.from || '')}" placeholder="1890"></label><label>${esc(T('À'))}<input name="to" maxlength="40" value="${esc(w.to || '')}" placeholder="1932"></label>
            <label class="span-2">${esc(T('Note'))}<input name="note" maxlength="300" value="${esc(w.note || '')}"></label></div>`);
        dlg.addEventListener('click', async ev => { if (!ev.target.closest('[data-kf-dpick]')) return; ev.preventDefault(); const it = await pickOne('person', T('Le propriétaire')); if (!it) return; pid = it.id; dlg.querySelector('[name=n]').value = it.n; dlg.querySelector('[data-kf-dpid]').textContent = T('reliée à sa fiche'); });
        dlg.querySelector('form').addEventListener('submit', ev => {
            ev.preventDefault(); const f = ev.target, n = f.n.value.trim(); if (!n) return H.fail(f.n, T('Écris le nom.'));
            const v = {n: n.slice(0, 120), pid, from: f.from.value.trim().slice(0, 40), to: f.to.value.trim().slice(0, 40), note: f.note.value.trim().slice(0, 300)}; dlg.close();
            if (id) H.saveC(ref, x => { const y = arr(x.owners).find(z => z.id === id); if (y) Object.assign(y, v); }, T('Ligne modifiée'));
            else H.saveC(ref, x => { x.owners = [...arr(x.owners), {id: uid('o'), ...v}]; }, T('Propriétaire ajouté'));
        });
    }

    /* ═════════ ✉️ Lettre transcrite ═════════ */
    const whoOf = (w, o) => (Number(w?.pid) > 0 ? personBtn({id: w.pid, n: w.n}, o) : w?.n ? esc(w.n) : '?');
    function letterHtml(c, o, H) {
        const head = (c.from?.n || c.to?.n || c.d || c.pn) ? `<p class="kf-meta"><span>✍️ ${esc(T('De'))} <b>${whoOf(c.from, o)}</b></span><span>📬 ${esc(T('À'))} <b>${whoOf(c.to, o)}</b></span>${c.d ? `<span>📅 ${esc(c.d)}</span>` : ''}${c.pn ? `<span>${placeBtn(c.pl, c.pn, o)}</span>` : ''}</p>` : '';
        const doc = c.doc && c.doc.id ? `<p class="kf-doc">${c.doc.k === 'source' ? '📚' : '📄'} ${o.plain ? esc(c.doc.n || T('Le document')) : `<button type="button" class="enq-link-btn" data-kf-doc-open>${esc(c.doc.n || T('Le document'))} ↗</button>`}${o.ro || o.plain ? '' : ` ${mini('data-kf-doc-del', '×', T('Ne plus relier'))}`}</p>` : '';
        const img = c.f ? `<figure class="kf-letter-img"><img src="${esc(mediaSrc(c.f))}" alt="${esc(T('La lettre'))}" loading="lazy">${o.plain ? '' : `<figcaption>${btn('data-kf-letter-zoom', `🔍 ${esc(T('Agrandir'))}`)}</figcaption>`}</figure>` : (o.ro || o.plain ? '' : `<div class="kf-letter-img is-empty">${empty('🖼', T('Choisis l’image de la lettre.'))}</div>`);
        const tx = c.tx ? `<div class="kf-tx">${esc(c.tx)}</div>` : `${window.LCNDA_APP.empty(T('Pas encore transcrite.'))}`;
        return `${head}<div class="kf-letter${c.f ? '' : ' no-img'}">${img}<div class="kf-letter-txt"><h4>📝 ${esc(T('Transcription'))}</h4>${tx}</div></div>${c.note ? `<p class="kf-story"><small>${esc(c.note)}</small></p>` : ''}${doc}`
            + tools(o, `${btn('data-kf-letter-set', `⚙ ${esc(T('La lettre'))}`, 'button small')}${btn('data-kf-letter-img', `🖼 ${esc(T(c.f ? 'Changer l’image' : 'L’image'))}`)}${btn('data-kf-letter-tx', `✎ ${esc(T('La transcription'))}`)}${btn('data-kf-doc', `🔗 ${esc(T('Relier à un document'))}`)}`);
    }
    function letterDialog(H, ref) {
        const c = H.getC(ref); if (!c) return;
        const st = {from: {...obj(c.from)}, to: {...obj(c.to)}, pl: Number(c.pl) || 0};
        const dlg = H.dialog('kf-dlg', T('LETTRE TRANSCRITE'), `⚙ ${T('La lettre')}`, `<div class="form-grid enq-k-form">
            <label>${esc(T('Expéditeur'))}<input name="from" maxlength="120" value="${esc(st.from.n || '')}"></label><div>${btn('data-kf-lp="from"', `👤 ${esc(T('Dans la base…'))}`)}</div>
            <label>${esc(T('Destinataire'))}<input name="to" maxlength="120" value="${esc(st.to.n || '')}"></label><div>${btn('data-kf-lp="to"', `👤 ${esc(T('Dans la base…'))}`)}</div>
            <label>${esc(T('Date'))}<input name="d" maxlength="80" value="${esc(c.d || '')}" placeholder="12 mars 1916"></label><label>${esc(T('Lieu'))}<input name="pn" maxlength="120" value="${esc(c.pn || '')}"></label>
            <div class="span-2">${btn('data-kf-lpl', `📍 ${esc(T('Un lieu de la base…'))}`)}</div>
            <label class="span-2">${esc(T('Note'))}<textarea name="note" rows="2" maxlength="1000">${esc(c.note || '')}</textarea></label></div>`);
        dlg.addEventListener('click', async ev => {
            const b = ev.target.closest('[data-kf-lp], [data-kf-lpl]'); if (!b) return; ev.preventDefault();
            if (b.dataset.kfLp) { const k = b.dataset.kfLp, it = await pickOne('person', T(k === 'from' ? 'Expéditeur' : 'Destinataire')); if (!it) return; st[k] = {n: it.n, pid: it.id}; dlg.querySelector(`[name=${k}]`).value = it.n; return; }
            const it = await pickOne('place', T('Lieu')); if (!it) return; st.pl = it.id; dlg.querySelector('[name=pn]').value = it.n;
        });
        dlg.querySelector('form').addEventListener('submit', ev => {
            ev.preventDefault(); const f = ev.target;
            const one = k => { const n = f[k].value.trim().slice(0, 120); return {n, pid: n && n === st[k].n ? Number(st[k].pid) || 0 : 0}; };
            const pn = f.pn.value.trim().slice(0, 120); dlg.close();
            H.saveC(ref, x => { x.from = one('from'); x.to = one('to'); x.d = f.d.value.trim().slice(0, 80); x.pn = pn; x.pl = pn ? st.pl : 0; x.note = f.note.value.trim().slice(0, 1000); }, T('Lettre enregistrée'));
        });
    }
    function textDialog(H, ref, key, eyebrow, title, max = 20000) {
        const c = H.getC(ref); if (!c) return;
        const dlg = H.dialog('kf-dlg kf-txdlg', eyebrow, title, `<label class="kf-txlab">${esc(title)}<textarea name="t" rows="14" maxlength="${max}">${esc(c[key] || '')}</textarea></label>`);
        dlg.querySelector('form').addEventListener('submit', ev => { ev.preventDefault(); const v = ev.target.t.value.replace(/\s+$/, '').slice(0, max); dlg.close(); H.saveC(ref, x => { x[key] = v; }, T('Transcription enregistrée')); });
    }

    /* ═════════ 🔢 Chiffres clés ═════════ */
    const FIG_ICO = {age: '⏳', children: '👶', unions: '💍', grandkids: '👪', siblings: '🧑‍🤝‍🧑', places: '📍', moves: '🚚', agemarr: '💒', agekid: '🍼', events: '🗂', births: '👶', marriages: '💍', deaths: '✝', names: '🔤', span: '📅'};
    function keyfigHtml(c, o, H) {
        const placeMode = c.mode === 'place', R = readOf(c, H), nm = obj(R?.r?.who).n || '';
        const top = placeMode ? `<p class="kf-who">${Number(c.pl) ? placeBtn(c.pl, c.pn, o) : `<span class="muted">${esc(T('Aucun lieu choisi.'))}</span>`}${o.ro || o.plain ? '' : ` ${btn('data-kf-fig-pl', `📍 ${esc(T('Choisir…'))}`)}`}</p>` : whoBar(c, o, H, nm);
        const sw = o.ro || o.plain ? '' : `<div class="kf-seg" role="group" aria-label="${esc(T('D’après'))}">${btn(`data-kf-fig-mode="person" aria-pressed="${!placeMode}"`, `👤 ${esc(T('Une personne'))}`, `button small ${placeMode ? 'secondary' : ''}`)}${btn(`data-kf-fig-mode="place" aria-pressed="${placeMode}"`, `📍 ${esc(T('Un lieu'))}`, `button small ${placeMode ? '' : 'secondary'}`)}</div>`;
        const own = arr(c.own), hide = new Set(arr(c.hide));
        const ownHtml = own.map(x => `<div class="kf-fig is-own"><b>${esc(x.v)}</b><span>${esc(x.n)}</span>${x.note ? `<small class="kf-how">${esc(x.note)}</small>` : ''}${x.url ? `<small class="kf-src">${extLink(H, x.url, T('la source'), o)}</small>` : ''}${acts(o, 'own', x.id)}</div>`).join('');
        let figs = '', note = '';
        if (!R) note = own.length ? '' : empty('🔢', T(placeMode ? 'Choisis un lieu : ses chiffres d’après la base.' : 'Choisis une personne : ses chiffres d’après la base.'));
        else if (R.wait) note = wait(R.wait);
        else if (R.err) note = failed(R.err);
        else if (R.r.hidden) note = empty('🔒', T('{n} : rien à montrer ici.', {n: obj(R.r.who).n || T('Personne vivante')}));
        else {
            figs = arr(R.r.figs).filter(f => !hide.has(f.k)).map(f => { const s = obj(f.src), open = s.k === 'place' ? `data-enq-k-open="place:${Number(s.id)}"` : `data-enq-pp="${Number(s.id)}"`;
                return `<div class="kf-fig" data-kf-fig="${esc(f.k)}"><b>${esc(nf(f.v))}</b><span>${esc(FIG_ICO[f.k] || '')} ${esc(T(f.label))}</span><small class="kf-how">${esc(T(f.how))}${o.plain ? '' : ` <button type="button" class="enq-link-btn kf-srcbtn" ${open} title="${esc(T('D’où vient ce chiffre : {h}', {h: T(f.how)}))}" aria-label="${esc(T('D’où vient ce chiffre : {h}', {h: T(f.how)}))}">↗</button>`}</small></div>`; }).join('');
            if (!figs && !own.length) note = empty('🔢', T('Pas assez de choses dans la base pour calculer des chiffres.'));
        }
        return `${sw}${top}${figs || ownHtml ? `<div class="kf-figs">${figs}${ownHtml}</div>` : ''}${note}` + tools(o, `${R && R.r && arr(R.r.figs).length ? btn('data-kf-fig-hide', `⚙ ${esc(T('Les chiffres montrés'))}`) : ''}${btn('data-kf-fig-own', `＋ ${esc(T('Un chiffre à moi'))}`)}`);
    }
    function figHideDialog(H, ref) {
        const c = H.getC(ref); if (!c) return; const R = readOf(c, H); if (!R?.r) return; const hide = new Set(arr(c.hide));
        const dlg = H.dialog('kf-dlg', T('CHIFFRES CLÉS'), `⚙ ${T('Les chiffres montrés')}`, `<div class="kf-checks">${arr(R.r.figs).map(f => `<label class="checkbox-line"><input type="checkbox" name="k" value="${esc(f.k)}"${hide.has(f.k) ? '' : ' checked'}> <b>${esc(nf(f.v))}</b> ${esc(T(f.label))}</label>`).join('')}</div>`);
        dlg.querySelector('form').addEventListener('submit', ev => { ev.preventDefault(); const on = new Set([...ev.target.querySelectorAll('[name=k]:checked')].map(x => x.value)); dlg.close(); H.saveC(ref, x => { x.hide = arr(R.r.figs).map(f => f.k).filter(k => !on.has(k)); }, T('Chiffres choisis')); });
    }
    function figOwnDialog(H, ref, id = '') {
        const c = H.getC(ref); if (!c) return; const x0 = arr(c.own).find(x => x.id === id) || {};
        const dlg = H.dialog('kf-dlg', T('CHIFFRES CLÉS'), id ? `✎ ${T('Modifier')}` : `＋ ${T('Un chiffre à moi')}`, `<div class="form-grid enq-k-form"><label>${esc(T('Le chiffre'))}<input name="v" maxlength="40" value="${esc(x0.v || '')}" placeholder="12"></label><label>${esc(T('Ce qu’il compte'))}<input name="n" maxlength="80" value="${esc(x0.n || '')}" placeholder="${esc(T('lettres gardées'))}"></label>
            <label class="span-2">${esc(T('D’où il vient'))}<input name="note" maxlength="200" value="${esc(x0.note || '')}"></label><label class="span-2">${esc(T('Lien vers la source'))}<input name="url" type="url" maxlength="1000" value="${esc(x0.url || '')}" placeholder="https://…"></label></div>`);
        dlg.querySelector('form').addEventListener('submit', ev => {
            ev.preventDefault(); const f = ev.target, v = f.v.value.trim(), n = f.n.value.trim(), url = f.url.value.trim();
            if (!v) return H.fail(f.v, T('Écris le chiffre.')); if (!n) return H.fail(f.n, T('Écris ce qu’il compte.'));
            if (url && !/^https?:\/\/\S+$/i.test(url)) return H.fail(f.url, T('Une adresse qui commence par http:// ou https://'));
            const val = {v: v.slice(0, 40), n: n.slice(0, 80), note: f.note.value.trim().slice(0, 200), url: url && H.cleanUrl ? H.cleanUrl(url) : url}; dlg.close();
            if (id) H.saveC(ref, x => { const y = arr(x.own).find(z => z.id === id); if (y) Object.assign(y, val); }, T('Ligne modifiée'));
            else H.saveC(ref, x => { x.own = [...arr(x.own), {id: uid('k'), ...val}]; }, T('Chiffre ajouté'));
        });
    }

    /* ═════════ 🌳 Arbre de la fiche ═════════ */
    const node = (m, o, cls = '') => (m ? `<span class="kf-node ${cls}">${Number(m.id) > 0 && !o.plain ? `<button type="button" class="enq-pp table-link" data-enq-pp="${Number(m.id)}">${esc(m.n)}</button>` : `<b>${esc(m.n)}</b>`}${m.years ? `<small>${esc(m.years)}</small>` : ''}</span>` : `<span class="kf-node is-unknown" aria-label="${esc(T('inconnu'))}">?</span>`);
    function ftreeHtml(c, o, H) {
        const up = Number(c.up ?? 2), down = Number(c.down ?? 1), R = readOf(c, H);
        const sel = (k, v, max, lab) => `<label class="kf-gen">${esc(T(lab))} <select data-kf-gen="${k}">${Array.from({length: max + 1}, (_, i) => `<option value="${i}"${i === v ? ' selected' : ''}>${i}</option>`).join('')}</select></label>`;
        const top = whoBar(c, o, H, obj(R?.r?.root).n) + (o.ro || o.plain ? `<p class="muted"><small>${esc(T('{u} génération(s) d’ancêtres, {d} de descendants', {u: up, d: down}))}</small></p>` : `<p class="kf-gens">${sel('up', up, 4, 'Générations d’ancêtres')}${sel('down', down, 3, 'Générations de descendants')}</p>`);
        if (!R) return top + empty('🌳', T('Choisis une personne : son arbre autour d’elle.'));
        if (R.wait) return top + wait(R.wait); if (R.err) return top + failed(R.err);
        if (R.r.hidden) return top + empty('🔒', T('{n} : rien à montrer ici.', {n: obj(R.r.root).n || T('Personne vivante')}));
        const root = R.r.root; if (!root) return top + failed(T('Introuvable.'));
        const anc = obj(R.r.anc), rows = [];
        for (let g = up; g >= 1; g--) { const n = 2 ** g, cells = []; let any = false; for (let s = n; s < 2 * n; s++) { const m = anc[String(s)]; if (m) any = true; cells.push(node(m, o)); } if (any) rows.push(`<div class="kf-trow" style="--kf-n:${n}" data-kf-gen-row="${g}">${cells.join('')}</div>`); }
        const desc = list => (list.length ? `<ul class="kf-desc">${list.map(k => `<li>${node(k, o)}${desc(arr(k.kids))}</li>`).join('')}</ul>` : '');
        const tree = `<div class="kf-tree-scroll"><div class="kf-tree">${rows.join('')}<div class="kf-trow is-root" style="--kf-n:1">${node(root, o, 'is-root')}</div></div>${down ? desc(arr(R.r.desc)) : ''}</div>`;
        return top + tree + (!rows.length && !arr(R.r.desc).length ? `${window.LCNDA_APP.empty(T('Aucun parent ni enfant dans la base.'))}` : '');
    }

    /* ═════════ 🌍 Chronologie mondiale ═════════ */
    function worldtlHtml(c, o, H) {
        const R = readOf(c, H);
        const top = whoBar(c, o, H, obj(R?.r?.who).n) + (o.ro || o.plain ? '' : `<p class="kf-gens"><label class="checkbox-line"><input type="checkbox" data-kf-wt="local"${c.local ? ' checked' : ''}> ${esc(T('Seulement ce qui touche son lieu'))}</label><label class="checkbox-line"><input type="checkbox" data-kf-wt="life"${c.life !== false ? ' checked' : ''}> ${esc(T('Ses propres événements'))}</label></p>`);
        if (!R) return top + empty('🌍', T('Choisis une personne : sa vie à côté des grands événements.'));
        if (R.wait) return top + wait(R.wait); if (R.err) return top + failed(R.err);
        if (R.r.hidden) return top + empty('🔒', T('{n} : rien à montrer ici.', {n: obj(R.r.who).n || T('Personne vivante')}));
        if (R.r.reason) return top + empty('🌍', T(R.r.reason));
        const b = Number(R.r.from) || 0, rows = [];
        if (c.life !== false) arr(R.r.life).forEach(x => rows.push({y: Number(x.y), side: 'life', html: `<b>${esc(T(x.t))}</b>${x.pn ? ` <small>📍 ${esc(x.pn)}</small>` : ''}`, d: x.d}));
        arr(R.r.world).forEach(x => rows.push({y: Number(x.from), side: 'world', local: x.local, html: `${esc(x.title)}${x.local ? ` <span class="kf-badge">${esc(T('près de chez lui·elle'))}</span>` : ''}${x.url ? ` ${extLink(H, x.url, x.src || T('la source'), o)}` : x.src ? ` <small class="muted">(${esc(x.src)})</small>` : ''}`, d: x.to > x.from ? `${x.from}–${x.to}` : String(x.from)}));
        rows.sort((p, q) => p.y - q.y || (p.side === 'life' ? -1 : 1));
        const head = `<p class="muted"><small>${esc(T('De {a} à {b}', {a: R.r.from, b: R.r.to}))}${R.r.place ? ` · 📍 ${esc(R.r.place)}` : ''} · ${esc(T('{n} événement(s) du monde', {n: arr(R.r.world).length}))}</small></p>`;
        const list = rows.length ? `<ol class="kf-wtl">${rows.map(r => `<li class="is-${r.side}${r.local ? ' is-local' : ''}"><span class="kf-wtl-y">${esc(r.d)}${b && r.y >= b ? `<small>${esc(T('{a} ans', {a: r.y - b}))}</small>` : ''}</span><span class="kf-wtl-ico" aria-hidden="true">${r.side === 'life' ? '👤' : '🌍'}</span><span class="kf-wtl-t">${r.html}</span></li>`).join('')}</ol>` : empty('🌍', T('Aucun grand événement trouvé pour ces années.'));
        return top + head + list;
    }

    /* ═════════ 🗺 Carte de la fiche ═════════ */
    const geo = s => s.lat !== null && s.lat !== undefined && s.lon !== null && s.lon !== undefined && Number.isFinite(Number(s.lat)) && Number.isFinite(Number(s.lon));
    function fmapHtml(c, o, H) {
        const one = Number(obj(c.p).id) > 0 || c.all === false, R = readOf(c, H);
        const top = (one ? whoBar(c, o, H, arr(R?.r?.people)[0]?.n) : `<p class="kf-who">👥 ${esc(T('Les personnes de la fiche'))}${o.ro || o.plain ? '' : ` ${btn('data-kf-pick', `👤 ${esc(T('Une seule personne…'))}`)}`}</p>`)
            + (o.ro || o.plain ? '' : `<p class="kf-gens">${one ? btn('data-kf-map-all', `👥 ${esc(T('Toutes les personnes de la fiche'))}`) : ''}<label class="checkbox-line"><input type="checkbox" data-kf-map-line${c.line ? ' checked' : ''}> ${esc(T('Relier dans l’ordre des dates'))}</label></p>`);
        if (!R) return top + empty('🗺', T('Aucune personne : ajoute un bloc Personnes à la fiche, ou choisis une personne.'));
        if (R.wait) return top + wait(R.wait); if (R.err) return top + failed(R.err);
        const pts = arr(R.r.pts), hid = Number(R.r.hidden) || 0;
        const hidNote = hid ? `<p class="muted"><small>🔒 ${esc(T('{n} personne(s) vivante(s) ou confidentielle(s) pas montrée(s)', {n: hid}))}</small></p>` : '';
        if (!pts.length) return top + empty('🗺', T('Aucun lieu dans ses événements.')) + hidNote;
        const many = arr(R.r.people).length > 1, g = pts.filter(geo);
        const map = !o.plain && g.length && H.pinsMap ? H.pinsMap(g.map((s, i) => ({lat: Number(s.lat), lon: Number(s.lon), name: s.pn || '', labels: [`${s.d} ${T(s.t)}${many ? ` · ${s.who}` : ''}`.trim()], kind: 'step', num: c.line ? i + 1 : 0})), 700, {line: !!c.line, label: T('Carte de la fiche')}) : '';
        const by = new Map(); pts.forEach(s => { const k = s.pl || s.pn; if (!by.has(k)) by.set(k, {pl: s.pl, pn: s.pn, geo: geo(s), evs: []}); by.get(k).evs.push(s); });
        const list = `<ul class="kf-places">${[...by.values()].map(x => `<li>${placeBtn(x.pl, x.pn, o)}${x.geo ? '' : ` <small class="muted">${esc(T('(sans coordonnées)'))}</small>`}<small> — ${x.evs.map(s => esc(`${T(s.t)} ${s.d}${many ? ` (${s.who})` : ''}`.trim())).join(' · ')}</small></li>`).join('')}</ul>`;
        return top + map + list + hidNote + (o.plain || !map ? '' : `<small class="muted">${esc(T('Fond de carte hors ligne : rien ne part sur Internet.'))}</small>`);
    }

    /* ═════════ ¹ Notes de bas de page ═════════ */
    function fnoteHtml(c, o, H) {
        const notes = arr(c.notes);
        const list = notes.length ? `<ol class="kf-notes">${notes.map((x, i) => `<li id="kf-fn-${i + 1}" data-kf-fn="${i + 1}"><span class="kf-fn-t">${esc(x.t)}${x.url ? ` ${extLink(H, x.url, T('la source'), o)}` : ''}</span>${o.plain ? '' : ` <button type="button" class="enq-link-btn kf-fn-back" data-kf-fn-back="${i + 1}" title="${esc(T('Revenir au renvoi'))}" aria-label="${esc(T('Revenir au renvoi'))}">↩</button>`}${acts(o, 'notes', x.id)}</li>`).join('')}</ol>` : empty('¹', T('Aucune note.'));
        return list + (o.ro || o.plain ? '' : `<p class="muted"><small>${esc(T('Dans un bloc Texte, écris [^1] pour renvoyer à la note 1.'))}</small></p>`) + tools(o, btn('data-kf-note-add', `＋ ${esc(T('Une note'))}`, 'button small'));
    }
    function noteDialog(H, ref, id = '') {
        const c = H.getC(ref); if (!c) return; const x0 = arr(c.notes).find(x => x.id === id) || {}, n = id ? arr(c.notes).findIndex(x => x.id === id) + 1 : arr(c.notes).length + 1;
        const dlg = H.dialog('kf-dlg', T('NOTES DE BAS DE PAGE'), `${id ? '✎' : '＋'} ${T('Note {n}', {n})}`, `<div class="form-grid enq-k-form"><label class="span-2">${esc(T('La note'))}<textarea name="t" rows="4" maxlength="1000">${esc(x0.t || '')}</textarea></label><label class="span-2">${esc(T('Lien vers la source'))}<input name="url" type="url" maxlength="1000" value="${esc(x0.url || '')}" placeholder="https://…"></label></div>`);
        dlg.querySelector('form').addEventListener('submit', ev => {
            ev.preventDefault(); const f = ev.target, t = f.t.value.trim(), url = f.url.value.trim();
            if (!t) return H.fail(f.t, T('Écris la note.')); if (url && !/^https?:\/\/\S+$/i.test(url)) return H.fail(f.url, T('Une adresse qui commence par http:// ou https://'));
            const v = {t: t.slice(0, 1000), url: url && H.cleanUrl ? H.cleanUrl(url) : url}; dlg.close();
            if (id) H.saveC(ref, x => { const y = arr(x.notes).find(z => z.id === id); if (y) Object.assign(y, v); }, T('Note modifiée'));
            else H.saveC(ref, x => { x.notes = [...arr(x.notes), {id: uid('n'), ...v}]; }, T('Note {n} ajoutée', {n}));
        });
    }

    /* ═════════ 💡 « Le saviez-vous ? » ═════════ */
    function didykHtml(c, o, H) {
        const box = c.t ? `<aside class="kf-didyk"><span class="kf-didyk-ico" aria-hidden="true">${esc(c.ico || '💡')}</span><div><p class="kf-didyk-h">${esc(T('Le saviez-vous ?'))}</p><p>${esc(c.t).replace(/\n/g, '<br>')}</p>${c.src || c.url ? `<p class="kf-didyk-src"><small>${esc(T('Source :'))} ${esc(c.src || '')}${c.url ? ` ${extLink(H, c.url, c.src ? '' : T('la source'), o)}` : ''}</small></p>` : ''}</div></aside>` : empty('💡', T('Une anecdote, avec sa source.'));
        return box + tools(o, btn('data-kf-didyk', `✎ ${esc(T('L’anecdote'))}`, 'button small'));
    }
    function didykDialog(H, ref) {
        const c = H.getC(ref); if (!c) return;
        const dlg = H.dialog('kf-dlg', T('LE SAVIEZ-VOUS ?'), `✎ ${T('L’anecdote')}`, `<div class="form-grid enq-k-form"><label class="span-2">${esc(T('L’anecdote'))}<textarea name="t" rows="5" maxlength="2000">${esc(c.t || '')}</textarea></label>
            <label>${esc(T('Source'))}<input name="src" maxlength="300" value="${esc(c.src || '')}" placeholder="${esc(T('ex. récit de tante Jeanne'))}"></label><label>${esc(T('Lien vers la source'))}<input name="url" type="url" maxlength="1000" value="${esc(c.url || '')}" placeholder="https://…"></label>
            <label>${esc(T('Icône'))}<input name="ico" maxlength="8" value="${esc(c.ico || '💡')}"></label></div>`);
        dlg.querySelector('form').addEventListener('submit', ev => {
            ev.preventDefault(); const f = ev.target, t = f.t.value.trim(), url = f.url.value.trim();
            if (!t) return H.fail(f.t, T('Écris l’anecdote.')); if (url && !/^https?:\/\/\S+$/i.test(url)) return H.fail(f.url, T('Une adresse qui commence par http:// ou https://'));
            dlg.close(); H.saveC(ref, x => { x.t = t.slice(0, 2000); x.src = f.src.value.trim().slice(0, 300); x.url = url && H.cleanUrl ? H.cleanUrl(url) : url; x.ico = f.ico.value.trim().slice(0, 8) || '💡'; }, T('Anecdote enregistrée'));
        });
    }

    /* ═════════ 🎧 Audio / vidéo ═════════ */
    const isVideo = c => c.mt === 'video';
    function avmediaHtml(c, o, H) {
        const player = c.f ? (o.plain ? `<p>${isVideo(c) ? '🎬' : '🎧'} ${esc(c.cap || c.f.split('/').pop())}</p>` : isVideo(c) ? `<video class="kf-player" controls preload="metadata" src="${esc(mediaSrc(c.f))}"></video>` : `<audio class="kf-player" controls preload="metadata" src="${esc(mediaSrc(c.f))}"></audio>`) : '';
        const web = c.url ? `<p class="kf-weblink">🌐 ${extLink(H, c.url, T('Écouter ou voir sur Internet'), o)} <small class="muted">${esc(T('(un lien : rien n’est téléchargé)'))}</small>${o.ro || o.plain ? '' : ` ${mini('data-kf-av-url-del', '×', T('Retirer le lien'))}`}</p>` : '';
        const cap = c.cap && c.f && !o.plain ? `<p class="kf-cap">${esc(c.cap)}</p>` : '';
        const tx = c.tx ? (o.plain ? `<h4>📝 ${esc(T('Transcription'))}</h4><div class="kf-tx">${esc(c.tx)}</div>` : `<details class="kf-txbox"${c.f || c.url ? '' : ' open'}><summary>📝 ${esc(T('Transcription'))}</summary><div class="kf-tx">${esc(c.tx)}</div></details>`) : '';
        return (player || web ? '' : empty('🎧', T('Un son ou une vidéo de l’app, ou importé de l’ordinateur.'))) + player + cap + web + tx
            + tools(o, `${btn('data-kf-av-pick', `🎧 ${esc(T(c.f ? 'Changer de média' : 'Choisir ou importer…'))}`, 'button small')}${btn('data-kf-av-url', `🌐 ${esc(T('Un lien vers Internet'))}`)}${btn('data-kf-av-tx', `✎ ${esc(T('La transcription'))}`)}${c.f ? btn('data-kf-av-cap', `🏷 ${esc(T('La légende'))}`) : ''}`);
    }

    /* ═════════ la bibliothèque ═════════ */
    const KINDS = {recipe: ['🍲', 'Recette de famille'], heirloom: ['🏺', 'Objet de famille transmis'], letter: ['✉️', 'Lettre transcrite'], keyfig: ['🔢', 'Chiffres clés'], ftree: ['🌳', 'Arbre de la fiche'],
        worldtl: ['🌍', 'Chronologie mondiale'], fmap: ['🗺', 'Carte de la fiche'], fnote: ['¹', 'Notes de bas de page'], didyk: ['💡', 'Le saviez-vous ?'], avmedia: ['🎧', 'Audio / vidéo']};
    const LIB = [
        ['recipe', 'Une recette ou un savoir-faire : les ingrédients ou les outils, les étapes, qui le faisait, une photo'],
        ['heirloom', 'Un objet transmis : ses propriétaires successifs, où il est aujourd’hui, son histoire'],
        ['letter', 'L’image de la lettre à côté de sa transcription : qui écrit, à qui, quand, d’où'],
        ['keyfig', 'Trois ou quatre chiffres en grand, tirés de la base (âge, enfants, déménagements…) ou à toi, chacun avec ↗'],
        ['ftree', 'Un petit arbre autour de la personne, générations au choix'],
        ['worldtl', 'Sa vie à côté des grands événements du monde et du lieu, chacun avec sa source ↗'],
        ['fmap', 'Les lieux de la personne, ou de toutes les personnes de la fiche, sur une carte'],
        ['fnote', 'Des notes numérotées en bas de la fiche ; un texte y renvoie avec [^1]'],
        ['didyk', 'Une anecdote dans un encadré, avec sa source'],
        ['avmedia', 'Un son ou une vidéo de l’app (ou importé), et sa transcription'],
    ];
    const HOSTS = {recipe: FICHE, didyk: FICHE, heirloom: BOTH, letter: BOTH, keyfig: BOTH, ftree: BOTH, worldtl: BOTH, fmap: BOTH, fnote: BOTH, avmedia: BOTH};
    const GROUP = {recipe: 'famille', heirloom: 'famille', letter: 'sourcer', keyfig: 'famille', ftree: 'famille', worldtl: 'epoque', fmap: 'montrer', fnote: 'mise', didyk: 'raconter', avmedia: 'raconter'};
    const ENQ_GROUP = {heirloom: 'person', letter: 'search', keyfig: 'person', ftree: 'person', worldtl: 'epoque', fmap: 'person', fnote: 'share', avmedia: 'share'};
    const NOPART = ['ftree', 'fmap', 'fnote'];
    const WIDE = ['recipe', 'letter', 'ftree', 'worldtl', 'fmap'];
    function fresh(kind) {
        switch (kind) {
            case 'recipe': return {from: '', who: {id: 0, n: ''}, whot: '', serves: '', time: '', url: '', story: '', ings: [], steps: [], mid: 0, f: ''};
            case 'heirloom': return {desc: '', now: '', story: '', owners: [], imgs: []};
            case 'letter': return {mid: 0, f: '', tx: '', from: {n: '', pid: 0}, to: {n: '', pid: 0}, d: '', pn: '', pl: 0, doc: null, note: ''};
            case 'keyfig': return {mode: 'person', p: {id: 0, n: ''}, pl: 0, pn: '', hide: [], own: []};
            case 'ftree': return {p: {id: 0, n: ''}, up: 2, down: 1};
            case 'worldtl': return {p: {id: 0, n: ''}, local: false, life: true};
            case 'fmap': return {p: {id: 0, n: ''}, all: true, line: false};
            case 'fnote': return {notes: []};
            case 'didyk': return {t: '', src: '', url: '', ico: '💡'};
            case 'avmedia': return {mid: 0, f: '', mt: 'audio', url: '', tx: '', cap: ''};
        }
        return {};
    }
    function skeleton(c) {
        const b = fresh(c.kind);
        switch (c.kind) {
            case 'keyfig': return {...b, mode: c.mode === 'place' ? 'place' : 'person', hide: arr(c.hide).slice()};
            case 'ftree': return {...b, up: Number(c.up ?? 2), down: Number(c.down ?? 1)};
            case 'worldtl': return {...b, local: !!c.local, life: c.life !== false};
            case 'fmap': return {...b, all: c.all !== false, line: !!c.line};
            case 'didyk': return {...b, ico: c.ico || '💡'};
        }
        return b;
    }
    function body(c, o, H, ref) {
        switch (c.kind) {
            case 'recipe': return recipeHtml(c, o, H);
            case 'heirloom': return heirloomHtml(c, o, H);
            case 'letter': return letterHtml(c, o, H);
            case 'keyfig': return keyfigHtml(c, o, H);
            case 'ftree': return ftreeHtml(c, o, H);
            case 'worldtl': return worldtlHtml(c, o, H);
            case 'fmap': return fmapHtml(c, o, H);
            case 'fnote': return fnoteHtml(c, o, H);
            case 'didyk': return didykHtml(c, o, H);
            case 'avmedia': return avmediaHtml(c, o, H, ref);
        }
        return '';
    }
    /** pour l'impression : lire d'abord ce que les blocs montrent (chiffres, arbre, chronologie, carte) */
    async function prep(list, H) {
        const all = []; const walk = l => arr(l).forEach(c => { if (c && KINDS[c.kind]) all.push(c); if (c && Array.isArray(c.parts)) walk(c.parts); }); walk(list);
        await Promise.all(all.map(c => { const n = needOf(c, H); return n ? load(n[0], n[1]) : null; }));
    }

    /* ═════════ les gestes ═════════ */
    const LISTS = {ings: 'ings', steps: 'steps', owners: 'owners', notes: 'notes', own: 'own'};
    function bind(page, H, K) {
        const {rerender, refOf, ro} = K;
        for (const k of [...cache.keys()]) if (/^kf/.test(k)) cache.delete(k); // 🔄 relu à chaque ouverture
        const hydrate = () => page.querySelectorAll('[data-kf-load]:not([data-kf-busy])').forEach(el => {
            const ref = refOf(el), key = el.dataset.kfLoad, fn = NEED.get(key); if (!ref || !fn) return; el.dataset.kfBusy = '1';
            load(key, fn).then(() => rerender(ref));
        });
        hydrate(); page.addEventListener('enq-k-drawn', hydrate);
        const own = c => !!(c && KINDS[c.kind]);
        page.addEventListener('click', async ev => {
            const t = ev.target.closest('button'); if (!t || !page.contains(t)) return;
            const d = t.dataset;
            if (d.kfFnBack) { ev.preventDefault(); const a = document.querySelector(`#workspace [data-kf-ref="${CSS.escape(d.kfFnBack)}"]`); a?.scrollIntoView?.({block: 'center'}); a?.focus?.(); return; }
            const ref = refOf(t); if (!ref) return;
            const c = H.getC(ref); if (!own(c)) return;
            if (d.kfLetterZoom !== undefined) { ev.preventDefault(); const im = t.closest('.kf-letter')?.querySelector('img'); if (!im) return; const box = document.createElement('dialog'); box.className = 'modal kf-zoom'; box.innerHTML = `<div class="modal-head"><div><span class="eyebrow">${esc(T('LETTRE TRANSCRITE'))}</span><h2>✉️ ${esc(c.title || T('La lettre'))}</h2></div><button type="button" class="icon-button" data-x aria-label="${esc(T('Fermer'))}">×</button></div><div class="kf-zoom-body"><img src="${esc(im.getAttribute('src'))}" alt=""></div>`; document.body.appendChild(box); box.addEventListener('click', e => { if (e.target.closest('[data-x]')) box.close(); }); box.addEventListener('close', () => box.remove()); box.showModal(); return; }
            if (d.kfDocOpen !== undefined) { ev.preventDefault(); const x = c.doc; if (!x) return; if (x.k === 'source' && ext.shortcuts?.openTarget) return ext.shortcuts.openTarget(`source:${Number(x.id)}`, {}); if (x.k === 'media' && c.f && A().openLightbox) return A().openLightbox([{id: Number(x.id), filename: c.f, title: x.n, media_type: 'document'}], 0, document.body.classList.contains('is-kiosk')); return H.toast(T('Ouvre-le depuis son outil.')); }
            if (ro()) return;
            const listOp = (v, fn) => { const [list, id] = String(v).split(':'); if (!LISTS[list]) return; return fn(list, id); };
            if (d.kfUp || d.kfDown) return listOp(d.kfUp || d.kfDown, (list, id) => H.saveC(ref, x => { const r = arr(x[list]), i = r.findIndex(y => y.id === id), j = i + (d.kfUp ? -1 : 1); if (i < 0 || j < 0 || j >= r.length) return; [r[i], r[j]] = [r[j], r[i]]; }, T('Ligne déplacée')));
            if (d.kfDel) return listOp(d.kfDel, (list, id) => H.saveC(ref, x => { x[list] = arr(x[list]).filter(y => y.id !== id); }, T('Ligne retirée')));
            if (d.kfEdit) return listOp(d.kfEdit, async (list, id) => {
                if (list === 'owners') return ownerDialog(H, ref, id);
                if (list === 'notes') return noteDialog(H, ref, id);
                if (list === 'own') return figOwnDialog(H, ref, id);
                const row = arr(c[list]).find(y => y.id === id); if (!row) return;
                const v = await askText(H, T(list === 'ings' ? 'Ingrédients' : 'Étapes'), T('Modifier'), row.t, list === 'steps'); if (v === null || v === undefined || !String(v).trim()) return;
                H.saveC(ref, x => { const y = arr(x[list]).find(z => z.id === id); if (y) y.t = String(v).trim().slice(0, list === 'steps' ? 1000 : 200); }, T('Ligne modifiée'));
            });
            if (d.kfPick !== undefined) { const it = await pickOne('person', T('La personne')); if (!it) return; return H.saveC(ref, x => { x.p = it; }, T('Personne : {n}', {n: it.n})); }
            if (d.kfMe !== undefined) return H.saveC(ref, x => { x.p = {id: 0, n: ''}; if (x.kind === 'fmap') x.all = false; }, T(H.host === 'enquete' ? 'La personne de l’enquête' : 'La personne de la fiche'));
            // 🍲
            if (d.kfRecipeSet !== undefined) return recipeDialog(H, ref);
            if (d.kfRecipeSf !== undefined) { const on = !c.sf; return H.saveC(ref, x => { x.sf = on; }, T(on ? 'Savoir-faire : outils et étapes' : 'Recette : ingrédients et étapes')); }
            if (d.kfRecipeWho !== undefined) { const it = await pickOne('person', T('Qui la faisait')); if (!it) return; return H.saveC(ref, x => { x.who = it; }, T('Personne : {n}', {n: it.n})); }
            if (d.kfPhoto !== undefined) { const m = await pickMedia(['image'], T('Une photo')); if (!m || !Number(m.id)) return; return H.saveC(ref, x => { x.mid = Number(m.id); x.f = String(m.filename || ''); }, T('Photo ajoutée')); }
            if (d.kfPhotoDel !== undefined) return H.saveC(ref, x => { x.mid = 0; x.f = ''; }, T('Photo retirée'));
            // 🏺
            if (d.kfHeirSet !== undefined) return heirDialog(H, ref);
            if (d.kfOwnerAdd !== undefined) return ownerDialog(H, ref);
            if (d.kfImgs !== undefined) { const l = await pickMedia(['image'], T('Des photos'), true); const ms = arr(l).filter(m => Number(m?.id)); if (!ms.length) return; return H.saveC(ref, x => { const have = new Set(arr(x.imgs).map(m => Number(m.mid))); x.imgs = [...arr(x.imgs), ...ms.filter(m => !have.has(Number(m.id))).map(m => ({mid: Number(m.id), f: String(m.filename || ''), cap: ''}))].slice(0, 12); }, T('{n} photo(s) ajoutée(s)', {n: ms.length})); }
            if (d.kfImgDel) return H.saveC(ref, x => { x.imgs = arr(x.imgs).filter(m => Number(m.mid) !== Number(d.kfImgDel)); }, T('Photo retirée'));
            // ✉️
            if (d.kfLetterSet !== undefined) return letterDialog(H, ref);
            if (d.kfLetterImg !== undefined) { const m = await pickMedia(['image', 'document'], T('L’image de la lettre')); if (!m || !Number(m.id)) return; return H.saveC(ref, x => { x.mid = Number(m.id); x.f = String(m.filename || ''); if (!x.doc) x.doc = {k: 'media', id: Number(m.id), n: String(m.title || m.filename || '').slice(0, 160)}; }, T('Image de la lettre choisie')); }
            if (d.kfLetterTx !== undefined) return textDialog(H, ref, 'tx', T('LETTRE TRANSCRITE'), T('La transcription'));
            if (d.kfDoc !== undefined) { const it = await pickOne('source', T('Le document')); if (!it) return; return H.saveC(ref, x => { x.doc = {k: 'source', id: it.id, n: it.n}; }, T('Relié à « {n} »', {n: it.n})); }
            if (d.kfDocDel !== undefined) return H.saveC(ref, x => { x.doc = null; }, T('Document plus relié'));
            // 🔢
            if (d.kfFigMode) return H.saveC(ref, x => { x.mode = d.kfFigMode === 'place' ? 'place' : 'person'; }, T(d.kfFigMode === 'place' ? 'D’après un lieu' : 'D’après une personne'));
            if (d.kfFigPl !== undefined) { const it = await pickOne('place', T('Un lieu')); if (!it) return; return H.saveC(ref, x => { x.pl = it.id; x.pn = it.n; x.mode = 'place'; }, T('Lieu : {n}', {n: it.n})); }
            if (d.kfFigHide !== undefined) return figHideDialog(H, ref);
            if (d.kfFigOwn !== undefined) return figOwnDialog(H, ref);
            // 🗺
            if (d.kfMapAll !== undefined) return H.saveC(ref, x => { x.p = {id: 0, n: ''}; x.all = true; }, T('Toutes les personnes de la fiche'));
            // ¹
            if (d.kfNoteAdd !== undefined) return noteDialog(H, ref);
            // 💡
            if (d.kfDidyk !== undefined) return didykDialog(H, ref);
            // 🎧
            if (d.kfAvPick !== undefined) { const m = await pickMedia(['audio', 'video'], T('Un son ou une vidéo')); if (!m || !Number(m.id)) return; const mt = m.media_type === 'video' || /\.(mp4|webm|mov|m4v|ogv)$/i.test(m.filename || '') && m.media_type !== 'audio' ? 'video' : 'audio'; return H.saveC(ref, x => { x.mid = Number(m.id); x.f = String(m.filename || ''); x.mt = mt; if (!x.cap) x.cap = String(m.title || '').slice(0, 300); }, T('Média choisi')); }
            if (d.kfAvUrl !== undefined) { const v = await askText(H, T('Un lien vers Internet'), T('L’adresse du son ou de la vidéo (https://…)'), c.url || ''); if (v === null || v === undefined) return; const u = String(v).trim(); if (u && !/^https?:\/\/\S+$/i.test(u)) return H.toast(T('Une adresse qui commence par http:// ou https://'), 'error'); return H.saveC(ref, x => { x.url = u && H.cleanUrl ? H.cleanUrl(u) : u; }, T('Lien enregistré')); }
            if (d.kfAvUrlDel !== undefined) return H.saveC(ref, x => { x.url = ''; }, T('Lien retiré'));
            if (d.kfAvTx !== undefined) return textDialog(H, ref, 'tx', T('AUDIO / VIDÉO'), T('La transcription'));
            if (d.kfAvCap !== undefined) { const v = await askText(H, T('La légende'), T('La légende'), c.cap || ''); if (v === null || v === undefined) return; return H.saveC(ref, x => { x.cap = String(v).trim().slice(0, 300); }, T('Légende enregistrée')); }
        });
        page.addEventListener('change', ev => {
            const t = ev.target, ref = refOf(t); if (!ref || ro()) return; const c = H.getC(ref); if (!own(c)) return;
            if (t.matches('[data-kf-gen]')) { const k = t.dataset.kfGen, v = Number(t.value); return H.saveC(ref, x => { x[k] = v; }, T(k === 'up' ? '{n} génération(s) d’ancêtres' : '{n} génération(s) de descendants', {n: v})); }
            if (t.matches('[data-kf-wt]')) { const k = t.dataset.kfWt, on = t.checked; return H.saveC(ref, x => { x[k] = on; }, T('Chronologie réglée')); }
            if (t.matches('[data-kf-map-line]')) { const on = t.checked; return H.saveC(ref, x => { x.line = on; }, T(on ? 'Lieux reliés dans l’ordre' : 'Lieux sans trait')); }
        });
        page.addEventListener('submit', ev => {
            const f = ev.target.closest('[data-kf-addline]'); if (!f) return; ev.preventDefault(); const ref = refOf(f); if (!ref || ro()) return;
            const c = H.getC(ref); if (!own(c)) return; const list = f.dataset.kfAddline; if (!LISTS[list]) return;
            const t = f.elements.t.value.trim(); if (!t) return H.fail(f.elements.t, T('Écris quelque chose.'));
            H.saveC(ref, x => { x[list] = [...arr(x[list]), {id: uid(list[0]), t: t.slice(0, list === 'steps' ? 1000 : 200)}]; }, T('Ligne ajoutée'));
        });
    }
    const reportCss = '.kf-cols{display:flex;gap:12pt;flex-wrap:wrap}.kf-col{flex:1 1 45%}.kf-photo img,.kf-letter-img img{max-width:100%;max-height:70mm}.kf-letter{display:flex;gap:10pt;align-items:flex-start}.kf-letter>*{flex:1 1 0}.kf-tx{white-space:pre-wrap;font-family:Georgia,serif}'
        + '.kf-figs{display:flex;flex-wrap:wrap;gap:6pt}.kf-fig{border:1.5pt solid #111;padding:4pt 8pt;min-width:28mm}.kf-fig b{display:block;font-size:20pt}.kf-how{display:block;color:#555;font-size:7.5pt}'
        + '.kf-tree{display:flex;flex-direction:column;gap:3pt}.kf-trow{display:flex;gap:3pt;justify-content:center}.kf-node{border:1px solid #111;padding:1pt 4pt;font-size:8pt;text-align:center;flex:1 1 0}.kf-node small{display:block}.kf-desc{margin:3pt 0 0 12pt;font-size:9pt}'
        + '.kf-wtl{list-style:none;padding:0;margin:3pt 0}.kf-wtl li{display:flex;gap:6pt;font-size:9pt;border-bottom:1px solid #ddd}.kf-wtl .is-life{font-weight:bold}.kf-wtl-y{min-width:20mm}.kf-wtl-y small{display:block;font-weight:normal}'
        + '.kf-notes{font-size:8.5pt;border-top:1px solid #111;padding-top:3pt}.kf-didyk{display:flex;gap:6pt;border:2pt solid #111;padding:5pt 8pt;background:#fff8d6}.kf-didyk-h{font-weight:bold;margin:0}.kf-meta span{margin-right:8pt}';
    const X = ext.blocsCommuns; if (!X?.add) return;
    X.add({KINDS, HOSTS, GROUP, ENQ_GROUP, LIB, NOPART, WIDE, fresh, skeleton, body, bind, prep, reportCss});
    ext.fichesPlus = Object.assign(ext.fichesPlus || {}, {KINDS, LIB, HOSTS, fresh, needOf, load, cache}); // aussi pour heritage-fiches-plus2.js et les essais
})();
