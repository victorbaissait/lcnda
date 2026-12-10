/* LCNDA — 🔎 Recherche › « Tout chercher » : le premier onglet de Recherche (maquette-tout-chercher.html).
 *  Une seule barre pour toute la base. Le langage (lu par le serveur, lib/tout_chercher.php : tc_parse) : des mots = tous ;
 *  "…" l'expression exacte ; ET ; OU ; -mot ou SAUF ; mot* (n'importe quelle fin) ; ( ) pour grouper. Sous la barre, une phrase
 *  redit toujours en français ce que la recherche va faire (api tout_chercher_explain, à chaque frappe) ; une faute de frappe
 *  (guillemet, parenthèse…) : un message aimable, jamais une erreur.
 *  Options : sans tenir compte des accents (au départ), sons proches (les noms : MAZAUD ≈ MAZAUT), mot entier seulement.
 *  « ＋ Ajouter un critère » (volet repliable) : où chercher, parmi quelles personnes (branche, ascendants / descendants,
 *  étiquette, liste, panier, Sosa), quand (années ; date de l'événement, d'ajout ou de modification ; sorte d'événement),
 *  où (un lieu et un rayon, ou une commune / un département / un pays), documents (sorte, format, taille, largeur),
 *  état (avec / sans source, texte lu, photo). Chaque critère en service est une étiquette avec ✕ (↶ Annuler).
 *  « ? Comment chercher » : le tableau des signes, chaque exemple se met dans la barre d'un clic.
 *  Résultats rangés par partie (repliables), mots surlignés (<mark>, le texte est TOUJOURS échappé d'abord), triés par
 *  pertinence, date ou nom ; 🧺 tout dans un panier, 📋 faire une liste (Mes listes), 💾 enregistrer cette recherche
 *  (« genealogie-tout-chercher » : aussi dans les « 💾 Réglages enregistrés »), ⤓ exporter. Chaque résultat ouvre son écran.
 *  Consultation (kiosque, invités) : le serveur ne rend ni vivants ni confidentiels ; ici ni 🧺, ni 📋, ni 💾.
 *  API : LCNDA_EXT.toutChercher = {page(token), run(q, o), highlight(texte, termes)}.   Essai : tests/test-tout-chercher.js
 */
(() => {
    'use strict';
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const UI = () => window.LCNDA_UI || {};
    const S = () => A().state || {};
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const kiosk = () => document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly');
    const toast = (m, k) => A().toast?.(m, k);
    const nf = n => Number(n || 0).toLocaleString(document.documentElement.lang === 'fr' || !document.documentElement.lang ? 'fr-FR' : document.documentElement.lang);
    const KEY = 'genealogie-tout-chercher'; // {prefs: {accents, phon, word, parts, sort}, saved: [{id, name, q, o, at}]}
    const DEF_PARTS = ['persons', 'sources', 'documents', 'investigations', 'sheets', 'places', 'work'];
    const PARTS = [['persons', 'Personnes (noms, métiers, notes)'], ['sources', 'Sources et transcriptions'], ['documents', 'Documents et photos (titres, textes lus)'], ['investigations', 'Enquêtes'],
        ['sheets', 'Fiches'], ['places', 'Lieux'], ['work', 'Atelier, Journal, Paniers'], ['succession', 'Successions'], ['data', 'Données installées']];
    const SHOW = 10; // résultats montrés par partie avant « Voir les autres »
    const readK = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); return v && typeof v === 'object' ? v : {}; } catch (_) { return {}; } };
    const writeK = mut => { if (kiosk()) return; const v = readK(); mut(v); try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (_) {} };
    const blankO = () => ({parts: [...DEF_PARTS], accents: 1, phon: 0, word: 0, who: {mode: 'all', ref: '', id: 0, gens: 30, from: 1, to: ''}, when: {from: '', to: '', on: 'event', type: 0},
        where: {place_id: 0, km: 20, text: ''}, docs: {kind: '', fmt: [], mo: '', px: ''}, state: {src: '', txt: '', photo: ''}});
    const clone = o => JSON.parse(JSON.stringify(o));
    function initialO() {
        const o = blankO(), p = readK().prefs || {};
        ['accents', 'phon', 'word'].forEach(k => { if (p[k] != null) o[k] = p[k] ? 1 : 0; });
        if (Array.isArray(p.parts) && p.parts.length) o.parts = p.parts.filter(k => PARTS.some(x => x[0] === k));
        return o;
    }
    const savePrefs = () => writeK(v => { v.prefs = {accents: cur.o.accents, phon: cur.o.phon, word: cur.o.word, parts: cur.o.parts, sort: cur.sort}; });
    /** l'état de l'écran (cette séance) */
    const cur = {q: '', o: null, crit: false, help: false, res: null, sort: readK().prefs?.sort || 'rel', closed: new Set(), more: new Set(), choices: null, seq: 0, eseq: 0, say: null};

    /* ═════ ✨ surligner sans jamais faire confiance au texte : échappé morceau par morceau ═════ */
    function regexes(terms) {
        const out = [];
        (terms || []).forEach(t => { try { out.push(new RegExp(String(t.rx || t), 'giu')); } catch (_) {} });
        return out;
    }
    function highlight(text, rxs) {
        const s = String(text ?? '');
        if (!s || !rxs?.length) return esc(s);
        const ranges = [];
        rxs.forEach(r => { r.lastIndex = 0; let m, guard = 0; while ((m = r.exec(s)) && guard++ < 300) { if (!m[0].length) { r.lastIndex++; continue; } ranges.push([m.index, m.index + m[0].length]); } });
        if (!ranges.length) return esc(s);
        ranges.sort((a, b) => a[0] - b[0]);
        const merged = [];
        ranges.forEach(([a, b]) => { const last = merged[merged.length - 1]; if (last && a <= last[1]) last[1] = Math.max(last[1], b); else merged.push([a, b]); });
        let out = '', at = 0;
        merged.forEach(([a, b]) => { out += esc(s.slice(at, a)) + '<mark>' + esc(s.slice(a, b)) + '</mark>'; at = b; });
        return out + esc(s.slice(at));
    }

    /* ═════ le serveur ═════ */
    const api = (a, q) => A().api(a, q);
    const params = () => ({q: cur.q, o: JSON.stringify(cur.o)});
    let explainTimer = 0, searchTimer = 0;
    function scheduleExplain() { clearTimeout(explainTimer); explainTimer = setTimeout(explain, 220); }
    async function explain() {
        const seq = ++cur.eseq;
        let r; try { r = await api('tout_chercher_explain', params()); } catch (e) { return; }
        if (seq !== cur.eseq) return;
        cur.say = r; drawSay(r); drawChips(r.chips || []);
    }
    function scheduleSearch() { if (!cur.res) return; clearTimeout(searchTimer); searchTimer = setTimeout(() => run(), 400); }
    async function run(q, o) {
        if (q != null) cur.q = String(q);
        if (o) cur.o = {...blankO(), ...clone(o)};
        const root = page$(); if (!root) return;
        const input = root.querySelector('[data-tc-form] [name=q]'); if (input && input.value !== cur.q) input.value = cur.q;
        const box = root.querySelector('[data-tc-res]');
        const seq = ++cur.seq;
        box.hidden = false; box.innerHTML = UI().spinner ? UI().spinner(T('Recherche dans toute la base…')) : `<p>${esc(T('Recherche dans toute la base…'))}</p>`;
        let r;
        try { r = await api('tout_chercher', params()); } catch (e) { if (seq === cur.seq) { box.innerHTML = `<p class="tc-say is-error">${esc(e.message)}</p>`; } return; }
        if (seq !== cur.seq || !page$()) return;
        cur.say = r; drawSay(r); drawChips(r.chips || []);
        if (!r.ok) { cur.res = null; box.hidden = true; box.innerHTML = ''; return; }
        cur.res = r; cur.more.clear();
        drawResults();
    }

    /* ═════ l'écran ═════ */
    const page$ = () => document.querySelector('#workspace .tc-page');
    function helpHtml() {
        // [signe (le même dans toutes les langues), son nom, ce que ça trouve, exemple]
        const rows = [['', 'des mots séparés', 'tout ce qui contient tous ces mots, dans n’importe quel ordre', 'meunier Saint-Flour'],
            ['"…"', 'guillemets', 'l’expression exacte, mots collés dans cet ordre : « moulin de la Rive » ne trouve pas « la Rive du moulin »', '"moulin de la Rive"'],
            ['ET', '', 'les deux à la fois (c’est déjà le cas sans rien écrire)', 'MAZAUD ET Lacombe'],
            ['OU', '', 'l’un ou l’autre, ou les deux', 'meunier OU farinier'],
            ['-mot · SAUF', '', 'enlève ce qui contient ce mot', 'Durand -Paris'],
            ['*', '', 'n’importe quelle fin de mot', 'cordonn*'],
            ['( )', '', 'regroupe pour dire ce qui va ensemble', 'Valombre ET (1789 OU 1790)']];
        return `<h2>${esc(T('? Comment chercher'))}</h2><p class="tc-note">${esc(T('Clique un exemple : il se met dans la barre.'))}</p>
            <div class="tc-table-wrap"><table class="tc-table"><thead><tr><th>${esc(T('Ce que tu tapes'))}</th><th>${esc(T('Ce que ça trouve'))}</th><th>${esc(T('Exemple'))}</th></tr></thead><tbody>
            ${rows.map(([sign, name, what, ex]) => `<tr><td>${sign ? `<code>${esc(sign)}</code> ` : ''}${name ? esc(T(name)) : ''}</td><td>${esc(T(what))}</td><td><button type="button" class="tc-ex" data-tc-ex="${esc(ex)}">${esc(ex)}</button></td></tr>`).join('')}</tbody></table></div>
            <p class="tc-note">${esc(T('Les majuscules ne comptent pas. ET, OU et SAUF s’écrivent en entier ; « -mot » enlève un mot, -"…" une expression.'))}</p>`;
    }
    const opt = (v, l, sel) => `<option value="${esc(v)}"${String(v) === String(sel) ? ' selected' : ''}>${esc(l)}</option>`;
    function critHtml() {
        const o = cur.o, c = cur.choices || {}, ro = kiosk();
        const parts = PARTS.filter(([k]) => !(ro && (k === 'work' || k === 'succession')) && (!c.parts || c.parts.includes(k)));
        const w = o.who, radio = (v, l, extra = '') => `<label class="tc-radio"><input type="radio" name="tc_who" value="${v}"${w.mode === v ? ' checked' : ''}> ${esc(T(l))}${extra}</label>`;
        const branchOpts = [opt('', T('choisir…'), w.ref), ...(c.branches || []).map(b => opt(`b:${b.id}`, b.name, w.ref)), ...(c.surnames || []).map(n => opt(`s:${n}`, n, w.ref))].join('');
        const sel = (attr, list) => `<select ${attr} data-tc-who-id>${opt('0', T('choisir…'), w.id)}${(list || []).map(x => opt(x.id, x.name, w.id)).join('')}</select>`;
        const pk = (name, kind, value) => window.LCNDA_PICKER?.pickerField?.({name, kind, value: Number(value) || null, allowCreate: false}) || `<input name="${name}" value="${esc(value || '')}">`;
        const st = o.state, both = (k, a, b) => `<label><input type="checkbox" data-tc-state="${k}:with"${st[k] === 'with' ? ' checked' : ''}> ${esc(T(a))}</label><label><input type="checkbox" data-tc-state="${k}:without"${st[k] === 'without' ? ' checked' : ''}> ${esc(T(b))}</label>`;
        return `<h2>${esc(T('＋ Ajouter un critère'))}</h2><div class="tc-grid">
            <fieldset><legend>📂 ${esc(T('Où chercher'))}</legend>${parts.map(([k, l]) => `<label><input type="checkbox" data-tc-part="${k}"${o.parts.includes(k) ? ' checked' : ''}> ${esc(T(l))}</label>`).join('')}</fieldset>
            <fieldset data-tc-who><legend>👥 ${esc(T('Parmi quelles personnes'))}</legend>
                ${radio('all', 'Tout le monde')}
                ${radio('branch', 'Une branche :', ` <select data-tc-f="who.ref" aria-label="${esc(T('Branche'))}">${branchOpts}</select>`)}
                ${radio('asc', 'Ascendants de…')}${radio('desc', 'Descendants de…')}
                <div class="tc-sub">${pk('tc_who_person', 'person', w.id && (w.mode === 'asc' || w.mode === 'desc') ? w.id : '')}<label>${esc(T('Générations'))} <input type="number" min="1" max="40" data-tc-f="who.gens" value="${esc(w.gens || 30)}"></label></div>
                ${radio('label', 'Une étiquette :', ' ' + sel('data-tc-wk="label"', c.labels))}
                ${radio('list', 'Une liste :', ' ' + sel('data-tc-wk="list"', c.lists))}
                ${ro ? '' : radio('basket', 'Un panier :', ' ' + sel('data-tc-wk="basket"', c.baskets))}
                ${radio('sosa', 'Sosa de', ` <input type="number" min="1" data-tc-f="who.from" value="${esc(w.from || 1)}" aria-label="${esc(T('Sosa de'))}"> ${esc(T('à'))} <input type="number" min="1" data-tc-f="who.to" value="${esc(w.to || '')}" aria-label="${esc(T('Sosa jusqu’à'))}">`)}
            </fieldset>
            <fieldset><legend>📅 ${esc(T('Quand'))}</legend>
                <label>${esc(T('Années'))} <input type="number" data-tc-f="when.from" value="${esc(o.when.from)}" aria-label="${esc(T('De l’année'))}"> ${esc(T('à'))} <input type="number" data-tc-f="when.to" value="${esc(o.when.to)}" aria-label="${esc(T('À l’année'))}"></label>
                <label>${esc(T('Porte sur :'))} <select data-tc-f="when.on">${opt('event', T('la date de l’événement'), o.when.on)}${opt('added', T('la date d’ajout dans l’app'), o.when.on)}${opt('modified', T('la date de modification'), o.when.on)}</select></label>
                <label>${esc(T('Événement :'))} <select data-tc-f="when.type">${opt(0, T('tous'), o.when.type)}${(c.types || []).map(t => opt(t.id, T(t.label), o.when.type)).join('')}</select></label>
            </fieldset>
            <fieldset><legend>📍 ${esc(T('Où'))}</legend>
                <div class="tc-sub">${pk('tc_place', 'place', o.where.place_id)}</div>
                <label>${esc(T('Rayon'))} <input type="number" min="0" max="500" data-tc-f="where.km" value="${esc(o.where.km)}"> km</label>
                <label>${esc(T('ou commune / département / pays'))} <input type="text" data-tc-f="where.text" value="${esc(o.where.text)}" autocomplete="off"></label>
            </fieldset>
            <fieldset><legend>📄 ${esc(T('Documents'))}</legend>
                <label>${esc(T('Type :'))} <select data-tc-f="docs.kind">${opt('', T('tous'), o.docs.kind)}${opt('acte', T('acte'), o.docs.kind)}${opt('photo', T('photo'), o.docs.kind)}${opt('carte', T('carte postale'), o.docs.kind)}${opt('lettre', T('lettre'), o.docs.kind)}</select></label>
                <div class="tc-fmt"><span>${esc(T('Format :'))}</span>${[['image', 'image'], ['pdf', 'PDF'], ['audio', 'son'], ['video', 'vidéo']].map(([k, l]) => `<label><input type="checkbox" data-tc-fmt="${k}"${o.docs.fmt.includes(k) ? ' checked' : ''}> ${esc(T(l))}</label>`).join('')}</div>
                <label>${esc(T('Taille : plus de'))} <input type="number" min="0" step="0.1" data-tc-f="docs.mo" value="${esc(o.docs.mo)}"> ${esc(T('Mo'))}</label>
                <label>${esc(T('Dimensions : au moins'))} <input type="number" min="0" data-tc-f="docs.px" value="${esc(o.docs.px)}"> ${esc(T('px de large'))}</label>
            </fieldset>
            <fieldset><legend>✔ ${esc(T('État'))}</legend>${both('src', 'Avec une source', 'Sans source')}${both('txt', 'Avec du texte lu', 'Sans texte lu')}${both('photo', 'Avec une photo', 'Sans photo')}</fieldset>
        </div><p class="tc-note">${esc(T('Un critère ne s’applique qu’aux parties où il a un sens : les autres sont laissées de côté (c’est dit au-dessus des résultats).'))}</p>`;
    }
    /** le volet → cur.o */
    function readCrit(box) {
        const o = cur.o, num = v => (v === '' || v == null || Number.isNaN(Number(v)) ? '' : Number(v));
        o.parts = [...box.querySelectorAll('[data-tc-part]:checked')].map(x => x.dataset.tcPart);
        if (!o.parts.length) o.parts = ['persons'];
        const mode = box.querySelector('[name=tc_who]:checked')?.value || 'all';
        o.who.mode = mode;
        box.querySelectorAll('[data-tc-f]').forEach(el => { const [a, b] = el.dataset.tcF.split('.'); const v = el.value; o[a][b] = ['when.from', 'when.to', 'who.from', 'who.to', 'docs.mo', 'docs.px'].includes(el.dataset.tcF) ? num(v) : (['who.gens', 'when.type', 'where.km'].includes(el.dataset.tcF) ? Number(v) || 0 : v); });
        if (mode === 'asc' || mode === 'desc') o.who.id = Number(box.querySelector('[name=tc_who_person]')?.value) || 0;
        else if (['label', 'list', 'basket'].includes(mode)) o.who.id = Number(box.querySelector(`[data-tc-wk="${mode}"]`)?.value) || 0;
        else o.who.id = 0;
        o.where.place_id = Number(box.querySelector('[name=tc_place]')?.value) || 0;
        o.docs.fmt = [...box.querySelectorAll('[data-tc-fmt]:checked')].map(x => x.dataset.tcFmt);
        ['src', 'txt', 'photo'].forEach(k => { o.state[k] = box.querySelector(`[data-tc-state="${k}:with"]`)?.checked ? 'with' : (box.querySelector(`[data-tc-state="${k}:without"]`)?.checked ? 'without' : ''); });
    }
    function drawCrit() {
        const box = page$()?.querySelector('[data-tc-crit]'); if (!box) return;
        box.hidden = !cur.crit; box.innerHTML = cur.crit ? critHtml() : '';
        page$().querySelector('[data-tc-addcrit]')?.setAttribute('aria-expanded', String(cur.crit));
    }
    function drawSay(r) {
        const p = page$()?.querySelector('[data-tc-say]'); if (!p) return;
        p.classList.toggle('is-error', !!r && r.ok === false);
        p.textContent = r ? (r.ok === false ? `⚠️ ${r.problem}` : r.sentence || '') : '';
    }
    const CHIP_ICON = {parts: '📂', who: '👥', when: '📅', where: '📍', docs: '📄', state: '✔'};
    function drawChips(chips) {
        const box = page$()?.querySelector('[data-tc-chips]'); if (!box) return;
        box.innerHTML = `${chips.length ? `<span class="tc-note">${esc(T('Critères ajoutés :'))}</span>` : ''}${chips.map(c => `<span class="tc-chip" data-tc-chip="${esc(c.k)}">${CHIP_ICON[c.k] || '•'} ${esc(c.t)}<button type="button" class="tc-chip-x" data-tc-unchip="${esc(c.k)}" aria-label="${esc(T('Retirer ce critère : {x}', {x: c.t}))}">✕</button></span>`).join('')}
            <button type="button" class="tc-chip tc-chip-add" data-tc-addcrit aria-expanded="${cur.crit}">${esc(T('＋ Ajouter un critère'))}</button>`;
    }
    /** ✕ d'une étiquette : le critère revient à zéro, « ↶ Annuler » le remet */
    function unchip(k) {
        const before = clone(cur.o), b = blankO();
        if (k === 'parts') cur.o.parts = [...DEF_PARTS];
        else if (k === 'state') cur.o.state = b.state;
        else cur.o[k] = b[k];
        const after = clone(cur.o);
        const apply = o => { cur.o = clone(o); if (k === 'parts') savePrefs(); drawCrit(); scheduleExplain(); scheduleSearch(); };
        apply(after);
        A().undoToast?.(T('Critère retiré'), {undo: () => apply(before), redo: () => apply(after)});
    }

    /* ═════ les résultats ═════ */
    const LBL = {person: '👤', source: '📜', act: '📜', media: '🖼', investigation: '🕵️', sheet: '📒', place: '📍', atelier: '🧰', journal: '🗓', basket: '🧺', succ_act: '⚖️', succ_case: '⚖️', data: '🗂'};
    const yearOf = it => (it.y == null ? Infinity : Number(it.y));
    function sorted(items) {
        const a = [...items], byName = (x, y) => String(x.t).localeCompare(String(y.t), 'fr', {sensitivity: 'base'});
        if (cur.sort === 'date') return a.sort((x, y) => yearOf(x) - yearOf(y) || byName(x, y));
        if (cur.sort === 'name') return a.sort(byName);
        return a.sort((x, y) => (Number(y.r) || 0) - (Number(x.r) || 0) || byName(x, y));
    }
    function dataLabel(src) { const d = (ext.dataListsEngine?.list?.() || []).find(x => x.id === src); return d ? `${d.icon || '🗂'} ${T(d.label)}` : T('Données installées'); }
    function itemHtml(it, gi, rx) {
        const ppl = (it.p || []).map(p => `<button type="button" class="table-link" data-tc-person="${Number(p.id)}">${esc(p.n)}</button>`).join(', ');
        const lbl = it.k === 'data' ? dataLabel(it.src) : it.l;
        return `<li class="tc-it" data-tc-k="${esc(it.k)}">${lbl ? `<span class="tc-lbl">${esc(lbl)}</span>` : ''}<button type="button" class="tc-open" data-tc-open="${gi}">${highlight(it.t, rx)}</button>${it.s ? ` <span class="tc-sub">${highlight(it.s, rx)}</span>` : ''}${it.x ? `<span class="tc-x">— « ${highlight(it.x, rx)} »</span>` : ''}${ppl ? `<span class="tc-ppl">→ ${ppl}</span>` : ''}</li>`;
    }
    function drawResults() {
        const root = page$(), box = root?.querySelector('[data-tc-res]'), r = cur.res; if (!box || !r) return;
        const rx = regexes(r.terms), ro = kiosk();
        const total = (r.groups || []).reduce((n, g) => n + Number(g.n || 0), 0), more = (r.groups || []).some(g => g.more);
        const actions = [ro ? '' : `<button type="button" class="button secondary" data-tc-act="basket">🧺 ${esc(T('Tout mettre dans un panier'))}</button>`,
            ro ? '' : `<button type="button" class="button secondary" data-tc-act="list">📋 ${esc(T('Faire une liste'))}</button>`,
            ro ? '' : `<button type="button" class="button secondary" data-tc-act="save">💾 ${esc(T('Enregistrer cette recherche'))}</button>`,
            `<button type="button" class="button secondary" data-tc-act="export" data-rp-export>${esc(T('⤓ Exporter'))}</button>`].join('');
        const groups = (r.groups || []).map(g => {
            const open = !cur.closed.has(g.key), list = sorted(g.items || []), shown = cur.more.has(g.key) ? list : list.slice(0, SHOW);
            const rest = list.length - shown.length;
            return `<section class="tc-group" data-tc-group="${esc(g.key)}"><h3><button type="button" class="tc-toggle" data-tc-toggle="${esc(g.key)}" aria-expanded="${open}"><span class="tc-caret" aria-hidden="true">${open ? '▾' : '▸'}</span> ${esc(g.icon || '')} ${esc(g.label)} <span class="tc-count">(${nf(g.n)}${g.more ? '+' : ''})</span></button></h3>
                <div class="tc-body"${open ? '' : ' hidden'}><ul class="tc-list">${shown.map(it => itemHtml(it, `${g.key}:${(g.items || []).indexOf(it)}`, rx)).join('')}</ul>
                ${rest > 0 ? `<button type="button" class="button small secondary" data-tc-more="${esc(g.key)}">${esc(T('Voir les {n} autres', {n: nf(rest)}))}</button>` : ''}
                ${Number(g.n) > list.length ? `<p class="tc-note">${esc(T('Les {n} premiers seulement : ajoute un mot ou un critère pour voir les autres.', {n: nf(list.length)}))}</p>` : ''}</div></section>`;
        }).join('');
        box.hidden = false;
        box.innerHTML = `<div class="tc-res-head"><h2>${esc(T('Résultats : {n}', {n: nf(total) + (more ? '+' : '')}))}</h2><label class="tc-sortwrap">${esc(T('triés par :'))} <select data-tc-sort>${opt('rel', T('pertinence'), cur.sort)}${opt('date', T('date'), cur.sort)}${opt('name', T('nom'), cur.sort)}</select></label></div>
            <div class="tc-actions">${actions}</div>
            ${r.skipped?.length ? `<p class="tc-note">${esc(T('Laissé de côté (un critère ne s’y applique pas) : {x}', {x: r.skipped.join(', ')}))}</p>` : ''}
            ${r.kiosk ? `<p class="tc-note">${esc(T('Mode consultation : ni les personnes vivantes, ni ce qui est confidentiel.'))}</p>` : ''}
            ${groups || `<p class="tc-empty">${esc(T('Rien ne correspond. Essaie moins de mots, « Sons proches », ou retire un critère.'))}</p>`}`;
        const bar = ext.researchBar;
        if (bar?.bindExportPrint) bar.bindExportPrint(box, exportTable);
    }
    function allItems() { return (cur.res?.groups || []).flatMap(g => sorted(g.items || []).map(it => ({...it, g: g.label}))); }
    function exportTable() {
        const title = T('Tout chercher : {q}', {q: cur.q || T('critères')});
        return {title, head: [T('Partie'), T('Nom'), T('Détail'), T('Extrait'), T('Date')], rows: allItems().map(it => [it.g, it.t, [it.l, it.s].filter(Boolean).join(' · '), it.x || '', it.y ?? ''])};
    }
    function findItem(ref) { const [k, i] = String(ref).split(':'); return (cur.res?.groups || []).find(g => g.key === k)?.items?.[Number(i)] || null; }
    /** ouvrir l'écran d'un résultat */
    function openItem(it) {
        const app = A(), s = S(), id = Number(it.id) || 0;
        const go = (mod, set) => { Object.assign(s, set || {}); app.persistUiState?.(); app.setModule?.(mod); };
        const person = pid => { if (app.openPersonById) return app.openPersonById(pid); go('personnes', {currentPersonId: pid}); };
        switch (it.k) {
            case 'person': return person(id);
            case 'journal': return it.o?.person ? person(Number(it.o.person)) : null;
            case 'source': return go('listes', {listType: 'sources'});
            case 'act': if (ext.openActTranscriber) return ext.openActTranscriber({id}); return toast(T('L’Atelier de transcription n’est pas chargé.'), 'error');
            case 'media': if (ext.openDocMedia) return ext.openDocMedia(id); return app.openMedia?.(id);
            case 'investigation': return go('enquetes', {enquetesTab: 'enquetes', currentBattueId: 0, currentInvestigationId: id, investigationFolderId: 0});
            case 'sheet': return go('fiches', {ficheId: id});
            case 'place': return go('graphiques', {graphPlaceMonograph: {...(s.graphPlaceMonograph || {}), id, name: it.o?.name || it.t, county: it.o?.county || '', country: it.o?.country || ''}, graphMode: 'place_monograph'});
            case 'atelier': return go('enquetes', {enquetesTab: 'atelier', currentInvestigationId: 0, atelier: {...(s.atelier || {}), project: Number(it.o?.project) || 0, sel: [id]}});
            case 'basket': if (ext.connexions?.openBasketView) return ext.connexions.openBasketView(); return go('paniers');
            case 'succ_act': return ext.successions?.open?.(id);
            case 'succ_case': return ext.successoral?.openCase?.(id);
            case 'data': return ext.dataListsEngine?.open?.(it.src, {q: it.q || ''});
        }
        return null;
    }
    /** 🧺 tout dans un panier (le panier commun : ext.connexions.take) */
    async function toBasket(btn) {
        if (kiosk()) return;
        const cx = ext.connexions; if (!cx?.take) return toast(T('Le panier n’est pas chargé.'), 'error');
        const origin = {kind: 'research', label: `${T('Recherche')} · ${T('Tout chercher')} « ${cur.q} »`, url: ''};
        const KIND = {person: 'person', source: 'source', act: 'act', media: 'media', investigation: 'investigation', place: 'place'};
        const items = allItems().map(it => (KIND[it.k] ? {kind: KIND[it.k], ref_id: Number(it.id), title: it.t, value: [it.s, it.x].filter(Boolean).join(' — '), origin}
            : {kind: 'text', title: it.t, value: [it.g, it.s, it.x].filter(Boolean).join(' — '), origin}));
        if (!items.length) return toast(T('Rien à mettre.'));
        try { await cx.take(items, {anchor: btn, ask: 'multi'}); } catch (e) { toast(e.message, 'error'); }
    }
    /** 📋 faire une liste (Mes listes) : une ligne par résultat, avec son nom ; « ↶ Annuler » la supprime */
    async function toList() {
        if (kiosk()) return;
        const rows = allItems().map(it => [it.t, it.g, [it.l, it.s].filter(Boolean).join(' · '), it.y ?? '']);
        if (!rows.length) return toast(T('Rien à mettre.'));
        const name = await A().askText?.({title: T('📋 Faire une liste'), message: T('Une liste dans « Mes listes », avec une ligne par résultat.'), value: T('Recherche : {q}', {q: cur.q || T('critères')}).slice(0, 80), okLabel: T('Créer la liste')});
        if (!name || !String(name).trim()) return;
        let r; try { r = await A().api('tout_chercher_liste', {}, {method: 'POST', body: {name: String(name).trim(), description: cur.say?.sentence || '', rows}}); } catch (e) { return toast(e.message, 'error'); }
        let id = Number(r?.id || r?.result?.id) || 0;
        A().undoToast?.(T('📋 Liste « {n} » créée : {k} lignes', {n: r?.name || name, k: nf(r?.rows || rows.length)}), {
            undo: async () => { if (id) await A().api('delete_my_list', {}, {method: 'POST', body: {id}}); },
            redo: async () => { const x = await A().api('tout_chercher_liste', {}, {method: 'POST', body: {name: String(name).trim(), description: cur.say?.sentence || '', rows}}); id = Number(x?.id || x?.result?.id) || 0; },
        });
    }
    /* ═════ 💾 recherches enregistrées (genealogie-tout-chercher : suit la base et les « 💾 Réglages enregistrés ») ═════ */
    const savedList = () => (Array.isArray(readK().saved) ? readK().saved : []).filter(x => x && typeof x === 'object' && x.id);
    async function saveSearch() {
        if (kiosk()) return;
        const name = await A().askText?.({title: T('💾 Enregistrer cette recherche'), message: T('Elle restera dans « Mes recherches enregistrées », ici, et dans les « 💾 Réglages enregistrés ».'), value: (cur.q || T('Mes critères')).slice(0, 80), okLabel: T('Enregistrer')});
        if (!name || !String(name).trim()) return;
        const item = {id: `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, name: String(name).trim().slice(0, 80), q: cur.q, o: clone(cur.o), at: new Date().toISOString().slice(0, 10)};
        const add = () => { writeK(v => { v.saved = [...savedList().filter(x => x.id !== item.id), item]; }); drawSaved(); };
        const del = () => { writeK(v => { v.saved = savedList().filter(x => x.id !== item.id); }); drawSaved(); };
        add();
        A().undoToast?.(T('💾 Recherche « {n} » enregistrée', {n: item.name}), {undo: del, redo: add});
    }
    function drawSaved() {
        const box = page$()?.querySelector('[data-tc-saved]'); if (!box) return;
        const list = savedList(), ro = kiosk();
        if (!list.length) { box.innerHTML = ''; box.hidden = true; return; }
        box.hidden = false;
        box.innerHTML = `<details class="tc-box tc-saved"${cur.savedOpen === false ? '' : ' open'}><summary><b>💾 ${esc(T('Mes recherches enregistrées'))}</b> <span class="tc-count">(${nf(list.length)})</span></summary>
            <ul class="tc-saved-list">${list.map(s => `<li><button type="button" class="tc-open" data-tc-run="${esc(s.id)}">▶ ${esc(s.name)}</button>${s.q ? ` <code class="tc-q">${esc(s.q)}</code>` : ''}${ro ? '' : ` <button type="button" class="tc-chip-x" data-tc-del="${esc(s.id)}" aria-label="${esc(T('Supprimer « {n} »', {n: s.name}))}">✕</button>`}</li>`).join('')}</ul></details>`;
        box.querySelector('details')?.addEventListener('toggle', e => { cur.savedOpen = e.target.open; });
    }
    function delSaved(id) {
        const list = savedList(), s = list.find(x => x.id === id), at = list.indexOf(s); if (!s) return;
        writeK(v => { v.saved = list.filter(x => x.id !== id); }); drawSaved();
        A().undoToast?.(T('Recherche « {n} » supprimée', {n: s.name}), {undo: () => { const now = savedList(); now.splice(Math.min(at, now.length), 0, s); writeK(v => { v.saved = now; }); drawSaved(); },
            redo: () => { writeK(v => { v.saved = savedList().filter(x => x.id !== id); }); drawSaved(); }});
    }

    /* ═════ la page ═════ */
    async function loadChoices() {
        try { cur.choices = await api('tout_chercher_choices', {}); } catch (_) { cur.choices = {}; }
        if (cur.crit) drawCrit();
    }
    async function page(token = S().workspaceToken) {
        if (token !== S().workspaceToken || S().module !== 'recherche') return;
        const ws = document.querySelector('#workspace'); if (!ws) return;
        if (!cur.o) cur.o = initialO();
        const o = cur.o;
        const header = UI().pageHeader ? UI().pageHeader({where: T('Recherche'), icon: '🔎', title: T('Tout chercher'), help: esc(T('Une seule barre pour toute la base : personnes, sources, documents, enquêtes, fiches, lieux…'))}) : `<h1>🔎 ${esc(T('Tout chercher'))}</h1>`;
        ws.innerHTML = `<section class="page tc-page">${header}
            <div class="tc-box tc-top">
                <form class="tc-bar" data-tc-form role="search"><input name="q" type="search" value="${esc(cur.q)}" aria-label="${esc(T('Ce que tu cherches'))}" placeholder="${esc(T('"moulin de la Rive" ET (meunier OU farinier) -Paris'))}" autocomplete="off" spellcheck="false">
                    <button class="button" type="submit">${esc(T('Chercher'))}</button><button class="button secondary" type="button" data-tc-help aria-expanded="${cur.help}">${esc(T('? Comment chercher'))}</button></form>
                <p class="tc-say" data-tc-say aria-live="polite"></p>
                <div class="tc-chips" data-tc-chips></div>
                <div class="tc-opts"><label><input type="checkbox" data-tc-o="accents"${o.accents ? ' checked' : ''}> ${esc(T('Sans tenir compte des accents'))}</label>
                    <label><input type="checkbox" data-tc-o="phon"${o.phon ? ' checked' : ''}> ${esc(T('Sons proches (Mazaud ≈ Mazaut, Masaud)'))}</label>
                    <label><input type="checkbox" data-tc-o="word"${o.word ? ' checked' : ''}> ${esc(T('Mot entier seulement'))}</label></div>
            </div>
            <div class="tc-box tc-crit" data-tc-crit hidden></div>
            <div class="tc-box tc-help" data-tc-helpbox${cur.help ? '' : ' hidden'}>${cur.help ? helpHtml() : ''}</div>
            <div data-tc-saved hidden></div>
            <div class="tc-box tc-res" data-tc-res hidden></div></section>`;
        const root = page$();
        drawChips(cur.say?.chips || []); drawSay(cur.say); drawCrit(); drawSaved();
        if (cur.res) drawResults();
        const form = root.querySelector('[data-tc-form]'), input = form.q;
        form.addEventListener('submit', e => { e.preventDefault(); cur.q = input.value.trim(); run(); });
        input.addEventListener('input', () => { cur.q = input.value; scheduleExplain(); });
        root.addEventListener('change', e => {
            const t = e.target;
            if (t.matches('[data-tc-o]')) { cur.o[t.dataset.tcO] = t.checked ? 1 : 0; savePrefs(); scheduleExplain(); scheduleSearch(); return; }
            if (t.matches('[data-tc-sort]')) { cur.sort = t.value; savePrefs(); drawResults(); return; }
            const crit = t.closest('[data-tc-crit]');
            if (crit) {
                if (t.matches('[data-tc-state]') && t.checked) { const [k] = t.dataset.tcState.split(':'); crit.querySelectorAll(`[data-tc-state^="${k}:"]`).forEach(x => { if (x !== t) x.checked = false; }); }
                // choisir dans un menu d'une sorte de personnes : c'est cette sorte
                const wk = t.closest('[data-tc-who]');
                if (wk && !t.matches('[name=tc_who]')) {
                    const want = t.dataset.tcWk || (t.dataset.tcF === 'who.ref' ? 'branch' : (t.dataset.tcF === 'who.from' || t.dataset.tcF === 'who.to' ? 'sosa' : (t.name === 'tc_who_person' ? (cur.o.who.mode === 'desc' ? 'desc' : 'asc') : '')));
                    const r = want && crit.querySelector(`[name=tc_who][value="${want}"]`); if (r) r.checked = true;
                }
                readCrit(crit); if (t.matches('[data-tc-part]')) savePrefs(); scheduleExplain(); scheduleSearch();
            }
        });
        root.addEventListener('input', e => { const crit = e.target.closest('[data-tc-crit]'); if (crit && e.target.matches('input[type=text], input[type=number]')) { readCrit(crit); scheduleExplain(); } });
        root.addEventListener('click', e => {
            const t = e.target.closest('button, [data-tc-ex]'); if (!t || !root.contains(t)) return;
            if (t.matches('[data-tc-help]')) { cur.help = !cur.help; const h = root.querySelector('[data-tc-helpbox]'); h.hidden = !cur.help; h.innerHTML = cur.help ? helpHtml() : ''; t.setAttribute('aria-expanded', String(cur.help)); return; }
            if (t.matches('[data-tc-ex]')) { input.value = cur.q = t.dataset.tcEx; input.focus(); run(); return; }
            if (t.matches('[data-tc-addcrit]')) { cur.crit = !cur.crit; drawCrit(); t.setAttribute('aria-expanded', String(cur.crit)); if (cur.crit) root.querySelector('[data-tc-crit]')?.scrollIntoView({block: 'nearest', behavior: 'smooth'}); return; }
            if (t.matches('[data-tc-unchip]')) { unchip(t.dataset.tcUnchip); return; }
            if (t.matches('[data-tc-toggle]')) { const k = t.dataset.tcToggle; if (cur.closed.has(k)) cur.closed.delete(k); else cur.closed.add(k); drawResults(); root.querySelector(`[data-tc-toggle="${k}"]`)?.focus(); return; }
            if (t.matches('[data-tc-more]')) { cur.more.add(t.dataset.tcMore); drawResults(); return; }
            if (t.matches('[data-tc-open]')) { const it = findItem(t.dataset.tcOpen); if (it) openItem(it); return; }
            if (t.matches('[data-tc-person]')) { openItem({k: 'person', id: Number(t.dataset.tcPerson)}); return; }
            if (t.matches('[data-tc-act="basket"]')) { toBasket(t); return; }
            if (t.matches('[data-tc-act="list"]')) { toList(); return; }
            if (t.matches('[data-tc-act="save"]')) { saveSearch(); return; }
            if (t.matches('[data-tc-act="export"]') && !ext.researchBar?.bindExportPrint) { const tb = exportTable(); ext.researchBar?.csvDownload?.('tout-chercher.csv', [tb.head, ...tb.rows]); return; }
            if (t.matches('[data-tc-run]')) { const s = savedList().find(x => x.id === t.dataset.tcRun); if (s) { cur.o = {...blankO(), ...clone(s.o || {})}; drawCrit(); run(s.q || '', null); scheduleExplain(); } return; }
            if (t.matches('[data-tc-del]')) { delSaved(t.dataset.tcDel); return; }
        });
        if (!cur.choices) loadChoices();
        scheduleExplain();
        if (!cur.res) input.focus();
    }
    ext.toutChercher = {page, run, highlight: (text, terms) => highlight(text, regexes(terms)), state: () => cur};
})();
