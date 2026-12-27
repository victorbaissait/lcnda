/* LCNDA — 💡 36 idées, lot « b » (1/3) : Enquêtes, Fiches, Paniers (maquette docs/design/idees-par-onglet.html, choix conseillés du « À décider »).
 *  20 🧊 La relecture à froid : les enquêtes « En pause » depuis 6 mois et plus reviennent une à la fois (▶ Reprendre, ⏸ Garder en pause, 📦 Classer), ↶ ;
 *  21 🖨 La feuille de terrain (Battue) : une grille vierge par commune et registre (année, cote, vu / rien / trouvé, note), à imprimer,
 *     puis « ⌨ Recopier la feuille » : une annotation de battue par ligne remplie (↶) ;
 *  22 🃏 Réviser à petites doses : les mots de « 📖 Mon glossaire » en petites cartes (boîtes de Leitner : 0, 1, 3, 7, 16 jours) ;
 *  23 ⏳ Tableaux : « En frise » dans « 🧮 Ranger automatiquement » (heritage-boards-v4a.js appelle ext.idees36b.boardFrise) ;
 *  24 💤 Les pistes qui dorment : en haut de 📌 Pistes, avec leur âge (↗ Relancer, ✓ Fermer, ↶) ;
 *  25 🖼 Le panneau d'exposition : une fiche en grand (A2 : 4 feuilles A4, A1 : 9 feuilles), par l'impression en plusieurs feuilles (ext.tiledPrint) ;
 *  26 🧮 Ce que va coûter ce panier : d'après les dépenses « Acte payant » du Budget (une estimation ; rien n'est payé ici).
 * Serveur : lib/idees36_b.php (actions i36b_…). Réglages : « genealogie-idees36b » (derniers choix) ; « genealogie-idees36b-ici » (sur cet ordinateur :
 * progression des révisions, enquêtes gardées en pause). Rien en consultation (kiosque, invités du réseau) ; rien ne part sur Internet.
 * Essai : tests/test-idees36-b.js
 */
(function () {
    'use strict';
    const ndName = (p, legacy, o) => (globalThis.LCNDA_NOMS_DATES?.nameOr ? globalThis.LCNDA_NOMS_DATES.nameOr(p, legacy, o) : legacy); // ✍️ Noms et dates : sans réglage, le nom comme avant
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const UI = () => window.LCNDA_UI || {};
    const S = () => A().state || {};
    const i18n = (s, v) => { const w = v && Object.fromEntries(Object.entries(v).map(([k, x]) => [k, typeof x === 'number' ? String(x) : x])); return window.LCNDA_I18N ? window.LCNDA_I18N.t(s, w) : String(s).replace(/\{(\w+)\}/g, (m, k) => (w && w[k] != null ? w[k] : m)); };
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (m, k) => A().toast?.(m, k);
    const undoToast = (m, o) => (A().undoToast ? A().undoToast(m, o) : toast(m));
    const plural = (n, w) => (A().plural ? A().plural(n, w) : `${n} ${w}`);
    const api = (a, q = {}) => A().api(a, q);
    const post = (a, body) => A().api(a, {}, {method: 'POST', body}).then(r => r?.result ?? r);
    const kiosk = () => document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly');
    const fold = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    const KEY = 'genealogie-idees36b', HERE = 'genealogie-idees36b-ici';
    const readJ = k => { try { const o = JSON.parse(localStorage.getItem(k) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (_) { return {}; } };
    const writeJ = (k, o) => { try { localStorage.setItem(k, JSON.stringify(o)); } catch (_) { /* navigation privée */ } };
    const pref = () => readJ(KEY), savePref = p => writeJ(KEY, {...pref(), ...p});
    const here = () => readJ(HERE), saveHere = p => writeJ(HERE, {...here(), ...p});
    const ws = () => document.getElementById('workspace');

    /** une fenêtre (même allure que les autres) avec ses boutons à soi : buttons = [[clé, texte, classe]] ; onClick(clé, dialog) → false la garde ouverte */
    function dlg({eyebrow = '', title = '', body = '', wide = false, buttons = [['', i18n('Fermer'), 'secondary']], onClick = null, onOpen = null}) {
        const d = document.createElement('dialog'); d.className = `modal h-modal i36b-dlg${wide ? ' h-modal-wide' : ''}`;
        d.innerHTML = `<form method="dialog" class="h-dialog-form"><div class="modal-head"><div><span class="eyebrow">${esc(eyebrow)}</span><h2>${esc(title)}</h2></div><button class="icon-button" type="button" data-i36b-x aria-label="${esc(i18n('Fermer'))}">×</button></div>
            <div class="h-dialog-body" data-i36b-body>${body}</div><div class="modal-actions"><span class="spacer"></span>${buttons.map(([k, l, c]) => `<button type="button" class="button ${esc(c || '')}" data-i36b-b="${esc(k)}">${esc(l)}</button>`).join('')}</div></form>`;
        document.body.appendChild(d);
        d.addEventListener('close', () => d.remove());
        d.querySelector('[data-i36b-x]').addEventListener('click', () => d.close());
        d.querySelector('.modal-actions').addEventListener('click', async e => {
            const b = e.target.closest('[data-i36b-b]'); if (!b) return;
            if (!b.dataset.i36bB) { d.close(); return; }
            b.disabled = true;
            try { if (!onClick || (await onClick(b.dataset.i36bB, d)) !== false) d.close(); } catch (err) { toast(err.message || String(err), 'error'); } finally { b.disabled = false; }
        });
        onOpen?.(d); d.showModal(); return d;
    }
    const monthsAgo = n => i18n('il y a {m}', {m: plural(Math.max(1, Number(n) || 1), 'mois')});
    /** 📐 l'atelier de mise en page (le même que pour les trésors : une page, l'image dans un cadre modifiable) */
    async function toLayout(name, src, size = {}) {
        const T = ext.tresors?.T;
        if (!T?.toLayout) { toast(i18n('L’atelier de mise en page n’est pas disponible ici.'), 'error'); return; }
        await T.toLayout(name, src, size);
    }
    const layoutBtn = attr => `<button type="button" class="button small secondary" ${attr}>📐 ${esc(i18n('Améliorer dans l’atelier de mise en page'))}</button>`;

    /* ═════════ 20 🧊 La relecture à froid ═════════ */
    let coldCache = null;
    const coldSnoozed = id => { const t = (here().cold || {})[id]; return t && Date.parse(t) > Date.now(); };
    async function coldList(force = false) {
        if (!force && coldCache && Date.now() - coldCache.at < 30000) return coldCache.items;
        const r = await api('i36b_cold'); coldCache = {at: Date.now(), items: r.items || []}; return coldCache.items;
    }
    async function decorateCold(page) {
        if (kiosk() || page.querySelector('[data-i36b-cold]')) return;
        const slot = document.createElement('div'); slot.dataset.i36bCold = ''; slot.hidden = true;
        (page.querySelector('.inv-countbar') || page.querySelector('.page-header'))?.after(slot);
        let items = []; try { items = (await coldList()).filter(x => !coldSnoozed(x.id)); } catch (_) { return; }
        if (!slot.isConnected || !items.length) return;
        slot.hidden = false; slot.className = 'i36b-banner';
        slot.innerHTML = `<span aria-hidden="true">🧊</span><span>${esc(i18n('{n} en pause depuis 6 mois et plus : relis-les à froid, une à la fois.', {n: plural(items.length, 'enquête')}))}</span><button type="button" class="button small" data-i36b-cold-go>${esc(i18n('Relire à froid'))}</button>`;
        slot.querySelector('[data-i36b-cold-go]').addEventListener('click', () => openCold());
    }
    async function openCold() {
        let list = []; try { list = (await coldList(true)).filter(x => !coldSnoozed(x.id)); } catch (e) { toast(e.message, 'error'); return; }
        if (!list.length) { toast(i18n('Aucune enquête en pause depuis 6 mois.')); return; }
        let k = 0, changed = false;
        const body = () => { const x = list[k];
            return `<div class="i36b-cold"><p class="i36b-count">${esc(i18n('{a} / {b}', {a: k + 1, b: list.length}))}</p>
                <h3 data-i18n-off>${esc(x.title)}</h3><p class="muted">${x.person_name ? `<span data-i18n-off>${esc(x.person_name)}</span> · ` : ''}${esc(i18n('en pause depuis {m}', {m: plural(Math.max(1, Math.floor(x.days / 30.44)), 'mois')}))}</p>
                ${x.question ? `<p class="i36b-q"><b>${esc(i18n('Question'))} :</b> <span data-i18n-off>${esc(x.question)}</span></p>` : ''}
                ${x.known_facts ? `<p class="i36b-q"><b>${esc(i18n('Ce que je sais'))} :</b> <span data-i18n-off>${esc(x.known_facts)}</span></p>` : ''}
                ${x.lead ? `<p class="i36b-lead">📌 ${esc(i18n('Dernière piste'))} : <span data-i18n-off>${esc(x.lead.title)}</span> <span class="i36b-tag${x.lead.done ? ' is-done' : ''}">${esc(x.lead.done ? i18n('faite') : i18n('pas faite'))}</span></p>` : ''}</div>`; };
        const next = d => { k++; if (k >= list.length) { d.close(); if (changed) { coldCache = null; A().refreshScreen?.(); } toast(i18n('🧊 Relecture finie.')); return false; } d.querySelector('[data-i36b-body]').innerHTML = body(); return false; };
        dlg({eyebrow: i18n('ENQUÊTES'), title: `🧊 ${i18n('Relecture à froid')}`, body: body(), wide: true,
            buttons: [['open', `▶ ${i18n('Reprendre')}`, ''], ['keep', `⏸ ${i18n('Garder en pause')}`, 'secondary'], ['close', `📦 ${i18n('Classer (Terminée)')}`, 'secondary']],
            onClick: async (key, d) => {
                const x = list[k];
                if (key === 'keep') { const until = new Date(Date.now() + 180 * 864e5).toISOString(); saveHere({cold: {...(here().cold || {}), [x.id]: until}});
                    undoToast(i18n('« {t} » reste en pause : elle reviendra dans 6 mois.', {t: x.title}), {undo: () => { const c = {...(here().cold || {})}; delete c[x.id]; saveHere({cold: c}); coldCache = null; }}); changed = true; return next(d); }
                const to = key === 'open' ? 'open' : 'closed';
                const r = await post('i36b_inv_status', {id: x.id, status: to}); changed = true;
                undoToast(to === 'open' ? i18n('Enquête « {t} » reprise', {t: x.title}) : i18n('Enquête « {t} » classée', {t: x.title}),
                    {undo: async () => { await post('i36b_inv_status', {id: x.id, status: r.before.status, updated_at: r.before.updated_at}); coldCache = null; A().refreshScreen?.(); }});
                return next(d);
            }});
    }

    /* ═════════ 21 🖨 La feuille de terrain (Battue) ═════════ */
    const MARKS = [['', '—'], ['vu', 'Vu'], ['rien', 'Rien'], ['trouve', 'Trouvé']];
    function sheetForm(data) {
        const p = pref().sheet || {}, communes = data.communes || [], types = data.target_types || {};
        const b = data.battue || {}, y0 = Number(p.from) || 1790, y1 = Number(p.to) || y0 + 12;
        return `<div class="i36b-form"><p class="muted">${esc(i18n('Une grille vierge à remplir au crayon aux archives : une ligne par année. Ensuite, « ⌨ Recopier » la met dans la battue d’un coup.'))}</p>
            <div class="i36b-grid"><label>${esc(i18n('Commune'))}<select name="insee">${communes.map(c => `<option value="${esc(c.insee_code)}"${String(c.insee_code) === String(p.insee || b.start_insee_code) ? ' selected' : ''} data-i18n-off>${esc(c.name)} (${esc(c.insee_code)})</option>`).join('')}</select></label>
            <label>${esc(i18n('Registre'))}<select name="type">${Object.entries(types).map(([k, l]) => `<option value="${esc(k)}"${k === (p.type || b.target_type) ? ' selected' : ''}>${esc(i18n(l))}</option>`).join('')}</select></label>
            <label>${esc(i18n('De l’année'))}<input name="from" type="number" min="1500" max="2030" value="${esc(y0)}"></label><label>${esc(i18n('À l’année'))}<input name="to" type="number" min="1500" max="2030" value="${esc(y1)}"></label>
            <label class="span-2">${esc(i18n('Cote (facultatif, recopiée sur chaque ligne)'))}<input name="cote" maxlength="60" value="${esc(p.cote || '')}" placeholder="2 E 41"></label></div></div>`;
    }
    const readSheet = (f, data) => { const from = Math.max(1500, Math.min(2030, Number(f.elements.from.value) || 1790)), to = Math.max(from, Math.min(from + 120, Number(f.elements.to.value) || from));
        const c = (data.communes || []).find(x => String(x.insee_code) === f.elements.insee.value) || {};
        const o = {insee: f.elements.insee.value, commune: c.name || '', type: f.elements.type.value, typeLabel: i18n((data.target_types || {})[f.elements.type.value] || ''), from, to, cote: f.elements.cote.value.trim()};
        savePref({sheet: {insee: o.insee, type: o.type, from, to, cote: o.cote}}); return o; };
    const years = o => Array.from({length: o.to - o.from + 1}, (_, i) => o.from + i);
    function sheetHtml(data, o) {
        const t = data.battue?.title || '';
        const rows = years(o).map(y => `<tr><td>${y}</td><td>${esc(o.cote)}</td><td class="c">☐</td><td class="c">☐</td><td class="c">☐</td><td></td></tr>`).join('');
        return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${esc(i18n('Feuille de terrain'))} — ${esc(o.commune)}</title><style>@page{size:A4 portrait;margin:12mm}body{font-family:Arial,sans-serif;color:#000;font-size:11pt}h1{font-size:16pt;margin:0 0 2mm}p{margin:0 0 2mm}table{width:100%;border-collapse:collapse}th,td{border:1px solid #000;padding:1.6mm 2mm;height:6mm}th{background:#eee;text-align:left}td.c{text-align:center;width:12mm;font-size:13pt}tr{break-inside:avoid}.l{border-bottom:1px solid #000;display:inline-block;min-width:60mm}</style></head><body>
            <h1>🔦 ${esc(t)}</h1><p><b>${esc(o.commune)}</b> · ${esc(o.typeLabel)} · ${o.from} – ${o.to}</p><p>${esc(i18n('Aux archives de'))} <span class="l"></span> ${esc(i18n('le'))} <span class="l" style="min-width:30mm"></span></p>
            <table><thead><tr><th>${esc(i18n('Année'))}</th><th>${esc(i18n('Cote'))}</th><th>${esc(i18n('Vu'))}</th><th>${esc(i18n('Rien'))}</th><th>${esc(i18n('Trouvé'))}</th><th>${esc(i18n('Note'))}</th></tr></thead><tbody>${rows}</tbody></table></body></html>`;
    }
    function sheetSvg(data, o) {
        const ys = years(o).slice(0, 34), W = 794, rh = 28, top = 120, H = top + rh * (ys.length + 1) + 40, cols = [60, 180, 60, 60, 60, 300], xs = cols.reduce((a, w) => [...a, a[a.length - 1] + w], [40]);
        const head = [i18n('Année'), i18n('Cote'), i18n('Vu'), i18n('Rien'), i18n('Trouvé'), i18n('Note')];
        let s = `<rect width="${W}" height="${H}" fill="#fff"/><text x="40" y="54" font-size="24" font-family="Arial" font-weight="bold">${esc(data.battue?.title || '')}</text><text x="40" y="86" font-size="15" font-family="Arial">${esc(`${o.commune} · ${o.typeLabel} · ${o.from} – ${o.to}`)}</text>`;
        [head, ...ys.map(y => [String(y), o.cote, '☐', '☐', '☐', ''])].forEach((r, i) => { const y = top + i * rh; s += `<rect x="40" y="${y}" width="${xs[6] - 40}" height="${rh}" fill="${i ? '#fff' : '#eee'}" stroke="#000"/>`;
            r.forEach((c, j) => { s += `<line x1="${xs[j]}" y1="${y}" x2="${xs[j]}" y2="${y + rh}" stroke="#000"/><text x="${xs[j] + 6}" y="${y + 19}" font-size="13" font-family="Arial">${esc(c)}</text>`; }); });
        return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${s}</svg>`;
    }
    function openSheet() {
        const data = S().currentBattueDetail; if (!data?.battue) return;
        dlg({eyebrow: i18n('BATTUE'), title: `🖨 ${i18n('Feuille de terrain')}`, body: sheetForm(data), wide: true,
            buttons: [['copy', `⌨ ${i18n('Recopier une feuille remplie…')}`, 'secondary'], ['layout', `📐 ${i18n('Améliorer dans l’atelier de mise en page')}`, 'secondary'], ['print', `🖨 ${i18n('Imprimer la feuille')}`, '']],
            onClick: async (k, d) => {
                const o = readSheet(d.querySelector('form'), data);
                if (k === 'print') { UI().printDocument?.(sheetHtml(data, o)); return; }
                if (k === 'layout') { await toLayout(i18n('Feuille de terrain'), 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(sheetSvg(data, o))); return; }
                d.close(); copySheet(data, o); return false;
            }});
    }
    function copySheet(data, o) {
        const rows = years(o).map(y => `<tr data-i36b-y="${y}"><th scope="row">${y}</th><td><input name="cote" value="${esc(o.cote)}" maxlength="80" aria-label="${esc(i18n('Cote'))}"></td>
            <td class="i36b-marks">${MARKS.map(([v, l]) => `<label><input type="radio" name="m${y}" value="${v}"${v ? '' : ' checked'}> ${esc(i18n(l))}</label>`).join('')}</td><td><input name="note" maxlength="400" aria-label="${esc(i18n('Note'))}"></td></tr>`).join('');
        dlg({eyebrow: i18n('BATTUE'), title: `⌨ ${i18n('Recopier la feuille dans la battue')}`, wide: true,
            body: `<p class="muted">${esc(i18n('{c} · {t} : coche ce que tu as noté au crayon. Les lignes laissées sur « — » ne sont pas recopiées.', {c: o.commune, t: o.typeLabel}))}</p>
                <div class="i36b-scroll"><table class="i36b-sheet"><thead><tr><th>${esc(i18n('Année'))}</th><th>${esc(i18n('Cote'))}</th><th>${esc(i18n('Vu / Rien / Trouvé'))}</th><th>${esc(i18n('Note'))}</th></tr></thead><tbody>${rows}</tbody></table></div>`,
            buttons: [['', i18n('Annuler'), 'secondary'], ['save', i18n('Recopier dans la battue'), '']],
            onClick: async (k, d) => {
                const list = [...d.querySelectorAll('[data-i36b-y]')].map(tr => ({year: tr.dataset.i36bY, cote: tr.querySelector('[name=cote]').value, note: tr.querySelector('[name=note]').value, mark: tr.querySelector('input[type=radio]:checked')?.value || ''})).filter(r => r.mark);
                if (!list.length) { toast(i18n('Rien à recopier : coche au moins une ligne.'), 'error'); return false; }
                const r = await post('i36b_battue_sheet', {battue_id: data.battue.id, insee_code: o.insee, record_type: o.type, rows: list});
                await A().refreshScreen?.();
                undoToast(i18n('{n} recopiées dans la battue', {n: plural(r.ids.length, 'ligne')}), {undo: async () => { await post('i36b_battue_unsheet', {ids: r.ids}); await A().refreshScreen?.(); }});
            }});
    }
    function decorateBattue(page) {
        if (kiosk() || page.querySelector('[data-i36b-sheet]')) return;
        const bar = page.querySelector('.ui-ph-actions'); if (!bar) return;
        bar.insertAdjacentHTML('afterbegin', `<button type="button" class="button secondary" data-i36b-sheet title="${esc(i18n('Une grille vierge à imprimer, à remplir aux archives, puis à recopier'))}">🖨 ${esc(i18n('Feuille de terrain'))}</button>`);
        bar.querySelector('[data-i36b-sheet]').addEventListener('click', openSheet);
    }

    /* ═════════ 22 🃏 Réviser à petites doses (Mon glossaire) ═════════ */
    const GAPS = [0, 1, 3, 7, 16]; // jours avant de revoir un mot, selon sa boîte (1 à 5)
    const glossary = () => { try { const a = JSON.parse(localStorage.getItem('genealogie-tx-glossaire') || '[]'); return Array.isArray(a) ? a.filter(x => x && x.w && x.m) : []; } catch (_) { return []; } };
    const revState = () => here().rev || {};
    const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
    function revStats() {
        const g = glossary(), st = revState(), t = today(); let due = 0, mid = 0, known = 0;
        g.forEach(x => { const s = st[fold(x.w)] || {box: 0, due: ''}; if (!s.due || s.due <= t) due++; if (s.box >= 4) known++; else if (s.box >= 2) mid++; });
        return {total: g.length, due, mid, known};
    }
    function openRevision() {
        const g = glossary();
        if (!g.length) { toast(i18n('« Mon glossaire » est vide : ajoute des mots dans l’Atelier de transcription (🧰 Aides à la lecture → 📖 Mon glossaire).'), 'error'); return; }
        const t = today(), st = revState();
        let queue = g.filter(x => { const s = st[fold(x.w)]; return !s || !s.due || s.due <= t; }).sort(() => Math.random() - 0.5).slice(0, 12), shown = false;
        const statsHtml = () => { const s = revStats(); return `<p class="i36b-revstats"><span>${esc(i18n('À revoir aujourd’hui'))} <b>${s.due}</b></span><span>${esc(i18n('Presque su'))} <b>${s.mid}</b></span><span>${esc(i18n('Su'))} <b>${s.known}</b></span></p>`; };
        const body = () => !queue.length ? `<div class="i36b-card is-done"><p>🎉 ${esc(i18n('Plus rien à revoir aujourd’hui. Reviens demain !'))}</p></div>${statsHtml()}`
            : `<div class="i36b-card"><p class="muted">${esc(i18n('Que veut dire… ?'))}</p><p class="i36b-word" data-i18n-off>${esc(queue[0].w)}</p>${shown ? `<p class="i36b-answer" data-i18n-off>${esc(queue[0].m)}</p>` : ''}</div>${statsHtml()}`;
        const setBtns = d => { const a = d.querySelector('.modal-actions'); a.querySelectorAll('[data-i36b-b]').forEach(b => { const k = b.dataset.i36bB; b.hidden = !queue.length ? k !== '' : shown ? !['no', 'yes'].includes(k) : k !== 'show'; }); };
        const grade = (ok) => { const x = queue.shift(), key = fold(x.w), s = {...(revState()[key] || {box: 0})};
            s.box = ok ? Math.min(5, Math.max(2, (s.box || 0) + 1)) : 1; /* su : au moins la boîte 2 (demain) ; pas su : boîte 1 (encore aujourd'hui) */ s.due = new Date(Date.now() + GAPS[s.box - 1] * 864e5 - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
            saveHere({rev: {...revState(), [key]: s}}); if (!ok) queue.push(x); shown = false; };
        dlg({eyebrow: i18n('ATELIER'), title: `🃏 ${i18n('Réviser mon glossaire')}`, body: body(),
            buttons: [['show', i18n('Voir la réponse'), ''], ['no', `😕 ${i18n('Je ne savais pas')}`, 'secondary'], ['yes', `🙂 ${i18n('Je savais')}`, ''], ['', i18n('Fermer'), 'secondary']],
            onOpen: d => setBtns(d),
            onClick: (k, d) => { if (k === 'show') shown = true; else grade(k === 'yes'); d.querySelector('[data-i36b-body]').innerHTML = body(); setBtns(d); return false; }});
    }
    (ext.txAidesMore = ext.txAidesMore || []).push({id: 'i36b-rev', icon: '🃏', title: () => i18n('Réviser mon glossaire'),
        paint: box => { const s = revStats(); box.innerHTML = `<p>${esc(i18n('{n} à revoir aujourd’hui, sur {t}.', {n: s.due, t: plural(s.total, 'mot')}))}</p><button type="button" class="button small" data-i36b-rev>🃏 ${esc(i18n('Réviser'))}</button>`;
            box.querySelector('[data-i36b-rev]').addEventListener('click', openRevision); }});
    function decorateAtelierFoot() {
        const nb = document.getElementById('new-atelier-project'); if (!nb || kiosk() || nb.parentElement.querySelector('[data-i36b-rev]')) return;
        nb.insertAdjacentHTML('afterend', `<button class="button small secondary" data-i36b-rev title="${esc(i18n('Les mots de « Mon glossaire » en petites cartes'))}">🃏 ${esc(i18n('Réviser mon glossaire'))}</button>`);
        nb.parentElement.querySelector('[data-i36b-rev]').addEventListener('click', openRevision);
    }

    /* ═════════ 23 ⏳ Tableaux : ranger les post-its en frise ═════════ */
    /** l'année d'un élément : sa date, sinon une année écrite dans son texte (« 1831 Naissance de Jean », « vers 1784 ») ; une fiche posée : sa naissance */
    function yearOfItem(it, pdata) {
        if (it.type === 'person') { const y = Number(pdata?.birth?.year || pdata?.death?.year); return y > 0 ? y : null; }
        const txt = [it.date, it.date_text, it.year, it.title, it.text, it.label].filter(v => v != null).map(v => String(v).replace(/<[^>]*>/g, ' ')).join(' ');
        const m = txt.match(/\b(1[0-9]\d\d|20[0-4]\d)\b/); return m ? Number(m[1]) : null;
    }
    async function boardFrise(c, list, x0, y0, g) {
        const V = c.v4a, people = list.filter(i => i.type === 'person' && Number(i.person_id) > 0), pd = new Map();
        await Promise.all(people.map(async i => { try { pd.set(i.id, await V.personData(i.person_id)); } catch (_) { /* fiche introuvable : sans date */ } }));
        const dated = list.map(i => [yearOfItem(i, pd.get(i.id)), i]).filter(x => x[0] != null).sort((a, b) => a[0] - b[0] || a[1].x - b[1].x);
        if (dated.length < 2) { toast(i18n('Pour ranger en frise, il faut au moins deux éléments avec une date (une année dans le texte).'), 'error'); return 0; }
        const ymin = dated[0][0], ymax = dated[dated.length - 1][0], span = Math.max(1, ymax - ymin), avg = dated.reduce((t, x) => t + x[1].w, 0) / dated.length, scale = Math.max(4, (dated.length * (avg + g)) / span);
        let lastRight = -Infinity, row = 0;
        dated.forEach(([y, i]) => { let x = x0 + (y - ymin) * scale; if (x < lastRight + g) x = lastRight + g; i.x = Math.round(x); i.y = Math.round(y0 + (row % 2) * 40); row++; lastRight = i.x + i.w; });
        return dated.length;
    }

    /* ═════════ 24 💤 Les pistes qui dorment ═════════ */
    async function decoratePistes(page) {
        if (kiosk() || page.querySelector('[data-i36b-sleep]')) return;
        const slot = document.createElement('details'); slot.dataset.i36bSleep = ''; slot.hidden = true; slot.open = pref().sleepOpen !== false;
        page.querySelector('.inv-countbar')?.after(slot);
        let r; try { r = await api('i36b_dormant'); } catch (_) { return; }
        const items = r.items || []; if (!slot.isConnected || !items.length) return;
        slot.hidden = false; slot.className = 'i36b-sleep';
        slot.innerHTML = `<summary>💤 ${esc(i18n('Elles dorment'))} <b>${items.length}</b> <small class="muted">${esc(i18n('pas touchées depuis 6 mois et plus'))}</small></summary>
            <ul>${items.map(x => `<li data-i36b-pid="${x.id}"><div><b data-i18n-off>${esc(x.title)}</b><small>${esc(i18n('ouverte {a}', {a: monthsAgo(x.opened_months)}))} · ${esc(i18n('rien depuis {m}', {m: plural(x.months, 'mois')}))} · <span data-i18n-off>« ${esc(x.investigation_title)} »</span></small></div>
                <span class="i36b-acts"><button type="button" class="button small secondary" data-i36b-wake="${x.id}" title="${esc(i18n('Elle quitte la liste des pistes qui dorment ; son âge repart de zéro'))}">↗ ${esc(i18n('Relancer'))}</button><button type="button" class="button small secondary" data-i36b-shut="${x.id}">✓ ${esc(i18n('Fermer'))}</button><button type="button" class="link-button" data-i36b-inv="${x.investigation_id}">${esc(i18n('↗ Aller à l’enquête'))}</button></span></li>`).join('')}</ul>`;
        slot.addEventListener('toggle', () => savePref({sleepOpen: slot.open}));
        const again = () => ext.enqSix?.render?.('pistes');
        slot.addEventListener('click', async e => {
            const w = e.target.closest('[data-i36b-wake]'), s = e.target.closest('[data-i36b-shut]'), g = e.target.closest('[data-i36b-inv]');
            if (g) { Object.assign(S(), {enquetesTab: 'enquetes', currentInvestigationId: Number(g.dataset.i36bInv), currentBattueId: 0, investigationFolderId: 0}); A().persistUiState?.(); A().renderSidebar?.(); A().setModule?.('enquetes'); return; }
            const x = items.find(i => i.id === Number((w || s)?.dataset.i36bWake || (w || s)?.dataset.i36bShut)); if (!x) return;
            try {
                if (w) { const r2 = await post('i36b_piste_touch', {id: x.id}); await again(); undoToast(i18n('Piste « {t} » relancée', {t: x.title}), {undo: async () => { await post('i36b_piste_untouch', {log_id: r2.log_id}); await again(); }}); }
                else { await post('enquetes_plus', {op: 'item_status', item_id: x.id, status: 'closed'}); await again(); undoToast(i18n('Piste « {t} » fermée', {t: x.title}), {undo: async () => { await post('enquetes_plus', {op: 'item_status', item_id: x.id, status: x.status}); await again(); }}); }
            } catch (err) { toast(err.message, 'error'); }
        });
    }

    /* ═════════ 25 🖼 Le panneau d'exposition (Fiches) ═════════ */
    const PANEL = {a2: {cols: 2, label: 'A2 · 4 feuilles A4'}, a1: {cols: 3, label: 'A1 · 9 feuilles A4'}};
    const plainMd = t => String(t || '').replace(/\[\^\d+\]/g, '').replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/[*_#>`~]+/g, '').replace(/\n{3,}/g, '\n\n').trim();
    const loadImg = src => new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
    function wrap(g, text, maxW) { const out = []; String(text).split('\n').forEach(par => { let line = ''; par.split(/\s+/).forEach(w => { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t; }); out.push(line); }); return out; }
    /** la fiche dessinée en grand (2000 × 2828 px, proportions A) : titre, sous-titre, textes, images, personnes, dates, citations */
    async function panelCanvas(c) {
        const W = 2000, H = 2828, m = 110, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
        g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.fillStyle = '#111'; g.textBaseline = 'top';
        let y = m;
        g.font = 'bold 110px Georgia, serif'; wrap(g, `${c.icon ? c.icon + ' ' : ''}${c.title || ''}`, W - 2 * m).forEach(l => { g.fillText(l, m, y); y += 128; });
        if (c.subtitle) { g.font = 'italic 54px Georgia, serif'; g.fillStyle = '#444'; wrap(g, c.subtitle, W - 2 * m).forEach(l => { g.fillText(l, m, y); y += 66; }); g.fillStyle = '#111'; }
        g.fillRect(m, y + 20, W - 2 * m, 8); y += 70;
        const ok = p => p && p.living_status !== 'living' && !Number(p.is_private) && !p.living && !p.hidden;
        const imgs = (c.media || []).filter(x => /\.(jpe?g|png|gif|webp)$/i.test(x.filename || '') || x.media_type === 'image').slice(0, 4);
        const pics = (await Promise.all(imgs.map(x => loadImg(`media/${String(x.thumbnail || x.filename).split('/').map(encodeURIComponent).join('/')}`)))).filter(Boolean);
        if (pics.length) { const n = pics.length, bw = (W - 2 * m - (n - 1) * 30) / n, bh = Math.min(700, bw * 1.1);
            pics.forEach((im, i) => { const k = Math.min(bw / im.width, bh / im.height), w = im.width * k, h = im.height * k; g.drawImage(im, m + i * (bw + 30) + (bw - w) / 2, y + (bh - h) / 2, w, h); }); y += bh + 50; }
        for (const b of c.blocks || []) {
            if (y > H - m - 120) break;
            const head = t => { if (!t) return; g.font = 'bold 60px Georgia, serif'; g.fillText(t, m, y); y += 84; };
            const body = (t, size = 42, style = '') => { g.font = `${style} ${size}px Georgia, serif`; for (const l of wrap(g, t, W - 2 * m)) { if (y > H - m - size) break; g.fillText(l, m, y); y += size * 1.35; } y += 30; };
            if (b.type === 'divider') { head(b.title); continue; }
            if (b.type === 'text' && b.text) { head(b.title); body(plainMd(b.text)); }
            else if (b.type === 'quote' && b.text) { body(`« ${b.text} »${b.source ? ` — ${b.source}` : ''}`, 46, 'italic'); }
            else if (b.type === 'people') { const ps = (b.ids || []).map(i => c.people?.[i]).filter(ok); if (ps.length) { head(b.title); body(ps.map(p => [p.name || ndName(p, [p.first_name, p.last_name].filter(Boolean).join(' ')), p.years || ''].filter(Boolean).join(' ')).join(' · ')); } }
            else if (b.type === 'dates' && (b.rows || []).length) { head(b.title); body(b.rows.map(r => `${r.date} — ${r.text}`).join('\n')); }
        }
        return cv;
    }
    async function openPanel() {
        const c0 = ext.fichesInternals?.cur?.(); if (!c0) return;
        const c = {...c0, blocks: (c0.blocks || []).filter(b => !(b?.type === 'kit') && !b?.private)}; // 🔐 jamais les blocs privés
        const p = pref().panel || {};
        dlg({eyebrow: i18n('FICHES'), title: `🖼 ${i18n('Le panneau d’exposition')}`, wide: true,
            body: `<div class="i36b-form"><p class="muted">${esc(i18n('La fiche imprimée en grand, découpée en feuilles A4 à assembler : pour une cousinade ou une petite exposition. Une première page montre comment les coller.'))}</p>
                <div class="i36b-row">${Object.entries(PANEL).map(([k, v]) => `<label class="radio-line"><input type="radio" name="size" value="${k}"${(p.size || 'a2') === k ? ' checked' : ''}> ${esc(i18n(v.label))}</label>`).join('')}</div>
                <label>${esc(i18n('Recouvrement (mm)'))} <input type="number" name="ov" min="0" max="30" value="${esc(p.ov ?? 10)}"></label><div class="i36b-prev" data-i36b-prev></div></div>`,
            buttons: [['layout', `📐 ${i18n('Améliorer dans l’atelier de mise en page')}`, 'secondary'], ['pdf', i18n('Fabriquer le PDF'), '']],
            onOpen: async d => { const cv = await panelCanvas(c); d._cv = cv; const box = d.querySelector('[data-i36b-prev]'); if (box) { const im = new Image(); im.src = cv.toDataURL('image/jpeg', .6); im.alt = ''; box.appendChild(im); } },
            onClick: async (k, d) => {
                const f = d.querySelector('form'), size = f.querySelector('[name=size]:checked')?.value || 'a2', ov = Math.max(0, Math.min(30, Number(f.elements.ov.value) || 0));
                savePref({panel: {size, ov}}); const cv = d._cv || await panelCanvas(c), src = cv.toDataURL('image/png');
                if (k === 'layout') { await toLayout(c.title || i18n('Panneau'), src, size === 'a1' ? {w: 594, h: 841} : {w: 420, h: 594}); return; }
                const TP = ext.tiledPrint; if (!TP?.pdf) { toast(i18n('L’impression en plusieurs feuilles n’est pas chargée.'), 'error'); return false; }
                const doc = {w: cv.width, h: cv.height, bg: '#ffffff', objs: [{id: 'img', type: 'image', src, x: 0, y: 0, w: cv.width, h: cv.height}]};
                const plan = TP.plan({w: doc.w, h: doc.h, sheet: 'a4', orient: 'port', cols: PANEL[size].cols, overlap: ov});
                toast(i18n('Fabrication des feuilles…'));
                const blob = await TP.pdf({doc, title: c.title || '', plan, marks: true, assembly: true});
                const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${(A().safeExportFilename?.(c.title || 'panneau', 'panneau')) || 'panneau'}-${plan.count}-feuilles.pdf`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
                toast(i18n('PDF prêt : {n} feuilles.', {n: plan.count}));
            }});
    }
    function decorateFiche() {
        const pr = ws()?.querySelector('[data-fi-print]'); if (!pr || kiosk() || pr.parentElement.querySelector('[data-i36b-panel]')) return;
        pr.insertAdjacentHTML('afterend', `<button type="button" class="button secondary" data-i36b-panel title="${esc(i18n('La fiche en grand (A2 ou A1), en feuilles A4 à assembler'))}">🖼 ${esc(i18n('Panneau'))}</button>`);
        pr.parentElement.querySelector('[data-i36b-panel]').addEventListener('click', openPanel);
    }

    /* ═════════ 26 🧮 Ce que va coûter ce panier ═════════ */
    const PRICED = ['act', 'source', 'citation', 'courrier', 'row', 'digest', 'datum', 'media'];
    const WORDS = ['mariage', 'naissance', 'bapteme', 'deces', 'sepulture', 'contrat', 'notaire', 'matricule', 'testament', 'inventaire', 'succession', 'hypothe', 'cadastre', 'photo', 'recensement', 'divorce', 'jugement'];
    let prices = null;
    const money = v => { try { return Number(v).toLocaleString(document.documentElement.lang || 'fr', {style: 'currency', currency: 'EUR'}); } catch (_) { return `${Number(v).toFixed(2)} €`; } };
    /** une estimation par élément : une copie d'acte d'état civil à la mairie est gratuite ; sinon le prix moyen des dépenses « Acte payant » qui parlent du même acte, sinon de toutes */
    function estimate(it, rows) {
        const t = fold(`${it.title || ''} ${it.value || ''}`);
        if (/\bmairie\b|etat civil|etat-civil/.test(t)) return {v: 0, why: i18n('gratuit (mairie)')};
        if (!rows.length) return null;
        const w = WORDS.find(k => t.includes(k)), same = w ? rows.filter(r => fold(r.title).includes(w)) : [];
        const use = same.length ? same : rows, avg = use.reduce((s, r) => s + Number(r.amount || 0), 0) / use.length;
        return {v: Math.round(avg * 100) / 100, why: same.length ? i18n('d’après {n} du même genre', {n: plural(same.length, 'dépense')}) : i18n('prix moyen de tes actes payants')};
    }
    async function decorateBasket(main) {
        const bh = main.querySelector('.pn-bh'); if (!bh || bh.querySelector('[data-i36b-cost]')) return;
        const P = ext.paniers?._st, b = P?.sel?.t === 'b' ? P.sel.id : 0; if (!b) return;
        const items = (P.items?.get?.(Number(b)) || []).filter(it => PRICED.includes(it.kind)); if (!items.length) return;
        const box = document.createElement('div'); box.className = 'i36b-cost'; box.dataset.i36bCost = ''; const dests = bh.querySelector('.pn-dests'); if (dests) dests.after(box); else bh.appendChild(box);
        if (!prices) { try { prices = (await api('i36b_prices')).rows || []; } catch (_) { prices = []; } setTimeout(() => { prices = null; }, 30000); }
        if (!box.isConnected) return;
        const est = items.map(it => [it, estimate(it, prices)]), known = est.filter(x => x[1]), total = known.reduce((s, x) => s + x[1].v, 0);
        box.innerHTML = known.length ? `<details><summary>🧮 ${esc(i18n('Ce que va coûter ce panier'))} : <b>≈ ${esc(money(total))}</b> <small class="muted">${esc(i18n('(estimé, {n})', {n: plural(known.length, 'élément')}))}</small></summary>
                <ul>${est.map(([it, e]) => `<li><span data-i18n-off>${esc(it.title)}</span><b>${e ? (e.v ? `≈ ${esc(money(e.v))}` : esc(i18n('gratuit'))) : '?'}</b>${e ? `<small class="muted">${esc(e.why)}</small>` : ''}</li>`).join('')}</ul>
                <p class="muted"><small>${esc(i18n('D’après tes dépenses « Acte payant » du Budget de recherche. Rien n’est payé ici.'))}</small></p></details>`
            : `<p class="muted"><small>🧮 ${esc(i18n('Pour estimer ce panier, note tes actes payants dans Listes → 💶 Budget de recherche.'))}</small></p>`;
    }

    /* ═════════ où se poser ═════════ */
    let pending = 0;
    function decorate() {
        pending = 0; const st = S(), w = ws(); if (!w) return;
        if (st.module === 'enquetes') {
            const l = w.querySelector('.enq-list-page'); if (l) decorateCold(l);
            const b = w.querySelector('.battue-detail'); if (b) decorateBattue(b);
            const p = w.querySelector('.enq-pistes-page'); if (p) decoratePistes(p);
            if (st.enquetesTab === 'atelier') decorateAtelierFoot();
        }
        if (st.module === 'fiches') decorateFiche();
        if (st.module === 'paniers') { const m = document.querySelector('[data-pn-main]'); if (m) decorateBasket(m); }
    }
    const later = () => { if (!pending) pending = requestAnimationFrame(decorate); };
    function start() {
        const w = ws(); if (!w) return setTimeout(start, 300);
        new MutationObserver(later).observe(w, {childList: true, subtree: true});
        const side = document.getElementById('sidebar-footer'); if (side) new MutationObserver(later).observe(side, {childList: true});
        later();
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();

    ext.idees36bDlg = dlg; // la fenêtre commune des trois fichiers du lot b
    ext.idees36b = {...(ext.idees36b || {}), openCold, openSheet, openRevision, boardFrise, yearOfItem, openPanel, panelCanvas, estimate, revStats};
})();
