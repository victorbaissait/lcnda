/**
 * ✨ Trésors — lot 32 « douze de plus, reliés aux listes » (1/2) : les aides communes du lot (ext.L32) et les 🧰 outils.
 * Maquette : docs/design/tresors-plus-12-listes.html (les choix « conseillé » sont ceux faits ici).
 * Ici : 🗃 Le kit pour classer les papiers de famille · 📸 Le plan pour numériser les albums (les deux écrivent dans 📋 Papiers de famille) ·
 * 🗝 « Si je ne suis plus là » pour ma recherche (jamais un mot de passe) · 📒 Le carnet du généalogiste (= 📋 Journal des recherches,
 * « sans fiche » permis) · 💶 Le budget de la cousinade (= 🎉 Cousinades › 💶 Budget).
 * La suite : heritage-tresors-lot32b.js (jeux, livret de cérémonie, photophores, voyage aux sources) ; les liens : heritage-tresors-listes-liens.js.
 * Règles : ni vivants ni fiches confidentielles dans ce qui s'imprime ; ce qu'on tape sur des vivants n'est jamais gardé (data-nosave) ;
 * ce qui n'est pas dans une liste reste sur cet ordinateur (« genealogie-tresors-lot32-ici ») ; réglages : « genealogie-tresors-lot32 » ;
 * consultation et invités : lecture seule ; ↶ Annuler partout ; 📐 l'atelier de mise en page pour chaque dessin ; rien ne part sur Internet.
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const F = ext.tresorFeatures = ext.tresorFeatures || [];
    ext.tresorRelated = ext.tresorRelated || {};
    const H = () => ext.L21, X = ext.L26, Z = ext.L31, A = () => window.LCNDA_APP;
    if (!X || !Z) return;
    const {i18n, esc, N} = X;

    /* ═════════ Les aides communes (ext.L32) ═════════ */
    const STYLE = `.h-l32-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,280px),1fr));gap:12px;margin:0 0 14px}
.h-l32-card{border:2px solid var(--ink,#111);background:var(--card-bg,#fff);box-shadow:var(--shadow-small,4px 4px 0 #2a7de1);padding:10px 12px;min-width:0;overflow-wrap:anywhere;border-radius:0}
.h-l32-card h4{margin:0 0 4px}
.h-l32-card p{margin:4px 0}
.h-l32-card .h-l32-row{margin:8px 0 0}
.h-l32-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 12px}
.h-l32-row .button{white-space:normal;min-width:0}
.h-l32-form{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr));gap:8px;align-items:end;margin:0 0 14px}
.h-l32-form label{display:flex;flex-direction:column;gap:3px;min-width:0}
.h-l32-form .is-wide{grid-column:1/-1}
.h-l32-form input,.h-l32-form select,.h-l32-form textarea{min-width:0;max-width:100%}
.h-l32-meter{height:12px;border:2px solid var(--ink,#111);background:var(--card-bg,#fff);margin:6px 0}
.h-l32-meter>i{display:block;height:100%;background:var(--blue,#2a7de1)}
.h-l32-warn{border:2px solid var(--ink,#111);background:#ffe9a8;color:#111;padding:6px 10px;margin:0 0 12px}
.h-l32-muted{color:var(--muted,#555);font-size:13px}
.h-l32-table{border-collapse:collapse;width:100%}
.h-l32-table th,.h-l32-table td{border:2px solid var(--ink,#111);padding:4px 6px;text-align:left;vertical-align:top;overflow-wrap:anywhere}
.h-l32-wrap{max-width:100%;overflow-x:auto;margin:0 0 12px}
.h-l32-big{font-size:clamp(24px,7vw,44px);font-weight:800;font-family:Georgia,serif;line-height:1.15;margin:6px 0;overflow-wrap:anywhere}
.h-l32-q{font-size:clamp(18px,5vw,24px);font-family:Georgia,serif;margin:8px 0;overflow-wrap:anywhere}
.h-l32-diff ins{background:#c9f2c9;color:#111;text-decoration:none}
.h-l32-diff del{background:#ffd0d0;color:#111}
:root[data-theme="dark"] .h-l32-warn{background:#4a3c00;color:#fff}
@media (prefers-color-scheme: dark){:root:not([data-theme="light"]) .h-l32-warn{background:#4a3c00;color:#fff}}`;
    const css = () => { Z.css(); if (document.getElementById('h-l32-css')) return; const st = document.createElement('style'); st.id = 'h-l32-css'; st.textContent = STYLE; document.head.appendChild(st); };
    const W = ext.L32 = {css, i18n, esc, N};
    const kiosk = () => X.kiosk(), ro = () => Z.ro();
    const P_KEY = 'genealogie-tresors-lot32', ICI = 'genealogie-tresors-lot32-ici';
    W.pref = k => { try { const o = JSON.parse(localStorage.getItem(P_KEY) || '{}'); return (o && typeof o[k] === 'object' && o[k]) || {}; } catch (_) { return {}; } };
    W.setPref = (k, v) => { if (ro()) return; try { const o = JSON.parse(localStorage.getItem(P_KEY) || '{}') || {}; o[k] = v; localStorage.setItem(P_KEY, JSON.stringify(o)); } catch (_) {} };
    W.ici = (k, def) => { if (kiosk()) return def; try { const o = JSON.parse(localStorage.getItem(ICI) || '{}'); return o && o[k] !== undefined ? o[k] : def; } catch (_) { return def; } };
    W.setIci = (k, v) => { if (ro()) return; try { const o = JSON.parse(localStorage.getItem(ICI) || '{}') || {}; o[k] = v; localStorage.setItem(ICI, JSON.stringify(o)); } catch (_) {} };
    /** remet les réglages gardés (jamais les champs data-nosave) et les garde à chaque changement ; les couleurs : UI.colorField */
    W.setup = (form, key) => {
        const saved = W.pref(key), U = window.LCNDA_UI, keep = el => el.name && !el.hasAttribute('data-nosave') && !el.closest('.pk') && !['file', 'submit', 'button', 'hidden'].includes(el.type);
        form.querySelectorAll('[data-l31-color]').forEach(sl => { const n = sl.dataset.l31Color, v = /^#[0-9a-f]{6}$/i.test(saved[n] || '') ? saved[n] : sl.dataset.def;
            if (U?.colorField) sl.replaceWith(U.colorField({name: n, value: v, compact: true})); else sl.outerHTML = `<input type="color" name="${esc(n)}" value="${esc(v)}">`; });
        Object.entries(saved).forEach(([n, v]) => { const sg = form.querySelector(`[data-seg="${n}"]`);
            if (sg) { if ([...sg.querySelectorAll('[data-v]')].some(b => b.dataset.v === String(v))) sg.querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === String(v)))); return; }
            const el = form.elements[n]; if (!el || el instanceof RadioNodeList || !keep(el)) return;
            if (el.type === 'checkbox') el.checked = !!v; else if (el.tagName === 'SELECT') { if ([...el.options].some(o => o.value === String(v))) el.value = String(v); } else el.value = String(v ?? ''); });
        const save = () => { const o = {}; [...form.elements].forEach(el => { if (keep(el)) o[el.name] = el.type === 'checkbox' ? el.checked : el.value; }); form.querySelectorAll('[data-seg]').forEach(sg => { o[sg.dataset.seg] = sg.querySelector('[aria-pressed="true"]')?.dataset.v ?? ''; }); W.setPref(key, o); };
        form.addEventListener('change', save); form.addEventListener('click', e => { if (e.target.closest('[data-seg] [data-v]')) setTimeout(save, 0); });
        form.addEventListener('input', () => { clearTimeout(form._l32); form._l32 = setTimeout(save, 400); });
    };
    /** une page de création (Z.creation) dont les réglages vont sous « genealogie-tresors-lot32 » */
    W.creation = (host, T, o) => { const {key, ...rest} = o; const c = Z.creation(host, T, rest); if (key) W.setup(c.form, key); return c; };
    W.api = (a, q) => A().api(a, q || {});
    W.post = (a, body) => A().api(a, {}, {method: 'POST', body});
    W.res = r => r?.result || r || {};
    W.undo = (msg, fn) => Z.undo(msg, fn);
    /** supprimer une ligne d'une liste (papier, étape, page du journal…) avec ↶ Annuler (lib/tresors_listes.php) */
    W.del = async (src, id, label, after) => { const r = W.res(await W.post('tresor_listes_write', {op: 'row_delete', src, id}));
        await after?.(); W.undo(label ? i18n('« {title} » supprimé.', {title: label}) : i18n('Élément supprimé.'), async () => { await W.post('tresor_listes_write', {op: 'restore', undo: r.undo}); await after?.(); }); };
    W.money = n => `${(Math.round((Number(n) || 0) * 100) / 100).toLocaleString(A()?.state?.lang || 'fr-FR', {minimumFractionDigits: 0, maximumFractionDigits: 2})} €`;
    /** un texte sur une page A4 (titre, paragraphes) en SVG : pour l'aperçu, le PDF et l'atelier */
    W.textPage = (title, blocks, {land = false, ink = '#111'} = {}) => { const h = H(), w = land ? 297 : 210, width = land ? 120 : 88, maxY = (land ? 210 : 297) - 16; let y = 24, out = Z.title(title, 18, 7, ink, w / 2); const pages = [];
        const flush = () => { pages.push(h.a4(out, land)); out = ''; y = 18; };
        blocks.forEach(b => { const size = b.h ? 4.6 : 3.6, lines = b.h ? [b.h] : h.wrap(b.t || '', b.w || width), need = lines.length * size * 1.35 + (b.h ? 3 : 2.5);
            if (y + need > maxY) flush();
            out += h.lines(14, y + size, lines, size, 1.35, `fill="${b.h ? ink : '#222'}"${b.h ? ' font-weight="700"' : ''}`); y += need; });
        if (out) pages.push(h.a4(out, land));
        return pages; };
    W.dateNow = () => new Date().toLocaleDateString(A()?.state?.lang || 'fr-FR', {day: 'numeric', month: 'long', year: 'numeric'});

    /* ═════════ 🗃 1. Le kit pour classer les papiers de famille (📋 Papiers de famille) ═════════ */
    const BOXES = [['🏛', N('État civil et livrets de famille')], ['🏠', N('Maisons, terres et actes notariés')], ['🛠', N('Métiers, écoles et diplômes')], ['🎖', N('Guerres et papiers militaires')],
        ['✉️', N('Lettres et cartes postales')], ['📸', N('Photos et albums')], ['🎀', N('Souvenirs : faire-part, menus, coupures')]];
    const boxName = i => `${i18n('Boîte {n}', {n: String(i + 1)})} — ${i18n(BOXES[i][1])}`;
    const boxOf = paper => { const m = /(?:Boîte|Box|Caja|Kiste|Scatola|Caixa|Pudełko|Doos)\s*(\d+)/i.exec(String(paper.storage_location || '')); return m ? Number(m[1]) - 1 : -1; };
    /** un papier relié à un vivant ou à une fiche confidentielle ne s'imprime pas (son titre peut le nommer) */
    const paperSafe = (tr, p) => (p.people_ids || (p.people || []).map(x => x.id) || []).every(id => H().safe(tr.byId.get(Number(id))));
    async function renderClasser(host, T) {
        css();
        await Z.tabs(host, T, 'classer-papiers', [['boites', i18n('📦 Les boîtes'), pane => paneBoxes(pane, T)], ['pochettes', i18n('🏷 Les pochettes et la fiche dedans'), pane => panePockets(pane, T)]]);
    }
    const papers = () => W.api('family_papers').then(r => r.papers || []).catch(() => []);
    function paneBoxes(pane, T) {
        W.creation(pane, T, {key: 'classer-boites',
            intro: `<p class="h-l21-note">${esc(i18n('Sept boîtes suffisent pour commencer. Le plan dit ce qui va où ; les étiquettes se collent sur la tranche. Chaque papier rangé devient une ligne de la liste Papiers de famille, avec sa boîte.'))}</p>`,
            controls: `<label>${esc(i18n('Le nom sur les étiquettes'))}<input name="family" maxlength="40" placeholder="${esc(i18n('ex. Famille MAZAUD'))}"></label>${Z.colorSlot('ink', i18n('La couleur'), '#1f4e9a')}`,
            draw: async form => { const h = H(), tr = await T.tree(), list = (await papers()).filter(p => paperSafe(tr, p)), ink = form.elements.ink?.value || '#1f4e9a', fam = Z.clean(form.elements.family.value, 40);
                const count = i => list.filter(p => boxOf(p) === i).length;
                let plan = Z.title(i18n('Le plan de rangement des papiers'), 20, 7, ink) + Z.note(fam || i18n('Les papiers de la famille'), 28);
                BOXES.forEach(([ic, l], i) => { const y = 40 + i * 33; plan += `<rect x="18" y="${y}" width="174" height="28" fill="none" stroke="${ink}" stroke-width="0.7"/><text x="24" y="${y + 11}" font-size="6" font-weight="700" fill="${ink}">${h.x(i18n('Boîte {n}', {n: String(i + 1)}))}</text>
                    <text x="24" y="${y + 20}" font-size="4.4" fill="#111">${h.x(i18n(l))}</text><text x="186" y="${y + 17}" font-size="4" text-anchor="end" fill="#444">${h.x(i18n('{n} papier(s)', {n: String(count(i))}))}</text>`; });
                plan += Z.note(i18n('Chaque papier dans sa pochette, la pochette dans sa boîte. Pas de trombone ni de ruban adhésif : ils rouillent et jaunissent.'), 280);
                const labels = Z.sheet(BOXES.map(([ic, l], i) => (x, y) => `${Z.cut(x, y, 95, 88)}<rect x="${x + 4}" y="${y + 4}" width="87" height="80" fill="none" stroke="${ink}" stroke-width="1.2"/>
                    <text x="${x + 47.5}" y="${y + 30}" font-size="16" font-weight="700" text-anchor="middle" fill="${ink}">${i + 1}</text>${h.lines(x + 47.5, y + 46, h.wrap(i18n(l), 26).slice(0, 3), 5, 1.25, 'text-anchor="middle" fill="#111"')}
                    ${fam ? `<text x="${x + 47.5}" y="${y + 78}" font-size="4" text-anchor="middle" fill="#444">${h.x(fam)}</text>` : ''}`), 2, 3, 95, 88);
                return {title: i18n('Le kit pour classer les papiers de famille'), name: 'classer-papiers', pages: [h.a4(plan), ...labels]}; }});
    }
    function panePockets(pane, T) {
        const isRo = ro(), list = {rows: []};
        pane.innerHTML = `<p class="h-l21-note">${esc(i18n('Une étiquette par papier (son numéro, son titre, sa date, sa boîte) : elle se glisse dans la pochette. La fiche dedans ajoute le papier à la liste Papiers de famille.'))}</p>
            ${isRo ? '' : `<form class="h-l21-panel h-l32-form h-tr-noprint" data-cp-form data-lc-nosubmit><label class="is-wide">${esc(i18n('Le papier'))}<input name="title" maxlength="200" required placeholder="${esc(i18n('ex. Livret de famille de Jean et Marie'))}"></label>
                <label>${esc(i18n('Sa date'))}<input name="date_text" maxlength="40" placeholder="1885"></label><label>${esc(i18n('La boîte'))}<select name="box">${BOXES.map((b, i) => `<option value="${i}">${esc(boxName(i))}</option>`).join('')}</select></label>
                <label>${esc(i18n('Son état'))}<input name="condition_text" maxlength="80" placeholder="${esc(i18n('ex. bon, déchiré au pli'))}"></label><button type="submit" class="button">${esc(i18n('＋ Ranger ce papier'))}</button></form>`}
            <div data-cp-out></div>`;
        const out = pane.querySelector('[data-cp-out]'), form = pane.querySelector('[data-cp-form]');
        const draw = async () => { const tr = await T.tree(); list.rows = (await papers()).filter(x => !kiosk() || paperSafe(tr, x)); list.tr = tr; // consultation : sans les papiers reliés à un vivant
            out.innerHTML = list.rows.length ? `<div class="h-l32-wrap"><table class="h-l32-table"><thead><tr><th>${esc(i18n('N°'))}</th><th>${esc(i18n('Le papier'))}</th><th>${esc(i18n('La boîte'))}</th><th></th></tr></thead><tbody>
                ${list.rows.map(p => `<tr data-cp="${p.id}"><td>${esc(p.class_number)}</td><td>${esc(p.title)}${p.date_text ? ` <span class="h-l32-muted">· ${esc(p.date_text)}</span>` : ''}</td><td>${esc(p.storage_location || '')}</td>
                    <td>${isRo ? '' : `<button type="button" class="h-tr-link h-tr-noprint" data-cp-del="${p.id}">${esc(i18n('Supprimer'))}</button>`}</td></tr>`).join('')}</tbody></table></div>` : T.empty(i18n('Aucun papier rangé pour l’instant.'), {icon: '🗃'}); };
        form?.addEventListener('submit', async () => { const f = form.elements, box = Number(f.box.value) || 0; if (!f.title.value.trim()) { window.LCNDA_UI?.fail?.(f.title, i18n('Donne un titre au papier.')); return; }
            try { const r = W.res(await W.post('save_family_paper', {title: f.title.value.trim(), kind: i18n(BOXES[box][1]), date_text: f.date_text.value.trim(), storage_location: boxName(box), condition_text: f.condition_text.value.trim(), people: []}));
                const title = f.title.value.trim(); form.reset(); await draw();
                W.undo(i18n('« {title} » est dans la liste Papiers de famille.', {title}), async () => { await W.post('tresor_listes_write', {op: 'row_delete', src: 'papers', id: r.id}); await draw(); });
            } catch (err) { T.toast(err.message || String(err), 'error'); } });
        out.addEventListener('click', e => { const d = e.target.closest('[data-cp-del]'); if (!d) return; const p = list.rows.find(x => x.id === Number(d.dataset.cpDel)); W.del('papers', Number(d.dataset.cpDel), p?.title, draw).catch(err => T.toast(err.message || String(err), 'error')); });
        const pages = () => { const h = H(), rows = list.rows.filter(p => paperSafe(list.tr, p)); return Z.sheet(rows.map(p => (x, y) => `${Z.cut(x, y, 95, 64)}<text x="${x + 6}" y="${y + 13}" font-size="8" font-weight="700">${h.x(p.class_number)}</text>
            ${h.lines(x + 6, y + 23, h.wrap(p.title, 34).slice(0, 3), 4.6, 1.25, 'fill="#111"')}<text x="${x + 6}" y="${y + 50}" font-size="3.6" fill="#444">${h.x([p.date_text, p.kind].filter(Boolean).join(' · '))}</text>
            <text x="${x + 6}" y="${y + 57}" font-size="3.6" fill="#444">${h.x(p.storage_location || '')}</text>`), 2, 4, 95, 64); };
        T.actions(pane, {print: {attrs: 'data-l21-print', title: i18n('Les étiquettes des pochettes (aperçu, ⤓ PDF)'), run: () => { const p = pages(); if (!p.length) return T.toast(i18n('Rien à imprimer.'), 'error'); H().print(i18n('Les étiquettes des pochettes'), p); }},
            layout: async () => { const p = pages(); if (p.length) return Z.layout(T, i18n('Les étiquettes des pochettes'), p[0]); }});
        return draw();
    }
    F.push({key: 'classer-papiers', group: 'outils', icon: '🗃', title: 'Le kit pour classer les papiers de famille', desc: 'Le plan de rangement en sept boîtes, les étiquettes des boîtes et des pochettes, et la fiche dedans de chaque papier : tout va dans la liste Papiers de famille.', render: renderClasser});

    /* ═════════ 📸 2. Le plan pour numériser les albums (📋 Papiers de famille, sorte « Album photo ») ═════════ */
    const ALBUM = 'Album photo';
    const prog = p => { const m = /📸\s*(\d+)\s*\/\s*(\d+)/.exec(String(p.description || '')); return m ? {done: Number(m[1]), total: Math.max(1, Number(m[2]))} : null; };
    const withProg = (desc, done, total) => (/📸\s*\d+\s*\/\s*\d+/.test(String(desc || '')) ? String(desc).replace(/📸\s*\d+\s*\/\s*\d+/, `📸 ${done} / ${total}`) : `📸 ${done} / ${total}${desc ? '\n' + desc : ''}`);
    async function renderAlbums(host, T) {
        css(); host.classList.add('h-l24'); const isRo = ro(); let rows = [], tr = await T.tree();
        host.innerHTML = `<p class="h-l21-note">${esc(i18n('Un album à la fois : compte ses pages, numérise-les dans l’ordre, coche au fur et à mesure. Chaque album est une ligne de la liste Papiers de famille, avec où il en est.'))}</p>
            <div class="h-l32-card h-tr-noprint"><h4>${esc(i18n('Les bons réglages'))}</h4><p>${esc(i18n('600 points par pouce pour les photos, 300 pour les pages de texte ; en couleur, même le noir et blanc ; un fichier par page, nommé avec le numéro de l’album et de la page (ex. P-0007-p012) ; une copie ailleurs le jour même.'))}</p></div>
            ${isRo ? '' : `<form class="h-l21-panel h-l32-form h-tr-noprint" data-al-form data-lc-nosubmit><label class="is-wide">${esc(i18n('L’album'))}<input name="title" maxlength="200" placeholder="${esc(i18n('ex. Album rouge de la maison de Naves'))}"></label>
                <label>${esc(i18n('Nombre de pages'))}<input name="total" type="number" min="1" max="999" value="24"></label><label>${esc(i18n('Où il est rangé'))}<input name="where" maxlength="120"></label><button type="submit" class="button">${esc(i18n('＋ Ajouter l’album'))}</button></form>`}
            <div data-al-out></div>`;
        const out = host.querySelector('[data-al-out]'), form = host.querySelector('[data-al-form]');
        const albums = () => rows.filter(p => p.kind === ALBUM || p.kind === i18n(ALBUM) || prog(p));
        const draw = async () => { rows = (await papers()).filter(x => !kiosk() || paperSafe(tr, x)); const al = albums();
            out.innerHTML = al.length ? `<div class="h-l32-cards">${al.map(p => { const g = prog(p) || {done: 0, total: 1}, pc = Math.round(g.done * 100 / g.total);
                return `<article class="h-l32-card" data-al="${p.id}"><h4>📸 ${esc(p.title)}</h4><p class="h-l32-muted">${esc(p.class_number)}${p.storage_location ? ' · ' + esc(p.storage_location) : ''}</p>
                    <div class="h-l32-meter" role="progressbar" aria-valuemin="0" aria-valuemax="${g.total}" aria-valuenow="${g.done}"><i style="width:${pc}%"></i></div>
                    <p><b>${esc(i18n('{done} page(s) sur {total}', {done: String(g.done), total: String(g.total)}))}</b>${g.done >= g.total ? ' ✅' : ''}</p>
                    ${isRo ? '' : `<div class="h-l32-row h-tr-noprint"><button type="button" class="button small" data-al-step="1">${esc(i18n('＋ 1 page'))}</button><button type="button" class="button small secondary" data-al-step="-1">${esc(i18n('− 1'))}</button>
                        <button type="button" class="button small secondary" data-al-step="all">${esc(i18n('✓ Fini'))}</button><button type="button" class="h-tr-link" data-al-del>${esc(i18n('Supprimer'))}</button></div>`}</article>`; }).join('')}</div>`
                : T.empty(i18n('Aucun album à numériser pour l’instant.'), {icon: '📸'}); };
        const save = (p, done, total) => W.post('save_family_paper', {id: p.id, class_number: p.class_number, title: p.title, kind: p.kind, date_text: p.date_text, storage_location: p.storage_location, holder_text: p.holder_text,
            condition_text: p.condition_text, description: withProg(p.description, done, total), people: p.people_ids || []});
        form?.addEventListener('submit', async () => { const f = form.elements, title = f.title.value.trim(), total = Math.max(1, Math.min(999, Number(f.total.value) || 1)); if (!title) { window.LCNDA_UI?.fail?.(f.title, i18n('Donne un nom à l’album.')); return; }
            try { const r = W.res(await W.post('save_family_paper', {title, kind: i18n(ALBUM), storage_location: f.where.value.trim(), description: withProg('', 0, total), people: []})); form.reset(); f.total.value = '24'; await draw();
                W.undo(i18n('« {title} » est dans la liste Papiers de famille.', {title}), async () => { await W.post('tresor_listes_write', {op: 'row_delete', src: 'papers', id: r.id}); await draw(); });
            } catch (err) { T.toast(err.message || String(err), 'error'); } });
        out.addEventListener('click', async e => { const art = e.target.closest('[data-al]'); if (!art || isRo) return; const p = rows.find(x => x.id === Number(art.dataset.al)); if (!p) return;
            if (e.target.closest('[data-al-del]')) { W.del('papers', p.id, p.title, draw).catch(err => T.toast(err.message || String(err), 'error')); return; }
            const b = e.target.closest('[data-al-step]'); if (!b) return; const g = prog(p) || {done: 0, total: 1}, before = g.done;
            const done = b.dataset.alStep === 'all' ? g.total : Math.max(0, Math.min(g.total, g.done + Number(b.dataset.alStep)));
            try { await save(p, done, g.total); await draw(); if (b.dataset.alStep === 'all') W.undo(i18n('Album marqué fini.'), async () => { const q = rows.find(x => x.id === p.id) || p; await save(q, before, g.total); await draw(); }); } catch (err) { T.toast(err.message || String(err), 'error'); } });
        const pages = () => { const h = H(), al = albums().filter(p => paperSafe(tr, p)); if (!al.length) return []; const out2 = []; let inner = Z.title(i18n('Le plan pour numériser les albums'), 18, 7), y = 28;
            al.forEach(p => { const g = prog(p) || {done: 0, total: 1}, rowsN = Math.ceil(g.total / 20), need = 10 + rowsN * 8;
                if (y + need > 285) { out2.push(h.a4(inner)); inner = ''; y = 18; }
                inner += `<text x="14" y="${y + 5}" font-size="4.6" font-weight="700">${h.x(`${p.class_number} — ${p.title}`)}</text>`;
                for (let i = 0; i < g.total; i++) { const cx = 14 + (i % 20) * 9.1, cy = y + 9 + Math.floor(i / 20) * 8; inner += `<rect x="${cx}" y="${cy}" width="7.5" height="6" fill="${i < g.done ? '#bbb' : 'none'}" stroke="#111" stroke-width="0.3"/><text x="${cx + 3.75}" y="${cy + 4.3}" font-size="2.8" text-anchor="middle">${i + 1}</text>`; }
                y += need; });
            out2.push(h.a4(inner)); return out2; };
        T.actions(host, {print: {attrs: 'data-l21-print', title: i18n('La feuille de suivi (aperçu, ⤓ PDF)'), run: () => { const p = pages(); if (!p.length) return T.toast(i18n('Rien à imprimer.'), 'error'); H().print(i18n('Le plan pour numériser les albums'), p); }},
            layout: async () => { const p = pages(); if (p.length) return Z.layout(T, i18n('Le plan pour numériser les albums'), p[0]); }});
        await draw();
    }
    F.push({key: 'numeriser-albums', group: 'outils', icon: '📸', title: 'Le plan pour numériser les albums', desc: 'Les albums à numériser, page par page, avec les bons réglages, le nom des fichiers et la feuille de suivi à cocher : chaque album est une ligne de la liste Papiers de famille.', render: renderAlbums});

    /* ═════════ 🗝 3. « Si je ne suis plus là » pour ma recherche (jamais un mot de passe) ═════════ */
    const SECRET = /mot\s*de\s*passe|password|passwort|contraseña|\bmdp\b|\bpwd\b|passwd|code\s*(secret|pin)|\bpin\b|identifiant\s*:|login\s*:/i;
    const tokenLike = s => String(s || '').split(/\s+/).some(w => w.length >= 8 && /[a-z]/.test(w) && /[A-Z]/.test(w) && /\d/.test(w));
    W.secret = s => SECRET.test(String(s || '')) || tokenLike(s);
    const WISH = [['keep', N('La garder telle quelle et la continuer')], ['share', N('La partager avec toute la famille')], ['give', N('La confier à une association ou aux archives')]];
    async function renderSiJe(host, T) {
        css(); host.classList.add('h-l24');
        if (kiosk()) { host.innerHTML = T.empty(i18n('Ce trésor ne s’ouvre pas en consultation.'), {icon: '🗝'}); return; }
        const mine = W.ici('si-je', {}), isRo = ro();
        let vault = null, off = null, todo = [];
        try { [vault, off] = await Promise.all([W.api('vault_status').catch(() => null), W.api('offsite_status').catch(() => null)]); } catch (_) {}
        try { const tr = await T.tree(), r = await W.api('tresor_listes', {op: 'notes'}); todo = (r.rows || []).filter(n => n.next_step && (!n.person_id || H().safe(tr.byId.get(n.person_id)))).slice(0, 8); } catch (_) {}
        const days = vault?.last_sent_days, save = days == null ? i18n('Aucune copie n’a encore été envoyée à un cousin (🏦 coffre des cousins).') : i18n('La dernière copie envoyée à un cousin date de {n} jour(s).', {n: String(days)});
        host.innerHTML = `<p class="h-l21-note">${esc(i18n('Une lettre simple pour celui ou celle qui reprendra ta recherche : où sont les fichiers, où sont les copies, ce qui est en cours, ce que tu souhaites. Elle reste sur cet ordinateur et s’imprime.'))}</p>
            <div class="h-l32-warn" role="note">🔒 ${esc(i18n('Jamais de mot de passe ici : ni sur l’écran, ni sur le papier. Dis seulement où les trouver (une enveloppe chez le notaire, un carnet rangé…).'))}</div>
            <form class="h-l21-panel h-l32-form h-tr-noprint" data-sj-form data-lc-nosubmit>
                <label class="is-wide">${esc(i18n('Où sont mes fichiers'))}<textarea name="files" rows="2" maxlength="600" placeholder="${esc(i18n('ex. l’ordinateur du bureau, dossier « Généalogie » ; un disque dur bleu dans le tiroir'))}">${esc(mine.files || '')}</textarea></label>
                <label class="is-wide">${esc(i18n('Où sont les papiers et les photos'))}<textarea name="papers" rows="2" maxlength="600">${esc(mine.papers || '')}</textarea></label>
                <div class="is-wide"><span class="pk-lab">${esc(i18n('Ce que je souhaite pour ma recherche'))}</span>${H().seg('wish', WISH.map(([k, l]) => [k, i18n(l)]), mine.wish || 'keep')}</div>
                <label class="is-wide">${esc(i18n('Un mot pour la suite'))}<textarea name="word" rows="3" maxlength="1200">${esc(mine.word || '')}</textarea></label></form>
            <div data-sj-warn></div>
            <div class="h-l32-card"><h4>💾 ${esc(i18n('Les copies'))}</h4><p>${esc(save)}</p>${off?.last ? `<p>${esc(i18n('Copie hors de la maison : {when}', {when: String(off.last).slice(0, 10)}))}</p>` : ''}</div>
            <div class="h-l32-card"><h4>📒 ${esc(i18n('Ce qui est en cours'))}</h4>${todo.length ? `<ul>${todo.map(n => `<li>${esc(n.title)} — ${esc(n.next_step)}</li>`).join('')}</ul>` : `<p class="h-l32-muted">${esc(i18n('Les « prochaines étapes » du carnet du généalogiste viendront ici.'))}</p>`}</div>
            <div class="h-l32-row h-tr-noprint">${Z.openBtn('carnet-genealogiste', i18n('📒 Ouvrir le carnet du généalogiste'))}</div>`;
        const form = host.querySelector('[data-sj-form]'), warn = host.querySelector('[data-sj-warn]');
        const vals = () => ({files: form.elements.files.value, papers: form.elements.papers.value, word: form.elements.word.value, wish: H().segVal(form, 'wish') || 'keep'});
        const check = () => { const bad = ['files', 'papers', 'word'].filter(k => W.secret(form.elements[k].value)); warn.innerHTML = bad.length ? `<div class="h-l32-warn" role="alert">⚠️ ${esc(i18n('Cela ressemble à un mot de passe : il ne sera ni gardé ni imprimé. Écris plutôt où le trouver.'))}</div>` : ''; return bad; };
        const keep = () => { if (isRo) return; const v = vals(), bad = check(); bad.forEach(k => { v[k] = ''; }); W.setIci('si-je', v); };
        form.addEventListener('input', () => { clearTimeout(form._t); form._t = setTimeout(keep, 400); });
        form.addEventListener('click', e => { if (e.target.closest('[data-seg] [data-v]')) { const b = e.target.closest('[data-v]'); b.parentElement.querySelectorAll('[data-v]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); keep(); } });
        check();
        const pages = () => { const v = vals(), clean = s => (W.secret(s) ? i18n('(retiré : jamais de mot de passe ici)') : s), wish = WISH.find(w => w[0] === v.wish) || WISH[0];
            return W.textPage(i18n('Si je ne suis plus là : ma recherche'), [{t: i18n('À remettre à : ______________________________   le ____ / ____ / ________')},
                {h: i18n('Où sont mes fichiers')}, {t: clean(v.files) || '……………………………………………………'}, {h: i18n('Où sont les papiers et les photos')}, {t: clean(v.papers) || '……………………………………………………'},
                {h: i18n('Les copies')}, {t: save}, {h: i18n('Ce qui est en cours')}, ...(todo.length ? todo.map(n => ({t: `• ${n.title} — ${n.next_step}`})) : [{t: '……………………………………………………'}]),
                {h: i18n('Ce que je souhaite pour ma recherche')}, {t: i18n(wish[1])}, {h: i18n('Un mot pour la suite')}, {t: clean(v.word) || ''}, {t: i18n('Les mots de passe ne sont pas sur cette feuille.')}]); };
        T.actions(host, {print: {attrs: 'data-l21-print', title: i18n('La lettre (aperçu, ⤓ PDF)'), run: () => H().print(i18n('Si je ne suis plus là'), pages())},
            layout: async () => Z.layout(T, i18n('Si je ne suis plus là'), pages()[0])});
    }
    F.push({key: 'si-je-ne-suis-plus-la', group: 'outils', icon: '🗝', title: '« Si je ne suis plus là » pour ma recherche', desc: 'Une lettre pour celui ou celle qui reprendra ta recherche : où sont les fichiers, les papiers et les copies, ce qui est en cours, ce que tu souhaites. Jamais un mot de passe.', render: renderSiJe});

    /* ═════════ 📒 4. Le carnet du généalogiste (= 📋 Journal des recherches ; « sans fiche » permis) ═════════ */
    const NOTE_F = [['title', N('Le titre')], ['body', N('Ce que j’ai cherché')], ['result', N('Ce que j’ai trouvé')], ['next_step', N('La prochaine étape')]];
    async function renderCarnet(host, T) {
        css(); host.classList.add('h-l24'); const isRo = ro(); let rows = [], tr = await T.tree(), edit = null;
        host.innerHTML = `<p class="h-l21-note">${esc(i18n('Le carnet de bord de ta recherche : une page par séance, avec ou sans fiche. Chaque page est aussi dans la liste Journal des recherches, et s’imprime en format carnet (A5).'))}</p>
            ${isRo ? '' : `<form class="h-l21-panel h-l32-form h-tr-noprint" data-cg-form data-lc-nosubmit><label class="is-wide">${esc(i18n('Le titre'))}<input name="title" maxlength="300" placeholder="${esc(i18n('ex. Registres de Naves, 1840-1850'))}"></label>
                <div class="is-wide"><span class="pk-lab">${esc(i18n('La fiche (ou aucune)'))}</span><span data-cg-person></span></div>
                <label class="is-wide">${esc(i18n('Ce que j’ai cherché'))}<textarea name="body" rows="3" maxlength="20000"></textarea></label><label>${esc(i18n('Ce que j’ai trouvé'))}<textarea name="result" rows="2" maxlength="4000"></textarea></label>
                <label>${esc(i18n('La prochaine étape'))}<textarea name="next_step" rows="2" maxlength="4000"></textarea></label><div class="h-l32-row is-wide" style="margin:0"><button type="submit" class="button" data-cg-save>${esc(i18n('＋ Ajouter la page'))}</button><button type="button" class="button secondary" data-cg-cancel hidden>${esc(i18n('Annuler la modification'))}</button></div></form>`}
            <form class="h-tr-noprint" data-cg-opts data-lc-nosubmit><span class="pk-lab">${esc(i18n('À imprimer'))}</span>${H().seg('what', [['notes', i18n('Mes pages')], ['blank', i18n('Des pages vierges')]], W.pref('carnet-genealogiste').what || 'notes')}</form>
            <div data-cg-out></div>`;
        const form = host.querySelector('[data-cg-form]'), out = host.querySelector('[data-cg-out]'), opts = host.querySelector('[data-cg-opts]');
        W.setup(opts, 'carnet-genealogiste');
        const slot = host.querySelector('[data-cg-person]'), setPerson = id => { if (slot) slot.innerHTML = T.personField('cg_person', id || null); };
        setPerson(null);
        const who = n => { const p = n.person_id && tr.byId.get(n.person_id); return p ? T.name(p) : n.person_id ? n.person : i18n('Sans fiche'); };
        const draw = async () => { const r = await W.api('tresor_listes', {op: 'notes'}).catch(err => ({error: err})); if (r.error) { out.innerHTML = T.empty(r.error.message || String(r.error), {icon: '⛔'}); return; } rows = r.rows || [];
            out.innerHTML = rows.length ? `<div class="h-l32-cards">${rows.map(n => `<article class="h-l32-card" data-cg="${n.id}"><h4>📒 ${esc(n.title)}</h4><p class="h-l32-muted">${esc(who(n))} · ${window.LCNDA_UI?.when?.(n.updated_at) || ''}</p>
                ${n.body ? `<p>${esc(n.body.slice(0, 300))}</p>` : ''}${n.result ? `<p><b>${esc(i18n('Trouvé'))}</b> : ${esc(n.result.slice(0, 200))}</p>` : ''}${n.next_step ? `<p><b>${esc(i18n('Ensuite'))}</b> : ${esc(n.next_step.slice(0, 200))}</p>` : ''}
                ${isRo ? '' : `<div class="h-l32-row h-tr-noprint"><button type="button" class="button small secondary" data-cg-edit>${esc(i18n('Modifier'))}</button><button type="button" class="h-tr-link" data-cg-del>${esc(i18n('Supprimer'))}</button></div>`}</article>`).join('')}</div>`
                : T.empty(i18n('Aucune page dans le carnet pour l’instant.'), {icon: '📒'}); };
        const fill = n => { edit = n; NOTE_F.forEach(([k]) => { form.elements[k].value = n?.[k] || ''; }); setPerson(n?.person_id); form.querySelector('[data-cg-save]').textContent = n ? i18n('Enregistrer la page') : i18n('＋ Ajouter la page'); form.querySelector('[data-cg-cancel]').hidden = !n; if (n) form.scrollIntoView?.({block: 'nearest'}); };
        const send = async (row, expect, force) => W.res(await W.post('tresor_listes_write', {op: 'note_save', row, expect, force}));
        form?.addEventListener('submit', async () => { const f = form.elements, row = {id: edit?.id || 0, person_id: Number(f.cg_person?.value) || 0}; NOTE_F.forEach(([k]) => { row[k] = f[k].value.trim(); });
            if (!row.title) { window.LCNDA_UI?.fail?.(f.title, i18n('Donne un titre à la page.')); return; }
            try { let r = await send(row, edit?.updated_at || '');
                if (r.conflict) { const pick = await ext.tresorLinks?.conflict?.({mine: row, other: r.other, what: row.title, fields: NOTE_F.map(([k, l]) => [k, i18n(l)])});
                    if (!pick) return; if (pick === 'mine') r = await send(row, '', true); else if (pick === 'both') r = await send({...row, id: 0}); else { fill(null); await draw(); return; } }
                const isNew = !edit; fill(null); await draw();
                if (isNew && r.id) W.undo(i18n('« {title} » est aussi dans le Journal des recherches.', {title: row.title}), async () => { await W.post('tresor_listes_write', {op: 'row_delete', src: 'notes', id: r.id}); await draw(); });
                else T.toast(i18n('Enregistré.'), 'success');
            } catch (err) { T.toast(err.message || String(err), 'error'); } });
        form?.querySelector('[data-cg-cancel]').addEventListener('click', () => fill(null));
        out.addEventListener('click', e => { const art = e.target.closest('[data-cg]'); if (!art || isRo) return; const n = rows.find(x => x.id === Number(art.dataset.cg)); if (!n) return;
            if (e.target.closest('[data-cg-edit]')) fill(n);
            if (e.target.closest('[data-cg-del]')) W.del('notes', n.id, n.title, draw).catch(err => T.toast(err.message || String(err), 'error')); });
        // A5 : deux pages par feuille A4 couchée
        const pages = () => { const h = H(), blank = H().segVal(opts, 'what') === 'blank', list = blank ? Array.from({length: 4}, () => null) : rows.filter(n => !n.person_id || H().safe(tr.byId.get(n.person_id)));
            const half = (n, x) => { let s = `<rect x="${x + 6}" y="6" width="136.5" height="198" fill="none" stroke="#111" stroke-width="0.4"/>`, y = 18;
                if (!n) { s += `<text x="${x + 12}" y="${y}" font-size="4.4" font-weight="700">${h.x(i18n('Date : ____ / ____ / ______   Où : ____________'))}</text>`; y += 8;
                    NOTE_F.slice(1).forEach(([, l]) => { s += `<text x="${x + 12}" y="${y}" font-size="4" font-weight="700">${h.x(i18n(l))}</text>`; for (let i = 0; i < 9; i++) s += `<line x1="${x + 12}" y1="${y + 6 + i * 6}" x2="${x + 136}" y2="${y + 6 + i * 6}" stroke="#bbb" stroke-width="0.25"/>`; y += 62; }); return s; }
                s += h.lines(x + 12, y, h.wrap(n.title, 46).slice(0, 2), 5, 1.2, 'font-weight="700"'); y += 13;
                s += `<text x="${x + 12}" y="${y}" font-size="3.4" fill="#444">${h.x(`${who(n)} · ${window.LCNDA_I18N?.fmtDate?.(String(n.updated_at || '').replace(' ', 'T') + 'Z') || ''}`)}</text>`; y += 7;
                NOTE_F.slice(1).forEach(([k, l]) => { if (!n[k]) return; s += `<text x="${x + 12}" y="${y}" font-size="3.8" font-weight="700">${h.x(i18n(l))}</text>`; const ls = h.wrap(n[k], 62).slice(0, 12); s += h.lines(x + 12, y + 5, ls, 3.4, 1.3); y += 8 + ls.length * 4.5; });
                return s; };
            const out2 = []; for (let i = 0; i < list.length; i += 2) out2.push(h.a4(half(list[i], 0) + (i + 1 < list.length ? half(list[i + 1], 148.5) : ''), true)); return out2; };
        T.actions(host, {print: {attrs: 'data-l21-print', title: i18n('Le carnet en A5 (aperçu, ⤓ PDF)'), run: () => { const p = pages(); if (!p.length) return T.toast(i18n('Rien à imprimer.'), 'error'); H().print(i18n('Le carnet du généalogiste'), p, true); }},
            layout: async () => { const p = pages(); if (p.length) return Z.layout(T, i18n('Le carnet du généalogiste'), p[0], Z.LAND); }});
        await draw();
        const focus = Number(A().state.tlNoteFocus) || 0; if (focus) { A().state.tlNoteFocus = 0; const n = rows.find(x => x.id === focus); if (n && form) fill(n); host.querySelector(`[data-cg="${focus}"]`)?.scrollIntoView?.({block: 'center'}); }
    }
    F.push({key: 'carnet-genealogiste', group: 'outils', icon: '📒', title: 'Le carnet du généalogiste', desc: 'Une page par séance de recherche, avec ou sans fiche : ce que j’ai cherché, trouvé, et la prochaine étape. Les pages sont aussi dans le Journal des recherches, et s’impriment en carnet A5.', render: renderCarnet});
    ext.tresorRelated['carnet-genealogiste'] = [[i18n('🏛️ Le carnet de visite aux archives'), () => ext.tresors.open('carnet-archives')]];

    /* ═════════ 💶 5. Le budget de la cousinade (= 🎉 Cousinades › 💶 Budget) ═════════ */
    /** qui rembourse qui : chacun paie la même part ; ceux qui ont avancé plus sont remboursés par ceux qui ont avancé moins */
    W.settle = lines => { const paid = new Map(); lines.filter(l => l.dir === 'out' && l.who).forEach(l => paid.set(l.who, (paid.get(l.who) || 0) + Number(l.amount || 0)));
        const n = paid.size; if (n < 2) return []; const total = [...paid.values()].reduce((a, b) => a + b, 0), share = total / n;
        const pos = [...paid].map(([w, v]) => [w, v - share]).filter(x => x[1] > 0.005).sort((a, b) => b[1] - a[1]), neg = [...paid].map(([w, v]) => [w, share - v]).filter(x => x[1] > 0.005).sort((a, b) => b[1] - a[1]), out = [];
        let i = 0, j = 0; while (i < neg.length && j < pos.length) { const m = Math.min(neg[i][1], pos[j][1]); out.push({from: neg[i][0], to: pos[j][0], amount: Math.round(m * 100) / 100}); neg[i][1] -= m; pos[j][1] -= m; if (neg[i][1] < 0.005) i++; if (pos[j][1] < 0.005) j++; }
        return out; };
    async function renderBudget(host, T) {
        css(); host.classList.add('h-l24');
        if (kiosk()) { host.innerHTML = T.empty(i18n('Les cousinades ne se montrent pas en consultation.'), {icon: '💶'}); return; }
        let list = []; try { list = (await W.api('cousinade', {op: 'list'})).items || []; } catch (err) { host.innerHTML = T.empty(err.message || String(err), {icon: '⛔'}); return; }
        if (!list.length) { host.innerHTML = T.empty(i18n('Aucune cousinade pour l’instant : crée-la dans la liste Cousinades, son budget viendra ici.'), {icon: '💶'}) + `<div class="h-l32-row"><button type="button" class="button" data-tl-list="cousinades">${esc(i18n('🎉 Ouvrir les cousinades'))}</button></div>`; return; }
        const isRo = ro(), pr = W.pref('budget-cousinade'); let cid = list.some(c => c.id === Number(pr.id)) ? Number(pr.id) : list[0].id, lines = [];
        host.innerHTML = `<p class="h-l21-note">${esc(i18n('Le même budget que celui de la cousinade (liste Cousinades › Budget) : les recettes, les dépenses, ce qui reste, et qui rembourse qui. Les noms de ceux qui ont payé restent à l’écran, jamais sur le papier.'))}</p>
            <form class="h-l21-panel h-l32-form h-tr-noprint" data-bc-pick data-lc-nosubmit><label class="is-wide">${esc(i18n('La cousinade'))}<select name="cid">${list.map(c => `<option value="${c.id}" ${c.id === cid ? 'selected' : ''}>${esc(c.title || i18n('Cousinade'))}</option>`).join('')}</select></label></form>
            ${isRo ? '' : `<form class="h-l21-panel h-l32-form h-tr-noprint" data-bc-form data-lc-nosubmit><label class="is-wide">${esc(i18n('La ligne'))}<input name="label" maxlength="160" placeholder="${esc(i18n('ex. Location de la salle'))}"></label>
                <div><span class="pk-lab">${esc(i18n('Sens'))}</span>${H().seg('dir', [['out', i18n('Dépense')], ['in', SENS('Recette', 'income')]], 'out')}</div><label>${esc(i18n('Montant (€)'))}<input name="amount" type="number" min="0" step="0.01"></label>
                <label>${esc(i18n('Catégorie'))}<input name="cat" maxlength="60" placeholder="${esc(i18n('ex. repas'))}"></label><label>${esc(i18n('Qui a payé'))}<input name="who" maxlength="120" data-nosave></label>
                <button type="submit" class="button">${esc(i18n('＋ Ajouter au budget'))}</button></form>`}
            <div data-bc-out></div><div class="h-l32-row h-tr-noprint"><button type="button" class="button secondary" data-tl-list="cousinades">${esc(i18n('🎉 Ouvrir la cousinade'))}</button></div>`;
        const out = host.querySelector('[data-bc-out]'), form = host.querySelector('[data-bc-form]'), pick = host.querySelector('[data-bc-pick]');
        form?.addEventListener('click', e => { const b = e.target.closest('[data-seg] [data-v]'); if (b) b.parentElement.querySelectorAll('[data-v]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); });
        const sum = d => lines.filter(l => l.data.dir === d).reduce((a, l) => a + Number(l.data.amount || 0), 0);
        const draw = async () => { const r = await W.api('cousinade_v4b', {op: 'plan', id: cid}).catch(err => ({error: err})); if (r.error) { out.innerHTML = T.empty(r.error.message || String(r.error), {icon: '⛔'}); return; }
            lines = (r.items || []).filter(x => x.kind === 'budget'); const inn = sum('in'), outg = sum('out'), st = W.settle(lines.map(l => l.data));
            out.innerHTML = `<div class="h-l32-row"><b>${esc(SENS('Recettes', 'income'))} : ${esc(W.money(inn))}</b><b>${esc(i18n('Dépenses'))} : ${esc(W.money(outg))}</b><b>${esc(i18n('Reste'))} : ${esc(W.money(inn - outg))}</b></div>
                ${lines.length ? `<div class="h-l32-wrap"><table class="h-l32-table"><thead><tr><th>${esc(i18n('La ligne'))}</th><th>${esc(i18n('Catégorie'))}</th><th>${esc(i18n('Montant (€)'))}</th><th>${esc(i18n('Qui a payé'))}</th><th>${esc(i18n('Payé'))}</th><th></th></tr></thead><tbody>
                ${lines.map(l => `<tr data-bc="${l.id}"><td>${l.data.dir === 'in' ? '⬆' : '⬇'} ${esc(l.data.label)}</td><td>${esc(l.data.cat || '')}</td><td>${esc(W.money(l.data.amount))}</td><td>${esc(l.data.who || '')}</td>
                    <td><input type="checkbox" data-bc-paid ${l.data.paid ? 'checked' : ''} ${isRo ? 'disabled' : ''} aria-label="${esc(i18n('Payé'))}"></td><td>${isRo ? '' : `<button type="button" class="h-tr-link" data-bc-del>${esc(i18n('Supprimer'))}</button>`}</td></tr>`).join('')}</tbody></table></div>`
                : T.empty(i18n('Aucune ligne au budget pour l’instant.'), {icon: '💶'})}
                ${st.length ? `<div class="h-l32-card"><h4>🤝 ${esc(i18n('Qui rembourse qui'))}</h4><ul>${st.map(s => `<li>${esc(i18n('{from} donne {amount} à {to}', {from: s.from, to: s.to, amount: W.money(s.amount)}))}</li>`).join('')}</ul></div>` : ''}`; };
        pick.addEventListener('change', () => { cid = Number(pick.elements.cid.value); W.setPref('budget-cousinade', {id: cid}); draw(); });
        form?.addEventListener('submit', async () => { const f = form.elements, data = {label: f.label.value.trim(), dir: H().segVal(form, 'dir') || 'out', amount: Number(f.amount.value) || 0, cat: f.cat.value.trim(), who: f.who.value.trim(), paid: false};
            if (!data.label) { window.LCNDA_UI?.fail?.(f.label, i18n('Donne un nom à la ligne.')); return; }
            try { const r = W.res(await W.post('cousinade_v4b_write', {op: 'item_save', cousinade_id: cid, kind: 'budget', data})); form.reset(); await draw();
                W.undo(i18n('« {title} » est dans le budget de la cousinade.', {title: data.label}), async () => { const d = W.res(await W.post('cousinade_v4b_write', {op: 'item_delete', cousinade_id: cid, ids: [r.id]})); await draw(); return d; });
            } catch (err) { T.toast(err.message || String(err), 'error'); } });
        out.addEventListener('change', async e => { const tr2 = e.target.closest('[data-bc]'); if (!tr2 || !e.target.matches('[data-bc-paid]') || isRo) return; const l = lines.find(x => x.id === Number(tr2.dataset.bc)); if (!l) return;
            try { await W.post('cousinade_v4b_write', {op: 'item_save', cousinade_id: cid, kind: 'budget', id: l.id, data: {...l.data, paid: e.target.checked}}); await draw(); } catch (err) { T.toast(err.message || String(err), 'error'); } });
        out.addEventListener('click', async e => { const tr2 = e.target.closest('[data-bc]'); if (!tr2 || !e.target.closest('[data-bc-del]')) return; const l = lines.find(x => x.id === Number(tr2.dataset.bc)); if (!l) return;
            try { const d = W.res(await W.post('cousinade_v4b_write', {op: 'item_delete', cousinade_id: cid, ids: [l.id]})); await draw();
                W.undo(i18n('« {title} » supprimé.', {title: l.data.label}), async () => { for (const tok of d.undo || []) await W.post('restore_project', {undo: tok}); await draw(); }); } catch (err) { T.toast(err.message || String(err), 'error'); } });
        const pages = () => { const inn = sum('in'), outg = sum('out'), name = list.find(c => c.id === cid)?.title || '';
            return W.textPage(i18n('Le budget de la cousinade'), [{t: name}, {h: SENS('Recettes', 'income')}, ...lines.filter(l => l.data.dir === 'in').map(l => ({t: `${l.data.label}${l.data.cat ? ' (' + l.data.cat + ')' : ''} : ${W.money(l.data.amount)}`})),
                {h: i18n('Dépenses')}, ...lines.filter(l => l.data.dir === 'out').map(l => ({t: `${l.data.label}${l.data.cat ? ' (' + l.data.cat + ')' : ''} : ${W.money(l.data.amount)}${l.data.paid ? ' ✓' : ''}`})),
                {h: i18n('Reste')}, {t: `${W.money(inn)} − ${W.money(outg)} = ${W.money(inn - outg)}`}]); };
        T.actions(host, {print: {attrs: 'data-l21-print', title: i18n('Le budget (aperçu, ⤓ PDF)'), run: () => H().print(i18n('Le budget de la cousinade'), pages())}, layout: async () => Z.layout(T, i18n('Le budget de la cousinade'), pages()[0])});
        await draw();
    }
    F.push({key: 'budget-cousinade', group: 'outils', icon: '💶', title: 'Le budget de la cousinade', desc: 'Les recettes, les dépenses, ce qui reste et qui rembourse qui : le même budget que dans la liste Cousinades, à imprimer sans les noms.', render: renderBudget});
    ext.tresorRelated['budget-cousinade'] = [[i18n('🎪 Le kit de la cousinade'), () => ext.tresors.open('kit-cousinade')]];
})();
