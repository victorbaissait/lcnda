/* LCNDA — 🧱 Blocs d'enquête, 2e série (2/2) : la suite de heritage-blocs-enquetes-2.js (même moteur des lignes, même serveur).
 *  9 ✒️ grille des écritures (des morceaux d'images d'actes côte à côte : le découpage de « 🔤 Mots illisibles », heritage-blocs-communs4.js)
 *  · 10 🤝 parrains et témoins (qui revient dans ses actes : event_participants, event_witnesses) · 11 🔤 arbre des noms possibles
 *  · 12 🚶 distances entre les lieux (petite carte dessinée ici, rien n'est chargé en ligne ; ligne droite × 1,3 à 5 km/h, Tobler si le
 *  relief est installé) · 13 📑 rapport de preuve (brouillon fait d'après la page, notes numérotées) · 14 🗑 ce que j'ai écarté et pourquoi
 *  · 15 💬 résumé en une phrase (en haut de la page et dans la liste des enquêtes) · 16 🤲 passer le relais (d'après ce qui reste ouvert)
 *  · 17 📒 envoyer vers une fiche (conclusion, sources, personnes ; « ↶ Annuler » retire la fiche).
 *  Serveur : lib/blocs_enquetes2.php. Essais : tests/test-blocs-enquetes-2.js */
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
    const get = (op, q = {}) => A().api('enquetes_plus', {op, ...q}).then(r => (r && r.result !== undefined ? r.result : r));
    const postA = (action, body) => A().api(action, {}, {method: 'POST', body}).then(r => (r && r.result !== undefined ? r.result : r));
    const btn = (attrs, html, cls = 'button small secondary', title = '') => `<button type="button" class="${cls}" ${attrs}${title ? ` title="${esc(title)}" aria-label="${esc(title)}"` : ''}>${html}</button>`;
    const mini = (attrs, html, title) => btn(attrs, html, 'icon-button small', title);
    const empty = (ico, text) => `<p class="empty-line"><span class="empty-line-ico" aria-hidden="true">${ico}</span><span class="empty-line-text">${esc(text)}</span></p>`;
    const tools = (o, html) => (o.ro || o.plain ? '' : `<div class="enq-k-tools">${html}</div>`);
    const kioskOn = () => document.body.classList.contains('is-kiosk');
    const ctxOf = H => obj(H?.ctx?.());
    const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
    const mediaSrc = f => `media/${String(f || '').split('/').map(encodeURIComponent).join('/')}`;
    const askText = async (title, label, value = '', multi = false) => (A().askText ? A().askText({title, label, value, multiline: multi}) : window.prompt(label, value));
    const E2 = () => ext.blocsEnquetes2 || {};
    const C4 = () => ext.blocsCommuns4 || {};
    const BOTH = ['enquete', 'fiche'], ENQ = ['enquete'];
    const hm = h => { const m = Math.round(Number(h) * 60); return m >= 60 ? T('{h} h {m}', {h: Math.floor(m / 60), m: String(m % 60).padStart(2, '0')}) : T('{m} min', {m}); };
    const nf = (n, d = 1) => Number(n).toLocaleString(document.documentElement.lang || 'fr-FR', {maximumFractionDigits: d});

    /* ═════════ ✒️ 9. Grille des écritures ═════════ */
    const ROLES = [['cure', 'Curé'], ['vicaire', 'Vicaire'], ['greffier', 'Greffier'], ['notaire', 'Notaire'], ['officier', 'Officier d’état civil'], ['temoin', 'Témoin'], ['autre', 'Autre']];
    const roleName = k => T(ROLES.find(r => r[0] === k)?.[1] || 'Autre');
    function scriptsHtml(c, o) {
        const items = arr(c.items), C = C4();
        const grid = items.length ? `<div class="enq-k7-scripts">${items.map((it, i) => `<figure class="enq-k7-sc">${it.f && it.crop && C.cropSvg ? C.cropSvg(it, it.crop, T('Écriture {n}', {n: i + 1})) : it.f ? `<img src="${esc(mediaSrc(it.f))}" alt="">` : `<span class="muted">🔒</span>`}<figcaption><b>${esc(roleName(it.role))}</b>${it.who ? ` · ${esc(it.who)}` : ''}${it.act ? `<br><small>${esc(it.act)}</small>` : ''}${it.note ? `<br><small>📝 ${esc(it.note)}</small>` : ''}${o.ro || o.plain ? '' : `<span class="enq-k-acts">${mini(`data-k7b-sc-crop="${esc(it.id)}"`, '✂', T('Redécouper'))}${mini(`data-k7b-sc-edit="${esc(it.id)}"`, '✎', T('Modifier'))}${mini(`data-k7b-sc-del="${esc(it.id)}"`, '×', T('Retirer'))}</span>`}</figcaption></figure>`).join('')}</div>` : empty('✒️', T('Découpe la même main dans plusieurs actes (curé, greffier, notaire) pour les comparer côte à côte.'));
        return grid + tools(o, btn('data-k7b-sc-add', `＋ ✂ ${esc(T('Une écriture'))}`, 'button small'));
    }
    const natural = f => new Promise(res => { const im = new Image(); im.onload = () => res([im.naturalWidth || 0, im.naturalHeight || 0]); im.onerror = () => res([0, 0]); im.src = mediaSrc(f); });
    function scInfoDialog(H, ref, id, base = null) {
        const c = H.getC(ref), it = arr(c?.items).find(x => x.id === id) || base || {};
        const dlg = H.dialog('enq-k7-sc-dlg', T('GRILLE DES ÉCRITURES'), id ? `✎ ${T('Modifier')}` : `✒️ ${T('Qui a écrit ?')}`, `<div class="form-grid enq-k-form"><label>${esc(T('Rôle'))}<select name="role">${ROLES.map(([k, l]) => `<option value="${k}"${(it.role || 'cure') === k ? ' selected' : ''}>${esc(T(l))}</option>`).join('')}</select></label><label>${esc(T('Nom'))}<input name="who" maxlength="120" value="${esc(it.who || '')}"></label><label class="span-2">${esc(T('Quel acte'))}<input name="act" maxlength="120" value="${esc(it.act || '')}" placeholder="${esc(T('Ex. baptême, 1786'))}"></label><label class="span-2">${esc(T('Note'))}<textarea name="note" rows="2" maxlength="300">${esc(it.note || '')}</textarea></label></div>`);
        dlg.querySelector('form').addEventListener('submit', ev => {
            ev.preventDefault(); const f = ev.target, v = {role: f.role.value, who: f.who.value.trim().slice(0, 120), act: f.act.value.trim().slice(0, 120), note: f.note.value.trim().slice(0, 300)}; dlg.close();
            if (id) H.saveC(ref, x => { const y = arr(x.items).find(z => z.id === id); if (y) Object.assign(y, v); }, T('Écriture modifiée'));
            else H.saveC(ref, x => { x.items = [...arr(x.items), {...base, ...v}]; }, T('Écriture ajoutée'));
        });
    }
    async function scAdd(H, ref) {
        const pick = P().openMediaPicker || A().openMediaPicker; if (!pick) return H.toast(T('Le choix des médias n’est pas disponible.'), 'error');
        const it = await pick({types: ['image'], title: T('Une image d’acte')}); if (!it || !Number(it.id)) return;
        const f = String(it.filename || ''), [iw, ih] = await natural(f), base = {id: uid('i'), mid: Number(it.id), f, iw, ih, crop: null};
        const C = C4(); if (!C.rectDialog) return scInfoDialog(H, ref, '', base);
        C.rectDialog(H, base, {eyebrow: T('GRILLE DES ÉCRITURES'), title: `✂ ${T('Entoure l’écriture')}`, rect: null, ok: r => scInfoDialog(H, ref, '', {...base, crop: r})});
    }

    /* ═════════ 🤝 10. Parrains et témoins ═════════ */
    function godwHtml(c, o, H) {
        const pid = E2().pidOf(c, H), top = E2().whoBar(c, o, H);
        if (!pid) return top + empty('🤝', T('Choisis la personne : ses actes diront qui revient comme parrain, marraine ou témoin.'));
        const L = E2().got(`k7wit:${pid}`, () => get('k7wit', {pid})); if (L.wait) return top + E2().wait(L.wait); if (L.err) return top + E2().failed(L.err);
        const rows = arr(L.r.rows).filter(r => Number(r.n) >= (Number(c.min) || 1));
        if (!rows.length) return top + empty('🤝', T('Personne n’est noté comme parrain, marraine ou témoin dans ses {n} acte(s).', {n: Number(L.r.acts) || 0}));
        return top + `<div class="enq-k7-scroll"><table class="enq-k7-grid enq-k7-wit"><thead><tr><th scope="col">${esc(T('Qui'))}</th><th scope="col">${esc(T('Actes'))}</th><th scope="col">${esc(T('Comme'))}</th></tr></thead><tbody>${rows.map(r => `<tr class="${r.n > 1 ? 'is-again' : ''}" data-k7-wit="${esc(obj(r.who).n)}" data-k7-n="${Number(r.n)}"><td>${Number(obj(r.who).id) ? `<button type="button" class="enq-pp table-link" data-enq-pp="${Number(r.who.id)}">${esc(r.who.n)}</button>` : esc(obj(r.who).n)}</td><td><b>${Number(r.n)}</b> <small class="muted">${esc(arr(r.acts).join(' · '))}</small></td><td>${esc(arr(r.roles).join(', '))}</td></tr>`).join('')}</tbody></table></div>`
            + `<p class="muted"><small>${esc(T('Sur {n} acte(s) de la personne. Ceux qui reviennent sont souvent de la famille ou des voisins.', {n: Number(L.r.acts) || 0}))}</small></p>` + tools(o, btn('data-k7b-wit-min', Number(c.min) > 1 ? `👁 ${esc(T('Montrer tout le monde'))}` : `🔁 ${esc(T('Seulement ceux qui reviennent'))}`));
    }

    /* ═════════ 🔤 11. Arbre des noms possibles ═════════ */
    function namevarHtml(c, o) {
        const rows = arr(c.rows).slice().sort((a, b) => (Number(b.lvl) || 3) - (Number(a.lvl) || 3)), E = E2();
        if (!rows.length) return empty('🔤', T('Les écritures du nom, de la plus sûre à la plus douteuse : MAZAUD, MAZAUX, MAZEAU…')) + tools(o, E.addBtn('namevar'));
        return `<ul class="enq-k7-names">${rows.map(r => { const l = Number(r.lvl) || 3; return `<li class="is-l${l}" style="--k7-ind:${5 - l}"><span class="enq-k7-dots" aria-label="${esc(T('sûr à {n} sur 5', {n: l}))}">${'●'.repeat(l)}${'○'.repeat(5 - l)}</span> <b>${esc(r.n)}</b>${r.note ? ` <small class="muted">${esc(r.note)}</small>` : ''}${E.rowActs(o, 'namevar', r)}</li>`; }).join('')}</ul>` + tools(o, E.addBtn('namevar'));
    }

    /* ═════════ 🚶 12. Distances entre les lieux ═════════ */
    /** une petite carte sans fond (rien n'est chargé en ligne) : les lieux, leurs traits, à l'échelle */
    function distSvg(places, pairs) {
        if (!places.length) return '';
        const la = places.map(p => p.lat), lo = places.map(p => p.lon), k = Math.cos((Math.min(...la) + Math.max(...la)) / 2 * Math.PI / 180);
        const x0 = Math.min(...lo) * k, x1 = Math.max(...lo) * k, y0 = Math.min(...la), y1 = Math.max(...la), w = Math.max(x1 - x0, 0.02), h = Math.max(y1 - y0, 0.02), s = 300 / Math.max(w, h);
        const X = p => 20 + (p.lon * k - x0) * s + (300 - w * s) / 2, Y = p => 20 + (y1 - p.lat) * s + (300 - h * s) / 2;
        return `<svg class="enq-k7-map" viewBox="0 0 340 340" role="img" aria-label="${esc(T('Les lieux et leurs distances'))}"><rect x="1" y="1" width="338" height="338" class="enq-k7-map-bg"/>${pairs.map(p => `<line x1="${X(places[p.a]).toFixed(1)}" y1="${Y(places[p.a]).toFixed(1)}" x2="${X(places[p.b]).toFixed(1)}" y2="${Y(places[p.b]).toFixed(1)}"/>`).join('')}${places.map((p, i) => `<g><circle cx="${X(p).toFixed(1)}" cy="${Y(p).toFixed(1)}" r="6"/><text x="${(X(p) + 9).toFixed(1)}" y="${(Y(p) + 4).toFixed(1)}">${i + 1}</text></g>`).join('')}</svg>`;
    }
    function distHtml(c, o, H) {
        const pid = c.auto === false ? 0 : Number(ctxOf(H).personId) || 0, pls = arr(c.pls).map(x => Number(x.pl)).filter(Boolean);
        const t = tools(o, `${btn('data-k7b-dist-add', `＋ 📍 ${esc(T('Un lieu'))}`, 'button small')}${Number(ctxOf(H).personId) ? btn('data-k7b-dist-auto', c.auto === false ? `☐ ${esc(T('Les lieux de la personne de l’enquête'))}` : `☑ ${esc(T('Les lieux de la personne de l’enquête'))}`) : ''}`);
        if (!pid && !pls.length) return empty('🚶', T('Ajoute des lieux de la base (placés sur la carte) : l’app calcule la marche de l’un à l’autre.')) + t;
        const L = E2().got(`k7dist:${pid}:${pls.join(',')}`, () => get('k7dist', {pid, pls: pls.join(','), auto: pid ? 1 : 0})); if (L.wait) return E2().wait(L.wait) + t; if (L.err) return E2().failed(L.err) + t;
        const places = arr(L.r.places), pairs = arr(L.r.pairs);
        if (places.length < 2) return empty('🚶', T('Il faut au moins deux lieux placés sur la carte (avec leurs coordonnées).')) + t;
        const list = `<ol class="enq-k7-places">${places.map(p => `<li>${esc(p.n)}${arr(c.pls).some(x => Number(x.pl) === p.pl) && !o.ro && !o.plain ? ` ${mini(`data-k7b-dist-del="${p.pl}"`, '×', T('Retirer'))}` : ''}</li>`).join('')}</ol>`;
        const rows = pairs.map(p => `<tr><td>${p.a + 1} ↔ ${p.b + 1}</td><td>${esc(nf(p.km))} km</td><td>${esc(nf(p.path))} km</td><td>${esc(hm(p.hours))}</td><td>${p.tobler ? `${esc(hm(p.tobler.hours))} <small class="muted">↑${p.tobler.up} m ↓${p.tobler.down} m</small>` : '—'}</td></tr>`).join('');
        return `<div class="enq-k7-dist">${distSvg(places, pairs)}${list}</div><div class="enq-k7-scroll"><table class="enq-k7-grid"><thead><tr><th scope="col">${esc(T('Lieux'))}</th><th scope="col">${esc(T('À vol d’oiseau'))}</th><th scope="col">${esc(T('Chemin (× 1,3)'))}</th><th scope="col">${esc(T('À pied, 5 km/h'))}</th><th scope="col">${esc(T('Avec le relief (Tobler)'))}</th></tr></thead><tbody>${rows}</tbody></table></div>`
            + `<p class="muted"><small>${esc(L.r.relief ? T('Le relief installé est pris en compte (règle de Tobler).') : T('Sans le relief : installe-le dans Réglages → Données pour la règle de Tobler.'))}</small></p>` + t;
    }

    /* ═════════ 📑 13. Rapport de preuve ═════════ */
    /** un brouillon d'après la page : la question, ce que disent les pistes explorées (chacune sa note), la conclusion */
    function proofDraft(H) {
        const cx = ctxOf(H), inv = obj(cx.inv), items = arr(cx.items), notes = [], txt = [];
        const fieldCote = i => String(obj(cx.fields?.(i.id)).cote || '').trim();
        const used = items.filter(i => ['explored', 'closed', 'done'].includes(String(i.status)) || i.url || fieldCote(i));
        if (inv.question) txt.push(T('Question : {q}', {q: String(inv.question).trim()}));
        used.forEach(i => { notes.push({id: uid('n'), t: [i.title, fieldCote(i), i.url].filter(Boolean).join(', ')}); txt.push(`${String(i.title || '').trim()}${i.notes ? ` : ${String(i.notes).trim().split('\n')[0]}` : ''} [${notes.length}].`); });
        arr(cx.neg).slice(0, 10).forEach(n => { notes.push({id: uid('n'), t: [n.repository, n.cote, n.what].filter(Boolean).join(', ') || T('Recherche sans résultat')}); txt.push(T('Recherche sans résultat dans {r} [{n}].', {r: n.repository || n.what || '?', n: notes.length})); });
        const concl = String(cx.conclusion || '').trim();
        txt.push(concl ? T('Conclusion : {c}', {c: concl}) : T('Conclusion : (à écrire)'));
        return {text: txt.join('\n\n'), notes};
    }
    const withRefs = s => esc(s).replace(/\[(\d{1,2})\]/g, '<sup>[$1]</sup>').replace(/\n/g, '<br>');
    function proofrepHtml(c, o) {
        const E = E2(), notes = arr(c.notes);
        const text = c.text ? `<div class="enq-k7-proof">${withRefs(c.text)}</div>` : empty('📑', T('« 🤖 Rédiger un brouillon » écrit le rapport d’après la page ; tu le corriges ensuite.'));
        const foot = notes.length ? `<ol class="enq-k7-notes">${notes.map(n => `<li>${esc(n.t)}${E.rowActs(o, 'proofrep', n)}</li>`).join('')}</ol>` : '';
        return text + foot + tools(o, `${btn('data-k7b-proof-draft', `🤖 ${esc(T('Rédiger un brouillon'))}`, 'button small')}${btn('data-k7b-text', `✎ ${esc(T('Écrire'))}`)}${E.addBtn('proofrep')}`);
    }

    /* ═════════ 🗑 14 · 💬 15 · 🤲 16 ═════════ */
    function discardHtml(c, o, H) {
        const E = E2(), rows = arr(c.rows), auto = [...(ext.fiscDeces?.closedRows?.(H, !!o.plain) || []), ...(ext.archivesParlent?.closedRows?.(H, !!o.plain) || [])], dfr = d => (d ? new Date(d + 'T12:00:00').toLocaleDateString(document.documentElement.lang || 'fr-FR') : '');
        // 🧾 les pistes fermées par « La mort vue par le fisc » : elles s'y rouvrent (heritage-blocs-fisc.js) ; rien n'est recopié ici
        const fisc = auto.map(r => `<li class="enq-k7-fisc"><b>🗑 ${esc(r.what)}</b>${r.num ? ` <span class="fisc-num is-mini">${esc(r.num)}</span>` : ''}<br>${esc(T('Pourquoi :'))} ${esc(r.why)} <small class="muted">${r.ico || '🧾'} ${esc(r.title)}</small></li>`).join(''); // 🗃 et celles fermées par une archive qui parle (app-archives-parlent.js)
        return (rows.length || fisc ? `<ul class="enq-k7-rows">${fisc}${rows.map(r => `<li><b>🗑 ${esc(r.what)}</b>${r.d ? ` <small class="muted">${esc(dfr(r.d))}</small>` : ''}${r.why ? `<br>${esc(T('Pourquoi :'))} ${esc(r.why)}` : ''}${E.rowActs(o, 'discard', r)}</li>`).join('')}</ul>` : empty('🗑', T('Les pistes écartées et la raison : on ne les refera pas par erreur.'))) + tools(o, E.addBtn('discard'));
    }
    function onelineHtml(c, o) {
        return (c.text ? `<p class="enq-k7-oneline" data-k7-oneline>💬 ${esc(c.text)}</p>` : empty('💬', T('L’enquête en une phrase : montrée en haut de la page et dans la liste des enquêtes.'))) + tools(o, btn('data-k7b-text', `✎ ${esc(T('Écrire la phrase'))}`, 'button small'));
    }
    const OPEN_ST = ['explored', 'closed', 'done', 'dead'];
    /** ce qui reste ouvert sur la page : pistes, tâches, sources du plan, actes, demandes, questions */
    function openItems(H) {
        const cx = ctxOf(H), out = [];
        arr(cx.items).filter(i => !OPEN_ST.includes(String(i.status))).forEach(i => out.push(['🧭', T('Piste : {t}', {t: i.title || '?'})]));
        (ext.fiscDeces?.openRows?.(H) || []).forEach(t => out.push(['🧾', t])); // ce que la ligne du fisc ouvre
        (ext.archivesParlent?.openRows?.(H) || []).forEach(t => out.push(['🗃', t])); // 🗃 et une archive qui parle (app-archives-parlent.js)
        arr(cx.custom).forEach(c => {
            if (c.kind === 'sched') arr(c.tasks).filter(t => !t.done).forEach(t => out.push(['⏰', `${t.t || t.title || ''}${t.d ? ` (${t.d})` : ''}`]));
            if (c.kind === 'rplan') arr(c.rows).filter(r => !r.done).forEach(r => out.push(['🧭', T('À consulter : {s}', {s: r.src})]));
            if (c.kind === 'notar') arr(c.rows).filter(r => ['todo', 'asked'].includes(r.st || 'todo')).forEach(r => out.push(['📜', [r.who, r.cote].filter(Boolean).join(', ')]));
            if (c.kind === 'askweb') arr(c.rows).filter(r => (r.st || 'open') === 'open').forEach(r => out.push(['🌐', T('Réponse attendue : {q}', {q: r.q})]));
            if (c.kind === 'qa') arr(c.qs).filter(q => q.st !== 'done').forEach(q => out.push(['❓', q.q]));
            if (c.kind === 'list') arr(c.items).filter(x => !x.done).forEach(x => out.push(['☑️', x.t]));
            if (c.kind === 'mail') arr(c.mails).filter(m => m.dir !== 'in' && m.exp && !m.got).forEach(m => out.push(['✉️', T('Réponse attendue : {q}', {q: [m.who, m.subj].filter(Boolean).join(', ')})]));
        });
        return out.filter(x => String(x[1]).trim());
    }
    function handoverDraft(H) {
        const cx = ctxOf(H), inv = obj(cx.inv), open = openItems(H);
        const head = [inv.title ? T('Enquête : {t}', {t: inv.title}) : '', inv.person_name ? T('Sur : {p}', {p: inv.person_name}) : '', inv.question ? T('Question : {q}', {q: String(inv.question).trim()}) : ''].filter(Boolean);
        const concl = String(cx.conclusion || '').trim();
        return [...head, concl ? T('Où j’en suis : {c}', {c: concl}) : '', open.length ? `${T('Ce qui reste à faire :')}\n${open.map(([ic, t]) => `- ${ic} ${t}`).join('\n')}` : T('Rien d’ouvert sur la page.')].filter(Boolean).join('\n\n');
    }
    function handoverHtml(c, o, H) {
        const n = openItems(H).length;
        const head = `<p class="enq-k7-head">${c.to ? `🤲 ${esc(T('Pour : {p}', {p: c.to}))}` : ''}${c.d ? ` <small class="muted">${esc(c.d)}</small>` : ''} <small class="muted">${esc(T('{n} chose(s) encore ouverte(s) sur la page', {n}))}</small></p>`;
        return head + (c.text ? `<div class="enq-k7-note">${esc(c.text).replace(/\n/g, '<br>')}</div>` : empty('🤲', T('« 🤖 Préparer la note » écrit ce qui reste ouvert, pour qui reprendra l’enquête.')))
            + tools(o, `${btn('data-k7b-hand-draft', `🤖 ${esc(T('Préparer la note'))}`, 'button small')}${btn('data-k7b-hand-to', `👤 ${esc(T('Pour qui'))}`)}${btn('data-k7b-text', `✎ ${esc(T('Écrire'))}`)}${c.text ? btn('data-k7b-copy', `📋 ${esc(T('Copier'))}`) : ''}`);
    }

    /* ═════════ 📒 17. Envoyer vers une fiche ═════════ */
    function tofHtml(c, o) {
        const there = Number(c.sid) > 0;
        return (there ? `<p>📒 ${o.plain ? esc(c.sn) : `<button type="button" class="table-link" data-k7b-tof-open="${Number(c.sid)}">↗ ${esc(T('La fiche « {t} »', {t: c.sn || ''}))}</button>`} <small class="muted">${esc(c.at || '')}</small></p>` : empty('📒', T('Une fiche faite de l’enquête : la conclusion, les sources et les personnes, à partager ou à imprimer.')))
            + tools(o, btn('data-k7b-tof-go', there ? `📒 ${esc(T('Refaire la fiche'))}` : `📒 ${esc(T('Créer la fiche'))}`, 'button small'));
    }
    /** les blocs de la fiche : la conclusion (ou le résumé), les sources (pistes avec une cote ou un lien), les personnes */
    function ficheBlocks(H) {
        const cx = ctxOf(H), inv = obj(cx.inv), bid = () => 'b_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
        const one = arr(cx.custom).find(c => c.kind === 'oneline')?.text || '';
        const srcs = arr(cx.items).filter(i => i.url || obj(cx.fields?.(i.id)).cote).map(i => `- ${[i.title, obj(cx.fields?.(i.id)).cote, i.url].filter(Boolean).join(', ')}`);
        const ids = [...new Set([Number(cx.personId), ...arr(cx.persons).map(p => Number(p.person_id || p.id))].filter(Boolean))];
        return {title: String(inv.title || T('Enquête')).slice(0, 120), subtitle: (one || String(inv.question || '')).slice(0, 300), blocks: [
            {id: bid(), type: 'text', title: T('Conclusion'), width: '12', text: String(cx.conclusion || '').trim() || one || T('(à écrire)')},
            ...(srcs.length ? [{id: bid(), type: 'text', title: T('Sources'), width: '6', text: srcs.join('\n')}] : []),
            ...(ids.length ? [{id: bid(), type: 'people', title: T('Personnes'), width: '6', ids, layout: 'grid'}] : [])]};
    }
    async function tofGo(H, ref) {
        const b = ficheBlocks(H);
        let id = 0; try { const r = await postA('save_topic_sheet', {title: b.title, subtitle: b.subtitle, icon: '🕵️', color: '', blocks: b.blocks}); id = Number(r?.id); } catch (error) { return H.toast(error.message, 'error'); }
        if (!id) return;
        const at = today();
        await H.saveC(ref, x => { x.sid = id; x.sn = b.title; x.at = at; }, '', {quiet: true});
        (H.undoToast || A().undoToast)?.(T('📒 Fiche « {t} » créée', {t: b.title}), {
            undo: async () => { await postA('delete_topic_sheet', {id}); await H.saveC(ref, x => { if (Number(x.sid) === id) { x.sid = 0; x.sn = ''; x.at = ''; } }, '', {quiet: true}); },
            redo: async () => { await postA('save_topic_sheet', {undelete: id}); await H.saveC(ref, x => { x.sid = id; x.sn = b.title; x.at = at; }, '', {quiet: true}); }});
    }

    /* ═════════ la bibliothèque ═════════ */
    const KINDS = {scripts: ['✒️', 'Grille des écritures'], godw: ['🤝', 'Parrains et témoins'], namevar: ['🔤', 'Arbre des noms possibles'], dist: ['🚶', 'Distances entre les lieux'], proofrep: ['📑', 'Rapport de preuve'],
        discard: ['🗑', 'Ce que j’ai écarté et pourquoi'], oneline: ['💬', 'Résumé en une phrase'], handover: ['🤲', 'Passer le relais'], tofiche: ['📒', 'Envoyer vers une fiche']};
    const LIB = [
        ['scripts', 'Des morceaux d’actes côte à côte : la main du curé, du greffier, du notaire'],
        ['godw', 'Qui revient comme parrain, marraine ou témoin dans ses actes'],
        ['namevar', 'Les écritures du nom, de la plus sûre à la plus douteuse'],
        ['dist', 'Une petite carte des lieux et la marche de l’un à l’autre'],
        ['proofrep', 'La conclusion rédigée, ses sources en notes numérotées'],
        ['discard', 'Les pistes écartées et pourquoi'],
        ['oneline', 'L’enquête en une phrase, en haut de la page et dans la liste'],
        ['handover', 'Une note pour qui reprendra l’enquête, d’après ce qui reste ouvert'],
        ['tofiche', 'Une fiche faite de la conclusion, des sources et des personnes'],
    ];
    const HOSTS = {scripts: BOTH, godw: BOTH, namevar: BOTH, dist: BOTH, proofrep: BOTH, discard: BOTH, oneline: ENQ, handover: ENQ, tofiche: ENQ};
    const GROUP = {scripts: 'sourcer', godw: 'relier', namevar: 'debattre', dist: 'montrer', proofrep: 'sourcer', discard: 'debattre'};
    const ENQ_GROUP = {scripts: 'conclude', godw: 'person', namevar: 'search', dist: 'search', proofrep: 'conclude', discard: 'conclude', oneline: 'conclude', handover: 'organize', tofiche: 'conclude'};
    const NOPART = Object.keys(KINDS), WIDE = ['scripts', 'dist', 'proofrep'], TOP = ['oneline'];
    function fresh(kind) {
        switch (kind) {
            case 'scripts': return {items: []};
            case 'godw': return {p: {id: 0, n: ''}, min: 1};
            case 'dist': return {pls: [], auto: true};
            case 'proofrep': return {text: '', notes: []};
            case 'oneline': return {text: ''};
            case 'handover': return {text: '', to: '', d: ''};
            case 'tofiche': return {sid: 0, sn: '', at: ''};
            default: return {rows: []};
        }
    }
    const skeleton = c => (c.kind === 'dist' ? {...fresh('dist'), auto: c.auto !== false} : fresh(c.kind));
    function body(c, o, H) {
        switch (c.kind) {
            case 'scripts': return scriptsHtml(c, o, H);
            case 'godw': return godwHtml(c, o, H);
            case 'namevar': return namevarHtml(c, o, H);
            case 'dist': return distHtml(c, o, H);
            case 'proofrep': return proofrepHtml(c, o, H);
            case 'discard': return discardHtml(c, o, H);
            case 'oneline': return onelineHtml(c, o, H);
            case 'handover': return handoverHtml(c, o, H);
            case 'tofiche': return tofHtml(c, o, H);
        }
        return '';
    }
    function bind(page, H, K) {
        const {refOf, ro} = K;
        page.addEventListener('click', async ev => {
            const t = ev.target.closest('button'); if (!t || !page.contains(t)) return;
            const d = t.dataset, ref = refOf(t); if (!ref) return;
            const c = H.getC(ref); if (!c || !KINDS[c.kind]) return;
            if (d.k7bTofOpen) { const st = A().state; if (st) { st.ficheId = Number(d.k7bTofOpen); A().persistUiState?.(); A().setModule?.('fiches'); } return; }
            if (d.k7bCopy !== undefined) { try { await navigator.clipboard.writeText(c.text || ''); H.toast(T('Copié')); } catch (_) { H.toast(T('Copie impossible ici.'), 'error'); } return; }
            if (ro()) return;
            if (d.k7bScAdd !== undefined) return scAdd(H, ref);
            if (d.k7bScEdit) return scInfoDialog(H, ref, d.k7bScEdit);
            if (d.k7bScDel) return H.saveC(ref, x => { x.items = arr(x.items).filter(y => y.id !== d.k7bScDel); }, T('Écriture retirée'));
            if (d.k7bScCrop) { const it = arr(c.items).find(y => y.id === d.k7bScCrop); if (!it?.f || !C4().rectDialog) return; return C4().rectDialog(H, it, {eyebrow: T('GRILLE DES ÉCRITURES'), title: `✂ ${T('Entoure l’écriture')}`, rect: it.crop, ok: r => H.saveC(ref, x => { const y = arr(x.items).find(z => z.id === it.id); if (y) y.crop = r; }, T('Écriture redécoupée'))}); }
            if (d.k7bWitMin !== undefined) return H.saveC(ref, x => { x.min = Number(x.min) > 1 ? 1 : 2; }, '', {quiet: true});
            if (d.k7bDistAdd !== undefined) { const it = P().openPicker ? await P().openPicker({kind: 'place', title: T('Un lieu')}) : null; if (!it || !Number(it.id)) return; if (arr(c.pls).some(x => Number(x.pl) === Number(it.id))) return H.toast(T('Déjà dans la liste.')); return H.saveC(ref, x => { x.pls = [...arr(x.pls), {pl: Number(it.id), pn: String(it.title || it.name || '').slice(0, 120)}].slice(0, 20); }, T('Lieu ajouté')); }
            if (d.k7bDistDel) return H.saveC(ref, x => { x.pls = arr(x.pls).filter(y => Number(y.pl) !== Number(d.k7bDistDel)); }, T('Lieu retiré'));
            if (d.k7bDistAuto !== undefined) return H.saveC(ref, x => { x.auto = x.auto === false; }, '', {quiet: true});
            if (d.k7bProofDraft !== undefined) { const dr = proofDraft(H); return H.saveC(ref, x => { x.text = dr.text.slice(0, 20000); x.notes = dr.notes.slice(0, 60); }, T('Brouillon rédigé : relis-le et corrige-le')); }
            if (d.k7bHandDraft !== undefined) { const tx = handoverDraft(H); return H.saveC(ref, x => { x.text = tx.slice(0, 8000); x.d = today(); }, T('Note préparée')); }
            if (d.k7bHandTo !== undefined) { const v = await askText(T('Pour qui'), T('Qui reprend l’enquête ?'), c.to || ''); if (v === null || v === undefined) return; return H.saveC(ref, x => { x.to = String(v).trim().slice(0, 120); }, T('Enregistré')); }
            if (d.k7bText !== undefined) { const one = c.kind === 'oneline', v = await askText(T(KINDS[c.kind][1]), one ? T('L’enquête en une phrase') : T('Le texte'), c.text || '', !one); if (v === null || v === undefined) return; return H.saveC(ref, x => { x.text = one ? String(v).replace(/\s+/g, ' ').trim().slice(0, 240) : String(v).slice(0, c.kind === 'proofrep' ? 20000 : 8000); }, T('« {t} » enregistré', {t: c.title || T(KINDS[c.kind][1])})); }
            if (d.k7bTofGo !== undefined) return tofGo(H, ref);
        });
    }
    const reportCss = '.enq-k7-scripts{display:flex;flex-wrap:wrap;gap:4mm}.enq-k7-sc{margin:0;width:55mm}.enq-k7-map{width:60mm;height:60mm}.enq-k7-map line{stroke:#055dff}.enq-k7-map circle{fill:#111}.enq-k7-proof sup{font-size:7pt}.enq-k7-oneline{font-size:12pt;font-weight:bold}';
    const X = ext.blocsCommuns; if (!X?.add) return;
    X.add({KINDS, HOSTS, GROUP, ENQ_GROUP, LIB, NOPART, WIDE, TOP, fresh, skeleton, body, bind, reportCss});
    ext.blocsEnquetes2b = {KINDS, KINDS_LIST: Object.keys(KINDS), LIB, HOSTS, proofDraft, handoverDraft, openItems, ficheBlocks, distSvg};
})();
