/* LCNDA — 🧰 Petits outils, lot B : 👁 Regarder un fichier, sans l'importer (maquette docs/design/petits-outils.html, partie 4).
 *  Un fichier reçu (pièce jointe, clé USB…) s'ouvre ici, lu sur l'ordinateur ; RIEN n'est rangé dans l'app sans un clic :
 *   - images, sons, vidéos : le lecteur du navigateur ; PDF : pdf.js déjà livré (assets/vendor/pdfjs, chargé à la demande) ;
 *   - .txt, .md : le texte ; .html : dans un cadre isolé (sans script, sans rien charger d'Internet) ;
 *   - .docx, .odt, .rtf : le moteur du traitement de texte (LCNDA_TEXT.readFile), en lecture seule ;
 *   - .xlsx, .ods, .csv, .tsv : le moteur du tableur (LCNDA_SHEET.readFile), en lecture seule, feuille par feuille ;
 *   - .ged : un résumé (nombre de personnes, de familles, de sources ; version, logiciel ; la liste des noms), lu comme le fait
 *     déjà le coup d'œil de la fenêtre d'import (app-actions.js) — l'import, lui, reste « ⤒ Importer » ;
 *   - .zip : la liste du contenu (LCNDA_SHEET.unzip), chaque élément se regarde à son tour ; « 🗜 Archives » s'il est là.
 *  Boutons : « ＋ Ajouter à mes documents » (images, sons, vidéos, PDF), « 🔄 Convertir » (si ext.convertir), « 🗜 » (si ext.archiver).
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const B = () => ext.outilsB;
    const extOf = n => (/\.([a-z0-9]{1,8})$/i.exec(String(n || '')) || [])[1]?.toLowerCase() || '';
    /** la sorte d'un fichier : par son nom et ses premiers octets */
    async function kindOf(file) {
        const e = extOf(file.name), head = new Uint8Array(await file.slice(0, 8).arrayBuffer()), zip = head[0] === 0x50 && head[1] === 0x4b;
        if (/^image\//.test(file.type) || ['jpg', 'jpeg', 'png', 'gif', 'webp', 'avif', 'bmp', 'svg', 'ico'].includes(e)) return 'image';
        if (/^audio\//.test(file.type) || ['mp3', 'wav', 'ogg', 'oga', 'opus', 'm4a', 'flac', 'aac', 'aif', 'aiff'].includes(e)) return 'audio';
        if (/^video\//.test(file.type) || ['mp4', 'webm', 'mov', 'm4v', 'ogv', 'mkv'].includes(e)) return 'video';
        if (e === 'pdf' || (head[0] === 0x25 && head[1] === 0x50 && head[2] === 0x44 && head[3] === 0x46)) return 'pdf';
        if (['eml', 'msg', 'emlx'].includes(e) || /^message\/rfc822$/i.test(file.type)) return 'mail'; // 📧 lu par app-ranger-mail-lire.js
        if (['ged', 'gedcom'].includes(e)) return 'ged';
        if (['docx', 'odt', 'rtf'].includes(e)) return 'doc';
        if (['xlsx', 'ods', 'csv', 'tsv'].includes(e)) return 'sheet';
        if (['html', 'htm'].includes(e)) return 'html';
        if (['md', 'markdown'].includes(e)) return 'md';
        if (['txt', 'json', 'xml', 'log', 'srt', 'vtt', 'ini', 'cfg', 'bib', 'ris'].includes(e) || /^text\//.test(file.type)) return 'text';
        if (zip || e === 'zip') return 'zip';
        return 'other';
    }
    const ICON = {image: '🖼', audio: '🎧', video: '🎬', pdf: '📄', ged: '🌳', doc: '📝', sheet: '🧾', html: '🌐', md: '📝', text: '📃', zip: '🗜', mail: '📧', other: '📁'};

    /* ═════ chaque sorte ═════ */
    let pdfjsP = null;
    const loadPdf = () => { if (!pdfjsP) { pdfjsP = (async () => { const m = await import(new URL('assets/vendor/pdfjs/pdf.min.mjs?v=1', location.href).href); m.GlobalWorkerOptions.workerSrc = new URL('assets/vendor/pdfjs/pdf.worker.min.mjs?v=1', location.href).href; return ext.clearPdf?.(m) || m; })(); pdfjsP.catch(() => { pdfjsP = null; }); } return pdfjsP; };
    async function showPdf(box, file) {
        const {T, esc} = B(), lib = await loadPdf(), doc = await lib.getDocument({data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false}).promise;
        let page = 1;
        box.innerHTML = `<div class="ob-row"><button type="button" class="button small secondary" data-pg="-1" aria-label="${esc(T('Page précédente'))}">◀</button><span data-pgn aria-live="polite"></span><button type="button" class="button small secondary" data-pg="1" aria-label="${esc(T('Page suivante'))}">▶</button></div><div data-pgc></div>`;
        const draw = async () => { const p = await doc.getPage(page), vp0 = p.getViewport({scale: 1}), sc = Math.min(2, 1400 / vp0.width), vp = p.getViewport({scale: sc}), cv = document.createElement('canvas'); cv.width = vp.width; cv.height = vp.height;
            await p.render({canvasContext: cv.getContext('2d'), viewport: vp}).promise; const c = box.querySelector('[data-pgc]'); c.innerHTML = ''; c.appendChild(cv); cv.setAttribute('aria-label', T('Page {p} sur {n}', {p: page, n: doc.numPages}));
            box.querySelector('[data-pgn]').textContent = T('Page {p} sur {n}', {p: page, n: doc.numPages}); };
        box.addEventListener('click', e => { const b = e.target.closest('[data-pg]'); if (!b) return; const n = page + Number(b.dataset.pg); if (n >= 1 && n <= doc.numPages) { page = n; draw(); } });
        await draw();
    }
    /** un cadre isolé : pas de script, rien chargé d'Internet (seulement les images incluses) */
    // avant le cadre : le texte est relu par DOMParser (qui ne charge rien) et tout ce qui irait chercher ailleurs est retiré
    // (le navigateur peut sinon lancer une image avant d'avoir lu la règle CSP du cadre)
    function inert(html) {
        const doc = new DOMParser().parseFromString(String(html || ''), 'text/html'), far = v => /^\s*(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(v || '') && !/^\s*(data|about|#)/i.test(v || '');
        doc.querySelectorAll('script, iframe, frame, frameset, object, embed, applet, link, base, meta, form, portal').forEach(e => e.remove());
        doc.querySelectorAll('*').forEach(e => { [...e.attributes].forEach(a => { const n = a.name.toLowerCase(), v = a.value;
            if (n.startsWith('on') || ((n === 'src' || n === 'href' || n === 'poster' || n === 'background' || n === 'action' || n === 'xlink:href' || n === 'data' || n === 'formaction') && far(v)) || n === 'srcset' || (n === 'style' && /url\s*\(\s*['"]?\s*(?!data:)/i.test(v))) e.removeAttribute(a.name); }); });
        doc.querySelectorAll('style').forEach(st => { st.textContent = st.textContent.replace(/@import[^;]*;?/gi, '').replace(/url\s*\(\s*(['"]?)\s*(?!data:)[^)]*\)/gi, 'none'); });
        return (doc.head ? [...doc.head.querySelectorAll('style')].map(x => x.outerHTML).join('') : '') + (doc.body ? doc.body.innerHTML : '');
    }
    function isolatedFrame(html, title) {
        html = inert(html);
        const f = document.createElement('iframe'); f.className = 'ob-frame'; f.setAttribute('sandbox', ''); f.setAttribute('referrerpolicy', 'no-referrer'); f.title = title;
        f.srcdoc = `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; font-src data:"><style>body{font:15px/1.5 Georgia,serif;margin:16px;color:#111;background:#fff}img{max-width:100%;height:auto}</style>${html}`;
        return f;
    }
    function gedSummary(text) {
        const lines = text.split(/\r\n|\r|\n/), cnt = {INDI: 0, FAM: 0, SOUR: 0, NOTE: 0, OBJE: 0, REPO: 0}, people = [];
        let vers = '', soft = '', chars = '', cur = null, inBirt = false, inDeat = false, lvl1 = '', gedc = false;
        for (const raw of lines) {
            const l = raw.replace(/^[\uFEFF \t]+/, '').trimEnd(); let m; // lignes en retrait : permis
            if (/^[01]\s/.test(l)) gedc = /^1\s+GEDC\b/.test(l); // « 2 VERS » sous « 1 GEDC » ; sous « 1 SOUR », c'est la version du logiciel
            if ((m = /^0\s+@[^@]+@\s+(\w+)/.exec(l))) { if (m[1] in cnt) cnt[m[1]]++; cur = m[1] === 'INDI' ? {name: '', b: '', d: ''} : null; if (cur) people.push(cur); lvl1 = ''; continue; }
            if (/^0\s/.test(l)) { cur = null; lvl1 = /^0\s+HEAD/.test(l) ? 'HEAD' : ''; continue; }
            if (lvl1 === 'HEAD' || !cur) { if (gedc && (m = /^2\s+VERS\s+(.+)/.exec(l)) && !vers) vers = m[1].trim(); if ((m = /^1\s+SOUR\s+(.+)/.exec(l)) && !soft) soft = m[1].trim(); if ((m = /^1\s+CHAR\s+(.+)/.exec(l))) chars = m[1].trim(); if (/^1\s/.test(l) && !/^1\s+(GEDC|SOUR|CHAR)/.test(l)) lvl1 = lvl1 === 'HEAD' ? 'HEAD' : ''; continue; }
            if ((m = /^1\s+NAME\s+(.+)/.exec(l)) && !cur.name) { cur.name = m[1].replace(/\//g, ' ').replace(/\s+/g, ' ').trim(); inBirt = inDeat = false; continue; }
            if (/^1\s/.test(l)) { inBirt = /^1\s+BIRT\b/.test(l); inDeat = /^1\s+DEAT\b/.test(l); continue; }
            if ((m = /^2\s+DATE\s+.*?(\d{3,4})\s*$/.exec(l))) { if (inBirt && !cur.b) cur.b = m[1]; if (inDeat && !cur.d) cur.d = m[1]; }
        }
        return {cnt, vers, soft, chars, people};
    }
    async function render(file, root, {depth = 0} = {}) {
        const {T, esc, size, num, toast, addToMedia, ro} = B(), kind = await kindOf(file), box = root.querySelector('[data-ob-view]'), meta = root.querySelector('[data-ob-meta]'), acts = root.querySelector('[data-ob-acts]');
        const url = () => { const u = URL.createObjectURL(file); (root._urls ||= []).push(u); return u; };
        meta.innerHTML = `<b>${ICON[kind]} ${esc(file.name)}</b> · ${esc(size(file.size))}${file.type ? ` · ${esc(file.type)}` : ''} · <em>${esc(T('pas importé'))}</em>`;
        const mediaOk = ['image', 'audio', 'video', 'pdf'].includes(kind) && !ro();
        const mailOk = kind === 'mail' && !ro() && !!ext.rangerMail?.openFile; // 📧 « Ranger ce mail » (app-ranger-mail.js)
        acts.innerHTML = `${mailOk ? `<button type="button" class="button small" data-ob-act="mail">📧 ${esc(T('Ranger ce mail'))}</button>` : ''}${mediaOk ? `<button type="button" class="button small" data-ob-act="add">＋ ${esc(T('Ajouter à mes documents'))}</button>` : ''}${ext.convertir?.open ? `<button type="button" class="button small secondary" data-ob-act="conv">🔄 ${esc(T('Convertir'))}</button>` : ''}${ext.archiver?.open || ext.archiver?.compress ? `<button type="button" class="button small secondary" data-ob-act="zip" title="${esc(T('Compresser ou ouvrir avec 🗜 Archives'))}">🗜 ${esc(T('Archives'))}</button>` : ''}`;
        acts.onclick = e => { const a = e.target.closest('[data-ob-act]')?.dataset.obAct; if (a === 'mail') ext.rangerMail.openFile(file); if (a === 'add') addToMedia(file); if (a === 'conv') ext.convertir.open({files: [file]}); if (a === 'zip') (kind === 'zip' && ext.archiver.open ? ext.archiver.open({files: [file]}) : (ext.archiver.compress || ext.archiver.open)({files: [file]})); };
        box.innerHTML = `<p class="ob-pc">${esc(T('Lecture…'))}</p>`;
        try {
            if (kind === 'image') { box.innerHTML = `<img alt="${esc(file.name)}" src="${esc(url())}">`; ext.infosFichier?.regarder?.(box, file, box.querySelector('img')); return; } // ℹ️ Infos du fichier sous l'image (app-infos-fichier.js)
            if (kind === 'audio') { box.innerHTML = `<audio controls preload="metadata" src="${esc(url())}" aria-label="${esc(file.name)}"></audio>`; return; }
            if (kind === 'video') { box.innerHTML = `<video controls preload="metadata" playsinline src="${esc(url())}" aria-label="${esc(file.name)}"></video>`; return; }
            if (kind === 'pdf') { await showPdf(box, file); return; }
            if (kind === 'text') { const S = window.LCNDA_SHEET, buf = new Uint8Array(await file.arrayBuffer()), t = S?.decodeBytes ? S.decodeBytes(buf).text : new TextDecoder().decode(buf); box.innerHTML = `<div class="ob-scroll"><pre>${esc(t.slice(0, 2000000))}</pre></div>`; return; }
            if (kind === 'html') { box.innerHTML = ''; box.appendChild(isolatedFrame(await file.text(), file.name)); return; }
            if (kind === 'md' || kind === 'doc') {
                const TX = window.LCNDA_TEXT; if (!TX?.readFile) throw new Error(T('Le traitement de texte de l’app n’est pas chargé.'));
                const r = await TX.readFile(file.name, await file.arrayBuffer());
                if (r.kind === 'html') { box.innerHTML = ''; box.appendChild(isolatedFrame(r.html, file.name)); return; }
                const html = (r.doc?.sections || []).map(s => TX.htmlOf(s)).join('<hr>');
                box.innerHTML = ''; box.appendChild(isolatedFrame(`<style>${TX.stylesCss ? TX.stylesCss(r.doc.styles || []) : ''}</style><div class="wp-doc">${html}</div>`, file.name));
                if (r.notices?.length) box.insertAdjacentHTML('beforeend', `<p class="ob-pc">${r.notices.slice(0, 3).map(n => esc(n.text || n)).join(' · ')}</p>`);
                return;
            }
            if (kind === 'sheet') {
                const S = window.LCNDA_SHEET; if (!S?.readFile) throw new Error(T('Le tableur de l’app n’est pas chargé.'));
                const r = await S.readFile(file.name, await file.arrayBuffer()), wb = r.wb, calc = new S.Calc(wb);
                const sheet = si => { const m = S.matrix(wb, calc, si, null, {display: true}) || [], rows = m.slice(0, 300), cols = Math.min(40, Math.max(0, ...rows.map(x => x.length)));
                    return `<div class="ob-scroll"><table class="ob-table"><tbody>${rows.map(x => `<tr>${Array.from({length: cols}, (_, c) => `<td>${esc(x[c] ?? '')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${m.length > 300 ? `<p class="ob-pc">${esc(T('Les 300 premières lignes sur {n}.', {n: num(m.length)}))}</p>` : ''}`; };
                box.innerHTML = `${wb.sheets.length > 1 ? `<div class="ob-row" role="tablist">${wb.sheets.map((s, i) => `<button type="button" role="tab" class="button small${i ? ' secondary' : ''}" aria-selected="${!i}" data-si="${i}">${esc(s.name)}</button>`).join('')}</div>` : ''}<div data-sh>${sheet(0)}</div>`;
                box.onclick = e => { const b = e.target.closest('[data-si]'); if (!b) return; box.querySelectorAll('[data-si]').forEach(x => { const on = x === b; x.classList.toggle('secondary', !on); x.setAttribute('aria-selected', String(on)); }); box.querySelector('[data-sh]').innerHTML = sheet(Number(b.dataset.si)); };
                return;
            }
            if (kind === 'mail') { // 📧 seulement lu : le texte du mail, jamais son HTML
                const M = window.LCNDA_MAIL; if (!M?.parseFile) throw new Error(T('Ce mail ne se lit pas ici.'));
                const m = await M.parseFile(file).catch(er => { throw new Error(T(er.message)); }), dt = m.date ? new Date(`${m.date.iso}T12:00:00`).toLocaleDateString(document.documentElement.lang || 'fr-FR', {weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'}) + (m.date.time ? ` · ${m.date.time.replace(':', ' h ')}` : '') : (m.dateRaw || '');
                const line = (k, v) => (v ? `<dt>${esc(T(k))}</dt><dd>${esc(v)}</dd>` : '');
                box.innerHTML = `<dl class="ob-mail">${line('De', m.from ? M.addrText(m.from) : '')}${line('Date', dt)}${line('À', m.to)}${line('Objet', m.subject)}${line('Pièces jointes', m.attachments.map(a => `${a.name} (${size(a.size)})`).join(' · '))}</dl><div class="ob-scroll"><pre>${esc(String(m.text || '').slice(0, 200000))}</pre></div>`;
                return;
            }
            if (kind === 'ged') {
                const S = window.LCNDA_SHEET, buf = new Uint8Array(await file.arrayBuffer()), text = S?.decodeBytes ? S.decodeBytes(buf).text : new TextDecoder().decode(buf), g = gedSummary(text);
                const people = g.people.filter(p => p.name).sort((a, b) => a.name.localeCompare(b.name, 'fr'));
                box.innerHTML = `<div class="ob-card"><p class="ob-big">${esc(T('{n} personnes', {n: num(g.cnt.INDI)}))} · ${esc(T('{n} familles', {n: num(g.cnt.FAM)}))}</p>
                    <p class="ob-meta">${esc(T('{n} sources', {n: num(g.cnt.SOUR)}))} · ${esc(T('{n} notes', {n: num(g.cnt.NOTE)}))} · ${esc(T('{n} médias', {n: num(g.cnt.OBJE)}))}${g.vers ? ` · GEDCOM ${esc(g.vers)}` : ''}${g.soft ? ` · ${esc(T('fait avec {s}', {s: g.soft}))}` : ''}${g.chars ? ` · ${esc(g.chars)}` : ''}</p>
                    <p class="ob-pc">${esc(T('Rien n’entre dans ta généalogie : pour l’importer, c’est « ⤒ Importer un arbre ».'))}</p></div>
                    <input type="search" data-ob-gq placeholder="${esc(T('Chercher un nom…'))}" aria-label="${esc(T('Chercher un nom'))}"><div class="ob-scroll"><ol class="ob-names" data-ob-gl></ol></div>`;
                const paint = () => { const q = (box.querySelector('[data-ob-gq]').value || '').toLowerCase(), l = people.filter(p => !q || p.name.toLowerCase().includes(q)); box.querySelector('[data-ob-gl]').innerHTML = l.slice(0, 1500).map(p => `<li>${esc(p.name)}${p.b || p.d ? ` <span class="ob-pc" style="display:inline">(${esc(p.b || '?')}–${esc(p.d || '')})</span>` : ''}</li>`).join('') + (l.length > 1500 ? `<li>… ${esc(T('{n} de plus', {n: num(l.length - 1500)}))}</li>` : ''); };
                box.querySelector('[data-ob-gq]').addEventListener('input', paint); paint(); return;
            }
            if (kind === 'zip') {
                const S = window.LCNDA_SHEET; if (!S?.unzip) throw new Error(T('Ce fichier compressé ne s’ouvre pas ici.'));
                const z = await S.unzip(await file.arrayBuffer()), names = z.names.filter(n => !n.endsWith('/')).sort((a, b) => a.localeCompare(b, 'fr'));
                box.innerHTML = `<p>${esc(T('{n} éléments dans ce fichier compressé.', {n: num(names.length)}))}${depth < 3 ? ` ${esc(T('Clique un nom pour le regarder.'))}` : ''}</p><div class="ob-scroll"><ul class="ob-zip">${names.slice(0, 2000).map((n, i) => `<li>${depth < 3 ? `<button type="button" data-zi="${i}">${esc(n)}</button>` : esc(n)}</li>`).join('')}</ul></div>`;
                box.onclick = async e => { const b = e.target.closest('[data-zi]'); if (!b) return; const n = names[Number(b.dataset.zi)];
                    try { const bytes = await z.read(n); const f = new File([bytes], n.split('/').pop() || 'fichier', {type: ''}); await render(f, root, {depth: depth + 1}); root.querySelector('[data-ob-back]').hidden = false; root._back = () => render(file, root, {depth}); }
                    catch (err) { toast(err.message, 'error'); } };
                return;
            }
            box.innerHTML = `<p class="ob-warn">${esc(T('Ce type de fichier ne se regarde pas ici.'))}${ext.convertir?.open ? ` ${esc(T('« 🔄 Convertir » peut peut-être le transformer.'))}` : ''}</p>`;
        } catch (e) { box.innerHTML = `<p class="ob-err">${esc(T('Ce fichier ne s’ouvre pas : {e}', {e: e.message || String(e)}))}</p>`; }
    }
    function openRegarder({file = null} = {}) {
        const {T, esc, dialog, dropZone} = B();
        const body = `<p class="ob-sub">${esc(T('Un document Word, un tableur, un PDF, un son, une vidéo, une image, un fichier GEDCOM ou .zip reçu : il s’ouvre ici, sans entrer dans l’app.'))}</p>
            <div data-ob-drop></div><p class="ob-meta" data-ob-meta aria-live="polite"></p><div class="ob-row" data-ob-acts></div>
            <button type="button" class="button small secondary" data-ob-back hidden>◀ ${esc(T('Revenir au fichier compressé'))}</button><div class="ob-view" data-ob-view></div>`;
        dialog({title: `👁 ${T('Regarder un fichier')}`, body, onOpen: (d, root) => {
            root.querySelector('[data-ob-drop]').appendChild(dropZone({text: T('📁 Glisse ici un fichier, ou choisis-le sur l’ordinateur'), onFiles: ([f]) => { root.querySelector('[data-ob-back]').hidden = true; render(f, root); }}));
            root.querySelector('[data-ob-back]').addEventListener('click', e => { e.currentTarget.hidden = true; root._back?.(); });
            d.addEventListener('close', () => (root._urls || []).forEach(u => URL.revokeObjectURL(u)));
            if (file) render(file, root);
        }});
    }
    ext.outilsB = Object.assign(ext.outilsB || {}, {openRegarder, regarderKind: kindOf, gedSummary});
})();
