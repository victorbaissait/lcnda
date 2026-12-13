/* LCNDA — 📒 Blocs des Fiches, 3e série : branchés sur la bibliothèque commune (heritage-blocs-communs.js, add()), donc aussi dans une
 *  enquête et comme morceaux d'un bloc composé (Éditeur de blocs).
 *  1. 🪶 Mot d'époque : un mot ancien en grand, sa nature, ce qu'il voulait dire, le mot d'aujourd'hui, une phrase où on le lit, sa source ↗.
 *  2. 🕰 La vie d'un jour : une journée type d'un métier ou d'un lieu (lieu choisi avec le menu de choix standard), heure par heure,
 *     sur une frise de 24 heures.
 *  3. 🎵 Chanson ou poème : les paroles ou les vers, leur sens ou leur traduction à côté, l'auteur, qui la chantait, la source ↗.
 *  4. 📃 Source à lire : l'extrait d'un acte (et son image, choisie dans la base) et, à côté, ce qu'il dit en clair ; la cote, la date, le lien.
 *  5. 🔭 Questions pour aller plus loin : à demander à la famille (à qui : menu de choix standard) ou à chercher, rangées en deux listes.
 *  6. 🙏 Remerciements et crédits : merci à…, d'où viennent les images (« 🖼 Les images de cette page » les reprend), les textes et sources.
 *  Pour des blocs qui existaient déjà (même idée, pas de doublon) : 🧾 « Prix et salaires » à soi, chacun avec sa source, dans
 *  « 🥖 Coût de la vie » (costOwn, heritage-blocs-communs6.js), 📕 le format « Couverture » du « 🎏 Bandeau », ▦ « En galerie » de la
 *  « 🎞 Visite guidée », 🔖 « Seulement les intertitres » du « 🗂 Sommaire », 🧰 « C'est un savoir-faire » de la « 🍲 Recette ».
 *  Chaque geste est enregistré tout de suite, avec « ↶ Annuler » (H.saveC) ; jamais de question avant. Consultation : lecture seule.
 *  Serveur : lib/blocs_fiches3.php. Essais : tests/test-blocs-fiches-3.js */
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
    const btn = (attrs, html, cls = 'button small secondary', title = '') => `<button type="button" class="${cls}" ${attrs}${title ? ` title="${esc(title)}" aria-label="${esc(title)}"` : ''}>${html}</button>`;
    const mini = (attrs, html, title) => btn(attrs, html, 'icon-button small', title);
    const empty = (ico, text) => `<p class="empty-line"><span class="empty-line-ico" aria-hidden="true">${ico}</span><span class="empty-line-text">${esc(text)}</span></p>`;
    const tools = (o, html) => (o.ro || o.plain ? '' : `<div class="enq-k-tools">${html}</div>`);
    const mediaSrc = f => `media/${String(f || '').split('/').map(encodeURIComponent).join('/')}`;
    const link = (H, url, label, o) => (url && /^https?:\/\//i.test(url) ? (H?.linkHtml ? H.linkHtml(url, label || '', o.plain) : `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">↗ ${esc(label || url)}</a>`) : '');
    const personBtn = (p, o) => (Number(p?.id) > 0 && !o.plain ? `<button type="button" class="enq-pp table-link" data-enq-pp="${Number(p.id)}">👤 ${esc(p.n)}</button>` : `👤 ${esc(p?.n || '?')}`);
    const placeBtn = (pl, pn, o) => (Number(pl) > 0 && !o.plain ? `<button type="button" class="enq-link-btn" data-enq-k-open="place:${Number(pl)}">📍 ${esc(pn)}</button>` : `📍 ${esc(pn)}`);
    const hasP = p => !!(p && (Number(p.id) > 0 || p.n));
    const pickOne = async (kind, title) => { const it = P().openPicker ? await P().openPicker({kind, title}) : null; return it && Number(it.id) ? {id: Number(it.id), n: String(it.title || it.name || '').slice(0, 120)} : null; };
    const pickMedia = async title => { const pick = P().openMediaPicker || A().openMediaPicker; return pick ? pick({types: ['image'], title}) : null; };
    const lines = s => esc(s).replace(/\n/g, '<br>');
    const srcLine = (H, c, o, lab = 'Source :') => (c.src || c.url ? `<p class="bf3-src"><small><span class="muted">${esc(T(lab))}</span> ${esc(c.src || '')}${c.url ? ` ${link(H, c.url, c.src ? '' : T('la source'), o)}` : ''}</small></p>` : '');
    const BOTH = ['enquete', 'fiche'];
    const hhmm = v => (/^([01]\d|2[0-3]):[0-5]\d$/.test(String(v || '')) ? String(v) : '');
    const hLabel = v => { const m = hhmm(v); if (!m) return '—'; const [h, mm] = m.split(':').map(Number); return mm ? T('{h} h {m}', {h, m: String(mm).padStart(2, '0')}) : T('{h} h', {h}); };

    /* ═════════ les champs des fenêtres (lignes et réglages) ═════════ */
    // [clé, libellé, type (text, long, sel, url, year, time, place, person), choix, aide]
    const FWHO = [['fam', '🗣', 'À demander à la famille'], ['res', '🔎', 'À chercher (archives, base, Internet)']];
    const CK = [['thx', '🙏', 'Merci à'], ['img', '🖼', 'Une image'], ['txt', '📚', 'Un texte ou une source']];
    const OWNK = [['price', '🛒', 'Ce que ça coûtait'], ['wage', '💼', 'Ce qu’on gagnait']];
    const SONGK = [['song', '🎵', 'Une chanson'], ['poem', '✒️', 'Un poème']];
    const opts = L => L.map(([k, ic, l]) => [k, `${ic} ${l}`]);
    const lab = (L, k) => L.find(x => x[0] === k) || L[0];
    const ROWS = {
        dayl: {list: 'rows', f: [['h', 'L’heure', 'time'], ['t', 'Ce qu’on fait', 'text'], ['note', 'Un détail (facultatif)', 'long']], add: 'Une heure de la journée', need: 't', eyebrow: 'LA VIE D’UN JOUR'},
        further: {list: 'rows', f: [['q', 'La question', 'long'], ['who', 'Pour', 'sel', opts(FWHO)], ['p', 'À qui la poser (facultatif)', 'person'], ['note', 'Une piste (facultatif)', 'text']], add: 'Une question', need: 'q', eyebrow: 'QUESTIONS POUR ALLER PLUS LOIN'},
        credits: {list: 'rows', f: [['k', 'Sorte', 'sel', opts(CK)], ['n', 'Qui ou quoi', 'text'], ['p', 'Une personne de la base (facultatif)', 'person'], ['what', 'Pour quoi', 'text'], ['lic', 'Licence ou droits (facultatif)', 'text'], ['url', 'Lien (facultatif)', 'url']], add: 'Un remerciement ou un crédit', need: 'n', eyebrow: 'REMERCIEMENTS ET CRÉDITS'},
        cost: {list: 'own', f: [['k', 'Sorte', 'sel', opts(OWNK)], ['t', 'Quoi', 'text', null, 'Ex. 1 kg de pain, une journée de maçon'], ['v', 'Combien (prix ou salaire)', 'text', null, 'Ex. 3 sous, 1,20 franc'], ['y', 'L’année', 'year'], ['src', 'Source', 'text', null, 'Ex. mercuriale de Tulle, livre de comptes'], ['url', 'Lien vers la source (facultatif)', 'url']], add: 'Un prix ou un salaire', need: 't', eyebrow: 'PRIX ET SALAIRES'},
    };
    const SETF = {
        oldword: [['w', 'Le mot ancien', 'text'], ['nat', 'Sa nature ou sa prononciation (facultatif)', 'text', null, 'Ex. nom masculin'], ['d', 'Ce qu’il voulait dire', 'long'], ['now', 'Le mot d’aujourd’hui (facultatif)', 'text'],
            ['ex', 'Une phrase où on le lit (facultatif)', 'long'], ['exs', 'Où on la lit', 'text', null, 'Ex. acte de mariage, Tulle, 1791'], ['era', 'En usage (facultatif)', 'text', null, 'Ex. jusqu’à la Révolution'], ['src', 'Source', 'text'], ['url', 'Lien vers la source (facultatif)', 'url']],
        song: [['sk', 'C’est', 'sel', opts(SONGK)], ['tx', 'Les paroles ou les vers', 'long'], ['tr', 'Le sens ou la traduction (facultatif)', 'long'], ['au', 'L’auteur', 'text', null, 'Ex. inconnu, chanson populaire'], ['y', 'L’année ou l’époque', 'text'],
            ['who', 'Qui la chantait ou la disait (facultatif)', 'text'], ['src', 'Source', 'text'], ['url', 'Lien vers la source (facultatif)', 'url']],
        plainsrc: [['ex', 'L’extrait de l’acte, tel qu’il est écrit', 'long'], ['plain', 'Ce qu’il dit, en clair', 'long'], ['ref', 'L’acte et sa cote', 'text', null, 'Ex. registre de Tulle, 4 E 272, vue 18'], ['d', 'Sa date', 'text'], ['url', 'Lien vers l’acte (facultatif)', 'url']],
        dayl: [['who', 'Pour qui (un métier, une personne)', 'text', null, 'Ex. un meunier, Pierre MAZAUD'], ['pl', 'Le lieu (facultatif)', 'place'], ['y', 'Vers quelle année (facultatif)', 'year']],
    };
    const SET_TITLE = {oldword: 'Le mot ancien', song: 'Le texte', plainsrc: 'Le texte', dayl: 'Pour qui, où, quand'};
    function inputOf([k, label, t, choices, hint], v) {
        const val = v ?? '', help = hint ? `<small class="ui-hint">${esc(T(hint))}</small>` : '';
        switch (t) {
            case 'long': return `<label class="span-2">${esc(T(label))}<textarea name="${k}" rows="${['tx', 'tr', 'ex', 'plain'].includes(k) ? 7 : 3}" maxlength="${['tx', 'tr', 'ex', 'plain'].includes(k) ? 8000 : 2000}">${esc(val)}</textarea>${help}</label>`;
            case 'sel': return `<label>${esc(T(label))}<select name="${k}">${arr(choices).map(([x, l]) => `<option value="${esc(x)}"${String(val) === String(x) ? ' selected' : ''}>${esc(l.replace(/^(\S+) (.*)$/, (m, a, b) => `${a} ${T(b)}`))}</option>`).join('')}</select>${help}</label>`;
            case 'url': return `<label class="span-2">${esc(T(label))}<input name="${k}" type="url" inputmode="url" maxlength="1000" value="${esc(val)}" placeholder="https://…">${help}</label>`;
            case 'year': return `<label>${esc(T(label))}<input name="${k}" inputmode="numeric" maxlength="4" value="${esc(val || '')}" placeholder="1850">${help}</label>`;
            case 'time': return `<label>${esc(T(label))}<input name="${k}" data-ui-time value="${esc(hhmm(val))}">${help}</label>`;
            case 'place': return `<div class="span-2 bf3-pick"><span>${esc(T(label))}</span><span class="bf3-pick-row"><b data-f3-show="${k}">${esc(obj(val).n || '—')}</b> ${btn(`data-f3-pick="place:${k}"`, `📍 ${esc(T('Choisir…'))}`)} ${btn(`data-f3-unpick="${k}"`, '×', 'icon-button small', T('Aucun'))}</span></div>`;
            case 'person': return `<div class="span-2 bf3-pick"><span>${esc(T(label))}</span><span class="bf3-pick-row"><b data-f3-show="${k}">${esc(obj(val).n || '—')}</b> ${btn(`data-f3-pick="person:${k}"`, `👤 ${esc(T('Choisir…'))}`)} ${btn(`data-f3-unpick="${k}"`, '×', 'icon-button small', T('Aucune'))}</span></div>`;
            default: return `<label class="${['t', 'n', 'w', 'who', 'ref', 'src'].includes(k) ? 'span-2' : ''}">${esc(T(label))}<input name="${k}" maxlength="${k === 'v' || k === 'd' || k === 'y' ? 60 : 200}" value="${esc(val)}">${help}</label>`;
        }
    }
    /** une fenêtre de champs : lit les valeurs (out) ou dit ce qui ne va pas ; les lieux et personnes viennent du menu de choix standard */
    function fieldsDialog(H, eyebrow, title, fields, cur, ok) {
        const picked = {};
        fields.filter(f => f[2] === 'place' || f[2] === 'person').forEach(([k]) => { const v = k === 'pl' ? {id: Number(cur.pl) || 0, n: cur.pn || ''} : obj(cur[k]); picked[k] = {id: Number(v.id) || 0, n: String(v.n || '')}; });
        const val = f => (f[2] === 'place' && f[0] === 'pl' ? {n: cur.pn || ''} : cur[f[0]]);
        const dlg = H.dialog('bf3-dlg', eyebrow, title, `<div class="form-grid enq-k-form bf3-form">${fields.map(f => inputOf(f, val(f))).join('')}</div>`);
        dlg.addEventListener('click', async ev => {
            const b = ev.target.closest('[data-f3-pick], [data-f3-unpick]'); if (!b) return; ev.preventDefault();
            if (b.dataset.f3Unpick) { picked[b.dataset.f3Unpick] = {id: 0, n: ''}; dlg.querySelector(`[data-f3-show="${b.dataset.f3Unpick}"]`).textContent = '—'; return; }
            const [what, k] = b.dataset.f3Pick.split(':'); const it = await pickOne(what, T(what === 'place' ? 'Un lieu de la base' : 'Une personne de la base')); if (!it) return;
            picked[k] = it; dlg.querySelector(`[data-f3-show="${k}"]`).textContent = it.n;
        });
        dlg.querySelector('form').addEventListener('submit', ev => {
            ev.preventDefault(); const fm = ev.target, out = {};
            for (const [k, , t] of fields) {
                if (t === 'place') { if (k === 'pl') { out.pl = picked.pl.id; out.pn = picked.pl.n; } continue; }
                if (t === 'person') { out[k] = picked[k].id || picked[k].n ? picked[k] : {id: 0, n: ''}; continue; }
                const el = fm.elements[k]; if (!el) continue;
                const v = String(el.value || '').trim();
                if (t === 'url' && v && !/^https?:\/\/\S+$/i.test(v)) return H.fail(el, T('Une adresse qui commence par http:// ou https://'));
                if (t === 'year' && v && !/^\d{3,4}$/.test(v)) return H.fail(el, T('Une année, par exemple 1850'));
                out[k] = t === 'year' ? (v ? Number(v) : 0) : t === 'time' ? hhmm(v) : t === 'url' && v && H.cleanUrl ? H.cleanUrl(v) : v;
            }
            const bad = ok(out, fm); if (bad) return H.fail(bad[0], bad[1]);
        });
        return dlg;
    }
    function rowDialog(H, ref, rid) {
        const c = H.getC(ref); if (!c || !ROWS[c.kind]) return null;
        const S = ROWS[c.kind], row = arr(c[S.list]).find(r => r.id === rid) || {who: 'fam', k: c.kind === 'cost' ? 'price' : 'thx', y: c.kind === 'cost' ? Number(c.y) || 0 : 0};
        const dlg = fieldsDialog(H, T(S.eyebrow), rid ? `✎ ${T('Modifier')}` : `＋ ${T(S.add)}`, S.f, row, (out, fm) => {
            if (c.kind === 'credits' && !out.n && obj(out.p).n) out.n = out.p.n; // 🙏 une personne de la base suffit
            if (!String(out[S.need] ?? '').trim()) return [fm.elements[S.need], T('Écris au moins « {f} ».', {f: T(S.f.find(f => f[0] === S.need)[1])})];
            if (c.kind === 'cost' && !out.v) return [fm.elements.v, T('Écris combien (ex. 3 sous).')];
            if (c.kind === 'cost' && !out.src && !out.url) return [fm.elements.src, T('Écris d’où vient ce chiffre : sa source.')];
            dlg.close();
            if (rid) H.saveC(ref, x => { const r = arr(x[S.list]).find(y => y.id === rid); if (r) Object.assign(r, out); }, T('Ligne modifiée'));
            else H.saveC(ref, x => { x[S.list] = [...arr(x[S.list]), {id: uid('r'), ...out}]; }, T('Ligne ajoutée'));
            return null;
        });
        return dlg;
    }
    function setDialog(H, ref) {
        const c = H.getC(ref); if (!c || !SETF[c.kind]) return null;
        const dlg = fieldsDialog(H, T(KINDS[c.kind][1]).toUpperCase(), `✎ ${T(SET_TITLE[c.kind])}`, SETF[c.kind], c, (out, fm) => {
            if (c.kind === 'oldword' && !out.w) return [fm.elements.w, T('Écris le mot.')];
            if (c.kind === 'song' && !out.tx) return [fm.elements.tx, T('Écris les paroles ou les vers.')];
            if (c.kind === 'plainsrc' && !out.ex && !out.plain) return [fm.elements.ex, T('Écris l’extrait, ou ce qu’il dit en clair.')];
            dlg.close(); H.saveC(ref, x => { Object.assign(x, out); }, T('« {t} » enregistré', {t: c.title || T(KINDS[c.kind][1])}));
            return null;
        });
        return dlg;
    }
    const acts = (o, r) => (o.ro || o.plain ? '' : `<span class="enq-k-acts">${mini(`data-f3-up="${esc(r.id)}"`, '↑', T('Monter'))}${mini(`data-f3-down="${esc(r.id)}"`, '↓', T('Descendre'))}${mini(`data-f3-edit="${esc(r.id)}"`, '✎', T('Modifier'))}${mini(`data-f3-del="${esc(r.id)}"`, '×', T('Retirer'))}</span>`);
    const addBtn = (kind, first = true) => btn('data-f3-add', `＋ ${esc(T(ROWS[kind].add))}`, first ? 'button small' : 'button small secondary');
    const setBtn = (kind, first) => btn('data-f3-set', `✎ ${esc(T(SET_TITLE[kind]))}`, first ? 'button small' : 'button small secondary');

    /* ═════════ 🪶 1. Mot d'époque ═════════ */
    function oldwordHtml(c, o, H) {
        if (!c.w) return empty('🪶', T('Un mot ancien lu dans un acte ou un récit, et ce qu’il voulait dire.')) + tools(o, setBtn('oldword', true));
        return `<div class="bf3-word"><p class="bf3-word-w" lang="fr">${esc(c.w)}</p>${c.nat ? `<p class="bf3-word-nat"><i>${esc(c.nat)}</i></p>` : ''}
            ${c.d ? `<p class="bf3-word-d"><span class="bf3-lab">${esc(T('Ce qu’il voulait dire'))}</span>${lines(c.d)}</p>` : ''}
            ${c.now ? `<p class="bf3-word-now"><span class="bf3-lab">${esc(T('Aujourd’hui, on dirait'))}</span><b>${esc(c.now)}</b></p>` : ''}
            ${c.ex ? `<blockquote class="bf3-word-ex"><p>« ${lines(c.ex)} »</p>${c.exs ? `<footer>— ${esc(c.exs)}</footer>` : ''}</blockquote>` : ''}
            ${c.era ? `<p class="bf3-word-era"><small><span class="muted">${esc(T('En usage :'))}</span> ${esc(c.era)}</small></p>` : ''}${srcLine(H, c, o)}</div>` + tools(o, setBtn('oldword', false));
    }

    /* ═════════ 🕰 2. La vie d'un jour ═════════ */
    const mins = v => { const m = hhmm(v); if (!m) return -1; const [h, mm] = m.split(':').map(Number); return h * 60 + mm; };
    const byHour = rows => rows.map((r, i) => [r, i]).sort((a, b) => (mins(a[0].h) < 0 ? 9999 : mins(a[0].h)) - (mins(b[0].h) < 0 ? 9999 : mins(b[0].h)) || a[1] - b[1]).map(x => x[0]);
    function daylHtml(c, o) {
        const rows = byHour(arr(c.rows));
        const head = c.who || c.pn || Number(c.y) ? `<p class="bf3-day-head">${c.who ? `<b>${esc(T('La journée : {w}', {w: c.who}))}</b>` : ''}${c.pn ? ` <span>${placeBtn(c.pl, c.pn, o)}</span>` : ''}${Number(c.y) ? ` <span class="ui-badge">${esc(T('vers {y}', {y: String(c.y)}))}</span>` : ''}</p>` : '';
        const t = tools(o, addBtn('dayl', !!(c.who || rows.length)) + setBtn('dayl', !c.who && !rows.length));
        if (!rows.length) return head + empty('🕰', T('Une journée type d’un métier ou d’un lieu : ajoute les heures, du lever au coucher.')) + t;
        const timed = rows.filter(r => mins(r.h) >= 0);
        const bar = timed.length ? `<div class="bf3-daybar" aria-hidden="true">${[0, 6, 12, 18].map(h => `<span class="bf3-tick" style="left:${h / 24 * 100}%">${h}</span>`).join('')}${timed.map(r => `<span class="bf3-dot" style="left:${(mins(r.h) / 1440 * 100).toFixed(2)}%" title="${esc(hLabel(r.h))}"></span>`).join('')}</div>` : '';
        return `${head}${bar}<ol class="bf3-day">${rows.map(r => `<li><span class="bf3-hour">${esc(hLabel(r.h))}</span><span class="bf3-sbody"><b>${esc(r.t)}</b>${r.note ? `<small>${lines(r.note)}</small>` : ''}</span>${acts(o, r)}</li>`).join('')}</ol>${t}`;
    }

    /* ═════════ 🎵 3. Chanson ou poème ═════════ */
    function songHtml(c, o, H) {
        if (!c.tx) return empty('🎵', T('Les paroles d’une chanson ou les vers d’un poème, l’auteur et la source.')) + tools(o, setBtn('song', true));
        const [, ic, l] = lab(SONGK, c.sk || 'song');
        const meta = [c.au && `<span>✍️ ${esc(T('Auteur :'))} <b>${esc(c.au)}</b></span>`, c.y && `<span>📅 ${esc(c.y)}</span>`, c.who && `<span>🗣 ${esc(c.sk === 'poem' ? T('Dit par {w}', {w: c.who}) : T('Chantée par {w}', {w: c.who}))}</span>`].filter(Boolean).join('');
        return `<p class="bf3-song-kind"><small>${ic} ${esc(T(l))}</small></p><div class="bf3-song${c.tr ? ' has-tr' : ''}"><div class="bf3-verses">${lines(c.tx)}</div>${c.tr ? `<div class="bf3-verses is-tr"><span class="bf3-lab">${esc(T('Ce que ça veut dire'))}</span>${lines(c.tr)}</div>` : ''}</div>${meta ? `<p class="bf3-meta">${meta}</p>` : ''}${srcLine(H, c, o)}` + tools(o, setBtn('song', false));
    }

    /* ═════════ 📃 4. Source à lire ═════════ */
    function plainsrcHtml(c, o, H) {
        const img = c.f ? `<figure class="bf3-act-img"><img src="${esc(mediaSrc(c.f))}" alt="${esc(c.ref || T('L’acte'))}" loading="lazy">${o.ro || o.plain ? '' : mini('data-f3-img-del', '×', T('Retirer l’image'))}</figure>` : '';
        const t = tools(o, `${setBtn('plainsrc', !c.ex && !c.plain)}${btn('data-f3-img', `🖼 ${esc(T(c.f ? 'Une autre image de l’acte' : 'L’image de l’acte'))}`)}`);
        if (!c.ex && !c.plain && !c.f) return empty('📃', T('L’extrait d’un acte et, à côté, ce qu’il dit en mots simples.')) + t;
        const foot = [c.ref && `📜 ${esc(c.ref)}`, c.d && `📅 ${esc(c.d)}`, c.url && link(H, c.url, T('voir l’acte'), o)].filter(Boolean).join(' · ');
        return `<div class="bf3-read"><section class="bf3-read-act"><h4>📜 ${esc(T('L’acte (extrait)'))}</h4>${img}${c.ex ? `<p class="bf3-old">${lines(c.ex)}</p>` : ''}</section><section class="bf3-read-plain"><h4>💬 ${esc(T('En clair'))}</h4>${c.plain ? `<p>${lines(c.plain)}</p>` : `<p class="muted">${esc(T('pas encore écrit'))}</p>`}</section></div>${foot ? `<p class="bf3-src"><small>${foot}</small></p>` : ''}` + t;
    }

    /* ═════════ ❔ 5. Questions pour aller plus loin ═════════ */
    function furtherHtml(c, o) {
        const rows = arr(c.rows), t = tools(o, addBtn('further'));
        if (!rows.length) return empty('🔭', T('Ce qu’il reste à demander à la famille, ou à chercher : pour la suite.')) + t;
        return FWHO.map(([k, ic, l]) => { const qs = rows.filter(r => (r.who === 'res' ? 'res' : 'fam') === k); return qs.length ? `<section class="bf3-q is-${k}"><h4>${ic} ${esc(T(l))}</h4><ol>${qs.map(r => `<li><span class="bf3-sbody"><b>${lines(r.q)}</b>${hasP(r.p) ? `<small>${esc(T('À qui :'))} ${personBtn(r.p, o)}</small>` : ''}${r.note ? `<small class="muted">💡 ${esc(r.note)}</small>` : ''}</span>${acts(o, r)}</li>`).join('')}</ol></section>` : ''; }).join('') + t;
    }

    /* ═════════ 🙏 6. Remerciements et crédits ═════════ */
    function creditsHtml(c, o, H) {
        const rows = arr(c.rows), t = tools(o, `${addBtn('credits')}${btn('data-f3-scan', `🖼 ${esc(T('Les images de cette page'))}`)}`);
        if (!rows.length) return empty('🙏', T('Qui a aidé, et d’où viennent les images et les textes de la page.')) + t;
        const SEC = {thx: 'Merci à', img: 'Les images', txt: 'Les textes et les sources'};
        return CK.map(([k, ic]) => { const rs = rows.filter(r => (CK.some(x => x[0] === r.k) ? r.k : 'thx') === k); return rs.length ? `<section class="bf3-cred is-${k}"><h4>${ic} ${esc(T(SEC[k]))}</h4><ul>${rs.map(r => `<li><span class="bf3-sbody"><span>${Number(obj(r.p).id) > 0 ? personBtn(r.p, o) : `<b>${esc(r.n)}</b>`}${r.what ? ` — ${esc(r.what)}` : ''}</span>${r.lic || r.url ? `<small>${r.lic ? `© ${esc(r.lic)}` : ''}${r.url ? ` ${link(H, r.url, '', o)}` : ''}</small>` : ''}${k === 'img' && !r.what && !r.lic && !r.url && !(o.ro || o.plain) ? `<small class="muted">${esc(T('D’où vient-elle ? ✎ pour le dire.'))}</small>` : ''}</span>${acts(o, r)}</li>`).join('')}</ul></section>` : ''; }).join('') + t;
    }
    /** 🖼 les images montrées ailleurs dans la page (hors de ce bloc) : leur nom de fichier et leur titre */
    function pageImages(page, ref) {
        const seen = new Map();
        page.querySelectorAll('img[src^="media/"]').forEach(im => {
            if (im.closest(`[data-enq-cbody="${CSS.escape(ref)}"]`)) return;
            const f = decodeURIComponent(String(im.getAttribute('src') || '').replace(/^media\//, '').split('?')[0]); if (!f || /^thumbs?\//.test(f)) return;
            if (!seen.has(f)) seen.set(f, String(im.getAttribute('alt') || '').trim() || f.split('/').pop());
        });
        return [...seen.values()];
    }

    /* ═════════ 🧾 Prix et salaires à soi, dans « 🥖 Coût de la vie » (heritage-blocs-communs6.js) ═════════ */
    function costOwn(c, o, H) {
        const rows = arr(c.own);
        const html = rows.length ? `<h4 class="enq-k-h4">🧾 ${esc(T('Mes prix et salaires, sourcés'))}</h4><ul class="bf3-own">${rows.map(r => { const [, ic, l] = lab(OWNK, r.k); return `<li><span class="bf3-sbody"><span><span title="${esc(T(l))}" aria-label="${esc(T(l))}">${ic}</span> ${esc(r.t)} : <b class="bf3-v">${esc(r.v)}</b>${Number(r.y) ? ` <small class="muted">(${esc(String(r.y))})</small>` : ''}</span><small>${esc(T('Source :'))} ${esc(r.src || '')}${r.url ? ` ${link(H, r.url, r.src ? '' : T('la source'), o)}` : ''}</small></span>${acts(o, r)}</li>`; }).join('')}</ul>` : '';
        return {html, tools: addBtn('cost', false)};
    }

    /* ═════════ la bibliothèque ═════════ */
    const KINDS = {oldword: ['🪶', 'Mot d’époque'], dayl: ['🕰', 'La vie d’un jour'], song: ['🎵', 'Chanson ou poème'], plainsrc: ['📃', 'Source à lire'],
        further: ['🔭', 'Questions pour aller plus loin'], credits: ['🙏', 'Remerciements et crédits']};
    const LIB = [
        ['oldword', 'Un mot ancien en grand, ce qu’il voulait dire, une phrase où on le lit'],
        ['dayl', 'Une journée type d’un métier ou d’un lieu, heure par heure'],
        ['song', 'Les paroles ou les vers, leur sens, l’auteur et la source'],
        ['plainsrc', 'Encadré : l’extrait d’un acte et, à côté, ce qu’il dit en clair'],
        ['further', 'À demander à la famille ou à chercher, pour la suite'],
        ['credits', 'Qui a aidé, d’où viennent les images et les textes'],
    ];
    const HOSTS = Object.fromEntries(Object.keys(KINDS).map(k => [k, BOTH]));
    const GROUP = {oldword: 'epoque', dayl: 'epoque', song: 'raconter', plainsrc: 'sourcer', further: 'raconter', credits: 'sourcer'};
    const ENQ_GROUP = {oldword: 'epoque', dayl: 'epoque', song: 'share', plainsrc: 'search', further: 'conclude', credits: 'share'};
    const WIDE = ['dayl', 'song', 'plainsrc'];
    function fresh(kind) {
        switch (kind) {
            case 'oldword': return {w: '', nat: '', d: '', now: '', ex: '', exs: '', era: '', src: '', url: ''};
            case 'song': return {sk: 'song', tx: '', tr: '', au: '', y: '', who: '', src: '', url: ''};
            case 'plainsrc': return {ex: '', plain: '', ref: '', d: '', url: '', mid: 0, f: ''};
            case 'dayl': return {who: '', pl: 0, pn: '', y: 0, rows: []};
            default: return {rows: []};
        }
    }
    const skeleton = c => (c.kind === 'dayl' ? {...fresh('dayl'), who: c.who || '', pl: c.pl || 0, pn: c.pn || '', y: c.y || 0} : c.kind === 'song' ? {...fresh('song'), sk: c.sk || 'song'} : fresh(c.kind));
    function body(c, o, H) {
        switch (c.kind) {
            case 'oldword': return oldwordHtml(c, o, H);
            case 'dayl': return daylHtml(c, o, H);
            case 'song': return songHtml(c, o, H);
            case 'plainsrc': return plainsrcHtml(c, o, H);
            case 'further': return furtherHtml(c, o, H);
            case 'credits': return creditsHtml(c, o, H);
        }
        return '';
    }
    function bind(page, H, K) {
        const {refOf, ro} = K;
        page.addEventListener('click', async ev => {
            const t = ev.target.closest('button'); if (!t || !page.contains(t)) return;
            const d = t.dataset; if (!Object.keys(d).some(k => k.startsWith('f3'))) return;
            const ref = refOf(t); if (!ref) return;
            const c = H.getC(ref); if (!c || !(KINDS[c.kind] || c.kind === 'cost') || ro()) return;
            const S = ROWS[c.kind], list = S?.list || 'rows';
            if (d.f3Add !== undefined) return rowDialog(H, ref, '');
            if (d.f3Edit) return rowDialog(H, ref, d.f3Edit);
            if (d.f3Del) return H.saveC(ref, x => { x[list] = arr(x[list]).filter(r => r.id !== d.f3Del); }, T('Ligne retirée'));
            if (d.f3Up || d.f3Down) { const id = d.f3Up || d.f3Down, up = !!d.f3Up; return H.saveC(ref, x => { const r = arr(x[list]), i = r.findIndex(y => y.id === id), j = i + (up ? -1 : 1); if (i < 0 || j < 0 || j >= r.length) return; [r[i], r[j]] = [r[j], r[i]]; }, T('Ligne déplacée')); }
            if (d.f3Set !== undefined) return setDialog(H, ref);
            if (d.f3Img !== undefined) { const m = await pickMedia(T('L’image de l’acte')); if (!m || !Number(m.id)) return; return H.saveC(ref, x => { x.mid = Number(m.id); x.f = String(m.filename || ''); }, T('Image ajoutée')); }
            if (d.f3ImgDel !== undefined) return H.saveC(ref, x => { x.mid = 0; x.f = ''; }, T('Image retirée'));
            if (d.f3Scan !== undefined) {
                const have = new Set(arr(c.rows).filter(r => r.k === 'img').map(r => String(r.n))), add = pageImages(page, ref).filter(n => !have.has(n)).slice(0, 60);
                if (!add.length) return H.toast(T('Aucune autre image dans cette page.'));
                return H.saveC(ref, x => { x.rows = [...arr(x.rows), ...add.map(n => ({id: uid('r'), k: 'img', n: n.slice(0, 200), what: '', lic: '', url: '', p: {id: 0, n: ''}}))]; }, T('{n} image(s) reprise(s) : dis d’où elles viennent', {n: add.length}));
            }
        });
    }
    const reportCss = '.bf3-word-w{font:bold 22pt Georgia,serif;margin:0}.bf3-word-ex{border-left:2pt solid #111;margin:4pt 0;padding-left:6pt;font-style:italic}.bf3-lab{display:block;font-size:8pt;font-weight:bold;text-transform:uppercase}'
        + '.bf3-day{list-style:none;padding:0;margin:3pt 0}.bf3-day li{display:flex;gap:6pt;border-bottom:1px solid #ccc}.bf3-hour{min-width:16mm;font-weight:bold}.bf3-daybar{display:none}'
        + '.bf3-song{display:flex;gap:10pt}.bf3-verses{white-space:normal;font-family:Georgia,serif;flex:1 1 0}.bf3-meta span{margin-right:8pt}'
        + '.bf3-read{display:flex;gap:10pt}.bf3-read>section{flex:1 1 0;border:1.5pt solid #111;padding:4pt 6pt}.bf3-old{font-family:Georgia,serif;font-style:italic}.bf3-act-img img{max-width:100%;max-height:60mm}'
        + '.bf3-q ol,.bf3-cred ul,.bf3-own{margin:2pt 0;padding-left:14pt}.bf3-src{font-size:8pt;color:#444}';
    const X = ext.blocsCommuns; if (!X?.add) { console.warn('LCNDA : heritage-blocs-communs.js doit être chargé avant heritage-blocs-fiches-3.js'); return; }
    X.add({KINDS, HOSTS, GROUP, ENQ_GROUP, LIB, WIDE, fresh, skeleton, body, bind, reportCss});
    ext.blocsFiches3 = {KINDS, LIB, HOSTS, ROWS, SETF, costOwn, pageImages}; // aussi pour heritage-blocs-communs6.js (🥖 Coût de la vie) et les essais
})();
