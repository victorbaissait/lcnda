/* LCNDA — 🧱 La bibliothèque commune des blocs riches, lot 5 (branché sur heritage-blocs-communs.js par add()).
 *  Pour l'enquête ET les fiches : 🌦 Temps qu'il faisait (les relevés météo installés : Météo d'autrefois) · 🌙 Ciel ce jour-là (lune,
 *  soleil, éclipses : calculés, d'après Jean Meeus) · 🏛 Le lieu à l'époque (GOV : paroisse, territoires, nom de l'époque ; Insee :
 *  l'histoire de la commune ; et ce qu'on note) · 💰 Monnaies et mesures (une somme, une mesure d'un acte → aujourd'hui, avec la source)
 *  · 🗺 Carte ancienne superposée (Cassini, État-major de l'IGN sur la carte d'aujourd'hui, un curseur d'opacité) · 🏡 Foyer à une date
 *  · ⏳ Au même moment (l'âge et le lieu de la famille une année) · 🧺 Inventaire de biens · 📖 Glossaire · 📌 À retenir (posé en haut)
 *  · 🔊 Lecture à voix haute (les voix de l'ordinateur seulement : rien ne part).
 *  Pour les fiches seulement : 🔢 Liste d'ascendance Sosa · ↔ Avant / après (un rideau ; dans l'enquête : « Comparer deux images »)
 *  · 🎞 Visite guidée plein écran · ❔ Quiz.  Pour l'enquête seulement : 🗳 Vote de la famille (sur cet ordinateur, réseau local).
 * Une donnée pas installée : un message clair et « 📦 Installer depuis Données ». En consultation (kiosque, appareil invité) rien
 * n'est demandé à Internet. Vérifié côté serveur par lib/blocs_communs5.php. Chaque geste : ↶ Annuler. Essais : tests/test-blocs-communs56.js */
(() => {
    'use strict';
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
    /** 📴 en consultation ou sur un appareil invité : rien n'est demandé à Internet */
    const offline = () => kioskOn() || document.documentElement.classList.contains('base-readonly');
    /** 📦 une donnée pas installée : le dire, et le chemin pour l'installer (Réglages → 🗂 Données) */
    const installMsg = (text, o) => `<p class="enq-k-warn enq-k5-install">⚠️ ${esc(text)} ${o.plain ? `<small>${esc(T('(à installer dans Réglages → Données)'))}</small>` : kioskOn() ? '' : btn('data-enq-k5-install', `📦 ${esc(T('Installer depuis Données'))}`)}</p>`;
    const goInstall = () => { const st = A().state; if (!st) return; st.maintenanceTab = 'donnees_installees'; A().persistUiState?.(); A().setModule?.('maintenance'); };
    const yearOf = v => { const y = parseInt(String(v || ''), 10); return y > 0 && y <= 2100 ? y : 0; };

    const KINDS = {meteo: ['🌦', 'Temps qu’il faisait'], sky: ['🌙', 'Ciel ce jour-là'], placeold: ['🏛', 'Le lieu à l’époque'], money: ['💰', 'Monnaies et mesures'], oldmap: ['🗺', 'Carte ancienne superposée'],
        house: ['🏡', 'Foyer à une date'], same: ['⏳', 'Au même moment'], sosa: ['🔢', 'Liste d’ascendance Sosa'], goods: ['🧺', 'Inventaire de biens'], gloss: ['📖', 'Glossaire'],
        ba: ['↔', 'Avant / après'], tour: ['🎞', 'Visite guidée plein écran'], quiz: ['❔', 'Quiz'], vote: ['🗳', 'Vote de la famille'], pin: ['📌', 'À retenir'], read: ['🔊', 'Lecture à voix haute']};
    const LIB = [
        ['meteo', 'Le temps d’un jour et d’un lieu, d’après les relevés installés'],
        ['sky', 'La lune, le lever et le coucher du soleil, une éclipse : calculés pour ce jour-là'],
        ['placeold', 'La paroisse, les territoires et le nom du lieu à une année (GOV, Insee)'],
        ['money', 'Une somme ou une mesure d’un acte, en euros, en pain, en mètres — avec la source'],
        ['oldmap', 'La carte de Cassini ou d’État-major sur celle d’aujourd’hui, avec un curseur'],
        ['house', 'Qui vivait sous le même toit une année : recensement, sinon la famille'],
        ['same', 'Une année : l’âge et le lieu des parents, grands-parents, conjoint, enfants'],
        ['sosa', 'Les ancêtres numérotés : 1 la personne, 2 son père, 3 sa mère…'],
        ['goods', 'Les biens d’un inventaire après décès : pièce, objet, quantité, valeur'],
        ['gloss', 'Les mots difficiles et leur sens, avec un lien'],
        ['ba', 'Deux images l’une sur l’autre, un rideau à glisser'],
        ['tour', 'Une galerie d’images avec de longues légendes (leur petite histoire), ou à faire défiler en grand'],
        ['quiz', 'Des questions à choix pour la famille, avec la réponse'],
        ['vote', 'Une question, des choix, les voix de la famille (sur cet ordinateur)'],
        ['pin', 'Une phrase à ne pas oublier, posée en haut de la page'],
        ['read', 'Un texte lu par la voix de l’ordinateur (rien ne part)'],
    ];
    const BOTH = ['enquete', 'fiche'], ENQ = ['enquete'], FICHE = ['fiche'];
    const HOSTS = {meteo: BOTH, sky: BOTH, placeold: BOTH, money: BOTH, oldmap: BOTH, house: BOTH, same: BOTH, sosa: FICHE, goods: BOTH, gloss: BOTH, ba: FICHE, tour: FICHE, quiz: FICHE, vote: ENQ, pin: BOTH, read: BOTH};
    const GROUPS = [['epoque', 'Le lieu et l’époque'], ['famille', 'La famille'], ['raconter', 'Raconter et partager']];
    const GROUP = {meteo: 'epoque', sky: 'epoque', placeold: 'epoque', money: 'epoque', oldmap: 'epoque', house: 'famille', same: 'famille', sosa: 'famille', goods: 'famille', gloss: 'raconter', ba: 'raconter', tour: 'raconter', quiz: 'raconter', vote: 'raconter', pin: 'raconter', read: 'raconter'};
    const ENQ_SECTIONS = [['epoque', 'Le lieu et l’époque'], ['share', 'Raconter et mettre en page']];
    const ENQ_GROUP = {meteo: 'epoque', sky: 'epoque', placeold: 'epoque', money: 'epoque', oldmap: 'epoque', house: 'person', same: 'person', goods: 'person', gloss: 'share', vote: 'share', pin: 'share', read: 'share'};
    const NOPART = ['pin', 'tour', 'vote'];
    const WIDE = ['oldmap', 'ba', 'tour', 'same', 'sosa', 'goods', 'quiz', 'pin'];
    const TOP = ['pin'];
    function fresh(kind) {
        switch (kind) {
            case 'meteo': case 'sky': return {d: '', pl: 0, pn: '', ...(kind === 'sky' ? {t: ''} : {})};
            case 'placeold': return {pl: 0, pn: '', y: 0, own: []};
            case 'money': return {y: 0, reg: 'paris', rows: []};
            case 'oldmap': return {pl: 0, pn: '', lay: 'cassini', op: 70, z: 13};
            case 'house': return {p: {id: 0, n: ''}, y: 0};
            case 'same': return {p: {id: 0, n: ''}, y: 0, gen: 2};
            case 'sosa': return {p: {id: 0, n: ''}, gen: 4};
            case 'goods': return {src: '', y: '', rows: []};
            case 'gloss': return {terms: []};
            case 'ba': return {a: {mid: 0, f: '', l: T('Avant')}, b: {mid: 0, f: '', l: T('Après')}, pos: 50};
            case 'tour': return {steps: []};
            case 'quiz': return {qs: []};
            case 'vote': return {q: '', opts: [], votes: [], closed: false};
            case 'pin': return {text: '', tone: 'info'};
            case 'read': return {text: '', src: 'own', rate: 1, lang: 'fr-FR'};
        }
        return {};
    }
    /** ⭐ Par défaut, modèles sans contenu : les réglages restent (lieu, couche, générations, choix d'un vote, ton), pas ce qu'on a rempli */
    function skeleton(c) {
        switch (c.kind) {
            case 'oldmap': return {...fresh('oldmap'), lay: c.lay || 'cassini', op: Number(c.op) || 70, z: Number(c.z) || 13};
            case 'same': case 'sosa': return {...fresh(c.kind), gen: Number(c.gen) || fresh(c.kind).gen};
            case 'vote': return {...fresh('vote'), q: c.q || '', opts: arr(c.opts).map(x => ({...x}))};
            case 'pin': return {...fresh('pin'), tone: c.tone || 'info'};
            case 'read': return {...fresh('read'), src: c.src || 'own', rate: Number(c.rate) || 1, lang: c.lang || 'fr-FR'};
            case 'money': return {...fresh('money'), reg: c.reg || 'paris'};
        }
        return fresh(c.kind);
    }

    /* ═════════ ce qui est lu ═════════ */
    const cache = new Map(), pending = new Map();
    const pid = c => Number(obj(c.p).id) || 0;
    const meteoFn = c => async () => {
        const p = (await get('k5pl', {pl: Number(c.pl)}))?.place; if (!p) return {p: null};
        if (p.lat == null || p.lon == null) return {p};
        const m = await A().api('meteo_point', {lat: p.lat, lon: p.lon, date: c.d, country: p.country || '', place: p.name || '', detail: '1'});
        return {p, m};
    };
    function needOf(c) {
        switch (c.kind) {
            case 'meteo': return Number(c.pl) && ymd(c.d) ? [[`k5met:${Number(c.pl)}:${c.d}`, meteoFn(c)]] : [];
            case 'sky': case 'oldmap': return Number(c.pl) ? [[`k5pl:${Number(c.pl)}`, () => get('k5pl', {pl: Number(c.pl)})]] : [];
            case 'placeold': return Number(c.pl) ? [[`k5old:${Number(c.pl)}:${Number(c.y) || 0}`, () => get('k5placeold', {pl: Number(c.pl), y: Number(c.y) || 0})]] : [];
            case 'house': return pid(c) ? [[`k5house:${kioskOn() ? 1 : 0}:${pid(c)}:${Number(c.y) || 0}`, () => get('k5house', {pid: pid(c), y: Number(c.y) || 0})]] : [];
            case 'same': return pid(c) ? [[`k5same:${kioskOn() ? 1 : 0}:${pid(c)}:${Number(c.y) || 0}:${Number(c.gen) || 2}`, () => get('k5same', {pid: pid(c), y: Number(c.y) || 0, gen: Number(c.gen) || 2})]] : [];
            case 'sosa': return pid(c) ? [[`k5sosa:${kioskOn() ? 1 : 0}:${pid(c)}:${Number(c.gen) || 4}`, () => get('k5sosa', {pid: pid(c), gen: Number(c.gen) || 4})]] : [];
        }
        return [];
    }
    function load(key, fn) {
        if (cache.has(key)) return Promise.resolve(cache.get(key));
        if (!pending.has(key)) pending.set(key, Promise.resolve().then(fn).then(r => ({ok: true, r: r && r.result !== undefined && !('installed' in r) ? r.result : r}), e => ({ok: false, err: e?.message || String(e)})).then(v => { cache.set(key, v); pending.delete(key); return v; }));
        return pending.get(key);
    }
    const prep = list => Promise.all(arr(list).flatMap(c => [...needOf(c), ...arr(c.parts).flatMap(needOf)]).map(([k, fn]) => load(k, fn)));
    const wait = key => `<p class="muted enq-k-wait" data-enq-k-load="${esc(key)}">⏳ ${esc(T('Chargement…'))}</p>`;
    const failed = v => empty('⚠️', v.err || T('Introuvable.'));
    const loaded = c => { const n = needOf(c)[0]; if (!n) return {none: true}; const v = cache.get(n[0]); return v ? (v.ok ? {r: obj(v.r)} : {err: v}) : {wait: n[0]}; };

    /* ═════════ les réglages d'un bloc : une petite fenêtre faite de champs ═════════ */
    const SET = {
        meteo: [['d', 'Le jour', 'date'], ['pl', 'Le lieu', 'place']],
        sky: [['d', 'Le jour', 'date'], ['t', 'L’heure (facultatif, pour la lune)', 'time'], ['pl', 'Le lieu', 'place']],
        placeold: [['pl', 'Le lieu', 'place'], ['y', 'L’année', 'year']],
        money: [['y', 'L’année de l’acte', 'year'], ['reg', 'Les mesures de quelle région', 'region']],
        oldmap: [['pl', 'Le lieu', 'place'], ['lay', 'La carte ancienne', 'layer']],
        house: [['p', 'La personne', 'person'], ['y', 'L’année', 'year']],
        same: [['p', 'La personne', 'person'], ['y', 'L’année', 'year'], ['gen', 'Combien de générations au-dessus', 'gen3']],
        sosa: [['p', 'La personne (Sosa 1)', 'person'], ['gen', 'Combien de générations', 'gen8']],
        goods: [['src', 'D’où vient l’inventaire (acte, notaire, cote)', 'text'], ['y', 'L’année', 'text']],
        read: [['src', 'Ce qui est lu', 'readsrc'], ['rate', 'La vitesse', 'rate']],
    };
    const LAYERS = [['cassini', 'Carte de Cassini (18e siècle)'], ['cassini_royal', 'Cassini — exemplaire du roi'], ['etatmajor', 'Carte d’État-major (19e siècle)']];
    const regionsList = () => { try { return arr(window.LCNDA_AUTREFOIS?.regions?.()); } catch (_) { return []; } };
    function setDialog(H, ref, kind) {
        const c = H.getC(ref); if (!c) return; const f = SET[kind]; if (!f) return;
        const picked = {};
        const field = ([k, label, ty]) => {
            const v = c[k];
            switch (ty) {
                case 'date': return `<label>${esc(T(label))}<input name="${k}" type="date" min="1000-01-01" max="2100-12-31" value="${esc(ymd(v))}"></label>`;
                case 'time': return `<label>${esc(T(label))}<input name="${k}" maxlength="5" placeholder="22:00" value="${esc(v || '')}"></label>`;
                case 'year': return `<label>${esc(T(label))}<input name="${k}" type="number" min="1" max="2100" value="${Number(v) || ''}" placeholder="1850"></label>`;
                case 'text': return `<label class="span-2">${esc(T(label))}<input name="${k}" maxlength="200" value="${esc(v || '')}"></label>`;
                case 'place': return `<div class="span-2"><span class="pk-lab">${esc(T(label))}</span> <b data-k5-show="${k}">${esc(c.pn || '—')}</b> ${btn(`data-k5-pick="place:${k}"`, `📍 ${esc(T('Choisir…'))}`)}</div>`;
                case 'person': return `<div class="span-2"><span class="pk-lab">${esc(T(label))}</span> <b data-k5-show="${k}">${esc(obj(v).n || '—')}</b> ${btn(`data-k5-pick="person:${k}"`, `👤 ${esc(T('Choisir…'))}`)}${Number(ctxOf(H).personId) ? ` ${btn(`data-k5-me="${k}"`, `👤 ${esc(T('La personne de l’enquête'))}`)}` : ''}</div>`;
                case 'layer': return `<label class="span-2">${esc(T(label))}<select name="${k}">${LAYERS.map(([x, n]) => `<option value="${x}"${x === v ? ' selected' : ''}>${esc(T(n))}</option>`).join('')}</select></label>`;
                case 'region': { const R = regionsList(); return R.length ? `<label class="span-2">${esc(T(label))}<select name="${k}">${R.map(r => `<option value="${esc(r.id)}"${r.id === v ? ' selected' : ''}>${esc(r.label)}</option>`).join('')}</select></label>` : ''; }
                case 'gen3': case 'gen8': { const n = ty === 'gen3' ? 3 : 8; return `<label>${esc(T(label))}<select name="${k}">${[...Array(n)].map((_, i) => `<option value="${i + 1}"${Number(v) === i + 1 ? ' selected' : ''}>${i + 1}</option>`).join('')}</select></label>`; }
                case 'readsrc': return `<label class="span-2">${esc(T(label))}<select name="${k}"><option value="own"${v !== 'page' ? ' selected' : ''}>${esc(T('Mon texte'))}</option><option value="page"${v === 'page' ? ' selected' : ''}>${esc(T('Le texte de la page'))}</option></select></label>`;
                case 'rate': return `<label>${esc(T(label))}<select name="${k}">${[[0.75, 'Lente'], [1, 'Normale'], [1.25, 'Rapide']].map(([x, n]) => `<option value="${x}"${Number(v || 1) === x ? ' selected' : ''}>${esc(T(n))}</option>`).join('')}</select></label>`;
            }
            return '';
        };
        const dlg = H.dialog('enq-k5-set-dlg', T(KINDS[kind][1]).toUpperCase(), `⚙ ${T('Réglages')} — ${c.title || T(KINDS[kind][1])}`, `<div class="form-grid enq-k-form">${f.map(field).join('')}</div>`);
        dlg.addEventListener('click', async ev => {
            const b = ev.target.closest('[data-k5-pick], [data-k5-me]'); if (!b) return;
            if (b.dataset.k5Me) { const cx = ctxOf(H); picked[b.dataset.k5Me] = {id: Number(cx.personId), n: String(obj(cx.inv).person_name || T('La personne de l’enquête')).slice(0, 120)}; dlg.querySelector(`[data-k5-show="${b.dataset.k5Me}"]`).textContent = picked[b.dataset.k5Me].n; return; }
            const [what, k] = b.dataset.k5Pick.split(':'); const it = await pickOne(what, T(what === 'place' ? 'Un lieu de la base' : 'Une personne')); if (!it) return;
            picked[k] = it; dlg.querySelector(`[data-k5-show="${k}"]`).textContent = it.n;
        });
        dlg.querySelector('form').addEventListener('submit', ev => {
            ev.preventDefault(); const fm = ev.target, out = {};
            for (const [k, , ty] of f) {
                const el = fm.elements[k];
                if (ty === 'place') { if (picked[k]) { out.pl = picked[k].id; out.pn = picked[k].n; } continue; }
                if (ty === 'person') { if (picked[k]) out[k] = picked[k]; continue; }
                if (!el) continue;
                if (ty === 'date') out[k] = ymd(el.value);
                else if (ty === 'time') { const t = el.value.trim(); if (t && !/^\d{1,2}[:h]\d{2}$/.test(t)) { H.fail(el, T('Une heure comme 22:00')); return; } out[k] = t; }
                else if (ty === 'year') { const y = el.value.trim(); if (y && !yearOf(y)) { H.fail(el, T('Une année, par exemple 1850')); return; } out[k] = yearOf(y); }
                else if (ty === 'gen3' || ty === 'gen8') out[k] = Number(el.value) || 1;
                else if (ty === 'rate') out[k] = Number(el.value) || 1;
                else out[k] = String(el.value || '').trim().slice(0, 200);
            }
            dlg.close(); H.saveC(ref, x => { Object.assign(x, out); }, T('« {t} » réglé', {t: c.title || T(KINDS[kind][1])}));
        });
    }
    const setBtn = (o, label, first) => btn('data-enq-k5-set', `⚙ ${esc(T(label))}`, first ? 'button small' : 'button small secondary');
    const placeLine = (c, o) => (c.pn ? `${Number(c.pl) > 0 && !o.plain ? `<button type="button" class="enq-link-btn" data-enq-k-open="place:${Number(c.pl)}">📍 ${esc(c.pn)}</button>` : `📍 ${esc(c.pn)}`}` : '');

    /* ═════════ 🌦 Temps qu'il faisait ═════════ */
    function meteoHtml(c, o, H) {
        const t = tools(o, setBtn(o, Number(c.pl) && ymd(c.d) ? 'Le jour et le lieu' : 'Choisir le jour et le lieu', !(Number(c.pl) && ymd(c.d))));
        const head = c.d || c.pn ? `<p class="enq-k-qhead">${c.d ? `📅 <b>${esc(dateFr(c.d))}</b>` : ''} ${placeLine(c, o)}</p>` : '';
        const L = loaded(c); if (L.none) return head + empty('🌦', T('Choisis un jour et un lieu : le temps qu’il faisait, d’après les relevés installés.')) + t;
        if (L.wait) return head + wait(L.wait) + t; if (L.err) return head + failed(L.err) + t;
        const r = L.r; if (!r.p) return head + empty('🌦', T('Ce lieu n’est pas dans la base.')) + t;
        if (!r.m) return head + empty('🌦', T('Ce lieu n’a pas de coordonnées : place-le sur la carte d’abord.')) + t;
        if (r.m.installed === false) return head + installMsg(T('Les relevés météo d’autrefois ne sont pas installés.'), o) + t;
        const day = obj(r.m.result); if (!day.ok) return head + empty('🌦', T('Pas de relevé pour ce jour près de ce lieu.')) + t;
        const lk = ext.meteo?.look ? ext.meteo.look(day) : null, dd = obj(day.day);
        const temp = [dd.tn != null ? T('{t} °C au plus froid', {t: dd.tn}) : '', dd.tx != null ? T('{t} °C au plus chaud', {t: dd.tx}) : ''].filter(Boolean).join(' · ');
        const src = arr(day.sources).filter(s => s && s.url).slice(0, 3).map(s => srcLink(H, s.url, s.name || s.label || s.title || T('source'), o)).join(' ');
        return `${head}<p class="enq-k5-big">${lk ? `<span aria-hidden="true">${esc(lk.icon)}</span> <b>${esc(T(lk.title))}</b>` : ''}</p>${temp ? `<p>🌡 ${esc(temp)}</p>` : ''}${day.station ? `<p class="muted"><small>${esc(T('Relevé de la station {n}, à {k} km', {n: day.station.name, k: Math.round(Number(day.station.km) || 0)}))}</small></p>` : ''}<p class="enq-k5-src">${src || `<small class="muted">${esc(T('Météo d’autrefois (relevés installés)'))}</small>`}</p>${t}`;
    }

    /* ═════════ 🌙 Ciel ce jour-là ═════════ */
    const MEEUS = 'https://fr.wikipedia.org/wiki/Jean_Meeus';
    const clockOf = (jd, tz) => { const f = (((jd + 0.5 + tz / 24) % 1) + 1) % 1, m = Math.round(f * 1440) % 1440; return `${pad(Math.floor(m / 60))} h ${pad(m % 60)}`; };
    function skyHtml(c, o, H) {
        const t = tools(o, setBtn(o, ymd(c.d) ? 'Le jour et le lieu' : 'Choisir le jour et le lieu', !ymd(c.d)));
        const head = c.d || c.pn ? `<p class="enq-k-qhead">${c.d ? `📅 <b>${esc(dateFr(c.d))}</b>` : ''} ${placeLine(c, o)}</p>` : '';
        if (!ymd(c.d)) return empty('🌙', T('Choisis un jour (et un lieu) : la lune, le soleil, une éclipse, calculés.')) + t;
        const X = window.LCNDA_LUNE; if (!X?.phase) return head + empty('🌙', T('Le calcul de la lune n’est pas chargé.')) + t;
        const [y, m, d] = c.d.split('-').map(Number);
        let place = null;
        if (Number(c.pl)) { const L = loaded(c); if (L.wait) return head + wait(L.wait) + t; if (L.err) return head + failed(L.err) + t; const p = obj(L.r?.place); if (p.lat != null && p.lon != null) place = {lat: Number(p.lat), lon: Number(p.lon), name: p.name, country: p.country || 'France'}; }
        const lines = [];
        try {
            if (place && ext.lune?.dayInfo) {
                const info = ext.lune.dayInfo({y, m, d}, place, c.t || ''), tz = X.legalOffset(X.jd(y, m, d, 12), place.lat, place.lon, place.country).h;
                lines.push(['🌙', `${esc(ext.lune.phaseText(info.ph))} · ${esc(T('{n} % éclairée', {n: Math.round(info.ph.illumination)}))}`]);
                lines.push(['☀️', esc([info.sun.rise ? T('lever du soleil {h}', {h: clockOf(info.sun.rise, tz)}) : '', info.sun.set ? T('coucher {h}', {h: clockOf(info.sun.set, tz)}) : ''].filter(Boolean).join(' · ') || T('pas de lever ni de coucher ce jour-là'))]);
                if (info.moon.rise || info.moon.set) lines.push(['🌕', esc([info.moon.rise ? T('lever de la lune {h}', {h: clockOf(info.moon.rise, tz)}) : '', info.moon.set ? T('coucher {h}', {h: clockOf(info.moon.set, tz)}) : ''].filter(Boolean).join(' · '))]);
                arr(info.ecl).forEach(x => { const s = ext.lune.seenText(x.e, x.r, place); lines.push(['🌘', `<b>${esc(s.label)}</b> : ${esc(s.short)}${x.dd ? ` <small class="muted">(${esc(T('{n} jour(s) d’écart', {n: x.dd}))})</small>` : ''}`]); });
            } else {
                const ph = X.phase(X.jd(y, m, d, 22));
                lines.push(['🌙', `${esc(ext.lune?.phaseText ? ext.lune.phaseText(ph) : '')} · ${esc(T('{n} % éclairée', {n: Math.round(ph.illumination)}))}`]);
                if (!place) lines.push(['📍', esc(T(Number(c.pl) ? 'Ce lieu n’a pas de coordonnées : le soleil et les éclipses ne sont pas calculés.' : 'Choisis aussi le lieu : le soleil et les éclipses vus de là.'))]);
            }
        } catch (error) { return head + failed({err: error.message}) + t; }
        return `${head}<ul class="enq-k5-lines">${lines.map(([i, h]) => `<li><span aria-hidden="true">${i}</span> ${h}</li>`).join('')}</ul><p class="enq-k5-src"><small class="muted">${esc(T('Calculé d’après Jean Meeus, à quelques minutes près.'))}</small> ${srcLink(H, MEEUS, 'Jean Meeus (Wikipédia)', o)}</p>${t}`;
    }

    /* ═════════ 🏛 Le lieu à l'époque ═════════ */
    function placeoldHtml(c, o, H) {
        const own = arr(c.own);
        const t = tools(o, `${setBtn(o, Number(c.pl) ? 'Le lieu et l’année' : 'Choisir le lieu et l’année', !Number(c.pl))}${btn('data-enq-k5-po-add', `＋ ${esc(T('Une ligne à moi'))}`)}`);
        const ownHtml = own.length ? `<dl class="enq-kv enq-k5-own">${own.map(x => `<dt>${esc(x.n)}</dt><dd>${esc(x.v)}${o.ro || o.plain ? '' : ` ${mini(`data-enq-k5-po-del="${esc(x.id)}"`, '×', T('Retirer'))}`}</dd>`).join('')}</dl>` : '';
        const L = loaded(c); if (L.none) return empty('🏛', T('Choisis un lieu et une année : sa paroisse, ses territoires, son nom d’alors.')) + ownHtml + t;
        if (L.wait) return wait(L.wait) + ownHtml + t; if (L.err) return failed(L.err) + ownHtml + t;
        const r = L.r; if (!r.place) return empty('🏛', T('Ce lieu n’est pas dans la base.')) + ownHtml + t;
        const g = obj(r.gov), cog = obj(r.cog), parts = [];
        parts.push(`<p class="enq-k-qhead">${placeLine({pl: r.place.id, pn: r.place.name}, o)}${Number(c.y) ? ` · <b>${esc(String(c.y))}</b>` : ''}</p>`);
        if (!g.installed) parts.push(installMsg(T('Le répertoire GOV (paroisses, territoires d’autrefois) n’est pas installé.'), o));
        else if (!g.found) parts.push(empty('🏛', T('Ce lieu n’est pas reconnu dans GOV.')));
        else {
            const nm = g.name && g.name !== g.name_today ? `<p>🏷 ${esc(T('Son nom en {y} : {n}', {y: g.year || '?', n: g.name}))}</p>` : '';
            parts.push(`${nm}${g.type ? `<p>🏛 ${esc(g.type)}</p>` : ''}${g.sentence ? `<p>${esc(g.sentence)}</p>` : ''}${arr(g.church).length ? `<p>⛪ ${esc(T('Paroisse et Église'))} : ${arr(g.church).map(x => esc(`${x.type ? x.type + ' ' : ''}${x.name}`)).join(' › ')}</p>` : ''}${arr(g.admin).length ? `<p>🗺 ${esc(T('Territoires'))} : ${arr(g.admin).map(x => esc(`${x.name}${x.type ? ` (${x.type})` : ''}`)).join(' › ')}</p>` : ''}<p class="enq-k5-src">${srcLink(H, g.url, 'GOV (genealogy.net)', o)}</p>`);
        }
        if (cog.installed && cog.found) {
            const names = arr(cog.names).filter(n => n.name).map(n => `${esc(n.name)} <small class="muted">${esc([n.from, n.to].filter(Boolean).join(' → '))}</small>`).join(' · ');
            parts.push(`<h4 class="enq-k-h4">${esc(T('La commune (Insee)'))}</h4>${names ? `<p>${names}</p>` : ''}${arr(cog.events).length ? `<ul class="enq-k5-list">${arr(cog.events).map(e => `<li><b>${esc(e.date)}</b> ${esc(e.label)} : ${esc(e.av)} → ${esc(e.ap)}</li>`).join('')}</ul>` : ''}<p class="enq-k5-src">${srcLink(H, obj(cog.source).url, 'Insee, Code officiel géographique', o)}</p>`);
        } else if (!cog.installed && (!r.place.country || /^(france|fr)$/i.test(r.place.country))) parts.push(`<p class="muted"><small>${esc(T('L’histoire Insee des communes (fusions, anciens noms) n’est pas installée.'))}</small></p>`);
        return parts.join('') + ownHtml + t;
    }

    /* ═════════ 💰 Monnaies et mesures ═════════ */
    function moneyRow(q, y, reg, H, o) {
        const AF = window.LCNDA_AUTREFOIS; if (!AF) return {err: T('Le convertisseur n’est pas chargé.')};
        const s = AF.readSum(q);
        if (s && s.ok) {
            if (!y) return {err: T('Choisis l’année de l’acte (⚙️ Réglages).')};
            const w = AF.worth(s, y, {wageSols: A().journalierWageSols}); if (!w) return {err: T('Pas de conversion possible.')};
            const bits = [`<b>${esc(AF.euroText(w.euros))}</b> ${esc(T('d’aujourd’hui'))}`, w.bread ? esc(T('≈ {n} kg de pain', {n: nf(w.bread, w.bread < 10 ? 1 : 0)})) : '', w.days ? esc(T('≈ {n} journées de journalier', {n: nf(w.days, w.days < 10 ? 1 : 0)})) : ''].filter(Boolean);
            return {html: `${esc(s.label)} <small class="muted">(${esc(w.nativeText)})</small> → ${bits.join(' · ')}${w.warn.length ? `<br><small class="enq-k5-warnline">⚠️ ${esc(w.warn.join(' ; '))}</small>` : ''} ${srcLink(H, AF.SOURCE_URL, 'Insee', o)}`};
        }
        const m = AF.readMeasure ? AF.readMeasure(q, reg || 'paris') : null;
        if (m && m.ok) return {html: `${esc(m.label)} → <b>${esc(m.metric)}</b>${m.approx ? ` <small class="muted">${esc(T('(environ)'))}</small>` : ''} <small class="muted">${esc(m.region || '')}</small> ${m.url ? srcLink(H, m.url, m.src || T('source'), o) : m.src ? `<small class="muted">(${esc(m.src)})</small>` : ''}`};
        return {err: (s && s.text) || (m && m.text) || T('Je ne comprends pas.')};
    }
    function moneyHtml(c, o, H) {
        const rows = arr(c.rows), y = Number(c.y) || 0;
        const form = o.ro || o.plain ? '' : `<form class="enq-k-inlineform" data-enq-k5-mo-add><input name="q" maxlength="120" placeholder="${esc(T('12 livres 10 sous, 300 francs, 3 arpents, 2 boisseaux…'))}" aria-label="${esc(T('Une somme ou une mesure'))}"><button type="submit" class="button small">＋</button></form>`;
        const head = `<p class="enq-k-qhead">📅 ${y ? `<b>${esc(String(y))}</b>` : `<span class="muted">${esc(T('année à choisir'))}</span>`}${o.ro || o.plain ? '' : ` ${setBtn(o, 'Réglages', !y)}`}</p>`;
        if (!rows.length) return head + empty('💰', T('Écris une somme ou une mesure lue dans un acte : sa valeur aujourd’hui, avec la source.')) + form;
        return `${head}<ul class="enq-k5-money">${rows.map(x => { const r = moneyRow(x.q, y, c.reg, H, o); return `<li>${r.html || `${esc(x.q)} — <span class="enq-k5-warnline">${esc(r.err)}</span>`}${o.ro || o.plain ? '' : ` ${mini(`data-enq-k5-mo-del="${esc(x.id)}"`, '×', T('Retirer'))}`}</li>`; }).join('')}</ul><p class="muted"><small>${esc(T('Des ordres de grandeur : les prix et les salaires variaient selon les lieux.'))}</small></p>${form}`;
    }

    /* ═════════ 🗺 Carte ancienne superposée ═════════ */
    const GEO = 'https://www.geoportail.gouv.fr/';
    const tileXY = (lat, lon, z) => { const n = 2 ** z, x = (lon + 180) / 360 * n, r = lat * Math.PI / 180, y = (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * n; return [x, y]; };
    const opMem = new Map(); // l'opacité en cours de glissement (avant l'enregistrement)
    function oldmapHtml(c, o, H, ref) {
        const lay = LAYERS.find(x => x[0] === c.lay) || LAYERS[0], z = Math.max(6, Math.min(15, Number(c.z) || 13)), op = opMem.has(ref) ? opMem.get(ref) : Math.max(0, Math.min(100, Number(c.op ?? 70)));
        const t = tools(o, `${setBtn(o, Number(c.pl) ? 'Le lieu et la carte' : 'Choisir le lieu', !Number(c.pl))}${Number(c.pl) ? `${mini('data-enq-k5-z="-1"', '−', T('Moins près'))}${mini('data-enq-k5-z="1"', '＋', T('Plus près'))}` : ''}`);
        const head = `<p class="enq-k-qhead">${placeLine(c, o)} · <b>${esc(T(lay[1]))}</b></p>`;
        if (!Number(c.pl)) return empty('🗺', T('Choisis un lieu : la carte ancienne par-dessus celle d’aujourd’hui.')) + t;
        if (offline()) return head + empty('📴', T('Les cartes anciennes viennent d’Internet (IGN) : rien n’est demandé en consultation.')) + t;
        const L = loaded(c); if (L.wait) return head + wait(L.wait) + t; if (L.err) return head + failed(L.err) + t;
        const p = obj(L.r?.place); if (p.lat == null || p.lon == null) return head + empty('🗺', T('Ce lieu n’a pas de coordonnées : place-le sur la carte d’abord.')) + t;
        if (!A().mapTileUrl) return head + empty('🗺', T('Les fonds de carte ne sont pas chargés.')) + t;
        const [fx, fy] = tileXY(Number(p.lat), Number(p.lon), z), cx = Math.floor(fx), cy = Math.floor(fy);
        const offX = (fx - cx) * 100, offY = (fy - cy) * 100; // le point dans sa tuile, en % d'une tuile
        // 3 × 3 tuiles, chacune la moitié du cadre, placées pour que le lieu soit au milieu
        const grid = bg => { let h = ''; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const u = A().mapTileUrl(bg, z, cx + dx, cy + dy); h += `<img src="${esc(u)}" alt="" draggable="false" style="left:${(50 - offX / 2 + dx * 50).toFixed(2)}%;top:${(50 - offY / 2 + dy * 50).toFixed(2)}%">`; } return h; };
        const pic = `<div class="enq-k5-map" role="img" aria-label="${esc(T('{m} autour de {p}', {m: T(lay[1]), p: p.name || c.pn}))}"><div class="enq-k5-map-in"><div class="enq-k5-map-base">${grid('osmfr')}</div><div class="enq-k5-map-old" data-enq-k5-old style="opacity:${(op / 100).toFixed(2)}">${grid(lay[0])}</div></div><span class="enq-k5-map-pin" aria-hidden="true">📍</span></div>`;
        const slider = o.plain ? '' : `<label class="enq-k5-range">${esc(T('Carte ancienne'))} <input type="range" min="0" max="100" step="5" value="${op}" data-enq-k5-op aria-label="${esc(T('Opacité de la carte ancienne'))}"> <output>${op} %</output></label>`;
        return `${head}${pic}${slider}<p class="enq-k5-src"><small class="muted">${esc(T('Fonds : IGN / BnF (Géoplateforme), et OpenStreetMap.'))}</small> ${srcLink(H, GEO, 'Géoportail (IGN)', o)} ${srcLink(H, 'https://www.openstreetmap.org/copyright', 'OpenStreetMap', o)}</p>${t}`;
    }

    /* ═════════ 🏡 Foyer à une date ═════════ */
    const REL = {self: 'La personne', father: 'Père', mother: 'Mère', gp: 'Grand-parent', ggp: 'Arrière-grand-parent', spouse: 'Conjoint', child: 'Enfant'};
    const ageText = x => (x.st === 'unborn' ? T('pas encore né(e)') : x.st === 'dead' ? T('mort(e)') : x.age != null ? T('{n} ans', {n: x.age}) : '—');
    function personTools(c, o, H, extra = '') {
        const cx = ctxOf(H), p = pid(c);
        return tools(o, `${!p && Number(cx.personId) ? btn('data-enq-k5-me', `👤 ${esc(T('La personne de l’enquête'))}`, 'button small') : ''}${setBtn(o, p ? 'Réglages' : 'Choisir la personne', !p && !Number(cx.personId))}${extra}`);
    }
    function houseHtml(c, o, H) {
        const t = personTools(c, o, H);
        const L = loaded(c); if (L.none) return empty('🏡', T('Choisis une personne et une année : qui vivait sous son toit.')) + t;
        if (L.wait) return wait(L.wait) + t; if (L.err) return failed(L.err) + t;
        const r = L.r, head = `<p class="enq-k-qhead">${personBtn(r.person, o)}${r.y ? ` · <b>${esc(String(r.y))}</b>` : ''}</p>`;
        if (!r.y) return head + empty('🏡', T('Choisis l’année (⚙️ Réglages).')) + t;
        const cen = r.census ? `<h4 class="enq-k-h4">${esc(T('Recensement de {y}', {y: r.census.year}))}${r.census.place ? ` · ${esc(r.census.place)}` : ''}${r.census.address ? ` · ${esc(r.census.address)}` : ''}</h4><div class="enq-k-scroll"><table class="enq-k-table enq-k5-table"><thead><tr><th>${esc(T('Qui'))}</th><th>${esc(T('Place dans le foyer'))}</th><th>${esc(T('Âge'))}</th><th>${esc(T('Métier'))}</th></tr></thead><tbody>${arr(r.census.members).map(m => `<tr><td>${Number(m.who.id) > 0 ? personBtn(m.who, o) : esc(m.who.n)}</td><td>${esc(m.role)}</td><td>${esc(m.age)}</td><td>${esc(m.occ)}</td></tr>`).join('')}</tbody></table></div>` : '';
        const fam = `<h4 class="enq-k-h4">${esc(T(r.census ? 'D’après la famille dans la base' : 'Pas de recensement à 10 ans près : d’après la famille dans la base'))}</h4><ul class="enq-k5-list">${arr(r.family).map(x => `<li>${personBtn(x.who, o)} <small class="muted">${esc(T(REL[x.rel] || ''))} · ${esc(ageText(x))}</small></li>`).join('')}</ul>`;
        return head + cen + fam + t;
    }
    /* ═════════ ⏳ Au même moment ═════════ */
    function sameHtml(c, o, H) {
        const t = personTools(c, o, H);
        const L = loaded(c); if (L.none) return empty('⏳', T('Choisis une personne et une année : où en était sa famille à ce moment-là.')) + t;
        if (L.wait) return wait(L.wait) + t; if (L.err) return failed(L.err) + t;
        const r = L.r, head = `<p class="enq-k-qhead">${personBtn(r.person, o)}${r.y ? ` · ${esc(T('en {y}', {y: r.y}))}` : ''}</p>`;
        if (!r.y) return head + empty('⏳', T('Choisis l’année (⚙️ Réglages).')) + t;
        return `${head}<div class="enq-k-scroll"><table class="enq-k-table enq-k5-table"><thead><tr><th>${esc(T('Lien'))}</th><th>${esc(T('Qui'))}</th><th>${esc(T('Âge'))}</th><th>${esc(T('Où'))}</th></tr></thead><tbody>${arr(r.rows).map(x => `<tr class="is-${esc(x.st)}"><td>${esc(T(REL[x.rel] || ''))}</td><td>${personBtn(x.who, o)}</td><td>${esc(ageText(x))}</td><td>${esc(x.where || '')}</td></tr>`).join('')}</tbody></table></div><p class="muted"><small>${esc(T('Âges d’après les années de naissance et de décès de la base ; le lieu : son dernier événement connu avant.'))}</small></p>${t}`;
    }
    /* ═════════ 🔢 Liste d'ascendance Sosa ═════════ */
    function sosaHtml(c, o, H) {
        const t = personTools(c, o, H);
        const L = loaded(c); if (L.none) return empty('🔢', T('Choisis la personne de départ (Sosa 1) : ses ancêtres numérotés.')) + t;
        if (L.wait) return wait(L.wait) + t; if (L.err) return failed(L.err) + t;
        const r = L.r, by = {}; arr(r.rows).forEach(x => { (by[x.gen] = by[x.gen] || []).push(x); });
        const gens = Object.keys(by).map(Number).sort((a, b) => a - b);
        return `<p class="enq-k-qhead">${personBtn(r.person, o)} <small class="muted">${esc(T('{n} ancêtre(s) sur {g} génération(s)', {n: Math.max(0, arr(r.rows).length - 1), g: r.gen}))}</small></p>${gens.map(g => `<h4 class="enq-k-h4">${esc(T('Génération {g}', {g}))}</h4><ul class="enq-k5-sosa">${by[g].map(x => `<li><b>${esc(String(x.sosa))}</b> ${personBtn(x.who, o)}${x.who.years ? ` <small class="muted">${esc(x.who.years)}</small>` : ''}${x.again ? ` <small class="ui-badge">${esc(T('même personne que le n° {n} (implexe)', {n: x.again}))}</small>` : ''}</li>`).join('')}</ul>`).join('')}${t}`;
    }

    /* ═════════ 🧺 Inventaire de biens ═════════ */
    function goodsHtml(c, o) {
        const rows = arr(c.rows);
        const t = tools(o, `${btn('data-enq-k5-gd-add=""', `＋ ${esc(T('Un bien'))}`, 'button small')}${setBtn(o, 'D’où vient l’inventaire')}`);
        const head = c.src || c.y ? `<p class="enq-k-qhead">📜 ${esc([c.src, c.y].filter(Boolean).join(' · '))}</p>` : '';
        if (!rows.length) return head + empty('🧺', T('Aucun bien : la pièce, l’objet, la quantité, la valeur notée par le notaire.')) + t;
        const rooms = [...new Set(rows.map(r => r.room || ''))];
        return `${head}<div class="enq-k-scroll"><table class="enq-k-table enq-k5-table"><thead><tr><th>${esc(T('Pièce'))}</th><th>${esc(T('Objet'))}</th><th>${esc(T('Quantité'))}</th><th>${esc(T('Valeur'))}</th><th>${esc(T('Note'))}</th>${o.ro || o.plain ? '' : `<th><span class="sr-only">${esc(T('Actions'))}</span></th>`}</tr></thead><tbody>${rooms.flatMap(rm => rows.filter(r => (r.room || '') === rm)).map(r => `<tr><td>${esc(r.room)}</td><td>${esc(r.t)}</td><td>${esc(r.q)}</td><td>${esc(r.v)}</td><td>${esc(r.note)}</td>${o.ro || o.plain ? '' : `<td class="enq-k-acts">${mini(`data-enq-k5-gd-add="${esc(r.id)}"`, '✎', T('Modifier'))}${mini(`data-enq-k5-gd-del="${esc(r.id)}"`, '×', T('Retirer'))}</td>`}</tr>`).join('')}</tbody></table></div><p class="muted"><small>${esc(T('{n} bien(s)', {n: rows.length}))}</small></p>${t}`;
    }
    function goodsDialog(H, ref, rid) {
        const r = arr(H.getC(ref)?.rows).find(x => x.id === rid) || {};
        const dlg = H.dialog('enq-k5-gd-dlg', T('INVENTAIRE DE BIENS'), `🧺 ${T(rid ? 'Modifier le bien' : 'Un bien')}`, `<div class="form-grid enq-k-form"><label>${esc(T('Pièce'))}<input name="room" maxlength="60" value="${esc(r.room || '')}" placeholder="${esc(T('cuisine, chambre, grange…'))}"></label><label>${esc(T('Objet'))}<input name="t" maxlength="160" value="${esc(r.t || '')}" required></label><label>${esc(T('Quantité'))}<input name="q" maxlength="40" value="${esc(r.q || '')}"></label><label>${esc(T('Valeur'))}<input name="v" maxlength="60" value="${esc(r.v || '')}" placeholder="${esc(T('3 livres 10 sous'))}"></label><label class="span-2">${esc(T('Note'))}<input name="note" maxlength="300" value="${esc(r.note || '')}"></label></div>`);
        dlg.querySelector('form').addEventListener('submit', ev => {
            ev.preventDefault(); const f = ev.target, v = k => f.elements[k].value.trim(); if (!v('t')) return H.fail(f.elements.t, T('Écris l’objet.'));
            const row = {room: v('room'), t: v('t'), q: v('q'), v: v('v'), note: v('note')};
            dlg.close(); H.saveC(ref, x => { x.rows = arr(x.rows); const y = x.rows.find(z => z.id === rid); if (y) Object.assign(y, row); else x.rows.push({id: uid('g'), ...row}); x.rows = x.rows.slice(0, 200); }, T(rid ? 'Bien modifié' : 'Bien « {t} » ajouté', {t: row.t}));
        });
    }

    /* ═════════ 📖 Glossaire ═════════ */
    function glossHtml(c, o, H) {
        const terms = arr(c.terms).slice().sort((a, b) => String(a.t).localeCompare(String(b.t), 'fr', {sensitivity: 'base'}));
        const t = tools(o, btn('data-enq-k5-gl-add=""', `＋ ${esc(T('Un mot', {ctx: 'glossaire'}))}`, 'button small'));
        if (!terms.length) return empty('📖', T('Aucun mot : les mots difficiles d’un acte ou d’un récit, et leur sens.')) + t;
        return `<dl class="enq-k5-gloss">${terms.map(x => `<div><dt>${esc(x.t)}${o.ro || o.plain ? '' : ` <span class="enq-k-acts">${mini(`data-enq-k5-gl-add="${esc(x.id)}"`, '✎', T('Modifier'))}${mini(`data-enq-k5-gl-del="${esc(x.id)}"`, '×', T('Retirer'))}</span>`}</dt><dd>${esc(x.d)}${x.url ? ` ${srcLink(H, x.url, '', o)}` : ''}</dd></div>`).join('')}</dl>${t}`;
    }
    function glossDialog(H, ref, tid) {
        const r = arr(H.getC(ref)?.terms).find(x => x.id === tid) || {};
        const dlg = H.dialog('enq-k5-gl-dlg', T('GLOSSAIRE'), `📖 ${T(tid ? 'Modifier le mot' : 'Un mot', {ctx: 'glossaire'})}`, `<div class="form-grid enq-k-form"><label class="span-2">${esc(T('Le mot'))}<input name="t" maxlength="80" value="${esc(r.t || '')}" required></label><label class="span-2">${esc(T('Ce qu’il veut dire'))}<textarea name="d" rows="3" maxlength="1000">${esc(r.d || '')}</textarea></label><label class="span-2">${esc(T('Source (lien, facultatif)'))}<input name="url" type="url" maxlength="1000" value="${esc(r.url || '')}" placeholder="https://"></label></div>`);
        dlg.querySelector('form').addEventListener('submit', ev => {
            ev.preventDefault(); const f = ev.target, tt = f.t.value.trim(), u = f.url.value.trim(); if (!tt) return H.fail(f.t, T('Écris le mot.'));
            if (u && !/^https?:\/\/\S+$/i.test(u)) return H.fail(f.url, T('Une adresse qui commence par https://'));
            const row = {t: tt, d: f.d.value.trim(), url: u ? (H.cleanUrl ? H.cleanUrl(u) : u) : ''};
            dlg.close(); H.saveC(ref, x => { x.terms = arr(x.terms); const y = x.terms.find(z => z.id === tid); if (y) Object.assign(y, row); else x.terms.push({id: uid('t'), ...row}); }, T(tid ? 'Mot modifié' : 'Mot « {t} » ajouté', {t: tt}));
        });
    }

    /* ═════════ ↔ Avant / après ═════════ */
    const baMem = new Map();
    function baHtml(c, o, H, ref) {
        const a = obj(c.a), b = obj(c.b), pos = baMem.has(ref) ? baMem.get(ref) : Math.max(0, Math.min(100, Number(c.pos ?? 50)));
        const t = tools(o, `${btn('data-enq-k5-ba-pick="a"', `🖼 ${esc(T(a.f ? 'Changer « avant »' : 'L’image « avant »'))}`, a.f ? 'button small secondary' : 'button small')}${btn('data-enq-k5-ba-pick="b"', `🖼 ${esc(T(b.f ? 'Changer « après »' : 'L’image « après »'))}`, b.f ? 'button small secondary' : 'button small')}${btn('data-enq-k5-ba-lab', `🏷 ${esc(T('Les légendes'))}`)}${btn(`data-enq-k5-ba-mode="${c.mode === 'side' ? 'curtain' : 'side'}"`, c.mode === 'side' ? `↔ ${esc(T('Avec un rideau'))}` : `◧ ${esc(T('Côte à côte'))}`)}`);
        if (!a.f || !b.f) return empty('↔', T('Choisis deux images de la base (la même vue, avant et après) : un rideau à glisser de l’une à l’autre.')) + (a.f || b.f ? `<p class="muted"><small>${esc(T(a.f ? 'Il manque l’image « après ».' : 'Il manque l’image « avant ».'))}</small></p>` : '') + t;
        if (o.plain || c.mode === 'side') return `<div class="enq-k5-ba-print${o.plain ? '' : ' is-side'}"><figure><img src="${esc(mediaSrc(a.f))}" alt=""><figcaption>${esc(a.l || T('Avant'))}</figcaption></figure><figure><img src="${esc(mediaSrc(b.f))}" alt=""><figcaption>${esc(b.l || T('Après'))}</figcaption></figure></div>${o.plain ? '' : t}`;
        return `<div class="enq-k5-ba" data-enq-k5-ba><img src="${esc(mediaSrc(b.f))}" alt="${esc(b.l || T('Après'))}" draggable="false"><div class="enq-k5-ba-top" data-enq-k5-ba-top style="clip-path:inset(0 ${100 - pos}% 0 0)"><img src="${esc(mediaSrc(a.f))}" alt="${esc(a.l || T('Avant'))}" draggable="false"></div><span class="enq-k5-ba-line" data-enq-k5-ba-line style="left:${pos}%"></span><span class="enq-k5-ba-l is-a">${esc(a.l || T('Avant'))}</span><span class="enq-k5-ba-l is-b">${esc(b.l || T('Après'))}</span></div>
            <label class="enq-k5-range">${esc(a.l || T('Avant'))} <input type="range" min="0" max="100" value="${pos}" data-enq-k5-ba-pos aria-label="${esc(T('Le rideau entre les deux images'))}"> ${esc(b.l || T('Après'))}</label>${t}`;
    }

    /* ═════════ 🎞 Visite guidée plein écran ═════════ */
    function tourHtml(c, o) {
        const st = arr(c.steps);
        const grid = c.lay === 'grid'; // ▦ en galerie : chaque image avec sa longue légende (heritage-blocs-fiches-3.js)
        const t = tools(o, `${btn('data-enq-k5-tr-add=""', `＋ ${esc(T(grid ? 'Une image et son histoire' : 'Une étape'))}`, 'button small')}${btn('data-enq-k5-tr-lay', grid ? `☰ ${esc(T('En liste'))}` : `▦ ${esc(T('En galerie'))}`)}`);
        const play = !o.plain && st.length ? `<div class="enq-k-tools">${btn('data-enq-k5-tr-play', `▶ ${esc(T('Lancer la visite'))}`, 'button small')}</div>` : '';
        if (!st.length) return empty('🎞', T('Aucune étape : une image et un texte chacune, à faire défiler en grand.')) + t;
        return `${play}<ol class="enq-k5-tour${grid ? ' is-grid' : ''}">${st.map((s, i) => `<li>${s.f ? `<img src="${esc(mediaSrc(s.f))}" alt="" loading="lazy">` : `<span class="enq-k5-tour-ph" aria-hidden="true">🎞</span>`}<div><b>${esc(s.t || T('Étape {n}', {n: i + 1}))}</b>${s.x ? `<p>${esc(s.x)}</p>` : ''}${o.ro || o.plain ? '' : `<span class="enq-k-acts">${mini(`data-enq-k5-tr-add="${esc(s.id)}"`, '✎', T('Modifier'))}${i ? mini(`data-enq-k5-tr-up="${esc(s.id)}"`, '↑', T('Plus haut')) : ''}${mini(`data-enq-k5-tr-del="${esc(s.id)}"`, '×', T('Retirer'))}</span>`}</div></li>`).join('')}</ol>${t}`;
    }
    function tourDialog(H, ref, sid) {
        const s = arr(H.getC(ref)?.steps).find(x => x.id === sid) || {};
        let img = s.mid ? {mid: s.mid, f: s.f} : null;
        const dlg = H.dialog('enq-k5-tr-dlg', T('VISITE GUIDÉE'), `🎞 ${T(sid ? 'Modifier l’étape' : 'Une étape')}`, `<div class="form-grid enq-k-form"><div class="span-2">${esc(T('Image'))} : <b data-k5-img>${esc(s.f ? s.f.split('/').pop() : '—')}</b> ${btn('data-k5-imgpick', `🖼 ${esc(T('Choisir…'))}`)}</div><label class="span-2">${esc(T('Titre'))}<input name="t" maxlength="120" value="${esc(s.t || '')}"></label><label class="span-2">${esc(T('Le texte'))}<textarea name="x" rows="4" maxlength="1000">${esc(s.x || '')}</textarea></label></div>`);
        dlg.querySelector('[data-k5-imgpick]').addEventListener('click', async () => { const pick = P().openMediaPicker || A().openMediaPicker; const it = pick ? await pick({types: ['image'], title: T('Une image de la base')}) : null; if (!it || !Number(it.id)) return; img = {mid: Number(it.id), f: String(it.filename || '')}; dlg.querySelector('[data-k5-img]').textContent = it.title || img.f; });
        dlg.querySelector('form').addEventListener('submit', ev => {
            ev.preventDefault(); const f = ev.target, row = {t: f.t.value.trim().slice(0, 120), x: f.x.value.trim().slice(0, 1000), mid: img?.mid || 0, f: img?.f || ''};
            if (!row.t && !row.x && !row.mid) return H.fail(f.t, T('Une image, un titre ou un texte.'));
            dlg.close(); H.saveC(ref, x => { x.steps = arr(x.steps); const y = x.steps.find(z => z.id === sid); if (y) Object.assign(y, row); else x.steps.push({id: uid('s'), ...row}); x.steps = x.steps.slice(0, 40); }, T(sid ? 'Étape modifiée' : 'Étape ajoutée'));
        });
    }
    /** ▶ la visite en grand : une étape à la fois, ‹ › (ou les flèches du clavier), Échap pour sortir */
    function tourPlay(c) {
        const st = arr(c.steps); if (!st.length) return; let i = 0;
        const dlg = document.createElement('dialog'); dlg.className = 'enq-k5-show'; dlg.setAttribute('aria-label', c.title || T('Visite guidée plein écran'));
        const draw = () => { const s = st[i]; dlg.innerHTML = `<div class="enq-k5-show-in"><div class="enq-k5-show-pic">${s.f ? `<img src="${esc(mediaSrc(s.f))}" alt="${esc(s.t || '')}">` : ''}</div><div class="enq-k5-show-txt"><p class="enq-k5-show-n">${i + 1} / ${st.length}</p><h2>${esc(s.t || '')}</h2>${s.x ? `<p>${esc(s.x)}</p>` : ''}</div><div class="enq-k5-show-nav"><button type="button" class="button" data-k5-prev ${i ? '' : 'disabled'} aria-label="${esc(T('Étape d’avant'))}">‹</button><button type="button" class="button" data-k5-next ${i < st.length - 1 ? '' : 'disabled'} aria-label="${esc(T('Étape d’après'))}">›</button><button type="button" class="button secondary" data-k5-x>${esc(T('Fermer'))}</button></div></div>`; };
        draw(); document.body.appendChild(dlg);
        dlg.addEventListener('click', ev => { if (ev.target.closest('[data-k5-x]')) dlg.close(); else if (ev.target.closest('[data-k5-prev]') && i > 0) { i--; draw(); } else if (ev.target.closest('[data-k5-next]') && i < st.length - 1) { i++; draw(); } });
        dlg.addEventListener('keydown', ev => { if (ev.key === 'ArrowRight' && i < st.length - 1) { i++; draw(); } else if (ev.key === 'ArrowLeft' && i > 0) { i--; draw(); } });
        dlg.addEventListener('close', () => dlg.remove());
        dlg.showModal(); try { dlg.requestFullscreen?.().catch(() => {}); } catch (_) {}
    }

    /* ═════════ ❔ Quiz ═════════ */
    const quizMem = new Map(); // les réponses données (rien n'est enregistré)
    function quizHtml(c, o, H, ref) {
        const qs = arr(c.qs), got = quizMem.get(ref) || {};
        const t = tools(o, btn('data-enq-k5-qz-add=""', `＋ ${esc(T('Une question'))}`, 'button small'));
        if (!qs.length) return empty('❔', T('Aucune question : une question, des réponses au choix, la bonne, et pourquoi.')) + t;
        const L = 'ABCDEF';
        if (o.plain) return `<ol class="enq-k5-quiz">${qs.map(q => `<li><b>${esc(q.q)}</b><ul>${arr(q.o).map((x, j) => `<li>☐ ${L[j]}. ${esc(x)}</li>`).join('')}</ul></li>`).join('')}</ol><h4 class="enq-k-h4">${esc(T('Les réponses'))}</h4><ol class="enq-k5-quiz-a">${qs.map(q => `<li>${L[Number(q.ok) || 0]}. ${esc(arr(q.o)[Number(q.ok) || 0] || '')}${q.why ? ` — ${esc(q.why)}` : ''}</li>`).join('')}</ol>`;
        const score = Object.keys(got).length ? `<p class="enq-k-okline">🏅 ${esc(T('{a} bonne(s) réponse(s) sur {n}', {a: qs.filter(q => got[q.id] === Number(q.ok)).length, n: qs.length}))} ${btn('data-enq-k5-qz-reset', esc(T('Recommencer')))}</p>` : '';
        return `${score}<ol class="enq-k5-quiz">${qs.map(q => { const a = got[q.id], done = a !== undefined; return `<li><b>${esc(q.q)}</b><div class="enq-k5-qopts">${arr(q.o).map((x, j) => `<button type="button" class="enq-k5-qopt${done && j === Number(q.ok) ? ' is-ok' : done && j === a ? ' is-no' : ''}" data-enq-k5-qz="${esc(q.id)}:${j}" ${done ? 'disabled' : ''}>${L[j]}. ${esc(x)}</button>`).join('')}</div>${done ? `<p class="${a === Number(q.ok) ? 'enq-k-okline' : 'enq-k-warn'}">${esc(a === Number(q.ok) ? T('Bonne réponse !') : T('La bonne réponse : {r}', {r: arr(q.o)[Number(q.ok)] || ''}))}${q.why ? ` — ${esc(q.why)}` : ''}</p>` : ''}${o.ro ? '' : `<span class="enq-k-acts">${mini(`data-enq-k5-qz-add="${esc(q.id)}"`, '✎', T('Modifier'))}${mini(`data-enq-k5-qz-del="${esc(q.id)}"`, '×', T('Retirer'))}</span>`}</li>`; }).join('')}</ol>${t}`;
    }
    function quizDialog(H, ref, qid) {
        const q = arr(H.getC(ref)?.qs).find(x => x.id === qid) || {o: ['', ''], ok: 0};
        const dlg = H.dialog('enq-k5-qz-dlg', T('QUIZ'), `❔ ${T(qid ? 'Modifier la question' : 'Une question')}`, `<div class="form-grid enq-k-form"><label class="span-2">${esc(T('La question'))}<input name="q" maxlength="300" value="${esc(q.q || '')}" required></label><label class="span-2">${esc(T('Les réponses au choix, une par ligne (2 à 6)'))}<textarea name="o" rows="4" maxlength="1200">${esc(arr(q.o).join('\n'))}</textarea></label><label>${esc(T('La bonne (1, 2, 3…)'))}<input name="ok" type="number" min="1" max="6" value="${(Number(q.ok) || 0) + 1}"></label><label class="span-2">${esc(T('Pourquoi (facultatif)'))}<input name="why" maxlength="600" value="${esc(q.why || '')}"></label></div>`);
        dlg.querySelector('form').addEventListener('submit', ev => {
            ev.preventDefault(); const f = ev.target, qq = f.q.value.trim(), opts = f.o.value.split('\n').map(s => s.trim()).filter(Boolean).slice(0, 6), ok = Number(f.ok.value) - 1;
            if (!qq) return H.fail(f.q, T('Écris la question.')); if (opts.length < 2) return H.fail(f.o, T('Au moins deux réponses, une par ligne.')); if (!(ok >= 0 && ok < opts.length)) return H.fail(f.ok, T('Le numéro d’une des réponses.'));
            const row = {q: qq, o: opts.map(s => s.slice(0, 160)), ok, why: f.why.value.trim().slice(0, 600)};
            dlg.close(); quizMem.delete(ref); H.saveC(ref, x => { x.qs = arr(x.qs); const y = x.qs.find(z => z.id === qid); if (y) Object.assign(y, row); else x.qs.push({id: uid('q'), ...row}); }, T(qid ? 'Question modifiée' : 'Question ajoutée'));
        });
    }

    /* ═════════ 🗳 Vote de la famille ═════════ */
    function voteHtml(c, o) {
        const opts = arr(c.opts), votes = arr(c.votes), n = votes.length;
        const t = tools(o, `${btn('data-enq-k5-vt-edit', `✎ ${esc(T(c.q ? 'La question et les choix' : 'Écrire la question'))}`, c.q ? 'button small secondary' : 'button small')}${opts.length && !c.closed ? btn('data-enq-k5-vt-add', `＋ ${esc(T('Une voix'))}`, 'button small') : ''}${opts.length ? btn('data-enq-k5-vt-close', esc(T(c.closed ? '🔓 Rouvrir le vote' : '🔒 Clore le vote'))) : ''}`);
        if (!c.q || !opts.length) return empty('🗳', T('Une question pour la famille (ex. quel prénom pour le livret ?) et les choix possibles.')) + t;
        const count = id => votes.filter(v => v.o === id).length, max = Math.max(1, ...opts.map(x => count(x.id)));
        return `<p class="enq-k-qhead">🗳 <b>${esc(c.q)}</b> <small class="muted">${esc(T('{n} voix', {n}))}${c.closed ? ` · ${esc(T('vote clos'))}` : ''}</small></p><ul class="enq-k5-vote">${opts.map(x => { const k = count(x.id), pct = n ? Math.round(k * 100 / n) : 0, who = votes.filter(v => v.o === x.id && v.who).map(v => v.who);
            return `<li${k === max && n ? ' class="is-top"' : ''}><span class="enq-k5-vt-t">${esc(x.t)}</span><span class="enq-k5-bar" role="img" aria-label="${esc(T('{k} voix, {p} %', {k, p: pct}))}"><span style="width:${pct}%"></span></span><b>${k}</b>${who.length && !o.plain ? `<small class="muted">${esc(who.join(', '))}</small>` : ''}</li>`; }).join('')}</ul><p class="muted"><small>${esc(T('Les voix restent sur cet ordinateur : rien ne part sur Internet.'))}</small></p>${t}`;
    }
    function voteEditDialog(H, ref) {
        const c = H.getC(ref); if (!c) return;
        const dlg = H.dialog('enq-k5-vt-dlg', T('VOTE DE LA FAMILLE'), `🗳 ${T('La question et les choix')}`, `<div class="form-grid enq-k-form"><label class="span-2">${esc(T('La question'))}<input name="q" maxlength="300" value="${esc(c.q || '')}" required></label><label class="span-2">${esc(T('Les choix, un par ligne (2 à 12)'))}<textarea name="o" rows="5" maxlength="1600">${esc(arr(c.opts).map(x => x.t).join('\n'))}</textarea></label></div><small class="muted">${esc(T('Un choix retiré perd ses voix.'))}</small>`);
        dlg.querySelector('form').addEventListener('submit', ev => {
            ev.preventDefault(); const f = ev.target, q = f.q.value.trim(), lines = f.o.value.split('\n').map(s => s.trim()).filter(Boolean).slice(0, 12);
            if (!q) return H.fail(f.q, T('Écris la question.')); if (lines.length < 2) return H.fail(f.o, T('Au moins deux choix, un par ligne.'));
            dlg.close(); H.saveC(ref, x => { const old = arr(x.opts); x.q = q.slice(0, 300); x.opts = lines.map(t => old.find(y => y.t === t) || {id: uid('o'), t: t.slice(0, 120)}); const ids = new Set(x.opts.map(y => y.id)); x.votes = arr(x.votes).filter(v => ids.has(v.o)); }, T('Vote : « {q} »', {q}));
        });
    }
    function voteAddDialog(H, ref) {
        const c = H.getC(ref); if (!c) return;
        const dlg = H.dialog('enq-k5-vt-dlg', T('VOTE DE LA FAMILLE'), `🗳 ${c.q}`, `<div class="form-grid enq-k-form"><label class="span-2">${esc(T('Qui vote (un prénom suffit)'))}<input name="who" maxlength="60" required></label><fieldset class="span-2"><legend>${esc(T('Son choix'))}</legend>${arr(c.opts).map((x, i) => `<label class="checkbox-line"><input type="radio" name="o" value="${esc(x.id)}"${i ? '' : ' checked'}> ${esc(x.t)}</label>`).join('')}</fieldset></div><small class="muted">${esc(T('Une voix par prénom : voter à nouveau change la voix.'))}</small>`);
        dlg.querySelector('form').addEventListener('submit', ev => {
            ev.preventDefault(); const f = ev.target, who = f.who.value.trim(), o = f.querySelector('[name=o]:checked')?.value || ''; if (!who) return H.fail(f.who, T('Écris qui vote.'));
            dlg.close(); H.saveC(ref, x => { x.votes = arr(x.votes); const y = x.votes.find(v => String(v.who).toLowerCase() === who.toLowerCase()); if (y) y.o = o; else x.votes.push({id: uid('v'), who: who.slice(0, 60), o}); }, T('Voix de {w} comptée', {w: who}));
        });
    }

    /* ═════════ 📌 À retenir ═════════ */
    const TONES = [['info', '📌', 'À retenir'], ['warn', '⚠️', 'Attention'], ['ok', '✅', 'C’est sûr'], ['idea', '💡', 'Une idée']];
    function pinHtml(c, o, H) {
        const tn = TONES.find(x => x[0] === c.tone) || TONES[0];
        const t = (window.LCNDA_EXT?.blocsCommuns7?.lockTools || ((oo, cc, h) => tools(oo, h)))(o, c, `${btn('data-enq-k5-pin-edit', `✎ ${esc(T(c.text ? 'Modifier' : 'Écrire'))}`, c.text ? 'button small secondary' : 'button small')}<label class="enq-k-inline">${esc(T('Ton'))} <select data-enq-k5-pin-tone>${TONES.map(([k, i, n]) => `<option value="${k}"${k === tn[0] ? ' selected' : ''}>${i} ${esc(T(n))}</option>`).join('')}</select></label>`); // 🔒 texte verrouillé (heritage-blocs-communs7.js)
        if (!String(c.text || '').trim()) return empty('📌', T('La phrase à ne pas oublier : elle reste en haut de la page.')) + t;
        return `<div class="enq-k5-pin is-${tn[0]}"><span aria-hidden="true">${tn[1]}</span><div>${H.rich ? H.rich(c.text, {plain: !!o.plain}) : esc(c.text)}</div></div>${t}`;
    }

    /* ═════════ 🔊 Lecture à voix haute ═════════ */
    const voices = () => { try { return (window.speechSynthesis?.getVoices?.() || []).filter(v => v.localService); } catch (_) { return []; } };
    const readText = (c, H) => (c.src === 'page' ? String(H.shareText?.() || '') : String(c.text || ''));
    let speaking = '';
    function readHtml(c, o, H, ref) {
        const txt = readText(c, H), can = !!window.speechSynthesis, vs = voices(), mine = vs.filter(v => String(v.lang || '').slice(0, 2) === String(c.lang || 'fr').slice(0, 2));
        const t = tools(o, `${c.src !== 'page' ? btn('data-enq-k5-rd-edit', `✎ ${esc(T(c.text ? 'Modifier le texte' : 'Écrire le texte'))}`, c.text ? 'button small secondary' : 'button small') : ''}${setBtn(o, 'Réglages')}`);
        const play = o.plain ? '' : !can ? `<p class="muted"><small>${esc(T('Ce navigateur ne sait pas lire à voix haute.'))}</small></p>` : !vs.length ? `${window.LCNDA_APP.empty(T('Aucune voix installée sur cet ordinateur : la lecture se fait seulement avec les voix de l’ordinateur, rien ne part sur Internet.'))}`
            : `<div class="enq-k-tools">${speaking === ref ? btn('data-enq-k5-rd-stop', `■ ${esc(T('Arrêter'))}`, 'button small') : btn('data-enq-k5-rd-play', `🔊 ${esc(T('Lire à voix haute'))}`, 'button small', T('Avec la voix de l’ordinateur'))}<small class="muted">${esc(T('{n} voix sur cet ordinateur', {n: mine.length || vs.length}))}</small></div>`;
        if (!txt.trim()) return empty('🔊', T(c.src === 'page' ? 'La page n’a pas encore de texte à lire.' : 'Écris le texte à lire (un récit, une lettre, un acte transcrit).')) + t;
        return `${c.src === 'page' ? `<p class="muted"><small>${esc(T('Lit le texte de la page (sans les personnes vivantes).'))}</small></p>` : `<div class="enq-k5-read">${H.rich ? H.rich(txt, {plain: !!o.plain}) : esc(txt)}</div>`}${play}${t}`;
    }
    function readPlay(c, H, ref, rerender) {
        const ss = window.speechSynthesis, vs = voices(); if (!ss || !vs.length) return H.toast(T('Aucune voix installée sur cet ordinateur.'), 'error');
        ss.cancel(); const txt = readText(c, H).replace(/[*_#>`]/g, '').trim(); if (!txt) return;
        const u = new SpeechSynthesisUtterance(txt.slice(0, 20000)), want = String(c.lang || 'fr-FR');
        u.voice = vs.find(v => v.lang === want) || vs.find(v => String(v.lang).slice(0, 2) === want.slice(0, 2)) || vs[0]; u.lang = u.voice.lang; u.rate = Number(c.rate) || 1;
        speaking = ref; u.onend = u.onerror = () => { if (speaking === ref) { speaking = ''; rerender(ref); } };
        ss.speak(u); rerender(ref);
    }

    /* ═════════ les corps ═════════ */
    function body(c, o, H, ref = c.id) {
        switch (c.kind) {
            case 'meteo': return meteoHtml(c, o, H);
            case 'sky': return skyHtml(c, o, H);
            case 'placeold': return placeoldHtml(c, o, H);
            case 'money': return moneyHtml(c, o, H);
            case 'oldmap': return oldmapHtml(c, o, H, ref);
            case 'house': return houseHtml(c, o, H);
            case 'same': return sameHtml(c, o, H);
            case 'sosa': return sosaHtml(c, o, H);
            case 'goods': return goodsHtml(c, o, H);
            case 'gloss': return glossHtml(c, o, H);
            case 'ba': return baHtml(c, o, H, ref);
            case 'tour': return tourHtml(c, o, H);
            case 'quiz': return quizHtml(c, o, H, ref);
            case 'vote': return voteHtml(c, o, H);
            case 'pin': return pinHtml(c, o, H);
            case 'read': return readHtml(c, o, H, ref);
        }
        return '';
    }
    const reportCss = '.enq-k5-lines,.enq-k5-list,.enq-k5-money,.enq-k5-sosa,.enq-k5-tour,.enq-k5-quiz,.enq-k5-quiz-a,.enq-k5-vote{margin:3pt 0;padding-left:14pt}.enq-k5-table{border-collapse:collapse;width:100%}.enq-k5-table th,.enq-k5-table td{border:1px solid #bbb;padding:2pt 4pt;text-align:left}'
        + '.enq-k5-map{position:relative;overflow:hidden;width:100%;max-width:150mm;aspect-ratio:1/1;border:1px solid #333}.enq-k5-map-in{position:absolute;inset:0}.enq-k5-map-base,.enq-k5-map-old{position:absolute;inset:0}.enq-k5-map img{position:absolute;width:50.2%;height:50.2%}.enq-k5-map-pin{position:absolute;left:50%;top:50%;transform:translate(-50%,-100%)}'
        + '.enq-k5-ba-print{display:flex;gap:4mm}.enq-k5-ba-print figure{margin:0;flex:1}.enq-k5-ba-print img{max-width:100%;max-height:90mm}.enq-k5-tour img{max-width:60mm;max-height:40mm;display:block}.enq-k5-pin{border:2px solid #111;padding:4pt 8pt;display:flex;gap:6pt}.enq-k5-bar{display:inline-block;width:40mm;height:4pt;border:1px solid #333;margin:0 4pt}.enq-k5-bar span{display:block;height:100%;background:#1f4e9c}.enq-k5-gloss dt{font-weight:bold}.enq-k5-gloss dd{margin:0 0 4pt 10pt}';

    /* ═════════ les gestes ═════════ */
    function bind(page, H, K) {
        const {rerender, refOf, ro} = K;
        const cOf = el => { const ref = refOf(el); return ref ? [ref, H.getC(ref)] : ['', null]; };
        for (const k of [...cache.keys()]) if (/^k5(house|same|sosa|old):/.test(k)) cache.delete(k); // 🔄 relu à chaque ouverture
        const hydrate = () => page.querySelectorAll('[data-enq-k-load]:not([data-enq-k-busy])').forEach(el => {
            const [ref, c] = cOf(el); if (!c || !KINDS[c.kind]) return; el.dataset.enqKBusy = '1';
            const all = needOf(c), want = all.find(x => x[0] === el.dataset.enqKLoad) || all[0]; if (!want) return;
            load(want[0], want[1]).then(() => rerender(ref));
        });
        hydrate(); page.addEventListener('enq-k-drawn', hydrate);
        page.addEventListener('click', async ev => {
            const t = ev.target.closest('button'); if (!t || !page.contains(t)) return;
            const d = t.dataset, [ref, c] = cOf(t); if (!ref || !c || !KINDS[c.kind]) return;
            if (d.enqK5Install !== undefined) return goInstall();
            if (d.enqK5TrPlay !== undefined) return tourPlay(c);
            if (d.enqK5Qz) { const [qid, j] = d.enqK5Qz.split(':'); const m = {...(quizMem.get(ref) || {})}; m[qid] = Number(j); quizMem.set(ref, m); return rerender(ref); }
            if (d.enqK5QzReset !== undefined) { quizMem.delete(ref); return rerender(ref); }
            if (d.enqK5RdPlay !== undefined) return readPlay(c, H, ref, rerender);
            if (d.enqK5RdStop !== undefined) { try { window.speechSynthesis?.cancel(); } catch (_) {} speaking = ''; return rerender(ref); }
            if (ro()) return;
            if (d.enqK5Set !== undefined) return setDialog(H, ref, c.kind);
            if (d.enqK5Me !== undefined) { const cx = ctxOf(H); if (!Number(cx.personId)) return; const p = {id: Number(cx.personId), n: String(obj(cx.inv).person_name || '').slice(0, 120)}; return H.saveC(ref, x => { x.p = p; }, T('Personne : {n}', {n: p.n || '#' + p.id})); }
            // 🏛
            if (d.enqK5PoAdd !== undefined) { const dlg = H.dialog('enq-k5-po-dlg', T('LE LIEU À L’ÉPOQUE'), `🏛 ${T('Une ligne à moi')}`, `<div class="form-grid enq-k-form"><label>${esc(T('Ce que c’est'))}<input name="n" maxlength="80" required placeholder="${esc(T('Seigneurie, diocèse, généralité…'))}"></label><label>${esc(T('Ce que c’était'))}<input name="v" maxlength="400"></label></div>`);
                dlg.querySelector('form').addEventListener('submit', e2 => { e2.preventDefault(); const f = e2.target; if (!f.n.value.trim()) return H.fail(f.n, T('Écris ce que c’est.')); dlg.close(); H.saveC(ref, x => { x.own = [...arr(x.own), {id: uid('o'), n: f.n.value.trim(), v: f.v.value.trim()}].slice(0, 30); }, T('Ligne ajoutée')); }); return; }
            if (d.enqK5PoDel) return H.saveC(ref, x => { x.own = arr(x.own).filter(y => y.id !== d.enqK5PoDel); }, T('Ligne retirée'));
            // 💰
            if (d.enqK5MoDel) return H.saveC(ref, x => { x.rows = arr(x.rows).filter(y => y.id !== d.enqK5MoDel); }, T('Ligne retirée'));
            // 🗺
            if (d.enqK5Z) { const z = Math.max(6, Math.min(15, (Number(c.z) || 13) + Number(d.enqK5Z))); return H.saveC(ref, x => { x.z = z; }, '', {quiet: true}); }
            // 🧺 📖
            if (d.enqK5GdAdd !== undefined) return goodsDialog(H, ref, d.enqK5GdAdd);
            if (d.enqK5GdDel) return H.saveC(ref, x => { x.rows = arr(x.rows).filter(y => y.id !== d.enqK5GdDel); }, T('Bien retiré'));
            if (d.enqK5GlAdd !== undefined) return glossDialog(H, ref, d.enqK5GlAdd);
            if (d.enqK5GlDel) return H.saveC(ref, x => { x.terms = arr(x.terms).filter(y => y.id !== d.enqK5GlDel); }, T('Mot retiré'));
            // ↔
            if (d.enqK5BaPick) { const pick = P().openMediaPicker || A().openMediaPicker; if (!pick) return H.toast(T('Le choix des médias n’est pas disponible.'), 'error'); const it = await pick({types: ['image'], title: T('Une image de la base')}); if (!it || !Number(it.id)) return;
                const k = d.enqK5BaPick === 'b' ? 'b' : 'a'; return H.saveC(ref, x => { x[k] = {...obj(x[k]), mid: Number(it.id), f: String(it.filename || '')}; }, T(k === 'a' ? 'Image « avant » choisie' : 'Image « après » choisie')); }
            if (d.enqK5BaMode) { const m = d.enqK5BaMode === 'side' ? 'side' : 'curtain'; return H.saveC(ref, x => { x.mode = m; }, T(m === 'side' ? 'Côte à côte' : 'Avec un rideau')); } // ◧ l'ancien « Comparer deux images » de l'enquête
            if (d.enqK5BaLab !== undefined) { const dlg = H.dialog('enq-k5-ba-dlg', T('AVANT / APRÈS'), `🏷 ${T('Les légendes')}`, `<div class="form-grid enq-k-form"><label>${esc(T('Avant'))}<input name="a" maxlength="80" value="${esc(obj(c.a).l || '')}"></label><label>${esc(T('Après'))}<input name="b" maxlength="80" value="${esc(obj(c.b).l || '')}"></label></div>`);
                dlg.querySelector('form').addEventListener('submit', e2 => { e2.preventDefault(); const f = e2.target; dlg.close(); H.saveC(ref, x => { x.a = {...obj(x.a), l: f.a.value.trim().slice(0, 80)}; x.b = {...obj(x.b), l: f.b.value.trim().slice(0, 80)}; }, T('Légendes enregistrées')); }); return; }
            // 🎞
            if (d.enqK5TrAdd !== undefined) return tourDialog(H, ref, d.enqK5TrAdd);
            if (d.enqK5TrLay !== undefined) { const g = c.lay !== 'grid'; return H.saveC(ref, x => { x.lay = g ? 'grid' : 'list'; }, T(g ? 'En galerie' : 'En liste')); }
            if (d.enqK5TrDel) return H.saveC(ref, x => { x.steps = arr(x.steps).filter(y => y.id !== d.enqK5TrDel); }, T('Étape retirée'));
            if (d.enqK5TrUp) return H.saveC(ref, x => { const s = arr(x.steps), i = s.findIndex(y => y.id === d.enqK5TrUp); if (i > 0) [s[i - 1], s[i]] = [s[i], s[i - 1]]; }, T('Étape déplacée'));
            // ❔
            if (d.enqK5QzAdd !== undefined) return quizDialog(H, ref, d.enqK5QzAdd);
            if (d.enqK5QzDel) { quizMem.delete(ref); return H.saveC(ref, x => { x.qs = arr(x.qs).filter(y => y.id !== d.enqK5QzDel); }, T('Question retirée')); }
            // 🗳
            if (d.enqK5VtEdit !== undefined) return voteEditDialog(H, ref);
            if (d.enqK5VtAdd !== undefined) return voteAddDialog(H, ref);
            if (d.enqK5VtClose !== undefined) { const on = !c.closed; return H.saveC(ref, x => { x.closed = on; }, T(on ? 'Vote clos' : 'Vote rouvert')); }
            // 📌 🔊
            if (d.enqK5PinEdit !== undefined) { const v = await askText(T('À retenir'), T('La phrase à ne pas oublier'), c.text || '', true); if (v === null || v === undefined) return; return H.saveC(ref, x => { x.text = String(v).trim().slice(0, 2000); }, T('« À retenir » enregistré')); }
            if (d.enqK5RdEdit !== undefined) { const v = await askText(T('Lecture à voix haute'), T('Le texte à lire'), c.text || '', true); if (v === null || v === undefined) return; return H.saveC(ref, x => { x.text = String(v).slice(0, 20000); }, T('Texte enregistré')); }
        });
        page.addEventListener('input', ev => {
            const el = ev.target; if (!el.matches?.('[data-enq-k5-op], [data-enq-k5-ba-pos]')) return; const ref = refOf(el); if (!ref) return; const v = Number(el.value) || 0;
            const box = el.closest('[data-enq-cbody]');
            if (el.matches('[data-enq-k5-op]')) { opMem.set(ref, v); const old = box?.querySelector('[data-enq-k5-old]'); if (old) old.style.opacity = (v / 100).toFixed(2); const out = el.parentElement?.querySelector('output'); if (out) out.textContent = `${v} %`; }
            else { baMem.set(ref, v); const top = box?.querySelector('[data-enq-k5-ba-top]'), line = box?.querySelector('[data-enq-k5-ba-line]'); if (top) top.style.clipPath = `inset(0 ${100 - v}% 0 0)`; if (line) line.style.left = `${v}%`; }
        });
        page.addEventListener('change', ev => {
            const el = ev.target, [ref, c] = cOf(el); if (!ref || !c || !KINDS[c.kind]) return;
            if (el.matches('[data-enq-k5-op]')) { const v = Number(el.value) || 0; if (ro()) return; return H.saveC(ref, x => { x.op = v; }, '', {quiet: true, redraw: false}).then(() => opMem.delete(ref)); }
            if (el.matches('[data-enq-k5-ba-pos]')) { const v = Number(el.value) || 0; if (ro()) return; return H.saveC(ref, x => { x.pos = v; }, '', {quiet: true, redraw: false}).then(() => baMem.delete(ref)); }
            if (ro()) return;
            if (el.matches('[data-enq-k5-pin-tone]')) { const v = (TONES.find(x => x[0] === el.value) || TONES[0]); return H.saveC(ref, x => { x.tone = v[0]; }, T('Ton : {t}', {t: T(v[2])})); }
        });
        page.addEventListener('submit', ev => {
            const f = ev.target.closest('[data-enq-k5-mo-add]'); if (!f) return;
            ev.preventDefault(); const ref = refOf(f); if (!ref || ro()) return;
            const q = f.elements.q.value.trim(); if (!q) return H.fail(f.elements.q, T('Écris une somme ou une mesure.'));
            return H.saveC(ref, x => { x.rows = [...arr(x.rows), {id: uid('r'), q: q.slice(0, 120)}].slice(0, 30); }, T('« {q} » ajouté', {q}));
        });
        try { window.speechSynthesis?.addEventListener?.('voiceschanged', () => page.querySelectorAll('[data-enq-cbody]').forEach(el => { const c = H.getC(el.dataset.enqCbody); if (c?.kind === 'read') rerender(el.dataset.enqCbody); })); } catch (_) {}
    }

    const X = ext.blocsCommuns;
    if (!X?.add) { console.warn('LCNDA : heritage-blocs-communs.js doit être chargé avant heritage-blocs-communs5.js'); return; }
    X.add({KINDS, HOSTS, GROUPS, GROUP, ENQ_SECTIONS, ENQ_GROUP, LIB, NOPART, WIDE, TOP, fresh, skeleton, body, bind, prep, reportCss});
    ext.blocsCommuns5 = {KINDS, HOSTS, LIB, NOPART, WIDE, TOP, GROUP, ENQ_GROUP, fresh, skeleton, body, moneyRow, tileXY}; // pour les essais
})();
