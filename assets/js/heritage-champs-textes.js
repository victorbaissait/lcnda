/* LCNDA — 🧩 Sortes de champs « 📝 Textes et mise en forme » (27 à 33) pour les blocs faits soi-même, déclarées dans le registre
 * window.LCNDA_FIELDS (heritage-champs-registre.js ; serveur : lib/champs_plus_textes.php).
 *   27 🅰️ Texte mis en forme : gras, italique, souligné, barré, listes, liens — assaini ici (richClean) ET sur le serveur
 *      (champs_plus_rich_clean) : seules ces balises restent, aucun attribut sauf le lien http(s) / mailto, jamais de script.
 *   28 ☑️ Liste de tâches · 29 ▦ Tableau (lignes et colonnes au choix) · 30 📜 Extrait d'acte (un passage d'une image de l'app, choisi en
 *      glissant dessus, à côté de sa transcription ; 🔍 agrandi par la visionneuse de l'app, LCNDA_APP.openLightbox)
 *   31 🔖 Titre de section / séparateur · 32 💡 Texte d'aide fixe
 *   33 🔒 Note privée : seulement pour soi. Jamais imprimée (no-print + @media print), jamais dans un export, la recherche, une enquête
 *      ou un trésor (toText = ''), jamais en consultation ni pour un invité (le serveur ne l'envoie pas : private_notes).
 * Le petit outillage commun (menu de choix d'un média, cadre glissé sur une image, envoi par upload.php, ↶ Annuler) : LCNDA_EXT.champsKit,
 *   repris par heritage-champs-medias.js (34 à 38). Essais : tests/test-champs-plus-3.js */
(() => {
    'use strict';
    const F = window.LCNDA_FIELDS; if (!F) return;
    const {esc, T, arr, obj} = F;
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const val = (box, name) => box.querySelector(`[name="${name}"]`);
    const fire = el => el?.dispatchEvent(new Event('input', {bubbles: true}));
    const nl = s => esc(s).replace(/\n/g, '<br>');
    const btn = (attrs, txt, title = '') => `<button type="button" class="icon-button" ${attrs}${title ? ` title="${esc(title)}" aria-label="${esc(title)}"` : ''}>${txt}</button>`;
    const json = (s, d) => { try { const v = JSON.parse(s); return v ?? d; } catch (_) { return d; } };

    /* ═════════ l'outillage commun (aussi pour heritage-champs-medias.js) ═════════ */
    const mediaSrc = f => (f ? `media/${encodeURIComponent(f)}` : '');
    /** ↶ Annuler (jamais de question) */
    const undo = (msg, back) => { if (A().undoToast) A().undoToast(msg, {undo: back}); else A().toast?.(msg); };
    /** le menu de choix commun (LCNDA_PICKER), pour un média de l'app ; la valeur va dans le champ caché du champ, pas dans le formulaire */
    const pickMedia = (id, type) => (window.LCNDA_PICKER?.pickerField ? window.LCNDA_PICKER.pickerField({name: '', hiddenName: false, kind: 'media', value: Number(id) || null, allowCreate: false, filter: type ? {media_type: type} : {}}) : '');
    const pct = n => Math.round(Math.max(0, Math.min(100, Number(n) || 0)) * 1000) / 1000;
    /** glisser sur une image (stage : position relative) → un cadre en % ; onMove(rect) pendant, onDone(rect) au lâcher (rect trop petit : null) */
    function rectDrag(stage, {onMove, onDone} = {}) {
        let st = null;
        const at = e => { const r = stage.getBoundingClientRect(); return [pct((e.clientX - r.left) / r.width * 100), pct((e.clientY - r.top) / r.height * 100)]; };
        const rect = (a, b) => ({x: Math.min(a[0], b[0]), y: Math.min(a[1], b[1]), w: pct(Math.abs(b[0] - a[0])), h: pct(Math.abs(b[1] - a[1]))});
        stage.addEventListener('pointerdown', e => { if (e.button > 0 || e.target.closest('button, input')) return; e.preventDefault(); stage.setPointerCapture?.(e.pointerId); st = at(e); onMove?.(rect(st, st)); });
        stage.addEventListener('pointermove', e => { if (st) onMove?.(rect(st, at(e))); });
        const end = e => { if (!st) return; const r = rect(st, at(e)); st = null; onDone?.(r.w >= 1 && r.h >= 1 ? r : null); };
        stage.addEventListener('pointerup', end); stage.addEventListener('pointercancel', () => { st = null; onDone?.(null); });
    }
    const boxStyle = r => `left:${pct(r.x)}%;top:${pct(r.y)}%;width:${pct(r.w)}%;height:${pct(r.h)}%`;
    /** envoyer un fichier (Blob) par upload.php, rattaché à la fiche ouverte : mêmes contrôles que les Médias (jeton, formats, taille, consultation refusée) */
    async function upload(blob, name, {title = '', audioOnly = false} = {}) {
        const S = A().state || {}, pid = Number(S.currentPersonId) || 0;
        if (!pid) throw new Error(T('Ouvre d’abord la fiche de la personne.'));
        const fd = new FormData(); fd.append('person_id', String(pid)); fd.append('csrf', S.csrf || ''); if (title) fd.append('title', title); if (audioOnly) fd.append('audio_only', '1');
        fd.append('files[]', blob, name);
        const r = await fetch('upload.php', {method: 'POST', body: fd, headers: {'X-CSRF-Token': S.csrf || ''}});
        const j = await r.json().catch(() => ({error: T('Réponse illisible du serveur')}));
        if (!r.ok || j.error) throw new Error(j.error || T('Envoi impossible'));
        const id = Number(arr(j.media)[0]?.id || arr(j.media)[0]) || 0; if (!id) throw new Error(T('Envoi impossible'));
        return id;
    }
    /** du travail à finir avant l'enregistrement de la fenêtre « Remplir » (un dessin à envoyer…) : la fenêtre attend, puis enregistre */
    const PENDING = new WeakMap();
    function beforeSubmit(form, fn) {
        if (!form) return;
        if (!PENDING.has(form)) {
            PENDING.set(form, new Set());
            // (capture : avant l'enregistrement de la fenêtre, qui ne voit pas ce premier envoi ; le travail fini, le formulaire est renvoyé)
            form.addEventListener('submit', e => {
                const todo = [...PENDING.get(form)].filter(t => t.dirty()); if (!todo.length || form.dataset.fxWait === '1') return;
                e.preventDefault(); e.stopImmediatePropagation();
                form.dataset.fxWait = '1'; const b = form.querySelector('[type=submit]'); if (b) b.disabled = true;
                Promise.all(todo.map(t => t.run())).then(() => { delete form.dataset.fxWait; if (b) b.disabled = false; form.requestSubmit(); })
                    .catch(err => { delete form.dataset.fxWait; if (b) b.disabled = false; A().toast?.(err.message || String(err), 'error'); });
            }, true);
        }
        PENDING.get(form).add(fn);
    }
    // 🔍 un extrait ou une image d'un champ : la visionneuse de l'app (zoom), en lecture seule en consultation
    document.addEventListener('click', e => {
        const z = e.target.closest?.('[data-fx-zoom]'); if (!z || z.closest('form [data-fx]')) return;
        e.preventDefault();
        const it = {id: Number(z.dataset.fxZoomId) || 0, filename: z.dataset.fxZoom, thumbnail: z.dataset.fxZoom, title: z.dataset.fxZoomT || '', media_type: 'image'};
        if (A().openLightbox) A().openLightbox([it], 0, true); else window.open(mediaSrc(it.filename), '_blank', 'noopener');
    });
    ext.champsKit = {mediaSrc, undo, pickMedia, rectDrag, boxStyle, upload, beforeSubmit, pct, json, nl, btn};

    /* ═════════ 27 🅰️ Texte mis en forme (assaini) ═════════ */
    const DROP = /^(SCRIPT|STYLE|IFRAME|OBJECT|EMBED|SVG|MATH|TEMPLATE|NOSCRIPT|TEXTAREA|SELECT|BUTTON|FORM|INPUT|TITLE|HEAD|META|LINK|FRAME|FRAMESET|APPLET|IMG|VIDEO|AUDIO|CANVAS)$/;
    const hrefOk = h => /^(https?:\/\/[^\s"'<>]+|mailto:[^\s"'<>:]+@[^\s"'<>]+)$/i.test(h) && h.length <= 2000;
    const txt = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    function node(n, depth) {
        if (depth > 40) return '';
        if (n.nodeType === 3 || n.nodeType === 4) return txt(n.data);
        if (n.nodeType !== 1) return '';
        const tag = n.tagName.toUpperCase();
        if (DROP.test(tag)) return '';
        if (tag === 'BR') return '<br>';
        const kids = [...n.childNodes].map(c => node(c, depth + 1)).join('');
        if (tag === 'B' || tag === 'STRONG') return `<b>${kids}</b>`;
        if (tag === 'I' || tag === 'EM') return `<i>${kids}</i>`;
        if (['U', 'S', 'UL', 'OL', 'LI'].includes(tag)) { const t = tag.toLowerCase(); return `<${t}>${kids}</${t}>`; }
        if (/^(P|DIV|H[1-6]|BLOCKQUOTE)$/.test(tag)) return `<p>${kids}</p>`;
        if (tag === 'A') { const h = String(n.getAttribute('href') || '').replace(/[\u0000- \u007f]+/g, ''); return hrefOk(h) ? `<a href="${esc(h)}" target="_blank" rel="noopener noreferrer">${kids}</a>` : kids; }
        return kids;
    }
    /** le texte mis en forme, assaini (le même calcul que champs_plus_rich_clean côté serveur) ; DOMParser : rien ne s'exécute pendant la lecture */
    function richClean(html) {
        const s = String(html ?? '').replace(/\u0000/g, '').slice(0, 60000); if (!s.trim()) return '';
        const doc = new DOMParser().parseFromString(`<!doctype html><html><body><div id="cp-rich">${s}</div></body></html>`, 'text/html');
        const root = doc.getElementById('cp-rich') || doc.body;
        const out = [...root.childNodes].map(c => node(c, 1)).join('').replace(/(<p><\/p>)+/g, '');
        return richText(out) ? out.slice(0, 40000) : '';
    }
    function richText(html) {
        const s = String(html ?? '').replace(/<li>/gi, '\n• ').replace(/<br>|<\/p>|<\/li>|<ul>|<ol>|<\/ul>|<\/ol>/gi, '\n').replace(/<[^>]*>/g, '');
        const d = new DOMParser().parseFromString(`<!doctype html><body><textarea>${s.replace(/<\/textarea/gi, '')}</textarea>`, 'text/html').querySelector('textarea')?.value ?? '';
        return d.replace(/[ \t]+\n/g, '\n').replace(/\n{2,}/g, '\n').trim();
    }
    const RICH_TOOLS = [['bold', '<b>G</b>', 'Gras'], ['italic', '<i>I</i>', 'Italique'], ['underline', '<u>S</u>', 'Souligné'], ['strikeThrough', '<s>B</s>', 'Barré'],
        ['insertUnorderedList', '•', 'Liste à puces'], ['insertOrderedList', '1.', 'Liste numérotée'], ['link', '🔗', 'Lien'], ['unlink', '⛓', 'Retirer le lien'], ['removeFormat', '⌫', 'Sans mise en forme']];
    F.register({type: 'richtext', icon: '🅰️', label: 'Texte mis en forme', help: 'Gras, italique, listes et liens : un récit, une biographie…', cat: 'text', full: true,
        valueEditorHtml: (f, v, c) => { const h = richClean(v); return `<div class="h-fx-rich-ed" data-fx-rich><input type="hidden" name="${c.name}" value="${esc(h)}">
            <div class="h-fx-rich-bar" role="toolbar" aria-label="${esc(T('Mise en forme'))}">${RICH_TOOLS.map(([k, ic, l]) => `<button type="button" class="button small secondary" data-fx-cmd="${k}" title="${esc(T(l))}" aria-label="${esc(T(l))}">${ic}</button>`).join('')}</div>
            <span class="h-fx-linkrow" data-fx-linkrow hidden><input type="url" data-fx-linkurl placeholder="https://…" aria-label="${esc(T('Adresse du lien'))}"><button type="button" class="button small" data-fx-linkok>✓ ${esc(T('OK'))}</button></span>
            <div class="h-fx-rich-area" contenteditable="true" role="textbox" aria-multiline="true" aria-label="${esc(f.label)}" data-fx-richarea>${h}</div></div>`; },
        bind: (box, f, c) => {
            const area = box.querySelector('[data-fx-richarea]'), hid = val(box, c.name), row = box.querySelector('[data-fx-linkrow]'), url = box.querySelector('[data-fx-linkurl]'); if (!area || !hid) return;
            let range = null;
            const sync = () => { hid.value = richClean(area.innerHTML); fire(hid); };
            area.addEventListener('input', sync);
            area.addEventListener('paste', e => { e.preventDefault(); const d = e.clipboardData; const h = d?.getData('text/html'); const clean = h ? richClean(h) : nl(d?.getData('text/plain') || ''); document.execCommand('insertHTML', false, clean); sync(); });
            area.addEventListener('drop', e => e.preventDefault());
            box.querySelector('.h-fx-rich-bar').addEventListener('mousedown', e => { if (e.target.closest('[data-fx-cmd]')) e.preventDefault(); }); // la sélection reste dans le texte
            box.addEventListener('click', e => {
                const b = e.target.closest('[data-fx-cmd]'), ok = e.target.closest('[data-fx-linkok]');
                if (b) {
                    area.focus();
                    if (b.dataset.fxCmd === 'link') { const s = getSelection(); range = s && s.rangeCount && area.contains(s.anchorNode) ? s.getRangeAt(0).cloneRange() : null; row.hidden = false; url.value = 'https://'; url.focus(); url.select(); return; }
                    document.execCommand(b.dataset.fxCmd, false, null); sync(); return;
                }
                if (ok) {
                    const h = url.value.trim(); if (!hrefOk(h)) { window.LCNDA_UI?.fail?.(url, T('Une adresse qui commence par https:// ou mailto:')); return; }
                    area.focus(); const s = getSelection(); if (range) { s.removeAllRanges(); s.addRange(range); }
                    if (s.isCollapsed) document.execCommand('insertHTML', false, `<a href="${esc(h)}">${esc(h)}</a>`); else document.execCommand('createLink', false, h);
                    row.hidden = true; range = null; sync();
                }
            });
            url.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); box.querySelector('[data-fx-linkok]').click(); } if (e.key === 'Escape') { e.preventDefault(); row.hidden = true; area.focus(); } });
        },
        readValue: (box, f, c) => { const a = box.querySelector('[data-fx-richarea]'); if (!a) return undefined; return richClean(a.innerHTML); },
        isEmpty: (f, v) => !richText(richClean(v)),
        renderHtml: (f, v) => { const h = richClean(v); return h ? `<div class="h-fx-rich">${h}</div>` : ''; },
        toText: (f, v) => richText(richClean(v))});

    /* ═════════ 28 ☑️ Liste de tâches ═════════ */
    const taskRow = (t = {}) => `<li class="h-fx-trow" data-fx-trow><input type="checkbox" data-fx-tdone ${t.done ? 'checked' : ''} aria-label="${esc(T('Faite'))}"><input data-fx-ttext value="${esc(t.t || '')}" placeholder="${esc(T('Écrire la tâche…'))}" aria-label="${esc(T('Tâche'))}" maxlength="300">
        <span class="h-row-actions">${btn('data-fx-tup', '↑', T('Monter'))}${btn('data-fx-tdown', '↓', T('Descendre'))}${btn('data-fx-tdel', '✕', T('Retirer la tâche'))}</span></li>`;
    const tasksOf = v => arr(v).map(x => (typeof x === 'string' ? {t: x, done: false} : {t: String(obj(x).t || ''), done: !!obj(x).done})).filter(x => x.t.trim());
    const tasksText = v => tasksOf(v).map(x => `${x.done ? '☑' : '☐'} ${x.t}`).join(' ; ');
    F.register({type: 'tasks', icon: '☑️', label: 'Liste de tâches', help: 'Des choses à faire, à cocher une fois faites', cat: 'text', full: true,
        defaults: () => ({options: []}),
        editorHtml: f => `<label class="span-2">${esc(T('Tâches proposées au départ'))} <small>(${esc(T('une par ligne'))})</small><textarea rows="3" data-be="options" placeholder="${esc(T('Demander l’acte de naissance'))}">${esc(arr(f.options).join('\n'))}</textarea></label>`,
        valueEditorHtml: (f, v, c) => { const list = v === undefined && !Number(c.entry?.id) ? arr(f.options).map(t => ({t, done: false})) : tasksOf(v);
            return `<div class="h-fx-tasks" data-fx-tasks><ul class="h-fx-tlist" data-fx-tlist>${list.map(taskRow).join('')}</ul><p class="h-fx-tfoot"><button type="button" class="button small secondary" data-fx-tadd>＋ ${esc(T('Une tâche'))}</button> <output class="muted" data-fx-tprog></output></p></div>`; },
        bind: (box, f) => {
            const list = box.querySelector('[data-fx-tlist]'); if (!list) return;
            const prog = () => { const all = [...list.querySelectorAll('[data-fx-trow]')].filter(r => r.querySelector('[data-fx-ttext]').value.trim()), done = all.filter(r => r.querySelector('[data-fx-tdone]').checked).length; const o = box.querySelector('[data-fx-tprog]'); if (o) o.textContent = all.length ? T('{d} faite(s) sur {n}', {d: done, n: all.length}) : ''; };
            const changed = () => { prog(); box.dispatchEvent(new Event('fx-change', {bubbles: true})); };
            box.addEventListener('click', e => {
                const r = e.target.closest('[data-fx-trow]');
                if (e.target.closest('[data-fx-tadd]')) { list.insertAdjacentHTML('beforeend', taskRow()); list.lastElementChild.querySelector('[data-fx-ttext]').focus(); changed(); return; }
                if (!r) return;
                if (e.target.closest('[data-fx-tup]') && r.previousElementSibling) list.insertBefore(r, r.previousElementSibling);
                else if (e.target.closest('[data-fx-tdown]') && r.nextElementSibling) list.insertBefore(r.nextElementSibling, r);
                else if (e.target.closest('[data-fx-tdel]')) {
                    const next = r.nextElementSibling, name = r.querySelector('[data-fx-ttext]').value.trim(); r.remove(); changed();
                    undo(T('Tâche « {t} » retirée', {t: name || T('sans nom')}), () => { if (next && next.parentNode === list) list.insertBefore(r, next); else list.appendChild(r); changed(); });
                    return;
                }
                changed();
            });
            box.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('[data-fx-ttext]')) { e.preventDefault(); box.querySelector('[data-fx-tadd]').click(); } });
            box.addEventListener('input', prog); box.addEventListener('change', prog); prog();
        },
        readValue: box => { const l = box.querySelector('[data-fx-tlist]'); if (!l) return undefined; return [...l.querySelectorAll('[data-fx-trow]')].map(r => ({t: r.querySelector('[data-fx-ttext]').value.trim().slice(0, 300), done: r.querySelector('[data-fx-tdone]').checked})).filter(x => x.t); },
        isEmpty: (f, v) => !tasksOf(v).length,
        renderHtml: (f, v) => { const l = tasksOf(v); if (!l.length) return ''; const d = l.filter(x => x.done).length;
            return `<ul class="h-fx-tasklist">${l.map(x => `<li class="${x.done ? 'is-done' : ''}"><span aria-hidden="true">${x.done ? '☑' : '☐'}</span> <span class="sr-only">${esc(x.done ? T('Faite :') : T('À faire :'))}</span>${esc(x.t)}</li>`).join('')}</ul><small class="muted">${esc(T('{d} faite(s) sur {n}', {d, n: l.length}))}</small>`; },
        toText: (f, v) => tasksText(v)});

    /* ═════════ 29 ▦ Tableau ═════════ */
    const tableOf = (f, v, fresh) => {
        const o = obj(v); let cols = arr(o.cols).map(String), rows = arr(o.rows).map(r => arr(r).map(x => String(x ?? '')));
        if (!cols.length) cols = arr(f.options).length ? arr(f.options).map(String) : [T('Colonne 1'), T('Colonne 2')];
        if (!rows.length && fresh) rows = Array.from({length: Math.max(1, Math.min(50, Number(f.rows) || 3))}, () => cols.map(() => ''));
        return {cols, rows: rows.map(r => cols.map((_, i) => r[i] ?? ''))};
    };
    const tableEdit = t => `<div class="h-fx-tscroll"><table class="h-fx-tedit"><thead><tr>${t.cols.map((c, i) => `<th><span class="h-fx-thcell"><input data-fx-th value="${esc(c)}" aria-label="${esc(T('Nom de la colonne {n}', {n: i + 1}))}" maxlength="80">${btn(`data-fx-tcoldel="${i}"`, '✕', T('Retirer la colonne'))}</span></th>`).join('')}<th aria-hidden="true"></th></tr></thead>
        <tbody>${t.rows.map((r, ri) => `<tr>${r.map((x, i) => `<td><input data-fx-td value="${esc(x)}" aria-label="${esc(T('Ligne {r}, {c}', {r: ri + 1, c: t.cols[i] || i + 1}))}" maxlength="500"></td>`).join('')}<td>${btn(`data-fx-trowdel="${ri}"`, '✕', T('Retirer la ligne'))}</td></tr>`).join('')}</tbody></table></div>`;
    const tableRead = box => ({cols: [...box.querySelectorAll('[data-fx-th]')].map(x => x.value.trim().slice(0, 80)), rows: [...box.querySelectorAll('tbody tr')].map(tr => [...tr.querySelectorAll('[data-fx-td]')].map(x => x.value.trim().slice(0, 500)))});
    const tableClean = t => { const rows = arr(t?.rows).filter(r => arr(r).some(x => String(x ?? '').trim())); return rows.length ? {cols: arr(t.cols), rows} : []; };
    const tableText = v => { const t = tableClean(v); if (!t.rows) return ''; return [...(t.cols.join('') ? [t.cols.join(' | ')] : []), ...t.rows.map(r => r.join(' | '))].join(' ; '); };
    F.register({type: 'table', icon: '▦', label: 'Tableau', help: 'Des lignes et des colonnes à toi : un inventaire, un relevé, des comptes…', cat: 'text', full: true,
        defaults: () => ({options: ['Colonne 1', 'Colonne 2'], rows: 3}),
        editorHtml: f => `<label class="span-2">${esc(T('Les colonnes'))} <small>(${esc(T('une par ligne'))})</small><textarea rows="3" data-be="options">${esc(arr(f.options).join('\n'))}</textarea></label><label>${esc(T('Lignes au départ'))}<input type="number" data-be="rows" min="1" max="50" value="${esc(f.rows ?? 3)}"></label>`,
        valueEditorHtml: (f, v, c) => `<div class="h-fx-table-ed" data-fx-table>${tableEdit(tableOf(f, v, true))}<p class="h-fx-tfoot"><button type="button" class="button small secondary" data-fx-trowadd>＋ ${esc(T('Une ligne'))}</button><button type="button" class="button small secondary" data-fx-tcoladd>＋ ${esc(T('Une colonne'))}</button></p></div>`,
        bind: (box, f) => {
            const ed = box.querySelector('[data-fx-table]'); if (!ed) return;
            const draw = t => { ed.querySelector('.h-fx-tscroll').outerHTML = tableEdit(t); box.dispatchEvent(new Event('fx-change', {bubbles: true})); };
            ed.addEventListener('click', e => {
                const b = e.target.closest('button'); if (!b) return; const t = tableRead(ed), before = JSON.parse(JSON.stringify(t));
                if (b.matches('[data-fx-trowadd]')) { if (t.rows.length >= 200) return; t.rows.push(t.cols.map(() => '')); draw(t); ed.querySelector('tbody tr:last-child [data-fx-td]')?.focus(); }
                else if (b.matches('[data-fx-tcoladd]')) { if (t.cols.length >= 30) return; t.cols.push(T('Colonne {n}', {n: t.cols.length + 1})); t.rows.forEach(r => r.push('')); draw(t); }
                else if (b.dataset.fxTrowdel !== undefined) { t.rows.splice(Number(b.dataset.fxTrowdel), 1); draw(t); undo(T('Ligne retirée du tableau'), () => draw(before)); }
                else if (b.dataset.fxTcoldel !== undefined) { if (t.cols.length <= 1) return; const i = Number(b.dataset.fxTcoldel), name = t.cols[i]; t.cols.splice(i, 1); t.rows.forEach(r => r.splice(i, 1)); draw(t); undo(T('Colonne « {c} » retirée', {c: name || i + 1}), () => draw(before)); }
            });
        },
        readValue: box => { const ed = box.querySelector('[data-fx-table]'); return ed ? tableClean(tableRead(ed)) : undefined; },
        isEmpty: (f, v) => !arr(obj(v).rows).length,
        renderHtml: (f, v) => { const t = tableClean(v); if (!t.rows) return '';
            return `<div class="h-fx-tscroll"><table class="h-fx-table">${t.cols.join('') ? `<thead><tr>${t.cols.map(c => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead>` : ''}<tbody>${t.rows.map(r => `<tr>${t.cols.map((_, i) => `<td>${esc(r[i] ?? '')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`; },
        toText: (f, v) => tableText(v)});

    /* ═════════ 30 📜 Extrait d'acte : un passage d'une image de l'app + sa transcription ═════════ */
    const cropOf = v => { const c = obj(obj(v).crop); return c.w > 0 && c.h > 0 ? {x: pct(c.x), y: pct(c.y), w: pct(c.w), h: pct(c.h)} : {x: 0, y: 0, w: 100, h: 100}; };
    /** le passage choisi, montré en découpant l'image (CSS seulement : s'imprime tel quel) ; 🔍 la visionneuse de l'app au clic */
    function cropHtml(v) {
        const o = obj(v), c = cropOf(o), r = Number(o.r) > 0 ? Number(o.r) : 1; if (!o.f) return '';
        const ar = Math.max(0.05, Math.min(20, (c.w * r) / c.h));
        return `<button type="button" class="h-fx-crop" data-fx-zoom="${esc(o.f)}" data-fx-zoom-id="${Number(o.id) || 0}" data-fx-zoom-t="${esc(o.t || '')}" style="aspect-ratio:${ar.toFixed(4)}" title="${esc(T('🔍 Voir l’image entière'))}" aria-label="${esc(T('🔍 Voir l’image entière'))}">
            <img src="${esc(mediaSrc(o.f))}" alt="${esc(o.t || T('Extrait d’acte'))}" loading="lazy" draggable="false" style="width:${(10000 / c.w).toFixed(3)}%;height:${(10000 / c.h).toFixed(3)}%;left:${(-c.x / c.w * 100).toFixed(3)}%;top:${(-c.y / c.h * 100).toFixed(3)}%"></button>`;
    }
    F.register({type: 'actextract', icon: '📜', label: 'Extrait d’acte', help: 'Un passage de l’image d’un acte, à côté de sa transcription', cat: 'text', full: true,
        valueEditorHtml: (f, v, c) => { const o = obj(v), cr = cropOf(o);
            return `<div class="h-fx-act" data-fx-act><input type="hidden" name="${c.name}" value="${esc(JSON.stringify({id: Number(o.id) || 0, f: o.f || '', t: o.t || '', r: Number(o.r) || 1, crop: cr}))}">
                <div class="h-fx-actpick"><span class="pk-lab">${esc(T('L’image de l’acte'))}</span>${pickMedia(o.id, 'image')}</div>
                <div class="h-fx-stage" data-fx-stage ${o.f ? '' : 'hidden'}><img data-fx-img src="${esc(mediaSrc(o.f))}" alt="" draggable="false"><span class="h-fx-rect" data-fx-rect style="${boxStyle(cr)}"></span></div>
                <p class="h-fx-acthelp" ${o.f ? '' : 'hidden'}><small class="muted">${esc(T('Glisse sur l’image pour choisir le passage de l’acte.'))}</small> <button type="button" class="button small secondary" data-fx-cropall>↺ ${esc(T('Toute l’image'))}</button></p>
                <label class="h-fx-sub">${esc(T('Transcription'))}<textarea rows="5" data-fx-acttext placeholder="${esc(T('L’an mil huit cent…'))}">${esc(o.text || '')}</textarea></label></div>`; },
        bind: (box, f, c) => {
            const hid = val(box, c.name), stage = box.querySelector('[data-fx-stage]'), img = box.querySelector('[data-fx-img]'), rect = box.querySelector('[data-fx-rect]'); if (!hid || !stage) return;
            const get = () => json(hid.value, {}), set = o => { hid.value = JSON.stringify(o); fire(hid); };
            const ratio = () => { if (img.naturalWidth && img.naturalHeight) { const o = get(); o.r = Math.round(img.naturalWidth / img.naturalHeight * 10000) / 10000; set(o); } };
            img.addEventListener('load', ratio); if (img.complete) ratio();
            box.addEventListener('picker-change', e => {
                const it = e.detail?.item, o = get();
                if (it && it.filename) { Object.assign(o, {id: Number(it.id) || 0, f: it.filename, t: it.title || '', crop: {x: 0, y: 0, w: 100, h: 100}}); img.src = mediaSrc(it.filename); rect.setAttribute('style', boxStyle(o.crop)); }
                else Object.assign(o, {id: 0, f: '', t: ''});
                stage.hidden = !o.f; box.querySelector('.h-fx-acthelp').hidden = !o.f; set(o);
            });
            rectDrag(stage, {onMove: r => rect.setAttribute('style', boxStyle(r)), onDone: r => { const o = get(); if (r) o.crop = r; rect.setAttribute('style', boxStyle(o.crop)); set(o); }});
            box.querySelector('[data-fx-cropall]')?.addEventListener('click', () => { const o = get(); o.crop = {x: 0, y: 0, w: 100, h: 100}; rect.setAttribute('style', boxStyle(o.crop)); set(o); });
        },
        readValue: (box, f, c) => { const hid = val(box, c.name); if (!hid) return undefined; const o = json(hid.value, {}), text = (box.querySelector('[data-fx-acttext]')?.value || '').trim(); if (!o.id && !text) return ''; return {id: Number(o.id) || 0, r: Number(o.r) || 1, crop: cropOf(o), text}; },
        isEmpty: (f, v) => !Number(obj(v).id) && !String(obj(v).text || '').trim(),
        renderHtml: (f, v) => { const o = obj(v); if (!o.f && !o.text) return ''; return `<div class="h-fx-actview${o.f ? '' : ' is-textonly'}">${cropHtml(o)}${o.text ? `<div class="h-fx-acttx">${nl(o.text)}</div>` : ''}</div>`; },
        toText: (f, v) => { const o = obj(v); return `${o.text || ''}${o.t ? ` (${T('extrait de « {t} »', {t: o.t})})` : ''}`.trim(); }});

    /* ═════════ 31 🔖 Titre de section / séparateur ═════════ */
    const SEC = [['title', 'Titre de section'], ['line', 'Trait de séparation']];
    F.register({type: 'section', icon: '🔖', label: 'Titre de section', help: 'Un titre ou un trait pour ranger le bloc en parties', cat: 'text', fillable: false, noHelp: true, full: true, wraps: false,
        defaults: () => ({style: 'title'}),
        editorHtml: f => `<label>${esc(T('Présentation'))}<select data-be="style">${SEC.map(([k, l]) => `<option value="${k}" ${(f.style || 'title') === k ? 'selected' : ''}>${esc(T(l))}</option>`).join('')}</select></label>`,
        valueEditorHtml: f => `<div class="span-2 h-fx-section is-${f.style === 'line' ? 'line' : 'title'}" role="separator"><span>${f.style === 'line' ? '' : esc(f.label)}</span></div>`,
        readValue: () => undefined,
        renderHtml: f => `<span class="h-fx-sep is-${f.style === 'line' ? 'line' : 'title'}" aria-hidden="true"></span>`,
        toText: () => ''});

    /* ═════════ 32 💡 Texte d'aide fixe ═════════ */
    F.register({type: 'helptext', icon: '💡', label: 'Texte d’aide fixe', help: 'Une explication montrée à qui remplit le bloc', cat: 'text', fillable: false, noHelp: true, full: true, wraps: false,
        defaults: () => ({text: '', onFiche: false}),
        editorHtml: f => `<label class="span-2">${esc(T('Le texte'))}<textarea rows="3" data-be="text" maxlength="1000" placeholder="${esc(T('Recopie la date telle qu’elle est écrite dans l’acte.'))}">${esc(f.text || '')}</textarea></label><label class="checkbox-line"><input type="checkbox" data-be="onFiche" ${f.onFiche ? 'checked' : ''}> ${esc(T('Le montrer aussi sur la fiche'))}</label>`,
        valueEditorHtml: f => (f.text ? `<div class="span-2 h-fx-helpbox" role="note">💡 ${nl(f.text)}</div>` : ''),
        readValue: () => undefined,
        renderHtml: f => (f.onFiche && f.text ? `<div class="h-fx-helpbox" role="note">💡 ${nl(f.text)}</div>` : ''),
        toText: () => ''});

    /* ═════════ 33 🔒 Note privée ═════════ */
    const privOf = (v, ctx, f) => { const x = v ?? ctx?.entry?.private_notes?.[f.key]; return typeof x === 'string' ? x : String(obj(x).text || ''); };
    F.register({type: 'privnote', icon: '🔒', label: 'Note privée', help: 'Seulement pour toi : jamais imprimée, exportée, partagée, ni sur le site familial', cat: 'text', full: true,
        valueEditorHtml: (f, v, c) => `<div class="h-fx-privbox"><p class="h-fx-privwarn">🔒 ${esc(T('Seulement pour toi : jamais imprimée, exportée ni partagée, ni montrée sur le site familial, en consultation ou aux invités.'))}</p><textarea name="${c.name}" rows="3"${c.req}>${esc(privOf(v, c, f))}</textarea></div>`,
        readValue: (box, f, c) => { const el = val(box, c.name); if (!el) return undefined; const t = el.value.trim(); return t ? {text: t} : ''; },
        isEmpty: (f, v) => !String(typeof v === 'string' ? v : obj(v).text || '').trim(),
        renderHtml: (f, v, ctx) => { if (F.readOnly()) return ''; const t = privOf(v, ctx, f); return t ? `<div class="h-fx-priv no-print no-export" data-fx-private><small>🔒 ${esc(T('Note privée : seulement pour toi'))}</small><p>${nl(t)}</p></div>` : ''; },
        toText: () => ''}); // 🔒 jamais dans l'impression, l'export, la recherche, une enquête ou un trésor

    F.richClean = richClean; F.richText = richText; // (pour d'autres sortes et les essais)
})();
