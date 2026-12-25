/* LCNDA — 🧱 La bibliothèque commune des blocs riches, lot 6 (branché sur heritage-blocs-communs.js par add()).
 *  Pour l'enquête ET les fiches : 🔨 Métier en détail (le dictionnaire des métiers anciens, ses sources ↗) · 🥖 Coût de la vie (le pain,
 *  le blé, la journée de salaire une année : INSEE, Allen-Unger, prix de référence, chacun ↗) · 👶 Prénoms à la mode (le fichier des
 *  prénoms installé) · 📈 Population du village (la courbe des recensements, l'année marquée) · 🐎 Voyager à l'époque (à pied, en
 *  diligence, en train) · ✍️ Savoir signer (ses mariages, la part de la base autour, la France) · 🗣 Langue du lieu (la langue régionale
 *  du département, le nom local ; Wikidata à la demande) · 📅 Ce jour-là (le saint, jour chômé ou non, l'année) · 🖼 Images du lieu
 *  (Wikimedia Commons, licence et ↗ ; jamais en consultation) · 🕳 Ce qui manque (les actes qui manquent) · 🗂 Onglets (des blocs
 *  dans un bloc) · ➕ « En savoir plus » replié · ␣ Espace / séparateur · ✂ Saut de page à l'impression · 🎏 Bandeau (image ou couleur,
 *  un titre). 👥 Homonymes : c'est le bloc « Homonymes possibles » de toujours de l'enquête (heritage-enquete-perso.js).
 * Vérifié côté serveur par lib/blocs_communs5.php. Chaque geste : ↶ Annuler. Essais : tests/test-blocs-communs56.js */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m))); // 🌐 app-i18n.js
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const P = () => window.LCNDA_PICKER || {};
    const UI = () => window.LCNDA_UI || {};
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const arr = v => (Array.isArray(v) ? v : []);
    const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
    const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const get = (op, q = {}) => A().api('enquetes_plus', {op, ...q});
    const btn = (attrs, html, cls = 'button small secondary', title = '') => `<button type="button" class="${cls}" ${attrs}${title ? ` title="${esc(title)}" aria-label="${esc(title)}"` : ''}>${html}</button>`;
    const mini = (attrs, html, title) => btn(attrs, html, 'icon-button small', title);
    const empty = (ico, text) => `<p class="empty-line"><span class="empty-line-ico" aria-hidden="true">${ico}</span><span class="empty-line-text">${esc(text)}</span></p>`;
    const tools = (o, html) => (o.ro || o.plain ? '' : `<div class="enq-k-tools">${html}</div>`);
    const pad = n => String(n).padStart(2, '0');
    const ymd = v => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || '').slice(0, 10)) ? String(v).slice(0, 10) : '');
    const lang = () => document.documentElement.lang || 'fr-FR';
    const dateFr = v => { const d = ymd(v); if (!d) return String(v || ''); try { return new Date(d + 'T12:00:00').toLocaleDateString(lang(), {weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'}); } catch (_) { return d; } };
    const nf = (n, d = 0) => Number(n).toLocaleString(lang(), {maximumFractionDigits: d});
    const askText = async (title, label, value = '', multi = false) => { if (A().askText) return A().askText({title, label, value, multiline: multi}); return window.prompt(label, value); };
    const pickOne = async (kind, title) => { const it = P().openPicker ? await P().openPicker({kind, title}) : null; return it && Number(it.id) ? {id: Number(it.id), n: String(it.title || it.name || '').slice(0, 120)} : null; };
    const personBtn = (p, o) => (Number(p?.id) > 0 && !o.plain ? `<button type="button" class="enq-pp table-link" data-enq-pp="${Number(p.id)}">👤 ${esc(p.n || p.name)}</button>` : `👤 ${esc(p?.n || p?.name || '?')}`);
    const srcLink = (H, url, label, o) => (url && /^https?:\/\//i.test(url) ? (H.linkHtml ? H.linkHtml(url, label || T('source'), o.plain) : `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">↗ ${esc(label)}</a>`) : label ? `<small class="muted">(${esc(label)})</small>` : '');
    const mediaSrc = f => `media/${String(f || '').split('/').map(encodeURIComponent).join('/')}`;
    const ctxOf = H => obj(H.ctx?.());
    const kioskOn = () => document.body.classList.contains('is-kiosk');
    const offline = () => kioskOn() || document.documentElement.classList.contains('base-readonly'); // 📴 consultation, appareil invité : rien vers Internet
    const installMsg = (text, o) => `<p class="enq-k-warn enq-k5-install">⚠️ ${esc(text)} ${o.plain ? `<small>${esc(T('(à installer dans Réglages → Données)'))}</small>` : kioskOn() ? '' : btn('data-enq-k6-install', `📦 ${esc(T('Installer depuis Données'))}`)}</p>`;
    const goInstall = () => { const st = A().state; if (!st) return; st.maintenanceTab = 'donnees_installees'; A().persistUiState?.(); A().setModule?.('maintenance'); };
    const yearOf = v => { const y = parseInt(String(v || ''), 10); return y > 0 && y <= 2100 ? y : 0; };
    const wpSearch = q => `https://fr.wikipedia.org/w/index.php?search=${encodeURIComponent(q)}`;

    const KINDS = {trade: ['🔨', 'Métier en détail'], cost: ['🥖', 'Coût de la vie'], names: ['👶', 'Prénoms à la mode'], pop: ['📈', 'Population du village'], travel: ['🐎', 'Voyager à l’époque'],
        sign: ['✍️', 'Savoir signer'], lang: ['🗣', 'Langue du lieu'], thatday: ['📅', 'Ce jour-là'], commons: ['🖼', 'Images du lieu'], missing: ['🕳', 'Ce qui manque : les actes'],
        tabs: ['🗂', 'Onglets'], more: ['➕', 'En savoir plus'], space: ['␣', 'Espace / séparateur'], pbreak: ['✂', 'Saut de page à l’impression'], banner: ['🎏', 'Bandeau']};
    const LIB = [
        ['trade', 'Ce que faisait un métier d’autrefois, et qui l’exerçait dans la base'],
        ['cost', 'Prix et salaires de l’époque : le pain, le blé, une journée de travail — ceux de l’app et les tiens, sourcés'], // 🧾 + les valeurs à soi (heritage-blocs-fiches-3.js)
        ['names', 'Les prénoms les plus donnés une année, dans le département'],
        ['pop', 'La courbe des habitants d’une commune, l’année marquée'],
        ['travel', 'D’un lieu à l’autre : à pied, en diligence, en train, selon l’année'],
        ['sign', 'A-t-il signé son mariage ? Et les autres, autour, à la même époque'],
        ['lang', 'La langue régionale du lieu et son nom dans le parler local'],
        ['thatday', 'Le saint du jour, jour chômé ou non, ce qui se passait cette année-là'],
        ['commons', 'Des cartes postales et vieilles photos du lieu, avec leur licence'],
        ['missing', 'Les actes qui manquent pour une personne et ses ascendants'],
        ['tabs', 'Plusieurs blocs rangés dans des onglets'],
        ['more', 'Un texte replié : « En savoir plus » pour l’ouvrir'],
        ['space', 'Un espace ou un trait entre deux blocs'],
        ['pbreak', 'Une nouvelle page à l’impression'],
        ['banner', 'Une grande bande, ou une couverture pour ouvrir la fiche : titre, sous-titre, image ou couleur'],
    ];
    const BOTH = ['enquete', 'fiche'];
    const HOSTS = Object.fromEntries(Object.keys(KINDS).map(k => [k, BOTH]));
    const GROUP = {trade: 'epoque', cost: 'epoque', names: 'epoque', pop: 'epoque', travel: 'epoque', lang: 'epoque', thatday: 'epoque', commons: 'epoque', sign: 'famille', missing: 'famille', tabs: 'mise', more: 'mise', space: 'mise', pbreak: 'mise', banner: 'mise'};
    const ENQ_GROUP = {trade: 'epoque', cost: 'epoque', names: 'epoque', pop: 'epoque', travel: 'epoque', lang: 'epoque', thatday: 'epoque', commons: 'epoque', sign: 'person', missing: 'person', tabs: 'share', more: 'share', space: 'share', pbreak: 'share', banner: 'share'};
    const NOPART = ['tabs', 'pbreak', 'banner'];
    const WIDE = ['tabs', 'banner', 'space', 'pbreak', 'pop'];
    const NOHEAD = ['space', 'pbreak'];
    function fresh(kind) {
        switch (kind) {
            case 'trade': return {q: ''};
            case 'cost': return {y: 0, city: 'Paris'};
            case 'names': return {y: 0, pl: 0, pn: '', sex: 0};
            case 'pop': return {pl: 0, pn: '', y: 0};
            case 'travel': return {a: {pl: 0, pn: ''}, b: {pl: 0, pn: ''}, y: 0};
            case 'sign': case 'missing': return {p: {id: 0, n: ''}, ...(kind === 'missing' ? {gen: 2} : {})};
            case 'lang': return {pl: 0, pn: '', loc: '', names: []};
            case 'thatday': return {d: '', pl: 0, pn: ''};
            case 'commons': return {pl: 0, pn: '', items: []};
            case 'tabs': return {parts: [], on: ''};
            case 'more': return {sum: T('En savoir plus'), text: ''};
            case 'space': return {h: 32, line: true};
            case 'pbreak': return {};
            case 'banner': return {t: '', sub: '', bg: '#1f4e9c', mid: 0, f: '', al: 'left'};
        }
        return {};
    }
    /** ⭐ Par défaut, modèles sans contenu : les onglets gardent leurs parties (vides), le bandeau sa couleur, l'espace sa hauteur */
    function skeleton(c) {
        const S = ext.blocsCommuns?.skeleton;
        switch (c.kind) {
            case 'tabs': return {parts: arr(c.parts).map(p => ({...(S ? S(p) : {kind: p.kind, title: p.title, icon: p.icon}), id: p.id})), on: ''};
            case 'space': return {h: Number(c.h) || 32, line: c.line !== false};
            case 'banner': return {...fresh('banner'), bg: c.bg || '#1f4e9c', al: c.al || 'left'};
            case 'more': return {...fresh('more'), sum: c.sum || T('En savoir plus')};
            case 'missing': return {...fresh('missing'), gen: Number(c.gen) || 2};
        }
        return fresh(c.kind);
    }

    /* ═════════ ce qui est lu ═════════ */
    const cache = new Map(), pending = new Map();
    const pid = c => Number(obj(c.p).id) || 0;
    let costData = null;
    const costLoad = () => (costData ||= Promise.all([ext.prixEurope?.load ? ext.prixEurope.load().catch(() => null) : null,
        fetch('assets/data/prix-reference.json?v=1', {credentials: 'same-origin'}).then(r => (r.ok ? r.json() : null)).catch(() => null)]).then(([P, R]) => ({P, R})));
    const dayFn = c => async () => {
        const [y] = c.d.split('-').map(Number);
        const [J, E] = await Promise.all([ext.reglesActes?.load ? ext.reglesActes.load('jours').catch(() => null) : null, get('kepoque', {from: y, to: y, pl: Number(c.pl) || 0}).catch(() => null)]);
        return {J, E};
    };
    function needOf(c) {
        switch (c.kind) {
            case 'trade': return String(c.q || '').trim() ? [[`k6trade:${String(c.q).trim().toLowerCase()}`, () => get('k5trade', {q: String(c.q).trim()})]] : [];
            case 'cost': return Number(c.y) ? [['k6cost', costLoad]] : [];
            case 'names': return Number(c.y) ? [[`k6names:${Number(c.y)}:${Number(c.pl) || 0}:${Number(c.sex) || 0}`, () => get('k5names', {y: Number(c.y), pl: Number(c.pl) || 0, sex: Number(c.sex) || 0})]] : [];
            case 'pop': return Number(c.pl) ? [[`k6pop:${Number(c.pl)}`, () => get('k5hist', {pl: Number(c.pl)})]] : [];
            case 'travel': { const a = Number(obj(c.a).pl), b = Number(obj(c.b).pl); return a && b ? [[`k6trip:${a}:${b}:${Number(c.y) || 0}`, () => get('k5trip', {a, b, y: Number(c.y) || 0})]] : []; }
            case 'sign': return pid(c) ? [[`k6sign:${kioskOn() ? 1 : 0}:${pid(c)}`, () => get('k5sign', {pid: pid(c)})]] : [];
            case 'lang': return Number(c.pl) ? [[`k5pl:${Number(c.pl)}`, () => get('k5pl', {pl: Number(c.pl)})]] : [];
            case 'thatday': return ymd(c.d) ? [[`k6day:${c.d}:${Number(c.pl) || 0}`, dayFn(c)]] : [];
            case 'missing': return pid(c) ? [[`k6gaps:${kioskOn() ? 1 : 0}:${pid(c)}:${Number(c.gen) || 2}`, () => get('k5gaps', {pid: pid(c), gen: Number(c.gen) || 2})]] : [];
        }
        return [];
    }
    function load(key, fn) {
        if (cache.has(key)) return Promise.resolve(cache.get(key));
        if (!pending.has(key)) pending.set(key, Promise.resolve().then(fn).then(r => ({ok: true, r}), e => ({ok: false, err: e?.message || String(e)})).then(v => { cache.set(key, v); pending.delete(key); return v; }));
        return pending.get(key);
    }
    const prep = list => Promise.all(arr(list).flatMap(c => [...needOf(c), ...arr(c.parts).flatMap(needOf)]).map(([k, fn]) => load(k, fn)));
    const wait = key => `<p class="muted enq-k-wait" data-enq-k-load="${esc(key)}">⏳ ${esc(T('Chargement…'))}</p>`;
    const failed = v => empty('⚠️', v.err || T('Introuvable.'));
    const loaded = c => { const n = needOf(c)[0]; if (!n) return {none: true}; const v = cache.get(n[0]); return v ? (v.ok ? {r: obj(v.r)} : {err: v}) : {wait: n[0]}; };

    /* ═════════ les réglages : une petite fenêtre faite de champs ═════════ */
    const SET = {
        trade: [['q', 'Le métier (comme écrit dans l’acte)', 'text']],
        cost: [['y', 'L’année', 'year'], ['city', 'La ville des prix (Allen-Unger)', 'city']],
        names: [['y', 'L’année de naissance', 'year'], ['pl', 'Le lieu (pour le département)', 'place'], ['sex', 'Pour qui', 'sex']],
        pop: [['pl', 'La commune', 'place'], ['y', 'L’année à marquer', 'year']],
        travel: [['a', 'Départ', 'placeA'], ['b', 'Arrivée', 'placeB'], ['y', 'L’année du voyage', 'year']],
        sign: [['p', 'La personne', 'person']],
        lang: [['pl', 'Le lieu', 'place'], ['loc', 'Son nom dans le parler local (si tu le connais)', 'text']],
        thatday: [['d', 'Le jour', 'date'], ['pl', 'Le lieu (pour ce qui s’y passait)', 'place']],
        commons: [['pl', 'La commune', 'place']],
        missing: [['p', 'La personne', 'person'], ['gen', 'Combien de générations', 'gen5']],
        more: [['sum', 'Le titre replié', 'text'], ['text', 'Le texte', 'area']],
        space: [['h', 'La hauteur (en points)', 'num'], ['line', 'Un trait au milieu', 'check']],
        banner: [['size', 'Le format', 'size'], ['t', 'Le titre', 'text'], ['sub', 'La ligne dessous', 'text'], ['bg', 'La couleur', 'color'], ['mid', 'Une image de fond (facultatif)', 'image'], ['al', 'Le titre', 'align']],
    };
    const cityList = () => { const P = costCache(); return P ? Object.entries(P.c || {}).filter(([, x]) => x.pays === 'France').map(([k, x]) => [k, x.n]).sort((a, b) => a[1].localeCompare(b[1], 'fr')) : [['Paris', 'Paris']]; };
    const costCache = () => obj(cache.get('k6cost')?.r).P || null;
    function setDialog(H, ref, kind) {
        const c = H.getC(ref); if (!c) return; const f = SET[kind]; if (!f) return;
        const picked = {};
        const pf = (k, label, cur, what) => `<div class="span-2"><span class="pk-lab">${esc(T(label))}</span> <b data-k6-show="${k}">${esc(cur || '—')}</b> ${btn(`data-k6-pick="${what}:${k}"`, `${what === 'place' ? '📍' : '👤'} ${esc(T('Choisir…'))}`)}${what === 'person' && Number(ctxOf(H).personId) ? ` ${btn(`data-k6-me="${k}"`, `👤 ${esc(T('La personne de l’enquête'))}`)}` : ''}</div>`;
        const field = ([k, label, ty]) => {
            const v = c[k];
            switch (ty) {
                case 'date': return `<label>${esc(T(label))}<input name="${k}" type="date" min="1000-01-01" max="2100-12-31" value="${esc(ymd(v))}"></label>`;
                case 'year': return `<label>${esc(T(label))}<input name="${k}" type="number" min="1" max="2100" value="${Number(v) || ''}" placeholder="1850"></label>`;
                case 'num': return `<label>${esc(T(label))}<input name="${k}" type="number" min="8" max="200" value="${Number(v) || 32}"></label>`;
                case 'check': return `<label class="checkbox-line span-2"><input type="checkbox" name="${k}"${v ? ' checked' : ''}> ${esc(T(label))}</label>`;
                case 'text': return `<label class="span-2">${esc(T(label))}<input name="${k}" maxlength="${k === 'sub' ? 200 : 120}" value="${esc(v || '')}"></label>`;
                case 'area': return `<label class="span-2">${esc(T(label))}<textarea name="${k}" rows="6" maxlength="20000">${esc(v || '')}</textarea></label><small class="muted span-2">${esc(T('**gras**, *italique*, « - » pour une liste'))}</small>`;
                case 'place': return pf(k, label, c.pn, 'place');
                case 'placeA': case 'placeB': return pf(k, label, obj(v).pn, 'place');
                case 'person': return pf(k, label, obj(v).n, 'person');
                case 'sex': return `<label>${esc(T(label))}<select name="${k}">${[[0, 'Garçons et filles'], [1, 'Garçons'], [2, 'Filles']].map(([x, n]) => `<option value="${x}"${Number(v || 0) === x ? ' selected' : ''}>${esc(T(n))}</option>`).join('')}</select></label>`;
                case 'gen5': return `<label>${esc(T(label))}<select name="${k}">${[1, 2, 3, 4, 5].map(x => `<option value="${x}"${Number(v || 2) === x ? ' selected' : ''}>${x}</option>`).join('')}</select></label>`;
                case 'city': return `<label>${esc(T(label))}<select name="${k}">${cityList().map(([x, n]) => `<option value="${esc(x)}"${x === v ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></label>`;
                case 'size': return `<label>${esc(T(label))}<select name="${k}"><option value="band"${v !== 'cover' ? ' selected' : ''}>🎏 ${esc(T('Bandeau'))}</option><option value="cover"${v === 'cover' ? ' selected' : ''}>📕 ${esc(T('Couverture (grand titre, pour ouvrir la fiche)'))}</option></select></label>`; // 📕 heritage-blocs-fiches-3.js
                case 'align': return `<label>${esc(T(label))}<select name="${k}"><option value="left"${v !== 'center' ? ' selected' : ''}>${esc(T('À gauche'))}</option><option value="center"${v === 'center' ? ' selected' : ''}>${esc(T('Au milieu'))}</option></select></label>`;
                case 'color': return `<div class="span-2"><span class="pk-lab">${esc(T(label))}</span> <span data-k6-color="${k}"></span></div>`;
                case 'image': return `<div class="span-2"><span class="pk-lab">${esc(T(label))}</span> <b data-k6-show="${k}">${esc(c.f ? String(c.f).split('/').pop() : '—')}</b> ${btn('data-k6-img', `🖼 ${esc(T('Choisir…'))}`)} ${btn('data-k6-noimg', esc(T('Sans image')))}</div>`;
            }
            return '';
        };
        const dlg = H.dialog('enq-k6-set-dlg', T(KINDS[kind][1]).toUpperCase(), `⚙ ${T('Réglages')} — ${c.title || T(KINDS[kind][1])}`, `<div class="form-grid enq-k-form">${f.map(field).join('')}</div>`);
        dlg.querySelectorAll('[data-k6-color]').forEach(slot => { // 🎨 la couleur : la boîte de l'app (jamais le sélecteur du navigateur)
            const k = slot.dataset.k6Color, val = /^#[0-9a-f]{6}$/i.test(String(c[k] || '')) ? c[k] : '#1f4e9c';
            if (UI().colorField) slot.appendChild(UI().colorField({name: k, value: val}));
            else slot.innerHTML = `<input name="${k}" maxlength="7" pattern="#[0-9a-fA-F]{6}" value="${esc(val)}" aria-label="${esc(T('Couleur'))}">`;
        });
        dlg.addEventListener('click', async ev => {
            const b = ev.target.closest('[data-k6-pick], [data-k6-me], [data-k6-img], [data-k6-noimg]'); if (!b) return;
            if (b.dataset.k6Me) { const cx = ctxOf(H); picked[b.dataset.k6Me] = {id: Number(cx.personId), n: String(obj(cx.inv).person_name || T('La personne de l’enquête')).slice(0, 120)}; dlg.querySelector(`[data-k6-show="${b.dataset.k6Me}"]`).textContent = picked[b.dataset.k6Me].n; return; }
            if (b.dataset.k6Img !== undefined) { const pick = P().openMediaPicker || A().openMediaPicker; const it = pick ? await pick({types: ['image'], title: T('Une image de la base')}) : null; if (!it || !Number(it.id)) return; picked.mid = {mid: Number(it.id), f: String(it.filename || '')}; dlg.querySelector('[data-k6-show="mid"]').textContent = it.title || picked.mid.f; return; }
            if (b.dataset.k6Noimg !== undefined) { picked.mid = {mid: 0, f: ''}; dlg.querySelector('[data-k6-show="mid"]').textContent = '—'; return; }
            const [what, k] = b.dataset.k6Pick.split(':'); const it = await pickOne(what, T(what === 'place' ? 'Un lieu de la base' : 'Une personne')); if (!it) return;
            picked[k] = it; dlg.querySelector(`[data-k6-show="${k}"]`).textContent = it.n;
        });
        dlg.querySelector('form').addEventListener('submit', ev => {
            ev.preventDefault(); const fm = ev.target, out = {};
            for (const [k, , ty] of f) {
                const el = fm.elements[k];
                if (ty === 'place') { if (picked[k]) { out.pl = picked[k].id; out.pn = picked[k].n; } continue; }
                if (ty === 'placeA' || ty === 'placeB') { if (picked[k]) out[k] = {pl: picked[k].id, pn: picked[k].n}; continue; }
                if (ty === 'person') { if (picked[k]) out[k] = picked[k]; continue; }
                if (ty === 'image') { if (picked.mid) { out.mid = picked.mid.mid; out.f = picked.mid.f; } continue; }
                if (!el) continue;
                if (ty === 'date') out[k] = ymd(el.value);
                else if (ty === 'year') { const y = String(el.value || '').trim(); if (y && !yearOf(y)) { H.fail(el, T('Une année, par exemple 1850')); return; } out[k] = yearOf(y); }
                else if (ty === 'num') out[k] = Math.max(8, Math.min(200, Number(el.value) || 32));
                else if (ty === 'check') out[k] = !!el.checked;
                else if (ty === 'sex' || ty === 'gen5') out[k] = Number(el.value) || 0;
                else if (ty === 'color') { const v = String(el.value || ''); if (!/^#[0-9a-f]{6}$/i.test(v)) { H.fail(el, T('Une couleur comme #1F4E9C')); return; } out[k] = v; }
                else if (ty === 'area') out[k] = String(el.value || '').slice(0, 20000);
                else out[k] = String(el.value || '').trim().slice(0, k === 'sub' ? 200 : 120);
            }
            dlg.close(); H.saveC(ref, x => { Object.assign(x, out); }, T('« {t} » réglé', {t: c.title || T(KINDS[kind][1])}));
        });
    }
    const setBtn = (label, first) => btn('data-enq-k6-set', `⚙ ${esc(T(label))}`, first ? 'button small' : 'button small secondary');
    const placeLine = (pl, pn, o) => (pn ? (Number(pl) > 0 && !o.plain ? `<button type="button" class="enq-link-btn" data-enq-k-open="place:${Number(pl)}">📍 ${esc(pn)}</button>` : `📍 ${esc(pn)}`) : '');
    function personTools(c, o, H) {
        const cx = ctxOf(H), p = pid(c);
        return tools(o, `${!p && Number(cx.personId) ? btn('data-enq-k6-me', `👤 ${esc(T('La personne de l’enquête'))}`, 'button small') : ''}${setBtn(p ? 'Réglages' : 'Choisir la personne', !p && !Number(cx.personId))}`);
    }

    /* ═════════ 🔨 Métier en détail ═════════ */
    function tradeHtml(c, o, H) {
        const t = tools(o, setBtn(c.q ? 'Un autre métier' : 'Écrire le métier', !c.q));
        const L = loaded(c); if (L.none) return empty('🔨', T('Écris un métier lu dans un acte (ex. tisserand, journalier, sabotier) : ce qu’il faisait.')) + t;
        if (L.wait) return wait(L.wait) + t; if (L.err) return failed(L.err) + t;
        const r = L.r, s = obj(r.source);
        if (!r.found) return `<p class="enq-k-qhead">🔨 <b>${esc(c.q)}</b></p>` + empty('🔨', T('Ce métier n’est pas dans le dictionnaire des métiers anciens de l’app.')) + `<p class="enq-k5-src">${srcLink(H, `https://fr.wiktionary.org/wiki/${encodeURIComponent(String(c.q).toLowerCase())}`, 'Wiktionnaire', o)}</p>` + t;
        const people = arr(r.people);
        return `<p class="enq-k-qhead">🔨 <b>${esc(r.name)}</b>${r.fem ? ` <small class="muted">(${esc(T('au féminin : {f}', {f: r.fem}))})</small>` : ''}${r.domain ? ` <span class="ui-badge">${esc(r.domain)}</span>` : ''}</p>${r.desc ? `<p>${esc(r.desc)}</p>` : ''}${r.art ? `<p>🎨 ${esc(T('C’est encore un métier d’art aujourd’hui ({d}).', {d: r.art.domain || ''}))}</p>` : ''}
            ${people.length ? `<h4 class="enq-k-h4">${esc(T('Dans la base : {n} personne(s)', {n: r.count}))}</h4><ul class="enq-k5-list">${people.map(p => `<li>${personBtn(p, o)}${p.from ? ` <small class="muted">${esc(p.from === p.to || !p.to ? String(p.from) : `${p.from}–${p.to}`)}</small>` : ''}${p.place ? ` <small class="muted">· ${esc(p.place)}</small>` : ''}</li>`).join('')}</ul>` : `<p class="muted"><small>${esc(T('Personne de la base n’exerçait ce métier.'))}</small></p>`}
            <p class="enq-k5-src"><small class="muted">${esc(s.credit || '')}${s.licence ? ` · ${esc(s.licence)}` : ''}</small> ${arr(s.sources).slice(0, 3).map(x => srcLink(H, x[1], String(x[0] || '').split(',')[0].split('(')[0].trim(), o)).join(' ')}</p>${t}`;
    }

    /* ═════════ 🥖 Coût de la vie ═════════ */
    function costHtml(c, o, H) {
        const y = Number(c.y) || 0, mine = ext.blocsFiches3?.costOwn?.(c, o, H) || {html: '', tools: ''}; // 🧾 les prix et salaires à soi, sourcés (heritage-blocs-fiches-3.js)
        const t = tools(o, setBtn(y ? 'L’année et la ville' : 'Choisir l’année', !y && !mine.html) + mine.tools);
        if (!y) return (mine.html || empty('🥖', T('Choisis une année : le prix du pain et du blé, une journée de salaire, à ce moment-là.'))) + t;
        const L = loaded(c); if (L.wait) return mine.html + wait(L.wait) + t; if (L.err) return mine.html + failed(L.err) + t;
        const AF = window.LCNDA_AUTREFOIS, lines = [];
        if (AF?.worth) {
            const one = AF.worth({ok: true, kind: 'plain', value: 1}, y), e = one?.era, unit = e === 'livre' ? T('sous', {ctx: 'sous'}) : e === 'franc' ? T('francs') : e === 'nf' ? T('francs') : '€';
            const per = x => (e === 'livre' ? x * 20 : x); // en sous avant 1795
            if (one?.bread) lines.push(['🥖', `${esc(T('1 kg de pain ordinaire ≈ {p} {u}', {p: nf(per(1 / one.bread), 2), u: unit}))} <small class="muted">${esc(T('(ordre de grandeur, France)'))}</small> ${srcLink(H, AF.SOURCE_URL, 'Insee', o)}`]);
            const sols = A().journalierWageSols ? A().journalierWageSols(Math.min(y, 2001)) : 0;
            if (sols && e !== 'euro') {
                const nat = e === 'livre' ? sols / 20 : e === 'franc' ? sols / 20 : sols / 20 / 100, w = AF.worth({ok: true, kind: 'plain', value: nat}, y);
                lines.push(['🧑‍🌾', `${esc(T('Une journée de journalier ≈ {p} {u}', {p: nf(per(nat), 2), u: unit}))}${one?.bread ? ` · ${esc(T('soit ≈ {k} kg de pain', {k: nf(nat * one.bread, 1)}))}` : ''}${w ? ` · ${esc(AF.euroText(w.euros))} ${esc(T('d’aujourd’hui'))}` : ''} <small class="muted">${esc(T('(manœuvre agricole de province ; Paris nettement plus haut)'))}</small> ${srcLink(H, AF.SOURCE_URL, 'Insee', o)}`]);
            }
        }
        const D = obj(L.r), PE = D.P, core = ext.prixEurope;
        if (PE && core?.priceAt) {
            const city = PE.c?.[c.city] ? c.city : PE.c?.Paris ? 'Paris' : Object.keys(PE.c || {})[0], cn = PE.c?.[city]?.n || city;
            const g = k => core.priceAt(PE, city, k, y), unitOf = k => (PE.goods?.[k]?.u === 'L' ? 'l' : PE.goods?.[k]?.u || 'kg');
            const bits = ['pain', 'ble', 'seigle'].map(k => { const p = g(k); return p ? T('{g} : {v} g d’argent le {u}{y}', {g: T(PE.goods?.[k]?.n || k), v: nf(p.v, 2), u: unitOf(k), y: p.y !== y ? ` (${T('prix de {y}', {y: p.y})})` : ''}) : ''; }).filter(Boolean);
            if (bits.length) lines.push(['⚖️', `${esc(cn)} : ${esc(bits.join(' · '))} ${srcLink(H, PE.url, 'Allen-Unger', o)} <small class="muted">${esc(PE.licence || '')}</small>`]);
        }
        const R = obj(D.R); arr(R.items).filter(i => i.from && i.to && Number(String(i.from).slice(0, 4)) <= y && Number(String(i.to).slice(0, 4)) >= y).slice(0, 3)
            .forEach(i => lines.push(['📜', `${esc(i.text)} <small class="muted">${esc(T('Source : {s}', {s: i.source || ''}))}</small>${i.url ? ` ${srcLink(H, i.url, T('source'), o)}` : ''}`]));
        if (!lines.length) return `<p class="enq-k-qhead">📅 <b>${esc(String(y))}</b></p>` + mine.html + empty('🥖', T('Rien de connu pour cette année.')) + t;
        return `<p class="enq-k-qhead">📅 <b>${esc(String(y))}</b></p>${mine.html}${mine.html ? `<p class="enq-k-h4"><small>${esc(T('Ce que l’app connaît pour {y}', {y}))}</small></p>` : ''}<ul class="enq-k5-lines">${lines.map(([i, h]) => `<li><span aria-hidden="true">${i}</span> ${h}</li>`).join('')}</ul><p class="muted"><small>${esc(T('Des ordres de grandeur : les prix changeaient d’une ville et d’une saison à l’autre.'))}</small></p>${t}`;
    }

    /* ═════════ 👶 Prénoms à la mode ═════════ */
    function namesHtml(c, o, H) {
        const y = Number(c.y) || 0, t = tools(o, setBtn(y ? 'L’année et le lieu' : 'Choisir l’année', !y));
        if (!y) return empty('👶', T('Choisis une année (et un lieu) : les prénoms les plus donnés.')) + t;
        const L = loaded(c); if (L.wait) return wait(L.wait) + t; if (L.err) return failed(L.err) + t;
        const r = L.r; if (r.installed === false) return installMsg(T('Le fichier des prénoms par pays n’est pas installé.'), o) + t;
        if (!arr(r.lists).length) return empty('👶', r.span ? T('Le fichier des prénoms va de {a} à {b} : pas de chiffres pour {y}.', {a: r.span[0], b: r.span[1], y}) : T('Pas de chiffres pour cette année.')) + t;
        const s = obj(r.source);
        return `<p class="enq-k-qhead">📅 <b>${esc(String(r.y))}</b> · ${esc(r.where || '')}</p><div class="enq-k5-cols">${arr(r.lists).map(l => `<div><h4 class="enq-k-h4">${esc(T(l.sex === 2 ? 'Filles' : 'Garçons'))}</h4><ol class="enq-k5-names">${arr(l.rows).map(x => `<li><b>${esc(x.n)}</b> <small class="muted">${esc(nf(x.k))}${l.total ? ` · ${esc(T('{p} ‰', {p: nf(x.k * 1000 / l.total, 1)}))}` : ''}</small></li>`).join('')}</ol></div>`).join('')}</div><p class="enq-k5-src"><small class="muted">${esc(s.mention || s.nom || '')}${s.licence ? ` · ${esc(s.licence)}` : ''}</small> ${srcLink(H, s.url, s.nom || T('source'), o)}</p>${t}`;
    }

    /* ═════════ 📈 Population du village ═════════ */
    function popSvg(series, y) {
        const W = 600, Hh = 220, l = 46, r = 12, tp = 14, b = 28;
        const xs = series.map(s => s[0]), ys = series.map(s => s[1]), x0 = Math.min(...xs, y || Infinity), x1 = Math.max(...xs, y || -Infinity), y1 = Math.max(...ys) * 1.08 || 1;
        const X = v => l + (x1 > x0 ? (v - x0) / (x1 - x0) : 0.5) * (W - l - r), Y = v => tp + (1 - v / y1) * (Hh - tp - b);
        const path = series.map((s, i) => `${i ? 'L' : 'M'}${X(s[0]).toFixed(1)},${Y(s[1]).toFixed(1)}`).join(' ');
        const ticksY = [0, 0.5, 1].map(f => Math.round(y1 / 1.08 * f));
        const ticksX = [...new Set([x0, Math.round((x0 + x1) / 2 / 10) * 10, x1])];
        const near = y ? series.reduce((a, s) => (Math.abs(s[0] - y) < Math.abs(a[0] - y) ? s : a), series[0]) : null;
        return `<svg class="enq-k5-pop" viewBox="0 0 ${W} ${Hh}" role="img" aria-label="${esc(T('Population de {a} à {b}', {a: x0, b: x1}))}">${ticksY.map(v => `<line class="g" x1="${l}" x2="${W - r}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}"/><text x="${l - 4}" y="${(Y(v) + 4).toFixed(1)}" text-anchor="end">${esc(nf(v))}</text>`).join('')}${ticksX.map(v => `<text x="${X(v).toFixed(1)}" y="${Hh - 8}" text-anchor="middle">${v}</text>`).join('')}<path class="c" d="${path}"/>${series.map(s => `<circle cx="${X(s[0]).toFixed(1)}" cy="${Y(s[1]).toFixed(1)}" r="2.5"><title>${s[0]} : ${esc(nf(s[1]))}</title></circle>`).join('')}${y ? `<line class="y" x1="${X(y).toFixed(1)}" x2="${X(y).toFixed(1)}" y1="${tp}" y2="${Hh - b}"/><text class="y" x="${X(y).toFixed(1)}" y="${tp + 10}" text-anchor="${X(y) > W - 90 ? 'end' : 'start'}" dx="${X(y) > W - 90 ? -4 : 4}">${y}${near && Math.abs(near[0] - y) <= 5 ? ` : ${esc(nf(near[1]))}` : ''}</text>` : ''}</svg>`;
    }
    function popHtml(c, o, H) {
        const t = tools(o, setBtn(Number(c.pl) ? 'La commune et l’année' : 'Choisir la commune', !Number(c.pl)));
        const L = loaded(c); if (L.none) return empty('📈', T('Choisis une commune : la courbe de ses habitants, l’année marquée.')) + t;
        if (L.wait) return wait(L.wait) + t; if (L.err) return failed(L.err) + t;
        const r = L.r; if (r.installed === false) return installMsg(T('Les populations des communes (pack « Histoire ») ne sont pas installées.'), o) + t;
        const s = arr(r.series).filter(x => Number(x[1]) > 0), src = obj(r.source);
        const head = `<p class="enq-k-qhead">${placeLine(c.pl, c.pn, o)}${r.commune ? ` <small class="muted">(${esc(T('commune Insee {c}', {c: r.commune.code}))})</small>` : ''}${Number(c.y) ? ` · ${esc(T('année marquée : {y}', {y: c.y}))}` : ''}</p>`;
        if (!s.length) return head + empty('📈', T('Pas de recensement connu pour cette commune (France seulement, depuis 1876).')) + t;
        return `${head}${popSvg(s, Number(c.y) || 0)}<p class="enq-k5-src"><small class="muted">${esc(src.mention || src.nom || '')}${src.licence ? ` · ${esc(src.licence)}` : ''}</small> ${srcLink(H, src.url, 'Insee', o)}</p>${t}`;
    }

    /* ═════════ 🐎 Voyager à l'époque ═════════ */
    const MODES = {walk: ['🚶', 'À pied'], coach: ['🐎', 'En diligence'], train: ['🚂', 'En train']};
    const dur = (h, perDay) => (perDay && h > perDay ? T('≈ {d} jour(s) de route ({h} h, {p} h par jour)', {d: nf(Math.ceil(h / perDay)), h: nf(h, 1), p: perDay}) : T('≈ {h} h', {h: nf(h, 1)}));
    function travelHtml(c, o, H) {
        const a = obj(c.a), b = obj(c.b), t = tools(o, setBtn(Number(a.pl) && Number(b.pl) ? 'Le voyage' : 'Choisir le départ et l’arrivée', !(Number(a.pl) && Number(b.pl))));
        const head = `<p class="enq-k-qhead">${placeLine(a.pl, a.pn, o) || '—'} → ${placeLine(b.pl, b.pn, o) || '—'}${Number(c.y) ? ` · <b>${esc(String(c.y))}</b>` : ''}</p>`;
        const L = loaded(c); if (L.none) return empty('🐎', T('Choisis deux lieux et une année : combien de temps pour aller de l’un à l’autre.')) + t;
        if (L.wait) return head + wait(L.wait) + t; if (L.err) return head + failed(L.err) + t;
        const r = L.r; if (!r.ok) return head + empty('🐎', T(r.why === 'coords' ? 'Un des lieux n’a pas de coordonnées : place-le sur la carte d’abord.' : 'Un des lieux n’est pas dans la base.')) + t;
        if (!r.trip) return head + empty('🐎', T('Moins de 5 km : on y allait à pied.')) + t;
        const tr = r.trip;
        return `${head}<p>${esc(T('{k} km à vol d’oiseau, ≈ {r} km par la route', {k: nf(tr.km), r: nf(tr.road_km)}))}</p><ul class="enq-k5-lines">${arr(tr.modes).map(m => `<li><span aria-hidden="true">${MODES[m.mode]?.[0] || '•'}</span> <b>${esc(T(MODES[m.mode]?.[1] || m.mode))}</b> : ${esc(dur(m.hours, m.per_day))}${m.mode === 'train' && m.from_station ? ` <small class="muted">${esc(T('gares de {a} et {b}', {a: m.from_station.nom, b: m.to_station.nom}))}</small>` : ''}</li>`).join('')}</ul>
            ${r.installed ? '' : `<p class="muted"><small>${esc(T('Le train n’est compté qu’avec les gares du pack « Histoire » (Données).'))}</small> ${o.plain || kioskOn() ? '' : btn('data-enq-k6-install', `📦 ${esc(T('Installer depuis Données'))}`)}</p>`}
            <p class="enq-k5-src"><small class="muted">${esc(T('Vitesses moyennes : 4 km/h à pied, 8 km/h en diligence (1750-1914), le train selon l’époque ; la route ≈ 1,3 × le vol d’oiseau.'))}</small> ${srcLink(H, wpSearch('Diligence (transport)'), 'Wikipédia', o)}</p>${t}`;
    }

    /* ═════════ ✍️ Savoir signer ═════════ */
    function signHtml(c, o, H) {
        const t = personTools(c, o, H);
        const L = loaded(c); if (L.none) return empty('✍️', T('Choisis une personne : a-t-elle signé son acte de mariage ? Et les autres, autour d’elle ?')) + t;
        if (L.wait) return wait(L.wait) + t; if (L.err) return failed(L.err) + t;
        const r = L.r, fr = obj(r.france), src = obj(fr.source), lines = [];
        arr(r.mine).forEach(m => lines.push(`<li>💍 ${esc(T('Mariage {d}', {d: m.date || m.y || ''}))}${m.place ? ` · ${esc(m.place)}` : ''} : <b>${esc(m.signed === null ? T('on ne sait pas (case « a signé » vide)') : m.signed ? T('a signé') : T('n’a pas signé'))}</b></li>`));
        if (!r.has) lines.push(`<li class="muted">${esc(T('La base ne note pas encore qui a signé (case « a signé » des mariages).'))}</li>`);
        else if (!arr(r.mine).length) lines.push(`<li class="is-empty">${window.LCNDA_APP.empty(T('Aucun mariage connu pour cette personne.'))}</li>`);
        const ar = r.around, pct = v => (v && v[1] ? `${Math.round(v[0] * 100 / v[1])} % (${v[0]} / ${v[1]})` : '—');
        if (ar && (ar.h[1] || ar.f[1])) lines.push(`<li>📍 ${esc(T('Dans la base, à {p} à 25 ans près : hommes {h}, femmes {f}', {p: ar.place, h: pct(ar.h), f: pct(ar.f)}))}</li>`);
        const y = arr(r.mine)[0]?.y || 0, row = arr(fr.rows).find(x => y && y >= x.from && y <= x.to) || null;
        if (row) lines.push(`<li>🇫🇷 ${esc(T('En France vers {l} : {h} % des hommes, {f} % des femmes', {l: row.label, h: row.h, f: row.f}))} ${srcLink(H, src.url, 'Maggiolo / Furet et Ozouf', o)}</li>`);
        else if (arr(fr.rows).length) lines.push(`<li>🇫🇷 ${arr(fr.rows).map(x => esc(T('{l} : {h} % / {f} %', {l: x.label, h: x.h, f: x.f}))).join(' · ')} <small class="muted">${esc(T('(hommes / femmes)'))}</small> ${srcLink(H, src.url, 'Maggiolo / Furet et Ozouf', o)}</li>`);
        return `<p class="enq-k-qhead">${personBtn(r.person, o)}</p><ul class="enq-k5-lines">${lines.join('')}</ul>${t}`;
    }

    /* ═════════ 🗣 Langue du lieu ═════════ */
    // la langue régionale traditionnelle de chaque département (France) ; chacune avec sa page ↗
    const OC = 'Occitan', OIL = 'Langues d’oïl';
    const LANGS = {
        '01': [['Francoprovençal (bressan, bugiste)', 'Francoprovençal']], '02': [['Picard', 'Picard (langue)']], '03': [['Bourbonnais (oïl) et occitan auvergnat au sud', 'Bourbonnais (langue)']], '04': [['Occitan provençal et vivaro-alpin', OC]], '05': [['Occitan vivaro-alpin', 'Vivaro-alpin']], '06': [['Occitan provençal (niçois)', 'Niçois']],
        '07': [['Occitan vivaro-alpin', 'Vivaro-alpin']], '08': [['Champenois et wallon (pointe de Givet)', 'Champenois']], '09': [['Occitan languedocien', 'Languedocien']], '10': [['Champenois', 'Champenois']], '11': [['Occitan languedocien', 'Languedocien']], '12': [['Occitan languedocien (rouergat)', 'Languedocien']],
        '13': [['Occitan provençal', 'Provençal']], '14': [['Normand', 'Normand']], '15': [['Occitan auvergnat et languedocien', 'Auvergnat']], '16': [['Poitevin-saintongeais et occitan limousin à l’est', 'Poitevin-saintongeais']], '17': [['Saintongeais', 'Poitevin-saintongeais']], '18': [['Berrichon (oïl)', 'Berrichon']],
        '19': [['Occitan limousin', 'Limousin (dialecte)']], '2A': [[SENS('Corse', 'corsican'), 'Corse (langue)']], '2B': [[SENS('Corse', 'corsican'), 'Corse (langue)']], '20': [[SENS('Corse', 'corsican'), 'Corse (langue)']], '21': [['Bourguignon', 'Bourguignon (langue)']], '22': [['Breton à l’ouest, gallo à l’est', 'Breton']], '23': [['Occitan limousin (marchois au nord)', 'Limousin (dialecte)']],
        '24': [['Occitan limousin et languedocien (périgourdin)', OC]], '25': [['Franc-comtois', 'Franc-comtois']], '26': [['Occitan vivaro-alpin, francoprovençal au nord', 'Vivaro-alpin']], '27': [['Normand', 'Normand']], '28': [['Langue d’oïl (beauceron, percheron)', OIL]], '29': [['Breton', 'Breton']],
        '30': [['Occitan languedocien et provençal', 'Languedocien']], '31': [['Occitan languedocien et gascon', 'Languedocien']], '32': [['Occitan gascon', 'Gascon']], '33': [['Occitan gascon, saintongeais au nord', 'Gascon']], '34': [['Occitan languedocien', 'Languedocien']], '35': [['Gallo', 'Gallo']],
        '36': [['Berrichon (oïl)', 'Berrichon']], '37': [['Tourangeau (oïl)', OIL]], '38': [['Francoprovençal (dauphinois), occitan au sud', 'Francoprovençal']], '39': [['Franc-comtois et francoprovençal', 'Franc-comtois']], '40': [['Occitan gascon', 'Gascon']], '41': [['Langue d’oïl (orléanais, solognot)', OIL]],
        '42': [['Francoprovençal (forézien), occitan au sud', 'Francoprovençal']], '43': [['Occitan auvergnat et vivaro-alpin', 'Auvergnat']], '44': [['Gallo, breton (presqu’île de Guérande)', 'Gallo']], '45': [['Orléanais (oïl)', OIL]], '46': [['Occitan languedocien (quercynois)', 'Languedocien']], '47': [['Occitan gascon et languedocien', 'Gascon']],
        '48': [['Occitan languedocien (gévaudanais)', 'Languedocien']], '49': [['Angevin (oïl)', 'Angevin']], '50': [['Normand (cotentinais)', 'Normand']], '51': [['Champenois', 'Champenois']], '52': [['Champenois et lorrain roman', 'Champenois']], '53': [['Mayennais (oïl)', OIL]],
        '54': [['Lorrain roman', 'Lorrain (langue)']], '55': [['Lorrain roman', 'Lorrain (langue)']], '56': [['Breton à l’ouest, gallo à l’est', 'Breton']], '57': [['Francique lorrain au nord-est, lorrain roman', 'Francique lorrain']], '58': [['Morvandiau et bourguignon', 'Morvandiau']], '59': [['Picard, flamand occidental au nord', 'Flamand occidental']],
        '60': [['Picard', 'Picard (langue)']], '61': [['Normand', 'Normand']], '62': [['Picard (ch’ti)', 'Picard (langue)']], '63': [['Occitan auvergnat', 'Auvergnat']], '64': [['Basque et occitan gascon (béarnais)', 'Basque']], '65': [['Occitan gascon (bigourdan)', 'Gascon']],
        '66': [['Catalan', 'Catalan']], '67': [['Alsacien', 'Alsacien']], '68': [['Alsacien', 'Alsacien']], '69': [['Francoprovençal (lyonnais)', 'Francoprovençal']], '70': [['Franc-comtois', 'Franc-comtois']], '71': [['Bourguignon, bressan (francoprovençal) à l’est', 'Bourguignon (langue)']],
        '72': [['Manceau (oïl)', OIL]], '73': [['Francoprovençal (savoyard)', 'Savoyard (langue)']], '74': [['Francoprovençal (savoyard)', 'Savoyard (langue)']], '75': [['Français d’Île-de-France', 'Français']], '76': [['Normand (cauchois)', 'Normand']], '77': [['Langue d’oïl (briard)', OIL]],
        '78': [['Français d’Île-de-France', 'Français']], '79': [['Poitevin', 'Poitevin-saintongeais']], '80': [['Picard', 'Picard (langue)']], '81': [['Occitan languedocien', 'Languedocien']], '82': [['Occitan languedocien et gascon', 'Languedocien']], '83': [['Occitan provençal', 'Provençal']],
        '84': [['Occitan provençal', 'Provençal']], '85': [['Poitevin (maraîchin)', 'Poitevin-saintongeais']], '86': [['Poitevin', 'Poitevin-saintongeais']], '87': [['Occitan limousin', 'Limousin (dialecte)']], '88': [['Lorrain roman', 'Lorrain (langue)']], '89': [['Bourguignon (oïl)', 'Bourguignon (langue)']],
        '90': [['Franc-comtois', 'Franc-comtois']], '91': [['Français d’Île-de-France', 'Français']], '92': [['Français d’Île-de-France', 'Français']], '93': [['Français d’Île-de-France', 'Français']], '94': [['Français d’Île-de-France', 'Français']], '95': [['Français d’Île-de-France', 'Français']],
        '971': [['Créole guadeloupéen', 'Créole guadeloupéen']], '972': [['Créole martiniquais', 'Créole martiniquais']], '973': [['Créole guyanais', 'Créole guyanais']], '974': [['Créole réunionnais', 'Créole réunionnais']], '976': [['Shimaoré et kibushi', 'Shimaoré']],
    };
    const LANG_KEEP = ['oc', 'br', 'eu', 'ca', 'co', 'gsw', 'als', 'frp', 'pcd', 'nrm', 'wa', 'lb', 'vls', 'pms', 'lij', 'de', 'it', 'es', 'en', 'nl', 'la'];
    const LANG_NAME = {oc: 'occitan', br: 'breton', eu: 'basque', ca: 'catalan', co: 'corse', gsw: 'alémanique', als: 'alsacien', frp: 'francoprovençal', pcd: 'picard', nrm: 'normand', wa: 'wallon', lb: 'luxembourgeois', vls: 'flamand occidental', pms: 'piémontais', lij: 'ligure', de: 'allemand', it: 'italien', es: 'espagnol', en: 'anglais', nl: 'néerlandais', la: 'latin'};
    function langHtml(c, o, H) {
        const t = tools(o, `${setBtn(Number(c.pl) ? 'Le lieu et son nom local' : 'Choisir le lieu', !Number(c.pl))}${Number(c.pl) && !offline() ? btn('data-enq-k6-wd', `🌐 ${esc(T('Son nom dans les langues (Wikidata)'))}`, 'button small secondary', T('Demande à Wikidata (en ligne) : seulement le nom du lieu')) : ''}`);
        const L = loaded(c); if (L.none) return empty('🗣', T('Choisis un lieu : la langue qu’on y parlait, son nom dans le parler local.')) + t;
        if (L.wait) return wait(L.wait) + t; if (L.err) return failed(L.err) + t;
        const p = obj(L.r.place); if (!p.id) return empty('🗣', T('Ce lieu n’est pas dans la base.')) + t;
        const langs = LANGS[String(p.dept || '').toUpperCase()] || [];
        const lines = langs.map(([n, w]) => `<li>🗣 <b>${esc(n)}</b> ${srcLink(H, wpSearch(w), 'Wikipédia', o)}</li>`);
        if (!langs.length) lines.push(`<li class="muted">${esc(T(p.dept ? 'Pas de langue régionale notée pour ce département.' : 'Hors de France, ou département inconnu : pas de langue régionale notée.'))}</li>`);
        if (c.loc) lines.push(`<li>🏷 ${esc(T('Son nom dans le parler local : {n}', {n: c.loc}))} <small class="muted">${esc(T('(noté à la main)'))}</small></li>`);
        const names = arr(c.names);
        return `<p class="enq-k-qhead">${placeLine(p.id, p.name, o)}${p.dept ? ` <small class="muted">(${esc(p.dept)})</small>` : ''}</p><ul class="enq-k5-lines">${lines.join('')}</ul>${names.length ? `<h4 class="enq-k-h4">${esc(T('Son nom dans les langues'))}</h4><ul class="enq-k5-tags">${names.map(x => `<li><b>${esc(x.n)}</b> <small class="muted">${esc(LANG_NAME[x.l] || x.l)}</small></li>`).join('')}</ul><p class="enq-k5-src">${srcLink(H, 'https://www.wikidata.org/', 'Wikidata (CC0)', o)}</p>` : ''}<p class="muted"><small>${esc(T('La langue traditionnelle du département : les parlers changeaient d’un village à l’autre.'))}</small></p>${t}`;
    }

    /* ═════════ 📅 Ce jour-là ═════════ */
    const WD = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'], MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
    const wpDay = (m, d) => `https://fr.wikipedia.org/wiki/${encodeURIComponent(`${d === 1 ? '1er' : d}_${MONTHS[m - 1]}`)}`;
    function thatdayHtml(c, o, H) {
        const t = tools(o, setBtn(ymd(c.d) ? 'Le jour et le lieu' : 'Choisir le jour', !ymd(c.d)));
        if (!ymd(c.d)) return empty('📅', T('Choisis un jour : le saint, jour chômé ou non, ce qui se passait cette année-là.')) + t;
        const [y, m, d] = c.d.split('-').map(Number), head = `<p class="enq-k-qhead">📅 <b>${esc(dateFr(c.d))}</b> ${placeLine(c.pl, c.pn, o)}</p>`;
        const L = loaded(c); if (L.wait) return head + wait(L.wait) + t; if (L.err) return head + failed(L.err) + t;
        const C = ext.lotOCore, lines = [], r = obj(L.r);
        if (C?.republicanText && y >= 1792 && y <= 1806) { const rp = C.republicanText(y, m, d); if (rp) lines.push(['🇫🇷', `${esc(T('Calendrier républicain : {r}', {r: rp}))} ${srcLink(H, 'https://fr.wikipedia.org/wiki/Calendrier_r%C3%A9publicain', 'Wikipédia', o)}`]); }
        const day = obj(obj(r.J).days)[`${pad(m)}-${pad(d)}`];
        if (day) { const s = arr(day.s)[0], dic = arr(day.d)[0]; if (s) lines.push(['✝️', `${esc(T('Saint du jour : {s}', {s: s[0]}))}${arr(day.s).length > 1 ? ` <small class="muted">${esc(T('et {n} autre(s)', {n: arr(day.s).length - 1}))}</small>` : ''} ${srcLink(H, wpDay(m, d), 'Wikipédia', o)}`]); if (dic) lines.push(['💬', `« ${esc(dic[0])} » ${srcLink(H, wpDay(m, d), 'Wikipédia', o)}`]); }
        const ch = C?.chome ? C.chome(y, m, d) : null;
        if (ch) lines.push(['⛪', `${esc(T('Jour chômé ?'))} <b>${esc(ch.off ? (ch.kind === 'dimanche' ? T('Oui : un dimanche.') : ch.kind === 'decadi' ? T('Oui : un décadi (calendrier républicain).') : T('Oui : {f}.', {f: T(ch.name)})) : T('Non : jour ouvrable.'))}</b> ${srcLink(H, ch.rule === 'republicain' ? 'https://fr.wikipedia.org/wiki/Calendrier_r%C3%A9publicain' : ch.rule === 'loi' ? 'https://fr.wikipedia.org/wiki/Jours_f%C3%A9ri%C3%A9s_en_France' : 'https://fr.wikipedia.org/wiki/Solennit%C3%A9', 'Wikipédia', o)}`]);
        arr(obj(r.E).list).slice(0, 4).forEach(e => lines.push([e.local ? '📍' : '🗞', `${esc(e.title)}${e.from !== e.to ? ` <small class="muted">(${e.from}–${e.to})</small>` : ''} ${e.url ? srcLink(H, e.url, e.src || 'Wikipédia', o) : e.src ? `<small class="muted">(${esc(e.src)})</small>` : ''}`]));
        if (!lines.length) return head + empty('📅', T('Rien de connu pour ce jour dans l’app.')) + t;
        return `${head}<ul class="enq-k5-lines">${lines.map(([i, h]) => `<li><span aria-hidden="true">${i}</span> ${h}</li>`).join('')}</ul>${t}`;
    }

    /* ═════════ 🖼 Images du lieu ═════════ */
    function commonsHtml(c, o, H) {
        const items = arr(c.items);
        const t = tools(o, `${setBtn(Number(c.pl) ? 'Une autre commune' : 'Choisir la commune', !Number(c.pl))}${Number(c.pl) && !offline() ? btn('data-enq-k6-cm-find', `🔍 ${esc(T('Chercher sur Wikimedia Commons'))}`, items.length ? 'button small secondary' : 'button small', T('En ligne : seulement le nom de la commune est envoyé')) : ''}`);
        const head = c.pn ? `<p class="enq-k-qhead">${placeLine(c.pl, c.pn, o)}</p>` : '';
        if (!items.length) return head + empty('🖼', T(Number(c.pl) ? 'Aucune image gardée : « 🔍 Chercher sur Wikimedia Commons » (cartes postales, vieilles photos), puis choisis.' : 'Choisis une commune : ses cartes postales et vieilles photos, avec leur licence.')) + t;
        const noPic = offline(); // en consultation : pas d'image demandée à Internet, seulement les liens
        return `${head}<div class="enq-k5-commons">${items.map((x, i) => `<figure>${noPic ? '' : `<img src="${esc(x.th)}" alt="${esc(x.t)}" loading="lazy" referrerpolicy="no-referrer">`}<figcaption><b>${esc(x.t)}</b>${x.y ? ` <small>(${x.y})</small>` : ''}<br><small>${esc(x.au || '')}${x.lic ? ` · ${x.lu ? srcLink(H, x.lu, x.lic, o) : esc(x.lic)}` : ''}</small> ${srcLink(H, x.page, 'Wikimedia Commons', o)}${o.ro || o.plain ? '' : ` ${mini(`data-enq-k6-cm-del="${i}"`, '×', T('Retirer'))}`}</figcaption></figure>`).join('')}</div>${noPic && !o.plain ? `<p class="muted"><small>${esc(T('En consultation, les images d’Internet ne sont pas chargées : leurs liens restent.'))}</small></p>` : ''}${t}`;
    }
    async function commonsFind(H, ref, c) {
        if (offline()) return;
        let r; try { r = await A().api('cplus_images', {place_id: Number(c.pl)}); } catch (error) { return H.toast(error.message, 'error'); }
        if (!r || r.ok === false) return H.toast(r?.message || T('Wikimedia Commons ne répond pas : réessaie plus tard.'), 'error');
        const items = arr(r.items).filter(x => /^https:\/\/upload\.wikimedia\.org\//.test(x.thumb || '') && /^https:\/\/commons\.wikimedia\.org\//.test(x.page || ''));
        if (!items.length) return H.toast(r.message || T('Aucune image ancienne trouvée pour cette commune.'));
        const have = new Set(arr(c.items).map(x => x.page));
        const dlg = H.dialog('enq-k6-cm-dlg', T('IMAGES DU LIEU'), `🖼 ${T('Choisis les images à garder')}`, `<div class="enq-k5-commons is-pick">${items.slice(0, 60).map((x, i) => `<label><input type="checkbox" name="i" value="${i}"${have.has(x.page) ? ' checked disabled' : ''}><img src="${esc(x.thumb)}" alt="" loading="lazy" referrerpolicy="no-referrer"><small>${esc(x.title)}${x.year ? ` (${x.year})` : ''} · ${esc(x.licence)}</small></label>`).join('')}</div><small class="muted">${esc(T('Chaque image garde son auteur et sa licence (Wikimedia Commons).'))}</small>`, {okLabel: T('Garder')});
        dlg.querySelector('form').addEventListener('submit', ev => {
            ev.preventDefault(); const sel = [...ev.target.querySelectorAll('input[name=i]:checked:not([disabled])')].map(x => items[Number(x.value)]).filter(Boolean); dlg.close(); if (!sel.length) return;
            const add = sel.map(x => ({t: String(x.title || '').slice(0, 160), th: x.thumb, page: x.page, lic: String(x.licence || '').slice(0, 80), lu: /^https?:\/\//.test(x.licence_url || '') ? x.licence_url : '', au: String(x.author || '').replace(/<[^>]+>/g, '').slice(0, 160), y: Number(x.year) || 0}));
            H.saveC(ref, z => { z.items = [...arr(z.items), ...add].slice(0, 24); }, T('{n} image(s) gardée(s)', {n: add.length}));
        });
    }

    /* ═════════ 🕳 Ce qui manque ═════════ */
    function missingHtml(c, o, H) {
        const t = personTools(c, o, H);
        const L = loaded(c); if (L.none) return empty('🕳', T('Choisis une personne : les actes qui manquent pour elle et ses ascendants proches.')) + t;
        if (L.wait) return wait(L.wait) + t; if (L.err) return failed(L.err) + t;
        const r = L.r, items = arr(r.items);
        const head = `<p class="enq-k-qhead">${personBtn(r.person, o)} <small class="muted">${esc(T('{n} acte(s) à chercher, sur {g} génération(s)', {n: items.length, g: r.gen}))}</small></p>`;
        if (!items.length) return head + `<p class="enq-k-okline">✅ ${esc(T('Rien ne manque : naissance, mariage et décès sont notés.'))}</p>` + t;
        return `${head}<ul class="enq-k5-list enq-k5-missing">${items.map(x => `<li><b>${esc(x.what)}</b> — ${personBtn(x.who, o)}${x.sosa ? ` <small class="muted">${esc(T('Sosa {n}', {n: x.sosa}))}</small>` : ''}${x.from || x.to ? ` <small class="muted">${esc([x.from, x.to].filter(Boolean).join('–'))}</small>` : ''}${x.place ? ` <small class="muted">· ${esc(x.place)}</small>` : ''}${x.why ? `<br><small>${esc(x.why)}</small>` : ''}</li>`).join('')}</ul><p class="muted"><small>${esc(T('La même liste que « Ce qui manque » des recherches, d’après la base.'))}</small></p>${t}`;
    }

    /* ═════════ 🗂 Onglets ═════════ */
    const tabMem = new Map();
    function tabsHtml(c, o, H, ref) {
        const parts = arr(c.parts), kOf = k => (ext.blocsCommuns?.kindOf ? ext.blocsCommuns.kindOf(k, H.host) : ['🧩', k]);
        const add = o.ro || o.plain ? '' : `<div class="enq-k-tools">${btn('data-enq-k-part-add', `＋ ${esc(T('Un onglet…'))}`, 'button small')}</div>`;
        if (!parts.length) return empty('🗂', T(o.ro ? 'Aucun onglet.' : 'Aucun onglet : « ＋ Un onglet… » (tableau, texte, frise, carte…).')) + add;
        const sec = (p, i, hidden) => { const k = kOf(p.kind), r = `${ref}/${p.id}`;
            const tl = o.ro || o.plain ? '' : `<span class="enq-k-part-tools">${p.kind === 'text' ? `<button type="button" class="icon-action icon-edit" data-enq-ctext="${esc(r)}" title="${esc(T('Écrire ici'))}" aria-label="${esc(T('Écrire ici'))}">✎</button>` : ''}${mini(`data-enq-k-part-ren="${esc(p.id)}"`, '🏷', T('Renommer'))}${i ? mini(`data-enq-k-part-up="${esc(p.id)}"`, '←', T('Plus à gauche')) : ''}${i < parts.length - 1 ? mini(`data-enq-k-part-down="${esc(p.id)}"`, '→', T('Plus à droite')) : ''}${mini(`data-enq-k-part-del="${esc(p.id)}"`, '×', T('Retirer'))}</span>`;
            return `<section class="enq-k-part enq-k5-tabpanel" role="tabpanel" id="${esc(`tp-${r.replace(/[^\w-]/g, '_')}`)}" data-enq-k-part="${esc(p.id)}" data-enq-cbody="${esc(r)}"${hidden ? ' hidden' : ''}><div class="enq-k-part-h"><h4>${esc(p.icon || k[0])} ${esc(p.title || T(k[1]))}</h4>${tl}</div><div class="enq-k-part-b">${H.body(p, o, r)}</div></section>`; };
        if (o.plain) return parts.map((p, i) => sec(p, i, false)).join('');
        const on = parts.some(p => p.id === tabMem.get(ref)) ? tabMem.get(ref) : parts.some(p => p.id === c.on) ? c.on : parts[0].id;
        return `<div class="enq-k5-tabs" role="tablist" aria-label="${esc(c.title || T('Onglets'))}">${parts.map(p => { const k = kOf(p.kind); return `<button type="button" role="tab" aria-selected="${p.id === on}" aria-controls="${esc(`tp-${`${ref}/${p.id}`.replace(/[^\w-]/g, '_')}`)}" data-enq-k6-tab="${esc(p.id)}" tabindex="${p.id === on ? 0 : -1}">${esc(p.icon || k[0])} ${esc(p.title || T(k[1]))}</button>`; }).join('')}</div>${parts.map((p, i) => sec(p, i, p.id !== on)).join('')}${add}`;
    }

    /* ═════════ ＋ En savoir plus · ␣ Espace · ✂ Saut de page · 🎏 Bandeau ═════════ */
    function moreHtml(c, o, H) {
        const t = (window.LCNDA_EXT?.blocsCommuns7?.lockTools || ((oo, cc, h) => tools(oo, h)))(o, c, setBtn(c.text ? 'Modifier' : 'Écrire le texte', !c.text)); // 🔒 texte verrouillé (heritage-blocs-communs7.js)
        if (!String(c.text || '').trim()) return empty('➕', T('Un texte replié : ceux qui veulent en savoir plus l’ouvrent.')) + t;
        const inner = H.rich ? H.rich(c.text, {plain: !!o.plain}) : esc(c.text);
        if (o.plain) return `<div class="enq-k5-more is-print"><p><b>${esc(c.sum || T('En savoir plus'))}</b></p>${inner}</div>`;
        return `<details class="enq-k5-more"><summary>${esc(c.sum || T('En savoir plus'))}</summary><div>${inner}</div></details>${t}`;
    }
    function spaceHtml(c, o) {
        const h = Math.max(8, Math.min(200, Number(c.h) || 32));
        return `<div class="enq-k5-space${c.line !== false ? ' has-line' : ''}" style="height:${h}px" role="separator" aria-hidden="${c.line !== false ? 'false' : 'true'}"></div>${tools(o, setBtn('Hauteur et trait'))}`;
    }
    function pbreakHtml(c, o) {
        if (o.plain) return '<div class="enq-k5-pbreak" style="break-after:page;page-break-after:always"></div>';
        return `<p class="enq-k5-cut" aria-label="${esc(T('Saut de page à l’impression'))}"><span>✂ ${esc(T('Une nouvelle page commence ici à l’impression'))}</span></p>`;
    }
    const inkOn = hex => { const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(String(hex || '')); if (!m) return '#fff'; const [r, g, b] = m.slice(1).map(x => parseInt(x, 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.25 ? '#111' : '#fff'; };
    function bannerHtml(c, o) {
        const bg = /^#[0-9a-f]{6}$/i.test(String(c.bg || '')) ? c.bg : '#1f4e9c', pic = c.f ? mediaSrc(c.f) : '', ink = pic ? '#fff' : inkOn(bg);
        const t = tools(o, setBtn(c.t ? 'Titre, couleur, image' : 'Écrire le titre', !c.t));
        const style = `background-color:${bg};color:${ink};${pic ? `background-image:linear-gradient(rgba(0,0,0,.45),rgba(0,0,0,.45)),url('${pic.replace(/'/g, '%27')}');` : ''}text-align:${c.al === 'center' ? 'center' : 'left'}`;
        return `<div class="enq-k5-banner${pic ? ' has-pic' : ''}${c.size === 'cover' ? ' is-cover' : ''}" style="${esc(style)}"><p class="enq-k5-banner-t">${esc(c.t || (o.plain ? '' : T(c.size === 'cover' ? 'Le titre de la fiche' : 'Le titre du bandeau')))}</p>${c.sub ? `<p class="enq-k5-banner-s">${esc(c.sub)}</p>` : ''}</div>${t}`;
    }

    /* ═════════ les corps ═════════ */
    function body(c, o, H, ref = c.id) {
        switch (c.kind) {
            case 'trade': return tradeHtml(c, o, H);
            case 'cost': return costHtml(c, o, H);
            case 'names': return namesHtml(c, o, H);
            case 'pop': return popHtml(c, o, H);
            case 'travel': return travelHtml(c, o, H);
            case 'sign': return signHtml(c, o, H);
            case 'lang': return langHtml(c, o, H);
            case 'thatday': return thatdayHtml(c, o, H);
            case 'commons': return commonsHtml(c, o, H);
            case 'missing': return missingHtml(c, o, H);
            case 'tabs': return tabsHtml(c, o, H, ref);
            case 'more': return moreHtml(c, o, H);
            case 'space': return spaceHtml(c, o, H);
            case 'pbreak': return pbreakHtml(c, o, H);
            case 'banner': return bannerHtml(c, o, H);
        }
        return '';
    }
    const reportCss = '.enq-k5-cols{display:flex;gap:8mm}.enq-k5-names{margin:2pt 0;padding-left:14pt}.enq-k5-pop{width:100%;max-width:160mm;height:auto}.enq-k5-pop .c{fill:none;stroke:#1f4e9c;stroke-width:2}.enq-k5-pop .g{stroke:#ccc}.enq-k5-pop .y{stroke:#b42318;fill:#b42318;stroke-dasharray:4 3}.enq-k5-pop text{font-size:11px}'
        + '.enq-k5-commons{display:flex;flex-wrap:wrap;gap:4mm}.enq-k5-commons figure{margin:0;width:45mm}.enq-k5-commons img{max-width:100%;max-height:35mm;display:block}.enq-k5-tags{list-style:none;padding:0;display:flex;flex-wrap:wrap;gap:2pt 10pt}'
        + '.enq-k5-space.has-line{border-top:1px solid #999;height:auto!important;margin:4mm 0}.enq-k5-banner{padding:6mm 8mm;border:2px solid #111;background-size:cover;background-position:center;-webkit-print-color-adjust:exact;print-color-adjust:exact}.enq-k5-banner-t{font-size:20pt;font-weight:bold;margin:0}.enq-k5-banner-s{margin:2pt 0 0}.enq-k5-tabpanel{margin:0 0 4mm}';

    /* ═════════ les gestes ═════════ */
    function bind(page, H, K) {
        const {rerender, refOf, ro} = K;
        const cOf = el => { const ref = refOf(el); return ref ? [ref, H.getC(ref)] : ['', null]; };
        for (const k of [...cache.keys()]) if (/^k6(sign|gaps|names|pop):/.test(k)) cache.delete(k); // 🔄 relu à chaque ouverture
        const hydrate = () => page.querySelectorAll('[data-enq-k-load]:not([data-enq-k-busy])').forEach(el => {
            const [ref, c] = cOf(el); if (!c || !KINDS[c.kind]) return; el.dataset.enqKBusy = '1';
            const all = needOf(c), want = all.find(x => x[0] === el.dataset.enqKLoad) || all[0]; if (!want) return;
            load(want[0], want[1]).then(() => rerender(ref));
        });
        hydrate(); page.addEventListener('enq-k-drawn', hydrate);
        page.addEventListener('click', async ev => {
            const t = ev.target.closest('button'); if (!t || !page.contains(t)) return;
            const d = t.dataset;
            if (d.enqK6Tab) { const box = t.closest('[data-enq-cbody]'), ref = box?.dataset.enqCbody; if (!ref) return; tabMem.set(ref, d.enqK6Tab); rerender(ref); page.querySelector(`[data-enq-cbody="${CSS.escape(ref)}"] [data-enq-k6-tab="${CSS.escape(d.enqK6Tab)}"]`)?.focus(); return; }
            const [ref, c] = cOf(t); if (!ref || !c || !KINDS[c.kind]) return;
            if (d.enqK6Install !== undefined) return goInstall();
            if (ro()) return;
            if (d.enqK6Set !== undefined) { if (c.kind === 'cost') await load('k6cost', costLoad); return setDialog(H, ref, c.kind); }
            if (d.enqK6Me !== undefined) { const cx = ctxOf(H); if (!Number(cx.personId)) return; const p = {id: Number(cx.personId), n: String(obj(cx.inv).person_name || '').slice(0, 120)}; return H.saveC(ref, x => { x.p = p; }, T('Personne : {n}', {n: p.n || '#' + p.id})); }
            if (d.enqK6CmFind !== undefined) return commonsFind(H, ref, c);
            if (d.enqK6CmDel !== undefined) { const i = Number(d.enqK6CmDel); return H.saveC(ref, x => { x.items = arr(x.items).filter((_, j) => j !== i); }, T('Image retirée')); }
            if (d.enqK6Wd !== undefined) {
                if (offline()) return; const p = obj(obj(cache.get(`k5pl:${Number(c.pl)}`)?.r).place); if (!p.insee) return H.toast(T('Ce lieu n’a pas de code Insee : Wikidata ne peut pas le retrouver.'), 'error');
                let r; try { r = await A().api('l9b_langues', {insee: p.insee}); } catch (error) { return H.toast(error.message, 'error'); }
                if (!r || r.ok === false) return H.toast(r?.message || T('Wikidata ne répond pas : réessaie plus tard.'), 'error');
                const names = Object.entries(obj(r.labels)).filter(([l]) => LANG_KEEP.includes(l)).map(([l, n]) => ({l, n: String(n).slice(0, 120)})).filter(x => x.n && x.n !== p.name).slice(0, 40);
                if (!names.length) return H.toast(T('Wikidata ne connaît pas d’autre nom pour ce lieu.'));
                return H.saveC(ref, x => { x.names = names; }, T('{n} nom(s) dans d’autres langues', {n: names.length}));
            }
        });
        page.addEventListener('keydown', ev => { // 🗂 les onglets au clavier : ← →
            const t = ev.target.closest?.('[data-enq-k6-tab]'); if (!t || !['ArrowLeft', 'ArrowRight'].includes(ev.key)) return; ev.preventDefault();
            const all = [...t.parentElement.querySelectorAll('[data-enq-k6-tab]')], i = all.indexOf(t), n = all[(i + (ev.key === 'ArrowRight' ? 1 : -1) + all.length) % all.length]; n?.click();
        });
    }

    const X = ext.blocsCommuns;
    if (!X?.add) { console.warn('LCNDA : heritage-blocs-communs.js doit être chargé avant heritage-blocs-communs6.js'); return; }
    X.add({KINDS, HOSTS, GROUP, ENQ_GROUP, LIB, NOPART, WIDE, NOHEAD, fresh, skeleton, body, bind, prep, reportCss});
    ext.blocsCommuns6 = {KINDS, HOSTS, LIB, NOPART, WIDE, NOHEAD, GROUP, ENQ_GROUP, LANGS, fresh, skeleton, body, popSvg, inkOn}; // pour les essais
})();
