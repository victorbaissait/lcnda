/**
 * ✨ Trésors — lot 28 (groupe C, des jeux), avec les aides des lots 21 (ext.L21), 26 (ext.L26) et 27 (ext.L27b) ; rien ne part sur Internet.
 * Ici : 🔎 L'apprenti archiviste (un acte de la famille écrit à l'ancienne, d'après les fiches : trouver le nom, la date, le lieu),
 * 🗝️ Le message chiffré de la famille (trois codes simples dont la clé est un ancêtre : la grille des prénoms, le décalage de son année,
 * l'alphabet de son nom ; coder, décoder, imprimer), 🏁 La course des générations (un plateau sur la frise des années, un dé, des
 * questions tirées de l'arbre), 🗳️ Le sondage de la famille (des votes pour rire, puis l'affiche des résultats ; gardé sur cet ordinateur),
 * 🎟️ Le passeport de la cousinade (le livret à tampons, la planche de tampons, le diplôme), 🤝 Le parrainage de recherche (chaque cousin
 * adopte un ancêtre à documenter : la fiche mission, et le suivi de ce qui a été trouvé depuis).
 * Règles : ni vivants ni fiches confidentielles dans ce qui vient de l'arbre (H.safe, H.play dans les jeux) ; les prénoms tapés (équipes,
 * réponses du sondage, cousins parrains) restent sur cet ordinateur et ne se montrent pas en consultation ; réglages sous
 * « genealogie-tresors-lot28c » (dans les réglages enregistrés), les prénoms tapés sous « genealogie-tresors-lot28c-donnees » (cet ordinateur seulement) ; couleurs : UI.colorField ; consultation : lecture seule.
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const F = ext.tresorFeatures = ext.tresorFeatures || [];
    ext.tresorRelated = ext.tresorRelated || {};
    const H = () => ext.L21, X = ext.L26, Y = ext.L27b, A = () => window.LCNDA_APP;
    if (!X || !Y) return;
    const {i18n, esc, N} = X;
    const yearNow = () => new Date().getFullYear();
    const undoToast = (msg, undo) => { if (A().undoToast) A().undoToast(msg, {undo}); else A().toast(msg); };
    const shuffle = (arr, rnd = Math.random) => arr.map(v => [rnd(), v]).sort((a, b) => a[0] - b[0]).map(v => v[1]);
    const first = p => String(p?.first || '').split(/[\s-]/)[0] || '';

    /* ═════════ Les aides communes (ext.L28c) ═════════ */
    const STYLE = `.h-l28c-act{border:2px solid var(--ink,#111);background:#f6ecd2;color:#2b1d0a;padding:16px;font-family:Georgia,serif;font-size:17px;line-height:1.7;min-width:0;overflow-wrap:anywhere;margin:0 0 14px;box-shadow:var(--shadow-small,4px 4px 0 #2a7de1)}
.h-l28c-act.is-old{font-family:'Segoe Script','Brush Script MT','URW Chancery L','Apple Chancery',cursive;font-size:19px;letter-spacing:.01em}
.h-l28c-act mark{background:transparent;color:inherit}.h-l28c-act mark.is-hint{background:#ffe27a;color:#111;outline:2px solid #111}
.h-l28c-qs{display:grid;gap:10px;margin:0 0 12px}
.h-l28c-qs>label{display:grid;gap:5px;min-width:0}
.h-l28c-qs input{max-width:100%;min-width:0}
.h-l28c-qs .is-ok input{border-color:#1e8449;background:#d6f5d6;color:#111}.h-l28c-qs .is-no input{border-color:#c0392b;background:#ffd7d2;color:#111}
.h-l28c-acts{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 12px}
.h-l28c-code{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:20px;line-height:1.6;border:2px solid var(--ink,#111);background:var(--card-bg,#fff);padding:12px;margin:0 0 12px;overflow-wrap:anywhere;white-space:pre-wrap;min-width:0}
.h-l28c-grid{border-collapse:collapse;margin:0 0 12px;font-family:ui-monospace,Menlo,Consolas,monospace;max-width:100%}
.h-l28c-grid td,.h-l28c-grid th{border:2px solid var(--ink,#111);padding:2px 6px;text-align:center;min-width:1.6em}
.h-l28c-scroll{overflow-x:auto;max-width:100%;margin:0 0 12px}
.h-l28c-board{border:2px solid var(--ink,#111);background:#fff;box-shadow:var(--shadow-small,4px 4px 0 #2a7de1);margin:0 0 12px;min-width:0}
.h-l28c-board svg{display:block;width:100%;height:auto}
.h-l28c-die{font-size:44px;line-height:1;min-width:1.2em;display:inline-block;text-align:center}
.h-l28c-turn{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:0 0 12px}
.h-l28c-team{display:inline-block;width:14px;height:14px;border:2px solid #111;vertical-align:middle;margin-right:4px}
.h-l28c-vote{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}
.h-l28c-vote .button{white-space:normal;min-width:0;max-width:100%}
.h-l28c-bar{height:10px;background:var(--blue,#2a7de1);border:1px solid #111;margin:2px 0 6px}
.h-l28c-chips{display:flex;flex-wrap:wrap;gap:4px;margin:4px 0}
.h-l28c-chip{display:inline-block;border:1px solid var(--ink,#111);padding:0 6px;font-size:12px;background:#fff3c4;color:#111}
.h-l28c-chip.is-done{background:#d6f5d6;text-decoration:line-through}
:root[data-theme="dark"] .h-l28c-act{background:#2a2418;color:#f3e7c9}:root[data-theme="dark"] .h-l28c-board{background:#1d1d1d}
:root[data-theme="dark"] .h-l28c-chip{background:#4a3c00;color:#fff}:root[data-theme="dark"] .h-l28c-chip.is-done{background:#1e5b2a;color:#fff}`;
    const css = () => { Y.css(); H().injectCss(); if (document.getElementById('h-l28c-css')) return; const st = document.createElement('style'); st.id = 'h-l28c-css'; st.textContent = STYLE; document.head.appendChild(st); };
    const C = ext.L28c = {css, i18n, esc, N};
    const ro = () => X.ro();
    /** les réglages et les données de chaque trésor : un seul réglage gardé (« genealogie-tresors-lot28c », dans les réglages enregistrés) */
    const P_KEY = 'genealogie-tresors-lot28c';
    C.pref = k => { try { const o = JSON.parse(localStorage.getItem(P_KEY) || '{}'); return (o && typeof o[k] === 'object' && o[k]) || {}; } catch (_) { return {}; } };
    C.setPref = (k, v) => { try { const o = JSON.parse(localStorage.getItem(P_KEY) || '{}') || {}; o[k] = v; localStorage.setItem(P_KEY, JSON.stringify(o)); } catch (_) {} };
    /** les données tapées (réponses du sondage, cousins parrains) : sur cet ordinateur seulement, jamais dans les réglages par défaut du site */
    const D_KEY = 'genealogie-tresors-lot28c-donnees';
    C.data = k => { try { const o = JSON.parse(localStorage.getItem(D_KEY) || '{}'); return (o && typeof o[k] === 'object' && o[k]) || {}; } catch (_) { return {}; } };
    C.setData = (k, v) => { try { const o = JSON.parse(localStorage.getItem(D_KEY) || '{}') || {}; o[k] = v; localStorage.setItem(D_KEY, JSON.stringify(o)); } catch (_) {} };
    C.colorSlot = (name, label, def) => `<div class="h-l24-colf"><span class="pk-lab">${esc(label)}</span><span data-l28c-color="${esc(name)}" data-def="${esc(def)}"></span></div>`;
    C.color = (form, name, def) => X.color(form, name, def);
    /** pose les couleurs (UI.colorField), remet les réglages gardés et les garde à chaque changement (jamais les champs data-nosave) */
    C.setup = (form, key) => {
        const saved = C.pref(key), U = window.LCNDA_UI, colors = new Set(), keep = el => el.name && !el.hasAttribute('data-nosave') && !el.closest('.pk') && !['file', 'submit', 'button', 'hidden'].includes(el.type);
        form.querySelectorAll('[data-l28c-color]').forEach(sl => { const n = sl.dataset.l28cColor; colors.add(n); const v = /^#[0-9a-f]{6}$/i.test(saved[n] || '') ? saved[n] : sl.dataset.def;
            if (U?.colorField) sl.replaceWith(U.colorField({name: n, value: v, compact: true})); else sl.outerHTML = `<input type="color" name="${esc(n)}" value="${esc(v)}">`; });
        Object.entries(saved).forEach(([n, v]) => {
            const sg = form.querySelector(`[data-seg="${n}"]`); if (sg) { if ([...sg.querySelectorAll('[data-v]')].some(b => b.dataset.v === String(v))) sg.querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === String(v)))); return; }
            const el = form.elements[n]; if (!el || el instanceof RadioNodeList || !keep(el) || colors.has(n)) return;
            if (el.type === 'checkbox') el.checked = !!v; else if (el.tagName === 'SELECT') { if ([...el.options].some(o => o.value === String(v))) el.value = String(v); } else el.value = String(v ?? '');
        });
        const save = () => { const o = {}; [...form.elements].forEach(el => { if (keep(el) || (colors.has(el.name) && el.name)) o[el.name] = el.type === 'checkbox' ? el.checked : el.value; });
            form.querySelectorAll('[data-seg]').forEach(sg => { o[sg.dataset.seg] = sg.querySelector('[aria-pressed="true"]')?.dataset.v ?? ''; }); C.setPref(key, o); };
        form.addEventListener('change', save); form.addEventListener('click', e => { if (e.target.closest('[data-seg] [data-v]')) setTimeout(save, 0); });
        form.addEventListener('input', () => { clearTimeout(form._l28c); form._l28c = setTimeout(save, 400); });
        return saved;
    };
    /** une page de création (aperçu des pages, 🖨, ⤓ SVG / PNG) dont les réglages sont gardés sous la clé du trésor */
    C.creation = (host, T, key, o) => { css(); host.classList.add('h-l24'); const c = H().creation(host, T, o); C.setup(c.form, key); return c; }; // le 1er dessin (H.creation) vient après : les réglages gardés sont déjà remis
    /** un texte qui ne garde que les lettres A–Z (sans accents), pour les codes */
    C.letters = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/Œ/g, 'OE').replace(/Æ/g, 'AE');
    /** les mots d'une réponse : trouvés si l'un d'eux est dans ce qu'on a tapé */
    C.match = (typed, words) => { const t = H().fold(typed); return t.length >= 2 && words.map(w => H().fold(w)).filter(w => w.length >= 2).some(w => t.includes(w)); };

    /* ═════════ 🔎 10. L'apprenti archiviste ═════════ */
    const U20 = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize'];
    const TENS = {2: 'vingt', 3: 'trente', 4: 'quarante', 5: 'cinquante', 6: 'soixante'};
    /** un nombre de 0 à 99 écrit en toutes lettres, à la française */
    C.n99 = n => { if (n < 17) return U20[n]; if (n < 20) return 'dix-' + U20[n - 10]; const t = Math.floor(n / 10), u = n % 10;
        if (t === 7) return n === 71 ? 'soixante et onze' : 'soixante-' + C.n99(n - 60);
        if (t === 8) return u ? 'quatre-vingt-' + U20[u] : 'quatre-vingts';
        if (t === 9) return 'quatre-vingt-' + C.n99(n - 80);
        return TENS[t] + (!u ? '' : u === 1 ? ' et un' : '-' + U20[u]); };
    C.n999 = n => { const h = Math.floor(n / 100), r = n % 100; if (!h) return C.n99(n); return `${h === 1 ? 'cent' : U20[h] + ' cent' + (r ? '' : 's')}${r ? ' ' + C.n99(r) : ''}`; };
    /** l'année comme dans les actes : « mil huit cent quatre-vingt-dix » */
    C.yearWords = y => (y < 2000 ? `mil${y > 1000 ? ' ' + C.n999(y - 1000) : ''}` : `deux mille${y > 2000 ? ' ' + C.n999(y - 2000) : ''}`);
    const fr = () => (window.LCNDA_I18N?.lang || 'fr') === 'fr';
    /** un modèle traduit « … {x} … » rempli avec des morceaux : texte, ou {k, t} (une réponse à trouver) → [morceaux] */
    const fill = (tmpl, vars) => String(tmpl).split(/\{(\w+)\}/).map((s, i) => (i % 2 ? vars[s] ?? '' : s)).filter(s => s !== '');
    /** les actes que l'arbre permet d'écrire : naissances, mariages, décès (fiches montrables dans un jeu seulement) */
    C.acts = (T, tr) => { const out = [], ok = p => H().play(p), pl = id => T.place(tr, id);
        tr.people.filter(p => ok(p) && p.by && p.bplace && pl(p.bplace) && first(p)).forEach(p => { const par = [p.father, p.mother].map(id => tr.byId.get(id)).filter(ok); if (par.length) out.push({kind: 'BIRT', p, y: p.by, d: p.bd, place: pl(p.bplace), par}); });
        tr.families.filter(f => f.my && f.mplace && pl(f.mplace)).forEach(f => { const a = tr.byId.get(f.a), b = tr.byId.get(f.b); if (ok(a) && ok(b)) out.push({kind: 'MARR', p: a, q: b, y: f.my, d: f.md, place: pl(f.mplace)}); });
        tr.people.filter(p => ok(p) && p.dy && p.dplace && pl(p.dplace) && p.by).forEach(p => { const age = T.ageAt(p, p.dd, p.dy); if (age != null && age >= 0) out.push({kind: 'DEAT', p, y: p.dy, d: p.dd, place: pl(p.dplace), age}); });
        return out.sort((a, b) => a.y - b.y || a.p.id - b.p.id); };
    /** l'acte écrit à la manière d'autrefois → {parts, qs:[{k, label, ok(v), answer}]} ; old : l'année et le jour en toutes lettres */
    C.actText = (T, tr, a, old) => {
        const words = old && fr(), md = a.d ? a.d.split('-').map(Number) : null;
        const day = md ? (words ? `${md[2] === 1 ? 'premier' : C.n99(md[2])} ${T.MONTHS[md[1] - 1]}` : T.dayMonth(md[1], md[2])) : i18n('[jour effacé par le temps]');
        const yearTxt = words ? C.yearWords(a.y) : String(a.y), names = list => T.and(list.map(p => T.name(p)));
        const parents = p => { const l = [p.father, p.mother].map(id => tr.byId.get(id)).filter(q => H().play(q)); return l.length ? names(l) : i18n('parents non nommés'); };
        const base = {year: {k: 'year', t: yearTxt}, day, place: {k: 'place', t: a.place}};
        const qYear = {k: 'year', label: i18n('En quelle année ?'), ok: v => Number(String(v).trim()) === a.y, answer: String(a.y)};
        const qPlace = {k: 'place', label: i18n('Dans quel lieu ?'), ok: v => H().fold(v).length >= 3 && H().fold(a.place).includes(H().fold(v).trim()), answer: a.place};
        const toks = p => [first(p), p.last].filter(Boolean);
        if (a.kind === 'BIRT') {
            const tm = T.g(a.p, 'L’an {year}, le {day}, devant nous, officier de l’état civil de la commune de {place}, a été présenté un enfant du sexe masculin, fils de {parents}, auquel on a donné le prénom de {first}.', 'L’an {year}, le {day}, devant nous, officier de l’état civil de la commune de {place}, a été présentée une enfant du sexe féminin, fille de {parents}, à laquelle on a donné le prénom de {first}.');
            return {parts: fill(tm, {...base, parents: {k: 'other', t: names(a.par)}, first: {k: 'name', t: a.p.first}}),
                qs: [{k: 'name', label: i18n('Quel prénom a reçu l’enfant ?'), ok: v => C.match(v, [first(a.p)]), answer: a.p.first}, qYear, qPlace,
                    {k: 'other', label: i18n('Qui sont les parents ? (un nom suffit)'), ok: v => C.match(v, a.par.flatMap(toks)), answer: names(a.par)}]};
        }
        if (a.kind === 'MARR') {
            const tm = i18n('L’an {year}, le {day}, en la maison commune de {place}, ont comparu {a}, enfant de {pa}, et {b}, enfant de {pb}, lesquels ont déclaré vouloir se prendre pour époux ; et nous les avons déclarés unis par le mariage.');
            return {parts: fill(tm, {...base, a: {k: 'name', t: T.name(a.p)}, b: {k: 'name', t: T.name(a.q)}, pa: parents(a.p), pb: parents(a.q)}),
                qs: [{k: 'name', label: i18n('Qui se marie ? (un des deux noms suffit)'), ok: v => C.match(v, [...toks(a.p), ...toks(a.q)]), answer: names([a.p, a.q])}, qYear, qPlace]};
        }
        const tm = T.g(a.p, 'L’an {year}, le {day}, sont comparus deux voisins, lesquels nous ont déclaré que {name}, âgé de {age} ans, fils de {parents}, est décédé en son domicile de {place}.', 'L’an {year}, le {day}, sont comparus deux voisins, lesquels nous ont déclaré que {name}, âgée de {age} ans, fille de {parents}, est décédée en son domicile de {place}.');
        return {parts: fill(tm, {...base, name: {k: 'name', t: T.name(a.p)}, age: {k: 'other', t: words ? C.n99(Math.min(99, a.age)) : String(a.age)}, parents: parents(a.p)}),
            qs: [{k: 'name', label: i18n('Qui est décédé ?'), ok: v => C.match(v, toks(a.p)), answer: T.name(a.p)}, qYear, qPlace,
                {k: 'other', label: i18n('Quel âge avait cette personne ? (en chiffres)'), ok: v => Number(String(v).trim()) === a.age, answer: String(a.age)}]};
    };
    const KIND_LABEL = {BIRT: N('Acte de naissance'), MARR: N('Acte de mariage'), DEAT: N('Acte de décès')};
    async function renderArchivist(host, T) {
        css(); host.classList.add('h-l24'); const tr = await T.tree(), all = C.acts(T, tr);
        if (!all.length) { host.innerHTML = T.empty(i18n('Il faut au moins une naissance, un mariage ou un décès avec sa date et son lieu, chez un ancêtre disparu.'), {icon: '🔎'}); return; }
        host.innerHTML = `<p class="h-l21-note">${esc(i18n('Un acte de la famille, écrit à la manière des registres d’autrefois d’après ce que disent les fiches. Lis-le comme un archiviste : trouve le nom, l’année, le lieu, puis vérifie.'))}</p>
            <form class="h-l21-panel h-l21-form h-tr-noprint" data-ar-form data-lc-nosubmit><div><span class="pk-lab">${esc(i18n('Le niveau'))}</span>${H().seg('lvl', [['facile', i18n('🌱 Facile (dates en chiffres)')], ['ancien', i18n('📜 À l’ancienne (en toutes lettres)')]], 'facile')}</div>
                <div><span class="pk-lab">${esc(i18n('Les actes'))}</span>${H().seg('kind', [['tout', i18n('Tous')], ['BIRT', i18n('Naissances')], ['MARR', i18n('Mariages')], ['DEAT', i18n('Décès')]], 'tout')}</div></form>
            <div data-ar-out></div>`;
        const form = host.querySelector('[data-ar-form]'), out = host.querySelector('[data-ar-out]'); C.setup(form, 'apprenti-archiviste'); let n = Math.floor(Math.random() * all.length), cur = null;
        const list = () => { const k = H().segVal(form, 'kind'); const l = all.filter(a => k === 'tout' || a.kind === k); return l.length ? l : all; };
        const draw = () => { const l = list(), a = l[((n % l.length) + l.length) % l.length], old = H().segVal(form, 'lvl') === 'ancien'; cur = {a, ...C.actText(T, tr, a, old)}; C.cur = cur;
            out.innerHTML = `<h3 style="margin:0 0 6px">${esc(i18n(KIND_LABEL[a.kind]))}</h3><div class="h-l28c-act${old ? ' is-old' : ''}" data-ar-act>${cur.parts.map(s => (typeof s === 'string' ? esc(s) : `<mark data-ar-k="${s.k}">${esc(s.t)}</mark>`)).join('')}</div>
                <div class="h-l28c-acts h-tr-noprint"><button type="button" class="button secondary" data-ar-say>${esc(i18n('🔊 Lire l’acte à voix haute'))}</button><button type="button" class="button secondary" data-ar-next>${esc(i18n('🔀 Un autre acte'))}</button></div>
                <form class="h-l21-panel h-l28c-qs" data-ar-qs data-lc-nosubmit>${cur.qs.map((q, i) => `<label data-ar-q="${i}">${esc(q.label)}<input name="q${i}" autocomplete="off" data-nosave></label>`).join('')}
                <div class="h-l28c-acts"><button type="submit" class="button" data-ar-check>${esc(i18n('✔ Vérifier'))}</button><button type="button" class="button secondary" data-ar-hint>${esc(i18n('💡 Un indice'))}</button><button type="button" class="button secondary" data-ar-show>${esc(i18n('👁 Montrer les réponses'))}</button></div>
                <p data-ar-score aria-live="polite"></p></form>`; };
        form.addEventListener('click', e => { const b = e.target.closest('[data-seg] [data-v]'); if (!b) return; b.parentElement.querySelectorAll('[data-v]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); draw(); });
        out.addEventListener('submit', e => { if (!e.target.matches('[data-ar-qs]')) return; let good = 0;
            cur.qs.forEach((q, i) => { const lab = out.querySelector(`[data-ar-q="${i}"]`), v = lab.querySelector('input').value, ok = !!v.trim() && q.ok(v); good += ok ? 1 : 0; lab.classList.toggle('is-ok', ok); lab.classList.toggle('is-no', !ok); });
            out.querySelector('[data-ar-score]').textContent = good === cur.qs.length ? i18n('🎉 Bravo, apprenti archiviste : tout est juste ({n} sur {total}) !', {n: String(good), total: String(cur.qs.length)}) : i18n('{n} bonnes réponses sur {total}. Relis l’acte, ou demande un indice.', {n: String(good), total: String(cur.qs.length)}); });
        out.addEventListener('click', e => {
            if (e.target.closest('[data-ar-next]')) { n++; draw(); return; }
            if (e.target.closest('[data-ar-say]')) { T.hush(); T.say(cur.parts.map(s => (typeof s === 'string' ? s : s.t)).join('')); return; }
            if (e.target.closest('[data-ar-hint]')) { const i = cur.qs.findIndex((q, j) => !out.querySelector(`[data-ar-q="${j}"]`).classList.contains('is-ok')); const q = cur.qs[i < 0 ? 0 : i];
                out.querySelectorAll(`[data-ar-k="${q.k}"]`).forEach(m => m.classList.add('is-hint')); T.toast(i18n('Regarde le passage surligné dans l’acte.')); return; }
            if (e.target.closest('[data-ar-show]')) cur.qs.forEach((q, i) => { out.querySelector(`[data-ar-q="${i}"] input`).value = q.answer; });
        });
        const pages = () => { const t = cur.parts.map(s => (typeof s === 'string' ? s : s.t)).join(''); return [...Y.textPages(i18n('L’apprenti archiviste'), [{t: 'h', s: i18n(KIND_LABEL[cur.a.kind])}, {t: 'big', s: t},
            ...cur.qs.flatMap(q => [{t: 'q', s: q.label}, {t: 'a', s: '______________________________________'}])], {sub: i18n('Lis l’acte et réponds aux questions')}),
            ...Y.textPages(i18n('Les réponses'), cur.qs.map(q => ({t: 'p', s: `${q.label} → ${q.answer}`})))]; };
        T.actions(host, {print: {attrs: 'data-l21-print', title: i18n('L’acte et ses questions, puis les réponses (aperçu, ⤓ PDF)'), run: () => H().print(i18n('L’apprenti archiviste'), pages())}});
        draw();
    }
    F.push({key: 'apprenti-archiviste', group: 'jouer', icon: '🔎', title: 'L’apprenti archiviste', desc: 'Un vieil acte de la famille, écrit à l’ancienne d’après les fiches : trouve le nom, l’année et le lieu, avec des indices et la lecture à voix haute.', render: renderArchivist});
    ext.tresorRelated['apprenti-archiviste'] = [[i18n('📜 Les vieux mots des actes'), () => ext.tresors.open('vieux-mots')]];

    /* ═════════ 🗝️ 11. Le message chiffré de la famille ═════════ */
    const AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    /** l'alphabet secret : les lettres de la clé (sans doublon), puis les autres */
    C.keyAlphabet = key => [...new Set([...C.letters(key).replace(/[^A-Z]/g, ''), ...AZ])].join('');
    /** la grille 5 × 5 des prénoms (I et J dans la même case) : les lettres de la clé d'abord */
    C.square = key => [...new Set([...C.letters(key).replace(/J/g, 'I').replace(/[^A-Z]/g, ''), ...AZ.replace('J', '')])].join('');
    /** le décalage tiré d'une année (1890 → 1 + 8 + 9 + 0 = 18) : entre 1 et 25 */
    C.shiftOf = y => (String(y || 0).split('').reduce((s, d) => s + Number(d), 0) % 25) + 1;
    /** coder un message → [{c: morceau codé, l: la lettre claire}] (les espaces et la ponctuation restent) */
    C.encode = (text, code, key, shift) => { const sub = C.keyAlphabet(key), sq = C.square(key);
        return [...C.letters(text)].map(ch => { if (!/[A-Z]/.test(ch)) return {c: ch, l: ch, sep: true};
            if (code === 'grille') { const i = sq.indexOf(ch === 'J' ? 'I' : ch); return {c: `${Math.floor(i / 5) + 1}${(i % 5) + 1}`, l: ch}; }
            if (code === 'decalage') return {c: AZ[(AZ.indexOf(ch) + shift) % 26], l: ch};
            return {c: sub[AZ.indexOf(ch)], l: ch}; }); };
    C.decode = (text, code, key, shift) => { const sub = C.keyAlphabet(key), sq = C.square(key), s = C.letters(text);
        if (code === 'grille') return s.replace(/([1-5])([1-5])\s?/g, (m, r, c) => sq[(r - 1) * 5 + (c - 1)]);
        return [...s].map(ch => { if (!/[A-Z]/.test(ch)) return ch; return code === 'decalage' ? AZ[(AZ.indexOf(ch) - shift + 26) % 26] : AZ[sub.indexOf(ch)]; }).join(''); };
    const CODE_HELP = {grille: N('Chaque lettre devient deux chiffres : sa ligne, puis sa colonne dans la grille des prénoms.'), decalage: N('Chaque lettre avance dans l’alphabet d’autant de rangs que la somme des chiffres de l’année de naissance de l’ancêtre.'), alphabet: N('L’alphabet secret commence par les lettres du nom de l’ancêtre : chaque lettre est remplacée par celle du dessous.')};
    async function renderCipher(host, T) {
        css(); const tr = await T.tree(), anc = tr.people.filter(p => H().play(p) && first(p) && p.by).sort((a, b) => a.by - b.by);
        if (!anc.length) { host.innerHTML = T.empty(i18n('Il faut au moins un ancêtre disparu avec son prénom et son année de naissance.'), {icon: '🗝️'}); return; }
        const st = H().startSafe(T, tr), def = anc.find(p => st && T.ancestors(tr, st.id, 3).some(a => a.id === p.id)) || anc[0];
        C.creation(host, T, 'message-chiffre', {one: true,
            intro: `<p class="h-l21-note">${esc(i18n('Écris un message, choisis un code et l’ancêtre qui sert de clé : la feuille à imprimer donne le message codé et un indice pour trouver la clé dans l’arbre. Le message n’est gardé nulle part.'))}</p>`,
            controls: `<div><span class="pk-lab">${esc(i18n('Je veux'))}</span>${H().seg('mode', [['coder', i18n('🔒 Coder')], ['decoder', i18n('🔓 Décoder')]], 'coder')}</div>
                <label style="flex:1 1 260px">${esc(i18n('Le message'))}<textarea name="msg" rows="3" maxlength="400" data-nosave>${esc(i18n('Rendez-vous sous le grand tilleul à midi'))}</textarea></label>
                <div><span class="pk-lab">${esc(i18n('Le code'))}</span>${H().seg('code', [['grille', i18n('▦ La grille des prénoms')], ['decalage', i18n('🔢 Le décalage de l’année')], ['alphabet', i18n('🔤 L’alphabet du nom')]], 'grille')}</div>
                <label>${esc(i18n('L’ancêtre qui sert de clé'))}<select name="who">${H().personOptions(T, anc, def.id)}</select></label>
                <label class="checkbox-line"><input type="checkbox" name="grid" checked> ${esc(i18n('Imprimer la grille (sinon, l’indice seulement)'))}</label>${C.colorSlot('ink', i18n('La couleur'), '#7d3c98')}`,
            draw: form => { const e = form.elements, p = tr.byId.get(Number(e.who.value)) || def, code = H().segVal(form, 'code') || 'grille', mode = H().segVal(form, 'mode') || 'coder', ink = C.color(form, 'ink', '#7d3c98');
                const key = code === 'alphabet' ? `${p.last || ''}${first(p)}` : String(p.first || ''), shift = C.shiftOf(p.by), x = H().x;
                const clue = code === 'decalage' ? i18n('Indice : la clé est l’année de naissance de l’ancêtre né(e) à {place}, dont le prénom commence par {ini}.', {place: T.place(tr, p.bplace) || '?', ini: first(p)[0] || '?'}) : code === 'alphabet' ? i18n('Indice : la clé est le nom puis le prénom de l’ancêtre né(e) en {year}.', {year: String(p.by)}) : i18n('Indice : la clé est le prénom de l’ancêtre né(e) en {year}.', {year: String(p.by)});
                const enc = C.encode(e.msg.value, code, key, shift), coded = mode === 'decoder' ? C.decode(e.msg.value, code, key, shift) : enc.map(u => u.c).join(code === 'grille' ? ' ' : '').replace(/ {2,}/g, ' / ');
                C.last = {coded, key, shift, code, mode, enc};
                let s = `<text x="105" y="24" text-anchor="middle" font-size="9" font-weight="700" fill="${ink}">${x(mode === 'decoder' ? i18n('Le message décodé') : i18n('Message secret de la famille'))}</text>`;
                s += H().lines(20, 36, H().wrap(i18n(CODE_HELP[code]), 92), 3.6, 1.35, 'fill="#333"');
                let y = 52; const cells = mode === 'decoder' ? [] : enc.slice(0, 160), cw = code === 'grille' ? 12 : 9;
                if (mode === 'decoder') { s += H().lines(20, y, H().wrap(coded, 46), 7, 1.4, 'font-family="Courier New,monospace" font-weight="700"'); y += Math.ceil(coded.length / 46) * 10 + 8; }
                else { let cx = 20; cells.forEach(u => { if (u.sep) { cx += u.c === ' ' ? 6 : 0; if (u.c !== ' ') { s += `<text x="${cx + 2}" y="${y}" font-size="6">${x(u.c)}</text>`; cx += 5; } if (cx > 180) { cx = 20; y += 22; } return; }
                    if (cx + cw > 192) { cx = 20; y += 22; }
                    s += `<text x="${cx + cw / 2}" y="${y}" text-anchor="middle" font-size="6" font-family="Courier New,monospace" font-weight="700" fill="${ink}">${x(u.c)}</text><rect x="${cx + 1}" y="${y + 3}" width="${cw - 2}" height="9" fill="none" stroke="#111" stroke-width="0.3"/>`; cx += cw; }); y += 26; }
                s += H().lines(20, y, H().wrap(clue, 80), 4.4, 1.35, 'font-style="italic"'); y += 14;
                if (e.grid.checked || mode === 'decoder') {
                    if (code === 'grille') { const sq = C.square(key); for (let r = 0; r < 6; r++) for (let c = 0; c < 6; c++) { const gx = 60 + c * 15, gy = y + r * 12, head = !r || !c, t = !r && !c ? '' : !r ? String(c) : !c ? String(r) : (sq[(r - 1) * 5 + (c - 1)] === 'I' ? 'I/J' : sq[(r - 1) * 5 + (c - 1)]);
                        s += `<rect x="${gx}" y="${gy}" width="15" height="12" fill="${head ? '#eee' : '#fff'}" stroke="#111" stroke-width="0.4"/><text x="${gx + 7.5}" y="${gy + 8}" text-anchor="middle" font-size="5" font-weight="${head ? 700 : 400}">${x(t)}</text>`; } y += 80; }
                    else { const sub = code === 'decalage' ? AZ.slice(shift) + AZ.slice(0, shift) : C.keyAlphabet(key); [AZ, sub].forEach((row, r) => [...row].forEach((ch, i) => { s += `<rect x="${14 + i * 7}" y="${y + r * 9}" width="7" height="9" fill="${r ? '#fff' : '#eee'}" stroke="#111" stroke-width="0.3"/><text x="${17.5 + i * 7}" y="${y + r * 9 + 6.4}" text-anchor="middle" font-size="4.6" font-family="Courier New,monospace">${ch}</text>`; })); y += 26; }
                }
                const page = H().a4(s), html = `<div class="h-l28c-code" data-mc-out>${esc(coded)}</div><p class="h-l21-note" data-mc-clue>${esc(clue)}</p>`;
                return {title: i18n('Message secret de la famille'), name: 'message-secret', pages: [page], printPages: [page, ...(mode === 'coder' ? Y.textPages(i18n('La solution'), [{t: 'p', s: C.letters(e.msg.value)}]) : [])], html}; },
            after: (r, out) => out.insertAdjacentHTML('afterbegin', r.html)});
    }
    F.push({key: 'message-chiffre', group: 'jouer', icon: '🗝️', title: 'Le message chiffré de la famille', desc: 'Coder et décoder un message avec une clé tirée de l’arbre : la grille des prénoms, le décalage d’une année de naissance ou l’alphabet d’un nom. La feuille s’imprime avec un indice.', render: renderCipher});
    ext.tresorRelated['message-chiffre'] = [[i18n('🔐 La boîte à secrets'), () => ext.tresors.open('boite-secrets')]];

    /* ═════════ 🏁 12. La course des générations ═════════ */
    const TEAM_COLORS = ['#c0392b', '#1f4e9a', '#1e8449', '#b9770e'];
    const DIE = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
    /** les questions tirées de l'arbre (fiches montrables dans un jeu) : {y, q, a, opts} */
    C.questions = (T, tr, rnd = Math.random) => { const ppl = tr.people.filter(p => H().play(p) && p.by), out = [];
        const places = [...new Set(ppl.map(p => T.place(tr, p.bplace)).filter(Boolean))], jobs = [...new Set(ppl.map(p => p.occ).filter(Boolean))];
        // deux autres réponses au hasard ; une grande réserve (des milliers de noms ou de lieux) n'est pas mélangée en entier à chaque question
        const BIG = 400, men = ppl.filter(q => q.gender === 'male'), menNames = men.length > BIG ? men.map(q => T.name(q)) : null;
        const opts = (a, pool, not) => { if (pool.length > BIG) { const two = new Set(); for (let k = 0; k < 60 && two.size < 2; k++) { const v = pool[Math.floor(rnd() * pool.length)]; if (v && v !== a && v !== not) two.add(v); } return two.size ? shuffle([a, ...two], rnd) : null; }
            const o = shuffle([...new Set(pool.filter(v => v !== a))], rnd).slice(0, 2); return o.length ? shuffle([a, ...o], rnd) : null; };
        ppl.forEach(p => { const name = T.name(p);
            const ys = opts(String(p.by), [String(p.by + 3 + Math.floor(rnd() * 12)), String(p.by - 3 - Math.floor(rnd() * 12)), String(p.by + 20 + Math.floor(rnd() * 10))]);
            out.push({y: p.by, q: T.g(p, 'En quelle année est né {name} ?', 'En quelle année est née {name} ?', {name}), a: String(p.by), opts: ys});
            const pl = T.place(tr, p.bplace), po = pl && opts(pl, places); if (po) out.push({y: p.by, q: T.g(p, 'Où est né {name} ?', 'Où est née {name} ?', {name}), a: pl, opts: po});
            const jo = p.occ && opts(p.occ, jobs); if (jo) out.push({y: p.by + 25, q: i18n('Quel était le métier de {name} ?', {name}), a: p.occ, opts: jo});
            const f = tr.byId.get(p.father), fo = f && H().play(f) && opts(T.name(f), menNames || men.filter(q => q.id !== p.id).map(q => T.name(q)), name); if (fo) out.push({y: p.by, q: i18n('Qui est le père de {name} ?', {name}), a: T.name(f), opts: fo});
        });
        return out.filter(q => q.opts && q.opts.length >= 2); };
    /** les cases du plateau : une par décennie (ou par 20 ans quand la frise est longue), de la plus vieille naissance à aujourd'hui */
    C.board = (T, tr, qs) => { const ys = tr.people.filter(p => H().play(p) && p.by).map(p => p.by); if (!ys.length) return []; const y0 = Math.floor(Math.min(...ys) / 10) * 10, now = yearNow();
        const step = (now - y0) / 10 > 36 ? 20 : 10, out = [{y: y0, label: SENS('Départ', 'start'), start: true}];
        for (let y = y0; y <= now; y += step) out.push({y, label: String(y), q: qs.some(q => q.y >= y && q.y < y + step)});
        out.push({y: now, label: i18n('Aujourd’hui'), end: true}); return out; };
    C.boardSvg = (cells, teams, pos, cols = 8, ink = '#1f2a44') => { const cw = 36, ch = 28, rows = Math.ceil(cells.length / cols), W = cols * cw + 8, Hh = rows * ch + 8, x = H().x; let s = '';
        const xy = i => { const r = Math.floor(i / cols), c = r % 2 ? cols - 1 - (i % cols) : i % cols; return [4 + c * cw, 4 + r * ch]; };
        cells.forEach((c, i) => { const [cx, cy] = xy(i); s += `<rect x="${cx}" y="${cy}" width="${cw}" height="${ch}" fill="${c.start || c.end ? '#ffe27a' : c.q ? '#e8f1fc' : '#fff'}" stroke="#111" stroke-width="1"/><text x="${cx + cw / 2}" y="${cy + 10}" text-anchor="middle" font-size="7" font-weight="700" fill="${ink}">${x(c.label)}</text>${c.q ? `<text x="${cx + cw / 2}" y="${cy + 22}" text-anchor="middle" font-size="9">?</text>` : ''}`; });
        teams.forEach((t, k) => { const [cx, cy] = xy(Math.min(pos[k] || 0, cells.length - 1)); s += `<circle cx="${cx + 7 + k * 7}" cy="${cy + ch - 6}" r="3.4" fill="${TEAM_COLORS[k]}" stroke="#111" stroke-width="0.8"/>`; });
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${Hh}" font-family="Georgia,serif" role="img">${s}</svg>`; };
    async function renderRace(host, T) {
        css(); host.classList.add('h-l24'); const tr = await T.tree(), qs = C.questions(T, tr), cells = C.board(T, tr, qs);
        if (cells.length < 4 || !qs.length) { host.innerHTML = T.empty(i18n('Il faut quelques ancêtres disparus avec leur année de naissance.'), {icon: '🏁'}); return; }
        host.innerHTML = `<p class="h-l21-note">${esc(i18n('Le plateau suit la frise des années de la famille. Lance le dé et avance ; sur une case « ? », réponds à la question : juste, tu avances encore de 2 cases ; faux, tu recules d’une case. La première équipe arrivée à aujourd’hui a gagné.'))}</p>
            <form class="h-l21-panel h-l21-form h-tr-noprint" data-cg-form data-lc-nosubmit><label>${esc(i18n('Nombre d’équipes'))}<input type="number" name="n" min="2" max="4" value="2" style="width:5em"></label>
                ${[0, 1, 2, 3].map(k => `<label data-cg-tn="${k}"><span><span class="h-l28c-team" style="background:${TEAM_COLORS[k]}"></span>${esc(i18n('Équipe {n}', {n: String(k + 1)}))}</span><input name="t${k}" maxlength="24" data-nosave placeholder="${esc(i18n('Équipe {n}', {n: String(k + 1)}))}"></label>`).join('')}
                <button type="button" class="button secondary" data-cg-new>${esc(i18n('↺ Nouvelle partie'))}</button></form>
            <div class="h-l28c-board" data-cg-board></div><div class="h-l28c-turn" data-cg-turn></div><div data-cg-q></div>`;
        const form = host.querySelector('[data-cg-form]'); C.setup(form, 'course-generations');
        const g = C.race = {pos: [], turn: 0, q: null, done: false};
        const nTeams = () => Math.max(2, Math.min(4, Number(form.elements.n.value) || 2)), team = k => form.elements['t' + k].value.trim() || i18n('Équipe {n}', {n: String(k + 1)});
        const last = cells.length - 1, ask = i => { const c = cells[i], step = cells[2] ? cells[2].y - cells[1].y : 10, l = qs.filter(q => q.y >= c.y && q.y < c.y + step); const pool = l.length ? l : qs; return pool[Math.floor(Math.random() * pool.length)]; };
        const draw = () => { const n = nTeams(); form.querySelectorAll('[data-cg-tn]').forEach(l => { l.style.display = Number(l.dataset.cgTn) >= n ? 'none' : ''; });
            host.querySelector('[data-cg-board]').innerHTML = C.boardSvg(cells, Array.from({length: n}), g.pos);
            host.querySelector('[data-cg-turn]').innerHTML = g.done ? `<b data-cg-win>${esc(i18n('🏆 {team} a gagné la course des générations !', {team: team(g.winner)}))}</b>`
                : `<span><span class="h-l28c-team" style="background:${TEAM_COLORS[g.turn]}"></span><b>${esc(i18n('Au tour de {team}', {team: team(g.turn)}))}</b> · ${esc(i18n('case : {label}', {label: cells[g.pos[g.turn] || 0].label}))}</span><span class="h-l28c-die" data-cg-die aria-live="polite">${g.die ? DIE[g.die - 1] : '🎲'}</span>${g.q ? '' : `<button type="button" class="button" data-cg-roll>${esc(i18n('🎲 Lancer le dé'))}</button>`}`;
            const qh = host.querySelector('[data-cg-q]'); qh.innerHTML = g.q ? `<div class="h-l21-panel"><p><b>❓ ${esc(g.q.q)}</b></p><div class="h-l27b-choices">${g.q.opts.map((o, i) => `<button type="button" class="button secondary" data-cg-opt="${i}">${esc(o)}</button>`).join('')}</div></div>` : ''; };
        const reset = () => { g.pos = Array(nTeams()).fill(0); g.turn = 0; g.q = null; g.done = false; g.die = 0; draw(); };
        const next = () => { if (g.pos[g.turn] >= last) { g.done = true; g.winner = g.turn; } else g.turn = (g.turn + 1) % nTeams(); g.q = null; draw(); };
        form.addEventListener('change', e => { if (e.target.name === 'n') reset(); else draw(); });
        form.addEventListener('input', e => { if (/^t\d$/.test(e.target.name)) draw(); });
        host.addEventListener('click', e => {
            if (e.target.closest('[data-cg-new]')) { reset(); return; }
            if (e.target.closest('[data-cg-roll]') && !g.done) { g.die = 1 + Math.floor(Math.random() * 6); g.pos[g.turn] = Math.min(last, (g.pos[g.turn] || 0) + g.die);
                if (cells[g.pos[g.turn]].q) { g.q = ask(g.pos[g.turn]); draw(); } else next(); return; }
            const o = e.target.closest('[data-cg-opt]'); if (o && g.q) { const ok = g.q.opts[Number(o.dataset.cgOpt)] === g.q.a;
                T.toast(ok ? i18n('✔ Juste ! Avance encore de 2 cases.') : i18n('✗ Raté : la réponse était « {a} ». Recule d’une case.', {a: g.q.a}), ok ? 'success' : 'error');
                g.pos[g.turn] = Math.max(0, Math.min(last, g.pos[g.turn] + (ok ? 2 : -1))); next(); }
        });
        const cards = () => { const x = H().x, l = shuffle(qs).slice(0, 24), out = []; for (let i = 0; i < l.length; i += 12) { let s = '';
            l.slice(i, i + 12).forEach((q, k) => { const cx = 8 + (k % 3) * 65, cy = 10 + Math.floor(k / 3) * 70; s += `<rect x="${cx}" y="${cy}" width="62" height="66" fill="#fff" stroke="#111" stroke-width="0.5" stroke-dasharray="2 1"/><text x="${cx + 31}" y="${cy + 9}" text-anchor="middle" font-size="6" font-weight="700">?</text>`;
                s += H().lines(cx + 4, cy + 16, H().wrap(q.q, 30).slice(0, 4), 3.4, 1.3, 'font-weight="700"'); q.opts.forEach((o, j) => { s += `<text x="${cx + 4}" y="${cy + 36 + j * 6}" font-size="3.3">${x(`${'ABC'[j]}. ${H().wrap(o, 30)[0]}`)}</text>`; });
                s += `<text x="${cx + 4}" y="${cy + 62}" font-size="2.6" fill="#555">${x(i18n('Réponse : {a}', {a: q.a}))}</text>`; }); out.push(H().a4(s)); } return out; };
        const boardPage = () => H().a4(`<text x="148.5" y="14" text-anchor="middle" font-size="8" font-weight="700">${H().x(i18n('La course des générations'))}</text>${C.boardSvg(cells, [], []).replace('<svg ', '<svg x="14" y="20" width="269" height="180" ')}`, true);
        T.actions(host, {print: [{label: i18n('Le plateau (A4 paysage)'), run: () => H().print(i18n('La course des générations'), [boardPage()], true)}, {label: i18n('Les cartes questions'), run: () => H().print(i18n('Les cartes questions'), cards())}]});
        reset();
    }
    F.push({key: 'course-generations', group: 'jouer', icon: '🏁', title: 'La course des générations', desc: 'Un jeu de plateau sur la frise des années de la famille : un dé, des équipes, et des questions tirées de l’arbre sur les cases « ? ». Le plateau et les cartes s’impriment.', render: renderRace});
    ext.tresorRelated['course-generations'] = [[i18n('🪿 Le jeu de l’oie à imprimer'), () => ext.tresors.open('oie-imprimable')]];

    /* ═════════ 🗳️ 19. Le sondage de la famille ═════════ */
    const POLL = [[N('Qui raconte les meilleures histoires ?'), []], [N('Le meilleur plat de la famille ?'), [N('Le gratin'), N('La tarte aux pommes'), N('Le pot-au-feu')]], [N('Qui arrive toujours en retard ?'), []],
        [N('Qui ronfle le plus fort ?'), []], [N('La meilleure saison pour se retrouver ?'), [N('Le printemps'), N('L’été'), N('L’automne'), N('L’hiver')]], [N('Le meilleur jeu pour la veillée ?'), [N('Les cartes'), N('Les devinettes'), N('Les chansons')]]];
    C.poll = () => { const d = C.data('sondage'); if (Array.isArray(d.qs)) return d; return {qs: POLL.map(([q, o], i) => ({id: i + 1, q: i18n(q), opts: o.map(t => ({t: i18n(t), n: 0}))}))}; };
    C.pollSvg = (d, {title, ink, blank = false}) => { const x = H().x, pages = []; for (let i = 0; i < Math.max(1, d.qs.length); i += 6) { let s = `<rect x="8" y="8" width="194" height="281" fill="none" stroke="${ink}" stroke-width="1.4"/><text x="105" y="26" text-anchor="middle" font-size="10" font-weight="800" fill="${ink}">${x(title)}</text>`;
        d.qs.slice(i, i + 6).forEach((q, k) => { const y = 40 + k * 42, tot = q.opts.reduce((a, o) => a + o.n, 0), sorted = q.opts.slice().sort((a, b) => b.n - a.n), best = sorted[0];
            s += `<text x="16" y="${y}" font-size="5" font-weight="700">${x(H().wrap(q.q, 70)[0])}</text>`;
            if (blank) { (q.opts.length ? q.opts : [{t: ''}, {t: ''}, {t: ''}]).slice(0, 5).forEach((o, j) => { s += `<rect x="18" y="${y + 4 + j * 6}" width="4" height="4" fill="none" stroke="#111" stroke-width="0.4"/><text x="25" y="${y + 7.4 + j * 6}" font-size="3.8">${x(o.t || '________________________')}</text>`; }); return; }
            s += best && best.n ? `<text x="16" y="${y + 9}" font-size="6.4" font-weight="800" fill="${ink}">${x(i18n('🏆 {answer} ({n} voix)', {answer: best.t, n: String(best.n)}))}</text>` : `<text x="16" y="${y + 9}" font-size="4" fill="#555">${x(i18n('Pas encore de voix'))}</text>`;
            sorted.slice(0, 4).forEach((o, j) => { const w = tot ? 110 * o.n / tot : 0; s += `<text x="16" y="${y + 16 + j * 6}" font-size="3.6">${x(H().wrap(o.t, 30)[0])}</text><rect x="70" y="${y + 13 + j * 6}" width="${H().r(Math.max(0.5, w))}" height="4" fill="${ink}" opacity="${j ? 0.45 : 0.9}"/><text x="${H().r(73 + w)}" y="${y + 16.4 + j * 6}" font-size="3.4">${o.n}</text>`; }); });
        pages.push(H().a4(s)); } return pages; };
    async function renderPoll(host, T) {
        css(); host.classList.add('h-l24'); const tr = await T.tree(), sur = X.surname(T, tr), isRo = ro();
        let d = C.poll(); const save = () => C.setData('sondage', d);
        host.innerHTML = `<p class="h-l21-note">${esc(i18n('Des questions pour rire, des voix à donner d’un clic, et l’affiche des résultats à la fin de la journée. Tout reste sur cet ordinateur.'))}</p>
            ${isRo ? `<p class="h-l21-warn">${esc(i18n('En consultation, le sondage ne se modifie pas et ses réponses ne se montrent pas : seul le bulletin vide s’imprime.'))}</p>` : ''}
            <form class="h-l21-panel h-l21-form h-tr-noprint" data-sd-pf data-lc-nosubmit><label style="flex:1 1 240px">${esc(i18n('Le titre de l’affiche'))}<input name="title" maxlength="80" value="${esc(i18n('Le grand sondage de la famille {name}', {name: sur}).trim())}"></label>${C.colorSlot('ink', i18n('La couleur'), '#c0392b')}</form>
            <div class="h-l26-cards" data-sd-list></div>
            ${isRo ? '' : `<form class="h-l21-panel h-l26-row h-tr-noprint" data-sd-newq data-lc-nosubmit><label style="flex:1 1 260px">${esc(i18n('Une nouvelle question'))}<input name="q" maxlength="120" placeholder="${esc(i18n('Qui fait les meilleures crêpes ?'))}"></label><button type="submit" class="button">${esc(i18n('＋ Ajouter la question'))}</button></form>`}`;
        const pf = host.querySelector('[data-sd-pf]'); C.setup(pf, 'sondage-famille');
        const draw = () => { host.querySelector('[data-sd-list]').innerHTML = d.qs.map(q => { const tot = q.opts.reduce((a, o) => a + o.n, 0);
            return `<article class="h-l26-card" data-sd-q="${q.id}"><h4>${esc(q.q)}</h4>${isRo ? '' : `<div class="h-l28c-vote">${q.opts.map((o, i) => `<button type="button" class="button secondary" data-sd-vote="${i}">${esc(o.t)} <b>${o.n}</b></button>`).join('')}</div>
                ${q.opts.map(o => `<div class="h-l28c-bar" style="width:${tot ? Math.round(100 * o.n / tot) : 0}%" title="${esc(o.t)}"></div>`).join('')}
                <div class="h-l26-row" style="margin:8px 0 0"><label style="flex:1 1 150px">${esc(i18n('Une réponse de plus'))}<input data-sd-new maxlength="60"></label><button type="button" class="button small" data-sd-add>${esc(i18n('＋ Ajouter'))}</button><button type="button" class="button small secondary" data-sd-del>${esc(i18n('✕ Retirer la question'))}</button></div>`}</article>`; }).join('')
            || T.empty(i18n('Aucune question : ajoute la première.'), {icon: '🗳️'}); };
        const qOf = el => d.qs.find(q => q.id === Number(el.closest('[data-sd-q]')?.dataset.sdQ));
        const L = host.querySelector('[data-sd-list]');
        L.addEventListener('click', e => { if (isRo) return; const q = qOf(e.target); if (!q) return;
            const v = e.target.closest('[data-sd-vote]'); if (v) { const o = q.opts[Number(v.dataset.sdVote)]; o.n++; save(); draw(); undoToast(i18n('Une voix pour « {answer} ».', {answer: o.t}), () => { o.n = Math.max(0, o.n - 1); save(); draw(); }); return; }
            if (e.target.closest('[data-sd-add]')) { const inp = e.target.closest('[data-sd-q]').querySelector('[data-sd-new]'), t = inp.value.trim(); if (!t) return T.fail(inp, i18n('Écris la réponse.')); if (!q.opts.some(o => H().fold(o.t) === H().fold(t))) q.opts.push({t, n: 0}); save(); draw(); return; }
            if (e.target.closest('[data-sd-del]')) { const before = JSON.stringify(d); d.qs = d.qs.filter(x => x !== q); save(); draw(); undoToast(i18n('« {title} » retiré.', {title: q.q}), () => { d = JSON.parse(before); save(); draw(); }); } });
        L.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('[data-sd-new]')) { e.preventDefault(); e.target.closest('[data-sd-q]').querySelector('[data-sd-add]').click(); } });
        host.querySelector('[data-sd-newq]')?.addEventListener('submit', e => { const inp = e.target.elements.q, t = inp.value.trim(); if (!t) return T.fail(inp, i18n('Écris la question.')); d.qs.push({id: Math.max(0, ...d.qs.map(q => q.id)) + 1, q: t, opts: []}); inp.value = ''; save(); draw(); });
        const title = () => pf.elements.title.value.trim() || i18n('Le grand sondage de la famille {name}', {name: sur}).trim(), ink = () => C.color(pf, 'ink', '#c0392b');
        const poster = () => C.pollSvg(d, {title: title(), ink: ink()}), ballot = () => C.pollSvg({qs: d.qs.map(q => ({...q, opts: isRo ? [] : q.opts}))}, {title: title(), ink: ink(), blank: true});
        T.actions(host, {print: [...(isRo ? [] : [{label: i18n('L’affiche des résultats'), run: () => H().print(title(), poster())}]), {label: i18n('Le bulletin de vote à remplir'), run: () => H().print(title(), ballot())}],
            exports: isRo ? [] : [{icon: '🖼', label: i18n('L’affiche (PNG)'), name: 'sondage-famille.png', make: async () => T.svgPng(poster()[0], 2400)}],
            more: isRo ? [] : [{label: i18n('🗑 Remettre les voix à zéro'), attrs: 'data-sd-reset', run: () => { const before = JSON.stringify(d); d.qs.forEach(q => q.opts.forEach(o => { o.n = 0; })); save(); draw(); undoToast(i18n('Les voix sont remises à zéro.'), () => { d = JSON.parse(before); save(); draw(); }); }}]});
        draw();
    }
    F.push({key: 'sondage-famille', group: 'jouer', icon: '🗳️', title: 'Le sondage de la famille', desc: 'Des questions pour rire (qui raconte les meilleures histoires ? le meilleur plat ?), des voix d’un clic, et l’affiche des résultats. Tout reste sur cet ordinateur.', render: renderPoll});
    ext.tresorRelated['sondage-famille'] = [[i18n('🏅 Les trophées rigolos de la cousinade'), () => ext.tresors.open('trophees')]];

    /* ═════════ 🎟️ 20. Le passeport de la cousinade ═════════ */
    const STAMPS = [N('🎲 Le grand jeu de la famille'), N('📸 La photo de groupe'), N('🌳 Trouver sa place sur le grand arbre'), N('🤝 Rencontrer un cousin d’une autre branche'), N('🍰 Le goûter de la cousinade'), N('🎤 Raconter un souvenir'), N('🧩 Le quiz de la famille'), N('🗺️ Le village des ancêtres sur la carte')];
    const BR_COLORS = ['#2a7de1', '#c0392b', '#1e8449', '#b9770e', '#7d3c98', '#117a65'];
    /** les branches : un enfant (montrable) du couple choisi chacune ; une branche dont la tête n'est pas montrable garde un numéro */
    C.branches = (T, tr, f) => (f ? f.children.map(id => tr.byId.get(id)).filter(Boolean).map((c, i) => ({label: H().safe(c) && first(c) ? i18n('Branche {name}', {name: first(c)}) : i18n('Branche {n}', {n: String(i + 1)}), color: BR_COLORS[i % BR_COLORS.length]})) : []);
    async function renderPassport(host, T) {
        css(); const tr = await T.tree(), sur = X.surname(T, tr), lab = f => [f.a, f.b].map(id => tr.byId.get(id)).filter(p => H().safe(p)).map(p => T.name(p)).join(' & ');
        const fams = tr.families.filter(f => f.children.length >= 2 && lab(f)).sort((a, b) => (a.my || 9999) - (b.my || 9999));
        const c = C.creation(host, T, 'passeport-cousinade', {
            intro: `<p class="h-l21-note">${esc(i18n('Un petit livret par cousin : la couverture, la page d’identité à remplir, un tampon par activité de la journée et les rencontres. Imprime aussi la planche de tampons (à découper, ou modèle pour un tampon) et le diplôme du grand voyageur.'))}</p>`,
            controls: `<div><span class="pk-lab">${esc(i18n('Imprimer'))}</span>${H().seg('what', [['livret', i18n('🎟️ Le passeport')], ['tampons', i18n('⭕ Les tampons')], ['diplome', i18n('🎓 Le diplôme')]], 'livret')}</div>
                <label style="flex:1 1 220px">${esc(i18n('Le nom de la fête'))}<input name="title" maxlength="60" value="${esc(i18n('La cousinade {name}', {name: sur}).trim())}"></label><label>${esc(i18n('L’année'))}<input type="number" name="year" min="1900" max="2200" value="${yearNow()}" style="width:6em"></label>
                ${fams.length ? `<label>${esc(i18n('Les branches : les enfants de'))}<select name="fam"><option value="">${esc(i18n('Sans branches'))}</option>${fams.map(f => `<option value="${f.id}">${esc(lab(f))}</option>`).join('')}</select></label>` : ''}
                <label style="flex:1 1 100%">${esc(i18n('Les activités (une par ligne)'))}<textarea name="acts" rows="5" maxlength="900">${esc(STAMPS.map(s => i18n(s)).join('\n'))}</textarea></label>${C.colorSlot('ink', i18n('La couleur'), '#1f4e9a')}`,
            draw: form => { const e = form.elements, ink = C.color(form, 'ink', '#1f4e9a'), x = H().x, what = H().segVal(form, 'what') || 'livret', title = e.title.value.trim() || i18n('La cousinade'), year = String(e.year.value || yearNow());
                const acts = e.acts.value.split('\n').map(s => s.trim()).filter(Boolean).slice(0, 24), br = C.branches(T, tr, tr.families.find(f => f.id === Number(e.fam?.value)));
                if (!acts.length) return {pages: []};
                const stamp = (cx, cy, r, t, col) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${col}" stroke-width="1.2"/><circle cx="${cx}" cy="${cy}" r="${r - 2.2}" fill="none" stroke="${col}" stroke-width="0.4" stroke-dasharray="1.2 0.8"/>${H().lines(cx, cy - 3, H().wrap(t, 16).slice(0, 4), r / 5.2, 1.2, `text-anchor="middle" fill="${col}" font-weight="700"`)}`;
                if (what === 'tampons') { const pages = []; for (let i = 0; i < acts.length; i += 12) { let s = ''; acts.slice(i, i + 12).forEach((a, k) => { const cx = 40 + (k % 3) * 65, cy = 40 + Math.floor(k / 3) * 68, col = BR_COLORS[(i + k) % BR_COLORS.length];
                    s += stamp(cx, cy, 27, a, ink) + `<text x="${cx}" y="${cy - 17}" text-anchor="middle" font-size="3.4" fill="${col}" font-weight="700">${x(title)}</text><text x="${cx}" y="${cy + 21}" text-anchor="middle" font-size="3.6" fill="${col}">${x(year)}</text>`; }); pages.push(H().a4(s)); }
                    return {title, name: 'tampons-cousinade', pages}; }
                if (what === 'diplome') { const s = `<rect x="10" y="10" width="277" height="190" fill="none" stroke="${ink}" stroke-width="2"/><rect x="15" y="15" width="267" height="180" fill="none" stroke="${ink}" stroke-width="0.6"/>
                    <text x="148.5" y="50" text-anchor="middle" font-size="16" font-weight="800" fill="${ink}">${x(i18n('Diplôme du grand voyageur'))}</text><text x="148.5" y="64" text-anchor="middle" font-size="7">${x(`${title} · ${year}`)}</text>
                    <text x="148.5" y="92" text-anchor="middle" font-size="7">${x(i18n('décerné à'))}</text><line x1="78" y1="110" x2="219" y2="110" stroke="#111" stroke-width="0.5"/>
                    ${H().lines(148.5, 128, H().wrap(i18n('pour avoir réuni les {n} tampons du passeport de la cousinade', {n: String(acts.length)}), 70), 6, 1.3, 'text-anchor="middle"')}
                    ${stamp(60, 160, 18, i18n('Tous les tampons !'), ink)}<text x="200" y="168" text-anchor="middle" font-size="5">${x(i18n('Le comité des fêtes'))}</text><line x1="160" y1="160" x2="240" y2="160" stroke="#111" stroke-width="0.4"/>`;
                    return {title, name: 'diplome-cousinade', pages: [H().a4(s, true)], land: true}; }
                const panel = (i, inner) => { const px = (i % 2) * 105, py = Math.floor(i / 2) * 148.5; return `<g transform="translate(${px} ${py})"><rect x="0" y="0" width="105" height="148.5" fill="none" stroke="#999" stroke-width="0.2" stroke-dasharray="2 2"/>${inner}</g>`; };
                const cover = `<rect x="6" y="6" width="93" height="136.5" fill="${ink}"/><text x="52.5" y="34" text-anchor="middle" font-size="11" font-weight="800" fill="#fff" letter-spacing="1">${x(i18n('PASSEPORT'))}</text>
                    <text x="52.5" y="44" text-anchor="middle" font-size="5" fill="#fff">${x(i18n('de la cousinade'))}</text><circle cx="52.5" cy="78" r="17" fill="none" stroke="#fff" stroke-width="1"/><path d="M52.5 92 V70 M52.5 78 L44 70 M52.5 75 L61 67 M52.5 84 L45 79 M52.5 82 L60 77" stroke="#fff" stroke-width="1.4" fill="none"/>
                    ${H().lines(52.5, 110, H().wrap(title, 24).slice(0, 2), 6, 1.2, 'text-anchor="middle" fill="#fff" font-weight="700"')}<text x="52.5" y="130" text-anchor="middle" font-size="6" fill="#fff">${x(year)}</text>`;
                const ident = `<text x="52.5" y="16" text-anchor="middle" font-size="6" font-weight="700" fill="${ink}">${x(i18n('Identité du voyageur'))}</text><rect x="10" y="22" width="30" height="38" fill="none" stroke="#111" stroke-width="0.4"/><text x="25" y="43" text-anchor="middle" font-size="3.2" fill="#777">${x(i18n('Ma photo'))}</text>
                    ${[i18n('Prénom'), SENS('Nom', 'surname'), i18n('Âge'), i18n('Mon ancêtre préféré')].map((l, k) => `<text x="${k < 3 ? 44 : 10}" y="${k < 3 ? 30 + k * 12 : 72}" font-size="3.6">${x(l)} :</text><line x1="${k < 3 ? 44 : 10}" y1="${k < 3 ? 35 + k * 12 : 80}" x2="97" y2="${k < 3 ? 35 + k * 12 : 80}" stroke="#111" stroke-width="0.3"/>`).join('')}
                    ${br.length ? `<text x="10" y="92" font-size="3.6">${x(i18n('Ma branche :'))}</text>${br.slice(0, 6).map((b, k) => `<rect x="${10 + (k % 2) * 44}" y="${96 + Math.floor(k / 2) * 9}" width="5" height="5" fill="${b.color}" stroke="#111" stroke-width="0.3"/><text x="${17 + (k % 2) * 44}" y="${100 + Math.floor(k / 2) * 9}" font-size="3.4">${x(H().wrap(b.label, 22)[0])}</text>`).join('')}` : ''}`;
                const stamps = list => `<text x="52.5" y="14" text-anchor="middle" font-size="5.6" font-weight="700" fill="${ink}">${x(i18n('Mes tampons'))}</text>${list.map((a, k) => { const cx = 28 + (k % 2) * 49, cy = 34 + Math.floor(k / 2) * 37;
                    return `<circle cx="${cx}" cy="${cy}" r="14" fill="none" stroke="#111" stroke-width="0.4" stroke-dasharray="1.5 1"/>${H().lines(cx, cy + 18, H().wrap(a, 26).slice(0, 2), 2.8, 1.15, 'text-anchor="middle"')}`; }).join('')}`;
                const meet = `<text x="52.5" y="14" text-anchor="middle" font-size="5.6" font-weight="700" fill="${ink}">${x(i18n('Mes rencontres'))}</text>${[0, 1, 2, 3, 4, 5].map(k => `<text x="8" y="${30 + k * 19}" font-size="3.4">${x(i18n('J’ai rencontré'))}</text><line x1="30" y1="${30 + k * 19}" x2="98" y2="${30 + k * 19}" stroke="#111" stroke-width="0.3"/><text x="8" y="${38 + k * 19}" font-size="3.4">${x(i18n('de la branche'))}</text><line x1="30" y1="${38 + k * 19}" x2="98" y2="${38 + k * 19}" stroke="#111" stroke-width="0.3"/>`).join('')}`;
                const pages = [H().a4(panel(0, cover) + panel(1, ident) + panel(2, stamps(acts.slice(0, 6))) + panel(3, meet))];
                for (let i = 6; i < acts.length; i += 24) { let s = ''; for (let k = 0; k < 4 && i + k * 6 < acts.length; k++) s += panel(k, stamps(acts.slice(i + k * 6, i + k * 6 + 6))); pages.push(H().a4(s)); }
                return {title, name: 'passeport-cousinade', pages}; }});
        return c;
    }
    F.push({key: 'passeport-cousinade', group: 'jouer', icon: '🎟️', title: 'Le passeport de la cousinade', desc: 'Le petit livret de chaque cousin : un tampon par activité de la journée, les rencontres d’une autre branche, la planche de tampons et le diplôme du grand voyageur.', render: renderPassport});
    ext.tresorRelated['passeport-cousinade'] = [[i18n('🎪 Le kit de la cousinade'), () => ext.tresors.open('kit-cousinade')]];

    /* ═════════ 🤝 22. Le parrainage de recherche ═════════ */
    const GAPS = {bd: N('la date exacte de naissance'), bplace: N('le lieu de naissance'), death: N('le décès'), parents: N('les parents'), occ: N('le métier'), portrait: N('une photo')};
    const TIPS = {bd: N('Les registres de naissance (ou de baptême) de la commune, aux archives départementales.'), bplace: N('Les recensements, l’acte de mariage (il dit où sont nés les époux).'), death: N('Les tables décennales, puis le registre des décès de la commune.'),
        parents: N('L’acte de mariage : il nomme les parents des deux époux.'), occ: N('Les recensements, les actes de naissance des enfants, les listes électorales.'), portrait: N('Les albums de la famille : demande aux aînés et aux cousins.')};
    /** ce qui manque à une fiche (montrable) → [clé…] */
    C.gaps = p => { const g = []; if (!p.bd) g.push('bd'); if (!p.bplace) g.push('bplace'); if (!p.dy && (!p.by || p.by < yearNow() - 100)) g.push('death'); if (!p.father && !p.mother) g.push('parents'); if (!p.occ) g.push('occ'); if (!p.portrait) g.push('portrait'); return g; };
    async function renderSponsor(host, T) {
        css(); host.classList.add('h-l24'); const tr = await T.tree(), isRo = ro();
        const st = T.start(tr), L = (st ? X.tree(T, tr, st, 8) : []).filter(x => H().safe(x.p) && (x.gen > 0 || Y.dead(x.p))).map(x => ({p: x.p, gen: x.gen, sosa: x.sosa, gaps: C.gaps(x.p)})).filter(x => x.gaps.length);
        if (!L.length) { host.innerHTML = T.empty(i18n('Rien ne manque aux ancêtres de la lignée : bravo !'), {icon: '🤝'}); return; }
        let data = C.data('parrainage'); data = {rows: Array.isArray(data.rows) ? data.rows : []}; const save = () => C.setData('parrainage', data);
        host.innerHTML = `<p class="h-l21-note">${esc(i18n('Chaque cousin adopte un ancêtre à documenter : il reçoit sa fiche mission (ce qui manque, où chercher), et l’app suit ce qui a été trouvé depuis. Les prénoms des cousins restent sur cet ordinateur.'))}</p>
            ${isRo ? `<p class="h-l21-warn">${esc(i18n('En consultation, les parrainages ne se modifient pas et les parrains ne sont pas nommés.'))}</p>` : ''}<div class="h-l26-cards" data-pr-list></div>`;
        const rowOf = pid => data.rows.find(r => r.pid === pid);
        const draw = () => { host.querySelector('[data-pr-list]').innerHTML = L.map(o => { const r = rowOf(o.p.id), now = new Set(o.gaps), found = r ? r.gaps.filter(k => !now.has(k)) : [];
            return `<article class="h-l26-card" data-pr="${o.p.id}"><h4>${esc(T.name(o.p))}</h4><p class="h-l26-muted">${esc(T.life(o.p))}${o.gen ? ' · ' + esc(Y.rel(o.sosa, o.p.gender === 'female')) : ''}</p>
                <div class="h-l28c-chips">${(r ? r.gaps : o.gaps).map(k => `<span class="h-l28c-chip${now.has(k) ? '' : ' is-done'}">${esc(i18n(GAPS[k]))}</span>`).join('')}</div>
                ${r ? `<p data-pr-who>🤝 ${isRo ? esc(i18n('Adopté par un cousin')) : esc(i18n('Adopté par {who} le {date}', {who: r.who, date: T.dateFr(r.since)}))}</p><p data-pr-progress><b>${esc(i18n('{n} trouvés sur {total}', {n: String(found.length), total: String(r.gaps.length)}))}</b>${found.length === r.gaps.length ? ' · ' + esc(i18n('🎖 Mission accomplie !')) : ''}</p>
                    ${isRo ? '' : `<div class="h-l26-row h-tr-noprint" style="margin:8px 0 0"><label style="flex:1 1 180px">${esc(i18n('Une note'))}<input data-pr-note maxlength="300" value="${esc(r.note || '')}"></label><button type="button" class="button small secondary" data-pr-end>${esc(i18n('✕ Fin du parrainage'))}</button></div>`}`
                : isRo ? '' : `<div class="h-l26-row h-tr-noprint" style="margin:8px 0 0"><label style="flex:1 1 160px">${esc(i18n('Le prénom du cousin parrain'))}<input data-pr-who-in maxlength="40"></label><button type="button" class="button small" data-pr-adopt>${esc(i18n('🤝 Adopter'))}</button></div>`}</article>`; }).join(''); };
        const list = host.querySelector('[data-pr-list]'), today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
        list.addEventListener('click', e => { if (isRo) return; const art = e.target.closest('[data-pr]'); if (!art) return; const pid = Number(art.dataset.pr), o = L.find(x => x.p.id === pid);
            if (e.target.closest('[data-pr-adopt]')) { const inp = art.querySelector('[data-pr-who-in]'), who = inp.value.trim(); if (!who) return T.fail(inp, i18n('Écris le prénom du cousin.'));
                data.rows.push({pid, who, since: today(), gaps: o.gaps.slice(), note: ''}); save(); draw(); T.toast(i18n('{who} adopte {name}.', {who, name: T.name(o.p)}), 'success'); return; }
            if (e.target.closest('[data-pr-end]')) { const r = rowOf(pid); data.rows = data.rows.filter(x => x !== r); save(); draw(); undoToast(i18n('Fin du parrainage de {name}.', {name: T.name(o.p)}), () => { data.rows.push(r); save(); draw(); }); } });
        list.addEventListener('change', e => { if (isRo || !e.target.matches('[data-pr-note]')) return; const r = rowOf(Number(e.target.closest('[data-pr]').dataset.pr)); if (r) { r.note = e.target.value.trim(); save(); T.toast(i18n('Enregistré.'), 'success'); } });
        const mission = () => { const x = H().x, rows = data.rows.map(r => ({r, o: L.find(o => o.p.id === r.pid)})).filter(v => v.o), use = rows.length ? rows : L.slice(0, 4).map(o => ({o, r: null})), out = [];
            for (let i = 0; i < use.length; i += 4) { let s = ''; use.slice(i, i + 4).forEach(({o, r}, k) => { const px = 6 + (k % 2) * 101, py = 8 + Math.floor(k / 2) * 142; let y = py + 30;
                s += `<rect x="${px}" y="${py}" width="97" height="136" fill="#fff" stroke="#111" stroke-width="0.6"/><rect x="${px}" y="${py}" width="97" height="12" fill="#1f2a44"/><text x="${px + 48.5}" y="${py + 8.4}" text-anchor="middle" font-size="5.2" font-weight="700" fill="#fff">${x(i18n('MISSION DE RECHERCHE'))}</text>`;
                s += `<text x="${px + 4}" y="${py + 19}" font-size="3.6">${x(i18n('Agent : {who}', {who: !isRo && r ? r.who : '________________'}))}</text><text x="${px + 4}" y="${py + 25}" font-size="4" font-weight="700">${x(H().wrap(`${T.name(o.p)} (${T.life(o.p)})`, 44)[0])}</text>`;
                s += `<text x="${px + 4}" y="${y + 2}" font-size="3.6" font-weight="700">${x(i18n('Ce qui manque :'))}</text>`; y += 7;
                (r ? r.gaps : o.gaps).forEach(g => { s += `<rect x="${px + 4}" y="${y - 2.6}" width="3" height="3" fill="none" stroke="#111" stroke-width="0.3"/><text x="${px + 9}" y="${y}" font-size="3.3">${x(i18n(GAPS[g]))}</text>`; y += 4.4;
                    s += H().lines(px + 9, y, H().wrap(i18n(TIPS[g]), 56).slice(0, 2), 2.6, 1.2, 'fill="#555"'); y += 7; });
                s += `<text x="${px + 4}" y="${py + 130}" font-size="3.2">${x(i18n('À rendre avant le : ____ / ____ / ________'))}</text>`; }); out.push(H().a4(s)); } return out; };
        const csv = () => X.csv([[i18n('Ancêtre'), i18n('Ce qui manque'), ...(isRo ? [] : [i18n('Parrain'), i18n('Depuis le')])], ...L.map(o => { const r = rowOf(o.p.id); return [T.name(o.p), o.gaps.map(g => i18n(GAPS[g])).join(', '), ...(isRo ? [] : [r?.who || '', r?.since || ''])]; })]);
        T.actions(host, {print: {attrs: 'data-l21-print', title: i18n('Les fiches mission (aperçu, ⤓ PDF)'), run: () => H().print(i18n('Le parrainage de recherche'), mission())},
            exports: [{icon: '📊', label: i18n('Le suivi (CSV)'), name: 'parrainage-recherche.csv', media: false, make: async () => csv()}]});
        draw();
    }
    F.push({key: 'parrainage-recherche', group: 'decouvrir', icon: '🤝', title: 'Le parrainage de recherche', desc: 'Chaque cousin adopte un ancêtre à documenter : la fiche mission (ce qui manque, où chercher) et le suivi de ce qui a été trouvé depuis.', render: renderSponsor});
    ext.tresorRelated['parrainage-recherche'] = [[i18n('🏛️ Les actes manquants'), () => ext.tresors.open('actes-manquants')], [i18n('🏅 Les défis de la semaine'), () => ext.tresors.open('defis-semaine')]];
})();
