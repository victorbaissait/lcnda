/* LCNDA — 🔤 Outils texte (maquette approuvée : docs/design/petits-outils.html, parties 1 et 4).
 *  ⚖️ Comparer plusieurs textes (2 à 8 : transcriptions d'un même acte, versions d'un récit, témoignages) : collés, ou pris dans l'app
 *  (📜 transcription d'acte, 📝 document du Traitement de texte, 🗒 note d'une fiche) ; ce qui est pareil partout, ce qui diffère, une
 *  couleur par texte, l'alignement mot par mot, « ✓ garder cette version » à chaque différence (ou « 🗳 La majorité ») → le texte
 *  fusionné : ⧉ copier, ⤓ .txt, 📝 garder comme note d'une fiche ou comme document. Avec deux textes, « ⇄ Côte à côte » en plus.
 *  Le calcul n'est PAS refait ici : c'est celui de « ⚖️ Comparer les lectures » (ext.txCompare.merge / majority / textOf, qui
 *  aligne déjà N textes ; heritage-transcribe-compare.js) et celui de « ⇄ Comparer deux versions » (UI.versionsDiff, app-versions.js).
 *  🧹 Nettoyer un texte collé (espaces, retours à la ligne au milieu des phrases, mots coupés en fin de ligne), enlever les accents,
 *  majuscules / minuscules, compter (mots : LCNDA_TEXT.wordCount, le même compte que le Traitement de texte).
 *    ext.textTools = {open({tab, texts}), clean, unaccent, caseOf, counts}
 *  En consultation 🔒 : on colle et on compare, mais rien n'est pris dans la base ni gardé. Essai : tests/test-petits-outils-a.js.
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const A = () => root.LCNDA_APP || {};
    const UI = () => root.LCNDA_UI || {};
    const X = () => ext.txCompare;
    const T = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

    /* ═════ les petits calculs (aussi dans Node, pour l'essai) ═════ */
    /** nettoyer : {spaces, joinLines, hyphens, blankLines} (tous vrais par défaut) */
    function clean(s, o = {}) {
        let t = String(s ?? '').replace(/\r\n?/g, '\n').replace(/[\u00A0\u202F\u2007]/g, m => (o.spaces === false ? m : ' ')).replace(/\u00AD/g, '');
        if (o.hyphens !== false) t = t.replace(/(\p{L})[-‐¬]\n[ \t]*(\p{Ll})/gu, '$1$2'); // « Jean-Bap-\ntiste » → « Jean-Baptiste »
        if (o.joinLines !== false) t = t.replace(/([^\n.!?:;»"”…])\n(?!\n)[ \t]*(?=[\p{Ll}\d(«"“'’,])/gu, '$1 '); // une ligne coupée au milieu d'une phrase
        if (o.spaces !== false) t = t.replace(/[ \t]+/g, ' ').replace(/ +\n/g, '\n').replace(/\n +/g, '\n').replace(/ ([,.])/g, '$1');
        if (o.blankLines !== false) t = t.replace(/\n{3,}/g, '\n\n');
        return t.trim();
    }
    const unaccent = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/œ/g, 'oe').replace(/Œ/g, 'OE').replace(/æ/g, 'ae').replace(/Æ/g, 'AE').normalize('NFC');
    function caseOf(s, k) {
        const t = String(s ?? '');
        if (k === 'upper') return t.toLocaleUpperCase('fr');
        if (k === 'lower') return t.toLocaleLowerCase('fr');
        if (k === 'title') return t.toLocaleLowerCase('fr').replace(/(^|[\s\-'’(«"])(\p{L})/gu, (m, a, b) => a + b.toLocaleUpperCase('fr'));
        if (k === 'sentence') return t.toLocaleLowerCase('fr').replace(/(^\s*|[.!?…]\s+|\n\s*)(\p{L})/gu, (m, a, b) => a + b.toLocaleUpperCase('fr'));
        return t;
    }
    function counts(s) {
        const t = String(s ?? ''), W = root.LCNDA_TEXT?.wordCount;
        const words = W ? W(t) : (t.match(/[\p{L}\p{N}][\p{L}\p{N}'’\-]*/gu) || []).length;
        return {words, chars: [...t].length, charsNoSpace: [...t.replace(/\s/g, '')].length, lines: t ? t.split(/\n/).length : 0, paragraphs: t.split(/\n\s*\n/).filter(x => x.trim()).length,
            sentences: (t.match(/[^.!?…]+[.!?…]+/g) || []).length || (t.trim() ? 1 : 0), minutes: Math.max(t.trim() ? 1 : 0, Math.round(words / 200))};
    }
    const htmlToText = h => { if (typeof DOMParser === 'undefined') return String(h || '').replace(/<[^>]+>/g, ' '); const d = new DOMParser().parseFromString(`<div>${String(h || '').replace(/<\/(p|h\d|li|div|tr)>/gi, '$&\n').replace(/<br\s*\/?>/gi, '\n')}</div>`, 'text/html'); return (d.body.textContent || '').replace(/\n{3,}/g, '\n\n').trim(); };
    ext.textTools = {clean, unaccent, caseOf, counts, htmlToText};
    if (typeof module === 'object' && module.exports) module.exports = ext.textTools;
    if (typeof document === 'undefined') return;

    const toast = (m, k) => (A().toast ? A().toast(m, k) : console.info(m));
    const readOnly = () => !!(document.body?.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly') || root.LCNDA_GUEST);
    const MAX = 8, LETTERS = 'ABCDEFGH';
    const colors = () => X()?.COLORS || ['#2f6db5', '#c0392b', '#1a7f37', '#8a3ab9', '#b8650a', '#0f7f86', '#a3337a', '#5a6270'];
    const copy = async (t, msg) => { try { await navigator.clipboard.writeText(t); } catch (_) { const a = document.createElement('textarea'); a.value = t; document.body.appendChild(a); a.select(); try { document.execCommand('copy'); } catch (__) {} a.remove(); } toast(msg || T('Copié.')); };
    const dlTxt = (t, n) => { const b = new Blob([t], {type: 'text/plain;charset=utf-8'}); if (ext.downloadBlob) return ext.downloadBlob(b, n); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = n; document.body.appendChild(a); a.click(); a.remove(); };

    /* ═════ prendre un texte dans l'app (le menu de choix commun) ═════ */
    async function fromApp(anchor) {
        const P = root.LCNDA_PICKER || A(); if (!P.openPicker) throw new Error(T('Pas disponible ici.'));
        return new Promise(resolve => {
            const items = [
                {key: 'act', icon: '📜', label: T('Une transcription d’acte…'), run: async () => { const it = await P.openPicker({kind: 'act', title: T('Une transcription d’acte')}); if (!it) return resolve(null); const r = await A().api('act_transcription', {id: it.id}); resolve({name: r.title || it.title, text: r.body || ''}); }},
                {key: 'doc', icon: '📝', label: T('Un document (Traitement de texte)…'), run: async () => { const it = await P.openPicker({kind: 'textdoc', title: T('Un document')}); if (!it) return resolve(null); const r = await A().api('textdoc', {id: it.id}); resolve({name: r.name || it.title, text: (r.data?.sections || []).map(s => htmlToText(s.html)).join('\n\n')}); }},
                {key: 'note', icon: '🗒', label: T('Une note d’une fiche…'), run: async () => { const it = await P.openPicker({kind: 'person', title: T('La fiche de la note')}); if (!it) return resolve(null); const r = await A().api('person', {id: it.id}), notes = (r.notes || []).filter(n => String(n.body || '').trim());
                    if (!notes.length) { toast(T('Cette fiche n’a pas de note.')); return resolve(null); }
                    if (notes.length === 1) return resolve({name: notes[0].title || it.title, text: notes[0].body});
                    UI().menuAt(anchor, notes.slice(0, 30).map(n => ({icon: '🗒', label: (n.title || String(n.body).slice(0, 50)).slice(0, 80), run: () => resolve({name: n.title || it.title, text: n.body})})), {title: T('Quelle note ?'), reorder: false}); }},
            ].map(x => ({...x, run: async () => { try { await x.run(); } catch (e) { toast(e.message || String(e), 'error'); resolve(null); } }}));
            UI().menuAt(anchor, items, {title: T('Prendre dans l’app'), id: 'petits-outils:texte-source'});
        });
    }

    /* ═════ la fenêtre ═════ */
    function open(o = {}) {
        const pref = ext.petitsOutils?.getPart?.('texte') || {};
        const S = {tab: o.tab || pref.tab || 'compare', srcs: (o.texts || []).slice(0, MAX).map((t, i) => ({name: t.name || T('Texte {l}', {l: LETTERS[i]}), text: t.text || ''})), base: 0, loose: pref.loose !== false, parts: [], view: 'merge', work: ''};
        while (S.srcs.length < 2) S.srcs.push({name: T('Texte {l}', {l: LETTERS[S.srcs.length]}), text: ''});
        document.querySelector('dialog.po-txt')?.close();
        const dlg = document.createElement('dialog'); dlg.className = 'modal po-dlg po-txt'; dlg.dataset.noFoot = '1'; dlg.setAttribute('aria-labelledby', 'po-txt-h');
        const tabs = [['compare', '↔ Comparer plusieurs textes'], ['clean', '🧹 Nettoyer, accents, majuscules, compter']];
        dlg.innerHTML = `<div class="po-head"><h2 id="po-txt-h">🔤 ${esc(T('Outils texte'))}</h2><span class="spacer"></span><button type="button" class="icon-button" data-tx="close" aria-label="${esc(T('Fermer'))}" title="${esc(T('Fermer'))}">×</button></div>
            <div class="po-body">${UI().segmented({label: T('Outils texte'), cls: 'po-tabs', items: tabs.map(([k, l]) => ({on: k === S.tab, attrs: `data-tx-tab="${k}"`, html: esc(T(l))}))})}
            <section data-tx-pane="compare"><p class="muted small">${esc(T('Colle 2 à 8 textes (ou prends-les dans l’app) : ce qui est pareil partout reste en clair ; chaque différence montre ce que dit chaque texte, et « ✓ garder » choisit le mot à garder.'))}</p>
                <div class="po-srcs" data-tx-srcs></div>
                <div class="po-row"><button type="button" class="button small secondary" data-tx="add">＋ ${esc(T('Un texte de plus'))}</button>
                    <label class="checkbox-line"><input type="checkbox" data-tx-loose> ${esc(T('Sans tenir compte des majuscules, accents et ponctuation'))}</label></div>
                <p class="po-hint">${esc(T('✓ coché : « Maître, » = « maitre » (on voit les vraies différences) · ✗ décoché : chaque virgule compte'))}</p>
                <div class="po-row"><button type="button" class="button small" data-tx="run">↔ ${esc(T('Comparer'))}</button><span class="muted small" data-tx-sum aria-live="polite"></span></div>
                <div data-tx-res hidden><div class="po-row">${UI().segmented({label: T('Vue', {ctx: 'view'}), items: [['merge', '🧩 Fusion mot par mot'], ['side', '⇄ Côte à côte (2 textes)']].map(([k, l]) => ({on: k === S.view, attrs: `data-tx-view="${k}"`, html: esc(T(l))}))})}
                    <button type="button" class="button small secondary" data-tx="major" title="${esc(T('Dans chaque différence, ce que disent le plus de textes'))}">🗳 ${esc(T('La majorité'))}</button></div>
                    <div class="po-legend" data-tx-legend></div><div class="po-cmp" data-tx-cmp></div>
                    <h3 class="po-h3">${esc(T('Le texte gardé'))}</h3><textarea class="po-ta" data-tx-merged rows="6" aria-label="${esc(T('Le texte gardé'))}"></textarea>
                    <div class="po-row"><button type="button" class="button small secondary" data-tx="copy">⧉ ${esc(T('Copier'))}</button><button type="button" class="button small secondary" data-tx="dl">⤓ .txt</button>${readOnly() ? '' : `<button type="button" class="button small secondary" data-tx="keep" aria-haspopup="menu">📝 ${esc(T('Garder…'))}</button>`}</div></div></section>
            <section data-tx-pane="clean" hidden><textarea class="po-ta" data-tx-work rows="10" aria-label="${esc(T('Le texte à travailler'))}" placeholder="${esc(T('Colle ici un texte…'))}"></textarea>
                <p class="muted small" data-tx-count aria-live="polite"></p>
                <div class="po-row"><button type="button" class="button small" data-tx-op="clean">🧹 ${esc(T('Nettoyer'))}</button><button type="button" class="button small secondary" data-tx-op="unaccent">${esc(T('é → e Enlever les accents'))}</button>
                    <button type="button" class="button small secondary" data-tx-op="upper">${esc(T('MAJUSCULES'))}</button><button type="button" class="button small secondary" data-tx-op="lower">${esc(T('minuscules'))}</button><button type="button" class="button small secondary" data-tx-op="title">${esc(T('Une Majuscule Par Mot'))}</button><button type="button" class="button small secondary" data-tx-op="sentence">${esc(T('Majuscule en début de phrase'))}</button></div>
                <p class="po-hint">${esc(T('🧹 Nettoyer : espaces en trop, lignes coupées au milieu d’une phrase (texte copié d’un PDF), mots coupés « Bap-tiste » en fin de ligne, lignes vides en trop. Chaque bouton se défait avec « ↶ Annuler ».'))}</p>
                <div class="po-row"><button type="button" class="button small secondary" data-tx="wcopy">⧉ ${esc(T('Copier'))}</button><button type="button" class="button small secondary" data-tx="wdl">⤓ .txt</button><button type="button" class="button small secondary" data-tx="wcmp">↔ ${esc(T('Comparer avec un autre texte'))}</button></div></section></div>`;
        document.body.appendChild(dlg);
        const $ = s => dlg.querySelector(s);
        $('[data-tx-loose]').checked = S.loose;
        const savePref = () => ext.petitsOutils?.setPart?.('texte', {tab: S.tab, loose: S.loose});
        const dot = i => `<span class="po-dot" style="background:${colors()[i % 8]}" aria-hidden="true"></span>`;
        const paintSrcs = () => {
            $('[data-tx-srcs]').innerHTML = S.srcs.map((s, i) => `<div class="po-src-card" style="--c:${colors()[i % 8]}"><div class="po-row">${dot(i)}<b>${LETTERS[i]}</b><input type="text" maxlength="80" value="${esc(s.name)}" data-tx-name="${i}" aria-label="${esc(T('Nom du texte {l}', {l: LETTERS[i]}))}">
                ${readOnly() ? '' : `<button type="button" class="button small secondary" data-tx-from="${i}" aria-haspopup="menu" title="${esc(T('Une transcription, un document, une note'))}">📂 ${esc(T('Prendre dans l’app…'))}</button>`}
                <label class="po-base"><input type="radio" name="po-tx-base" data-tx-base="${i}" ${S.base === i ? 'checked' : ''}> ${esc(T('référence'))}</label>
                ${S.srcs.length > 2 ? `<button type="button" class="icon-button small" data-tx-del="${i}" aria-label="${esc(T('Retirer ce texte'))}" title="${esc(T('Retirer ce texte'))}">×</button>` : ''}</div>
                <textarea class="po-ta" rows="4" data-tx-src="${i}" aria-label="${esc(T('Texte {l}', {l: LETTERS[i]}))}" placeholder="${esc(T('Colle le texte {l} ici…', {l: LETTERS[i]}))}">${esc(s.text)}</textarea></div>`).join('');
            $('[data-tx="add"]').disabled = S.srcs.length >= MAX;
        };
        /** les différences : chaque variante (les textes qui la disent ensemble), « ✓ garder » */
        const paintCmp = () => {
            const P = S.parts, box = $('[data-tx-cmp]'), n = S.srcs.length;
            $('[data-tx-legend]').innerHTML = S.srcs.map((s, i) => `<span class="po-leg">${dot(i)}${LETTERS[i]} · ${esc(s.name)}${i === S.base ? ` <small>(${esc(T('référence'))})</small>` : ''}</span>`).join('');
            if (S.view === 'side' && n === 2 && UI().versionsDiff) { const d = UI().versionsDiff(S.srcs[0].text, S.srcs[1].text); box.innerHTML = `<div class="po-side2"><div><h4>${dot(0)}A</h4><div class="po-dtext">${d.left}</div></div><div><h4>${dot(1)}B</h4><div class="po-dtext">${d.right}</div></div></div><p class="muted small">${esc(T('{a} mots en plus dans B, {r} mots en moins.', {a: d.added, r: d.removed}))}</p>`; }
            else { let nd = 0; const MAXP = 3000; /* au-delà, la page se figerait : le texte fusionné, en dessous, garde tout */ box.innerHTML = `<div class="po-dtext">${P.slice(0, MAXP).map((p, k) => { // nd : le n° de la différence (avant : recompté à chaque passage, très lent sur un long texte)
                if (p.same) return esc(p.text).replace(/\n/g, '<br>') + ' ';
                const groups = new Map(); p.opts.forEach((t, r) => { const key = t.trim(); if (!groups.has(key)) groups.set(key, []); groups.get(key).push(r); });
                const chosen = (p.opts[p.pick] ?? '').trim();
                return `<span class="po-diff" role="group" aria-label="${esc(T('Différence {n}', {n: ++nd}))}">${[...groups].map(([t, rs]) => `<button type="button" class="po-var${t === chosen ? ' is-on' : ''}" data-tx-pick="${k}:${rs[0]}" aria-pressed="${t === chosen}" title="${esc(T('✓ garder cette version'))}">${rs.map(r => dot(r)).join('')}<small>${rs.map(r => LETTERS[r]).join(', ')}</small> ${t ? esc(t) : `<i>${esc(T('(rien)'))}</i>`}${t === chosen ? ' ✓' : ''}</button>`).join('')}</span> `;
            }).join('')}</div>${P.length > MAXP ? `<p class="muted small">${esc(T('Texte très long : seuls les {n} premiers passages sont montrés ici. Le texte fusionné, en dessous, contient tout.', {n: MAXP}))}</p>` : ''}`; }
            dlg.querySelectorAll('[data-tx-view="side"]').forEach(b => { b.disabled = n !== 2; b.title = n !== 2 ? T('Seulement avec deux textes') : ''; });
            $('[data-tx-merged]').value = X().textOf(P);
        };
        const run = () => {
            if (!X()?.merge) throw new Error(T('Le comparateur n’est pas chargé.'));
            const texts = S.srcs.map(s => s.text); if (texts.filter(t => t.trim()).length < 2) throw new Error(T('Colle au moins deux textes.'));
            S.parts = X().merge(texts, {base: S.base, loose: S.loose});
            const diffs = S.parts.filter(p => !p.same).length, same = S.parts.filter(p => p.same).reduce((s, p) => s + (p.text.match(/\S+/g) || []).length, 0);
            $('[data-tx-sum]').textContent = diffs ? T('{w} mots pareils partout · {d} différences', {w: same, d: diffs}) : T('Les textes disent la même chose.');
            $('[data-tx-res]').hidden = false; paintCmp();
        };
        const paintCount = () => { const c = counts($('[data-tx-work]').value); $('[data-tx-count]').textContent = T('{w} mots · {c} caractères ({s} sans les espaces) · {l} lignes · {p} paragraphes · {ph} phrases · lecture ≈ {m} min', {w: c.words, c: c.chars, s: c.charsNoSpace, l: c.lines, p: c.paragraphs, ph: c.sentences, m: c.minutes}); };
        const setTab = k => { S.tab = k; dlg.querySelectorAll('[data-tx-pane]').forEach(p => { p.hidden = p.dataset.txPane !== k; }); dlg.querySelectorAll('[data-tx-tab]').forEach(b => UI().segMark?.(b, b.dataset.txTab === k)); savePref(); };
        const keepMenu = b => UI().menuAt(b, [
            {key: 'note', icon: '🗒', label: T('Comme note d’une fiche…'), run: async () => { const t = $('[data-tx-merged]').value.trim(); if (!t) throw new Error(T('Le texte est vide.')); const it = await (root.LCNDA_PICKER || A()).openPicker({kind: 'person', title: T('La fiche de la note')}); if (!it) return;
                const r = await A().api('add_note', {}, {method: 'POST', body: {person_id: it.id, title: T('Texte comparé'), body: t}}); const id = Number((r?.result || r)?.id || r?.note?.id || 0);
                A().undoToast ? A().undoToast(T('Note ajoutée à la fiche.'), {undo: async () => { if (id) await A().api('delete_note', {}, {method: 'POST', body: {id}}); }}) : toast(T('Note ajoutée à la fiche.')); }},
            {key: 'doc', icon: '📝', label: T('Comme nouveau document (Traitement de texte)'), run: async () => { const t = $('[data-tx-merged]').value.trim(); if (!t) throw new Error(T('Le texte est vide.'));
                const html = t.split(/\n{2,}/).map(p => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join(''); const r = await A().api('save_textdoc', {}, {method: 'POST', body: {name: T('Texte comparé'), kind: 'doc', data: {v: 1, sections: [{html}]}}}); const id = Number((r.result || r).id || 0);
                A().undoToast ? A().undoToast(T('Document créé : « Texte comparé ».'), {undo: async () => { if (id) await A().api('delete_textdoc', {}, {method: 'POST', body: {id}}); }}) : toast(T('Document créé.')); }},
        ].map(x => ({...x, run: async () => { try { await x.run(); } catch (e) { toast(e.message || String(e), 'error'); } }})), {title: T('Garder le texte'), id: 'petits-outils:texte-garder'});
        let workUndo = null;
        dlg.addEventListener('click', async e => {
            if (e.target === dlg) return;
            const t = e.target;
            try {
                const tb = t.closest('[data-tx-tab]'); if (tb) return setTab(tb.dataset.txTab);
                const vb = t.closest('[data-tx-view]'); if (vb && !vb.disabled) { S.view = vb.dataset.txView; UI().segPick?.(vb); return paintCmp(); }
                const pk = t.closest('[data-tx-pick]'); if (pk) { const [k, r] = pk.dataset.txPick.split(':').map(Number); S.parts[k].pick = r; delete S.parts[k].custom; paintCmp(); dlg.querySelector(`[data-tx-pick="${k}:${r}"]`)?.focus(); return; }
                const fr = t.closest('[data-tx-from]'); if (fr) { const i = Number(fr.dataset.txFrom), got = await fromApp(fr); if (got) { S.srcs[i] = {name: String(got.name || S.srcs[i].name).slice(0, 80), text: got.text || ''}; paintSrcs(); } return; }
                const dl = t.closest('[data-tx-del]'); if (dl) { const i = Number(dl.dataset.txDel), s = S.srcs.splice(i, 1)[0]; if (S.base >= S.srcs.length) S.base = 0; paintSrcs(); A().undoToast?.(T('Texte retiré'), {undo: () => { S.srcs.splice(i, 0, s); paintSrcs(); }}); return; }
                const op = t.closest('[data-tx-op]'); if (op) { const w = $('[data-tx-work]'), before = w.value, k = op.dataset.txOp; w.value = k === 'clean' ? clean(before) : k === 'unaccent' ? unaccent(before) : caseOf(before, k); paintCount();
                    if (w.value !== before) { workUndo = before; A().undoToast?.(T('Texte changé'), {undo: () => { w.value = workUndo ?? w.value; paintCount(); }}); } else toast(T('Rien à changer.')); return; }
                const k = t.closest('[data-tx]')?.dataset.tx; if (!k) return;
                if (k === 'close') return dlg.close();
                if (k === 'add') { if (S.srcs.length < MAX) { S.srcs.push({name: T('Texte {l}', {l: LETTERS[S.srcs.length]}), text: ''}); paintSrcs(); dlg.querySelector(`[data-tx-src="${S.srcs.length - 1}"]`)?.focus(); } return; }
                if (k === 'run') return run();
                if (k === 'major') { X().majority(S.parts, S.base, S.loose); return paintCmp(); }
                if (k === 'copy') return copy($('[data-tx-merged]').value);
                if (k === 'dl') return dlTxt($('[data-tx-merged]').value, 'texte-compare.txt');
                if (k === 'keep') return keepMenu(t.closest('button'));
                if (k === 'wcopy') return copy($('[data-tx-work]').value);
                if (k === 'wdl') return dlTxt($('[data-tx-work]').value, 'texte.txt');
                if (k === 'wcmp') { S.srcs[0] = {name: T('Texte {l}', {l: 'A'}), text: $('[data-tx-work]').value}; paintSrcs(); setTab('compare'); dlg.querySelector('[data-tx-src="1"]')?.focus(); }
            } catch (err) { toast(err.message || String(err), 'error'); }
        });
        dlg.addEventListener('input', e => { const d = e.target.dataset;
            if (d.txSrc != null) S.srcs[Number(d.txSrc)].text = e.target.value; else if (d.txName != null) S.srcs[Number(d.txName)].name = e.target.value; else if (d.txWork != null || e.target.matches('[data-tx-work]')) paintCount();
            else if (e.target.matches('[data-tx-loose]')) { S.loose = e.target.checked; savePref(); }
        });
        dlg.addEventListener('change', e => { if (e.target.dataset.txBase != null) { S.base = Number(e.target.dataset.txBase); } });
        dlg.addEventListener('close', () => dlg.remove());
        paintSrcs(); setTab(S.tab); paintCount(); dlg.showModal();
        dlg._txt = {state: S, run};
        return dlg;
    }
    ext.textTools.open = open;
    const reg = o => (ext.petitsOutils?.add ? ext.petitsOutils.add(o) : (ext.petitsOutils ||= {_pending: [], add(x) { this._pending.push(x); }}).add(o));
    reg({key: 'texte', group: 'textes', icon: '🔤', title: 'Outils texte', desc: 'Comparer plusieurs textes, nettoyer, accents, majuscules, compter', open: () => open(), words: 'comparer diff difference fusion transcription nettoyer accent majuscule compter mots caracteres'});
})();
