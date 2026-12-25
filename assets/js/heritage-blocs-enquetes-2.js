/* LCNDA — 🧱 Blocs d'enquête, 2e série (1/2) : branchés sur la bibliothèque commune (heritage-blocs-communs.js, add()).
 *  1. Partage dans les deux sens (HOSTS) : 🔢 Sosa, 🎞 visite guidée, ❔ quiz, 🧮 calcul de dates, ↔ avant / après vont aussi dans l'enquête ;
 *     📈 compteur, ⏰ échéancier, 🗂 kanban, ✉️ courriers, 👥 candidats, ✅ grille de la preuve, 🧬 correspondances ADN, 🔤 mots illisibles,
 *     📊 confiance par fait, 📆 calendrier, 🗳 vote vont aussi dans les Fiches ; ☑️ liste à cocher et 💶 budget des Fiches (clist, cbudget).
 *  2. 👤 Bloc de la fiche d'une personne (pblock) : les 20 blocs de heritage-blocs-personne-plus.js (adresses, loisirs, papiers…), pour la
 *     personne choisie (par défaut celle de l'enquête) ; les champs « 🤖 calculés » le sont comme sur la fiche (bpp.autoHtml).
 *  3. Blocs nouveaux 1 à 8 : 🧭 plan de recherche · 🏠 recensement à dépouiller (→ recensements de l'app, ↶) · 📅 table décennale ·
 *     🎖 registres matricules · 📜 actes notariés à chercher · 🌐 demandes en ligne (des liens, rien n'est lu en ligne) · 🕰 chronologie
 *     des indices (pour / contre une hypothèse) · 🎂 calcul de l'âge. La suite (9 à 17) : heritage-blocs-enquetes-2b.js.
 *  Les lignes à remplir passent par un même moteur (ROWS) : ＋, ✎, ×, ↑ ↓, case « fait » ; chaque geste « ↶ Annuler » (H.saveC).
 *  Serveur : lib/blocs_enquetes2.php. Essais : tests/test-blocs-enquetes-2.js */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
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
    const post = (op, body = {}) => A().api('enquetes_plus', {}, {method: 'POST', body: {op, ...body}}).then(r => (r && r.result !== undefined ? r.result : r));
    const btn = (attrs, html, cls = 'button small secondary', title = '') => `<button type="button" class="${cls}" ${attrs}${title ? ` title="${esc(title)}" aria-label="${esc(title)}"` : ''}>${html}</button>`;
    const mini = (attrs, html, title) => btn(attrs, html, 'icon-button small', title);
    const empty = (ico, text) => `<p class="empty-line"><span class="empty-line-ico" aria-hidden="true">${ico}</span><span class="empty-line-text">${esc(text)}</span></p>`;
    const tools = (o, html) => (o.ro || o.plain ? '' : `<div class="enq-k-tools">${html}</div>`);
    const kioskOn = () => document.body.classList.contains('is-kiosk');
    const ctxOf = H => obj(H?.ctx?.());
    const num = v => { const n = Number(String(v ?? '').replace(/\s/g, '').replace(',', '.').replace(/[^\d.-]/g, '')); return Number.isFinite(n) ? n : 0; };
    const money = n => (Math.round(n * 100) / 100).toLocaleString(document.documentElement.lang || 'fr-FR', {minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2}) + ' €';
    const year = v => { const m = String(v ?? '').match(/\b(1[0-9]{3}|20[0-9]{2})\b/); return m ? Number(m[1]) : 0; };
    const dKey = d => { const r = UI().readDate?.(String(d || '')); return r && r.ok && Number.isFinite(r.k) ? r.k : (year(d) ? year(d) * 10000 : null); };
    const pickOne = async (kind, title) => { const it = P().openPicker ? await P().openPicker({kind, title}) : null; return it && Number(it.id) ? {id: Number(it.id), n: String(it.title || it.name || '').slice(0, 120)} : null; };
    const personBtn = (p, o) => (Number(p?.id) > 0 && !o.plain ? `<button type="button" class="enq-pp table-link" data-enq-pp="${Number(p.id)}">👤 ${esc(p.n || p.name)}</button>` : `👤 ${esc(p?.n || p?.name || '?')}`);
    const link = (H, url, label, o) => (url && /^https?:\/\//i.test(url) ? (H?.linkHtml ? H.linkHtml(url, label || '', o.plain) : `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">↗ ${esc(label || url)}</a>`) : '');
    const BOTH = ['enquete', 'fiche'], FICHE = ['fiche'];

    /* ═════════ 👤 la personne d'un bloc : la sienne, sinon celle de l'enquête ═════════ */
    const pidOf = (c, H) => Number(obj(c.p).id) || Number(ctxOf(H).personId) || 0;
    const pnameOf = (c, H) => (Number(obj(c.p).id) ? obj(c.p).n : String(obj(ctxOf(H).inv).person_name || '')) || '';
    function whoBar(c, o, H) {
        const pid = pidOf(c, H), own = Number(obj(c.p).id) > 0, hid = c.p && !Number(c.p.id) && c.p.n; // 🔒 remplacé en consultation
        const who = hid ? `👤 ${esc(c.p.n)}` : pid ? personBtn({id: pid, n: pnameOf(c, H)}, o) : `<span class="muted">${esc(T('Aucune personne choisie.'))}</span>`;
        const def = !own && pid ? ` <small class="muted">${esc(T('(la personne de l’enquête)'))}</small>` : '';
        return `<p class="enq-k7-who">${who}${def}${o.ro || o.plain ? '' : ` ${btn('data-k7-pick', `👤 ${esc(T('Choisir…'))}`)}${own && Number(ctxOf(H).personId) ? ` ${btn('data-k7-me', `↺ ${esc(T('La personne de l’enquête'))}`)}` : ''}`}</p>`;
    }

    /* ═════════ ce qui est lu dans la base : gardé le temps d'une ouverture de la page ═════════ */
    const cache = new Map(), pending = new Map();
    function load(key, fn) {
        if (cache.has(key)) return Promise.resolve(cache.get(key));
        if (!pending.has(key)) pending.set(key, Promise.resolve().then(fn).then(r => ({ok: true, r}), e => ({ok: false, err: e?.message || String(e)})).then(v => { cache.set(key, v); pending.delete(key); return v; }));
        return pending.get(key);
    }
    const wait = key => `<p class="muted enq-k-wait" data-enq-k-load="${esc(key)}" data-k7-load>⏳ ${esc(T('Chargement…'))}</p>`;
    /** {r} lu, {wait: clé} à lire, {err} */
    const got = (key, fn) => { const v = cache.get(key); if (v) return v.ok ? {r: obj(v.r)} : {err: v.err}; NEED.set(key, fn); return {wait: key}; };
    const NEED = new Map();
    const failed = err => empty('⚠️', err || T('Introuvable.'));

    /* ═════════ le moteur des lignes : champs, une fenêtre ＋ / ✎, ×, ↑ ↓, case « fait » ═════════ */
    // [clé, libellé, type (text, long, url, date, ymd, num, year, check, sel), choix]
    const ROWS = {
        rplan: {f: [['src', 'Source à consulter', 'text'], ['proves', 'Ce qu’elle peut prouver', 'long'], ['done', 'Fait', 'check']], add: 'Une source', check: 'done'},
        census: {f: [['house', 'Maison', 'text'], ['fam', 'Ménage', 'text'], ['nom', SENS('Nom', 'surname'), 'text'], ['pre', 'Prénom', 'text'], ['age', 'Âge', 'text'], ['job', 'Métier', 'text'], ['role', 'Place dans le ménage', 'text'], ['note', 'Note', 'long']], add: 'Une personne', need: ['nom', 'pre']},
        matri: {f: [['classe', 'Classe', 'year'], ['bureau', 'Bureau de recrutement', 'text'], ['mat', 'Numéro matricule', 'text'], ['url', 'Lien vers le registre', 'url'], ['note', 'Notes', 'long']], add: 'Un registre', need: ['classe', 'bureau', 'mat']},
        notar: {f: [['who', 'Notaire (étude)', 'text'], ['per', 'Période', 'text'], ['cote', 'Cote', 'text'], ['exp', 'Ce que l’acte devrait contenir', 'long'], ['st', 'État', 'sel', [['todo', 'À chercher'], ['asked', 'Demandé'], ['seen', 'Trouvé'], ['none', 'Rien trouvé']]]], add: 'Un acte', need: ['who', 'cote']},
        askweb: {f: [['q', 'Ma demande', 'long'], ['where', 'Où (forum, groupe, site)', 'text'], ['url', 'Lien vers la demande', 'url'], ['d', 'Posée le', 'ymd'], ['ans', 'Réponse reçue', 'long'], ['st', 'État', 'sel', [['open', 'En attente'], ['answered', 'Réponse reçue'], ['closed', 'Close']]]], add: 'Une demande'},
        cluetl: {f: [['d', 'Date (comme dans l’acte)', 'date'], ['t', 'L’indice', 'long'], ['side', 'Pour l’hypothèse ?', 'sel', [['pro', 'Pour'], ['contra', 'Contre'], ['', 'Ni l’un ni l’autre']]]], add: 'Un indice', need: ['t']},
        agecalc: {f: [['y', 'Année de l’acte', 'year'], ['age', 'Âge écrit dans l’acte', 'num'], ['src', 'Quel acte', 'text']], add: 'Un âge', need: ['y']},
        namevar: {f: [['n', 'Écriture du nom', 'text'], ['lvl', 'Sûr à', 'sel', [['5', '5 — certain'], ['4', '4 — très probable'], ['3', '3 — probable'], ['2', '2 — possible'], ['1', '1 — douteux']]], ['note', 'Où on la voit', 'text']], add: 'Une écriture', need: ['n']},
        discard: {f: [['what', 'Ce que j’ai écarté', 'text'], ['why', 'Pourquoi', 'long'], ['d', 'Le', 'ymd']], add: 'Une piste écartée', need: ['what']},
        proofrep: {key: 'notes', f: [['t', 'La source (dépôt, cote, page)', 'long']], add: 'Une note'},
    };
    const rowKey = k => ROWS[k]?.key || 'rows';
    function inputOf([k, label, t, opts], v) {
        const val = v ?? '';
        switch (t) {
            case 'long': return `<label class="span-2">${esc(T(label))}<textarea name="${k}" rows="3" maxlength="1000">${esc(val)}</textarea></label>`;
            case 'check': return `<label class="checkbox-line span-2"><input type="checkbox" name="${k}"${v ? ' checked' : ''}> ${esc(T(label))}</label>`;
            case 'sel': return `<label>${esc(T(label))}<select name="${k}">${arr(opts).map(([x, l]) => `<option value="${esc(x)}"${String(val) === String(x) ? ' selected' : ''}>${esc(T(l))}</option>`).join('')}</select></label>`;
            case 'url': return `<label class="span-2">${esc(T(label))}<input name="${k}" type="url" inputmode="url" maxlength="1000" value="${esc(val)}" placeholder="https://…"></label>`;
            case 'ymd': return `<label>${esc(T(label))}<input name="${k}" type="date" value="${esc(val)}"></label>`;
            case 'year': return `<label>${esc(T(label))}<input name="${k}" inputmode="numeric" maxlength="4" value="${esc(val || '')}" placeholder="1890"></label>`;
            case 'num': return `<label>${esc(T(label))}<input name="${k}" inputmode="numeric" maxlength="3" value="${esc(val === 0 ? '0' : val || '')}"></label>`;
            default: return `<label>${esc(T(label))}<input name="${k}" maxlength="300" value="${esc(val)}"></label>`;
        }
    }
    function rowDialog(H, ref, rid, preset = null) {
        const c = H.getC(ref); if (!c) return;
        const S = ROWS[c.kind], key = rowKey(c.kind), row = arr(c[key]).find(r => r.id === rid) || preset || {};
        const name = T(KINDS[c.kind]?.[1] || '').toUpperCase();
        const dlg = H.dialog('enq-k7-row-dlg', name, rid ? `✎ ${T('Modifier')}` : `＋ ${T(S.add)}`, `<div class="form-grid enq-k-form">${S.f.map(f => inputOf(f, row[f[0]])).join('')}</div>`);
        dlg.querySelector('form').addEventListener('submit', ev => {
            ev.preventDefault(); const fm = ev.target, out = {};
            for (const [k, , t] of S.f) {
                const el = fm.elements[k]; if (!el) continue;
                if (t === 'check') { out[k] = el.checked; continue; }
                let v = String(el.value || '').trim();
                if (t === 'url' && v && !/^https?:\/\/\S+$/i.test(v)) return H.fail(el, T('Une adresse qui commence par http:// ou https://'));
                if (t === 'year' && v && !/^\d{4}$/.test(v)) return H.fail(el, T('Une année sur quatre chiffres, par exemple 1890.'));
                if (t === 'num' && v && !/^\d{1,3}$/.test(v)) return H.fail(el, T('Un nombre, par exemple 34.'));
                if (t === 'url' && v) v = H.cleanUrl ? H.cleanUrl(v) : v;
                out[k] = t === 'year' || t === 'num' ? (v === '' ? '' : Number(v)) : t === 'sel' && k === 'lvl' ? Number(v) : v;
                if (t === 'date' && v) out.k = dKey(v);
            }
            const need = S.need || [S.f[0][0]];
            if (!need.some(k => String(out[k] ?? '').trim() !== '')) return H.fail(fm.elements[need[0]], T('Écris au moins « {f} ».', {f: T(S.f.find(f => f[0] === need[0])[1])}));
            if (c.kind === 'agecalc' && (out.age === '' || out.age === undefined)) return H.fail(fm.elements.age, T('Écris l’âge donné par l’acte.'));
            dlg.close();
            if (rid) H.saveC(ref, x => { const r = arr(x[key]).find(y => y.id === rid); if (r) Object.assign(r, out); }, T('Ligne modifiée'));
            else H.saveC(ref, x => { x[key] = [...arr(x[key]), {id: uid('r'), ...out}]; }, T('Ligne ajoutée'));
        });
        return dlg;
    }
    const rowActs = (o, kind, r, extra = '') => (o.ro || o.plain ? '' : `<span class="enq-k-acts">${extra}${mini(`data-k7-up="${esc(r.id)}"`, '↑', T('Monter'))}${mini(`data-k7-down="${esc(r.id)}"`, '↓', T('Descendre'))}${mini(`data-k7-edit="${esc(r.id)}"`, '✎', T('Modifier'))}${mini(`data-k7-del="${esc(r.id)}"`, '×', T('Retirer'))}</span>`);
    const addBtn = kind => btn('data-k7-add', `＋ ${esc(T(ROWS[kind].add))}`, 'button small');
    const sel = (kind, k, v) => T(arr(ROWS[kind].f.find(f => f[0] === k)?.[3]).find(x => String(x[0]) === String(v ?? ''))?.[1] || '');

    /* ═════════ 🧭 1. Plan de recherche ═════════ */
    // les sources qu'on propose, d'après les actes qui manquent dans la base (tag : ce qui en tient lieu)
    const PLAN = [
        ['BIRT', ['BIRT', 'CHR', 'BAPM'], 'Acte de naissance (état civil) ou de baptême (registre paroissial)', 'La date et le lieu de naissance, les noms des parents'],
        ['MARR', ['MARR'], 'Acte de mariage', 'Le conjoint, les parents des deux époux, les témoins, les signatures'],
        ['MARC', ['MARC', 'MARR_C'], 'Contrat de mariage (minutes du notaire)', 'Les biens apportés, la famille présente, le domicile'],
        ['DEAT', ['DEAT', 'BURI', 'CREM'], 'Acte de décès ou de sépulture', 'La date du décès, l’âge, parfois les parents ou le conjoint'],
        ['CENS', ['CENS'], 'Recensements de population', 'Le foyer, l’âge, le métier, le lieu de naissance'],
        ['MIL', ['_MIL', 'MILI'], 'Registre matricule (archives départementales)', 'Le signalement, les adresses successives, le parcours militaire'],
        ['SUCC', ['PROB', 'WILL'], 'Table des successions et absences', 'La date du décès, les héritiers, ce qui a été déclaré'],
    ];
    // 🧾 quand la ligne du fisc cite une déclaration (heritage-blocs-fisc.js) : ces trois-là passent en tête
    const DECL = [['SUCC', 'Le registre des déclarations', 'Les héritiers, leur métier, leur adresse et les biens un par un'], ['INVT', 'Inventaire après décès', 'Les biens de la maison, et la famille présente'], ['WILL', 'Testament', 'Ce qui était légué, et à qui']];
    /** les suggestions pour une personne : ce qui manque dans la base, pas déjà dans le plan */
    function planSugg(r, rows) {
        const have = new Set(arr(r.have)), b = Number(r.birth) || 0, man = r.gender === 'male' || obj(r.who).gender === 'male', fx = obj(r.fisc), inPlan = tag => arr(rows).some(x => x.tag === tag);
        const first = fx.st === 'decl' ? DECL.filter(([tag]) => !inPlan(tag) && !have.has({SUCC: 'PROB', WILL: 'WILL'}[tag])).map(([tag, src, proves]) => ({tag, src: T(src), proves: T(proves)})) : [];
        return first.concat(PLAN.filter(([tag, any]) => !any.some(t => have.has(t)) && !inPlan(tag))
            .filter(([tag]) => tag !== 'SUCC' || (!first.length && !arr(fx.closed).includes('succ')))
            .filter(([tag]) => tag !== 'MIL' || (man && (!b || (b >= 1847 && b <= 1935))))
            .map(([tag, , src, proves]) => ({tag, src: T(src), proves: T(proves)})));
    }
    const planArch = (H, rows) => arr(ext.archivesParlent?.openList?.(H)).filter(x => !arr(rows).some(r => String(r.src || '').startsWith(x.src))).slice(0, 8);
    function rplanHtml(c, o, H, ref) {
        const rows = arr(c.rows), pid = pidOf(c, H), done = rows.filter(r => r.done).length;
        const list = rows.length ? `<ol class="enq-k7-rows enq-k7-plan">${rows.map(r => `<li class="${r.done ? 'is-done' : ''}">${o.plain ? (r.done ? '☑ ' : '☐ ') : `<input type="checkbox" data-k7-tog="${esc(r.id)}"${r.done ? ' checked' : ''}${o.ro ? ' disabled' : ''} aria-label="${esc(T('Fait'))}"> `}<b>${esc(r.src)}</b>${r.proves ? `<br><small>${esc(T('Peut prouver :'))} ${esc(r.proves)}</small>` : ''}${rowActs(o, 'rplan', r)}</li>`).join('')}</ol><p class="muted"><small>${esc(T('{d} faite(s) sur {n}', {d: done, n: rows.length}))}</small></p>` : empty('🧭', T('Aucune source dans le plan : ajoute-les dans l’ordre où tu veux les voir.'));
        let sugg = '';
        if (pid && !o.plain && !o.ro) {
            const L = got(`k7plan:${pid}`, () => get('k7plan', {pid}));
            if (L.wait) sugg = wait(L.wait);
            else if (L.r) { const s = planSugg(L.r, rows); sugg = s.length ? `<div class="enq-k7-sugg"><small class="muted">💡 ${esc(T('D’après ce qui manque dans la base :'))}</small><ul>${s.map(x => `<li>${btn(`data-k7-plan-add="${esc(x.tag)}"`, `＋ ${esc(x.src)}`)} <small class="muted">${esc(x.proves)}</small></li>`).join('')}</ul>${s.length > 1 ? btn('data-k7-plan-all', `＋ ${esc(T('Tout ajouter'))}`) : ''}</div>` : ''; }
        }
        const arch = o.plain || o.ro ? [] : planArch(H, rows); // 🗃 les pistes ouvertes par une archive qui parle (app-archives-parlent.js)
        const parl = arch.length ? `<div class="enq-k7-sugg"><small class="muted">🗃 ${esc(T('D’après tes lectures d’archives :'))}</small><ul>${arch.map((x, i) => `<li>${btn(`data-k7-plan-arch="${i}"`, `＋ ${esc(x.src)}`)} <small class="muted">${esc(x.p)}</small></li>`).join('')}</ul></div>` : '';
        return whoBar(c, o, H) + list + sugg + parl + tools(o, addBtn('rplan'));
    }

    /* ═════════ 🏠 2. Recensement à dépouiller ═════════ */
    function censusHtml(c, o, H, ref) {
        const rows = arr(c.rows), head = [c.y ? T('Recensement de {y}', {y: c.y}) : T('Année à préciser'), c.pn, c.addr, c.cote].filter(Boolean).map(esc).join(' · ');
        const cols = ROWS.census.f.filter(f => f[0] !== 'note');
        const table = rows.length ? `<div class="enq-k7-scroll"><table class="enq-k7-grid"><thead><tr>${cols.map(f => `<th scope="col">${esc(T(f[1]))}</th>`).join('')}<th></th></tr></thead><tbody>${rows.map((r, i) => {
            const newFam = i && (rows[i - 1].house !== r.house || rows[i - 1].fam !== r.fam) ? ' class="is-newfam"' : '';
            return `<tr${newFam}>${cols.map(f => `<td>${esc(r[f[0]] || '')}</td>`).join('')}<td>${r.sent ? `<small class="enq-k7-sent" title="${esc(T('Envoyé vers les recensements de l’app'))}">✓ ${esc(T('dans la base'))}</small>` : ''}${rowActs(o, 'census', r)}</td></tr>`; }).join('')}</tbody></table></div>` : empty('🏠', T('Recopie le recensement maison par maison, ménage par ménage.'));
        const left = rows.filter(r => !r.sent && (r.nom || r.pre)).length;
        return `<p class="enq-k7-head"><b>${head}</b></p>${table}${tools(o, `${btn('data-k7-census-set', `⚙ ${esc(T('Le recensement'))}`)}${addBtn('census')}${left ? btn('data-k7-census-send', `⇪ ${esc(T('Envoyer {n} ligne(s) vers les recensements de l’app', {n: left}))}`, 'button small') : ''}`)}`;
    }
    async function censusSend(H, ref) {
        const c = H.getC(ref); if (!c) return;
        if (!Number(c.y)) return H.toast(T('Écris d’abord l’année du recensement (⚙ Le recensement).'), 'error');
        const rows = arr(c.rows).filter(r => !r.sent && (r.nom || r.pre)); if (!rows.length) return;
        const fams = new Map(); rows.forEach(r => { const k = `${r.house || ''}|${r.fam || ''}`; fams.set(k, [...(fams.get(k) || []), r]); });
        const done = [];
        try { for (const list of fams.values()) done.push(await post('k7census', {y: c.y, pl: Number(c.pl) || 0, addr: [c.addr, list[0].house ? T('maison {n}', {n: list[0].house}) : ''].filter(Boolean).join(', '), cote: c.cote || '', rows: list})); }
        catch (error) { H.toast(error.message, 'error'); }
        if (!done.length) return;
        const put = x => { arr(x.rows).forEach(y => { for (const d of done) { const m = arr(d.made).find(z => z.row === y.id); if (m) y.sent = {rec: d.rec, mid: m.mid}; } }); };
        const n = done.reduce((s, d) => s + arr(d.made).length, 0);
        await H.saveC(ref, put, '', {quiet: true});
        const undo = async () => { for (const d of done) await post('k7census_undo', {rec: d.rec, new: d.new ? 1 : 0, mids: arr(d.made).map(m => m.mid), tok: d.tok});
            const gone = new Set(done.flatMap(d => arr(d.made).map(m => Number(m.mid))));
            await H.saveC(ref, x => { arr(x.rows).forEach(y => { if (y.sent && gone.has(Number(y.sent.mid))) delete y.sent; }); }, '', {quiet: true}); };
        (H.undoToast || A().undoToast)?.(T('{n} ligne(s) envoyée(s) vers les recensements de l’app', {n}), {undo, redo: () => censusSend(H, ref)});
    }
    function censusSetDialog(H, ref) {
        const c = H.getC(ref); if (!c) return;
        let pl = {pl: Number(c.pl) || 0, pn: c.pn || ''};
        const dlg = H.dialog('enq-k7-cs-dlg', T('RECENSEMENT À DÉPOUILLER'), `⚙ ${T('Le recensement')}`, `<div class="form-grid enq-k-form"><label>${esc(T('Année'))}<input name="y" inputmode="numeric" maxlength="4" value="${esc(c.y || '')}" placeholder="1836"></label>
            <div><span class="pk-lab">${esc(T('Commune'))}</span> <b data-k7-pl>${esc(pl.pn || '—')}</b> ${btn('data-k7-pl-pick', `📍 ${esc(T('Choisir…'))}`)}</div>
            <label class="span-2">${esc(T('Quartier, rue, hameau'))}<input name="addr" maxlength="200" value="${esc(c.addr || '')}"></label><label class="span-2">${esc(T('Cote'))}<input name="cote" maxlength="120" value="${esc(c.cote || '')}" placeholder="6 M 123"></label></div>`);
        dlg.addEventListener('click', async ev => { if (!ev.target.closest('[data-k7-pl-pick]')) return; ev.preventDefault(); const it = await pickOne('place', T('La commune')); if (!it) return; pl = {pl: it.id, pn: it.n}; dlg.querySelector('[data-k7-pl]').textContent = it.n; });
        dlg.querySelector('form').addEventListener('submit', ev => {
            ev.preventDefault(); const f = ev.target, y = f.y.value.trim(); if (y && !/^\d{4}$/.test(y)) return H.fail(f.y, T('Une année sur quatre chiffres, par exemple 1890.'));
            dlg.close(); H.saveC(ref, x => { x.y = Number(y) || 0; x.pl = pl.pl; x.pn = pl.pn; x.addr = f.addr.value.trim().slice(0, 200); x.cote = f.cote.value.trim().slice(0, 120); }, T('Recensement : {y}', {y: y || '—'}));
        });
    }

    /* ═════════ 📅 3. Table décennale ═════════ */
    const DEC_ST = [['seen', '✓', SENS('Vue', 'seen')], ['missing', '✗', 'Manquante'], ['', '·', 'Pas encore vue']];
    /** les années de la grille : {y, s, cote} pour chaque année de from à to */
    function decYears(c) { const from = Number(c.from) || 0, to = Number(c.to) || 0; if (!from || !to || to < from) return []; const by = new Map(arr(c.ys).map(x => [Number(x.y), x])); const out = []; for (let y = from; y <= to && out.length <= 151; y++) out.push({y, s: by.get(y)?.s || '', cote: by.get(y)?.cote || ''}); return out; }
    function decenHtml(c, o) {
        const ys = decYears(c);
        if (!ys.length) return empty('📅', T('Choisis les années (de… à…) : une case par année, vue ou manquante, avec sa cote.')) + tools(o, btn('data-k7-dec-set', `⚙ ${esc(T('Les années et la commune'))}`, 'button small'));
        const rows = []; for (let i = 0; i < ys.length; i += 10) rows.push(ys.slice(i, i + 10));
        const cell = x => { const st = DEC_ST.find(s => s[0] === x.s) || DEC_ST[2]; const cls = `enq-k7-dy is-${x.s || 'todo'}`;
            const inner = `<b>${x.y}</b><span aria-hidden="true">${st[1]}</span>${x.cote ? `<small>${esc(x.cote)}</small>` : ''}`;
            return o.ro || o.plain ? `<span class="${cls}" title="${esc(T(st[2]))}" data-k7-y="${x.y}">${inner}</span>` : `<button type="button" class="${cls}" data-k7-dec-y="${x.y}" data-k7-y="${x.y}" title="${esc(`${x.y} : ${T(st[2])}`)}" aria-label="${esc(`${x.y} : ${T(st[2])}`)}">${inner}</button>`; };
        const miss = ys.filter(x => x.s === 'missing').map(x => x.y), todo = ys.filter(x => !x.s).length, seen = ys.filter(x => x.s === 'seen').length;
        return `<p class="enq-k7-head"><b>${esc([`${ys[0].y}–${ys[ys.length - 1].y}`, c.pn].filter(Boolean).join(' · '))}</b> <small class="muted">${esc(T('{s} vue(s), {m} manquante(s), {t} à voir', {s: seen, m: miss.length, t: todo}))}</small></p>
            <div class="enq-k7-dec">${rows.map(r => `<div class="enq-k7-drow">${r.map(cell).join('')}</div>`).join('')}</div>
            ${miss.length ? `<p class="enq-k7-miss" data-k7-missing>✗ ${esc(T('Manquantes : {l}', {l: miss.join(', ')}))}</p>` : ''}
            ${tools(o, btn('data-k7-dec-set', `⚙ ${esc(T('Les années et la commune'))}`))}`;
    }
    function decYearDialog(H, ref, y) {
        const c = H.getC(ref); if (!c) return; const x = decYears(c).find(z => z.y === y) || {y, s: '', cote: ''};
        const dlg = H.dialog('enq-k7-dy-dlg', T('TABLE DÉCENNALE'), String(y), `<div class="form-grid enq-k-form"><fieldset class="span-2"><legend>${esc(T('État'))}</legend>${DEC_ST.map(([k, ic, l]) => `<label class="checkbox-line"><input type="radio" name="s" value="${k}"${x.s === k ? ' checked' : ''}> ${ic} ${esc(T(l))}</label>`).join('')}</fieldset><label class="span-2">${esc(T('Cote'))}<input name="cote" maxlength="80" value="${esc(x.cote)}"></label></div>`);
        dlg.querySelector('form').addEventListener('submit', ev => {
            ev.preventDefault(); const f = ev.target, s = f.querySelector('input[name="s"]:checked')?.value || '', cote = f.cote.value.trim().slice(0, 80); dlg.close();
            H.saveC(ref, z => { const ys = arr(z.ys).filter(w => Number(w.y) !== y); if (s || cote) ys.push({y, s, cote}); z.ys = ys.sort((a, b) => a.y - b.y); }, T('{y} : {s}', {y, s: T(DEC_ST.find(d => d[0] === s)[2])}));
        });
    }
    function decSetDialog(H, ref) {
        const c = H.getC(ref); if (!c) return; let pl = {pl: Number(c.pl) || 0, pn: c.pn || ''};
        const dlg = H.dialog('enq-k7-ds-dlg', T('TABLE DÉCENNALE'), `⚙ ${T('Les années et la commune')}`, `<div class="form-grid enq-k-form"><label>${esc(T('De'))}<input name="from" inputmode="numeric" maxlength="4" value="${esc(c.from || '')}" placeholder="1793"></label><label>${esc(T('À'))}<input name="to" inputmode="numeric" maxlength="4" value="${esc(c.to || '')}" placeholder="1902"></label>
            <div class="span-2"><span class="pk-lab">${esc(T('Commune'))}</span> <b data-k7-pl>${esc(pl.pn || '—')}</b> ${btn('data-k7-pl-pick', `📍 ${esc(T('Choisir…'))}`)}</div></div>`);
        dlg.addEventListener('click', async ev => { if (!ev.target.closest('[data-k7-pl-pick]')) return; ev.preventDefault(); const it = await pickOne('place', T('La commune')); if (!it) return; pl = {pl: it.id, pn: it.n}; dlg.querySelector('[data-k7-pl]').textContent = it.n; });
        dlg.querySelector('form').addEventListener('submit', ev => {
            ev.preventDefault(); const f = ev.target, a = Number(f.from.value), b = Number(f.to.value);
            if (!/^\d{4}$/.test(f.from.value.trim())) return H.fail(f.from, T('Une année sur quatre chiffres, par exemple 1890.'));
            if (!/^\d{4}$/.test(f.to.value.trim()) || b < a) return H.fail(f.to, T('Une année après la première.'));
            if (b - a > 150) return H.fail(f.to, T('150 ans au plus.'));
            dlg.close(); H.saveC(ref, x => { x.from = a; x.to = b; x.pl = pl.pl; x.pn = pl.pn; }, T('Années : {a}–{b}', {a, b}));
        });
    }

    /* ═════════ 🎖 4 · 📜 5 · 🌐 6 : des lignes ═════════ */
    function matriHtml(c, o, H) {
        const rows = arr(c.rows);
        const list = rows.length ? `<ul class="enq-k7-rows">${rows.map(r => `<li><b>${esc(T('Classe {c}', {c: r.classe || '?'}))}</b> · ${esc(r.bureau || '—')} · ${esc(T('n° {m}', {m: r.mat || '?'}))}${r.url ? ` ${link(H, r.url, T('le registre'), o)}` : ''}${r.note ? `<br><small>${esc(r.note)}</small>` : ''}${rowActs(o, 'matri', r)}</li>`).join('')}</ul>` : empty('🎖', T('Classe = année de naissance + 20 ; le bureau de recrutement est celui de son domicile à 20 ans.'));
        return whoBar(c, o, H) + list + tools(o, addBtn('matri'));
    }
    const ST_ICO = {todo: '🔎', asked: '📮', seen: '✅', none: '🚫', open: '⏳', answered: '💬', closed: '✓'};
    function notarHtml(c, o) {
        const rows = arr(c.rows);
        return (rows.length ? `<ul class="enq-k7-rows">${rows.map(r => `<li class="is-${esc(r.st || 'todo')}"><span class="enq-k7-st">${ST_ICO[r.st || 'todo']} ${esc(sel('notar', 'st', r.st || 'todo'))}</span> <b>${esc(r.who || '—')}</b>${r.per ? ` · ${esc(r.per)}` : ''}${r.cote ? ` · 🏷 ${esc(r.cote)}` : ''}${r.exp ? `<br><small>${esc(T('Devrait contenir :'))} ${esc(r.exp)}</small>` : ''}${rowActs(o, 'notar', r)}</li>`).join('')}</ul>` : empty('📜', T('Contrat de mariage, partage, inventaire, testament : le notaire, la période, la cote.'))) + tools(o, addBtn('notar'));
    }
    function askwebHtml(c, o, H) {
        const rows = arr(c.rows), dfr = d => (d ? new Date(d + 'T12:00:00').toLocaleDateString(document.documentElement.lang || 'fr-FR') : '');
        return (rows.length ? `<ul class="enq-k7-rows">${rows.map(r => `<li class="is-${esc(r.st || 'open')}"><span class="enq-k7-st">${ST_ICO[r.st || 'open']} ${esc(sel('askweb', 'st', r.st || 'open'))}</span> <b>${esc(r.q)}</b>${r.where ? ` · ${esc(r.where)}` : ''}${r.d ? ` · ${esc(dfr(r.d))}` : ''}${r.url ? ` ${link(H, r.url, r.where || T('la demande'), o)}` : ''}${r.ans ? `<br><small>💬 ${esc(r.ans)}</small>` : ''}${rowActs(o, 'askweb', r)}</li>`).join('')}</ul>` : empty('🌐', T('Tes demandes d’aide sur les forums et les groupes : le lien, la date, la réponse.'))) + `<p class="muted"><small>${esc(T('Seuls les liens sont gardés : l’app ne lit rien en ligne.'))}</small></p>` + tools(o, addBtn('askweb'));
    }

    /* ═════════ 🕰 7. Chronologie des indices ═════════ */
    function cluetlHtml(c, o) {
        const rows = arr(c.rows).slice().sort((a, b) => (a.k ?? 99999999) - (b.k ?? 99999999)), pro = rows.filter(r => r.side === 'pro').length, con = rows.filter(r => r.side === 'contra').length;
        const hyp = c.hyp ? `<p class="enq-k7-hyp">🧪 <b>${esc(c.hyp)}</b> <small><span class="enq-k7-pro">${esc(T('{n} pour', {n: pro}))}</span> · <span class="enq-k7-con">${esc(T('{n} contre', {n: con}))}</span></small></p>` : `<p class="muted">${esc(T('Écris l’hypothèse à juger : chaque indice sera pour, contre, ou neutre.'))}</p>`;
        const list = rows.length ? `<ol class="enq-k7-tl">${rows.map(r => `<li class="is-${esc(r.side || 'neutral')}"><span class="enq-k7-tl-d">${esc(r.d || '?')}</span><span class="enq-k7-tl-t">${esc(r.t)} <small>${r.side === 'pro' ? '✚ ' + esc(T('Pour')) : r.side === 'contra' ? '✖ ' + esc(T('Contre')) : ''}</small></span>${rowActs(o, 'cluetl', r)}</li>`).join('')}</ol>` : empty('🕰', T('Aucun indice : chaque indice daté se place sur la frise.'));
        return hyp + list + tools(o, `${btn('data-k7-hyp', `🧪 ${esc(T('L’hypothèse'))}`)}${addBtn('cluetl')}`);
    }

    /* ═════════ 🎂 8. Calcul de l'âge ═════════ */
    /** d'après des âges écrits (année de l'acte, âge) : chaque âge met la naissance dans [y − âge − 1, y − âge] ;
     *  la fourchette va de la plus tôt à la plus tard, l'écart est celui des années « y − âge » ; la plus probable : là où tous s'accordent */
    function ageCalc(list) {
        const L = arr(list).filter(x => Number(x.y) > 0 && Number.isFinite(Number(x.age)) && x.age !== '');
        if (!L.length) return null;
        const b = L.map(x => Number(x.y) - Number(x.age));
        const lo = Math.min(...b) - 1, hi = Math.max(...b), spread = Math.max(...b) - Math.min(...b);
        const a = Math.max(...b.map(v => v - 1)), z = Math.min(...b);
        const s = b.slice().sort((p, q) => p - q), med = s[Math.floor((s.length - 1) / 2)];
        return {from: lo, to: hi, spread, agree: a <= z ? [a, z] : null, likely: a <= z ? [a, z] : [med - 1, med], n: L.length};
    }
    function agecalcHtml(c, o, H) {
        const pid = pidOf(c, H), own = arr(c.rows);
        let base = [], note = '';
        if (c.base !== false && pid) { const L = got(`k7ages:${pid}`, () => get('k7ages', {pid})); if (L.wait) note = wait(L.wait); else if (L.err) note = failed(L.err); else base = arr(L.r.rows); }
        const all = [...base.map(x => ({...x, base: true})), ...own], r = ageCalc(all);
        const res = r ? `<div class="enq-k7-age" data-k7-age="${r.from}-${r.to}" data-k7-spread="${r.spread}"><p>🎂 ${esc(T('Né(e) entre {a} et {b}', {a: r.from, b: r.to}))} <small class="muted">${esc(T('écart entre les actes : {n} an(s)', {n: r.spread}))}</small></p>
            <p><b>${esc(r.agree ? T('Le plus probable : {a} ou {b} (tous les âges s’accordent)', {a: r.likely[0], b: r.likely[1]}) : T('Les âges ne s’accordent pas : vers {a}–{b} (la médiane)', {a: r.likely[0], b: r.likely[1]}))}</b></p></div>` : '';
        const list = all.length ? `<ul class="enq-k7-rows">${all.map(x => `<li>${esc(T('{y} : {a} ans', {y: x.y, a: x.age}))} → <b>${Number(x.y) - Number(x.age) - 1}–${Number(x.y) - Number(x.age)}</b>${x.src ? ` <small class="muted">${esc(x.src)}</small>` : ''}${x.base ? ` <small class="muted">${esc(T('(dans la base)'))}</small>` : rowActs(o, 'agecalc', x)}</li>`).join('')}</ul>` : empty('🎂', T('Écris les âges donnés par les actes (recensements, mariage, décès) : l’app en tire l’année de naissance.'));
        return whoBar(c, o, H) + res + list + note + tools(o, `${addBtn('agecalc')}${pid ? btn('data-k7-age-base', c.base === false ? `☐ ${esc(T('Lire aussi les âges de la base'))}` : `☑ ${esc(T('Lire aussi les âges de la base'))}`) : ''}`);
    }

    /* ═════════ 👤 Bloc de la fiche d'une personne (les 20 de heritage-blocs-personne-plus.js) ═════════ */
    const BPP = () => ext.bpp;
    const pbCat = k => { const B = BPP(); return B ? (B.byKey(k) || arr(B.MERGED).find(x => x.key === k) || null) : null; };
    const pbAll = () => { const B = BPP(); return B ? [...arr(B.CATALOGUE), ...arr(B.MERGED)] : []; };
    const fval = (f, en, fields) => { const v = obj(en.data)[f.key], FX = window.LCNDA_FIELDS; if (FX?.get(f.type) && !FX.get(f.type).builtin) return FX.condOk(f, en.data, fields) ? FX.text(f, v, {entry: en, data: obj(en.data), fields}) : ''; // 🧩 sortes ajoutées (heritage-champs-*.js)
        if (v === undefined || v === null || v === '' || v === false) return ''; if (f.type === 'person') return obj(en.people?.[f.key]).name || ''; if (f.type === 'place') return obj(v).text || ''; if (f.type === 'checkbox') return '✓'; if (Array.isArray(v) || typeof v === 'object') return ''; return String(v); };
    function pblockHtml(c, o, H) {
        const cat = pbCat(c.key), pid = pidOf(c, H);
        const pick = o.ro || o.plain ? '' : `<label class="enq-k7-pbsel">${esc(T('Le bloc'))} <select data-k7-pb-key>${pbAll().map(x => `<option value="${esc(x.key)}"${x.key === c.key ? ' selected' : ''}>${esc(x.icon)} ${esc(T(x.name))}</option>`).join('')}</select></label>`;
        const top = pick + whoBar(c, o, H);
        if (!cat) return top + empty('🧩', T('Les blocs de la fiche ne sont pas chargés.'));
        if (!pid) return top + empty(cat.icon, T('Choisis la personne dont ce bloc montre la fiche.'));
        if (c.p && !Number(c.p.id) && c.p.n) return top + empty('🔒', T('Fiche cachée en consultation.'));
        const W = got(`k7who:${pid}`, () => get('k7who', {pid})); if (W.wait) return top + wait(W.wait); if (W.err) return top + failed(W.err);
        if (!Number(obj(W.r.who).id)) return top + empty('🔒', T('{n} : rien à montrer ici.', {n: obj(W.r.who).n || T('Personne vivante')}));
        const D = got(`k7det:${pid}`, () => A().api('person', {id: pid})); if (D.wait) return top + wait(D.wait); if (D.err) return top + failed(D.err);
        const detail = D.r, B = BPP();
        if (cat.to) return top + `<p>${esc(T('Sur la fiche, c’est le bloc {b}.', {b: T(cat.toName)}))}</p>` + (cat.key === 'amis' ? B.autoHtml({calc: 'witness', label: T('Les actes où il ou elle est témoin')}, {}, detail) : '') + (o.plain || kioskOn() ? '' : `<p>${btn(`data-enq-pp="${pid}"`, `↗ ${esc(T('Ouvrir sa fiche'))}`)}</p>`);
        if (!B.allowed(cat, detail.person)) return top + empty('🔒', T('Ce bloc n’est pas montré pour cette fiche (personne vivante, confidentielle, ou en consultation).'));
        const def = arr(obj(detail.heritage).custom_blocks).find(b => b.builtin === c.key), fields = def ? arr(def.fields) : B.fieldsOf(cat);
        const autos = fields.filter(f => f.type === 'auto').map(f => B.autoHtml(f, def || {fields}, detail)).join('');
        const shown = fields.filter(f => !['auto', 'map', 'media', 'widget', 'stat', 'journey'].includes(f.type));
        const entries = arr(def?.entries).map(en => shown.map(f => [f.label, fval(f, en, fields)]).filter(x => x[1]));
        const list = entries.length ? `<ul class="enq-k7-rows enq-k7-pb">${entries.map(en => `<li>${en.map(([l, v]) => `<span><small class="muted">${esc(l)} :</small> ${esc(v)}</span>`).join(' · ')}</li>`).join('')}</ul>` : (shown.length ? empty(cat.icon, T('Rien de rempli sur sa fiche pour ce bloc.')) : '');
        return top + autos + list + (o.ro || o.plain || kioskOn() ? '' : `<p>${btn(`data-enq-pp="${pid}"`, `↗ ${esc(T('Remplir sur sa fiche'))}`)}</p>`);
    }

    /* ═════════ ☑️ 💶 la liste à cocher et le budget, dans une fiche ═════════ */
    function clistHtml(c, o) {
        const items = arr(c.items), budget = c.kind === 'cbudget', total = items.reduce((s, x) => s + num(x.amount), 0);
        return `<ul class="enq-clist${budget ? ' is-budget' : ''}">${items.map((x, i) => `<li class="${x.done ? 'is-done' : ''}">${budget ? '' : o.plain ? (x.done ? '☑ ' : '☐ ') : `<input type="checkbox" data-k7-ci-done="${i}"${x.done ? ' checked' : ''}${o.ro ? ' disabled' : ''} aria-label="${esc(T('Fait'))}">`}<span class="enq-ci-t">${esc(x.t)}</span>${budget ? `<span class="enq-ci-amt">${esc(money(num(x.amount)))}</span>` : ''}${o.ro || o.plain ? '' : mini(`data-k7-ci-del="${i}"`, '×', T('Retirer'))}</li>`).join('')}</ul>${!budget && !items.length && !o.ro && !o.plain && window.LCNDA_EXT?.blocsCommuns7 ? `<p class="enq-k7-ready"><button type="button" class="button small secondary" data-k7-ready="meet">🤝 ${esc(T('Contenu prêt : préparer une rencontre'))}</button></p>` : ''}${budget ? `<p class="enq-budget-total">${esc(T('Total'))} : <b>${esc(money(total))}</b></p>` : ''}${o.ro || o.plain ? '' : `<form class="enq-ci-add" data-k7-ci-add><input name="t" maxlength="300" placeholder="${esc(T(budget ? 'Une dépense…' : 'Ajouter une ligne…'))}" aria-label="${esc(T('Nouvelle ligne'))}">${budget ? `<input name="amount" inputmode="decimal" maxlength="20" placeholder="${esc(T('Montant'))}" aria-label="${esc(T('Montant'))}">` : ''}<button type="submit" class="button small secondary">＋</button></form>`}`;
    }

    /* ═════════ la bibliothèque ═════════ */
    const KINDS = {rplan: ['🧭', 'Plan de recherche'], census: ['🏠', 'Recensement à dépouiller'], decen: ['📅', 'Table décennale'], matri: ['🎖', 'Registres matricules'], notar: ['📜', 'Actes notariés à chercher'],
        askweb: ['🌐', 'Demandes en ligne'], cluetl: ['🕰', 'Chronologie des indices'], agecalc: ['🎂', 'Calcul de l’âge'], pblock: ['👤', 'Bloc de la fiche d’une personne'], clist: ['☑️', 'Liste à cocher'], cbudget: ['💶', 'Budget']};
    const LIB = [
        ['rplan', 'Les sources à voir dans l’ordre, ce que chacune peut prouver ; des idées d’après ce qui manque'],
        ['census', 'Maison par maison, ménage par ménage ; les lignes vont dans les recensements de l’app'],
        ['decen', 'Une case par année : table vue, manquante, et sa cote'],
        ['matri', 'Classe, bureau de recrutement, numéro matricule, lien'],
        ['notar', 'Le notaire, la période, la cote, ce que l’acte devrait dire'],
        ['askweb', 'Tes demandes sur les forums : lien, date, réponse, état'],
        ['cluetl', 'Les indices sur une frise, pour ou contre une hypothèse'],
        ['agecalc', 'Les âges des actes donnent l’année de naissance probable'],
        ['pblock', 'Un bloc de sa fiche : adresses, loisirs, papiers, biens, justice, à vérifier, chiffres, dates…'],
        ['clist', 'Des lignes à cocher'],
        ['cbudget', 'Des dépenses et leur total'],
    ];
    const HOSTS = {rplan: BOTH, census: BOTH, decen: BOTH, matri: BOTH, notar: BOTH, askweb: BOTH, cluetl: BOTH, agecalc: BOTH, pblock: BOTH, clist: FICHE, cbudget: FICHE,
        // ↔ le partage dans les deux sens (ces sortes n'allaient que dans un des deux hôtes)
        sosa: BOTH, tour: BOTH, quiz: BOTH, ba: BOTH, datecalc: BOTH, counter: BOTH, sched: BOTH, kanban: BOTH, mail: BOTH, cands: BOTH, proof: BOTH, dnam: BOTH, illeg: BOTH, conf: BOTH, cal: BOTH, vote: BOTH};
    const GROUP = {rplan: 'organiser', census: 'sourcer', decen: 'sourcer', matri: 'sourcer', notar: 'sourcer', askweb: 'relier', cluetl: 'debattre', agecalc: 'debattre', pblock: 'relier', clist: 'organiser', cbudget: 'organiser',
        cands: 'debattre', proof: 'sourcer', dnam: 'relier', illeg: 'sourcer', conf: 'debattre', cal: 'organiser'};
    const ENQ_GROUP = {rplan: 'organize', census: 'search', decen: 'search', matri: 'search', notar: 'search', askweb: 'search', cluetl: 'conclude', agecalc: 'person', pblock: 'person',
        sosa: 'person', ba: 'conclude', tour: 'share', quiz: 'share', datecalc: 'search'};
    const NOPART = Object.keys(KINDS);
    const WIDE = ['census', 'decen', 'cluetl'];
    function fresh(kind) {
        switch (kind) {
            case 'census': return {y: 0, pl: 0, pn: '', addr: '', cote: '', rows: []};
            case 'decen': return {pl: 0, pn: '', from: 0, to: 0, ys: []};
            case 'cluetl': return {hyp: '', rows: []};
            case 'agecalc': return {p: {id: 0, n: ''}, base: true, rows: []};
            case 'rplan': case 'matri': return {p: {id: 0, n: ''}, rows: []};
            case 'pblock': return {p: {id: 0, n: ''}, key: 'adresses'};
            case 'clist': case 'cbudget': return {items: []};
            default: return {rows: []};
        }
    }
    function skeleton(c) {
        switch (c.kind) {
            case 'census': return {...fresh('census'), y: c.y || 0, pl: c.pl || 0, pn: c.pn || '', cote: c.cote || ''};
            case 'decen': return {...fresh('decen'), pl: c.pl || 0, pn: c.pn || '', from: c.from || 0, to: c.to || 0};
            case 'pblock': return {...fresh('pblock'), key: c.key || 'adresses'};
            default: return fresh(c.kind);
        }
    }
    function body(c, o, H, ref) {
        switch (c.kind) {
            case 'rplan': return rplanHtml(c, o, H, ref);
            case 'census': return censusHtml(c, o, H, ref);
            case 'decen': return decenHtml(c, o, H);
            case 'matri': return matriHtml(c, o, H);
            case 'notar': return notarHtml(c, o, H);
            case 'askweb': return askwebHtml(c, o, H);
            case 'cluetl': return cluetlHtml(c, o, H);
            case 'agecalc': return agecalcHtml(c, o, H);
            case 'pblock': return pblockHtml(c, o, H);
            case 'clist': case 'cbudget': return clistHtml(c, o, H);
        }
        return '';
    }
    /* ═════════ les gestes (le moteur des lignes sert aussi à heritage-blocs-enquetes-2b.js) ═════════ */
    function bind(page, H, K) {
        const {rerender, refOf, ro} = K;
        for (const k of [...cache.keys()]) if (/^k7(plan|ages|wit|dist|who|det):/.test(k)) cache.delete(k); // 🔄 relu à chaque ouverture
        const hydrate = () => page.querySelectorAll('[data-k7-load]:not([data-enq-k-busy])').forEach(el => {
            const ref = refOf(el), key = el.dataset.enqKLoad, fn = NEED.get(key); if (!ref || !fn) return; el.dataset.enqKBusy = '1';
            load(key, fn).then(() => rerender(ref));
        });
        hydrate(); page.addEventListener('enq-k-drawn', hydrate);
        const own = c => !!(c && (ROWS[c.kind] || KINDS[c.kind] || XK().includes(c.kind)));
        page.addEventListener('click', async ev => {
            const t = ev.target.closest('button'); if (!t || !page.contains(t)) return;
            const d = t.dataset, ref = refOf(t); if (!ref) return;
            const c = H.getC(ref); if (!own(c)) return;
            if (ro()) return;
            const key = rowKey(c.kind);
            if (d.k7Add !== undefined) return rowDialog(H, ref, '');
            if (d.k7Edit) return rowDialog(H, ref, d.k7Edit);
            if (d.k7Del) return H.saveC(ref, x => { x[key] = arr(x[key]).filter(r => r.id !== d.k7Del); }, T('Ligne retirée'));
            if (d.k7Up || d.k7Down) { const id = d.k7Up || d.k7Down, up = !!d.k7Up; return H.saveC(ref, x => { const r = arr(x[key]), i = r.findIndex(y => y.id === id), j = i + (up ? -1 : 1); if (i < 0 || j < 0 || j >= r.length) return; [r[i], r[j]] = [r[j], r[i]]; }, T('Ligne déplacée')); }
            if (d.k7Pick !== undefined) { const it = await pickOne('person', T('La personne')); if (!it) return; return H.saveC(ref, x => { x.p = it; }, T('Personne : {n}', {n: it.n})); }
            if (d.k7Me !== undefined) return H.saveC(ref, x => { x.p = {id: 0, n: ''}; }, T('La personne de l’enquête'));
            if (d.k7PlanAdd || d.k7PlanAll !== undefined) {
                const L = cache.get(`k7plan:${pidOf(c, H)}`); if (!L?.ok) return; const s = planSugg(L.r, c.rows).filter(x => d.k7PlanAll !== undefined || x.tag === d.k7PlanAdd); if (!s.length) return;
                return H.saveC(ref, x => { x.rows = [...arr(x.rows), ...s.map(y => ({id: uid('r'), src: y.src, proves: y.proves, tag: y.tag, done: false}))]; }, T('{n} source(s) ajoutée(s) au plan', {n: s.length}));
            }
            if (d.k7PlanArch !== undefined) { const y = planArch(H, c.rows)[Number(d.k7PlanArch)]; if (!y) return; return H.saveC(ref, x => { x.rows = [...arr(x.rows), {id: uid('r'), src: [y.src, y.p].filter(Boolean).join(' · '), proves: '', tag: '', done: false}]; }, T('{n} source(s) ajoutée(s) au plan', {n: 1})); }
            if (d.k7CensusSet !== undefined) return censusSetDialog(H, ref);
            if (d.k7CensusSend !== undefined) return censusSend(H, ref);
            if (d.k7DecSet !== undefined) return decSetDialog(H, ref);
            if (d.k7DecY) return decYearDialog(H, ref, Number(d.k7DecY));
            if (d.k7Hyp !== undefined) { const v = A().askText ? await A().askText({title: T('L’hypothèse'), label: T('L’hypothèse à juger'), value: c.hyp || ''}) : window.prompt(T('L’hypothèse'), c.hyp || ''); if (v === null || v === undefined) return; return H.saveC(ref, x => { x.hyp = String(v).trim().slice(0, 200); }, T('Hypothèse enregistrée')); }
            if (d.k7AgeBase !== undefined) return H.saveC(ref, x => { x.base = x.base === false; }, T(c.base === false ? 'Les âges de la base sont lus' : 'Les âges de la base ne sont plus lus'));
            if (d.k7CiDel !== undefined) return H.saveC(ref, x => { arr(x.items).splice(Number(d.k7CiDel), 1); }, T('Ligne retirée'));
        });
        page.addEventListener('change', ev => {
            const t = ev.target, ref = refOf(t); if (!ref || ro()) return; const c = H.getC(ref); if (!own(c)) return;
            if (t.matches('[data-k7-tog]')) { const id = t.dataset.k7Tog, on = t.checked; return H.saveC(ref, x => { const r = arr(x[rowKey(x.kind)]).find(y => y.id === id); if (r) r[ROWS[x.kind]?.check || 'done'] = on; }, '', {quiet: true}); }
            if (t.matches('[data-k7-ci-done]')) { const i = Number(t.dataset.k7CiDone), on = t.checked; return H.saveC(ref, x => { const it = arr(x.items)[i]; if (it) it.done = on; }, '', {quiet: true}); }
            if (t.matches('[data-k7-pb-key]')) { const k = t.value, cat = pbCat(k); return H.saveC(ref, x => { x.key = k; if (cat && (!x.title || pbAll().some(y => T(y.name) === x.title))) { x.title = T(cat.name); x.icon = cat.icon; } }, T('Bloc : {b}', {b: cat ? T(cat.name) : k})); }
        });
        page.addEventListener('submit', ev => {
            const f = ev.target.closest('[data-k7-ci-add]'); if (!f) return; ev.preventDefault(); const ref = refOf(f); if (!ref || ro()) return;
            const c = H.getC(ref); if (!c) return; const t = f.elements.t.value.trim(); if (!t) return H.fail(f.elements.t, T('Écris quelque chose.'));
            const amount = f.elements.amount ? f.elements.amount.value.trim() : '';
            if (f.elements.amount && amount && !/\d/.test(amount)) return H.fail(f.elements.amount, T('Un nombre, par exemple 12 ou 12,5'));
            H.saveC(ref, x => { x.items = [...arr(x.items), c.kind === 'cbudget' ? {t: t.slice(0, 300), amount: String(num(amount))} : {t: t.slice(0, 300), done: false}]; }, T('Ligne ajoutée'));
        });
    }
    const XK = () => arr(ext.blocsEnquetes2b?.KINDS_LIST);
    const reportCss = '.enq-k7-grid{border-collapse:collapse;font-size:8pt}.enq-k7-grid td,.enq-k7-grid th{border:1px solid #999;padding:1pt 3pt}.enq-k7-dec{display:flex;flex-direction:column;gap:2pt}.enq-k7-drow{display:flex;gap:2pt}.enq-k7-dy{border:1px solid #333;padding:1pt 3pt;font-size:8pt;min-width:12mm}.enq-k7-dy.is-missing{background:#fdd}.enq-k7-dy.is-seen{background:#dfd}.enq-k7-tl .is-pro{color:#060}.enq-k7-tl .is-contra{color:#a00}';
    const X = ext.blocsCommuns; if (!X?.add) return;
    X.add({KINDS, HOSTS, GROUP, ENQ_GROUP, LIB, NOPART, WIDE, fresh, skeleton, body, bind, reportCss});
    ext.blocsEnquetes2 = {KINDS, LIB, HOSTS, ROWS, rowDialog, rowActs, addBtn, whoBar, pidOf, pnameOf, got, wait, failed, load, cache, planSugg, ageCalc, decYears, PLAN, inputOf}; // aussi pour heritage-blocs-enquetes-2b.js et les essais
})();
