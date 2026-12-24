/* LCNDA — 🧩 Champs des blocs, lot F : textes, médias, recherche, contexte (registre window.LCNDA_FIELDS, heritage-champs-registre.js ;
 * serveur : lib/champs_plus_f.php). Essais : tests/test-champs-plus-f.js
 *
 * Sortes nouvelles : 72 🌳 arbre de décision · 76 🧾 texte à trous rempli depuis la fiche (75 « résumé des autres champs » = son réglage)
 *   · 78 👗 photo datée par la mode (l'🔎 enquête photo relue, « 👗 Dater par la mode » = la source de données de l'app) · 81 🏠 plan de maison
 *   · 95 ⚖️ partage d'héritage (fractions exactes, total = 1 vérifié) · 110 🛡 blason (les blasons de l'app) · 111 🧬 segments ADN 🔒
 *   · 112 🧬 haplogroupe 🔒 · 116 🌍 sources à consulter (« Où chercher ? » ; déjà cherchées = cochées toutes seules) · 118 📶 avancement (calculé)
 *   · 120-124 📅 « Ce jour-là » : UNE sorte, des cases (météo, ce jour-là dans le monde, lune, fêtes et jours fériés, population) ; elle lit
 *     les données déjà dans l'app (↗ la source de chacune) et dit « pas installé » sinon ; rien en ligne.
 * Réglages de sortes existantes (pas de sorte en plus) : 79 photo de groupe = 🏷 Image annotée + « chaque zone = une personne de l'app »
 *   (vignettes nommées ; jamais de recherche de visages) · 80 comparer deux écritures = ◧ Avant / après + « comparer deux écritures »
 *   · 134 grille à cocher et 135 ligne du bas (somme, moyenne…) et total par ligne = réglages du ▦ Tableau (sans jamais exécuter de formule)
 *   · 82 mini-arbre = « 🤖 Calculé par l'app » → 🌳 Mini-arbre (3 générations) ; 83 mini-frise : existait déjà (🗺 Tous ses lieux, 🧭 Sa vie à
 *     côté de son époque).
 * Réglages communs à tout champ (ajoutés à LCNDA_FIELDS.settingsHtml / inputHtml / readAll / bindForm / valueHtml, sans toucher au registre) :
 *   88 🕓 historique des valeurs + « ↶ Remettre » · 89 🖨 masqué à l'impression · 90 💬 commentaire · 86 🤖 proposé par l'assistant IA de
 *   l'ordinateur (à valider ; seulement si l'assistant est allumé) · 87 📷 lu dans une image (OCR de l'app, à vérifier).
 */
(() => {
    'use strict';
    const ndName = (p, legacy, o) => (globalThis.LCNDA_NOMS_DATES?.nameOr ? globalThis.LCNDA_NOMS_DATES.nameOr(p, legacy, o) : legacy); // ✍️ Noms et dates : sans réglage, le nom comme avant
    const F = window.LCNDA_FIELDS; if (!F) return;
    const {esc, T, fold, obj, arr, nf, parseDate, dateText} = F;
    const ext = () => window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const K = () => ext().champsKit || {};
    const val = (box, name) => box.querySelector(`[name="${name}"]`);
    const fire = el => el?.dispatchEvent(new Event('input', {bubbles: true}));
    const changed = box => box.dispatchEvent(new Event('fx-change', {bubbles: true}));
    const ro = () => F.readOnly();
    const json = (s, d) => { try { return JSON.parse(s); } catch (_) { return d; } };
    const undo = (msg, back, again) => (A().undoToast ? A().undoToast(msg, {undo: back, redo: again}) : A().toast?.(msg));
    const toast = (m, k) => A().toast?.(m, k);
    const post = (action, body) => A().api(action, {}, {method: 'POST', body}).then(r => (r && r.result !== undefined ? r.result : r));
    const detailOf = ctx => ctx?.detail || A().state?.currentPerson || null;
    const link = (url, txt) => (/^https:\/\/[^\s<>"']+$/.test(String(url || '')) ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(txt)} ↗</a>` : esc(txt));
    const lab = (txt, inner, cls = 'h-fx-sub') => `<label class="${cls}">${esc(T(txt))}${inner}</label>`;
    const btn = (attrs, txt, title) => `<button type="button" class="icon-button" ${attrs} title="${esc(title)}" aria-label="${esc(title)}">${txt}</button>`;
    const mediaSrc = f => (K().mediaSrc ? K().mediaSrc(f) : `media/${encodeURIComponent(f || '')}`);
    const pickMedia = (id, type) => (K().pickMedia ? K().pickMedia(id, type) : '');
    const pickPerson = (id, title) => (window.LCNDA_PICKER?.pickerField ? window.LCNDA_PICKER.pickerField({name: '', hiddenName: false, kind: 'person', value: Number(id) > 0 ? {id: Number(id), kind: 'person', title: title || ''} : null, allowCreate: false}) : '');
    const itemName = it => String(it?.title || it?.label || ndName(it || {}, [it?.first_name, it?.last_name].filter(Boolean).join(' ')) || '').trim();
    const num = v => { const s = String(v ?? '').replace(/[\s  ]/g, '').replace(',', '.'); const n = Number(s); return s !== '' && Number.isFinite(n) ? n : ''; };
    const lines = s => String(s || '').split('\n').map(x => x.trim()).filter(Boolean);
    const DATA_V = 2, memo = {};
    async function readMaybeGz(r) {
        const buf = new Uint8Array(await r.arrayBuffer());
        if (buf[0] !== 0x1f || buf[1] !== 0x8b) return JSON.parse(new TextDecoder().decode(buf));
        if (typeof DecompressionStream === 'undefined') return null;
        return JSON.parse(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
    }
    /** un fichier de données livré avec l'app (assets/data), lu une fois */
    const getData = file => (memo[file] ||= fetch(`assets/data/${file}?v=${DATA_V}`, {credentials: 'same-origin'}).then(r => (r.ok ? readMaybeGz(r) : null)).catch(() => null));
    /** un morceau rempli plus tard (données lues à la demande) : dès qu'il est dans la page — la fiche peut poser son HTML après coup */
    const MOUNT = new Map(); let mountTm = 0;
    const runMounts = () => { mountTm = 0; for (const [id, fn] of MOUNT) { const el = document.getElementById(id); if (el) { MOUNT.delete(id); try { fn(el); } catch (e) { console.warn(e); } } } while (MOUNT.size > 300) MOUNT.delete(MOUNT.keys().next().value); };
    const soonMount = () => { if (!mountTm) mountTm = requestAnimationFrame(runMounts); };
    const mount = fn => { const id = `fxf${Math.random().toString(36).slice(2, 10)}`; MOUNT.set(id, fn); setTimeout(soonMount, 0); return id; };
    new MutationObserver(() => { if (MOUNT.size) soonMount(); }).observe(document.documentElement, {childList: true, subtree: true});
    /** reprendre une sorte déjà déclarée (même façon que heritage-champs-plus-c.js) : over(ancienne) → ce qui change */
    function extend(type, over) { const old = F.get(type); if (!old) return; const d = {}; Object.keys(old).forEach(k => { d[k] = old[k]; }); Object.getOwnPropertyNames(Object.getPrototypeOf(old)).forEach(k => { if (!(k in d)) d[k] = old[k]; }); F.register(Object.assign(d, over(old))); }

    /* ═════════ les styles (bordures noires, coins carrés, rien ne déborde à 390 px, thème sombre par les variables de l'app) ═════════ */
    if (!document.getElementById('h-fxf-css')) {
        const st = document.createElement('style'); st.id = 'h-fxf-css';
        st.textContent = `.h-fxf{display:grid;grid-template-columns:minmax(0,1fr);gap:6px;min-width:0}
.h-fxf input:not([type=checkbox]):not([type=radio]),.h-fxf select,.h-fxf textarea{width:100%;min-width:0;box-sizing:border-box}
.h-fxf-row{display:flex;flex-wrap:wrap;gap:6px;align-items:end;min-width:0}.h-fxf-row>*{min-width:0;flex:1 1 7em}.h-fxf-row>.icon-button{flex:0 0 auto}
.h-fxf-list{list-style:none;margin:0;padding:0;display:grid;gap:6px}.h-fxf-list>li{border:2px solid var(--ink);padding:6px;display:grid;gap:4px;min-width:0}
.h-fxf-bar{display:flex;flex-wrap:wrap;gap:6px;align-items:center;min-width:0}
.h-fxf-q{font-weight:700;overflow-wrap:anywhere}.h-fxf-steps{margin:0;padding-left:1.4em;overflow-wrap:anywhere}.h-fxf-end{border:2px solid var(--ink);padding:4px 8px;font-weight:700;box-shadow:3px 3px 0 var(--blue,#2f6fde);overflow-wrap:anywhere}
.h-fxf-fill{overflow-wrap:anywhere;line-height:1.5;white-space:pre-line}.h-fxf-fill mark{background:transparent;border-bottom:2px dotted var(--blue,#2f6fde);color:inherit}.h-fxf-fill .is-hole{border-bottom:2px dashed var(--ink);padding:0 .6em}
.h-fxf-plan{display:grid;gap:8px}.h-fxf-floor{display:flex;flex-wrap:wrap;gap:4px;align-items:flex-start;min-width:0}
.h-fxf-room{border:2px solid var(--ink);padding:4px 6px;min-width:5.5em;max-width:100%;box-sizing:border-box;overflow-wrap:anywhere;font-size:.92em;background:var(--card-bg,transparent)}
.h-fxf-meter{border:2px solid var(--ink);height:14px;min-width:0}.h-fxf-meter>span{display:block;height:100%;background:var(--blue,#2f6fde)}
.h-fxf-ok{color:#11632f}.h-fxf-bad{color:#a8071a}:root[data-theme="dark"] .h-fxf-ok{color:#7fdc9e}:root[data-theme="dark"] .h-fxf-bad{color:#ff8a8a}
.h-fxf-tbl{border-collapse:collapse;width:100%;font-size:.92em}.h-fxf-tbl th,.h-fxf-tbl td{border:1px solid var(--ink);padding:2px 6px;text-align:left;overflow-wrap:anywhere}
.h-fxf-scroll{overflow-x:auto;max-width:100%}
.h-fxf-chr{position:relative;height:10px;border:1px solid var(--ink);min-width:0}.h-fxf-chr>span{position:absolute;top:0;bottom:0;background:var(--blue,#2f6fde)}
.h-fxf-vign{list-style:none;margin:6px 0 0;padding:0;display:flex;flex-wrap:wrap;gap:8px}.h-fxf-vign li{width:6.5em;display:grid;gap:2px;text-align:center;font-size:.88em;overflow-wrap:anywhere}
.h-fxf-crop{display:block;width:6.5em;height:6.5em;border:2px solid var(--ink);background-repeat:no-repeat;box-sizing:border-box}.h-fxf-crop.is-hid{background:repeating-linear-gradient(45deg,var(--paper,#eee),var(--paper,#eee) 6px,transparent 6px,transparent 12px)}
.h-fxf-cmp{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px}.h-fxf-cmp figure{margin:0;border:2px solid var(--ink);padding:4px;min-width:0}.h-fxf-cmp img{width:100%;height:auto;display:block}
@media (max-width:560px){.h-fxf-cmp{grid-template-columns:minmax(0,1fr)}}
.h-fxf-day{list-style:none;margin:0;padding:0;display:grid;gap:6px}.h-fxf-day>li{border-left:4px solid var(--ink);padding:2px 8px;overflow-wrap:anywhere;min-width:0}.h-fxf-day small{display:block}
.h-fxf-tree{display:grid;gap:4px;min-width:0}.h-fxf-tree .h-fxf-gen{display:flex;flex-wrap:wrap;gap:4px;justify-content:center}.h-fxf-tree .h-fxf-p{border:2px solid var(--ink);padding:2px 6px;font-size:.88em;flex:1 1 7em;max-width:14em;text-align:center;overflow-wrap:anywhere}
.h-fxf-tree .is-root{box-shadow:3px 3px 0 var(--blue,#2f6fde);font-weight:700}
.h-fxf-note{font-size:.9em;border-left:3px solid var(--ink);padding-left:6px;margin-top:2px;white-space:pre-line;overflow-wrap:anywhere}.h-fxf-flag{display:inline-block;border:1px solid var(--ink);padding:0 4px;font-size:.82em;margin-left:4px}
.h-fxf-tools{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:4px}.h-fxf-tools textarea{width:100%;min-width:0;box-sizing:border-box}
.h-fxf-hist{list-style:none;margin:0;padding:0;display:grid;gap:6px}.h-fxf-hist li{border:2px solid var(--ink);padding:6px;display:grid;gap:4px;overflow-wrap:anywhere}
.h-fxf-tg td.is-check{text-align:center}.h-fxf-tg tfoot td{font-weight:700;border-top:2px solid var(--ink)}
@media print{.data-row:has(.h-fxf-noprint),.h-gp-cell:has(.h-fxf-noprint),.h-fxf-noprint,[data-fxf-histbtn]{display:none!important}}`;
        document.head.appendChild(st);
    }

    /* ═════════════════════════ 72 🌳 Arbre de décision ═════════════════════════
     * Le réglage « tree » : une question par ligne, ses réponses dessous avec « - réponse : suite » ; une suite qui finit par « ? » est une
     * nouvelle question (ses réponses plus en retrait), sinon c'est la conclusion. */
    const TREE0 = 'L’acte est-il signé par lui ?\n- oui : Il savait signer : cherche sa signature dans ses autres actes.\n- non : L’acte dit-il « a déclaré ne savoir signer » ?\n  - oui : Il ne savait sans doute pas écrire.\n  - non : Regarde l’original : la mention a pu être oubliée.';
    function parseTree(src) {
        const ls = String(src || '').split('\n').map(l => ({ind: l.replace(/\t/g, '  ').match(/^\s*/)[0].length, t: l.trim()})).filter(l => l.t);
        if (!ls.length) return null;
        const root = {q: ls[0].t.replace(/^[-–•*]\s*/, ''), ans: []}, stack = [{ind: -1, node: root}];
        ls.slice(1).forEach(l => {
            const m = l.t.match(/^[-–•*]\s*(.+?)\s*(?::|→|->)\s*(.*)$/) || l.t.match(/^[-–•*]\s*(.+)$/); if (!m) return;
            while (stack.length > 1 && stack[stack.length - 1].ind >= l.ind) stack.pop();
            const rest = String(m[2] || '').trim(), a = {a: m[1].trim(), end: '', next: null};
            if (/\?\s*$/.test(rest)) a.next = {q: rest, ans: []}; else a.end = rest;
            stack[stack.length - 1].node.ans.push(a);
            if (a.next) stack.push({ind: l.ind, node: a.next});
        });
        return root;
    }
    function walk(tree, path) {
        const steps = []; let n = tree, end = '';
        for (const i of arr(path)) { if (!n || !n.ans[i]) break; const a = n.ans[i]; steps.push([n.q, a.a]); if (a.next) n = a.next; else { end = a.end; n = null; break; } }
        return {steps, end, at: n};
    }
    const pathOf = v => arr(obj(v).path).map(Number).filter(Number.isInteger);
    function decisionUi(f, path) {
        const tree = parseTree(f.tree || TREE0), w = walk(tree, path);
        if (!tree) return `<p class="muted">${esc(T('Écris les questions dans l’Éditeur de blocs.'))}</p>`;
        return `${w.steps.length ? `<ol class="h-fxf-steps">${w.steps.map(([q, a], i) => `<li>${esc(q)} <b>${esc(a)}</b> ${ro() ? '' : btn(`data-fxf-dback="${i}"`, '↶', T('Revenir à cette question'))}</li>`).join('')}</ol>` : ''}
            ${w.at ? `<p class="h-fxf-q">${esc(w.at.q)}</p><div class="h-fxf-bar">${w.at.ans.map((a, i) => `<button type="button" class="button small secondary" data-fxf-dans="${i}">${esc(a.a)}</button>`).join('')}</div>` : ''}
            ${w.end ? `<p class="h-fxf-end">⇒ ${esc(w.end)}</p>` : ''}`;
    }
    F.register({type: 'decision', icon: '🌳', label: 'Arbre de décision', help: 'Des questions qui mènent pas à pas à une conclusion (oui → …, non → …)', cat: 'text', full: true,
        defaults: () => ({tree: TREE0}),
        editorHtml: f => `<label class="span-2">${esc(T('Les questions et leurs réponses'))} <small>(${esc(T('une question par ligne ; dessous « - réponse : suite » ; une suite qui finit par « ? » est une nouvelle question, plus en retrait'))})</small><textarea rows="6" data-be="tree">${esc(f.tree ?? TREE0)}</textarea></label>`,
        valueEditorHtml: (f, v, c) => `<div class="h-fxf" data-fxf-dec><input type="hidden" name="${c.name}" value="${esc(JSON.stringify(pathOf(v)))}"><div data-fxf-dui>${decisionUi(f, pathOf(v))}</div>${lab('Note (facultatif)', `<input name="${c.name}_note" maxlength="1000" value="${esc(obj(v).note || '')}">`)}</div>`,
        bind: (box, f, c) => box.addEventListener('click', e => {
            const h = val(box, c.name); if (!h) return; const path = json(h.value, []), before = h.value;
            const a = e.target.closest('[data-fxf-dans]'), b = e.target.closest('[data-fxf-dback]'); if (!a && !b) return;
            const draw = p => { h.value = JSON.stringify(p); box.querySelector('[data-fxf-dui]').innerHTML = decisionUi(f, p); fire(h); };
            if (a) draw([...path, Number(a.dataset.fxfDans)]);
            else { draw(path.slice(0, Number(b.dataset.fxfDback))); undo(T('Retour à une question'), () => draw(json(before, []))); }
        }),
        readValue: (box, f, c) => { const h = val(box, c.name); if (!h) return undefined; const path = json(h.value, []), note = (val(box, `${c.name}_note`)?.value || '').trim(); return path.length || note ? {path, note} : ''; },
        isEmpty: (f, v) => !pathOf(v).length && !obj(v).note,
        renderHtml: (f, v) => { const w = walk(parseTree(f.tree || TREE0), pathOf(v)), o = obj(v); if (!w.steps.length && !o.note) return '';
            return `<div class="h-fxf"><ol class="h-fxf-steps">${w.steps.map(([q, a]) => `<li>${esc(q)} <b>${esc(a)}</b></li>`).join('')}</ol>${w.end ? `<p class="h-fxf-end">⇒ ${esc(w.end)}</p>` : w.at ? `<small class="muted">${esc(T('Pas encore de conclusion.'))}</small>` : ''}${o.note ? `<small>${esc(o.note)}</small>` : ''}</div>`; },
        toText: (f, v) => { const w = walk(parseTree(f.tree || TREE0), pathOf(v)), o = obj(v); return [w.steps.map(([q, a]) => `${q} ${a}`).join(' → '), w.end ? `⇒ ${w.end}` : '', o.note ? `(${o.note})` : ''].filter(Boolean).join(' '); }});
    F.parseTree = parseTree; // pour les essais

    /* ═════════════════════════ 76 🧾 Texte à trous (+ 75 résumé des autres champs) ═════════════════════════ */
    const TPL0 = '{prénom} {nom}, {métier}, est né(e) le {naissance} à {lieu de naissance}. Fils ou fille de {père} et de {mère}.';
    const evOf = (d, tags) => arr(d?.events).find(e => tags.includes(e.gedcom_tag)) || null;
    const nameOf = p => ndName(p || {}, [p?.first_name, p?.last_name].filter(Boolean).join(' '));
    /** les trous que la fiche sait remplir (mots simples, sans accents ni majuscules) */
    function fromFiche(d, word) {
        const p = d?.person || {}, w = fold(word), dt = tags => evOf(d, tags)?.date_text || '', pl = tags => evOf(d, tags)?.place_name || '';
        const par = g => nameOf(arr(d?.parents).find(x => x.gender === g));
        switch (w) {
            case 'prenom': return p.first_name || ''; case 'nom': return p.last_name || ''; case 'nom complet': return nameOf(p);
            case 'naissance': return dt(['BIRT', 'CHR', 'BAPM']); case 'lieu de naissance': return pl(['BIRT', 'CHR', 'BAPM']);
            case 'deces': return dt(['DEAT', 'BURI']); case 'lieu de deces': return pl(['DEAT', 'BURI']);
            case 'mariage': return dt(['MARR']); case 'lieu de mariage': return pl(['MARR']);
            case 'metier': return p.occupation || ''; case 'pere': return par('male'); case 'mere': return par('female');
            case 'conjoint': return nameOf(arr(d?.partners)[0]); case 'enfants': return arr(d?.children).length ? String(arr(d.children).length) : '';
            default: return '';
        }
    }
    const SKIP_SUM = ['filltext', 'progress', 'section', 'helptext', 'privnote', 'map', 'widget', 'stat', 'auto', 'dayctx', 'qrcode'];
    function summaryOf(f, data, fields, ctx) {
        return arr(fields).filter(x => x.key !== f.key && !SKIP_SUM.includes(x.type) && F.fillable(x) && F.condOk(x, data, fields) && !F.isEmpty(x, obj(data)[x.key]))
            .map(x => { const t = F.text(x, obj(data)[x.key], {...ctx, data, fields}); return t ? `${x.label} : ${t}` : ''; }).filter(Boolean);
    }
    /** [{t, auto, hole}] : le modèle découpé, chaque trou rempli par la fiche, par un autre champ du bloc ou à la main */
    function fillParts(f, v, data, fields, ctx) {
        const fill = obj(obj(v).fill), d = detailOf(ctx), out = [], tpl = String(f.tpl ?? TPL0); let last = 0;
        tpl.replace(/\{([^{}]{1,40})\}/g, (m, w, at) => {
            out.push({t: tpl.slice(last, at)}); last = at + m.length;
            const word = w.trim(), other = arr(fields).find(x => x.key !== f.key && fold(x.label) === fold(word));
            const auto = other ? F.text(other, obj(data)[other.key], {...ctx, data, fields}) : fromFiche(d, word);
            out.push(auto ? {t: auto, auto: true, w: word} : fill[word] ? {t: fill[word], w: word} : {t: '', hole: true, w: word});
            return m;
        });
        out.push({t: tpl.slice(last)});
        return out;
    }
    const holesOf = (f, ctx, data, fields) => [...new Set(fillParts(f, {}, data, fields, ctx).filter(p => p.hole).map(p => p.w))];
    const fillHtml = (f, v, data, fields, ctx) => {
        const parts = fillParts(f, v, data, fields, ctx), sum = f.sum ? summaryOf(f, data, fields, ctx) : [];
        const txt = parts.map(p => (p.hole ? `<span class="is-hole" title="${esc(p.w)}">…</span>` : p.auto ? `<mark title="${esc(T('Rempli d’après la fiche'))}">${esc(p.t)}</mark>` : esc(p.t))).join('');
        return `<div class="h-fxf-fill">${String(f.tpl ?? TPL0).trim() ? txt : ''}${sum.length ? `${String(f.tpl ?? TPL0).trim() ? '\n\n' : ''}<span>${sum.map(esc).join('\n')}</span>` : ''}</div>`;
    };
    F.register({type: 'filltext', icon: '🧾', label: 'Texte à trous', help: 'Un texte modèle dont les trous se remplissent d’après la fiche ou les autres champs ; peut résumer tout le bloc', cat: 'text', full: true,
        defaults: () => ({tpl: TPL0, sum: false}),
        editorHtml: f => `<label class="span-2">${esc(T('Le texte modèle'))} <small>(${esc(T('les trous entre accolades, ou le nom d’un autre champ du bloc :'))} {prénom}, {nom}, {nom complet}, {naissance}, {lieu de naissance}, {décès}, {lieu de décès}, {mariage}, {lieu de mariage}, {métier}, {père}, {mère}, {conjoint}, {enfants})</small><textarea rows="4" data-be="tpl">${esc(f.tpl ?? TPL0)}</textarea></label>
            <label class="checkbox-line span-2"><input type="checkbox" data-be="sum" ${f.sum ? 'checked' : ''}> ${esc(T('Ajouter le résumé des autres champs du bloc (mis à jour tout seul)'))}</label>`,
        valueEditorHtml: (f, v, c) => {
            const data = obj(c.entry?.data), holes = holesOf(f, c, data, c.fields), fill = obj(obj(v).fill);
            return `<div class="h-fxf" data-fxf-fill><input type="hidden" name="${c.name}" value="1"><div data-fxf-fprev>${fillHtml(f, v, data, c.fields, c)}</div>
                ${holes.length ? `<p class="muted"><small>${esc(T('Ce que la fiche ne sait pas : à écrire ici.'))}</small></p><div class="h-fxf-row">${holes.map(w => lab(w, `<input data-fxf-hole="${esc(w)}" maxlength="300" value="${esc(fill[w] || '')}">`)).join('')}</div>` : ''}</div>`;
        },
        readValue: (box, f, c) => { if (!val(box, c.name)) return undefined; const fill = {}; box.querySelectorAll('[data-fxf-hole]').forEach(i => { if (i.value.trim()) fill[i.dataset.fxfHole] = i.value.trim(); }); return Object.keys(fill).length ? {fill} : ''; },
        live: (box, f, data, fields) => { const p = box.querySelector('[data-fxf-fprev]'); if (p) p.innerHTML = fillHtml(f, data[f.key], data, fields, {}); },
        isEmpty: () => false, requirable: false,
        renderHtml: (f, v, ctx) => fillHtml(f, v, obj(ctx.data), ctx.fields, ctx),
        toText: (f, v, ctx) => { const parts = fillParts(f, v, obj(ctx?.data), ctx?.fields, ctx || {}); const sum = f.sum ? summaryOf(f, obj(ctx?.data), ctx?.fields, ctx || {}) : []; return [parts.map(p => (p.hole ? '…' : p.t)).join('').trim(), ...sum].filter(Boolean).join('\n'); }});

    /* ═════════════════════════ 78 👗 Photo datée par la mode (et par l'🔎 enquête photo) ═════════════════════════ */
    const yearsText = o => (o.from && o.to && o.from !== o.to ? `${o.from}–${o.to}` : String(o.from || o.to || ''));
    const CERT = {proven: 'prouvé', probable: 'probable', supposed: 'supposé', refuted: 'réfuté'};
    const inqLine = q => { if (!q) return ''; const y = q.text || yearsText(q); return y ? `🔎 ${T('L’enquête photo dit : {d}', {d: y})}${q.certainty && CERT[q.certainty] ? ` (${T(CERT[q.certainty])})` : ''}` : `🔎 ${T('Une enquête photo est ouverte sur cette image (pas encore de date).')}`; };
    const imgBtn = o => (o?.f ? `<button type="button" class="h-fx-cimg" data-fx-zoom="${esc(o.f)}" data-fx-zoom-id="${Number(o.id) || 0}" data-fx-zoom-t="${esc(o.t || '')}" title="${esc(T('🔍 Voir en grand'))}"><img src="${esc(mediaSrc(o.f))}" alt="${esc(o.t || '')}" loading="lazy" style="max-width:100%;max-height:16em"></button>` : '');
    F.register({type: 'photodate', icon: '👗', label: 'Photo datée par la mode', help: 'Une photo de l’app, datée d’après les vêtements, les coiffures, le format : avec l’enquête photo de l’app', cat: 'media',
        valueEditorHtml: (f, v, c) => { const o = obj(v), id = Number(o.id) || 0;
            return `<div class="h-fxf" data-fxf-ph><input type="hidden" name="${c.name}" value="${esc(JSON.stringify(id ? {id, f: o.f || '', t: o.t || ''} : {}))}">${pickMedia(id, 'image')}<div data-fxf-phimg>${imgBtn(o)}</div>
                <div class="h-fxf-row">${lab('Vers (année)', `<input type="number" name="${c.name}_from" min="1820" max="2100" value="${esc(o.from ?? '')}" placeholder="1895">`)}${lab('à (année)', `<input type="number" name="${c.name}_to" min="1820" max="2100" value="${esc(o.to ?? '')}" placeholder="1900">`)}</div>
                ${lab('Les indices (vêtements, coiffure, format, fond…)', `<textarea rows="2" name="${c.name}_clues" maxlength="1500">${esc(o.clues || '')}</textarea>`)}
                <p class="muted" data-fxf-phinq>${esc(inqLine(o.inq))}</p>
                ${ro() ? '' : `<div class="h-fxf-bar"><button type="button" class="button small secondary" data-fxf-phmode>👗 ${esc(T('Dater par la mode'))}</button><button type="button" class="button small secondary" data-fxf-phinqopen>🔎 ${esc(T('Enquête photo'))}</button><button type="button" class="button small secondary" data-fxf-phtake hidden>⤓ ${esc(T('Reprendre la date de l’enquête'))}</button></div><div data-fxf-phhost></div>`}</div>`; },
        bind: (box, f, c) => {
            const h = val(box, c.name); if (!h) return; let inq = null;
            const look = async id => { inq = null; const p = box.querySelector('[data-fxf-phinq]'); if (!id || !ext().enquetePhoto?._get) { p.textContent = ''; return; }
                try { const l = (await ext().enquetePhoto._get('media', {media_id: id})).inquiries || []; const dt = obj(obj(l[0]?.conclusion).date); inq = l[0] ? {inq: l[0].id, text: dt.text || '', from: dt.from ?? null, to: dt.to ?? null, certainty: dt.certainty || ''} : null; } catch (_) { inq = null; }
                p.textContent = inqLine(inq); const tk = box.querySelector('[data-fxf-phtake]'); if (tk) tk.hidden = !(inq && (inq.from || inq.to)); };
            box.addEventListener('picker-change', e => { const it = e.detail?.item, o = it && it.filename ? {id: Number(it.id), f: it.filename, t: it.title || ''} : {}; h.value = JSON.stringify(o); box.querySelector('[data-fxf-phimg]').innerHTML = imgBtn(o); fire(h); look(o.id); });
            box.addEventListener('click', e => {
                const o = json(h.value, {});
                if (e.target.closest('[data-fxf-phinqopen]')) { if (!o.id) return toast(T('Choisis d’abord une image.'), 'error'); ext().enquetePhoto?.forMedia?.([o.id], {title: o.t || ''}); }
                if (e.target.closest('[data-fxf-phtake]') && inq) { const a = val(box, `${c.name}_from`), b = val(box, `${c.name}_to`), before = [a.value, b.value]; a.value = inq.from ?? ''; b.value = inq.to ?? inq.from ?? ''; fire(a); undo(T('Date de l’enquête reprise'), () => { [a.value, b.value] = before; fire(a); }); }
                if (e.target.closest('[data-fxf-phmode]')) { const host = box.querySelector('[data-fxf-phhost]'), src = arr(ext().dataSources).find(s => s.id === 'et_dater_photo');
                    if (!src) { host.innerHTML = `<p class="muted">${esc(T('L’aide « Dater une photo ancienne » n’est pas installée dans l’app.'))}</p>`; return; }
                    host.innerHTML = '<div class="h-fxf"></div>'; Promise.resolve(src.run({year: num(val(box, `${c.name}_from`)?.value)}, host.firstElementChild)).catch(err => { host.textContent = err.message; }); }
            });
            const o = json(h.value, {}); if (o.id) look(o.id);
        },
        readValue: (box, f, c) => { const h = val(box, c.name); if (!h) return undefined; const o = json(h.value, {}), from = num(val(box, `${c.name}_from`)?.value), to = num(val(box, `${c.name}_to`)?.value), clues = (val(box, `${c.name}_clues`)?.value || '').trim();
            return o.id || from !== '' || to !== '' || clues ? {id: Number(o.id) || 0, from: from === '' ? null : from, to: to === '' ? null : to, clues} : ''; },
        isEmpty: (f, v) => { const o = obj(v); return !Number(o.id) && !o.from && !o.to && !o.clues; },
        renderHtml: (f, v) => { const o = obj(v), y = yearsText(o); if (!o.f && !y && !o.clues) return '';
            return `<div class="h-fxf">${imgBtn(o)}${y ? `<p><b>👗 ${esc(T('Vers {y}', {y}))}</b></p>` : ''}${o.clues ? `<small>${esc(o.clues)}</small>` : ''}${o.inq ? `<small class="muted">${esc(inqLine(o.inq))}</small>` : ''}</div>`; },
        toText: (f, v) => { const o = obj(v), y = yearsText(o); return [o.t || '', y ? T('vers {y}', {y}) : '', o.clues || ''].filter(Boolean).join(' — '); }});

    /* ═════════════════════════ 81 🏠 Plan de maison avec pièces ═════════════════════════ */
    const roomsOf = v => arr(obj(v).rooms).map(r => ({n: String(r.n || ''), fl: String(r.fl || ''), w: r.w ?? '', h: r.h ?? '', who: String(r.who || ''), note: String(r.note || '')}));
    const roomRow = r => `<li data-fxf-room><div class="h-fxf-row">${lab('Pièce', `<input data-fxf-r="n" maxlength="60" value="${esc(r.n)}" placeholder="${esc(T('la salle commune'))}">`)}${lab('Étage', `<input data-fxf-r="fl" maxlength="40" value="${esc(r.fl)}" placeholder="${esc(T('rez-de-chaussée'))}">`)}
        ${lab('Largeur (m)', `<input data-fxf-r="w" inputmode="decimal" value="${esc(r.w)}">`)}${lab('Longueur (m)', `<input data-fxf-r="h" inputmode="decimal" value="${esc(r.h)}">`)}${btn('data-fxf-rdel', '🗑', T('Retirer cette pièce'))}</div>
        <div class="h-fxf-row">${lab('Qui y vivait, y dormait', `<input data-fxf-r="who" maxlength="120" value="${esc(r.who)}">`)}${lab('Souvenirs, meubles', `<input data-fxf-r="note" maxlength="300" value="${esc(r.note)}">`)}</div></li>`;
    function planHtml(rooms) {
        const floors = [...new Set(rooms.map(r => r.fl))];
        const side = r => { const w = Number(r.w) || 0, h = Number(r.h) || 0; return w && h ? `style="width:${Math.min(22, Math.max(5.5, w * 1.6))}em;min-height:${Math.min(14, Math.max(3, h * 1.1))}em"` : ''; };
        return `<div class="h-fxf-plan">${floors.map(fl => `<section><span class="pk-lab">${esc(fl || T('Sans étage'))}</span><div class="h-fxf-floor">${rooms.filter(r => r.fl === fl).map(r => `<div class="h-fxf-room" ${side(r)}><b>${esc(r.n || '?')}</b>${Number(r.w) && Number(r.h) ? `<br><small>${esc(nf(Number(r.w), 1))} × ${esc(nf(Number(r.h), 1))} m</small>` : ''}${r.who ? `<br>👤 ${esc(r.who)}` : ''}${r.note ? `<br><small>${esc(r.note)}</small>` : ''}</div>`).join('')}</div></section>`).join('')}</div>`;
    }
    F.register({type: 'houseplan', icon: '🏠', label: 'Plan de maison', help: 'Les pièces d’une maison, étage par étage : leur taille, qui y vivait, les souvenirs', cat: 'places', full: true,
        valueEditorHtml: (f, v, c) => { const rs = roomsOf(v); return `<div class="h-fxf" data-fxf-plan><input type="hidden" name="${c.name}" value="1"><ol class="h-fxf-list" data-fxf-rooms>${(rs.length ? rs : [{n: '', fl: '', w: '', h: '', who: '', note: ''}]).map(roomRow).join('')}</ol><p class="h-fxf-bar"><button type="button" class="button small secondary" data-fxf-radd>＋ ${esc(T('Une pièce'))}</button></p></div>`; },
        bind: box => box.addEventListener('click', e => {
            const list = box.querySelector('[data-fxf-rooms]'); if (!list) return;
            if (e.target.closest('[data-fxf-radd]')) { list.insertAdjacentHTML('beforeend', roomRow({n: '', fl: list.lastElementChild?.querySelector('[data-fxf-r="fl"]')?.value || '', w: '', h: '', who: '', note: ''})); list.lastElementChild.querySelector('input').focus(); changed(box); }
            const del = e.target.closest('[data-fxf-rdel]'); if (del) { const li = del.closest('li'), at = [...list.children].indexOf(li); li.remove(); changed(box); undo(T('Pièce retirée'), () => { list.insertBefore(li, list.children[at] || null); changed(box); }); }
        }),
        readValue: (box, f, c) => { if (!val(box, c.name)) return undefined; const rooms = [...box.querySelectorAll('[data-fxf-room]')].map(li => Object.fromEntries([...li.querySelectorAll('[data-fxf-r]')].map(i => [i.dataset.fxfR, i.value.trim()]))).filter(r => r.n || r.who || r.note); return rooms.length ? {rooms} : ''; },
        isEmpty: (f, v) => !roomsOf(v).length,
        renderHtml: (f, v) => { const rs = roomsOf(v); return rs.length ? planHtml(rs) : ''; },
        toText: (f, v) => roomsOf(v).map(r => `${r.fl ? `${r.fl} : ` : ''}${r.n}${Number(r.w) && Number(r.h) ? ` (${r.w} × ${r.h} m)` : ''}${r.who ? `, ${r.who}` : ''}`).join(' ; ')});

    /* ═════════════════════════ 95 ⚖️ Partage d'héritage : fractions exactes, le total = 1 vérifié ═════════════════════════ */
    const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a || 1; };
    /** « 1/3 », « 25 % », « 0,25 » → [n, d] réduits (null : illisible) — le même calcul que cpf_frac */
    function frac(s) {
        const x = String(s ?? '').replace(/[\s  ]/g, '').replace(',', '.'); let n, d, m;
        if ((m = x.match(/^(\d{1,6})\/(\d{1,6})$/)) && +m[2] > 0) { n = +m[1]; d = +m[2]; }
        else if ((m = x.match(/^(\d{1,3}(?:\.\d{1,4})?)%$/))) { d = 1000000; n = Math.round(+m[1] * 10000); }
        else if (/^(0?\.\d{1,6}|1(?:\.0+)?)$/.test(x)) { d = 1000000; n = Math.round(+x * 1000000); }
        else return null;
        if (n > d) return null; const g = gcd(n, d); return [n / g, d / g];
    }
    const fracAdd = (a, b) => { const n = a[0] * b[1] + b[0] * a[1], d = a[1] * b[1], g = gcd(n, d); return [n / g, d / g]; };
    const fracTxt = f => `${f[0]}/${f[1]}`;
    const heirsOf = v => arr(obj(v).rows).map(r => ({who: String(r.who || ''), p: Number(r.p) || 0, pn: String(r.pn || ''), share: String(r.share || '')}));
    /** le total des parts : {ok, txt, msg} */
    function totalOf(rows) {
        let t = [0, 1], bad = 0; rows.forEach(r => { if (!r.share) return; const f = frac(r.share); if (f) t = fracAdd(t, f); else bad++; });
        if (bad) return {ok: false, msg: T('{n} part(s) illisible(s) : écris 1/3, 25 % ou 0,25.', {n: bad})};
        if (t[0] === t[1]) return {ok: true, msg: T('✓ Le total des parts fait bien 1.')};
        if (t[0] < t[1]) return {ok: false, msg: T('Le total fait {t} : il manque {m}.', {t: fracTxt(t), m: fracTxt([t[1] - t[0], t[1]].map((x, i, a) => x / gcd(a[0], a[1])))})};
        return {ok: false, msg: T('Le total fait {t} : c’est plus que 1.', {t: fracTxt(t)})};
    }
    const heirRow = r => `<li data-fxf-heir data-p="${Number(r.p) || 0}"><div class="h-fxf-row">${lab('Héritier', `<input data-fxf-hw maxlength="120" value="${esc(r.who)}" placeholder="${esc(T('Jean MAZAUD, fils aîné'))}">`)}${lab('Part', `<input data-fxf-hs maxlength="20" value="${esc(r.share)}" placeholder="1/3">`)}${btn('data-fxf-hdel', '🗑', T('Retirer cet héritier'))}</div><div data-fxf-hp>${pickPerson(r.p, r.pn)}</div></li>`;
    const pctOf = s => { const f = frac(s); return f ? `${nf(f[0] / f[1] * 100, 2)} %` : ''; };
    F.register({type: 'inherit', icon: '⚖️', label: 'Partage d’héritage', help: 'Qui hérite de quelle part (1/3, 1/6…) : le total doit faire 1, l’app le vérifie', cat: 'dates', full: true,
        valueEditorHtml: (f, v, c) => { const rs = heirsOf(v); return `<div class="h-fxf" data-fxf-inh><input type="hidden" name="${c.name}" value="1">${lab('Ce qui est partagé (facultatif)', `<input name="${c.name}_what" maxlength="160" value="${esc(obj(v).what || '')}" placeholder="${esc(T('la succession de Pierre MAZAUD, 1 200 francs'))}">`)}
            <ol class="h-fxf-list" data-fxf-heirs>${(rs.length ? rs : [{who: '', p: 0, pn: '', share: ''}]).map(heirRow).join('')}</ol><p class="h-fxf-bar"><button type="button" class="button small secondary" data-fxf-hadd>＋ ${esc(T('Un héritier'))}</button></p><output class="h-fx-out" data-fxf-htot></output></div>`; },
        bind: box => {
            box.addEventListener('picker-change', e => { const li = e.target.closest('[data-fxf-heir]'); if (!li) return; const it = e.detail?.item; li.dataset.p = Number(it?.id) || 0; const w = li.querySelector('[data-fxf-hw]'); if (it && !w.value.trim()) w.value = itemName(it); changed(box); });
            box.addEventListener('click', e => {
                const list = box.querySelector('[data-fxf-heirs]');
                if (e.target.closest('[data-fxf-hadd]')) { list.insertAdjacentHTML('beforeend', heirRow({who: '', p: 0, pn: '', share: ''})); list.lastElementChild.querySelector('input').focus(); changed(box); }
                const del = e.target.closest('[data-fxf-hdel]'); if (del) { const li = del.closest('li'), at = [...list.children].indexOf(li); li.remove(); changed(box); undo(T('Héritier retiré'), () => { list.insertBefore(li, list.children[at] || null); changed(box); }); }
            });
        },
        readValue: (box, f, c) => { if (!val(box, c.name)) return undefined; const rows = [...box.querySelectorAll('[data-fxf-heir]')].map(li => ({who: li.querySelector('[data-fxf-hw]').value.trim(), p: Number(li.dataset.p) || 0, share: li.querySelector('[data-fxf-hs]').value.trim()})).filter(r => r.who || r.p || r.share);
            const what = (val(box, `${c.name}_what`)?.value || '').trim(); return rows.length || what ? {what, rows} : ''; },
        live: (box, f, data) => { const o = box.querySelector('[data-fxf-htot]'); if (!o) return; const rs = heirsOf(data[f.key]); if (!rs.some(r => r.share)) { o.textContent = ''; return; } const t = totalOf(rs); o.textContent = t.msg; o.classList.toggle('is-bad', !t.ok); },
        isEmpty: (f, v) => !heirsOf(v).length && !obj(v).what,
        renderHtml: (f, v) => { const rs = heirsOf(v), o = obj(v); if (!rs.length && !o.what) return ''; const t = totalOf(rs);
            const who = r => (r.p > 0 ? `<button type="button" class="link-button" data-fxf-open="${r.p}">${esc(r.pn || r.who)}</button>` : esc(r.pn || r.who || '?'));
            return `<div class="h-fxf">${o.what ? `<p>${esc(o.what)}</p>` : ''}<div class="h-fxf-scroll"><table class="h-fxf-tbl"><thead><tr><th scope="col">${esc(T('Héritier'))}</th><th scope="col">${esc(T('Part'))}</th><th scope="col">%</th></tr></thead><tbody>${rs.map(r => `<tr><td>${who(r)}</td><td>${esc(r.share)}</td><td>${esc(pctOf(r.share))}</td></tr>`).join('')}</tbody></table></div>${rs.some(r => r.share) ? `<small class="${t.ok ? 'h-fxf-ok' : 'h-fxf-bad'}">${esc(t.msg)}</small>` : ''}</div>`; },
        toText: (f, v) => { const o = obj(v), rs = heirsOf(v); return [o.what || '', rs.map(r => `${r.pn || r.who}${r.share ? ` : ${r.share}` : ''}`).join(' ; ')].filter(Boolean).join(' — '); }});
    F.frac = frac; F.heirTotal = totalOf; // pour les essais
    document.addEventListener('click', e => { const b = e.target.closest?.('[data-fxf-open]'); if (b && Number(b.dataset.fxfOpen) > 0) { e.preventDefault(); A().openPersonById?.(Number(b.dataset.fxfOpen)); } });

    /* ═════════════════════════ 110 🛡 Blason (Listes → Blasons de l'app) ═════════════════════════ */
    let coats = null;
    const loadCoats = () => (coats ||= A().api('coats_of_arms', {}).then(r => arr(r.coats)).catch(() => []));
    const coatView = o => { const c = obj(o.c); if (!c.title && !o.blazon) return '';
        return `<div class="h-fxf">${c.img ? `<img src="${esc(mediaSrc(c.img))}" alt="${esc(c.title || '')}" loading="lazy" style="max-width:8em;max-height:9em;border:2px solid var(--ink)">` : ''}${c.title ? `<b>🛡 ${esc(c.title)}</b>` : ''}${c.blazon || o.blazon ? `<i>${esc(c.blazon || o.blazon)}</i>` : ''}${c.motto ? `<small>« ${esc(c.motto)} »</small>` : ''}${o.note ? `<small>${esc(o.note)}</small>` : ''}</div>`; };
    F.register({type: 'coat', icon: '🛡', label: 'Blason', help: 'Un blason de l’app (Listes → Blasons) ou écrit à la main', cat: 'media',
        valueEditorHtml: (f, v, c) => { const o = obj(v); return `<div class="h-fxf" data-fxf-coat>${lab('Blason de l’app', `<select name="${c.name}" data-cur="${Number(o.id) || 0}"><option value="0">${esc(T('aucun (écrit à la main)'))}</option>${Number(o.id) ? `<option value="${Number(o.id)}" selected>${esc(obj(o.c).title || '…')}</option>` : ''}</select>`)}
            ${lab('Blasonnement (s’il n’est pas dans l’app)', `<textarea rows="2" name="${c.name}_bl" maxlength="1000" placeholder="${esc(T('D’azur au chevron d’or…'))}">${esc(o.blazon || '')}</textarea>`)}${lab('Note', `<input name="${c.name}_note" maxlength="300" value="${esc(o.note || '')}">`)}</div>`; },
        bind: (box, f, c) => { const s = val(box, c.name); if (!s) return; loadCoats().then(list => { const cur = Number(s.dataset.cur) || 0; s.innerHTML = `<option value="0">${esc(T('aucun (écrit à la main)'))}</option>${list.map(x => `<option value="${Number(x.id)}" ${Number(x.id) === cur ? 'selected' : ''}>${esc(x.title || '?')}</option>`).join('')}`; }); },
        readValue: (box, f, c) => { const s = val(box, c.name); if (!s) return undefined; const o = {id: Number(s.value) || 0, blazon: (val(box, `${c.name}_bl`)?.value || '').trim(), note: (val(box, `${c.name}_note`)?.value || '').trim()}; return o.id || o.blazon || o.note ? o : ''; },
        isEmpty: (f, v) => { const o = obj(v); return !Number(o.id) && !o.blazon && !o.note; },
        renderHtml: (f, v) => coatView(obj(v)),
        toText: (f, v) => { const o = obj(v), c = obj(o.c); return [c.title, c.blazon || o.blazon, o.note].filter(Boolean).join(' — '); }});

    /* ═════════════════════════ 111 🧬 Segments ADN · 112 haplogroupe — 🔒 jamais en consultation (le serveur ne les envoie pas) ═════════════════════════ */
    const CHR_MB = {1: 249.3, 2: 243.2, 3: 198, 4: 191.2, 5: 180.9, 6: 171.1, 7: 159.1, 8: 146.4, 9: 141.2, 10: 135.5, 11: 135, 12: 133.9, 13: 115.2, 14: 107.3, 15: 102.5, 16: 90.4, 17: 81.2, 18: 78.1, 19: 59.1, 20: 63, 21: 48.1, 22: 51.3, X: 155.3}; // GRCh37, en millions de paires de bases
    const mb = x => { const n = Number(x) || 0; return n > 100000 ? n / 1e6 : n; };
    const segsOf = v => arr(obj(v).rows).map(r => ({chr: String(r.chr || ''), s: r.s ?? '', e: r.e ?? '', cm: r.cm ?? '', snp: r.snp ?? ''}));
    const segRow = r => `<li data-fxf-seg><div class="h-fxf-row">${lab('Chromosome', `<select data-fxf-s="chr">${Object.keys(CHR_MB).map(k => `<option ${String(r.chr) === k ? 'selected' : ''}>${k}</option>`).join('')}</select>`)}${lab('Début', `<input data-fxf-s="s" inputmode="decimal" value="${esc(r.s)}" placeholder="12.5">`)}${lab('Fin', `<input data-fxf-s="e" inputmode="decimal" value="${esc(r.e)}" placeholder="48.2">`)}${lab('cM', `<input data-fxf-s="cm" inputmode="decimal" value="${esc(r.cm)}">`)}${lab('SNP', `<input data-fxf-s="snp" inputmode="numeric" value="${esc(r.snp)}">`)}${btn('data-fxf-sdel', '🗑', T('Retirer ce segment'))}</div></li>`;
    /** 🔒 un champ « privé » arrive à part (entry.private_notes, jamais en consultation : champs_plus_private_split) */
    const pv = (v, ctx, f) => v ?? obj(ctx?.entry?.private_notes)[f.key];
    const PRIV = `<small class="muted">🔒 ${esc(T('Des données génétiques : ce champ n’est jamais montré en consultation.'))}</small>`;
    F.register({type: 'dnaseg', icon: '🧬', label: 'Segments ADN', help: 'Les segments partagés avec une correspondance : chromosome, début, fin, cM. Jamais montré en consultation.', cat: 'people', full: true, noGroup: true,
        valueEditorHtml: (f, v, c) => { v = pv(v, c, f); const rs = segsOf(v); return `<div class="h-fxf" data-fxf-segs><input type="hidden" name="${c.name}" value="1">${lab('Avec qui', `<input name="${c.name}_who" maxlength="80" value="${esc(obj(v).who || '')}" placeholder="${esc(T('un cousin DURAND'))}">`)}<small class="muted">${esc(T('Positions en millions de paires de bases (Mb) ou en paires de bases : l’app comprend les deux.'))}</small>
            <ol class="h-fxf-list" data-fxf-seglist>${(rs.length ? rs : [{chr: '1', s: '', e: '', cm: '', snp: ''}]).map(segRow).join('')}</ol><p class="h-fxf-bar"><button type="button" class="button small secondary" data-fxf-sadd>＋ ${esc(T('Un segment'))}</button></p>${PRIV}</div>`; },
        bind: box => box.addEventListener('click', e => {
            const list = box.querySelector('[data-fxf-seglist]'); if (!list) return;
            if (e.target.closest('[data-fxf-sadd]')) { list.insertAdjacentHTML('beforeend', segRow({chr: '1', s: '', e: '', cm: '', snp: ''})); changed(box); }
            const del = e.target.closest('[data-fxf-sdel]'); if (del) { const li = del.closest('li'), at = [...list.children].indexOf(li); li.remove(); changed(box); undo(T('Segment retiré'), () => { list.insertBefore(li, list.children[at] || null); changed(box); }); }
        }),
        readValue: (box, f, c) => { if (!val(box, c.name)) return undefined; const rows = [...box.querySelectorAll('[data-fxf-seg]')].map(li => Object.fromEntries([...li.querySelectorAll('[data-fxf-s]')].map(i => [i.dataset.fxfS, i.value.trim()]))).filter(r => r.s || r.e || r.cm);
            const who = (val(box, `${c.name}_who`)?.value || '').trim(); return rows.length || who ? {who, rows} : ''; },
        isEmpty: (f, v) => !segsOf(v).length,
        renderHtml: (f, v, ctx) => { v = pv(v, ctx, f); const rs = segsOf(v), o = obj(v); if (o.hid || !rs.length) return ''; const tot = rs.reduce((n, r) => n + (Number(r.cm) || 0), 0);
            return `<div class="h-fxf h-fxf-scroll"><table class="h-fxf-tbl"><thead><tr><th scope="col">${esc(T('Chr.'))}</th><th scope="col">${esc(T('Début – fin (Mb)'))}</th><th scope="col">cM</th><th scope="col" style="width:40%">${esc(T('Où'))}</th></tr></thead><tbody>${rs.map(r => { const L = CHR_MB[r.chr] || 250, a = Math.max(0, Math.min(100, mb(r.s) / L * 100)), b = Math.max(a, Math.min(100, mb(r.e) / L * 100));
                return `<tr><td>${esc(r.chr)}</td><td>${esc(nf(mb(r.s), 2))} – ${esc(nf(mb(r.e), 2))}</td><td>${esc(r.cm)}</td><td><div class="h-fxf-chr" aria-hidden="true"><span style="left:${a}%;width:${Math.max(1, b - a)}%"></span></div></td></tr>`; }).join('')}</tbody></table>
                <small>${esc(T('{n} segment(s), {cm} cM en tout', {n: rs.length, cm: nf(tot, 1)}))}${o.who ? ` — ${esc(T('avec {n}', {n: o.who}))}` : ''}</small></div>`; },
        toText: (f, v, ctx) => { v = pv(v, ctx, f); const o = obj(v); return o.hid ? '' : segsOf(v).map(r => `chr ${r.chr}${r.cm !== '' ? ` : ${r.cm} cM` : ''}`).join(' ; ') + (o.who ? ` (${T('avec {n}', {n: o.who})})` : ''); }});
    const hgUrl = o => (o.hg ? `https://www.yfull.com/${o.line === 'mt' ? 'mtree' : 'tree'}/${encodeURIComponent(o.hg)}/` : '');
    F.register({type: 'haplo', icon: '🧬', label: 'Haplogroupe', help: 'L’haplogroupe Y (lignée du père du père…) ou mitochondrial (lignée de la mère de la mère…). Jamais montré en consultation.', cat: 'people', noGroup: true,
        valueEditorHtml: (f, v, c) => { v = pv(v, c, f); const o = obj(v); return `<div class="h-fxf"><div class="h-fxf-row">${lab('Lignée', `<select name="${c.name}_line"><option value="y" ${o.line !== 'mt' ? 'selected' : ''}>${esc(T('ADN-Y (père du père…)'))}</option><option value="mt" ${o.line === 'mt' ? 'selected' : ''}>${esc(T('mitochondrial (mère de la mère…)'))}</option></select>`)}
            ${lab('Haplogroupe', `<input name="${c.name}" maxlength="40" value="${esc(o.hg || '')}" placeholder="R-M269, H1…"${c.req}>`)}</div><div class="h-fxf-row">${lab('Test', `<input name="${c.name}_test" maxlength="80" value="${esc(o.test || '')}">`)}${lab('De qui', `<input name="${c.name}_who" maxlength="80" value="${esc(o.who || '')}">`)}</div>${PRIV}</div>`; },
        readValue: (box, f, c) => { const h = val(box, c.name); if (!h) return undefined; const hg = h.value.trim(); return hg ? {line: val(box, `${c.name}_line`)?.value === 'mt' ? 'mt' : 'y', hg, test: (val(box, `${c.name}_test`)?.value || '').trim(), who: (val(box, `${c.name}_who`)?.value || '').trim()} : ''; },
        isEmpty: (f, v) => !obj(v).hg,
        renderHtml: (f, v, ctx) => { v = pv(v, ctx, f); const o = obj(v); if (!o.hg) return ''; return `<span><b>${esc(o.hg)}</b> — ${esc(o.line === 'mt' ? T('lignée maternelle (mère de la mère…)') : T('lignée paternelle (père du père…)'))}${o.who ? ` · ${esc(o.who)}` : ''}${o.test ? ` · ${esc(o.test)}` : ''} · ${link(hgUrl(o), T('l’arbre des haplogroupes (YFull)'))}</span>`; },
        toText: (f, v, ctx) => { v = pv(v, ctx, f); const o = obj(v); return o.hg ? `${o.line === 'mt' ? T('ADN mitochondrial') : 'ADN-Y'} : ${o.hg}${o.who ? ` (${o.who})` : ''}` : ''; }});

    /* ═════════════════════════ 116 🌍 Sources à consulter (« Où chercher ? ») ═════════════════════════ */
    async function seeList(ctx) {
        const OC = ext().ouChercher, d = detailOf(ctx), pid = Number(d?.person?.id) || 0;
        if (!OC?.loadPerson || !OC.suggest || !pid) return {err: T('« Où chercher ? » n’est pas disponible ici.')};
        if (d?.person?.living_status === 'living') return {err: T('Personne vivante : pas de recherche en ligne.')};
        const res = OC.suggest(await OC.loadPerson(pid, {detail: d}));
        const row = x => ({key: String(x.site?.key || x.key || x.site?.label || ''), label: x.site?.label || '', icon: x.site?.icon || '🌐', href: x.site?.href || '', why: arr(x.reasons)[0] || ''});
        const list = arr(res.list), was = x => x.searched && x.searched.status !== 'review'; // déjà cherché (🔎 Journal des recherches)
        return {todo: list.filter(x => !was(x)).slice(0, 12).map(row), done: list.filter(was).map(row)};
    }
    const seeHtml = (r, done, edit) => {
        if (r.err) return `<p class="muted">${esc(r.err)}</p>`;
        const auto = new Set(r.done.map(x => x.key)), all = [...r.done, ...r.todo.filter(x => !auto.has(x.key))];
        if (!all.length) return `<p class="muted">${esc(T('Rien à proposer pour cette personne.'))}</p>`;
        const n = all.filter(x => auto.has(x.key) || done.has(x.key)).length;
        return `<ul class="h-fxf-list">${all.map(x => { const on = auto.has(x.key) || done.has(x.key);
            return `<li>${edit ? `<label class="checkbox-line"><input type="checkbox" data-fxf-see="${esc(x.key)}" ${on ? 'checked' : ''} ${auto.has(x.key) ? 'disabled' : ''}> ${esc(x.icon)} <b>${esc(x.label)}</b></label>` : `<span>${on ? '☑' : '☐'} ${esc(x.icon)} <b>${esc(x.label)}</b></span>`}
                ${auto.has(x.key) ? `<small class="h-fxf-ok">✓ ${esc(T('déjà cherché (Journal des recherches)'))}</small>` : x.why ? `<small class="muted">${esc(x.why)}</small>` : ''}${x.href && !ro() ? `<small>${link(x.href, T('ouvrir le site'))}</small>` : ''}</li>`; }).join('')}</ul><small>${esc(T('{n} sur {m} consultées', {n, m: all.length}))}</small>`;
    };
    const fillSee = (host, ctx, done, edit) => { host.innerHTML = `${window.LCNDA_UI?.spinner ? window.LCNDA_UI.spinner(T('Chargement…')) : `<p class="muted">${esc(T('Chargement…'))}</p>`}`; seeList(ctx).catch(e => ({err: e.message})).then(r => { host.innerHTML = seeHtml(r, done, edit); }); };
    F.register({type: 'tosee', icon: '🌍', label: 'Sources à consulter', help: 'Les sites et registres les plus utiles pour cette personne (« Où chercher ? ») : ceux déjà cherchés se cochent tout seuls', cat: 'people', full: true,
        valueEditorHtml: (f, v, c) => `<div class="h-fxf" data-fxf-tosee><input type="hidden" name="${c.name}" value="${esc(JSON.stringify(arr(obj(v).done)))}"><div data-fxf-seehost></div></div>`,
        bind: (box, f, c) => { const h = val(box, c.name), host = box.querySelector('[data-fxf-seehost]'); if (!h || !host) return; fillSee(host, c, new Set(json(h.value, [])), true);
            host.addEventListener('change', e => { const k = e.target.closest('[data-fxf-see]'); if (!k) return; const s = new Set(json(h.value, [])); if (k.checked) s.add(k.dataset.fxfSee); else s.delete(k.dataset.fxfSee); h.value = JSON.stringify([...s]); fire(h); }); },
        readValue: (box, f, c) => { const h = val(box, c.name); if (!h) return undefined; const done = json(h.value, []); return done.length ? {done} : ''; },
        isEmpty: (f, v) => !arr(obj(v).done).length, requirable: false,
        renderHtml: (f, v, ctx) => { if (ro()) return ''; const id = mount(host => fillSee(host, ctx, new Set(arr(obj(v).done)), false)); return `<div class="h-fxf" id="${id}"></div>`; },
        toText: (f, v) => (arr(obj(v).done).length ? T('{n} source(s) consultée(s)', {n: arr(obj(v).done).length}) : '')});

    /* ═════════════════════════ 118 📶 Avancement (calculé : les champs remplis du bloc) ═════════════════════════ */
    const COUNT_NO = ['progress', 'section', 'helptext', 'filltext', 'stamps', 'map', 'widget', 'stat', 'auto', 'person_info', 'qrcode'];
    function progressOf(f, data, fields) {
        const want = arr(f.only), list = arr(fields).filter(x => x.key !== f.key && !COUNT_NO.includes(x.type) && F.fillable(x) && (!want.length || want.includes(x.key)) && F.condOk(x, data, fields));
        const done = list.filter(x => !F.isEmpty(x, obj(data)[x.key]));
        return {n: done.length, m: list.length, pct: list.length ? Math.round(done.length / list.length * 100) : 0, missing: list.filter(x => !done.includes(x)).map(x => x.label)};
    }
    const progressHtml = p => (p.m ? `<div class="h-fxf"><div class="h-fxf-meter" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${p.pct}" aria-label="${esc(T('Avancement'))}"><span style="width:${p.pct}%"></span></div>
        <span><b>${p.pct} %</b> — ${esc(T('{n} champ(s) rempli(s) sur {m}', {n: p.n, m: p.m}))}</span>${p.missing.length ? `<small class="muted">${esc(T('À remplir : {l}', {l: p.missing.slice(0, 8).join(', ')}))}</small>` : ''}</div>` : '');
    F.register({type: 'progress', icon: '📶', label: 'Avancement', help: 'Le pourcentage des champs du bloc déjà remplis, calculé tout seul', cat: 'graph', fillable: false, noHelp: true,
        editorHtml: (f, ctx) => { const others = arr(ctx?.fields).filter(x => x.key !== f.key && !COUNT_NO.includes(x.type) && F.fillable(x)); return others.length ? `<fieldset class="span-2"><legend>${esc(T('Les champs comptés (aucun coché : tous)'))}</legend><input type="hidden" data-be="only" value="${esc(JSON.stringify(arr(f.only)))}"><div class="h-fxf-bar" data-fxf-only>${others.map(x => `<label class="checkbox-line"><input type="checkbox" value="${esc(x.key)}" ${arr(f.only).includes(x.key) ? 'checked' : ''}> ${esc(x.label)}</label>`).join('')}</div></fieldset>` : ''; },
        valueEditorHtml: () => `<div class="h-fxf"><output class="h-fx-out" data-fxf-prog></output></div>`,
        readValue: () => undefined,
        live: (box, f, data, fields) => { const o = box.querySelector('[data-fxf-prog]'); if (o) o.innerHTML = progressHtml(progressOf(f, data, fields)); },
        renderHtml: (f, v, ctx) => progressHtml(progressOf(f, obj(ctx.data), ctx.fields)),
        toText: (f, v, ctx) => { const p = progressOf(f, obj(ctx?.data), ctx?.fields); return p.m ? `${p.pct} %` : ''; }});
    document.addEventListener('change', e => { const box = e.target.closest?.('[data-fxf-only]'); if (!box) return; const h = box.parentElement.querySelector('[data-be="only"]'); h.value = JSON.stringify([...box.querySelectorAll('input:checked')].map(i => i.value)); h.dispatchEvent(new Event('input', {bubbles: true})); });

    /* ═════════════════════════ 120-124 📅 Ce jour-là : météo, monde, lune, fêtes, population ═════════════════════════ */
    const CX = [['cxMeteo', '🌦', 'La météo'], ['cxJour', '🗞️', 'Ce jour-là dans le monde'], ['cxLune', '🌘', 'La lune'], ['cxFete', '🎉', 'Fêtes et jours fériés'], ['cxPop', '👥', 'La population de la commune']];
    const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
    const pad = n => String(n).padStart(2, '0');
    /** Pâques (calendrier grégorien, algorithme de Meeus / Jones / Butcher) → [mois, jour] */
    function easter(y) { const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451); return [Math.floor((h + l - 7 * m + 114) / 31), ((h + l - 7 * m + 114) % 31) + 1]; }
    const shift = (y, m, d, n) => { const x = new Date(Date.UTC(y, m - 1, d + n)); return [x.getUTCMonth() + 1, x.getUTCDate()]; };
    /** les jours fériés en France ce jour-là (avec l'année depuis laquelle ils le sont) */
    function holidays(y, m, d) {
        const out = [], [em, ed] = easter(y), is = (mm, dd) => mm === m && dd === d, add = (ok, t) => { if (ok) out.push(t); };
        add(is(1, 1) && y >= 1810, T('Jour de l’An')); add(is(...shift(y, em, ed, 0)), T('Pâques')); add(is(...shift(y, em, ed, 1)) && y >= 1886, T('Lundi de Pâques (férié)'));
        add(is(...shift(y, em, ed, 39)), T('Ascension')); add(is(...shift(y, em, ed, 50)) && y >= 1886, T('Lundi de Pentecôte (férié)')); add(is(8, 15), T('Assomption'));
        add(is(11, 1), T('Toussaint')); add(is(12, 25), T('Noël')); add(is(7, 14) && y >= 1880, T('Fête nationale (depuis 1880)')); add(is(11, 11) && y >= 1922, T('Armistice (férié depuis 1922)'));
        add(is(5, 1) && y >= 1947, T('Fête du Travail (chômée depuis 1947)')); add(is(5, 8) && (y >= 1982 || (y >= 1953 && y <= 1958)), T('Victoire de 1945 (férié)')); // supprimé par le décret du 11 avril 1959
        return out;
    }
    const km = (a, b, c, d) => { const r = x => x * Math.PI / 180, dl = r(c - a), dn = r(d - b), h = Math.sin(dl / 2) ** 2 + Math.cos(r(a)) * Math.cos(r(c)) * Math.sin(dn / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
    const li = (icon, title, body, src) => `<li><b>${icon} ${esc(title)}</b>${body}${src ? `<small class="muted">${src}</small>` : ''}</li>`;
    const none = t => `<small class="muted">${esc(t)}</small>`;
    async function dayParts(f, o) {
        const p = parseDate(o.date), pl = obj(o.place), full = p && p.y && p.m && p.d, out = [], on = k => f[k] !== false;
        if (!p?.y) return [li('📅', T('Ce jour-là'), none(T('Écris une date (12 mai 1885).')))];
        const iso = full ? `${p.y}-${pad(p.m)}-${pad(p.d)}` : '';
        if (on('cxMeteo')) { const s = arr(ext().pickSources).find(x => x.id === 'meteo_jour');
            let body = ''; try {
                if (!s) body = none(T('Météo d’autrefois : pas installée dans l’app.'));
                else if (!full || pl.lat == null) body = none(T('Il faut le jour exact et un lieu placé sur la carte.'));
                else if (!(await s.installed())) body = none(T('Météo d’autrefois : données pas installées (Réglages → 🌦 Météo d’autrefois).'));
                else { const r = await s.fetch({place: {name: pl.text, lat: pl.lat, lon: pl.lon}, date: iso}); body = `<small>${arr(r.facts).slice(0, 4).map(x => `${esc(x.label)} : ${esc(x.value)}`).join(' · ')}</small>`; out.push(li('🌦', T('La météo'), body, link(r.url, r.source || T('la source')))); body = null; }
            } catch (e) { body = none(e.notInstalled ? T('Météo d’autrefois : données pas installées (Réglages → 🌦 Météo d’autrefois).') : e.message); }
            if (body) out.push(li('🌦', T('La météo'), body)); }
        if (on('cxJour')) { const [days, world] = await Promise.all([getData('l8c-dates.json.gz'), getData('monde-autour.json')]);
            const ev = arr(world?.events), byId = Object.fromEntries(ev.map(e => [e.id, e])), t0 = full ? Date.UTC(p.y, p.m - 1, p.d) : 0;
            const near = full ? arr(days?.rows).filter(r => Math.abs(Date.parse(r.d + 'T00:00:00Z') - t0) <= 15 * 864e5).slice(0, 4) : [];
            const year = ev.filter(e => e.level === 1 && e.from <= p.y && (e.to || e.from) >= p.y).slice(0, 3);
            const items = [...near.map(r => { const e = byId[r.id]; return `${esc(r.d.split('-').reverse().join('/'))} : ${e?.url ? link(e.url, e.title || r.page) : esc(e?.title || r.page)}`; }), ...year.map(e => `${esc(T('cette année-là'))} : ${e.url ? link(e.url, e.title) : esc(e.title)}`)];
            out.push(li('🗞️', T('Ce jour-là dans le monde'), items.length ? `<small>${items.join('<br>')}</small>` : (days || world ? none(T('Rien de noté autour de cette date.')) : none(T('Pas installé.'))), esc(T('Wikidata, Wikipédia (données livrées avec l’app)')))); }
        if (on('cxLune')) { const L = window.LCNDA_LUNE;
            if (!L) out.push(li('🌘', T('La lune'), none(T('Le calcul de la lune n’est pas chargé.'))));
            else if (!full) out.push(li('🌘', T('La lune'), none(T('Il faut le jour exact.'))));
            else { const ph = L.phase(L.jd(p.y, p.m, p.d, 21)); out.push(li('🌘', T('La lune'), `<small>${esc(T(ph.name || ''))} — ${esc(T('éclairée à {n} %', {n: Math.round(ph.illumination)}))}</small>`, esc(T('calculée (J. Meeus, Astronomical Algorithms)')))); } }
        if (on('cxFete')) { const parts = [];
            if (full) { const h = holidays(p.y, p.m, p.d); if (h.length) parts.push(`${esc(T('Jour férié'))} : ${esc(h.join(', '))}`);
                const J = await getData('l10-jours.json.gz'), day = obj(obj(J?.days)[`${pad(p.m)}-${pad(p.d)}`]);
                if (arr(day.s).length) parts.push(`${esc(T('Saints du jour'))} : ${arr(day.s).slice(0, 3).map(s => esc(s[0])).join(', ')}`);
                const Fe = await getData('tm-fetes.json.gz'); if (Fe && pl.lat != null) { const k = arr(Fe.keys), ix = n => k.indexOf(n), want = fold(`${p.d === 1 ? '1er' : p.d} ${MOIS[p.m - 1]}`);
                    arr(Fe.rows).filter(r => r[ix('lat')] != null && km(pl.lat, pl.lon, r[ix('lat')], r[ix('lon')]) <= 25 && fold(r[ix('day')] || '').startsWith(want)).slice(0, 3).forEach(r => parts.push(`${esc(T('Fête du pays'))} : ${r[ix('wp')] ? link(`https://fr.wikipedia.org/wiki/${encodeURIComponent(r[ix('wp')])}`, r[ix('n')]) : esc(r[ix('n')])}`)); }
                out.push(li('🎉', T('Fêtes et jours fériés'), parts.length ? `<small>${parts.join('<br>')}</small>` : none(T('Ni fête ni jour férié connus ce jour-là.')), link(`https://fr.wikipedia.org/wiki/${p.d === 1 ? '1er' : p.d}_${MOIS[p.m - 1]}`, T('Wikipédia, page du jour')))); }
            else out.push(li('🎉', T('Fêtes et jours fériés'), none(T('Il faut le jour exact.')))); }
        if (on('cxPop')) { const L = arr(ext().dataLists).find(x => x.id === 'hist_communes');
            let body = none(T('Population des communes : pas installée dans l’app.'));
            try { if (L && pl.lat != null && await L.installed()) { const r = await L.query({near: {lat: pl.lat, lon: pl.lon, km: 5}, sort: '_km', dir: 'asc', limit: 1}), row = arr(r.rows)[0];
                    if (row) { const ys = [1876, 1901, 1936, 1968, 1999, 2023].filter(y => row['p' + y] != null), best = ys.reduce((b, y) => (Math.abs(y - p.y) < Math.abs(b - p.y) ? y : b), ys[0]);
                        body = best ? `<small>${esc(row.commune || pl.text)} : ${esc(T('{n} habitants en {y}', {n: nf(row['p' + best], 0), y: best}))}${best !== p.y ? ` (${esc(T('le recensement le plus proche'))})` : ''}</small>` : none(T('Pas de chiffre pour cette commune.')); }
                    else body = none(T('Pas de chiffre pour cette commune.')); }
                else if (L && pl.lat == null) body = none(T('Il faut un lieu placé sur la carte.'));
                else if (L) body = none(T('Population des communes : pas installée (Listes → 🧰 Données).'));
            } catch (e) { body = none(e.message); }
            out.push(li('👥', T('La population de la commune'), body, L ? link(L.sourceUrl, L.source || T('la source')) : '')); }
        return out;
    }
    const fillDay = (host, f, o) => { host.innerHTML = `${window.LCNDA_UI?.spinner ? window.LCNDA_UI.spinner(T('Chargement…')) : `<p class="muted">${esc(T('Chargement…'))}</p>`}`; dayParts(f, o).then(l => { host.innerHTML = `<ul class="h-fxf-day">${l.join('')}</ul>${window.LCNDA_CE_JOUR ? window.LCNDA_CE_JOUR.seeAlso('') : ''}`; }).catch(e => { host.textContent = e.message; }); };
    F.register({type: 'dayctx', icon: '📅', label: 'Ce jour-là', help: 'Pour une date et un lieu : la météo, ce qui se passait dans le monde, la lune, les fêtes, la population, d’après les données de l’app', cat: 'dates', full: true,
        defaults: () => ({cxMeteo: true, cxJour: true, cxLune: true, cxFete: true, cxPop: true}),
        editorHtml: f => `<fieldset class="span-2"><legend>${esc(T('Ce qui est montré'))}</legend><div class="h-fxf-bar">${CX.map(([k, ic, l]) => `<label class="checkbox-line"><input type="checkbox" data-be="${k}" ${f[k] !== false ? 'checked' : ''}> ${ic} ${esc(T(l))}</label>`).join('')}</div></fieldset>`,
        valueEditorHtml: (f, v, c) => { const o = obj(v); return `<div class="h-fxf"><div class="h-fxf-row">${lab('Date', `<input name="${c.name}" maxlength="60" value="${esc(o.date || '')}" placeholder="${esc(T('12 mai 1885'))}"${c.req}>`)}${lab('Lieu', `<input name="${c.name}_pl" maxlength="200" value="${esc(obj(o.place).text || '')}" placeholder="${esc(T('Commune'))}">`)}</div>
            <input type="hidden" name="${c.name}_ll" value="${esc(JSON.stringify(obj(o.place).text ? {lat: obj(o.place).lat ?? null, lon: obj(o.place).lon ?? null, t: obj(o.place).text} : {}))}"><small class="muted">${esc(T('Le lieu est placé sur la carte à l’enregistrement.'))}</small></div>`; },
        readValue: (box, f, c) => { const d = val(box, c.name); if (!d) return undefined; const t = (val(box, `${c.name}_pl`)?.value || '').trim(), ll = json(val(box, `${c.name}_ll`)?.value, {}), same = ll.t === t;
            return d.value.trim() || t ? {date: d.value.trim(), place: {text: t, lat: same ? ll.lat ?? null : null, lon: same ? ll.lon ?? null : null}} : ''; },
        isEmpty: (f, v) => !obj(v).date,
        renderHtml: (f, v) => { const o = obj(v); if (!o.date) return ''; const id = mount(host => fillDay(host, f, o));
            return `<div class="h-fxf"><span><b>${esc(o.date)}</b>${obj(o.place).text ? ` — ${esc(o.place.text)}` : ''}</span><div id="${id}"></div></div>`; },
        toText: (f, v) => { const o = obj(v); return [o.date, obj(o.place).text].filter(Boolean).join(', '); }});
    F.dayParts = dayParts; F.holidays = holidays; // pour les essais

    /* ═════════════════════════ 79 🏷 Image annotée → photo de groupe (chaque zone = une personne de l'app, en vignette) ═════════════════════════ */
    const zkey = z => ['x', 'y', 'w', 'h'].map(k => Math.round((Number(z[k]) || 0) * 10) / 10).join(',');
    const cropStyle = (f, z) => `background-image:url('${mediaSrc(f).replace(/'/g, '%27')}');background-size:${100 / Math.max(1, z.w) * 100}% ${100 / Math.max(1, z.h) * 100}%;background-position:${z.w >= 100 ? 0 : z.x / (100 - z.w) * 100}% ${z.h >= 100 ? 0 : z.y / (100 - z.h) * 100}%`;
    function vignettes(o) {
        const zs = arr(o.zones).filter(z => Number(z.w) > 0); if (!zs.length || !o.f) return '';
        return `<ul class="h-fxf-vign" aria-label="${esc(T('Qui est sur la photo'))}">${zs.map((z, i) => `<li>${z.hid ? '<span class="h-fxf-crop is-hid" aria-hidden="true"></span>' : `<span class="h-fxf-crop" role="img" aria-label="${esc(z.pn || z.n || String(i + 1))}" style="${esc(cropStyle(o.f, z))}"></span>`}
            <span>${i + 1}. ${Number(z.p) > 0 ? `<button type="button" class="link-button" data-fxf-open="${Number(z.p)}">${esc(z.pn || z.n)}</button>` : esc(z.n || '?')}</span></li>`).join('')}</ul>`;
    }
    extend('annoimg', old => ({
        editorHtml: (f, ctx) => `${old.editorHtml ? old.editorHtml(f, ctx) : ''}<label class="checkbox-line span-2"><input type="checkbox" data-be="people" ${f.people ? 'checked' : ''}> 👥 ${esc(T('Photo de groupe : chaque zone peut être une personne de l’app (vignettes nommées)'))}</label>`,
        valueEditorHtml: (f, v, c) => { const h = old.valueEditorHtml(f, v, c); if (!f.people) return h; const map = {}; arr(obj(v).zones).forEach(z => { if (Number(z.p) > 0) map[zkey(z)] = {p: Number(z.p), pn: z.pn || ''}; });
            return h.replace(/<\/div>\s*$/, () => `<input type="hidden" data-fxf-zp value="${esc(JSON.stringify(map))}"><div data-fxf-zpeople></div></div>`); },
        bind: (box, f, c) => {
            old.bind?.(box, f, c); if (!f.people) return;
            const host = box.querySelector('[data-fxf-zpeople]'), store = box.querySelector('[data-fxf-zp]'); if (!host || !store) return;
            const draw = () => { const map = json(store.value, {}), rows = [...box.querySelectorAll('[data-fx-zrow]')];
                host.innerHTML = rows.length ? `<span class="pk-lab h-fx-sublab">👥 ${esc(T('Qui est-ce ? (une personne de l’app, facultatif)'))}</span><ol class="h-fxf-list">${rows.map((r, i) => { const k = zkey(json(r.dataset.z, {})), m = map[k] || {}; return `<li data-fxf-zk="${esc(k)}"><b>${i + 1}</b>${pickPerson(m.p, m.pn)}</li>`; }).join('')}</ol>` : ''; };
            let n = -1; new MutationObserver(() => { const m = box.querySelectorAll('[data-fx-zrow]').length; if (m !== n) { n = m; draw(); } }).observe(box.querySelector('[data-fx-zlist]') || box, {childList: true, subtree: true});
            host.addEventListener('picker-change', e => { const row = e.target.closest('[data-fxf-zk]'); if (!row) return; e.stopPropagation(); const it = e.detail?.item, map = json(store.value, {});
                if (it && Number(it.id) > 0) { map[row.dataset.fxfZk] = {p: Number(it.id), pn: itemName(it)}; const z = [...box.querySelectorAll('[data-fx-zrow]')].find(r => zkey(json(r.dataset.z, {})) === row.dataset.fxfZk)?.querySelector('[data-fx-zname]'); if (z && !z.value.trim()) { z.value = itemName(it); fire(z); } }
                else delete map[row.dataset.fxfZk];
                store.value = JSON.stringify(map); changed(box); }, true);
            n = box.querySelectorAll('[data-fx-zrow]').length; draw();
        },
        readValue: (box, f, c) => { const v = old.readValue(box, f, c); if (!f.people || !v || typeof v !== 'object') return v; const map = json(box.querySelector('[data-fxf-zp]')?.value, {}); return {...v, zones: arr(v.zones).map(z => (map[zkey(z)] ? {...z, p: map[zkey(z)].p} : z))}; },
        renderHtml: (f, v, ctx) => { const h = old.renderHtml(f, v, ctx); return f.people && h ? h + vignettes(obj(v)) : h; },
    }));

    /* ═════════════════════════ 80 ◧ Avant / après → comparer deux écritures ou signatures ═════════════════════════ */
    const VERDICTS = [['', '—'], ['yes', 'la même main'], ['likely', 'sans doute la même main'], ['unsure', 'je ne sais pas'], ['unlikely', 'sans doute pas la même main'], ['no', 'pas la même main']];
    extend('beforeafter', old => ({
        editorHtml: (f, ctx) => `${old.editorHtml ? old.editorHtml(f, ctx) : ''}<label class="checkbox-line span-2"><input type="checkbox" data-be="cmp" ${f.cmp ? 'checked' : ''}> ✍️ ${esc(T('Comparer deux écritures ou signatures (côte à côte, ressemblances, différences, avis)'))}</label>`,
        valueEditorHtml: (f, v, c) => { const h = old.valueEditorHtml(f, v, c); if (!f.cmp) return h; const o = obj(v);
            return h.replace(/<\/div>\s*$/, () => `<div class="h-fxf-row">${lab('Ressemblances (une par ligne)', `<textarea rows="3" name="${c.name}_same">${esc(arr(o.same).join('\n'))}</textarea>`)}${lab('Différences (une par ligne)', `<textarea rows="3" name="${c.name}_diff">${esc(arr(o.diff).join('\n'))}</textarea>`)}</div>${lab('Mon avis', `<select name="${c.name}_verdict">${VERDICTS.map(([k, l]) => `<option value="${k}" ${(o.verdict || '') === k ? 'selected' : ''}>${esc(k ? T(l) : l)}</option>`).join('')}</select>`)}</div>`); },
        readValue: (box, f, c) => { const v = old.readValue(box, f, c); if (!f.cmp || v === undefined) return v; const same = lines(val(box, `${c.name}_same`)?.value), diff = lines(val(box, `${c.name}_diff`)?.value), verdict = val(box, `${c.name}_verdict`)?.value || '';
            return v || same.length || diff.length || verdict ? {...(v || {}), same, diff, verdict} : ''; },
        isEmpty: (f, v) => old.isEmpty(f, v) && !(f.cmp && (arr(obj(v).same).length || arr(obj(v).diff).length || obj(v).verdict)),
        renderHtml: (f, v, ctx) => { if (!f.cmp) return old.renderHtml(f, v, ctx); const o = obj(v), a = obj(o.a), b = obj(o.b), fig = (m, l) => (m.f ? `<figure><img src="${esc(mediaSrc(m.f))}" alt="${esc(l || m.t || '')}" loading="lazy"><figcaption class="muted">${esc(l || m.t || '')}</figcaption></figure>` : '');
            const verd = VERDICTS.find(x => x[0] === o.verdict && x[0]);
            const body = `${a.f || b.f ? `<div class="h-fxf-cmp">${fig(a, o.la)}${fig(b, o.lb)}</div>` : ''}${arr(o.same).length ? `<p><b>＝ ${esc(T('Ressemblances'))}</b> : ${esc(arr(o.same).join(' · '))}</p>` : ''}${arr(o.diff).length ? `<p><b>≠ ${esc(T('Différences'))}</b> : ${esc(arr(o.diff).join(' · '))}</p>` : ''}${verd ? `<p class="h-fxf-end">✍️ ${esc(T('Avis : {v}', {v: T(verd[1])}))}</p>` : ''}`;
            return body.trim() ? `<div class="h-fxf">${body}</div>` : ''; },
        toText: (f, v, ctx) => { const t = old.toText(f, v, ctx); if (!f.cmp) return t; const o = obj(v), verd = VERDICTS.find(x => x[0] === o.verdict && x[0]); return [t, verd ? T('Avis : {v}', {v: T(verd[1])}) : '', arr(o.same).length ? `${T('Ressemblances')} : ${arr(o.same).join(', ')}` : '', arr(o.diff).length ? `${T('Différences')} : ${arr(o.diff).join(', ')}` : ''].filter(Boolean).join(' — '); },
    }));

    /* ═════════════════════════ 134 ▦ grille à cocher · 135 ligne du bas et total par ligne : réglages du Tableau ═════════════════════════
     * Une case cochée est gardée « ✓ » (un texte : rien ne change pour le serveur ni pour les anciens tableaux) ; les calculs se font ici,
     * sur les nombres écrits dans les cases, sans jamais exécuter une formule. */
    const FOOT = [['', 'rien'], ['sum', 'la somme'], ['avg', 'la moyenne'], ['minmax', 'le plus petit et le plus grand'], ['count', 'le nombre de cases remplies ou cochées']];
    const cellNum = s => { const m = String(s ?? '').replace(/[\s  ]/g, '').replace(',', '.').match(/^-?\d+(?:\.\d+)?/); return m ? Number(m[0]) : null; };
    const isTick = s => /^(✓|✔|x|1|oui)$/i.test(String(s ?? '').trim());
    function footOf(f, t) {
        const cols = arr(t.cols), rows = arr(t.rows), res = cols.map((_, i) => {
            if (f.grid && i > 0) { const n = rows.filter(r => isTick(r[i])).length; return f.foot === 'count' || f.foot === 'sum' ? String(n) : f.foot ? `${n}/${rows.length}` : ''; }
            const ns = rows.map(r => cellNum(r[i])).filter(x => x !== null), filled = rows.filter(r => String(r[i] ?? '').trim()).length;
            if (f.foot === 'count') return i === 0 ? '' : String(filled); if (!ns.length || i === 0) return '';
            if (f.foot === 'sum') return nf(ns.reduce((a, b) => a + b, 0), 2); if (f.foot === 'avg') return nf(ns.reduce((a, b) => a + b, 0) / ns.length, 2);
            if (f.foot === 'minmax') return `${nf(Math.min(...ns), 2)} – ${nf(Math.max(...ns), 2)}`; return '';
        });
        return res;
    }
    const rowTot = (f, r) => { const xs = arr(r).slice(1); if (f.grid) return String(xs.filter(isTick).length); const ns = xs.map(cellNum).filter(x => x !== null); return ns.length ? nf(ns.reduce((a, b) => a + b, 0), 2) : ''; };
    const tableData = v => { const o = obj(v); return arr(o.rows).length ? {cols: arr(o.cols).map(String), rows: arr(o.rows).map(r => arr(r).map(x => String(x ?? '')))} : null; };
    function tableShow(f, t) {
        const foot = f.foot ? footOf(f, t) : null, lab0 = {sum: T('Somme'), avg: T('Moyenne'), minmax: T('Min – max'), count: T('Nombre')}[f.foot] || '';
        return `<div class="h-fx-tscroll"><table class="h-fx-table h-fxf-tg">${t.cols.join('') || f.rowTot ? `<thead><tr>${t.cols.map(c => `<th scope="col">${esc(c)}</th>`).join('')}${f.rowTot ? `<th scope="col">${esc(T('Total de la ligne'))}</th>` : ''}</tr></thead>` : ''}
            <tbody>${t.rows.map(r => `<tr>${t.cols.map((_, i) => (f.grid && i > 0 ? `<td class="is-check">${isTick(r[i]) ? `☑<span class="sr-only"> ${esc(T('coché'))}</span>` : `☐<span class="sr-only"> ${esc(T('pas coché'))}</span>`}</td>` : `<td>${esc(r[i] ?? '')}</td>`)).join('')}${f.rowTot ? `<td>${esc(rowTot(f, r))}</td>` : ''}</tr>`).join('')}</tbody>
            ${foot ? `<tfoot><tr>${foot.map((x, i) => `<td>${i === 0 && !x ? esc(lab0) : esc(x)}</td>`).join('')}${f.rowTot ? '<td></td>' : ''}</tr></tfoot>` : ''}</table></div>`;
    }
    extend('table', old => ({
        editorHtml: (f, ctx) => `${old.editorHtml(f, ctx)}<label class="checkbox-line span-2"><input type="checkbox" data-be="grid" ${f.grid ? 'checked' : ''}> ☑ ${esc(T('Grille à cocher : les colonnes après la première sont des cases'))}</label>
            <label>${esc(T('Ligne du bas'))}<select data-be="foot">${FOOT.map(([k, l]) => `<option value="${k}" ${(f.foot || '') === k ? 'selected' : ''}>${esc(T(l))}</option>`).join('')}</select></label><label class="checkbox-line"><input type="checkbox" data-be="rowTot" ${f.rowTot ? 'checked' : ''}> ${esc(T('Total de chaque ligne'))}</label>`,
        valueEditorHtml: (f, v, c) => { const h = old.valueEditorHtml(f, v, c); return f.grid || f.foot || f.rowTot ? h.replace(/<\/div>\s*$/, `<output class="h-fx-out" data-fxf-tcalc></output></div>`) : h; },
        bind: (box, f, c) => {
            old.bind?.(box, f, c); if (!f.grid || box.dataset.fxfGrid) return; box.dataset.fxfGrid = '1'; // une seule fois, même si la fenêtre relie ses champs deux fois
            const tick = () => box.querySelectorAll('tbody tr').forEach(tr => [...tr.querySelectorAll('[data-fx-td]')].forEach((inp, i) => { if (i === 0 || inp.dataset.fxfTicked || inp.nextElementSibling?.matches('[data-fxf-tick]')) return; inp.dataset.fxfTicked = '1'; inp.type = 'hidden';
                inp.insertAdjacentHTML('afterend', `<input type="checkbox" data-fxf-tick ${isTick(inp.value) ? 'checked' : ''} aria-label="${esc(inp.getAttribute('aria-label') || '')}">`); }));
            tick(); new MutationObserver(tick).observe(box, {childList: true, subtree: true});
            box.addEventListener('change', e => { const k = e.target.closest('[data-fxf-tick]'); if (!k) return; const inp = k.previousElementSibling; inp.value = k.checked ? '✓' : ''; fire(inp); });
        },
        live: (box, f, data) => { old.live?.(box, f, data); const o = box.querySelector('[data-fxf-tcalc]'), t = tableData(data[f.key]); if (!o) return; o.innerHTML = t ? tableShow(f, t) : ''; },
        renderHtml: (f, v, ctx) => { if (!f.grid && !f.foot && !f.rowTot) return old.renderHtml(f, v, ctx); const t = tableData(v); return t ? tableShow(f, t) : ''; },
        toText: (f, v, ctx) => { const t = old.toText(f, v, ctx), d = tableData(v); if (!d || !f.foot) return t; return `${t} ; ${footOf(f, d).filter(Boolean).join(' | ')}`; },
    }));
    F.tableFoot = footOf; // pour les essais

    /* ═════════════════════════ 82 🌳 « Calculé par l'app » → mini-arbre sur 3 générations ═════════════════════════ */
    const lineage = {};
    const lifeOf = p => [p.birth_year, p.death_year].some(Boolean) ? ` (${p.birth_year || '?'}–${p.death_year || ''})` : '';
    function treeHtml(L, rootId) {
        const P = obj(L.people), kiosk = ro(), nm = id => { const p = P[id]; if (!p) return '?'; if (kiosk && p.living_status === 'living') return T('Personne vivante'); return `${ndName(p, [p.first_name, p.last_name].filter(Boolean).join(' '))}${lifeOf(p)}`; };
        const box = (id, root) => `<span class="h-fxf-p${root ? ' is-root' : ''}">${id ? (kiosk && P[id]?.living_status === 'living' ? esc(nm(id)) : `<button type="button" class="link-button" data-fxf-open="${id}">${esc(nm(id))}</button>`) : '<span class="muted">?</span>'}</span>`;
        const asc = obj(L.ascendants), par = arr(asc.parents).slice(0, 2), gp = par.flatMap(x => { const g = arr(x.parents).slice(0, 2); while (g.length < 2) g.push({id: 0}); return g; });
        while (par.length < 2) par.push({id: 0});
        return `<div class="h-fxf-tree" role="group" aria-label="${esc(T('Mini-arbre sur 3 générations'))}"><div class="h-fxf-gen">${(gp.length ? gp : [{id: 0}, {id: 0}, {id: 0}, {id: 0}]).map(x => box(x.id)).join('')}</div><div class="h-fxf-gen">${par.map(x => box(x.id)).join('')}</div><div class="h-fxf-gen">${box(rootId, true)}</div></div>`;
    }
    function hookTree() {
        const B = ext().bpp; if (!B || B.fxfTree) return; B.fxfTree = true;
        if (Array.isArray(B.CALCS) && !B.CALCS.some(x => x[0] === 'tree3')) B.CALCS.push(['tree3', '🌳 Mini-arbre (3 générations)']);
        const orig = B.autoHtml;
        B.autoHtml = (f, b, detail) => {
            if (f?.calc !== 'tree3') return orig ? orig(f, b, detail) : '';
            const pid = Number(detail?.person?.id) || 0;
            const id = mount(async host => { if (!pid) return; try { const L = lineage[pid] ||= await A().api('lineage', {id: pid, asc: 2, desc: 0}); host.innerHTML = treeHtml(L, pid); } catch (e) { host.textContent = e.message; } });
            return `<div class="bpp-auto" data-bpp-calc="tree3"><span class="section-label">🤖 ${esc(f.label)}</span><div id="${id}">${pid ? `${window.LCNDA_UI?.spinner ? window.LCNDA_UI.spinner(T('Chargement…')) : `<p class="muted">${esc(T('Chargement…'))}</p>`}` : ''}</div></div>`;
        };
    }
    hookTree(); document.addEventListener('DOMContentLoaded', hookTree);

    /* ═════════════════════════ réglages communs : 88 historique · 89 masqué à l'impression · 90 commentaire · 86 IA · 87 OCR ═════════════════════════ */
    const TEXTY = f => ['text', 'longtext'].includes(f?.type) || !!F.formatable?.(f);
    const W = {settingsHtml: F.settingsHtml, inputHtml: F.inputHtml, readAll: F.readAll, bindForm: F.bindForm, valueHtml: F.valueHtml};
    const top = (f, ctx) => !f?._sk && (!ctx || !ctx.data || !ctx.entry || ctx.data === ctx.entry.data); // jamais pour les sous-champs d'un 🔁 Groupe
    F.settingsHtml = (f, fields) => {
        const base = W.settingsHtml(f, fields), fill = F.fillable(f), on = f.hist || f.noPrint || f.comment || f.aiFill || f.ocrFill;
        const box = (k, txt, small) => `<label class="checkbox-line span-2"><input type="checkbox" data-be="${k}" ${f[k] ? 'checked' : ''}> ${txt}${small ? ` <small class="muted">(${esc(small)})</small>` : ''}</label>`;
        return `${base}<details class="span-2 h-fx-beh" data-fxf-common${on ? ' open' : ''}><summary>🕓 ${esc(T('Historique, commentaire, impression, aide à remplir'))}</summary><div class="form-grid">
            ${fill ? box('hist', `🕓 ${esc(T('Garder l’historique des valeurs'))}`, T('on peut remettre une ancienne valeur')) : ''}${box('noPrint', `🖨 ${esc(T('Masqué à l’impression'))}`, T('visible à l’écran seulement'))}
            ${fill ? box('comment', `💬 ${esc(T('Un commentaire sous ce champ'))}`, T('écrit dans « Remplir »')) : ''}
            ${fill && TEXTY(f) ? box('aiFill', `🤖 ${esc(T('Proposé par l’assistant IA de l’ordinateur'))}`, T('à valider ; rien ne part sur Internet')) + box('ocrFill', `📷 ${esc(T('Lu dans une image (OCR)'))}`, T('à vérifier')) : ''}</div></details>`;
    };
    F.inputHtml = (f, value, ctx = {}) => {
        const h = W.inputHtml(f, value, ctx); if (!h || !top(f, ctx) || ro()) return h;
        const d = obj(ctx.entry?.data), parts = [];
        if (f.comment) parts.push(`<details class="h-fxf-tools"${obj(d._notes)[f.key] ? ' open' : ''}><summary>💬 ${esc(T('Commentaire'))}</summary><textarea rows="2" maxlength="1000" data-fxf-note="${esc(f.key)}" aria-label="${esc(T('Commentaire sur « {name} »', {name: f.label}))}">${esc(obj(d._notes)[f.key] || '')}</textarea></details>`);
        if (TEXTY(f) && (f.aiFill || f.ocrFill)) { const chk = obj(d._chk)[f.key] || '';
            parts.push(`<div class="h-fxf-tools" data-fxf-assist="${esc(f.key)}"><input type="hidden" data-fxf-chk="${esc(f.key)}" value="${esc(chk)}">${f.aiFill && ext().assistantIA?.isOn?.() ? `<button type="button" class="button small secondary" data-fxf-ai>🤖 ${esc(T('Proposer avec l’assistant'))}</button>` : ''}${f.ocrFill && A().loadOcrEngine ? `<label class="button small secondary">📷 ${esc(T('Lire une image'))}<input type="file" accept="image/*" data-fxf-ocr hidden></label>` : ''}
                <span data-fxf-chkmsg>${chk ? `${esc(chk === 'ai' ? T('🤖 Proposé par l’assistant : à valider') : T('📷 Lu dans une image : à vérifier'))} <button type="button" class="button small" data-fxf-ok>✔ ${esc(T('Vérifié'))}</button>` : ''}</span></div>`); }
        return parts.length ? h.replace(/<\/(div|label|fieldset)>\s*$/, m => `${parts.join('')}${m}`) : h;
    };
    F.readAll = (form, fields, ctx = {}) => {
        const r = W.readAll(form, fields, ctx); if (arr(fields).some(f => f._sk)) return r;
        const notes = {}, chk = {};
        form.querySelectorAll('[data-fxf-note]').forEach(t => { if (t.value.trim()) notes[t.dataset.fxfNote] = t.value.trim(); });
        form.querySelectorAll('[data-fxf-chk]').forEach(h => { if (h.value) chk[h.dataset.fxfChk] = h.value; });
        if (Object.keys(notes).length) r.data._notes = notes;
        if (Object.keys(chk).length) r.data._chk = chk;
        return r;
    };
    const chkMsg = (bar, kind) => { bar.querySelector('[data-fxf-chk]').value = kind; bar.querySelector('[data-fxf-chkmsg]').innerHTML = kind ? `${esc(kind === 'ai' ? T('🤖 Proposé par l’assistant : à valider') : T('📷 Lu dans une image : à vérifier'))} <button type="button" class="button small" data-fxf-ok>✔ ${esc(T('Vérifié'))}</button>` : ''; };
    F.bindForm = (form, fields, ctx = {}) => {
        const first = form && !form.dataset.fxBound; W.bindForm(form, fields, ctx); if (!first || arr(fields).some(f => f._sk)) return;
        form.addEventListener('click', async e => {
            const bar = e.target.closest('[data-fxf-assist]'); if (!bar) return;
            const f = arr(fields).find(x => x.key === bar.dataset.fxfAssist), inp = form.querySelector(`[name="f_${f?.key}"]`); if (!f || !inp) return;
            if (e.target.closest('[data-fxf-ok]')) { chkMsg(bar, ''); return; }
            if (e.target.closest('[data-fxf-ai]')) {
                const b = e.target.closest('[data-fxf-ai]'), pid = Number(ctx.entry?.person_id || A().state?.currentPerson?.person?.id) || 0; b.disabled = true; const old = b.textContent; b.textContent = `🤖 ${T('L’assistant réfléchit…')}`;
                try { const r = await post('cpf_ai_fill', {person_id: pid, label: f.label, help: f.help || ''}); const before = inp.value, kind = bar.querySelector('[data-fxf-chk]').value; inp.value = r.text; fire(inp); chkMsg(bar, 'ai');
                    undo(T('Proposition de l’assistant posée'), () => { inp.value = before; fire(inp); chkMsg(bar, kind); }); }
                catch (err) { toast(err.message, 'error'); } finally { b.disabled = false; b.textContent = old; }
            }
        });
        form.addEventListener('change', async e => {
            const fi = e.target.closest('[data-fxf-ocr]'); if (!fi || !fi.files?.[0]) return; const bar = fi.closest('[data-fxf-assist]'), f = arr(fields).find(x => x.key === bar.dataset.fxfAssist), inp = form.querySelector(`[name="f_${f?.key}"]`); if (!inp) return;
            const msg = bar.querySelector('[data-fxf-chkmsg]'); msg.textContent = T('Lecture de l’image…');
            try { const Tz = await A().loadOcrEngine(), r = await Tz.recognize(fi.files[0], 'fra'), txt = String(r?.data?.text || '').trim(); if (!txt) throw new Error(T('Aucun texte lu sur cette image.'));
                const before = inp.value, kind = bar.querySelector('[data-fxf-chk]').value; inp.value = inp.tagName === 'TEXTAREA' ? txt : txt.replace(/\s+/g, ' ').slice(0, 2000); fire(inp); chkMsg(bar, 'ocr');
                undo(T('Texte lu dans l’image posé'), () => { inp.value = before; fire(inp); chkMsg(bar, kind); }); }
            catch (err) { msg.textContent = ''; toast(err.message, 'error'); } finally { fi.value = ''; }
        });
    };
    F.valueHtml = (f, v, ctx = {}) => {
        let h = W.valueHtml(f, v, ctx); if (!h || !top(f, ctx)) return h;
        const d = obj(ctx.entry?.data), note = obj(d._notes)[f.key], chk = obj(d._chk)[f.key], hist = arr(obj(d._hist)[f.key]);
        if (chk) h += ` <span class="h-fxf-flag">${esc(chk === 'ai' ? T('🤖 à valider') : T('📷 à vérifier'))}</span>`;
        if (f.hist && hist.length && !ro() && Number(ctx.entry?.id)) h += ` <button type="button" class="icon-button" data-fxf-histbtn="${esc(f.key)}" data-entry="${Number(ctx.entry.id)}" title="${esc(T('Historique : {n} ancienne(s) valeur(s)', {n: hist.length}))}" aria-label="${esc(T('Historique : {n} ancienne(s) valeur(s)', {n: hist.length}))}">🕓</button>`;
        if (note) h += `<div class="h-fxf-note">💬 ${esc(note)}</div>`;
        return f.noPrint ? `<span class="h-fxf-noprint">${h}</span>` : h;
    };
    /** 🕓 la fenêtre de l'historique : chaque ancienne valeur, « ↶ Remettre » (↶ Annuler remet celle d'avant) */
    function openHist(btnEl) {
        const key = btnEl.dataset.fxfHistbtn, id = Number(btnEl.dataset.entry), blocks = arr(A().state?.currentPerson?.heritage?.custom_blocks);
        let def = null, entry = null; blocks.forEach(b => arr(b.entries).forEach(e => { if (Number(e.id) === id) { def = b; entry = e; } }));
        const f = arr(def?.fields).find(x => x.key === key); if (!f || !entry) return;
        const hist = arr(obj(entry.data._hist)[key]), open = ext().openDialog || A().openDialog; if (!open) return;
        const restore = async i => { try { await post('cpf_hist_restore', {entry_id: id, key, i}); ext().refreshView?.(); return true; } catch (err) { toast(err.message, 'error'); return false; } };
        open({eyebrow: T('HISTORIQUE'), title: `🕓 ${f.label}`, submitLabel: T('Fermer'), onSubmit: () => true,
            body: `<p class="muted">${esc(T('Maintenant : {v}', {v: F.text(f, entry.data[key], {entry, data: entry.data, fields: def.fields}) || '—'}))}</p><ol class="h-fxf-hist">${hist.map((x, i) => `<li><small class="muted">${esc(T('Jusqu’au {date}', {date: F.stampText(x.at) || '?'}))}</small><span>${esc(F.text(f, x.v, {entry, data: entry.data, fields: def.fields}) || '—')}</span><span><button type="button" class="button small secondary" data-fxf-restore="${i}">↶ ${esc(T('Remettre cette valeur'))}</button></span></li>`).join('')}</ol>`,
            onOpen: dlg => dlg.addEventListener('click', async e => { const b = e.target.closest('[data-fxf-restore]'); if (!b) return; b.disabled = true;
                if (await restore(Number(b.dataset.fxfRestore))) { dlg.close(); undo(T('Ancienne valeur remise dans « {name} »', {name: f.label}), () => restore(0), () => restore(0)); } else b.disabled = false; })});
    }
    document.addEventListener('click', e => { const b = e.target.closest?.('[data-fxf-histbtn]'); if (b) { e.preventDefault(); openHist(b); } });
})();
