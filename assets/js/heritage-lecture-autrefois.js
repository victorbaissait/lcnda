/**
 * 📜 Aide à la lecture des actes anciens et 🪙 Convertisseur d'autrefois : les écrans.
 *  - LCNDA_EXT.readingAid.open({tab, q}) / .mount(élément, {tab, q}) : 🔍 Dictionnaire (latin, formules, abréviations, vieux mots),
 *    ✍️ Les lettres (dessinées en SVG), 🎓 Exercices (corrigés mot à mot). Données et calculs : app-aide-lecture.js.
 *  - LCNDA_EXT.autrefois.open({tab, value}) / .mount(élément, {tab, value}) : 💰 Argent (→ euros d'aujourd'hui, INSEE),
 *    📏 Mesures anciennes (variantes régionales), 📅 Calendrier républicain (dans les deux sens). Calculs : app-autrefois-engine.js.
 * Entrées : Transcription d'actes (« 📜 Aide à la lecture »), recherche rapide (⌘K), ⋯ de la fiche, Réglages → Glossaire et
 * Calendrier / mesures, Trésors, la date d'un acte en calendrier républicain (« 🪙 Convertir » sous le « ✓ Compris »).
 * Tout se fait dans le navigateur, sans requête ni écriture en base (lecture seule : aussi en mode consultation).
 */
(() => {
    'use strict';
    const i18n = (s, v) => { const I = (typeof window !== 'undefined' ? window : globalThis).LCNDA_I18N; if (v) v = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, typeof x === 'number' ? String(x) : x])); return I ? I.t(s, v) : (v ? String(s).replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m)) : s); }; // 🌐 textes traduits (docs/I18N.md) ; nombres gardés tels quels
    const plural = (n, one, many) => (window.LCNDA_I18N?.plural ? window.LCNDA_I18N.plural(n, one, many) : `${n} ${Math.abs(n) < 2 ? one : many || one + 's'}`);
    const A = () => window.LCNDA_APP || {};
    const UI = () => window.LCNDA_UI || {};
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const L = () => window.LCNDA_AIDE_LECTURE;
    const F = () => window.LCNDA_AUTREFOIS;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (...a) => A().toast?.(...a);
    const nf = (n, d = 2) => Number(n).toLocaleString('fr-FR', {maximumFractionDigits: d});
    const store = {get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (_) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} }};
    const badge = (t, k) => UI().badge ? UI().badge(t, k) : `<span class="ui-badge is-${k}">${esc(t)}</span>`;
    const emptyLine = (text, icon = '🔍') => `<p class="empty-line"><span class="empty-line-ico" aria-hidden="true">${icon}</span><span class="empty-line-text">${esc(text)}</span></p>`;
    async function copyText(text) {
        try { await navigator.clipboard.writeText(text); toast(i18n('Copié.')); } catch (_) {
            const t = document.createElement('textarea'); t.value = text; t.style.position = 'fixed'; t.style.opacity = '0'; document.body.appendChild(t); t.select();
            try { document.execCommand('copy'); toast(i18n('Copié.')); } catch (__) { toast(i18n('Copie impossible ici.'), 'error'); } t.remove();
        }
    }
    /** les lettres tapées surlignées (sans tenir compte des accents ni du ſ) */
    function mark(text, q) {
        const s = String(text ?? ''), f = L()?.fold || (x => x.toLowerCase()), qq = f(q).replace(/[.]/g, '');
        if (!qq) return esc(s);
        const map = []; let folded = '';
        for (let i = 0; i < s.length; i++) { const c = f(s[i]); for (let k = 0; k < c.length; k++) { folded += c[k]; map.push(i); } }
        const at = folded.indexOf(qq); if (at < 0) return esc(s);
        const a = map[at], b = (map[at + qq.length - 1] ?? s.length - 1) + 1;
        return `${esc(s.slice(0, a))}<mark>${esc(s.slice(a, b))}</mark>${esc(s.slice(b))}`;
    }
    const tabsHtml = (tabs, cur, attr) => `<div class="ui-tabs la-tabs" role="tablist">${tabs.map(([k, l]) => `<button type="button" role="tab" ${attr}="${k}" class="${k === cur ? 'is-active' : ''}" aria-selected="${k === cur}">${esc(l)}</button>`).join('')}</div>`;

    /* ═════════════════════════ 📜 Aide à la lecture ═════════════════════════ */
    const S = t => (L().sens ? L().sens(t) : String(t ?? '')); // 🌐 le sens d'un mot, le nom d'une lettre… dans la langue de l'app
    const LA_TAB = 'lcnda-aide-lecture-tab', LA_BEST = 'lcnda-aide-lecture-scores', LA_LANG = 'lcnda-aide-lecture-lang';
    const LA_TABS = [['dict', '🔍 Dictionnaire'], ['lettres', `✍️ ${i18n('Les lettres', {ctx: 'alphabet'})}`], ['exos', '🎓 Exercices']];
    /* onglets en plus, posés par d'autres fichiers : ext.readingAidTabs.push({id, label, enabled?(), render(pane, {q, lang, year})}) (ex. ✂️ Cappelli, heritage-lot10-regles-actes.js) */
    const laExtra = () => (Array.isArray(ext.readingAidTabs) ? ext.readingAidTabs.filter(x => x && x.id && typeof x.render === 'function' && (!x.enabled || x.enabled())) : []);
    const KIND_BADGE = {mot: 'blue', formule: 'green', abrev: 'yellow', vieux: 'grey', mois: 'blue', nombre: 'blue', parente: 'blue', metier: 'blue'};
    /** la langue d'une ligne : attributs lang et dir (hébreu, arabe : de droite à gauche) */
    const langAttrs = code => { const l = L().langOf?.(code); return l ? ` lang="${esc(code === 'grc' ? 'grc' : code)}" dir="${l.dir === 'rtl' ? 'rtl' : 'auto'}"` : ''; };
    /** 🔢 un convertisseur de nombres écrits en lettres (grec : α΄ = 1 … ͵α = 1000), quand la langue en a un */
    function numeralsHtml(l) {
        const N = l?.numerals; if (!N || typeof N.to !== 'function') return '';
        return `<section class="la-num" data-la-num><h4>🔢 ${esc(S(N.label || 'Nombres'))}</h4>
            <label class="la-num-field"><span>${i18n('Un nombre en lettres ou en chiffres')}</span><input type="text" data-la-num-in autocomplete="off" spellcheck="false" placeholder="${esc((N.examples || []).join(', '))}"${langAttrs(l.code)}><span data-la-num-out><span class="ui-hint">${i18n('Écris « {x} » ou « 1852 ».', {x: esc((N.examples || ['1852'])[0])})}</span></span></label>
            ${(N.examples || []).length ? `<p class="af-examples">Exemples : ${N.examples.map(x => `<button type="button" class="link-button" data-la-num-ex="${esc(x)}"${langAttrs(l.code)}>${esc(x)}</button>`).join(' · ')}</p>` : ''}</section>`;
    }
    function numeralsRead(l, v) {
        const N = l?.numerals, t = String(v || '').trim(); if (!N || !t) return '';
        if (/^\d{1,6}$/.test(t)) { const g = N.to(Number(t)); return g ? `<span class="ui-hint is-ok">✓ ${esc(t)} = <b${langAttrs(l.code)}>${esc(g)}</b></span>` : `<span class="ui-hint is-warn">⚠️ ${i18n('Un nombre entre 1 et 999 999.')}</span>`; }
        const n = typeof N.from === 'function' ? N.from(t) : null;
        return n != null ? `<span class="ui-hint is-ok">✓ Compris : <b>${esc(t)}</b> = <b>${nf(n, 0)}</b></span>` : `<span class="ui-hint is-warn">⚠️ ${i18n('Ce ne sont pas des lettres-nombres connues (exemples : {x}).', {x: esc((N.examples || []).join(', '))})}</span>`;
    }
    /** l'alphabet d'une langue (grec…) : majuscule, minuscules, nom, lettres latines, valeur de nombre */
    const alphabetHtml = l => (!Array.isArray(l?.alphabet) || !l.alphabet.length ? '' : `<details class="la-alpha" open><summary>🔤 ${i18n('L’alphabet ({n} lettres)', {n: l.alphabet.length})}</summary><table class="af-table la-alpha-table"><thead><tr><th>${i18n('Lettre', {ctx: 'alphabet'})}</th><th>Nom</th><th>Se lit</th><th>${i18n('Nombre')}</th></tr></thead><tbody>${l.alphabet.map(a => `<tr><td${langAttrs(l.code)}><b>${esc(a.big)}</b> ${esc(a.small)}</td><td>${esc(S(a.name))}</td><td>${esc(a.latin)}</td><td>${a.value != null ? nf(a.value, 0) : ''}</td></tr>`).join('')}</tbody></table></details>`);
    /** sous la liste : d'où viennent les mots de cette langue */
    const sourcesHtml = l => (!l || l.builtin || !(l.sources || []).length ? '' : `<p class="ui-hint la-sources">${i18n('Sources : {x}.', {x: l.sources.map(x => /^https:\/\//.test(String(x.url || '')) ? `${window.LCNDA_UI.extLink(x.url, x.label)}` : esc(x.label)).join(' · ')})}</p>`);
    const LEVEL_BADGE = {facile: 'green', moyen: 'yellow', difficile: 'red'};
    function mountReading(host, {tab = '', q = '', lang, year = ''} = {}) {
        const TABS = LA_TABS.concat(laExtra().map(x => [x.id, x.label]));
        if (!L()) { host.innerHTML = emptyLine(i18n('L’aide à la lecture n’a pas pu se charger (fichier app-aide-lecture.js manquant ?).'), '⚠️'); return null; }
        const st = {tab: tab || (q ? 'dict' : store.get(LA_TAB, 'dict')), q: String(q || ''), kind: '', acte: '', shown: 60, exo: '', lang: lang != null ? String(lang) : q ? '' : store.get(LA_LANG, '')}; // un mot cherché : dans toutes les langues
        if (st.lang && !L().langOf?.(st.lang)) st.lang = '';
        if (!TABS.some(([k]) => k === st.tab)) st.tab = 'dict';
        st.year = year;
        host.classList.add('la');
        host.innerHTML = `${tabsHtml(TABS, st.tab, 'data-la-tab')}<div class="la-search" data-la-search></div><div class="la-filters" data-la-filters></div><div class="la-body" data-la-body aria-live="polite"></div>`;
        const $ = s => host.querySelector(s), body = $('[data-la-body]');
        const field = UI().searchField ? UI().searchField({placeholder: i18n('Chercher… ex. vve, feu, filius, ſ, cult., d°'), value: st.q, label: i18n('Chercher dans l’aide à la lecture'), delay: 120, onInput: v => { st.q = v; st.shown = 60; draw(); }}) : null;
        if (field) $('[data-la-search]').appendChild(field); else $('[data-la-search]').innerHTML = `<input type="search" data-la-q value="${esc(st.q)}" placeholder="${esc(i18n('Chercher…'))}">`;
        $('[data-la-q]')?.addEventListener('input', e => { st.q = e.target.value; st.shown = 60; draw(); });
        const pill = (attr, v, label, n, cur, extra = '') => `<button type="button" ${attr}="${esc(v)}" class="${cur === v ? 'is-active' : ''}"${extra}>${esc(label)}${n == null ? '' : ` (${nf(n, 0)})`}</button>`;
        /** C5 : « Langue » — Toutes, Français, Latin, Grec, Allemand… avec le nombre trouvé (pour l'onglet affiché) */
        function langPills() {
            const type = st.tab === 'lettres' ? 'letter' : st.tab === 'exos' ? 'exercise' : 'entry';
            const c = L().langCounts ? L().langCounts(st.q, {kind: st.tab === 'dict' ? st.kind : '', acte: st.tab === 'lettres' ? '' : st.acte, type}) : {all: 0};
            const ls = (L().langs?.() || []).filter(l => c[l.code] || st.lang === l.code);
            // beaucoup de langues : les plus courantes d'abord, les autres derrière « ＋ N autres langues » (dépliées si l'une est choisie)
            const MAIN = ['fr', 'la', 'grc', 'de', 'it', 'es', 'nl', 'pl', 'pt', 'en'];
            const main = ls.length > 12 && !st.allLangs ? ls.filter(l => MAIN.includes(l.code) || l.code === st.lang) : ls, rest = ls.length - main.length;
            return `<div class="ui-filters la-langs" role="group" aria-label="Langue">${pill('data-la-lang', '', i18n('Toutes les langues'), c.all, st.lang)}${main.map(l => pill('data-la-lang', l.code, S(l.name), c[l.code], st.lang, ` title="${esc(l.native || l.name)}"`)).join('')}${rest > 0 ? `<button type="button" class="la-langs-more" data-la-langs-more aria-expanded="false">＋ ${plural(rest, 'autre langue', 'autres langues')}</button>` : ls.length > 12 ? `<button type="button" class="la-langs-more" data-la-langs-more aria-expanded="true">− ${i18n('Moins de langues')}</button>` : ''}</div>`;
        }
        function filters() {
            if (laExtra().some(x => x.id === st.tab)) { $('[data-la-filters]').innerHTML = ''; return; }
            if (st.tab === 'exos' && st.exo) { $('[data-la-filters]').innerHTML = ''; return; }
            if (st.tab !== 'dict') { $('[data-la-filters]').innerHTML = langPills(); return; }
            const c = L().counts(st.q, st.acte, st.lang), K = L().KINDS, AC = L().ACTES;
            const nEntries = Object.keys(K).reduce((n, k) => n + (c[k] || 0), 0);
            $('[data-la-filters]').innerHTML = `${langPills()}<div class="ui-filters" role="group" aria-label="Sorte">${pill('data-la-kind', '', i18n('Tout'), nEntries, st.kind)}${Object.entries(K).filter(([k]) => c[k] || st.kind === k).map(([k, l]) => pill('data-la-kind', k, l, c[k], st.kind)).join('')}</div>
                <div class="ui-filters la-actes" role="group" aria-label="${esc(i18n('Sorte d’acte'))}">${pill('data-la-acte', '', i18n('Tous les actes'), null, st.acte)}${['bapteme', 'mariage', 'sepulture', 'recensement'].map(k => pill('data-la-acte', k, AC[k], null, st.acte)).join('')}</div>`;
        }
        /** en tête de la liste d'une langue : une phrase, et son convertisseur de nombres s'il y en a un */
        const langHead = (withNum = true) => { const l = st.lang ? L().langOf?.(st.lang) : null; return !l || l.builtin ? '' : `${l.intro ? `<p class="la-intro">${l.icon ? `<span aria-hidden="true">${esc(l.icon)}</span> ` : ''}${esc(S(l.intro))}</p>` : ''}${withNum ? numeralsHtml(l) : ''}`; };
        const langFoot = () => sourcesHtml(st.lang ? L().langOf?.(st.lang) : null);
        function drawDict() {
            const all = L().search(st.q, {kind: st.kind, acte: st.acte, lang: st.lang}).filter(r => r.type === 'entry'), rows = all.slice(0, st.shown);
            const head = langHead();
            if (!all.length) { body.innerHTML = head + emptyLine(st.q ? `${i18n('Rien pour « {q} »{x}. Vérifie l’orthographe, cherche un morceau du mot (« vv », « legit »…), ou choisis « Toutes les langues ».', {q: st.q, x: st.lang ? ` ${i18n('en {lang}', {lang: L().nomLangue(st.lang)})}` : ''})}` : i18n('Rien dans cette rubrique.')); bindNum(); return; }
            const langName = code => (st.lang ? '' : S(L().langOf?.(code)?.name || ''));
            body.innerHTML = `${head}<p class="la-count">${nf(all.length, 0)} ${all.length > 1 ? i18n('mots et formules') : 'mot'}</p><dl class="la-dict" data-i18n-off>${rows.map(({item: e}) => `<div class="la-row">
                <dt${langAttrs(e.lang)}>${mark(e.t, st.q)}${e.tr?.length ? `<small class="la-tr" lang="fr">${esc(e.tr[0])}</small>` : ''}</dt><dd>${mark(S(e.d), st.q)}${e.ex ? `<small class="la-ex"${langAttrs(e.lang)}>${esc(S(e.ex))}</small>` : ''}</dd>
                <span class="la-row-tags">${badge(L().KINDS[e.k]?.replace(/^\S+\s/, '') || e.k, KIND_BADGE[e.k] || 'grey')}${langName(e.lang) && e.lang !== 'fr' ? ` <small class="la-acte la-lang">${esc(langName(e.lang))}</small>` : ''}${e.a && e.a !== 'general' ? ` <small class="la-acte">${esc(L().ACTES[e.a] || '')}</small>` : ''}${e.src ? ` <small class="la-acte" title="${esc(i18n('Repris de {src}', {src: esc(e.src)}))}">${esc(S(e.src))}</small>` : ''}</span>
                <button type="button" class="icon-button small la-copy" data-la-copy="${esc(`${e.t} : ${S(e.d)}`)}" title="${esc(i18n('Copier'))}" aria-label="${esc(i18n('Copier « {t} »', {t: esc(e.t)}))}">📋</button></div>`).join('')}</dl>`;
            if (all.length > st.shown && UI().moreButton) body.appendChild(UI().moreButton({remaining: all.length - st.shown, step: 60, onClick: () => { st.shown += 60; drawDict(); }}));
            if (langFoot()) body.insertAdjacentHTML('beforeend', langFoot());
            bindNum();
        }
        function bindNum() {
            const box = body.querySelector('[data-la-num]'); if (!box) return;
            const l = L().langOf?.(st.lang), inp = box.querySelector('[data-la-num-in]');
            inp.addEventListener('input', () => { const o = box.querySelector('[data-la-num-out]'); o.innerHTML = numeralsRead(l, inp.value) || `<span class="ui-hint">${i18n('Écris « {x} » ou « 1852 ».', {x: esc((l.numerals.examples || ['1852'])[0])})}</span>`; });
            box.addEventListener('click', e => { const b = e.target.closest('[data-la-num-ex]'); if (b) { inp.value = b.dataset.laNumEx; inp.dispatchEvent(new Event('input')); } });
        }
        function drawLetters() {
            const list = L().search(st.q, {kind: 'lettre', lang: st.lang}).map(r => r.item).sort((a, b) => (st.lang && !st.q ? (b.lang === st.lang) - (a.lang === st.lang) : 0)), cur = st.lang ? L().langOf?.(st.lang) : null;
            const head = langHead() + (cur && !st.q ? alphabetHtml(cur) : '');
            if (!list.length) { body.innerHTML = head + emptyLine(st.q ? i18n('Aucune lettre pour « {q} ». Essaie « s long », « r rond », « u n », « ligature », « kurrent ».', {q: st.q}) : i18n('Pas encore de lettres dessinées pour cette langue : elle s’écrit comme le français. Regarde ses mots dans 🔍 Dictionnaire.'), '✍️'); bindNum(); return; }
            body.innerHTML = `${head}<p class="la-count">${i18n(list.length > 1 ? '{n} formes de lettres · trait dessiné à la main, comme dans les registres' : '{n} forme de lettres · trait dessiné à la main, comme dans les registres', {n: nf(list.length, 0)})}</p><div class="la-letters">${list.map(l => `<article class="la-letter" data-la-letter="${esc(l.id)}">
                <div class="la-letter-draw"><figure>${L().glyphSvg(l.seen, {title: i18n('{lettre} : se lit {son}', {lettre: S(l.name), son: S(l.read)})})}<figcaption>${i18n('on voit')}</figcaption></figure>${l.cmp.length ? `<figure class="is-cmp">${L().glyphSvg(l.cmp, {title: i18n('à ne pas confondre')})}<figcaption>${i18n('à ne pas confondre')}</figcaption></figure>` : ''}</div>
                <h4>${mark(S(l.name), st.q)}${!st.lang && l.lang !== 'fr' ? ` <small class="la-acte la-lang">${esc(S(L().langOf?.(l.lang)?.name || ''))}</small>` : ''}</h4><p class="la-read">${i18n('se lit {son}', {son: `<b${S(l.read) === l.read ? langAttrs(l.lang) : ''}>${esc(S(l.read))}</b>`})}</p><p class="la-note">${mark(S(l.note), st.q)}</p></article>`).join('')}</div>${langFoot()}`;
            bindNum();
        }
        function exoCard(x) {
            const best = store.get(LA_BEST, {})[x.id], ln = L().langOf?.(x.lang);
            return `<button type="button" class="la-exo-card" data-la-exo="${esc(x.id)}"><span class="la-exo-ico" aria-hidden="true">${esc(x.icon || '📜')}</span><span class="la-exo-txt"><b>${mark(S(x.title), st.q)}</b><small>${esc(S(x.tip))}</small></span>
                <span class="la-exo-tags">${ln && !ln.builtin ? `<small class="la-acte la-lang">${esc(S(ln.name))}</small>` : ''}${badge(S(x.level), LEVEL_BADGE[x.level] || 'grey')}${best != null ? badge(i18n('Meilleur : {n} %', {n: best}), best >= 90 ? 'green' : 'blue') : ''}</span></button>`;
        }
        function drawExos() {
            if (st.exo) return drawExo(L().EXERCISES.find(x => x.id === st.exo));
            const list = L().search(st.q, {kind: 'exercice', lang: st.lang}).map(r => r.item);
            body.innerHTML = !list.length && !st.q && st.lang ? emptyLine(i18n('Pas encore d’exercice dans cette langue : choisis « Toutes les langues ».'), '🎓') : list.length ? `<p class="la-count">${i18n(list.length > 1 ? '{n} exercices · lis le texte comme sur le registre, écris ta lecture (abréviations développées), puis « ✓ Corriger »' : '{n} exercice · lis le texte comme sur le registre, écris ta lecture (abréviations développées), puis « ✓ Corriger »', {n: nf(list.length, 0)})}</p><div class="la-exos">${list.map(exoCard).join('')}</div>
                <p class="ui-hint">${i18n('Textes modèles écrits pour l’app, sur le modèle des registres de l’époque (formules authentiques, personnes d’exemple, toutes nées bien avant 1950).')}</p>` : emptyLine(i18n('Aucun exercice pour « {q} ».', {q: st.q}));
        }
        function drawExo(x) {
            if (!x) { st.exo = ''; return drawExos(); }
            const P = L().parseExercise(x);
            body.innerHTML = `<div class="la-exo">
                <div class="la-exo-head"><button type="button" class="button small secondary" data-la-back>← ${i18n('Tous les exercices')}</button><h4>${x.icon} ${esc(S(x.title))}</h4>${badge(S(x.level), LEVEL_BADGE[x.level] || 'grey')}</div>
                <div class="la-old"${langAttrs(x.lang || 'fr')} aria-label="${esc(i18n('Le texte comme sur le registre'))}">${esc(P.shown)}</div>
                <label class="la-answer"><span>${i18n('Ta lecture')} <small class="muted">${i18n('(développe les abréviations : « par. » → paroisse)')}</small></span><textarea data-la-answer dir="auto" rows="5" spellcheck="false" placeholder="${esc(i18n('Écris ici ce que tu lis, mot après mot…'))}"></textarea></label>
                <div class="la-exo-actions"><button type="button" class="button" data-la-correct>✓ Corriger</button><button type="button" class="button secondary" data-la-hint>💡 ${i18n('Un indice', {ctx: 'exercice'})}</button><button type="button" class="button secondary" data-la-solution>👁 ${i18n('Voir la solution')}</button><button type="button" class="button secondary" data-la-reset>↻ Recommencer</button></div>
                <div data-la-tip hidden class="ui-hint">💡 ${esc(S(x.tip))}</div>
                <div class="la-result" data-la-result aria-live="polite"></div></div>`;
            body.querySelector('[data-la-answer]').focus();
        }
        function showCorrection(x, answer) {
            const r = L().correct(x, answer), out = body.querySelector('[data-la-result]'); if (!out) return;
            const best = store.get(LA_BEST, {}); if (best[x.id] == null || r.score > best[x.id]) { best[x.id] = r.score; store.set(LA_BEST, best); }
            const miss = r.words.filter(w => w.st === 'faux' || w.st === 'manque').length;
            out.innerHTML = `${UI().notice ? UI().notice(r.score >= 90 ? 'ok' : r.score >= 60 ? 'info' : 'warn', `${i18n(r.ok > 1 ? '{ok} mots justes sur {total} ({score} %)' : '{ok} mot juste sur {total} ({score} %)', {ok: r.ok, n: r.ok, total: r.total, score: r.score})}${miss ? ` · ${i18n('{miss} à revoir', {miss})}` : ` · ${i18n('bravo !')}`}${r.extra ? ` · ${i18n('{extra} en trop', {extra: r.extra})}` : ''}`) : ''}
                <p class="la-legend"><span class="la-w is-ok">juste</span> <span class="la-w is-faux">${i18n('à revoir')}</span> <span class="la-w is-manque">${i18n('oublié')}</span> <span class="la-w is-trop">${i18n('en trop')}</span> ${i18n('— passe la souris sur un mot à revoir pour l’explication.')}</p>
                <div class="la-words">${r.words.map(w => w.st === 'ok' ? `<span class="la-w is-ok">${esc(w.got)}</span>` : w.st === 'trop' ? `<span class="la-w is-trop" title="${esc(i18n('Ce mot n’est pas dans le texte'))}">${esc(w.got)}</span>`
                    : `<span class="la-w is-${w.st}" title="${esc([i18n('On lit « {exp} »', {exp: w.exp}), S(w.hint)].filter(Boolean).join(' — '))}">${w.st === 'faux' ? `<s>${esc(w.got)}</s> ` : ''}<b>${esc(w.exp)}</b>${w.hint ? `<small>${esc(S(w.hint))}</small>` : ''}</span>`).join(' ')}</div>`;
            out.scrollIntoView?.({block: 'nearest', behavior: 'smooth'});
        }
        function draw() {
            host.querySelectorAll('[data-la-tab]').forEach(b => { const on = b.dataset.laTab === st.tab; b.classList.toggle('is-active', on); b.setAttribute('aria-selected', String(on)); });
            filters(); $('[data-la-search]').hidden = !!(st.tab === 'exos' && st.exo); // dans un exercice : pas de recherche
            const xt = laExtra().find(x => x.id === st.tab); if (xt) { Promise.resolve(xt.render(body, {q: st.q, lang: st.lang, year: st.year})).catch(e => { body.innerHTML = emptyLine((e?.name === 'AbortError' || e?.network === true || (e instanceof TypeError && /fetch|network|load failed/i.test(String(e.message || '')))) ? i18n('Pas de connexion avec LCNDA : rien n’est perdu, réessaie.') : e.message, '⚠️'); }); return; } // téléchargement coupé : « réessaie », pas « Failed to fetch »
            if (st.tab === 'lettres') drawLetters(); else if (st.tab === 'exos') drawExos(); else drawDict();
        }
        host.addEventListener('click', e => {
            const t = e.target.closest('[data-la-tab]'); if (t) { const qi = host.querySelector('.la-search input, [data-la-q]'); if (qi) st.q = qi.value; st.tab = t.dataset.laTab; st.exo = ''; st.shown = 60; store.set(LA_TAB, st.tab); draw(); return; }
            const k = e.target.closest('[data-la-kind]'); if (k) { st.kind = k.dataset.laKind; st.shown = 60; draw(); return; }
            if (e.target.closest('[data-la-langs-more]')) { st.allLangs = !st.allLangs; filters(); host.querySelector('[data-la-langs-more]')?.focus(); return; }
            const lg = e.target.closest('[data-la-lang]'); if (lg) { st.lang = lg.dataset.laLang; store.set(LA_LANG, st.lang); st.shown = 60; draw(); return; }
            const a = e.target.closest('[data-la-acte]'); if (a) { st.acte = a.dataset.laActe; st.shown = 60; draw(); return; }
            const c = e.target.closest('[data-la-copy]'); if (c) { copyText(c.dataset.laCopy); return; }
            const x = e.target.closest('[data-la-exo]'); if (x) { st.exo = x.dataset.laExo; draw(); return; }
            if (e.target.closest('[data-la-back]')) { st.exo = ''; draw(); return; }
            const cur = L().EXERCISES.find(z => z.id === st.exo); if (!cur) return;
            const ta = body.querySelector('[data-la-answer]');
            if (e.target.closest('[data-la-correct]')) { if (!ta.value.trim()) { if (UI().fail) UI().fail(ta, i18n('Écris d’abord ta lecture du texte.')); else toast(i18n('Écris d’abord ta lecture du texte.'), 'error'); return; } showCorrection(cur, ta.value); }
            if (e.target.closest('[data-la-hint]')) body.querySelector('[data-la-tip]').hidden = false;
            if (e.target.closest('[data-la-solution]')) { ta.value = L().parseExercise(cur).answer; showCorrection(cur, ta.value); }
            if (e.target.closest('[data-la-reset]')) { ta.value = ''; body.querySelector('[data-la-result]').innerHTML = ''; ta.focus(); }
        });
        host.addEventListener('keydown', e => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && e.target.matches('[data-la-answer]')) { e.preventDefault(); body.querySelector('[data-la-correct]')?.click(); return; }
            if (e.key === 'Enter' && e.target.matches('input')) e.preventDefault(); // dans une fenêtre : Entrée ne la ferme pas
        });
        draw();
        return {set(o = {}) { if (o.tab) st.tab = o.tab; if (o.lang != null) st.lang = o.lang; if (o.q != null) { st.q = o.q; const i = host.querySelector('.la-search input'); if (i) i.value = o.q; } st.exo = ''; draw(); }, state: () => ({...st})};
    }
    /** open({tab, q, lang}) : lang = « de », « la », « grc »… (ou « deu », « fra+lat » : la langue choisie dans la transcription) */
    function openReading({tab = '', q = '', lang, year = ''} = {}) {
        if (lang && !L()?.langOf?.(lang)) lang = L()?.langForOcr?.(lang) || '';
        if (!ext.openDialog) return toast(i18n('La fenêtre n’est pas encore prête : réessaie dans un instant.'), 'error');
        return ext.openDialog({eyebrow: i18n('AIDE · LECTURE DES ACTES'), title: `📜 ${i18n('Aide à la lecture des actes anciens')}`, wide: true, submitLabel: i18n('Fermer'), onSubmit: () => true,
            body: '<div data-la-host></div>', onOpen: dg => { dg.classList.add('la-dialog'); mountReading(dg.querySelector('[data-la-host]'), {tab, q, lang, year}); setTimeout(() => dg.querySelector('.la-search input')?.focus(), 30); }});
    }
    ext.readingAid = {open: openReading, mount: mountReading, search: (q, o) => L()?.search(q, o) || []};

    /* ═════════════════════════ 🪙 Convertisseur d'autrefois ═════════════════════════ */
    const AF_TAB = 'lcnda-autrefois-tab', AF_REGION = 'lcnda-autrefois-region';
    const AF_BASE = [['argent', '💰 Argent'], ['mesures', '📏 Mesures anciennes'], ['calendrier', `📅 ${i18n('Calendrier républicain')}`]];
    /* onglets en plus, posés par d'autres fichiers : ext.autrefoisTabs.push({id, label, mount(pane, {year, value})}) (ex. 💶 Ailleurs en Europe, heritage-prix-europe.js) */
    const afExtra = () => (Array.isArray(ext.autrefoisTabs) ? ext.autrefoisTabs.filter(x => x && x.id && typeof x.mount === 'function') : []);
    /** l'année d'un texte : « 1780 », « vers 1780 », « 12 mars 1780 », « an X » (an X = 1801-1802 : on garde 1802, comme les champs de date) */
    function yearOf(text) {
        const s = String(text || '').toLowerCase(); let m;
        if ((m = s.match(/\ban\s+([ivx]+|\d{1,2})\b/))) { const an = F()?.fromRoman(m[1]) || 0; return an ? (an === 14 ? 1805 : 1792 + an) : 0; } // l’an XIV s’arrête le 31 décembre 1805
        const all = s.match(/\b\d{3,4}\b/g); return all ? Number(all.at(-1)) : 0;
    }
    const hintLine = (r, okText) => !r ? '' : r.ok ? `<span class="ui-hint is-ok">✓ Compris : <b>${esc(okText ?? r.label)}</b></span>` : `<span class="ui-hint is-warn">⚠️ ${esc(String(r.text || '').charAt(0).toUpperCase() + String(r.text || '').slice(1))}</span>`;
    function mountConverter(host, {tab = '', value = '', year = ''} = {}) {
        if (!F()) { host.innerHTML = emptyLine(i18n('Le convertisseur n’a pas pu se charger (fichier app-autrefois-engine.js manquant ?).'), '⚠️'); return null; }
        const st = {tab: tab || store.get(AF_TAB, 'argent'), region: store.get(AF_REGION, 'paris')};
        const extra = afExtra(), AF_TABS = [...AF_BASE, ...extra.map(x => [x.id, x.label])];
        if (!AF_TABS.some(([k]) => k === st.tab)) st.tab = 'argent';
        host.classList.add('af');
        const regs = F().regions();
        if (!regs.some(r => r.id === st.region)) st.region = 'paris';
        const init = {argent: st.tab === 'argent' ? value : '', mesures: st.tab === 'mesures' ? value : '', calendrier: st.tab === 'calendrier' ? value : ''};
        host.innerHTML = `${tabsHtml(AF_TABS, st.tab, 'data-af-tab')}
            <section class="af-pane" data-af-pane="argent">
                <div class="af-fields"><label class="af-field"><span>${i18n('La somme')}</span><input type="text" data-af-sum autocomplete="off" spellcheck="false" placeholder="12 livres 10 sous, 1 200 francs, 45 NF…" value="${esc(init.argent)}"><span data-af-sum-hint></span></label>
                    <label class="af-field af-year"><span>${i18n('L’année')}</span><input type="text" data-af-year autocomplete="off" placeholder="1780, an X, 1955…" value="${esc(year || '')}"><span data-af-year-hint></span></label></div>
                <p class="af-examples">Exemples : ${[['300 livres', '1780'], ['12 livres 10 sous 6 deniers', '1750'], ['1 200 francs', '1880'], ['5 000 francs', '1955'], ['45 NF', '1965'], ['100 F', '1995']].map(([s, y]) => `<button type="button" class="link-button" data-af-ex-sum="${esc(s)}" data-af-ex-year="${y}">${esc(s)} en ${y}</button>`).join(' · ')}</p>
                <div class="af-out" data-af-out="argent" aria-live="polite"></div></section>
            <section class="af-pane" data-af-pane="mesures">
                <div class="af-fields"><label class="af-field"><span>${i18n('La mesure')}</span><input type="text" data-af-measure autocomplete="off" spellcheck="false" placeholder="3 arpents, 12 toises 3 pieds, 2 boisseaux, 1,5 ha…" value="${esc(init.mesures)}"><span data-af-measure-hint></span></label>
                    <label class="af-field"><span>${i18n('Région, ville')}</span><select data-af-region>${regs.map(r => `<option value="${esc(r.id)}"${r.id === st.region ? ' selected' : ''}>${esc(r.label)}</option>`).join('')}</select><span class="ui-hint">${i18n('Les mesures changeaient d’une province à l’autre : choisis celle de l’acte.')}</span></label></div>
                <p class="af-examples">Exemples : ${['3 arpents', '12 toises 3 pieds', '2 setiers', '5 aunes', '1 lieue', '4 journaux', '1,5 ha'].map(s => `<button type="button" class="link-button" data-af-ex-measure="${esc(s)}">${esc(s)}</button>`).join(' · ')}</p>
                <div class="af-out" data-af-out="mesures" aria-live="polite"></div></section>
            <section class="af-pane" data-af-pane="calendrier">
                <div class="af-fields"><label class="af-field af-wide"><span>${i18n('La date (républicaine ou de tous les jours)')}</span><input type="text" data-af-date autocomplete="off" spellcheck="false" placeholder="12 thermidor an II, 14 juillet 1794, 14/07/1794…" value="${esc(init.calendrier)}"><span data-af-date-hint></span></label></div>
                <p class="af-examples">Exemples : ${['9 thermidor an II', '18 brumaire an VIII', i18n('1er vendémiaire an I'), '14 juillet 1794', '25/12/1800'].map(s => `<button type="button" class="link-button" data-af-ex-date="${esc(s)}">${esc(s)}</button>`).join(' · ')}</p>
                <div class="af-out" data-af-out="calendrier" aria-live="polite"></div></section>
            ${extra.map(x => `<section class="af-pane" data-af-pane="${esc(x.id)}" data-af-extra></section>`).join('')}
            <p class="af-source ui-hint">${i18n('Tout est calculé ici, sans internet. Argent : {x} à partir de 1901 ; avant, un ordre de grandeur. Les résultats sont des repères (≈), pas des valeurs exactes.', {x: esc(F().SOURCE)})}</p>`;
        const $ = s => host.querySelector(s);
        const copyBtn = text => `<button type="button" class="button small secondary af-copy" data-af-copy="${esc(text)}">📋 ${i18n('Copier')}</button>`;
        function drawMoney() {
            const sumIn = $('[data-af-sum]'), yIn = $('[data-af-year]'), out = $('[data-af-out="argent"]');
            const sum = sumIn.value.trim() ? F().readSum(sumIn.value) : null, y = yearOf(yIn.value);
            $('[data-af-sum-hint]').innerHTML = hintLine(sum);
            const yr = !yIn.value.trim() ? null : y >= 1300 && y <= 2025 ? {ok: true, label: `${y}${/\ban\s/i.test(yIn.value) ? ` ${i18n('(année républicaine)')}` : ''}`} : y > 2025 ? {ok: false, text: i18n('une année d’aujourd’hui ou d’avant (jusqu’à 2025)')} : {ok: false, text: i18n('une année entre 1300 et 2025 (exemples : 1780, an X, 1955)')};
            $('[data-af-year-hint]').innerHTML = hintLine(yr);
            sumIn.classList.toggle('is-invalid', !!sum && !sum.ok); yIn.classList.toggle('is-invalid', !!yr && !yr.ok);
            if (!sum?.ok || !yr?.ok) { out.innerHTML = emptyLine(!sum ? i18n('Écris une somme et son année : « 300 livres » en « 1780 ».') : !yr ? i18n('Écris aussi l’année de la somme.') : i18n('Corrige la case marquée ⚠️ ci-dessus.'), '💰'); return; }
            const w = F().worth(sum, y, {wageSols: A().journalierWageSols}); if (!w) { out.innerHTML = ''; return; }
            const txt = i18n('{label} en {y} {x} d’aujourd’hui ({x2})', {label: sum.label, y, x: F().euroText(w.euros), x2: w.source === 'insee' ? i18n('indice des prix de l’INSEE') : i18n('ordre de grandeur')});
            out.innerHTML = `<div class="af-big"><small>${i18n('En euros d’aujourd’hui')}</small><strong>${esc(F().euroText(w.euros))}</strong>${badge(w.source === 'insee' ? 'INSEE' : i18n('Ordre de grandeur'), w.source === 'insee' ? 'green' : 'yellow')}${copyBtn(txt)}</div>
                <div class="af-cards"><div><small>${i18n('Dans la monnaie de {y}', {y})}</small><b>${esc(w.nativeText)}</b></div><div><small>${i18n('En pain')}</small><b>🥖 ${nf(w.bread, w.bread < 10 ? 1 : 0)} kg</b></div>${w.days != null ? `<div><small>${i18n('En journées de travail')}</small><b>🔨 ${nf(w.days, 1)}</b><small>${i18n('d’un journalier en {y}', {y})}</small></div>` : ''}</div>
                ${w.warn.map(t => UI().notice ? UI().notice('warn', t.charAt(0).toUpperCase() + t.slice(1) + '.') : '').join('')}
                <details class="af-steps"><summary>${i18n('Le calcul, pas à pas')}</summary><ol>${w.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol><p class="ui-hint">${i18n('Source :')} ${window.LCNDA_UI.extLink(F().SOURCE_URL, F().SOURCE)}. Parités exactes : 1 livre = 20 sous = 240 deniers · 81 livres = 80 francs (franc germinal, 1795) · 1 nouveau franc = 100 anciens francs (1960) · 1 € = 6,55957 F (1999).</p></details>
                ${pricesHtml(y)}`;
        }
        /** 💰 les prix sourcés de l'année (assets/data/prix-reference.json, le même fichier que « Une journée dans la vie de… ») */
        function pricesHtml(y) {
            const list = window.LCNDA_MONTANTS && ext.prixReference ? window.LCNDA_MONTANTS.prices(y, ext.prixReference) : [];
            return list.length ? `<h4 class="af-h">${i18n('Les prix de cette année-là')}</h4><ul class="af-prices">${list.map(p => `<li>${esc(p.text)} <small class="muted">— ${esc(p.source)}</small></li>`).join('')}</ul>` : '';
        }
        if (!ext.prixReference) window.LCNDA_MONTANTS?.loadPrices?.()?.then(() => { if (host.isConnected && st.tab === 'argent') drawMoney(); }); // le fichier des prix de l'app (app-montants-core.js)
        function drawMeasure() {
            const inp = $('[data-af-measure]'), out = $('[data-af-out="mesures"]');
            const r = inp.value.trim() ? F().readMeasure(inp.value, st.region) : null;
            $('[data-af-measure-hint]').innerHTML = hintLine(r, r?.ok ? `${r.label}${r.fromRegion ? ` ${i18n('(mesure de {fromRegion})', {fromRegion: r.fromRegion})}` : ''}` : '');
            inp.classList.toggle('is-invalid', !!r && !r.ok);
            if (!r?.ok) { out.innerHTML = emptyLine(!r ? i18n('Écris une mesure : « 3 arpents », « 12 toises 3 pieds », « 2 boisseaux »… ou « 1,5 ha » pour l’inverse.') : i18n('Corrige la case marquée ⚠️ ci-dessus.'), '📏'); return; }
            const txt = `${r.label} ${r.approx ? '≈' : '='} ${r.metric}`;
            out.innerHTML = `<div class="af-big"><small>${esc(r.kindName)} · ${esc(r.region)}</small><strong>${r.approx ? '≈ ' : '= '}${esc(r.metric)}</strong>${r.approx ? badge(i18n('Valeur approchée'), 'yellow') : ''}${copyBtn(txt)}</div>
                ${r.units.length ? `<h4 class="af-h">${i18n('Dans les autres mesures de la région')}</h4><table class="af-table"><tbody>${r.units.map(u => `<tr><td>${u.approx ? '≈ ' : ''}${nf(u.value, u.value < 10 ? 3 : 1)}</td><td>${esc(u.label)}${u.note ? ` <small class="muted">(${esc(u.note)})</small>` : ''}</td></tr>`).join('')}</tbody></table>` : ''}
                ${r.elsewhere.length ? `<h4 class="af-h">${i18n('La même mesure ailleurs (pour 1)')}</h4><table class="af-table"><tbody>${r.elsewhere.map(u => `<tr><td>${u.approx ? '≈ ' : ''}${esc(u.metric)}</td><td>${esc(u.label)} <small class="muted">— ${esc(u.region)}</small></td></tr>`).join('')}</tbody></table>` : ''}
                ${r.src ? `<p class="ui-hint af-src">${i18n('Source :')} ${r.url ? `<a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">${esc(r.src)} ↗</a>` : esc(r.src)}</p>` : ''}`;
        }
        function drawDate() {
            const inp = $('[data-af-date]'), out = $('[data-af-out="calendrier"]');
            const r = inp.value.trim() ? F().republican(inp.value) : null;
            $('[data-af-date-hint]').innerHTML = hintLine(r, r?.ok ? r.from : '');
            inp.classList.toggle('is-invalid', !!r && !r.ok);
            if (!r?.ok) { out.innerHTML = emptyLine(!r ? i18n('Écris une date républicaine (« 12 thermidor an II ») ou de tous les jours (« 14 juillet 1794 ») : la conversion se fait dans les deux sens.') : i18n('Corrige la case marquée ⚠️ ci-dessus.'), '📅'); return; }
            const an = r.rep.an, months = F().republicanYear(an);
            out.innerHTML = `<div class="af-big"><small>${r.dir === 'rep2greg' ? i18n('Dans notre calendrier') : i18n('Dans le calendrier républicain')}</small><strong>= ${esc(r.to)}</strong><span class="af-sub">${esc(r.weekday)}${r.decade ? ` · ${i18n('{decade} (jour {x} de la décade)', {decade: esc(r.decade), x: ((r.rep.d - 1) % 10) + 1})}` : ''}</span>${copyBtn(r.text)}</div>
                <h4 class="af-h">${i18n('L’an {x} mois par mois', {x: esc(F().toRoman(an))})}</h4><table class="af-table af-months"><tbody>${months.map((m, i) => `<tr class="${i + 1 === r.rep.mo ? 'is-cur' : ''}"><td>${esc(m.name)}</td><td>${esc(m.start)} → ${esc(m.end)}</td><td class="muted">${m.days} jours</td></tr>`).join('')}</tbody></table>
`;
        }
        function show() {
            host.querySelectorAll('[data-af-tab]').forEach(b => { const on = b.dataset.afTab === st.tab; b.classList.toggle('is-active', on); b.setAttribute('aria-selected', String(on)); });
            host.querySelectorAll('[data-af-pane]').forEach(p => { p.hidden = p.dataset.afPane !== st.tab; });
            const x = extra.find(t => t.id === st.tab);
            if (x) { const pane = host.querySelector(`[data-af-pane="${st.tab}"]`); if (!pane.dataset.afMounted) { pane.dataset.afMounted = '1'; try { x.mount(pane, {year: year || '', value: x.id === tab ? value : ''}); } catch (e) { pane.innerHTML = emptyLine(e.message || String(e), '⚠️'); } } }
            else if (st.tab === 'argent') drawMoney(); else if (st.tab === 'mesures') drawMeasure(); else drawDate();
        }
        host.addEventListener('input', e => {
            if (e.target.matches('[data-af-sum], [data-af-year]')) drawMoney();
            else if (e.target.matches('[data-af-measure]')) drawMeasure();
            else if (e.target.matches('[data-af-date]')) drawDate();
        });
        host.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input')) e.preventDefault(); }); // dans une fenêtre : Entrée ne la ferme pas
        host.addEventListener('change', e => { if (e.target.matches('[data-af-region]')) { st.region = e.target.value; store.set(AF_REGION, st.region); drawMeasure(); } });
        host.addEventListener('click', e => {
            const t = e.target.closest('[data-af-tab]'); if (t) { st.tab = t.dataset.afTab; store.set(AF_TAB, st.tab); show(); host.querySelector(`[data-af-pane="${st.tab}"] input`)?.focus(); return; }
            const c = e.target.closest('[data-af-copy]'); if (c) { copyText(c.dataset.afCopy); return; }
            const xs = e.target.closest('[data-af-ex-sum]'); if (xs) { $('[data-af-sum]').value = xs.dataset.afExSum; $('[data-af-year]').value = xs.dataset.afExYear; drawMoney(); return; }
            const xm = e.target.closest('[data-af-ex-measure]'); if (xm) { $('[data-af-measure]').value = xm.dataset.afExMeasure; drawMeasure(); return; }
            const xd = e.target.closest('[data-af-ex-date]'); if (xd) { $('[data-af-date]').value = xd.dataset.afExDate; drawDate(); }
        });
        show();
        return {set(o = {}) { if (o.tab) st.tab = o.tab; const i = {argent: '[data-af-sum]', mesures: '[data-af-measure]', calendrier: '[data-af-date]'}[st.tab]; if (o.value != null && i) $(i).value = o.value; show(); }};
    }
    function openConverter({tab = '', value = '', year = ''} = {}) {
        if (!ext.openDialog) return toast(i18n('La fenêtre n’est pas encore prête : réessaie dans un instant.'), 'error');
        return ext.openDialog({eyebrow: 'OUTILS · CONVERTIR', title: `🪙 ${i18n('Convertisseur d’autrefois')}`, wide: true, submitLabel: i18n('Fermer'), onSubmit: () => true,
            body: '<div data-af-host></div>', onOpen: dg => { dg.classList.add('af-dialog'); mountConverter(dg.querySelector('[data-af-host]'), {tab, value, year}); setTimeout(() => dg.querySelector('.af-pane:not([hidden]) input')?.focus(), 30); }});
    }
        ext.autrefois = {open: openConverter, mount: mountConverter, yearOf};

    /* ═════════ Les entrées ═════════ */
    // n'importe quel bouton : data-la-open="mot cherché" (ou vide), data-autrefois-open="argent|mesures|calendrier" (+ data-autrefois-value)
    document.addEventListener('click', e => {
        const la = e.target.closest('[data-la-open]'); if (la) { e.preventDefault(); openReading({q: la.dataset.laOpen || '', tab: la.dataset.laOpenTab || '', lang: la.dataset.laOpenLang}); return; }
        const af = e.target.closest('[data-autrefois-open]'); if (af) { e.preventDefault();
            // C4 : sous la date d'un acte en calendrier républicain (« ✓ Compris : 12 thermidor an II (30 juillet 1794) »), « 🪙 Convertir »
            const fromDate = af.closest('.ui-date')?.querySelector('input.ui-date-input')?.value;
            openConverter({tab: af.dataset.autrefoisOpen || '', value: af.dataset.autrefoisValue ?? fromDate ?? ''}); }
    });
    // « 🪙 Convertir » sous une date (un <span role=button>, pour ne pas compter parmi les boutons d'un formulaire) : Entrée ou Espace
    document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('span.ui-date-more[data-autrefois-open]')) { e.preventDefault(); e.target.click(); } });
    // Réglages → Glossaire et Calendrier / mesures : la même aide et le même convertisseur, posés dans la page
    ext.mountReadingAid = mountReading; ext.mountAutrefois = mountConverter;
})();
