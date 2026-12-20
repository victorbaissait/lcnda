/**
 * 🧾 Tableur — outils en plus (branchés sur heritage-tableur.js par ses crochets ext.sheetMenuExtra / ext.sheetCommands,
 * ext.sheetGuard et ext.sheetCellExtra ; les fonctions LIEN_HYPERTEXTE, SOUNDEX, PHONETIQUE, IMAGE : app-tableur-fonctions-v1a.js) :
 *  - 🔒 Protéger une feuille : toutes les cases sont verrouillées sauf les plages laissées libres (mot de passe facultatif) ;
 *  - 🔗 Lien dans la case (=LIEN_HYPERTEXTE) : le petit ↗ l'ouvre ; 🖼 Image de la médiathèque dans la case (=IMAGE) ;
 *  - 🗺 Carte des lieux d'une colonne : les lieux écrits sont placés sans réseau (lieux de la base, puis villes livrées avec l'app) ;
 *  - 🕘 Versions du classeur (la fenêtre commune « Versions », comme le traitement de texte) ;
 *  - 📋 Saisie en formulaire : une ligne par écran, les titres comme étiquettes ;
 *  - 👯 Doublons approchants : lignes presque pareilles (accents, fautes de frappe, même prononciation), fusion et « ↶ Annuler ».
 * Réglages : « genealogie-tableur-v1a » (seuil des doublons, colonnes du formulaire).
 */
(function (root) {
    'use strict';
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const A = () => root.LCNDA_APP, X = () => root.LCNDA_SHEET, UI = () => root.LCNDA_UI || {};
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (...a) => A()?.toast?.(...a);
    const i18n = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const plural = (n, w, p) => (A()?.plural ? A().plural(n, w, p) : `${n} ${n > 1 ? p || w + 's' : w}`);
    const api = (a, q = {}) => A().api(a, q);
    const post = (a, body) => A().api(a, {}, {method: 'POST', body});
    const PREF = 'genealogie-tableur-v1a';
    const prefs = () => { try { const p = JSON.parse(localStorage.getItem(PREF) || '{}'); return p && typeof p === 'object' ? p : {}; } catch (_) { return {}; } };
    const setPref = (k, v) => { try { localStorage.setItem(PREF, JSON.stringify({...prefs(), [k]: v})); } catch (_) {} };

    /* ═════════ 🔒 Protéger une feuille ═════════ */
    const openCache = new WeakMap();
    const openRanges = pr => { let g = openCache.get(pr); if (!g) { g = (pr.open || []).map(r => X().parseRange(r)).filter(Boolean); openCache.set(pr, g); } return g; };
    const isOpen = (sh, r, c) => openRanges(sh.protect).some(g => r >= g.r0 && r <= g.r1 && c >= g.c0 && c <= g.c1);
    let warned = 0;
    const warn = () => { if (Date.now() - warned < 1500) return; warned = Date.now(); toast(i18n('🔒 Cette case est verrouillée : la feuille est protégée (Données → 🔒 Protéger la feuille…).'), 'error'); };
    /** true = interdit (heritage-tableur.js : put, swap, startEdit) */
    ext.sheetGuard = (ed, sh, k, starting = false) => {
        const pr = sh?.protect; if (!pr?.on || ed?._v1aFree) return false;
        if (k == null) { warn(); return true; }
        const p = X().parseAddr(k); if (p && isOpen(sh, p[0], p[1])) return false;
        if (starting || ed?.tx) warn(); return true;
    };
    const sha = async s => { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`lcnda-tableur|${s}`)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); };
    const askPassword = () => new Promise(res => { let v = null; ext.openDialog({eyebrow: i18n('DONNÉES'), title: i18n('🔓 Ôter la protection'), submitLabel: i18n('Ôter la protection'),
        body: `<label>${esc(i18n('Le mot de passe de la feuille'))}<input name="pw" type="password" autocomplete="current-password" required></label>`,
        onOpen: d => d.addEventListener('close', () => res(v)), onSubmit: f => { v = f.elements.pw.value; }}); });
    async function protectDialog(ed) {
        const S = X(), sh = ed.S(), pr = sh.protect;
        if (pr?.on) { // ôter la protection
            if (pr.hash) { const pw = await askPassword(); if (pw == null) return; if (await sha(pw) !== pr.hash) return toast(i18n('Mot de passe incorrect.'), 'error'); }
            ed.begin('Protection'); ed.meta(sh); delete sh.protect; const t = ed.commit(); ed.render(); ed.paintTabs?.(); if (t) ed.undoable(i18n('🔓 Feuille « {name} » déprotégée.', {name: sh.name}), t); return;
        }
        const sel = S.rangeStr(ed.sel);
        ext.openDialog({eyebrow: i18n('DONNÉES'), title: i18n('🔒 Protéger la feuille « {name} »', {name: sh.name}), submitLabel: i18n('Protéger'),
            body: `<p class="muted">${esc(i18n('Toutes les cases deviennent en lecture seule, sauf celles que tu laisses libres (ex. les cases à remplir d’un modèle). Le mot de passe est facultatif : il évite seulement une modification par erreur.'))}</p>
                <label class="ui-toggle"><input type="checkbox" name="sel" checked><i></i>${esc(i18n('Laisser libre la sélection ({range})', {range: sel}))}</label>
                <div class="form-grid"><label>${esc(i18n('Autres plages libres (ex. B2:B40; D2:D40)'))}<input name="more" placeholder="B2:B40; D2:D40"></label>
                <label>${esc(i18n('Mot de passe (facultatif)'))}<input name="pw" type="password" autocomplete="new-password"></label></div>`,
            onSubmit: async f => {
                const open = []; if (f.elements.sel.checked) open.push(sel);
                String(f.elements.more.value || '').split(/[;,\s]+/).filter(Boolean).forEach(r => { const g = S.parseRange(r.toUpperCase()); if (g) open.push(S.rangeStr(g)); });
                const pw = f.elements.pw.value, hash = pw ? await sha(pw) : '';
                ed.begin('Protection'); ed.meta(sh); sh.protect = {on: true, open: [...new Set(open)].slice(0, 200), hash}; const t = ed.commit(); ed.render();
                if (t) ed.undoable(i18n('🔒 Feuille « {name} » protégée.', {name: sh.name}), t);
            }});
    }
    function toggleFree(ed) {
        const S = X(), sh = ed.S(), pr = sh.protect; if (!pr?.on) return toast(i18n('La feuille n’est pas protégée : Données → 🔒 Protéger la feuille…'));
        const g = ed.sel, rs = S.rangeStr(g), was = pr.open || [], inside = was.includes(rs);
        ed.begin('Protection'); ed.meta(sh); sh.protect = {...pr, open: inside ? was.filter(x => x !== rs) : [...was, rs].slice(0, 200)}; const t = ed.commit(); ed.render();
        if (t) ed.undoable(inside ? i18n('🔒 {range} est de nouveau verrouillée.', {range: rs}) : i18n('🔓 {range} reste libre.', {range: rs}), t);
    }

    /* ═════════ 🔗 🖼 Ce qui se dessine dans une case ═════════ */
    ext.sheetCellExtra = (v, w, h, ed, r, c) => {
        const S = X(); let out = null;
        if (S.SLink && v instanceof S.SLink) out = {html: `<span class="xl-link" title="${esc(v.url)}">${esc(v.label)}</span><button type="button" class="xl-link-go" data-xl-go="${esc(v.url)}" title="${esc(i18n('Ouvrir le lien'))}" aria-label="${esc(i18n('Ouvrir le lien'))}">↗</button>`, txt: '', cls: 'has-link'};
        else if (S.SImage && v instanceof S.SImage) out = {html: `<img class="xl-img" src="${esc(v.src)}" alt="${esc(v.alt || window.LCNDA_EXT?.access?.altForSrc?.(v.src) || '')}" style="object-fit:${v.fit === 'cover' ? 'cover' : v.fit === 'fill' ? 'fill' : 'contain'}" loading="lazy" draggable="false">`, txt: '', cls: 'has-img'};
        const sh = ed?.S?.(); if (sh?.protect?.on) { const free = isOpen(sh, r, c); out = out ? {...out, cls: `${out.cls} ${free ? 'xl-free' : 'xl-locked'}`} : {cls: free ? 'xl-free' : 'xl-locked'}; }
        return out;
    };
    const openUrl = u => { if (/^media\//.test(u) || /^(https?:|mailto:)/i.test(u)) { const w = root.open(u, '_blank', 'noopener,noreferrer'); if (w) try { w.opener = null; } catch (_) {} } };
    if (typeof document !== 'undefined') document.addEventListener('pointerdown', e => { const b = e.target.closest?.('[data-xl-go]'); if (!b) return; e.preventDefault(); e.stopPropagation(); openUrl(b.dataset.xlGo); }, true);
    const q = s => `"${String(s ?? '').replace(/"/g, '""')}"`;
    function linkDialog(ed) {
        const S = X(), sh = ed.S(), k = S.addr(...ed.act), raw = sh.cells[k]?.v;
        ext.openDialog({eyebrow: i18n('INSERTION'), title: i18n('🔗 Lien dans la case {cell}', {cell: k}), submitLabel: i18n('Insérer'),
            body: `<div class="form-grid"><label>${esc(i18n('Adresse (https://…, mailto:… ou media/…)'))}<input name="url" required placeholder="https://"></label><label>${esc(i18n('Texte affiché'))}<input name="label" value="${esc(typeof raw === 'string' && !S.isFormula(raw) ? raw : '')}"></label></div>`,
            onSubmit: f => { const u = f.elements.url.value.trim(), l = f.elements.label.value.trim(); if (!/^(https?:\/\/|mailto:|media\/)/i.test(u)) return UI().fail?.(f.elements.url, i18n('L’adresse doit commencer par https://, http://, mailto: ou media/')) ?? false;
                ed.begin('Lien'); ed.put(sh, k, {...(sh.cells[k] || {}), v: `=LIEN_HYPERTEXTE(${q(u)}${l ? ';' + q(l) : ''})`}); ed.commit(); ed.render(); }});
    }
    async function imageInCell(ed) {
        const P = root.LCNDA_PICKER; if (!P?.openMediaPicker) return toast(i18n('La fenêtre des médias n’est pas encore prête. Réessaie dans un instant.'), 'error');
        const it = await P.openMediaPicker({types: ['image'], title: i18n('🖼 Une image dans la case')}); if (!it?.filename) return;
        const S = X(), sh = ed.S(), [r, c] = ed.act, k = S.addr(r, c);
        ed.begin('Image'); ed.put(sh, k, {...(sh.cells[k] || {}), v: `=IMAGE(${q('media/' + it.filename)};${q(it.title || '')})`});
        if (!(sh.rows[String(r + 1)]?.h > 40)) { ed.meta(sh); sh.rows[String(r + 1)] = {...(sh.rows[String(r + 1)] || {}), h: 80}; }
        ed.commit(); ed.render();
    }

    /* ═════════ 🗺 Carte des lieux d'une colonne ═════════ */
    // consultation, base en lecture seule, invité du réseau : fond de carte sans réseau (comme app-recherche-kit.js)
    const noNet = () => document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly') || !!root.LCNDA_GUEST;
    async function mapDialog(ed) {
        const S = X(), sh = ed.S(), c = ed.act[1], g = ed.sortTarget(), header = ed.hasHeader(g), r0 = g.r0 + (header ? 1 : 0);
        const title = header ? S.toStr(ed.calc.val(ed.si, g.r0, c)) : i18n('Colonne {col}', {col: S.colName(c)});
        const counts = new Map(); for (let r = r0; r <= g.r1; r++) { const t = S.toStr(ed.calc.val(ed.si, r, c)).trim(); if (t) counts.set(t, (counts.get(t) || 0) + 1); }
        if (!counts.size) return toast(i18n('Cette colonne est vide : choisis une case dans une colonne de lieux.'), 'error');
        const names = [...counts.keys()].slice(0, 600), found = [];
        try { for (let i = 0; i < names.length; i += 100) { const r = await api('sheet_geocode', {names: names.slice(i, i + 100).join('\n')}); found.push(...(r.items || [])); } }
        catch (e) { return toast(e.message, 'error'); }
        const pts = found.filter(x => x.lat != null && x.lon != null).map(x => ({lat: Number(x.lat), lon: Number(x.lon), label: `${x.name} (${counts.get(x.name)})`, n: counts.get(x.name) > 1 ? String(counts.get(x.name)) : ''}));
        const miss = found.filter(x => x.lat == null).map(x => x.name);
        const mapHtml = ext.miniMap ? ext.miniMap(pts, [], {height: 420, emptyText: i18n('Aucun de ces lieux n’est connu de l’app.'), ...(noNet() ? {bg: 'offline'} : {})}) : `<p>${esc(i18n('La carte n’est pas chargée.'))}</p>`;
        ext.openDialog({eyebrow: i18n('DONNÉES'), title: i18n('🗺 Carte : {what}', {what: title}), wide: true, submitLabel: i18n('Fermer'),
            body: `<p class="muted">${esc(i18n('{n} placés sur la carte. Les lieux sont trouvés sans Internet (ceux de la base, puis les villes livrées avec l’app) ; seul le fond de carte choisi vient d’Internet.', {n: plural(pts.length, 'lieu', 'lieux')}))}</p>${mapHtml}
                ${miss.length ? `<details><summary>${esc(i18n('{n} non trouvés', {n: plural(miss.length, 'lieu', 'lieux')}))}</summary><p data-i18n-off>${esc(miss.join(' · '))}</p></details>` : ''}
                <div class="h-fxl-row" style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px"><button type="button" class="button small secondary" data-xm-col>${esc(i18n('＋ Ajouter les coordonnées dans deux colonnes'))}</button><button type="button" class="button small secondary" data-xm-layout>${esc(i18n('📐 Améliorer dans l’atelier de mise en page'))}</button></div>`,
            onOpen: d => d.addEventListener('click', async e => {
                if (e.target.closest('[data-xm-col]')) { d.close(); const by = new Map(found.map(x => [x.name, x])), cc = (S.usedRange(sh)?.c1 ?? c) + 1;
                    ed.begin('Coordonnées'); if (header) { ed.put(sh, S.addr(g.r0, cc), {v: i18n('Latitude')}); ed.put(sh, S.addr(g.r0, cc + 1), {v: i18n('Longitude')}); }
                    for (let r = r0; r <= g.r1; r++) { const x = by.get(S.toStr(ed.calc.val(ed.si, r, c)).trim()); if (x && x.lat != null) { ed.put(sh, S.addr(r, cc), {v: Number(x.lat)}); ed.put(sh, S.addr(r, cc + 1), {v: Number(x.lon)}); } }
                    const t = ed.commit(); ed.render(); if (t) ed.undoable(i18n('Coordonnées ajoutées en {col}.', {col: S.colName(cc)}), t); }
                if (e.target.closest('[data-xm-layout]')) toLayout(title, pts, miss);
            }), onSubmit: () => {}});
    }
    async function toLayout(title, pts, miss) {
        const K = ext.layoutKit; if (!K?.openEditor) return toast(i18n('L’atelier de mise en page n’est pas disponible ici.'), 'error');
        const d = K.defaults(), th = {titleFont: d.titleFont, bodyFont: d.bodyFont, bodySize: d.bodySize, lead: d.lead, accent: d.accent, paper: d.paper};
        const items = [K.textItem({x: 15, y: 15, w: 180, h: 16, html: `<p data-ps="ps-title">${esc(i18n('🗺 Carte : {what}', {what: title}))}</p>`, name: i18n('Titre')}),
            K.textItem({x: 15, y: 40, w: 180, h: 230, html: pts.map(p => `<p>📍 ${esc(p.label)} — ${p.lat.toFixed(4)}, ${p.lon.toFixed(4)}</p>`).join('') + (miss.length ? `<p><i>${esc(i18n('Non trouvés : {list}', {list: miss.join(', ')}))}</i></p>` : ''), name: i18n('Lieux')})];
        const doc = {type: 'lcnda-mise-en-page', version: 1, title, page: {w: 210, h: 297, facing: false, margin: {t: 10, b: 10, i: 10, o: 10}, columns: 1, gutter: 4, bleed: 3, slug: 0, paper: 'sw-paper', start: 1},
            swatches: K.baseSwatches(th), paraStyles: K.baseStyles(th), charStyles: [], layers: [{id: 'L1', name: i18n('Calque 1'), visible: true, locked: false, color: '#4a7dff'}],
            masters: [{id: 'B', name: 'B', items: []}], pages: [{id: 'p1', master: 'B', items}], uid: 'd' + Date.now().toString(36), fn: {place: 'block', restart: 'none'}, notes: {}, review: {comments: []}};
        await K.openEditor({id: 0, name: String(title).slice(0, 160), doc});
    }

    /* ═════════ 🕘 Versions du classeur ═════════ */
    const wbText = wb => { const S = X(); return (wb.sheets || []).map(sh => { const u = S.usedRange(sh); if (!u) return `# ${sh.name}`; const lines = []; for (let r = 0; r <= Math.min(u.r1, 2000); r++) { const row = []; for (let c = 0; c <= Math.min(u.c1, 60); c++) { const v = S.cellRaw(sh.cells[S.addr(r, c)]); row.push(v == null ? '' : String(v)); } lines.push(row.join('\t').replace(/\t+$/, '')); } return `# ${sh.name}\n${lines.join('\n')}`; }).join('\n\n'); };
    const cellsOf = wb => (wb.sheets || []).reduce((n, sh) => n + Object.keys(sh.cells || {}).length, 0);
    async function saveVersion(ed, label = '') {
        if (!ed.id) { await ed.save(); if (!ed.id) return null; }
        const r = await post('save_workbook_version', {workbook_id: ed.id, label, data: X().compact(ed.wb)}); toast(i18n('🕘 Version gardée : « {name} ».', {name: (r.result || r).label || label}), 'success'); return r.result || r;
    }
    function restoreInto(ed, data) {
        const S = X(), nw = S.normalize(data), map = nw.styles.map(st => S.styleId(ed.wb, st));
        nw.sheets.forEach(sh => { for (const k in sh.cells) { const c = sh.cells[k]; if (c && c.s) c.s = map[c.s] || 0; } });
        ed.begin('Revenir à une version'); ed.wb.sheets = nw.sheets; ed.wb.names = nw.names; ed.si = Math.min(ed.si, nw.sheets.length - 1); const t = ed.commit(); ed.render(); ed.paintTabs?.(); return t;
    }
    async function versionsDialog(ed) {
        if (!ed.id) return toast(i18n('Enregistre d’abord le classeur (💾) : ses versions seront gardées avec lui.'));
        if (!UI().openVersions) return toast(i18n('La fenêtre des versions n’est pas chargée.'), 'error');
        const full = new Map(), get = async id => { if (!full.has(id)) full.set(id, await api('workbook_version', {id})); return full.get(id); };
        return UI().openVersions({title: ed.name || i18n('Classeur'), tool: i18n('Tableur'), kind: 'text',
            list: async () => ((await api('workbook_versions', {workbook_id: ed.id})).items || []).map(v => ({...v, auto: !!v.auto, info: plural(v.cells || 0, 'case remplie', 'cases remplies')})),
            now: () => ({info: plural(cellsOf(ed.wb), 'case remplie', 'cases remplies'), hint: i18n('le classeur à l’écran')}),
            preview: async v => ({text: wbText(v ? X().normalize((await get(v.id)).data) : ed.wb)}),
            keepNow: label => post('save_workbook_version', {workbook_id: ed.id, label, data: X().compact(ed.wb), auto: 1}),
            restore: async v => { const x = await get(v.id), t = restoreInto(ed, x.data); return {undo: () => { if (ed.undoStack[ed.undoStack.length - 1] !== t) throw new Error(i18n('d’autres changements ont suivi : utilise ↶ dans le classeur')); ed.undo(); }, redo: () => ed.redo()}; },
            rename: (v, label) => post('rename_workbook_version', {id: v.id, label}),
            copy: async v => { const x = await get(v.id); const r = await post('save_workbook', {name: `${ed.name} — ${v.label}`.slice(0, 200), kind: 'book', data: x.data}); toast(i18n('Copie enregistrée : « {name} ».', {name: `${ed.name} — ${v.label}`}), 'success'); return r; },
            remove: async v => { const r = await post('delete_workbook_version', {id: v.id}); full.delete(v.id); return {undo: () => post('restore_workbook_version', {version: (r.result || r).version})}; },
            saveNow: () => saveVersion(ed)});
    }

    /* ═════════ 📋 Saisie en formulaire ═════════ */
    function formDialog(ed) {
        const S = X(), sh = ed.S(), g = ed.region();
        // la première ligne sert d’étiquettes quand ce sont des titres (texte, tous différents), même sans mise en forme
        const heads = []; for (let c = g.c0; c <= g.c1; c++) { const cell = sh.cells[S.addr(g.r0, c)]; heads.push(S.isFormula(cell?.v) ? '' : S.toStr(ed.calc.val(ed.si, g.r0, c)).trim()); }
        const textHead = g.r1 > g.r0 && heads.every(h => h && !/^[\d\s.,:/-]+$/.test(h)) && new Set(heads.map(h => S.fold(h))).size === heads.length;
        const header = ed.hasHeader(g) || textHead || g.r1 === g.r0, r0 = g.r0 + (header ? 1 : 0);
        const cols = []; for (let c = g.c0; c <= g.c1; c++) cols.push({c, label: header ? S.toStr(ed.calc.val(ed.si, g.r0, c)) || i18n('Colonne {col}', {col: S.colName(c)}) : i18n('Colonne {col}', {col: S.colName(c)})});
        let row = Math.max(r0, Math.min(Math.max(ed.act[0], r0), Math.max(r0, g.r1))), last = Math.max(r0, g.r1);
        const fieldsHtml = () => cols.map(({c, label}) => { const k = S.addr(row, c), cell = sh.cells[k], f = S.isFormula(cell?.v), locked = ext.sheetGuard && sh.protect?.on && !isOpen(sh, row, c);
            const v = f ? S.formatValue(ed.calc.val(ed.si, row, c), ed.wb.styles[cell?.s] || {}) : ed.editText(cell);
            return `<label>${esc(label)}<input data-xf-c="${c}" value="${esc(v)}"${f || locked ? ` readonly title="${esc(f ? i18n('Calculé par une formule') : i18n('Case verrouillée'))}"` : ''}></label>`; }).join('');
        const d = ext.openDialog({eyebrow: i18n('SAISIE EN FORMULAIRE'), title: i18n('📋 Une ligne par écran'), submitLabel: i18n('Fermer'),
            body: `<p class="muted" data-xf-pos></p><div class="form-grid xl-form" data-xf-fields></div>
                <div class="h-fxl-row" style="display:flex;flex-wrap:wrap;gap:8px;margin-top:12px"><button type="button" class="button small secondary" data-xf="first" aria-label="${esc(i18n('Première ligne'))}">⏮</button><button type="button" class="button small secondary" data-xf="prev">${esc(i18n('◀ Précédente'))}</button><button type="button" class="button small secondary" data-xf="next">${esc(i18n('Suivante ▶'))}</button><button type="button" class="button small secondary" data-xf="last" aria-label="${esc(i18n('Dernière ligne'))}">⏭</button><button type="button" class="button small" data-xf="new">${esc(i18n('＋ Nouvelle ligne'))}</button></div>
                <label style="margin-top:8px">${esc(i18n('Chercher une ligne'))}<input data-xf-find type="search" placeholder="${esc(i18n('un nom, une date…'))}"></label>`,
            onOpen: dl => {
                const paint = () => { dl.querySelector('[data-xf-fields]').innerHTML = fieldsHtml(); dl.querySelector('[data-xf-pos]').textContent = i18n('Ligne {n} sur {total} (ligne {row} de la feuille)', {n: row - r0 + 1, total: last - r0 + 1, row: row + 1}); ed.setSel(row, g.c0, row, g.c1, true); ed.render(); dl.querySelector('[data-xf-c]:not([readonly])')?.focus(); };
                const keep = () => { const ch = []; dl.querySelectorAll('[data-xf-c]:not([readonly])').forEach(inp => { const c = Number(inp.dataset.xfC), k = S.addr(row, c), cell = sh.cells[k]; if (inp.value !== ed.editText(cell)) ch.push([k, cell, inp.value]); });
                    if (!ch.length) return; ed.begin('Formulaire'); ch.forEach(([k, cell, txt]) => { const p = S.parseInput(txt, {fmt: (ed.wb.styles[cell?.s] || {}).fmt}); ed.put(sh, k, p.v == null && !cell?.s && !cell?.note ? null : {...(cell || {}), v: p.v}); }); ed.commit(); };
                dl.addEventListener('click', e => { const b = e.target.closest('[data-xf]'); if (!b) return; keep(); const k = b.dataset.xf;
                    if (k === 'first') row = r0; else if (k === 'last') row = last; else if (k === 'prev') row = Math.max(r0, row - 1); else if (k === 'next') row = Math.min(last, row + 1); else if (k === 'new') { last = Math.max(last, (S.usedRange(sh)?.r1 ?? r0 - 1)) + 1; row = last; }
                    paint(); });
                dl.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('[data-xf-c]')) { e.preventDefault(); keep(); row = Math.min(last, row + 1); paint(); } });
                dl.querySelector('[data-xf-find]').addEventListener('change', e => { const qq = S.fold(e.target.value.trim()); if (!qq) return; keep(); for (let i = 1; i <= last - r0 + 1; i++) { const r = r0 + (row - r0 + i) % (last - r0 + 1); if (cols.some(({c}) => S.fold(S.toStr(ed.calc.val(ed.si, r, c))).includes(qq))) { row = r; return paint(); } } toast(i18n('Rien trouvé.')); });
                dl.addEventListener('close', () => { keep(); ed.render(); });
                paint();
            }, onSubmit: () => {}});
        return d;
    }

    /* ═════════ 👯 Doublons approchants ═════════ */
    const lev = (a, b) => { if (a === b) return 0; const m = a.length, n = b.length; if (!m) return n; if (!n) return m; let prev = Array.from({length: n + 1}, (_, j) => j); for (let i = 1; i <= m; i++) { const cur = [i]; for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = cur; } return prev[n]; };
    /** ressemblance de deux textes, de 0 à 100 : même prononciation = 95 au moins */
    function similar(a, b) {
        const S = X(), x = S.fold(a).replace(/[^a-z0-9]+/g, ' ').trim(), y = S.fold(b).replace(/[^a-z0-9]+/g, ' ').trim();
        if (x === y) return 100; if (!x || !y) return x || y ? 0 : 100;
        let s = 100 * (1 - lev(x, y) / Math.max(x.length, y.length));
        if (S.phonetic && /[a-z]/.test(x) && S.phonetic(x) && S.phonetic(x) === S.phonetic(y)) s = Math.max(s, 95);
        return Math.round(s);
    }
    /** groupes de lignes presque pareilles : rows [[texte…]] (les colonnes choisies), seuil (0-100) → [[index…]] */
    function fuzzyGroups(rows, thr = 85) {
        const n = Math.min(rows.length, 4000), parent = Array.from({length: n}, (_, i) => i), find = i => (parent[i] === i ? i : (parent[i] = find(parent[i])));
        for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
            if (find(i) === find(j)) continue; let s = 0, k = 0;
            for (let c = 0; c < rows[i].length; c++) { const a = rows[i][c], b = rows[j][c]; if (!a && !b) continue; s += similar(a, b); k++; }
            if (k && s / k >= thr) parent[find(j)] = find(i);
        }
        const g = new Map(); for (let i = 0; i < n; i++) { const r = find(i); if (!g.has(r)) g.set(r, []); g.get(r).push(i); }
        return [...g.values()].filter(x => x.length > 1);
    }
    function fuzzyDialog(ed) {
        const S = X(), sh = ed.S(), g = ed.sortTarget(), header = ed.hasHeader(g), r0 = g.r0 + (header ? 1 : 0);
        const cols = []; for (let c = g.c0; c <= g.c1; c++) cols.push([c, header ? S.toStr(ed.calc.val(ed.si, g.r0, c)) : i18n('Colonne {col}', {col: S.colName(c)})]);
        let groups = [], rowsIdx = [];
        const compute = (keep, thr) => { rowsIdx = []; const rows = []; for (let r = r0; r <= g.r1; r++) { rowsIdx.push(r); rows.push(keep.map(c => S.toStr(ed.calc.val(ed.si, r, c)).trim())); } groups = fuzzyGroups(rows, thr).map(gr => gr.map(i => rowsIdx[i])); return groups; };
        const thr0 = Number(prefs().fuzzy) || 85;
        ext.openDialog({eyebrow: i18n('DONNÉES'), title: i18n('👯 Doublons approchants'), wide: true, submitLabel: i18n('Fusionner les groupes cochés'),
            body: `<p class="muted">${esc(i18n('Les lignes presque pareilles (accents, fautes de frappe, même prononciation : « Mazaud » et « Mazeau »). Dans chaque groupe coché, la première ligne garde tout : ses cases vides sont complétées par les autres lignes, qui partent ensuite.'))}</p>
                <div class="xl-cols" style="display:flex;flex-wrap:wrap;gap:8px">${cols.map(([c, l], i) => `<label class="checkbox-line"><input type="checkbox" name="c${c}"${i < 3 ? ' checked' : ''}> ${esc(l)}</label>`).join('')}</div>
                <label>${esc(i18n('Ressemblance au moins'))} <b data-xz-thr>${thr0} %</b><input type="range" name="thr" min="50" max="100" step="1" value="${thr0}"></label>
                <div data-xz-list style="max-height:46vh;overflow:auto"></div>`,
            onOpen: d => {
                const upd = () => { const keep = cols.filter(([c]) => d.querySelector(`[name=c${c}]`).checked).map(([c]) => c), thr = Number(d.querySelector('[name=thr]').value); d.querySelector('[data-xz-thr]').textContent = `${thr} %`; setPref('fuzzy', thr);
                    const gs = keep.length ? compute(keep, thr) : [];
                    d.querySelector('[data-xz-list]').innerHTML = gs.length ? gs.map((gr, i) => `<fieldset style="border:1px solid currentColor;padding:8px;margin:0 0 8px;min-width:0"><legend><label class="checkbox-line"><input type="checkbox" data-xz-g="${i}" checked> ${esc(i18n('Groupe {n} : {what}', {n: i + 1, what: plural(gr.length, 'ligne', 'lignes')}))}</label></legend>${gr.map((r, j) => `<div style="overflow-wrap:anywhere">${j ? '↳' : '★'} <small>${esc(i18n('ligne {n}', {n: r + 1}))}</small> ${esc(keep.map(c => S.toStr(ed.calc.val(ed.si, r, c))).join(' · '))}</div>`).join('')}</fieldset>`).join('') : (UI().notice ? UI().notice('ok', i18n('Aucun doublon approchant.')) : `<p>${esc(i18n('Aucun doublon approchant.'))}</p>`); };
                // le calcul (jusqu’à 4 000 lignes comparées deux à deux) seulement quand le curseur est lâché : pas à chaque pas glissé
                d.addEventListener('input', e => { if (e.target.matches('[name=thr]')) d.querySelector('[data-xz-thr]').textContent = `${e.target.value} %`; });
                d.addEventListener('change', e => { if (e.target.matches('[name=thr], [name^=c]')) upd(); }); upd();
            },
            onSubmit: f => {
                const chosen = groups.filter((_, i) => f.querySelector(`[data-xz-g="${i}"]`)?.checked); if (!chosen.length) return;
                const t = mergeRows(ed, sh, g, chosen);
                if (t) ed.undoable(i18n('{what} fusionnés.', {what: plural(chosen.length, 'groupe', 'groupes')}), t);
            }});
    }
    /** fusion : la première ligne de chaque groupe est complétée, les autres lignes partent (le bas remonte) */
    function mergeRows(ed, sh, g, groups) {
        const S = X(), drop = new Set();
        ed.begin('Doublons approchants');
        groups.forEach(gr => { const keep = gr[0]; for (let c = g.c0; c <= g.c1; c++) { const k = S.addr(keep, c); if (S.cellRaw(sh.cells[k]) != null && S.cellRaw(sh.cells[k]) !== '') continue; const from = gr.slice(1).map(r => sh.cells[S.addr(r, c)]).find(x => S.cellRaw(x) != null && S.cellRaw(x) !== '' && !S.isFormula(x?.v)); if (from) ed.put(sh, k, {...from}); } gr.slice(1).forEach(r => drop.add(r)); });
        const snap = {}; for (let r = g.r0; r <= g.r1; r++) for (let c = g.c0; c <= g.c1; c++) snap[S.addr(r, c)] = sh.cells[S.addr(r, c)] ? {...sh.cells[S.addr(r, c)]} : null;
        let to = g.r0; for (let r = g.r0; r <= g.r1; r++) { if (drop.has(r)) continue; if (to !== r) for (let c = g.c0; c <= g.c1; c++) { let cell = snap[S.addr(r, c)]; if (cell && S.isFormula(cell.v)) cell = {...cell, v: S.shiftFormula(cell.v, to - r, 0)}; ed.put(sh, S.addr(to, c), cell); } to++; }
        for (let r = to; r <= g.r1; r++) for (let c = g.c0; c <= g.c1; c++) ed.put(sh, S.addr(r, c), null);
        const t = ed.commit(); ed.render(); return t;
    }

    (() => { if (typeof document === 'undefined' || document.getElementById('xl-v1a-css')) return; const st = document.createElement('style'); st.id = 'xl-v1a-css'; st.textContent = `
        .xl-c.has-link{gap:4px}.xl-c .xl-link{color:var(--ui-blue,#055dff);text-decoration:underline;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;flex:1 1 auto}
        .xl-c .xl-link-go{flex:0 0 auto;border:1px solid currentColor;background:transparent;color:inherit;font:inherit;font-size:11px;line-height:1;padding:1px 3px;cursor:pointer;border-radius:0}
        .xl-c.has-img{padding:1px}.xl-c .xl-img{width:100%;height:100%;display:block;pointer-events:none}
        .xl-c.xl-locked{cursor:not-allowed}.xl-c.xl-free{box-shadow:inset 0 0 0 1px var(--ui-blue,#055dff)}
        .xl-form{grid-template-columns:repeat(auto-fit,minmax(min(220px,100%),1fr))}`; document.head.appendChild(st); })();

    ext.sheetMenuExtra = ext.sheetMenuExtra || [];
    ext.sheetMenuExtra.push(
        {menu: 'Fichier', cmd: 'v1a:version', label: '🕘 Enregistrer comme nouvelle version'}, {menu: 'Fichier', cmd: 'v1a:versions', label: '🕘 Versions…'},
        {menu: 'Insertion', cmd: 'v1a:link', label: '🔗 Lien dans la case…'}, {menu: 'Insertion', cmd: 'v1a:image', label: '🖼 Image de la médiathèque dans la case…'},
        {menu: 'Données', cmd: 'v1a:protect', label: '🔒 Protéger la feuille… / ôter la protection'}, {menu: 'Données', cmd: 'v1a:free', label: '🔓 Laisser la sélection libre (ou la reverrouiller)'},
        {menu: 'Données', cmd: 'v1a:form', label: '📋 Saisie en formulaire (une ligne par écran)…'}, {menu: 'Données', cmd: 'v1a:fuzzy', label: '👯 Doublons approchants…'},
        {menu: 'Données', cmd: 'v1a:map', label: '🗺 Carte des lieux de la colonne…'});
    ext.sheetCommands = ext.sheetCommands || {};
    ext.sheetCommands.v1a = (ed, arg) => ({protect: () => protectDialog(ed), free: () => toggleFree(ed), link: () => linkDialog(ed), image: () => imageInCell(ed), map: () => mapDialog(ed),
        version: async () => { const label = await A().askText?.({title: i18n('🕘 Nouvelle version'), message: i18n('Son nom (facultatif)'), value: '', okLabel: i18n('Enregistrer')}); if (label == null) return; return saveVersion(ed, label.trim()); },
        versions: () => versionsDialog(ed), form: () => formDialog(ed), fuzzy: () => fuzzyDialog(ed)})[arg]?.();
    ext.sheetV1a = {similar, fuzzyGroups, mergeRows, restoreInto, wbText, isOpen, sha};
})(typeof window !== 'undefined' ? window : globalThis);
