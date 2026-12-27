/* LCNDA — 🧱 Blocs d'enquête, 3e série : branchés sur la bibliothèque commune (heritage-blocs-communs.js, add()), donc aussi dans les Fiches.
 *  1. 🧶 Fil d'Ariane de l'enquête : les étapes déjà faites, dans l'ordre, chacune avec sa date et son résultat (✅ trouvé, ◐ en partie,
 *     ∅ rien) ; « 🧭 Reprendre les pistes vues » (les pistes explorées ou écartées de l'enquête deviennent des étapes).
 *  2. 🗂 Tableau des cotes vues : cote, fonds ou registre, années, vue / en partie / à voir, ce qu'on y a trouvé, lien ↗.
 *  3. 🪪 Personnes du même nom au même endroit : lues dans la base (lib/blocs_enquetes3.php, op k8same), avec « fils de… », « épouse de… »
 *     pour départager les homonymes ; le nom et le lieu se choisissent avec le menu de choix standard ; chacune « ✓ C'est lui / ✗ Pas lui / ? ».
 *  4. 🪙 Budget et temps passé : heures, actes, déplacements, autres frais ; les totaux.
 *  5. 📓 Journal de recherche : une entrée datée par séance (où, ce que j'ai cherché, trouvé, la prochaine fois, la durée).
 *  6. 🔄 Ce qui ferait changer d'avis : l'hypothèse, et les preuves qui la contrediraient (à vérifier, cherchée sans rien trouver, trouvée).
 *  Et pour des blocs qui existaient déjà (même idée, pas de doublon) : 🎯 « Ma prochaine action » dans « Prochaine étape conseillée »
 *  (nextMine, heritage-blocs-communs3.js), le courrier type et le suivi dans « Courriers », candidat / cherché / trouvé sur la « Carte de
 *  l'enquête » (heritage-blocs-communs2.js), « Ce qu'elles suggèrent » dans « Correspondances ADN ».
 *  Chaque geste est enregistré tout de suite, avec « ↶ Annuler » (H.saveC) ; jamais de question avant.
 *  Serveur : lib/blocs_enquetes3.php. Essais : tests/test-blocs-enquetes-3.js */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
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
    const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
    const lang = () => document.documentElement.lang || 'fr-FR';
    const ymd = v => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : '');
    const dFr = v => { const d = ymd(v); if (!d) return ''; try { return new Date(d + 'T12:00:00').toLocaleDateString(lang(), {day: 'numeric', month: 'short', year: 'numeric'}); } catch (_) { return d; } };
    const dec = v => { const n = Number(String(v ?? '').replace(/\s/g, '').replace(',', '.')); return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : NaN; };
    const nf = (n, d = 2) => Number(n || 0).toLocaleString(lang(), {maximumFractionDigits: d});
    const money = n => (Math.round(n * 100) / 100).toLocaleString(lang(), {minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2}) + ' €';
    const hm = min => { min = Math.max(0, Math.round(Number(min) || 0)); const h = Math.floor(min / 60), m = min % 60; return h ? T('{h} h {m}', {h, m: String(m).padStart(2, '0')}) : T('{m} min', {m}); };
    const readMin = v => { const s = String(v ?? '').trim().toLowerCase().replace(',', '.'); if (!s) return 0; let m = s.match(/^(\d+(?:\.\d+)?)\s*h\s*(\d{1,2})?\s*(?:min)?$/); if (m) return Math.round(Number(m[1]) * 60 + Number(m[2] || 0)); m = s.match(/^(\d+)\s*(?:min|mn|m)?$/); return m ? Number(m[1]) : NaN; };
    const link = (H, url, o) => (url && /^https?:\/\//i.test(url) ? (H?.linkHtml ? H.linkHtml(url, '', o.plain) : `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">↗ ${esc(url)}</a>`) : '');
    const askText = async (title, label, value = '', multi = false) => (A().askText ? A().askText({title, label, value, multiline: multi}) : window.prompt(label, value));
    const pickOne = async (kind, title) => { const it = P().openPicker ? await P().openPicker({kind, title}) : null; return it && Number(it.id) ? {id: Number(it.id), n: String(it.title || it.name || '').slice(0, 120)} : null; };
    const E2 = () => ext.blocsEnquetes2 || {};
    const BOTH = ['enquete', 'fiche'];

    /* ═════════ les lignes à remplir : champs, une fenêtre ＋ / ✎, ×, ↑ ↓ ═════════ */
    // [clé, libellé, type (text, long, ymd, year, dec, min, sel, url), choix, aide]
    const RES = [['found', '✅', 'Trouvé'], ['part', '◐', 'En partie'], ['none', '∅', 'Rien trouvé'], ['', '·', 'Pas encore dit']];
    const SEEN = [['seen', '✅', SENS('Vue', 'seen')], ['part', '◐', 'Vue en partie'], ['todo', '☐', 'À voir']];
    const CAT = [['time', '⏱', 'Temps'], ['act', '📜', 'Actes et copies'], ['travel', '🚗', 'Déplacements'], ['other', '•', 'Autres frais']];
    const FST = [['todo', '☐', 'À vérifier'], ['none', '✓', 'Cherchée : rien de tel'], ['found', '⚠️', 'Trouvée : l’hypothèse tombe']];
    const opts = L => L.map(([k, ic, l]) => [k, `${ic} ${l}`]);
    const ROWS = {
        ariane: {f: [['d', 'Le', 'ymd'], ['what', 'L’étape (ce que j’ai fait, où)', 'text'], ['res', 'Résultat', 'sel', opts(RES)], ['note', 'Ce que ça a donné', 'long']], add: 'Une étape', need: 'what'},
        cotes: {f: [['cote', 'Cote', 'text'], ['what', 'Fonds ou registre', 'text'], ['y1', 'De', 'year'], ['y2', 'À', 'year'], ['seen', 'Vue ?', 'sel', opts(SEEN)], ['found', 'Ce que j’y ai trouvé', 'long'], ['url', 'Lien (facultatif)', 'url']], add: 'Une cote', need: 'cote'},
        spend: {f: [['d', 'Le', 'ymd'], ['cat', 'Sorte', 'sel', opts(CAT)], ['t', 'Quoi', 'text'], ['h', 'Heures', 'dec', null, 'Par exemple 1,5'], ['amt', 'Montant (€)', 'dec', null, 'Par exemple 12,50']], add: 'Une dépense ou du temps', need: 't'},
        rlog: {f: [['d', 'Séance du', 'ymd'], ['min', 'Durée', 'min', null, 'Par exemple 1 h 30 ou 45 min'], ['where', 'Où (archives, site, registre)', 'text'], ['did', 'Ce que j’ai cherché', 'long'], ['got', 'Ce que j’ai trouvé', 'long'], ['next', 'Pour la prochaine fois', 'long']], add: 'Une séance', need: 'did'},
        falsify: {f: [['t', 'La preuve qui me contredirait', 'long'], ['where', 'Où la chercher', 'text'], ['st', 'État', 'sel', FST.map(([k, ic, l]) => [k, `${ic} ${l}`])], ['note', 'Note', 'long']], add: 'Une preuve contraire', need: 't'},
    };
    function inputOf([k, label, t, choices, hint], v) {
        const val = v ?? '', help = hint ? `<small class="ui-hint">${esc(T(hint))}</small>` : '';
        switch (t) {
            case 'long': return `<label class="span-2">${esc(T(label))}<textarea name="${k}" rows="3" maxlength="2000">${esc(val)}</textarea></label>`;
            case 'sel': return `<label>${esc(T(label))}<select name="${k}">${arr(choices).map(([x, l]) => `<option value="${esc(x)}"${String(val) === String(x) ? ' selected' : ''}>${esc(l.replace(/^(\S+) (.*)$/, (m, a, b) => `${a} ${T(b)}`))}</option>`).join('')}</select></label>`;
            case 'url': return `<label class="span-2">${esc(T(label))}<input name="${k}" type="url" inputmode="url" maxlength="1000" value="${esc(val)}" placeholder="https://…"></label>`;
            case 'ymd': return `<label>${esc(T(label))}<input name="${k}" type="date" value="${esc(val)}"></label>`;
            case 'year': return `<label>${esc(T(label))}<input name="${k}" inputmode="numeric" maxlength="4" value="${esc(val || '')}" placeholder="1890"></label>`;
            case 'dec': return `<label>${esc(T(label))}<input name="${k}" inputmode="decimal" maxlength="12" value="${esc(val ? String(val).replace('.', ',') : '')}">${help}</label>`;
            case 'min': return `<label>${esc(T(label))}<input name="${k}" maxlength="12" value="${esc(val ? hm(val) : '')}">${help}</label>`;
            default: return `<label class="${k === 'what' || k === 't' ? 'span-2' : ''}">${esc(T(label))}<input name="${k}" maxlength="300" value="${esc(val)}"></label>`;
        }
    }
    function rowDialog(H, ref, rid, preset = null) {
        const c = H.getC(ref); if (!c || !ROWS[c.kind]) return null;
        const S = ROWS[c.kind], row = arr(c.rows).find(r => r.id === rid) || {seen: 'todo', st: 'todo', cat: 'time', res: '', ...(preset || {})}; // une ligne neuve : « à voir », « à vérifier »
        const dlg = H.dialog('enq-k8-row-dlg', T(KINDS[c.kind][1]).toUpperCase(), rid ? `✎ ${T('Modifier')}` : `＋ ${T(S.add)}`, `<div class="form-grid enq-k-form enq-k8-form">${S.f.map(f => inputOf(f, row[f[0]])).join('')}</div>`);
        dlg.querySelector('form').addEventListener('submit', ev => {
            ev.preventDefault(); const fm = ev.target, out = {};
            for (const [k, , t] of S.f) {
                const el = fm.elements[k]; if (!el) continue;
                const v = String(el.value || '').trim();
                if (t === 'url' && v && !/^https?:\/\/\S+$/i.test(v)) return H.fail(el, T('Une adresse qui commence par http:// ou https://'));
                if (t === 'year' && v && !/^\d{4}$/.test(v)) return H.fail(el, T('Une année sur quatre chiffres, par exemple 1890.'));
                if (t === 'dec' && v && !Number.isFinite(dec(v))) return H.fail(el, T('Un nombre, par exemple 12 ou 12,5'));
                if (t === 'min' && v && !Number.isFinite(readMin(v))) return H.fail(el, T('Une durée, par exemple 1 h 30 ou 45 min'));
                out[k] = t === 'year' ? (v ? Number(v) : 0) : t === 'dec' ? (v ? dec(v) : 0) : t === 'min' ? (v ? readMin(v) : 0) : t === 'url' && v && H.cleanUrl ? H.cleanUrl(v) : v;
            }
            if (!String(out[S.need] ?? '').trim()) return H.fail(fm.elements[S.need], T('Écris au moins « {f} ».', {f: T(S.f.find(f => f[0] === S.need)[1])}));
            if (c.kind === 'spend' && !out.h && !out.amt) return H.fail(fm.elements.h, T('Écris des heures ou un montant.'));
            dlg.close();
            if (rid) H.saveC(ref, x => { const r = arr(x.rows).find(y => y.id === rid); if (r) Object.assign(r, out); }, T('Ligne modifiée'));
            else H.saveC(ref, x => { x.rows = [...arr(x.rows), {id: uid('r'), ...out}]; }, T('Ligne ajoutée'));
        });
        return dlg;
    }
    const acts = (o, r) => (o.ro || o.plain ? '' : `<span class="enq-k-acts">${mini(`data-k8-up="${esc(r.id)}"`, '↑', T('Monter'))}${mini(`data-k8-down="${esc(r.id)}"`, '↓', T('Descendre'))}${mini(`data-k8-edit="${esc(r.id)}"`, '✎', T('Modifier'))}${mini(`data-k8-del="${esc(r.id)}"`, '×', T('Retirer'))}</span>`);
    const addBtn = (kind, label) => btn('data-k8-add', `＋ ${esc(T(label || ROWS[kind].add))}`, 'button small');
    const lab = (L, k) => { const x = L.find(y => y[0] === (k ?? '')) || L[L.length - 1]; return [x[1], T(x[2])]; };
    const byDate = rows => rows.map((r, i) => [r, i]).sort((a, b) => (ymd(a[0].d) || '9999').localeCompare(ymd(b[0].d) || '9999') || a[1] - b[1]).map(x => x[0]);

    /* ═════════ 🧶 1. Fil d'Ariane ═════════ */
    const DONE_ST = {explored: 'found', closed: 'none'};
    const pistesToTake = (c, H) => arr(ctxOf(H).items).filter(i => DONE_ST[i.status] && !arr(c.rows).some(r => Number(r.iid) === Number(i.id)));
    function arianeHtml(c, o, H) {
        const rows = byDate(arr(c.rows)), take = o.ro || o.plain ? [] : pistesToTake(c, H);
        const list = rows.length ? `<ol class="enq-k8-ariane">${rows.map((r, i) => { const [ic, l] = lab(RES, r.res); return `<li class="enq-k8-step is-${esc(r.res || 'open')}"><span class="enq-k8-n" aria-hidden="true">${i + 1}</span><span class="enq-k8-sbody"><span class="enq-k8-shead">${r.d ? `<time>${esc(dFr(r.d))}</time>` : `<small class="muted">${esc(T('sans date'))}</small>`} <b>${esc(r.what)}</b></span><span class="enq-k8-res is-${esc(r.res || 'open')}">${ic} ${esc(l)}</span>${r.note ? `<small class="enq-k8-note">${esc(r.note)}</small>` : ''}</span>${acts(o, r)}</li>`; }).join('')}</ol>`
            : empty('🧶', T('Aucune étape : note ce que tu as déjà fait, avec la date et le résultat.'));
        const sum = rows.length ? `<p class="muted enq-k8-sum"><small>${esc(T('{n} étape(s) · {f} avec un résultat', {n: rows.length, f: rows.filter(r => r.res === 'found' || r.res === 'part').length}))}</small></p>` : '';
        return list + sum + tools(o, addBtn('ariane') + (take.length ? btn('data-k8-ar-take', `🧭 ${esc(T('Reprendre les pistes vues ({n})', {n: take.length}))}`) : ''));
    }

    /* ═════════ 🗂 2. Tableau des cotes vues ═════════ */
    const years = r => (r.y1 ? (r.y2 && r.y2 !== r.y1 ? `${r.y1}–${r.y2}` : String(r.y1)) : '');
    function cotesHtml(c, o, H) {
        const rows = arr(c.rows);
        if (!rows.length) return empty('🗂', T('Aucune cote : note chaque cote vue ou à voir, ses années et ce que tu y as trouvé.')) + tools(o, addBtn('cotes'));
        const seen = rows.filter(r => r.seen === 'seen').length, part = rows.filter(r => r.seen === 'part').length;
        const st = r => { const [ic, l] = lab(SEEN, r.seen || 'todo'); return o.ro || o.plain ? `<span class="enq-k8-seen is-${esc(r.seen || 'todo')}">${ic} ${esc(l)}</span>` : `<button type="button" class="enq-k8-seen is-${esc(r.seen || 'todo')}" data-k8-seen="${esc(r.id)}" title="${esc(T('Changer : vue, en partie, à voir'))}">${ic} ${esc(l)}</button>`; };
        return `<div class="enq-k7-scroll enq-k8-scroll"><table class="enq-k7-grid enq-k8-cotes"><thead><tr><th>${esc(T('Cote'))}</th><th>${esc(T('Fonds ou registre'))}</th><th>${esc(T('Années'))}</th><th>${esc(T('Vue ?'))}</th><th>${esc(T('Ce que j’y ai trouvé'))}</th>${o.ro || o.plain ? '' : '<th><span class="sr-only">' + esc(T('Actions')) + '</span></th>'}</tr></thead><tbody>${rows.map(r => `<tr class="is-${esc(r.seen || 'todo')}"><td><b>${esc(r.cote)}</b></td><td>${esc(r.what)}${r.url ? `<br>${link(H, r.url, o)}` : ''}</td><td>${esc(years(r))}</td><td>${st(r)}</td><td>${esc(r.found)}</td>${o.ro || o.plain ? '' : `<td>${acts(o, r)}</td>`}</tr>`).join('')}</tbody></table></div>
            <p class="muted enq-k8-sum"><small>${esc(T('{s} vue(s), {p} en partie, {t} à voir', {s: seen, p: part, t: rows.length - seen - part}))}</small></p>${tools(o, addBtn('cotes'))}`;
    }

    /* ═════════ 🪪 3. Personnes du même nom au même endroit ═════════ */
    const MARKS = [['me', '✓', 'C’est lui'], ['no', '✗', 'Pas lui'], ['maybe', '?', 'À voir']];
    const HINT = {son: 'fils de {p}', daughter: 'fille de {p}', child: 'enfant de {p}', husband: 'époux de {p}', wife: 'épouse de {p}'};
    const andList = l => arr(l).join(` ${T('et')} `);
    const samePid = (c, H) => Number(obj(c.p).id) || Number(ctxOf(H).personId) || 0;
    const sameKey = (c, H) => `k8same:${samePid(c, H)}:${c.nm || ''}:${Number(c.pl) || 0}`;
    function samenameHtml(c, o, H) {
        const E = E2(), pid = samePid(c, H), nm = String(c.nm || ''), pl = Number(c.pl) || 0;
        const L = E.got && (pid || (nm && pl)) ? E.got(sameKey(c, H), () => get('k8same', {pid, nm, pl})) : {r: {rows: []}};
        const r = obj(L.r), shownNm = nm || r.nm || '', shownPn = pl ? c.pn : r.pn || '';
        const head = `<p class="enq-k7-head enq-k8-samehead"><span>${esc(T('Nom :', {ctx: 'surname'}))} <b>${esc(shownNm ? shownNm.toUpperCase() : '—')}</b></span><span>📍 ${esc(T('Lieu :'))} <b>${esc(shownPn || '—')}</b></span>${!nm && !pl && (r.nm || r.pn) ? `<small class="muted">${esc(T('(d’après la personne de l’enquête)'))}</small>` : ''}</p>`;
        const t = tools(o, `${btn('data-k8-same-p', `👤 ${esc(T('Partir d’une personne…'))}`)}${btn('data-k8-same-pl', `📍 ${esc(T('Choisir le lieu…'))}`)}${btn('data-k8-same-nm', `✎ ${esc(T('Changer le nom…'))}`)}${nm || pl || Number(obj(c.p).id) ? btn('data-k8-same-reset', `↺ ${esc(T('La personne de l’enquête'))}`) : ''}`);
        if (L.wait) return head + E.wait(L.wait) + t;
        if (L.err) return head + (E.failed ? E.failed(L.err) : empty('⚠️', L.err)) + t;
        if (!shownNm || !(pl || r.pl)) return head + empty('🪪', T('Choisis une personne (son nom et son lieu de naissance), ou un nom et un lieu.')) + t;
        const rows = arr(r.rows), marks = Object.fromEntries(arr(c.marks).map(m => [Number(m.id), m.m]));
        if (!rows.length) return head + empty('🪪', T('Personne d’autre de ce nom n’a d’acte à ce lieu dans ta base.')) + t;
        const markBtns = p => (o.ro || o.plain || !p.id ? (marks[p.id] ? `<span class="enq-k8-mark is-${esc(marks[p.id])}">${esc(lab(MARKS, marks[p.id]).join(' '))}</span>` : '') : `<span class="enq-k8-marks" role="group" aria-label="${esc(T('Est-ce la bonne personne ?'))}">${MARKS.map(([k, ic, l]) => `<button type="button" class="enq-k8-mk is-${k}${marks[p.id] === k ? ' is-on' : ''}" data-k8-mark="${Number(p.id)}" data-k8-m="${k}" aria-pressed="${marks[p.id] === k ? 'true' : 'false'}">${ic} ${esc(T(l))}</button>`).join('')}</span>`);
        const who = p => (p.id && !o.plain ? `<button type="button" class="enq-pp table-link" data-enq-pp="${Number(p.id)}">👤 ${esc(p.n)}</button>` : `👤 ${esc(p.n)}`);
        const lis = rows.map(p => `<li class="enq-k8-same${p.me ? ' is-me' : ''}${marks[p.id] ? ` is-${esc(marks[p.id])}` : ''}"><span class="enq-k8-sbody"><span>${who(p)}${p.years ? ` <small>${esc(p.years)}</small>` : ''}${p.me ? ` <span class="ui-badge">${esc(T('la personne de l’enquête'))}</span>` : ''}</span>${p.hint ? `<small class="muted">${esc(T(HINT[p.hint.k] || '{p}', {p: andList(p.hint.of)}))}</small>` : ''}<small class="muted">${esc(T('{n} acte(s) à ce lieu', {n: p.acts}))}</small></span>${p.me ? '' : markBtns(p)}</li>`).join('');
        const n = rows.filter(p => !p.me).length;
        return `${head}<p class="muted"><small>${esc(T('{n} autre(s) personne(s) de ce nom avec un acte à ce lieu', {n}))}</small></p><ul class="enq-k8-samel">${lis}</ul>${t}`;
    }

    /* ═════════ 🪙 4. Budget et temps passé ═════════ */
    function spendHtml(c, o) {
        const rows = arr(c.rows), sum = k => rows.filter(r => (r.cat || 'other') === k).reduce((s, r) => s + (Number(r.amt) || 0), 0);
        const hours = rows.reduce((s, r) => s + (Number(r.h) || 0), 0), total = rows.reduce((s, r) => s + (Number(r.amt) || 0), 0);
        const tot = `<div class="enq-k8-totals"><span><small>⏱ ${esc(T('Temps'))}</small><b data-k8-hours>${esc(T('{h} h', {h: nf(hours)}))}</b></span>${CAT.filter(([k]) => k !== 'time').map(([k, ic, l]) => `<span><small>${ic} ${esc(T(l))}</small><b>${esc(money(sum(k)))}</b></span>`).join('')}<span class="is-total"><small>${esc(T('Total des frais'))}</small><b data-k8-total>${esc(money(total))}</b></span></div>`;
        if (!rows.length) return tot + empty('🪙', T('Rien de noté : ajoute ton temps, les copies d’actes, les trajets.')) + tools(o, addBtn('spend'));
        const list = `<ul class="enq-k8-spendl">${byDate(rows).map(r => { const [ic, l] = lab(CAT, r.cat || 'other'); return `<li><span class="enq-k8-sbody"><span><span title="${esc(l)}" aria-label="${esc(l)}">${ic}</span> <b>${esc(r.t)}</b>${r.d ? ` <small class="muted">${esc(dFr(r.d))}</small>` : ''}</span><span class="enq-k8-amts">${Number(r.h) ? `<span>${esc(T('{h} h', {h: nf(r.h)}))}</span>` : ''}${Number(r.amt) ? `<span>${esc(money(Number(r.amt)))}</span>` : ''}</span></span>${acts(o, r)}</li>`; }).join('')}</ul>`;
        return tot + list + tools(o, addBtn('spend'));
    }

    /* ═════════ 📓 5. Journal de recherche ═════════ */
    function rlogHtml(c, o) {
        const rows = byDate(arr(c.rows)).reverse(), total = rows.reduce((s, r) => s + (Number(r.min) || 0), 0);
        const add = tools(o, `${btn('data-k8-log-today', `＋ ${esc(T('Séance d’aujourd’hui'))}`, 'button small')}${btn('data-k8-add', `＋ ${esc(T('Une autre séance'))}`)}`);
        if (!rows.length) return empty('📓', T('Aucune séance : une entrée datée chaque fois que tu cherches.')) + add;
        const part = (ic, l, v) => (v ? `<p class="enq-k8-lp"><small class="muted">${ic} ${esc(T(l))}</small> ${esc(v)}</p>` : '');
        return `<p class="muted enq-k8-sum"><small>${esc(T('{n} séance(s)', {n: rows.length}))}${total ? ` · ${esc(hm(total))}` : ''}</small></p><ol class="enq-k8-log" reversed>${rows.map(r => `<li><p class="enq-k8-lhead"><b>${r.d ? esc(dFr(r.d)) : esc(T('sans date'))}</b>${r.min ? ` <span class="ui-badge">${esc(hm(r.min))}</span>` : ''}${r.where ? ` <span>📍 ${esc(r.where)}</span>` : ''}${acts(o, r)}</p>${part('🔎', 'Cherché :', r.did)}${part('✅', 'Trouvé :', r.got)}${part('➡', 'La prochaine fois :', r.next)}</li>`).join('')}</ol>${add}`;
    }

    /* ═════════ 🔄 6. Ce qui ferait changer d'avis ═════════ */
    function falsifyHtml(c, o) {
        const rows = arr(c.rows), found = rows.filter(r => r.st === 'found').length, none = rows.filter(r => r.st === 'none').length;
        const hyp = `<p class="enq-k8-hyp"><small class="muted">${esc(T('Mon hypothèse :'))}</small> ${c.hyp ? `<b>${esc(c.hyp)}</b>` : `<span class="muted">${esc(T('pas encore écrite'))}</span>`} ${o.ro || o.plain ? '' : mini('data-k8-hyp', '✎', T('Écrire l’hypothèse'))}</p>`;
        const verdict = !rows.length ? '' : found ? `<p class="enq-k8-verdict is-ko">⚠️ ${esc(T('Une preuve contraire a été trouvée : l’hypothèse ne tient plus.'))}</p>` : none === rows.length ? `<p class="enq-k8-verdict is-ok">✓ ${esc(T('Tout a été cherché, rien ne la contredit : l’hypothèse tient.'))}</p>` : `<p class="enq-k8-verdict">☐ ${esc(T('{n} preuve(s) contraire(s) encore à vérifier', {n: rows.length - none}))}</p>`;
        if (!rows.length) return hyp + empty('🔄', T('Écris ce qui prouverait que tu te trompes : un acte, une date, un lieu…')) + tools(o, addBtn('falsify'));
        const st = r => { const [ic, l] = lab(FST, r.st || 'todo'); return o.ro || o.plain ? `<span class="enq-k8-fst is-${esc(r.st || 'todo')}">${ic} ${esc(l)}</span>` : `<button type="button" class="enq-k8-fst is-${esc(r.st || 'todo')}" data-k8-fst="${esc(r.id)}" title="${esc(T('Changer l’état'))}">${ic} ${esc(l)}</button>`; };
        return hyp + verdict + `<ul class="enq-k8-falsl">${rows.map(r => `<li class="is-${esc(r.st || 'todo')}"><span class="enq-k8-sbody"><b>${esc(r.t)}</b>${r.where ? `<small>🔎 ${esc(T('Où chercher :'))} ${esc(r.where)}</small>` : ''}${r.note ? `<small class="muted">${esc(r.note)}</small>` : ''}${st(r)}</span>${acts(o, r)}</li>`).join('')}</ul>` + tools(o, addBtn('falsify'));
    }

    /* ═════════ 🎯 « Ma prochaine action » (posée dans « Prochaine étape conseillée », heritage-blocs-communs3.js) ═════════ */
    function nextMine(c, o) {
        const t = arr(c.tasks)[0];
        if (!t || !t.t) return o.ro || o.plain ? '' : `<p class="enq-k8-mine is-empty">${btn('data-k8-nx-set', `🎯 ${esc(T('Choisir ma prochaine action…'))}`, 'button small')}</p>`;
        const late = !t.done && t.d && t.d < today();
        return `<div class="enq-k8-mine${t.done ? ' is-done' : ''}${late ? ' is-late' : ''}"><small class="enq-k8-mine-lab">🎯 ${esc(T('MA PROCHAINE ACTION'))}</small><p class="enq-k8-mine-t"><b>${esc(t.t)}</b></p>${t.d ? `<p class="enq-k8-mine-d">${late ? '⚠️' : '⏰'} ${esc(T(late ? 'Rappel dépassé : {d}' : 'Rappel le {d}', {d: dFr(t.d)}))}</p>` : ''}${o.ro || o.plain ? '' : `<p class="enq-k8-mine-acts">${btn('data-k8-nx-done', t.done ? `↺ ${esc(T('Pas encore faite'))}` : `✓ ${esc(T('Faite'))}`)}${btn('data-k8-nx-set', `✎ ${esc(T('Modifier'))}`)}${mini('data-k8-nx-del', '×', T('Retirer'))}</p>`}</div>`;
    }
    function nextDialog(H, ref) {
        const c = H.getC(ref), t = arr(c?.tasks)[0] || {};
        const dlg = H.dialog('enq-k8-row-dlg', T('PROCHAINE ÉTAPE'), `🎯 ${T('Ma prochaine action')}`, `<div class="form-grid enq-k-form enq-k8-form"><label class="span-2">${esc(T('Une seule chose à faire maintenant'))}<input name="t" maxlength="200" value="${esc(t.t || '')}" placeholder="${esc(T('Ex. Écrire aux archives de Tulle'))}"></label><label>${esc(T('Me le rappeler le'))}<input name="d" type="date" value="${esc(ymd(t.d))}"><small class="ui-hint">${esc(T('La date ajoute un rappel (Rappels).'))}</small></label></div>`);
        dlg.querySelector('form').addEventListener('submit', ev => {
            ev.preventDefault(); const f = ev.target, tx = f.t.value.trim(); if (!tx) return H.fail(f.t, T('Écris l’action.'));
            dlg.close(); H.saveC(ref, x => { const old = arr(x.tasks)[0] || {}; x.tasks = [{id: old.id || uid('t'), t: tx.slice(0, 200), d: ymd(f.d.value), done: false, rid: Number(old.rid) || 0}]; }, T('Prochaine action : {t}', {t: tx}));
        });
        return dlg;
    }

    /* ═════════ la bibliothèque ═════════ */
    const KINDS = {ariane: ['🧶', 'Fil d’Ariane de l’enquête'], cotes: ['🗂', 'Tableau des cotes vues'], samename: ['🪪', 'Personnes du même nom au même endroit'],
        spend: ['🪙', 'Budget et temps passé'], rlog: ['📓', 'Journal de recherche'], falsify: ['🔄', 'Ce qui ferait changer d’avis']};
    const LIB = [
        ['ariane', 'Les étapes déjà faites, dans l’ordre, avec la date et le résultat'],
        ['cotes', 'Cote, années, vue ou pas, et ce que tu y as trouvé'],
        ['samename', 'Les homonymes de la base au même lieu, pour les départager'],
        ['spend', 'Heures, copies d’actes, trajets : les totaux'],
        ['rlog', 'Une entrée datée par séance : cherché, trouvé, la suite'],
        ['falsify', 'Les preuves qui contrediraient ton hypothèse'],
    ];
    const HOSTS = Object.fromEntries(Object.keys(KINDS).map(k => [k, BOTH]));
    const GROUP = {ariane: 'organiser', cotes: 'sourcer', samename: 'relier', spend: 'organiser', rlog: 'organiser', falsify: 'debattre'};
    const ENQ_GROUP = {ariane: 'organize', cotes: 'search', samename: 'person', spend: 'organize', rlog: 'organize', falsify: 'conclude'};
    const NOPART = ['samename']; // 🪪 lu dans la base : pas dans un bloc composé (les cinq autres, oui : aussi les modèles de l'Éditeur de blocs)
    const WIDE = ['ariane', 'cotes', 'samename', 'rlog'];
    function fresh(kind) {
        switch (kind) {
            case 'samename': return {nm: '', pl: 0, pn: '', p: {id: 0, n: ''}, marks: []};
            case 'falsify': return {hyp: '', rows: []};
            default: return {rows: []};
        }
    }
    const skeleton = c => (c.kind === 'falsify' ? {hyp: c.hyp || '', rows: []} : c.kind === 'samename' ? {...fresh('samename'), nm: c.nm || '', pl: c.pl || 0, pn: c.pn || ''} : fresh(c.kind));
    function body(c, o, H) {
        switch (c.kind) {
            case 'ariane': return arianeHtml(c, o, H);
            case 'cotes': return cotesHtml(c, o, H);
            case 'samename': return samenameHtml(c, o, H);
            case 'spend': return spendHtml(c, o, H);
            case 'rlog': return rlogHtml(c, o, H);
            case 'falsify': return falsifyHtml(c, o, H);
        }
        return '';
    }
    const cycle = (L, v) => L[(L.findIndex(x => x[0] === v) + 1) % L.length][0];
    function bind(page, H, K) {
        const {refOf, ro} = K;
        const cache = E2().cache; if (cache) for (const k of [...cache.keys()]) if (/^k8same:/.test(k)) cache.delete(k); // 🔄 relu à chaque ouverture
        page.addEventListener('click', async ev => {
            const t = ev.target.closest('button'); if (!t || !page.contains(t)) return;
            const d = t.dataset, ref = refOf(t); if (!ref) return;
            const c = H.getC(ref); if (!c) return;
            if (c.kind === 'next') { // 🎯 la prochaine action
                if (ro()) return;
                if (d.k8NxSet !== undefined) return nextDialog(H, ref);
                if (d.k8NxDone !== undefined) return H.saveC(ref, x => { const y = arr(x.tasks)[0]; if (y) y.done = !y.done; }, T(arr(c.tasks)[0]?.done ? 'Action remise à faire' : 'Action faite'));
                if (d.k8NxDel !== undefined) return H.saveC(ref, x => { x.tasks = []; }, T('Prochaine action retirée'));
                return;
            }
            if (!KINDS[c.kind] || ro()) return;
            if (d.k8Add !== undefined) return rowDialog(H, ref, '');
            if (d.k8Edit) return rowDialog(H, ref, d.k8Edit);
            if (d.k8Del) return H.saveC(ref, x => { x.rows = arr(x.rows).filter(r => r.id !== d.k8Del); }, T('Ligne retirée'));
            if (d.k8Up || d.k8Down) { const id = d.k8Up || d.k8Down, up = !!d.k8Up; return H.saveC(ref, x => { const r = arr(x.rows), i = r.findIndex(y => y.id === id), j = i + (up ? -1 : 1); if (i < 0 || j < 0 || j >= r.length) return; [r[i], r[j]] = [r[j], r[i]]; }, T('Ligne déplacée')); }
            if (d.k8ArTake !== undefined) { const take = pistesToTake(c, H); if (!take.length) return; return H.saveC(ref, x => { x.rows = [...arr(x.rows), ...take.map(i => ({id: uid('r'), d: ymd(String(i.created_at || '').split(/[ T]/)[0]), what: String(i.title || '').slice(0, 200), res: DONE_ST[i.status] || '', note: String(i.notes || '').slice(0, 400), iid: Number(i.id)}))]; }, T('{n} piste(s) reprise(s) dans le fil', {n: take.length})); }
            if (d.k8Seen) return H.saveC(ref, x => { const r = arr(x.rows).find(y => y.id === d.k8Seen); if (r) r.seen = cycle(SEEN, r.seen || 'todo'); }, '', {quiet: true});
            if (d.k8Fst) return H.saveC(ref, x => { const r = arr(x.rows).find(y => y.id === d.k8Fst); if (r) r.st = cycle(FST, r.st || 'todo'); }, T('État changé'));
            if (d.k8Hyp !== undefined) { const v = await askText(T('L’hypothèse'), T('Ce que je crois vrai'), c.hyp || ''); if (v === null || v === undefined) return; return H.saveC(ref, x => { x.hyp = String(v).trim().slice(0, 300); }, T('Hypothèse enregistrée')); }
            if (d.k8LogToday !== undefined) return rowDialog(H, ref, '', {d: today()});
            if (d.k8Mark) { const id = Number(d.k8Mark), m = d.k8M; return H.saveC(ref, x => { const l = arr(x.marks).filter(y => Number(y.id) !== id); const was = arr(x.marks).find(y => Number(y.id) === id); x.marks = was && was.m === m ? l : [...l, {id, m, note: ''}]; }, '', {quiet: true}); }
            if (d.k8SameP !== undefined) { const it = await pickOne('person', T('La personne')); if (!it) return; return H.saveC(ref, x => { x.p = it; x.nm = ''; x.pl = 0; x.pn = ''; }, T('Personne : {n}', {n: it.n})); }
            if (d.k8SamePl !== undefined) { const it = await pickOne('place', T('Le lieu')); if (!it) return; const cur = E2().cache?.get(sameKey(c, H)); const nm = c.nm || String(obj(cur?.r).nm || ''); return H.saveC(ref, x => { x.pl = it.id; x.pn = it.n; if (!x.nm && nm) x.nm = nm; }, T('Lieu : {n}', {n: it.n})); }
            if (d.k8SameNm !== undefined) { const cur = E2().cache?.get(sameKey(c, H)); const v = await askText(T('Le nom'), T('Le nom de famille'), c.nm || String(obj(cur?.r).nm || '')); if (v === null || v === undefined) return; const nm = String(v).trim().slice(0, 80); return H.saveC(ref, x => { x.nm = nm; if (!x.pl && obj(cur?.r).pl) { x.pl = Number(cur.r.pl); x.pn = String(cur.r.pn || ''); } }, T('Nom : {n}', {n: nm || '—'})); }
            if (d.k8SameReset !== undefined) return H.saveC(ref, x => { x.p = {id: 0, n: ''}; x.nm = ''; x.pl = 0; x.pn = ''; }, T('La personne de l’enquête'));
        });
    }
    const reportCss = '.enq-k8-ariane,.enq-k8-log,.enq-k8-samel,.enq-k8-spendl,.enq-k8-falsl{margin:3pt 0;padding-left:14pt}.enq-k8-res,.enq-k8-seen,.enq-k8-fst,.enq-k8-mark{font-size:8pt;border:1px solid #333;padding:0 2pt}.enq-k8-totals{display:flex;flex-wrap:wrap;gap:4mm}.enq-k8-totals span{display:flex;flex-direction:column}.enq-k8-verdict.is-ko{color:#a00}.enq-k8-verdict.is-ok{color:#060}.enq-k8-mine{border:2px solid #111;padding:2mm}';
    const X = ext.blocsCommuns; if (!X?.add) return;
    X.add({KINDS, HOSTS, GROUP, ENQ_GROUP, LIB, NOPART, WIDE, fresh, skeleton, body, bind, reportCss});
    ext.blocsEnquetes3 = {KINDS, LIB, HOSTS, ROWS, nextMine, readMin, pistesToTake}; // aussi pour heritage-blocs-communs3.js et les essais
})();
