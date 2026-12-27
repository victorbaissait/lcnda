/**
 * 📦 Colis (maquette docs/design/colis.html ; serveur lib/colis.php ; style assets/css/colis.css ; textes assets/i18n/src/colis.tsv).
 * Envoyer à quelqu'un qui a l'app un mélange (recueil, album, photos, vidéos, sons, documents, textes, panier, enquête, et tout ce
 * qu'un module inscrit dans le registre ext.colis.register) AVEC les vrais fichiers, en un ou plusieurs fichiers .lcnda-colis.
 *
 * Où : « 📦 Mettre dans un colis » dans les ⋯ (et le clic droit) d'un recueil, d'un album, d'un texte, d'un panier, d'une enquête,
 *   d'une fiche, et des documents montrés ; Réglages → 📤 Partager → 📦 Colis (le carnet, « ⤒ Ouvrir un colis », 📮 demander,
 *   📂 dossier qui reçoit, 📊 chiffres, 🧭 qui a quoi) ; un .lcnda-colis (ou .lcnda-demande-colis) lâché n'importe où dans l'app.
 * Rien ne part par Internet : les parts sont enregistrées où l'on veut (la fenêtre « Enregistrer sous » de l'app).
 * Consultation (kiosque) et invités : on peut REGARDER un colis (lu ici, dans la page, par zip.js), jamais le ranger ni en fabriquer.
 * Réglages retenus (jamais le mot de passe) : localStorage « genealogie-colis » (le brouillon, la taille des parts, le nom d'envoyeur).
 *
 * Registre : ext.colis.register({type, icon, label, words, list() → [{id, title, sub}], exportItem(id) → {title, icon, data, media:[n°]},
 *   importItem(data, {media, from, title}) → {ref, title, undo}}) — exportItem applique lui-même les règles (vivants avec accord,
 *   confidentiel jamais, notes seulement si demandées : opts.notes) ; les médias passent de toute façon par les règles du serveur.
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {}, UI = () => window.LCNDA_UI || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (m, k) => (A().toast ? A().toast(m, k) : console.info(m));
    const undoToast = (m, o) => (A().undoToast ? A().undoToast(m, o) : toast(m));
    const ro = () => !!window.LCNDA_GUEST || !!document.body?.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly');
    const S = () => A().state || {};
    const KEY = 'genealogie-colis';
    const MB = 1048576, GB = 1073741824;
    const prefs = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch (_) { return {}; } };
    const setPrefs = o => { try { localStorage.setItem(KEY, JSON.stringify({...prefs(), ...o})); } catch (_) {} };
    const get = (a, q = {}) => A().api(a, q);
    const post = (a, body = {}) => A().api(a, {}, {method: 'POST', body}).then(r => r?.result ?? r);
    const nf = n => Number(n || 0).toLocaleString(window.LCNDA_I18N?.lang || 'fr-FR');
    const size = n => (n >= GB ? `${(n / GB).toLocaleString('fr-FR', {maximumFractionDigits: 2})} ${T('Go')}` : n >= MB ? `${(n / MB).toLocaleString('fr-FR', {maximumFractionDigits: 1})} ${T('Mo')}` : `${Math.max(1, Math.round((n || 0) / 1024))} ${T('Ko')}`);
    const dateFr = s => { const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? `${m[3]}/${m[2]}/${m[1]}` : String(s || ''); };
    const gParam = () => (typeof window.LCNDA_GENEALOGY === 'string' ? `&g=${encodeURIComponent(window.LCNDA_GENEALOGY)}` : '');
    const clean = s => String(s ?? '').replace(/\s+/g, ' ').trim();
    /** un JSON reçu : jamais __proto__, constructor, prototype */
    const safeJson = text => JSON.parse(text, (k, v) => (k === '__proto__' || k === 'constructor' || k === 'prototype' ? undefined : v));

    /* ═════════ ✂️ les tailles de part (texte de la maquette) ═════════ */
    const SIZES = [
        ['0', 'Pas de découpe', 0, 'un seul fichier, le plus simple', 'peut être trop gros pour une clé USB ou un mail'],
        ['25', '25 Mo', 25 * MB, 'passe en pièce jointe de mail', 'beaucoup de parts'],
        ['100', '100 Mo', 100 * MB, 'passe sur la plupart des sites d’envoi gratuits', 'plusieurs parts à donner'],
        ['1024', '1 Go', GB, 'passe sur une petite clé USB et dans la plupart des transferts de gros fichiers', 'trop lourd pour un mail'],
        ['4096', '4 Go', 4 * GB, 'passe sur toute clé USB', 'trop lourd pour un mail et certains transferts'],
        ['custom', 'Autre…', null, 'tu choisis la taille', 'à toi de vérifier où ça passe'],
    ];
    const LANGS = {fr: 'Français', en: 'English', es: 'Español', de: 'Deutsch', it: 'Italiano', pt: 'Português', pl: 'Polski', nl: 'Nederlands'};

    /* ═════════ le registre ═════════ */
    const TYPES = new Map();
    const colis = ext.colis = Object.assign(ext.colis || {}, {
        register(def) { if (def && /^[a-z0-9_-]{2,40}$/.test(def.type || '') && !TYPES.has(def.type)) TYPES.set(def.type, def); return colis; },
        types: () => [...TYPES.values()],
        type: t => TYPES.get(t) || null,
    });
    // les sortes rangées par le serveur (lib/colis.php) : la liste vient des écrans existants
    const SERVER_TYPES = [
        {type: 'recueil', icon: '📚', label: 'Recueils', words: 'registre pages cahier', list: async () => ((await get('recueils', {q: ''})).recueils || []).map(r => ({id: r.id, title: r.title, sub: T('{n} pages', {n: r.pages || 0})}))},
        {type: 'album', icon: '🖼', label: 'Albums', words: 'photos album', list: async () => ((await get('albums', {op: 'list'})).albums || []).map(a => ({id: a.id, title: a.title, sub: T('{n} photos', {n: a.n || a.count || 0})}))},
        {type: 'text', icon: '📝', label: 'Textes', words: 'texte document traitement', list: async () => ((await get('textdocs')).items || []).map(d => ({id: d.id, title: d.name, sub: ''}))},
        {type: 'basket', icon: '🧺', label: 'Paniers', words: 'panier', list: async () => ((await get('cx_basket', {all: 1})).baskets || []).filter(b => !b.archived).map(b => ({id: b.id, title: b.name, sub: ''}))},
        {type: 'investigation', icon: '🔎', label: 'Enquêtes', words: 'enquete dossier recherche', list: async () => ((await get('investigations', {status: 'all'})).investigations || (await get('investigations', {status: 'all'})).items || []).map(i => ({id: i.id, title: i.title, sub: i.status || ''}))},
        {type: 'person', icon: '👤', label: 'Photos et documents d’une fiche', words: 'fiche personne photos', pick: true},
    ];
    SERVER_TYPES.forEach(t => colis.register({...t, server: true}));

    /* ═════════ le brouillon (ce qu'on a mis dans le colis depuis les menus) ═════════ */
    const draft = () => { const d = prefs().draft; return d && Array.isArray(d.src) ? {src: d.src.filter(x => typeof x === 'string').slice(0, 300), extras: (Array.isArray(d.extras) ? d.extras : []).slice(0, 200)} : {src: [], extras: []}; };
    const setDraft = d => setPrefs({draft: {src: [...new Set(d.src)], extras: d.extras}});
    /** ajoute une chose au colis en cours et ouvre la fenêtre */
    colis.add = (kind, id, o = {}) => {
        if (ro()) return toast(T('Mode consultation : on peut regarder un colis, pas en fabriquer.'), 'error');
        const d = draft();
        const ty = TYPES.get(kind);
        if (ty && !ty.server) { if (!d.extras.some(x => x.type === kind && String(x.id) === String(id))) d.extras.push({type: kind, id, title: clean(o.title || '').slice(0, 120), icon: ty.icon}); }
        else { const k = kind === 'media' ? `media:${[].concat(id).map(Number).filter(Boolean).join('-')}` : `${kind}:${Number(id)}`; if (!d.src.includes(k)) d.src.push(k); }
        setDraft(d);
        return openBuilder(o);
    };

    /* ═════════ petites fenêtres ═════════ */
    function modal({title, body, cls = '', wide = true, buttons = [], onOpen = null, eyebrow = 'COLIS'}) {
        const dlg = document.createElement('dialog');
        dlg.className = `modal cl-modal ${cls}${wide ? ' is-wide' : ''}`;
        dlg.innerHTML = `<form method="dialog" class="cl-form"><div class="modal-head"><div><span class="eyebrow">${esc(T(eyebrow))}</span><h2>${esc(title)}</h2></div><button type="button" class="icon-button" data-cl-x aria-label="${esc(T('Fermer'))}">×</button></div>
            <div class="cl-body" data-cl-body>${body}</div><div class="modal-actions cl-acts" data-cl-acts>${buttons.map(([k, l, c = 'secondary']) => `<button type="button" class="button ${c}" data-cl-btn="${esc(k)}">${esc(l)}</button>`).join('')}</div></form>`;
        document.body.appendChild(dlg);
        dlg.addEventListener('close', () => { dlg.dispatchEvent(new CustomEvent('cl-closed')); dlg.remove(); });
        dlg.querySelector('[data-cl-x]').addEventListener('click', () => dlg.close());
        dlg.querySelector('form').addEventListener('submit', e => e.preventDefault());
        dlg.showModal();
        onOpen?.(dlg);
        return dlg;
    }
    const askPassword = (name, wrong = false) => new Promise(res => {
        let done = false;
        const dlg = modal({title: `🔒 ${T('Mot de passe du colis')}`, wide: false, body: `<p>${esc(T('« {n} » est protégé par un mot de passe.', {n: name}))}</p>${wrong ? `<p class="cl-bad">${esc(T('Mot de passe incorrect.'))}</p>` : ''}
            <label class="cl-f">${esc(T('Mot de passe'))}<input type="password" data-cl-pw autocomplete="off"></label>`, buttons: [['', T('Annuler')], ['ok', T('Ouvrir'), 'primary']],
        onOpen: d => { const i = d.querySelector('[data-cl-pw]'); setTimeout(() => i.focus(), 30); i.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); d.querySelector('[data-cl-btn="ok"]').click(); } }); }});
        dlg.querySelector('[data-cl-acts]').addEventListener('click', e => { const b = e.target.closest('[data-cl-btn]'); if (!b) return; done = true; const v = dlg.querySelector('[data-cl-pw]').value; dlg.close(); res(b.dataset.clBtn === 'ok' && v ? v : null); });
        dlg.addEventListener('cl-closed', () => { if (!done) res(null); });
    });
    const download = (url, name) => { const a = document.createElement('a'); a.href = url; if (name) a.download = name; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove(); };
    const downloadBlob = (blob, name) => { const u = URL.createObjectURL(blob); download(u, name); setTimeout(() => URL.revokeObjectURL(u), 60000); };

    /* ═════════ 📦 Préparer un colis ═════════ */
    let building = null;
    async function openBuilder(o = {}) {
        if (ro()) return toast(T('Mode consultation : on peut regarder un colis, pas en fabriquer.'), 'error');
        if (building?.dlg?.open) { await building.reload(o); return building.dlg; }
        const P = prefs();
        const st = {to: o.to ?? P.lastTo ?? '', items: null, on: new Set(), off: new Set(), exclude: new Set(), personsOn: true, personsOff: new Set(), living: new Set(), consent: new Map(), extras: [], suite: !!o.suite,
            part: P.part ?? '1024', custom: P.custom || 50, opts: {gps: true, notes: false, sender: true, reduce: false, credits: true, nodiffuse: false, readme: true, persons: true, ...(P.opts || {}), lang: P.lang || window.LCNDA_I18N?.lang || 'fr'},
            from: P.from || '', message: o.message || '', password: '', name: ''};
        const dlg = modal({title: `📦 ${T('Préparer un colis')}`, cls: 'cl-build', body: `<div data-cl-main>${UI().spinner ? UI().spinner(T('Je regarde ce qui peut partir…')) : esc(T('Je regarde ce qui peut partir…'))}</div>`,
            buttons: [['cancel', T('Annuler'), 'secondary is-ter'], ['make', T('⤓ Fabriquer le colis'), 'primary']]});
        const $ = s => dlg.querySelector(s);
        building = {dlg, reload: async (o2 = {}) => { if (o2.to) st.to = o2.to; if (o2.suite) st.suite = true; await load(); }};
        dlg.addEventListener('cl-closed', () => { if (building?.dlg === dlg) building = null; });
        const recipients = () => st.to.split(/[;,\n]/).map(clean).filter(Boolean).slice(0, 20);
        async function load() {
            const d = draft();
            try {
                st.items = d.src.length ? await get('colis_items', {src: d.src.join(','), to: recipients()[0] || ''}) : {groups: [], media: {}, persons: [], never: [], total: 0};
            } catch (e) { $('[data-cl-main]').innerHTML = UI().notice ? UI().notice('error', e.message) : esc(e.message); return; }
            st.extras = d.extras;
            if (o.preselectMedia) { st.items.groups.forEach(g => { if (!g.files.some(m => o.preselectMedia.includes(m))) st.off.add(g.key); }); }
            paint();
        }
        const groupOn = g => !st.off.has(g.key);
        const chosenMedia = () => { const s = new Set(); (st.items?.groups || []).forEach(g => { if (groupOn(g)) g.files.forEach(m => { if (!st.exclude.has(m)) s.add(m); }); }); return s; };
        const suiteSet = () => new Set(st.items?.suite?.media || []);
        const total = () => { const s = chosenMedia(), su = st.suite ? suiteSet() : null; let t = 0; s.forEach(m => { if (!su || su.has(m)) t += st.items.media[m]?.size || 0; }); return t; };
        const partBytes = () => { const s = SIZES.find(x => x[0] === st.part); return s?.[0] === 'custom' ? Math.max(1, Number(st.custom) || 1) * MB : (s?.[2] || 0); };
        function paint() {
            const it = st.items, rec = recipients();
            const gRows = it.groups.map(g => `<label class="cl-it${groupOn(g) ? '' : ' is-off'}"><input type="checkbox" data-cl-g="${esc(g.key)}" ${groupOn(g) ? 'checked' : ''}><span class="cl-ic" aria-hidden="true">${esc(g.icon || '📦')}</span><span class="cl-tx"><b>${esc(g.title)}</b><small>${esc([g.sub, T('{n} fichiers', {n: g.files.length})].filter(Boolean).join(' · '))}</small></span><span class="cl-sz">${esc(size(g.size || 0))}</span><button type="button" class="cl-rm" data-cl-rm="${esc(g.key)}" aria-label="${esc(T('Retirer du colis'))}" title="${esc(T('Retirer du colis'))}">×</button></label>`).join('');
            const xRows = st.extras.map((x, i) => `<div class="cl-it"><span class="cl-ic" aria-hidden="true">${esc(x.icon || '📦')}</span><span class="cl-tx"><b>${esc(x.title || x.type)}</b><small>${esc(T(TYPES.get(x.type)?.label || x.type))}</small></span><button type="button" class="cl-rm" data-cl-xrm="${i}" aria-label="${esc(T('Retirer du colis'))}">×</button></div>`).join('');
            const dead = it.persons.filter(p => !p.living), living = it.persons.filter(p => p.living);
            const pRow = dead.length ? `<label class="cl-it"><input type="checkbox" data-cl-persons ${st.personsOn ? 'checked' : ''}><span class="cl-ic" aria-hidden="true">👤</span><span class="cl-tx"><b>${esc(T('{n} personnes vues sur les photos', {n: dead.length}))}</b><small>${esc(dead.slice(0, 3).map(p => p.name).join(', '))}${dead.length > 3 ? '…' : ''} · ${esc(T('décédées, non confidentielles'))}</small></span><span class="cl-sz">&lt;1 ${esc(T('Mo'))}</span></label>` : '';
            const lRows = living.map(p => { const on = st.living.has(p.id), cs = st.consent.get(p.id) || new Set();
                return `<label class="cl-it"><input type="checkbox" data-cl-liv="${p.id}" ${on ? 'checked' : ''}><span class="cl-ic" aria-hidden="true">👤</span><span class="cl-tx"><b>${esc(p.name)}</b> <span class="cl-pill is-w">${esc(T('vivante'))}</span><small>${esc(T('pas cochée d’office : à cocher une par une'))}</small></span><span class="cl-sz">&lt;1 ${esc(T('Mo'))}</span></label>
                ${on ? `<div class="cl-miss cl-viv" data-cl-vivwarn="${p.id}">⚠️ ${esc(T('{n} est vivante.', {n: p.name}))}<small>${esc(T('Ses nom, dates, lieux et photos partiront dans le colis. Une fois donné, on ne peut plus le reprendre : demande-lui son accord avant. Ses notes et sa vie privée (adresse, téléphone, santé) ne partent pas.'))}</small>
                    ${(rec.length > 1 ? rec : ['']).map(r => `<label class="cl-ok"><input type="checkbox" data-cl-consent="${p.id}" data-cl-for="${esc(r)}" ${cs.has(r) ? 'checked' : ''}> ${esc(r ? T('Elle/Il est d’accord pour {r}, je l’envoie', {r}) : T('Elle/Il est d’accord, je l’envoie'))}</label>`).join('')}</div>` : ''}`; }).join('');
            const nRows = it.never.slice(0, 30).map(n => `<label class="cl-it is-off"><input type="checkbox" disabled><span class="cl-ic" aria-hidden="true">🔒</span><span class="cl-tx"><b>${esc(n.title)}</b> <span class="cl-pill is-no">${esc(T('confidentiel'))}</span><small>${esc(T('ne part jamais'))} · ${esc(T(n.why))}</small></span><span class="cl-sz">—</span></label>`).join('');
            const empty = !it.groups.length && !st.extras.length;
            const sent = it.sent && st.items.sent.media.some(m => chosenMedia().has(m)) ? `<p class="cl-note">📒 ${esc(T('Déjà envoyé à {to} le {d} : {n} de ces photos.', {to: it.sent.to, d: dateFr(it.sent.at), n: it.sent.n}))} <button type="button" class="cl-link" data-cl-dropsent>${esc(T('Les retirer du colis'))}</button></p>` : '';
            const suite = it.suite ? `<label class="cl-it cl-suite"><input type="checkbox" data-cl-suite ${st.suite ? 'checked' : ''}><span class="cl-ic" aria-hidden="true">🔁</span><span class="cl-tx"><b>${esc(T('Colis de suite'))}</b><small>${esc(T('seulement ce qui est nouveau depuis le dernier colis à {to} ({d}) : {n} éléments', {to: it.suite.to, d: dateFr(it.suite.at), n: it.suite.n}))}</small></span></label>` : '';
            const sz = SIZES.find(x => x[0] === st.part) || SIZES[3], pb = partBytes(), tot = total(), nParts = pb ? Math.max(1, Math.ceil(tot / pb)) : 1;
            $('[data-cl-main]').innerHTML = `
                <label class="cl-f">${esc(T('Pour qui ?'))}<input type="text" data-cl-to value="${esc(st.to)}" maxlength="400" placeholder="${esc(T('ex. Paul LACOMBE (plusieurs : séparés par des virgules)'))}"></label>
                <div><p class="cl-tag">${esc(T('Dans le colis'))}</p>
                ${empty ? `<p class="cl-empty">${esc(T('Le colis est vide. Ajoute un recueil, un album, des photos, un texte, un panier…'))}</p>` : ''}
                <div class="cl-items" data-cl-items>${gRows}${xRows}${pRow}${lRows}${nRows}</div>
                <div class="cl-tot"><span>${esc(T('Total'))}</span><span>≈ ${esc(size(tot))}</span></div>
                <button type="button" class="button secondary cl-add" data-cl-addmore>＋ ${esc(T('Ajouter autre chose…'))}</button></div>
                ${sent}${suite}
                <label class="cl-f">✉️ ${esc(T('Un petit mot (facultatif)'))}<textarea rows="2" data-cl-msg maxlength="2000">${esc(st.message)}</textarea></label>
                <div><p class="cl-tag">✂️ ${esc(T('Découper le colis s’il est lourd'))}</p>
                <div class="cl-seg" role="group" aria-label="${esc(T('Taille des parts'))}">${SIZES.map(([k, l]) => `<button type="button" data-cl-size="${k}" aria-pressed="${st.part === k}">${esc(T(l))}</button>`).join('')}</div>
                ${st.part === 'custom' ? `<label class="cl-f cl-custom">${esc(T('Taille d’une part (Mo)'))}<input type="number" min="1" max="16384" step="1" data-cl-custom value="${esc(st.custom)}"></label>` : ''}
                <p class="cl-pc"><span class="y">✓ ${esc(T(sz[3]))}</span> · <span class="n">✗ ${esc(T(sz[4]))}</span></p></div>
                <div><p class="cl-tag">${esc(nParts > 1 ? T('Résultat : environ {n} parts', {n: nParts}) : T('Résultat : 1 seul fichier'))}</p>
                <p class="cl-pc">${esc(T('Une photo ou une vidéo n’est jamais coupée en deux si elle tient dans une part : chaque part s’ouvre seule. Un fichier plus gros qu’une part est coupé en morceaux, recollés à l’arrivée quand toutes ses parts sont là.'))} 🛡️ ${esc(T('Chaque part a son empreinte : une part abîmée en route est repérée.'))}</p></div>
                <details class="cl-adv" data-cl-adv${P.advOpen ? ' open' : ''}><summary>⚙️ ${esc(T('Réglages avancés'))} ▸</summary>
                    <div class="cl-row">
                        ${[['gps', 'Retirer la position GPS des photos'], ['notes', 'Mettre aussi mes notes'], ['sender', 'Écrire « envoyé par » dans le colis'], ['reduce', 'Réduire les photos (plus léger)'], ['credits', '©️ Garder l’auteur et la licence de chaque photo'], ['nodiffuse', '🚫 « Merci de ne pas diffuser ces photos »'], ['readme', '📄 Mettre un LISEZ-MOI (lisible sans l’app)']]
                .map(([k, l]) => `<label><input type="checkbox" data-cl-opt="${k}" ${st.opts[k] ? 'checked' : ''}> ${esc(T(l))}</label>`).join('')}
                    </div>
                    ${st.opts.nodiffuse ? `<p class="cl-pc">${esc(T('C’est une demande de confiance, affichée sur chaque photo chez celui qui reçoit : pas un verrou.'))}</p>` : ''}
                    <div class="cl-grid">
                        ${st.opts.sender ? `<label class="cl-f">${esc(T('Ton nom (pour « envoyé par »)'))}<input type="text" data-cl-from value="${esc(st.from)}" maxlength="120"></label>` : ''}
                        ${st.opts.readme ? `<label class="cl-f">${esc(T('Langue du LISEZ-MOI'))}<select data-cl-lang>${Object.entries(LANGS).map(([k, v]) => `<option value="${k}" ${st.opts.lang === k ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></label>` : ''}
                        <label class="cl-f">🔒 ${esc(T('Mot de passe (facultatif)'))}<input type="password" data-cl-pw value="${esc(st.password)}" autocomplete="new-password"></label>
                    </div>
                    <p class="cl-pc"><span class="y">✓ ${esc(T('illisible sans le mot de passe'))}</span> · <span class="n">✗ ${esc(T('perdu, il n’y a aucun moyen de rouvrir le colis'))}</span></p>
                    ${st.password ? `<p class="cl-note">📱 ${esc(T('Donne le mot de passe autrement que par le même mail : SMS ou téléphone.'))}</p>` : ''}
                </details>
                <p class="cl-note">${esc(T('L’app n’envoie rien par Internet. Tu donnes les fichiers comme tu veux : clé USB, mail, ton propre cloud.'))}</p>
                <div data-cl-progress></div>`;
            $('[data-cl-btn="make"]').textContent = nParts > 1 ? T('⤓ Fabriquer les {n} parts', {n: nParts}) : T('⤓ Fabriquer le colis');
            $('[data-cl-btn="make"]').disabled = empty;
        }
        dlg.addEventListener('input', e => {
            const t = e.target;
            if (t.matches('[data-cl-to]')) { st.to = t.value; return; }
            if (t.matches('[data-cl-msg]')) { st.message = t.value; return; }
            if (t.matches('[data-cl-from]')) { st.from = t.value; return; }
            if (t.matches('[data-cl-pw]')) { const had = !!st.password; st.password = t.value; if (had !== !!st.password) { paint(); const i = $('[data-cl-pw]'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); } return; }
            if (t.matches('[data-cl-custom]')) { st.custom = Math.max(1, Math.min(16384, Number(t.value) || 1)); }
        });
        dlg.addEventListener('change', e => {
            const t = e.target;
            if (t.matches('[data-cl-to]')) { st.to = t.value; load(); return; }
            if (t.matches('[data-cl-g]')) { t.checked ? st.off.delete(t.dataset.clG) : st.off.add(t.dataset.clG); }
            else if (t.matches('[data-cl-persons]')) st.personsOn = t.checked;
            else if (t.matches('[data-cl-liv]')) { const id = Number(t.dataset.clLiv); t.checked ? st.living.add(id) : st.living.delete(id); }
            else if (t.matches('[data-cl-consent]')) { const id = Number(t.dataset.clConsent), s = st.consent.get(id) || new Set(); t.checked ? s.add(t.dataset.clFor) : s.delete(t.dataset.clFor); st.consent.set(id, s); return; }
            else if (t.matches('[data-cl-suite]')) st.suite = t.checked;
            else if (t.matches('[data-cl-opt]')) st.opts[t.dataset.clOpt] = t.checked;
            else if (t.matches('[data-cl-lang]')) { st.opts.lang = t.value; return; }
            else if (t.matches('[data-cl-custom]')) { st.custom = Math.max(1, Math.min(16384, Number(t.value) || 1)); }
            else return;
            paint();
        });
        dlg.addEventListener('toggle', e => { if (e.target.matches?.('[data-cl-adv]')) setPrefs({advOpen: e.target.open}); }, true);
        dlg.addEventListener('click', async e => {
            const b = e.target.closest('button'); if (!b) return;
            if (b.dataset.clSize) { st.part = b.dataset.clSize; paint(); return; }
            if (b.dataset.clRm) { e.preventDefault(); const d = draft(); d.src = d.src.filter(k => k !== b.dataset.clRm); setDraft(d); await load(); return; }
            if (b.dataset.clXrm) { const d = draft(); d.extras.splice(Number(b.dataset.clXrm), 1); setDraft(d); await load(); return; }
            if (b.matches('[data-cl-dropsent]')) { (st.items.sent?.media || []).forEach(m => st.exclude.add(m)); toast(T('{n} photos déjà envoyées retirées du colis.', {n: st.items.sent.n})); paint(); return; }
            if (b.matches('[data-cl-addmore]')) { const r = await pickMore(); if (r) await load(); return; }
            if (b.dataset.clBtn === 'cancel') { dlg.close(); return; }
            if (b.dataset.clBtn === 'make') make(b);
        });
        async function make(btn) {
            const rec = recipients(); const targets = rec.length ? rec : [''];
            // ⚠️ une personne vivante cochée sans « d'accord » (pour chacun) : on ne fabrique pas
            for (const id of st.living) { const cs = st.consent.get(id) || new Set(); const need = rec.length > 1 ? rec : ['']; if (!need.every(r => cs.has(r))) { toast(T('Coche « Elle/Il est d’accord, je l’envoie » pour chaque personne vivante, ou décoche-la.'), 'error'); dlg.querySelector(`[data-cl-vivwarn="${id}"]`)?.scrollIntoView({block: 'center'}); return; } }
            setPrefs({part: st.part, custom: st.custom, opts: Object.fromEntries(Object.entries(st.opts).filter(([k]) => k !== 'lang')), lang: st.opts.lang, from: st.from, lastTo: st.to});
            btn.disabled = true; $('[data-cl-btn="cancel"]').disabled = true;
            const prog = $('[data-cl-progress]');
            const results = [];
            try {
                // les choses des modules (registre) : exportées maintenant, avec leurs règles
                const extras = [];
                for (const x of st.extras) {
                    const ty = TYPES.get(x.type); if (!ty?.exportItem) continue;
                    const r = await ty.exportItem(x.id, {notes: st.opts.notes}); if (!r) { toast(T('« {t} » ne peut plus être mis dans le colis : remets-le.', {t: x.title || x.type}), 'error'); continue; }
                    extras.push({type: x.type, ref: Number(x.id) || 0, title: r.title || x.title, icon: r.icon || ty.icon, data: r.data, media: (r.media || []).map(Number).filter(Boolean)});
                }
                const su = st.suite && st.items.suite ? suiteSet() : null;
                const exclude = [...st.exclude, ...(su ? [...chosenMedia()].filter(m => !su.has(m)) : [])];
                for (const to of targets) {
                    const consent = [...st.living].filter(id => (st.consent.get(id) || new Set()).has(rec.length > 1 ? to : ''));
                    prog.innerHTML = `<div class="cl-prog"><b>${esc(to ? T('Colis pour {to}', {to}) : T('Colis'))}</b><div class="cl-bar"><i style="width:2%"></i></div><small data-cl-ptxt>${esc(T('Je prépare…'))}</small></div>`;
                    const b0 = await post('colis_build', {src: draft().src.filter(k => !st.off.has(k)), extras, to, from: st.from, message: st.message, part: partBytes(), password: st.password, exclude,
                        consent, persons_off: st.personsOn ? [] : st.items.persons.filter(p => !p.living).map(p => p.id), opts: {...st.opts, persons: st.personsOn}, name: ''});
                    let r;
                    do {
                        r = await post('colis_step', {token: b0.token, password: st.password});
                        const pct = r.phase === 'prep' ? Math.round((r.done / Math.max(1, r.total)) * 60) : 60 + Math.round((r.done / Math.max(1, r.total)) * 40);
                        prog.querySelector('i').style.width = `${Math.max(2, pct)}%`;
                        prog.querySelector('[data-cl-ptxt]').textContent = r.phase === 'prep' ? T('Empreintes et vignettes : {d} sur {n} fichiers', {d: r.done, n: r.total}) : T('Part {d} sur {n} écrite', {d: r.done, n: r.total});
                    } while (r.phase !== 'done');
                    results.push({to, token: b0.token, parts: r.parts, code: r.code, living: r.living, names: r.names});
                }
            } catch (err) { prog.innerHTML = UI().notice ? UI().notice('error', err.message) : esc(err.message); btn.disabled = false; $('[data-cl-btn="cancel"]').disabled = false; return; }
            setDraft({src: [], extras: []});
            showMade(dlg, results, {password: !!st.password, from: st.from, groups: st.items.groups.filter(groupOn)});
        }
        await load();
        return dlg;
    }

    /** le colis est prêt : ⤓ chaque part, 🔑 le code, 🏷 l'étiquette, 🗓 le rappel */
    function showMade(dlg, results, info) {
        dlg.querySelector('h2').textContent = `📦 ${T('Le colis est prêt')}`;
        dlg.querySelector('[data-cl-body]').innerHTML = results.map((r, i) => `<section class="cl-made" data-cl-made="${i}">
            ${r.to ? `<p class="cl-tag">${esc(T('Pour {to}', {to: r.to}))}</p>` : ''}
            <div class="cl-parts">${r.parts.map(p => `<div class="cl-part"><code>${esc(p.name)}</code><span class="cl-sz">${esc(size(p.size))}</span><a class="button secondary" data-cl-dl href="api.php?action=colis_dl&token=${esc(r.token)}&n=${p.n}${esc(gParam())}" download="${esc(p.name)}">⤓ ${esc(T('Enregistrer'))}</a></div>`).join('')}</div>
            <p class="cl-code">🔑 ${esc(T('Code de vérification'))} : <b data-cl-code>${esc(r.code)}</b></p>
            <p class="cl-pc">${esc(T('Si c’est le même code chez toi et chez l’envoyeur, le colis vient bien de lui et n’a pas été modifié. Comparez-le par un autre moyen que le colis (téléphone) : sinon il ne prouve rien.'))}</p>
            ${r.living ? `<p class="cl-pc">⚠️ ${esc(T('Contient {n} personne(s) vivante(s), envoyée(s) avec leur accord.', {n: r.living}))}</p>` : ''}
            ${r.names ? `<p class="cl-pc">✂️ ${esc(T('{what} par « [nom retiré] »', {what: A().plural ? A().plural(r.names, 'nom de personne vivante remplacé', 'noms de personnes vivantes remplacés') : r.names}))}</p>` : ''}
            <div class="cl-btns"><button type="button" class="button secondary" data-cl-label="${i}">🏷 ${esc(T('Étiquette à imprimer'))}</button>${r.to ? `<button type="button" class="button secondary" data-cl-remind="${i}">🗓 ${esc(T('Me rappeler d’envoyer les nouveautés'))}</button>` : ''}</div></section>`).join('')
            + (info.password ? `<p class="cl-note">📱 ${esc(T('Donne le mot de passe autrement que par le même mail : SMS ou téléphone.'))}</p>` : '')
            + `<p class="cl-note">${esc(T('Les parts restent prêtes deux jours sur cet ordinateur. L’app n’envoie rien : donne-les comme tu veux.'))}</p>`;
        const acts = dlg.querySelector('[data-cl-acts]'); acts.innerHTML = `<button type="button" class="button primary" data-cl-done>${esc(T('Fermer'))}</button>`;
        acts.querySelector('[data-cl-done]').addEventListener('click', () => dlg.close());
        dlg.querySelector('[data-cl-body]').addEventListener('click', async e => {
            const l = e.target.closest('[data-cl-label]'); if (l) { printLabel(results[Number(l.dataset.clLabel)], info); return; }
            const rm = e.target.closest('[data-cl-remind]'); if (rm) { remind(results[Number(rm.dataset.clRemind)].to); }
        });
    }

    /** 🏷 l'étiquette d'une clé USB : contenu, envoyeur, date, code (et son QR) */
    function printLabel(r, info) {
        const qr = ext.qr?.svg ? (() => { try { return ext.qr.svg(r.code, {quiet: 2}); } catch (_) { return ''; } })() : '';
        const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${esc(T('Étiquette du colis'))}</title><style>@page{size:A6 landscape;margin:8mm}body{font:12px/1.35 system-ui,sans-serif;color:#111}.c{border:2px solid #111;padding:10px;display:flex;gap:10px}.q svg{width:28mm;height:28mm}h1{font-size:16px;margin:0 0 4px}.k{font:700 18px ui-monospace,monospace;letter-spacing:.08em}ul{margin:4px 0;padding-left:16px}</style></head><body><div class="c"><div><h1>📦 ${esc(T('Colis LCNDA'))}</h1>
            <div>${esc([info.from ? T('envoyé par {who}', {who: info.from}) : '', r.to ? T('pour {to}', {to: r.to}) : '', new Date().toLocaleDateString('fr-FR')].filter(Boolean).join(' · '))}</div>
            <ul>${info.groups.slice(0, 8).map(g => `<li>${esc(`${g.icon || '📦'} ${g.title}`)}</li>`).join('')}</ul>
            <div>${esc(T('{n} part(s)', {n: r.parts.length}))} · 🔑 <span class="k">${esc(r.code)}</span></div><small>${esc(T('Ouvrir dans l’app LCNDA : glisser le fichier dans sa fenêtre.'))}</small></div>${qr ? `<div class="q">${qr}</div>` : ''}</div></body></html>`;
        if (UI().printDocument) UI().printDocument(html, {title: T('Étiquette du colis')});
        else { const w = window.open('', '_blank'); if (w) { w.document.write(html); w.document.close(); } }
    }

    /** 🗓 un rappel « envoyer les nouveautés à X » dans N mois (les rappels de l'app ; rien n'est envoyé tout seul) */
    function remind(to) {
        const dlg = modal({title: `🗓 ${T('Rappel')}`, wide: false, body: `<label class="cl-f">${esc(T('Me rappeler d’envoyer les nouveautés à {to} dans', {to}))}<select data-cl-months>${[1, 2, 3, 6, 12].map(n => `<option value="${n}" ${n === 3 ? 'selected' : ''}>${esc(T('{n} mois', {n}))}</option>`).join('')}</select></label>
            <p class="cl-pc">${esc(T('Un simple rappel dans tes rappels : le jour venu, Réglages → 📤 Partager → 📦 Colis → « 🔁 Colis de suite ». Rien ne part tout seul.'))}</p>`,
        buttons: [['', T('Annuler')], ['ok', T('Ajouter le rappel'), 'primary']]});
        dlg.querySelector('[data-cl-acts]').addEventListener('click', async e => {
            const b = e.target.closest('[data-cl-btn]'); if (!b) return;
            if (b.dataset.clBtn !== 'ok') { dlg.close(); return; }
            b.disabled = true; // double clic : un seul rappel
            const d = new Date(); d.setMonth(d.getMonth() + Number(dlg.querySelector('[data-cl-months]').value || 3));
            try { await post('save_standalone_reminder', {title: T('📦 Envoyer les nouveautés à {to}', {to}), notes: T('Réglages → 📤 Partager → 📦 Colis → « 🔁 Colis de suite » pour {to}.', {to}), reminder_mode: 'on', reminder_due_at: new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10), reminder_category: 'autre'}); toast(T('🗓 Rappel ajouté pour le {d}.', {d: d.toLocaleDateString('fr-FR')})); dlg.close(); }
            catch (err) { b.disabled = false; toast(err.message, 'error'); }
        });
    }

    /** ＋ Ajouter autre chose… : toutes les sortes inscrites, avec une recherche */
    function pickMore() {
        return new Promise(res => {
            let added = false;
            const types = colis.types().filter(t => t.list || t.pick || t.choose);
            const dlg = modal({title: `＋ ${T('Ajouter autre chose…')}`, body: `<input type="search" class="cl-search" data-cl-q placeholder="${esc(T('Chercher…'))}" aria-label="${esc(T('Chercher'))}">
                <div class="cl-types" data-cl-types>${types.map(t => `<button type="button" class="cl-type" data-cl-type="${esc(t.type)}" data-words="${esc(`${T(t.label)} ${t.words || ''}`.toLowerCase())}"><span aria-hidden="true">${esc(t.icon)}</span> ${esc(T(t.label))}</button>`).join('')}</div><div data-cl-list></div>`,
            buttons: [['', T('Fermer')]]});
            dlg.addEventListener('cl-closed', () => res(added));
            dlg.querySelector('[data-cl-acts]').addEventListener('click', () => dlg.close());
            const fold = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
            dlg.querySelector('[data-cl-q]').addEventListener('input', e => { const q = fold(e.target.value); dlg.querySelectorAll('[data-cl-type]').forEach(b => { b.hidden = !!q && !fold(b.dataset.words).includes(q); }); dlg.querySelectorAll('[data-cl-pick]').forEach(b => { b.hidden = !!q && !fold(b.textContent).includes(q); }); });
            dlg.addEventListener('click', async e => {
                const tb = e.target.closest('[data-cl-type]'), pb = e.target.closest('[data-cl-pick]');
                if (tb) {
                    const t = TYPES.get(tb.dataset.clType); const box = dlg.querySelector('[data-cl-list]');
                    if (t.choose) { let got = []; try { got = (await t.choose()) || []; } catch (err) { toast(err.message, 'error'); return; } if (got.length) { const d = draft(); got.forEach(x => d.extras.push({type: t.type, id: x.id, title: clean(x.title).slice(0, 120), icon: t.icon})); setDraft(d); added = true; dlg.close(); } return; }
                    if (t.pick) { const it = await (window.LCNDA_PICKER || A()).openPicker?.({kind: 'person', title: T('Les photos de qui ?')}); if (it?.id) { const d = draft(); d.src.push(`person:${Number(it.id)}`); setDraft(d); added = true; dlg.close(); } return; }
                    box.innerHTML = UI().spinner ? UI().spinner('') : '…';
                    try { const L = await t.list(); box.innerHTML = L.length ? `<div class="cl-items">${L.slice(0, 500).map(x => `<button type="button" class="cl-it cl-pickrow" data-cl-pick="${esc(t.type)}" data-id="${esc(x.id)}" data-title="${esc(x.title)}"><span class="cl-ic" aria-hidden="true">${esc(t.icon)}</span><span class="cl-tx"><b>${esc(x.title)}</b><small>${esc(x.sub || '')}</small></span><span class="cl-sz">＋</span></button>`).join('')}</div>` : `<p class="cl-empty">${esc(T('Rien de cette sorte pour l’instant.'))}</p>`; }
                    catch (err) { box.innerHTML = UI().notice ? UI().notice('error', err.message) : esc(err.message); }
                    return;
                }
                if (pb) {
                    const t = TYPES.get(pb.dataset.clPick), d = draft();
                    if (t.server) { const k = `${t.type}:${Number(pb.dataset.id)}`; if (!d.src.includes(k)) d.src.push(k); }
                    else if (!d.extras.some(x => x.type === t.type && String(x.id) === pb.dataset.id)) d.extras.push({type: t.type, id: pb.dataset.id, title: pb.dataset.title, icon: t.icon});
                    setDraft(d); added = true; pb.disabled = true; pb.querySelector('.cl-sz').textContent = '✓';
                }
            });
        });
    }

    /* ═════════ ⤒ recevoir ═════════ */
    const isColis = f => /\.lcnda-colis$/i.test(f?.name || '');
    const isAsk = f => /\.lcnda-demande-colis$/i.test(f?.name || '');
    const RX = new Map(); // colis id → {files: {n: File}, password, model}
    const zipNs = async () => { const z = await window.LCNDA_ARCHIVER?._load?.zip?.(); if (!z) throw new Error(T('L’outil d’archives n’est pas chargé.')); return z; };
    /** lire une part ici, dans la page (consultation, et pour 👀 regarder) : colis.json, colis-global.json, vignettes */
    async function readLocal(file, password = '') {
        const z = await zipNs();
        const reader = new z.ZipReader(new z.BlobReader(file));
        const entries = await reader.getEntries();
        const ok = /^(LISEZ-MOI\.html|colis\.json|colis-global\.json|f\/m\d{1,10}(\.[a-z0-9]{1,5})?(\.p\d{1,6})?|v\/m\d{1,10}\.jpg)$/;
        if (entries.length > 50000 || entries.some(e => !ok.test(e.filename) || e.filename.includes('..'))) throw new Error(T('Colis refusé : il contient un nom de fichier interdit.'));
        const byName = new Map(entries.map(e => [e.filename, e]));
        const m = byName.get('colis.json'), g = byName.get('colis-global.json');
        if (!m || !g) throw new Error(T('Ce fichier n’est pas un colis LCNDA.'));
        if (m.encrypted && !password) { const e = new Error('pw'); e.needsPassword = true; throw e; }
        const opt = password ? {password} : {};
        let mt, gb;
        try { mt = await m.getData(new z.TextWriter(), opt); gb = await g.getData(new z.Uint8ArrayWriter(), opt); }
        catch (err) { if (!m.encrypted) throw new Error(T('Cette part est abîmée ou incomplète : redemande-la à l’envoyeur.')); const e = new Error(T('Mot de passe incorrect.')); e.needsPassword = true; e.wrong = true; throw e; }
        if (m.uncompressedSize > 32 * MB || g.uncompressedSize > 48 * MB) throw new Error(T('Colis refusé : manifeste trop gros.'));
        const manifest = safeJson(mt), global = safeJson(new TextDecoder().decode(gb));
        if (manifest?.format !== 'lcnda-colis' || global?.format !== 'lcnda-colis-global' || manifest.id !== global.id) throw new Error(T('Ce fichier n’est pas un colis LCNDA.'));
        let code = '';
        try { if (crypto?.subtle) { const hex = async u8 => [...new Uint8Array(await crypto.subtle.digest('SHA-256', u8))].map(b => b.toString(16).padStart(2, '0')).join(''); const gsha = await hex(gb); if (gsha === manifest.global_sha) code = codeOf(await hex(new TextEncoder().encode(`${manifest.id}\n${manifest.parts_digest.join('\n')}\n${gsha}`))); } } catch (_) {}
        const thumbs = {};
        for (const t of (manifest.thumbs || []).slice(0, 400)) { const e = byName.get(t.path); if (e && e.uncompressedSize < 300000) { try { thumbs[t.f] = URL.createObjectURL(new Blob([await e.getData(new z.Uint8ArrayWriter(), opt)], {type: 'image/jpeg'})); } catch (_) {} } }
        return {manifest, global, code, thumbs, reader, byName};
    }
    /** une part relue : les vignettes (blob:) de l’ancienne lecture sont libérées */
    const dropThumbs = (old, now) => { if (!old || old === now) return; Object.values(old.thumbs || {}).forEach(u => { try { URL.revokeObjectURL(u); } catch (_) {} }); };
    const ALPHA = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
    function codeOf(hex) { const bits = hex.slice(0, 8).split('').map(c => parseInt(c, 16).toString(2).padStart(4, '0')).join(''); let s = ''; for (let i = 0; i < 6; i++) s += ALPHA[parseInt(bits.slice(i * 5, i * 5 + 5), 2) % ALPHA.length]; return `${s.slice(0, 3)}-${s.slice(3)}`; }

    /** envoyer une part au serveur par morceaux (jamais tout le fichier en mémoire), avec l'avancement */
    async function upload(file, onProgress) {
        let chunk = 4 * MB; try { chunk = (await get('colis_state')).chunk || chunk; } catch (_) {}
        const {up} = await post('colis_recv_begin', {size: file.size});
        for (let off = 0; off < file.size; off += chunk) {
            const r = await fetch(`api.php?action=colis_recv_chunk&up=${up}&off=${off}${gParam()}`, {method: 'POST', headers: {'Content-Type': 'application/octet-stream', 'X-CSRF-Token': S().csrf, ...(typeof window.LCNDA_GENEALOGY === 'string' ? {'X-Genealogy': window.LCNDA_GENEALOGY} : {})}, body: file.slice(off, off + chunk)});
            const j = await r.json().catch(() => ({error: T('Réponse illisible du serveur')}));
            if (!r.ok || j.error) throw new Error(j.error || `Erreur ${r.status}`);
            onProgress?.(Math.min(1, (off + chunk) / file.size));
        }
        return up;
    }

    /** ⤒ ouvrir des fichiers : des parts de colis (et des demandes) */
    colis.openFiles = async files => {
        files = [...(files || [])];
        for (const f of files.filter(isAsk)) await openAsk(f);
        const parts = files.filter(isColis);
        if (!parts.length) { if (!files.some(isAsk)) toast(T('Ce fichier n’est pas un colis LCNDA.'), 'error'); return; }
        for (const f of parts) await receivePart(f);
    };
    async function receivePart(file, fromInbox = null) {
        const k = ro();
        const box = await progressBox(T('Ouverture de « {n} »…', {n: file?.name || fromInbox}));
        try {
            let local = null, pw = '';
            if (file) {
                for (let tries = 0; ; tries++) { try { local = await readLocal(file, pw); break; } catch (e) { if (!e.needsPassword && !k) { local = null; break; } if (!e.needsPassword || tries > 4) throw e; pw = await askPassword(file.name, !!e.wrong); if (!pw) { box.close(); return; } } } // hors consultation, le serveur vérifie et nomme la part abîmée
            }
            const id = local?.manifest.id;
            if (k) { // consultation : regarder seulement, rien n'est envoyé au serveur
                const rx = RX.get(id) || {files: {}, password: pw, local: {}}; rx.files[local.manifest.part] = file; dropThumbs(rx.local[local.manifest.part], local); rx.local[local.manifest.part] = local; rx.password = pw || rx.password; RX.set(id, rx);
                box.close(); return showReceived(id);
            }
            let r;
            if (file) {
                const up = await upload(file, p => box.set(p * 0.8, T('Envoi dans l’app : {p} %', {p: Math.round(p * 100)})));
                box.set(0.85, T('🛡️ Vérification des empreintes…'));
                r = await post('colis_recv_open', {up, password: pw});
            } else {
                r = await post('colis_inbox_open', {name: fromInbox, password: pw});
                while (r.needs_password) { pw = await askPassword(fromInbox); if (!pw) { box.close(); return; } r = await post('colis_recv_open', {up: r.up, password: pw}); }
            }
            box.close();
            if (r.damaged) { damagedNotice(r); return; }
            const rx = RX.get(r.colis_id) || {files: {}, password: pw, local: {}};
            if (file) { rx.files[r.part] = file; if (local) { dropThumbs(rx.local[r.part], local); rx.local[r.part] = local; } }
            rx.password = pw || rx.password; rx.verified = {...(rx.verified || {}), [r.part]: true}; RX.set(r.colis_id, rx);
            await showReceived(r.colis_id);
        } catch (e) { box.close(); toast(e.message, 'error'); }
    }
    function damagedNotice(r) {
        modal({title: `⚠️ ${T('Part abîmée')}`, wide: false, body: `<div class="cl-miss">⚠️ ${esc(r.why || T('Cette part est abîmée.'))}<small>${esc(T('Les autres parts ne sont pas touchées : redemande seulement celle-là à l’envoyeur.'))}</small></div>`, buttons: [['', T('Fermer'), 'primary']],
            onOpen: d => d.querySelector('[data-cl-acts]').addEventListener('click', () => d.close())});
    }
    async function progressBox(text) {
        const d = modal({title: `📦 ${T('Colis reçu')}`, wide: false, body: `<div class="cl-prog"><small data-t>${esc(text)}</small><div class="cl-bar"><i style="width:3%"></i></div></div>`, buttons: []});
        return {close: () => { try { d.close(); } catch (_) {} }, set: (p, t) => { d.querySelector('i').style.width = `${Math.round(p * 100)}%`; if (t) d.querySelector('[data-t]').textContent = t; }};
    }

    const RXDLG = new Map();
    async function showReceived(id) {
        const rx = RX.get(id); if (!rx) return;
        let pv = null;
        if (!ro()) { try { pv = await post('colis_recv_preview', {colis_id: id, password: rx.password || ''}); } catch (e) { toast(e.message, 'error'); return; } }
        const loc = Object.values(rx.local || {})[0];
        const g = pv?.global || loc?.global; if (!g) return;
        const N = pv ? pv.parts : loc.manifest.parts;
        const present = pv ? pv.present : Object.keys(rx.local).map(Number).sort((a, b) => a - b);
        const missing = pv ? pv.missing : Array.from({length: N}, (_, i) => i + 1).filter(n => !present.includes(n));
        const where = {}; if (!pv) Object.values(rx.local).forEach(l => l.manifest.entries.forEach(e => { (where[e.f] ||= new Set()).add(e.k); }));
        const avail = f => (pv ? !!pv.available[f] : (() => { const ch = Number(g.files[f]?.chunks || 0), s = where[f]; return !!s && (ch ? Array.from({length: ch}, (_, i) => i + 1).every(k => s.has(k)) : s.has(0)); })());
        const thumbs = pv ? pv.thumbs : Object.assign({}, ...Object.values(rx.local).map(l => l.thumbs));
        const code = pv?.code || loc?.code || '';
        const dups = pv?.dups || {};
        const st = RXDLG.get(id) || {keep: new Set(), dup: 'skip', persons: {}};
        const groups = (g.groups || []).filter(x => x && typeof x === 'object');
        groups.forEach(x => { if (!st.init) st.keep.add(x.key); });
        Object.entries(g.persons || {}).forEach(([pk]) => { if (!(pk in st.persons)) { const m = pv?.matches?.[pk]?.[0]; st.persons[pk] = m ? `link:${m.id}` : 'new'; } });
        st.init = true; RXDLG.set(id, st);
        const gState = x => { const fs = x.files || [], ok = fs.filter(avail), d = fs.filter(f => dups[f]); return {n: fs.length, ok: ok.length, dup: d.length, waiting: fs.length && !ok.length && x.kind !== 'extra', fs}; };
        const fileLine = f => { const m = g.files[f] || {}; return [m.credit || m.licence ? `© ${[m.credit, m.licence].filter(Boolean).join(', ')}` : '', g.nodiffuse ? `🚫 ${T('à ne pas diffuser')}` : ''].filter(Boolean).join(' · '); };
        const rows = groups.map(x => { const s = gState(x), first = s.fs.find(f => thumbs[f]);
            const pill = s.waiting ? `<span class="cl-pill is-w">${esc(T('en attente'))}</span>` : s.dup ? `<span class="cl-pill is-w">${esc(T('{n} en double', {n: s.dup}))}</span>` : `<span class="cl-pill is-ok">${esc(T('nouveau'))}</span>`;
            const sub = s.waiting ? T('dans une part qui manque') : [s.n ? (s.dup ? T('{a} nouvelles · {b} déjà chez toi', {a: s.ok - s.dup, b: s.dup}) : T('{n} fichiers', {n: s.ok})) : '', s.ok < s.n && !s.waiting ? T('{n} dans une part qui manque', {n: s.n - s.ok}) : '', s.fs[0] ? fileLine(s.fs[0]) : ''].filter(Boolean).join(' · ');
            return `<label class="cl-it${s.waiting ? ' is-off' : ''}"><input type="checkbox" data-cl-keep="${esc(x.key)}" ${s.waiting || ro() ? 'disabled' : st.keep.has(x.key) ? 'checked' : ''}>${first ? `<img class="cl-th" src="${esc(thumbs[first])}" alt="">` : `<span class="cl-ic" aria-hidden="true">${esc(x.icon || '📦')}</span>`}<span class="cl-tx"><b>${esc(`${x.icon || '📦'} ${x.title || ''}`)}</b><small>${esc(sub)}</small></span>${pill}</label>`; }).join('');
        const persons = Object.entries(g.persons || {}).slice(0, 300).map(([pk, p]) => { const name = `${p.first || ''} ${String(p.last || '').toUpperCase()}`.trim(), m = pv?.matches?.[pk] || [], ch = st.persons[pk] || 'new';
            const yrs = [p.birth?.year || (String(p.birth?.date || '').match(/\d{4}/) || [])[0], p.death?.year || (String(p.death?.date || '').match(/\d{4}/) || [])[0]].filter(Boolean).join('-');
            return `<div class="cl-it"><span class="cl-tx"><b>${esc(name)}${yrs ? ` (${esc(yrs)})` : ''}</b>${p.living ? ` <span class="cl-pill is-w">${esc(T('vivante'))}</span>` : ''}<small>${esc(m[0] ? T('c’est sans doute ta fiche {n}{y}{pl}', {n: m[0].name, y: m[0].years ? `, ${m[0].years}` : '', pl: m[0].place ? `, ${m[0].place}` : ''}) : T('pas trouvé chez toi'))}</small></span>
                ${ro() ? '' : `<span class="cl-seg"><button type="button" data-cl-pch="${esc(pk)}" data-v="${m[0] ? `link:${m[0].id}` : 'pick'}" aria-pressed="${ch.startsWith('link:')}">${esc(m[0] ? T('Relier') : T('Relier…'))}</button><button type="button" data-cl-pch="${esc(pk)}" data-v="new" aria-pressed="${ch === 'new'}">${esc(T('Nouvelle'))}</button><button type="button" data-cl-pch="${esc(pk)}" data-v="skip" aria-pressed="${ch === 'skip'}">${esc(T('Laisser'))}</button></span>`}</div>`; }).join('');
        const nKeep = groups.filter(x => st.keep.has(x.key) && !gState(x).waiting).length;
        const body = `<p class="cl-from">${esc([g.from ? T('de {who}', {who: g.from}) : '', dateFr(g.made)].filter(Boolean).join(' · '))}</p>
            ${g.message ? `<p class="cl-note cl-msg">✉️ « ${esc(g.message)} »</p>` : ''}
            ${g.living ? `<p class="cl-miss">⚠️ ${esc(T('Contient {n} personne(s) vivante(s) : leur fiche reste marquée vivante chez toi.', {n: g.living}))}</p>` : ''}
            ${missing.length ? `<div class="cl-miss">⚠️ ${esc(missing.length === 1 ? T('Il manque la part {n} sur {N}', {n: missing[0], N}) : T('Il manque les parts {l} sur {N}', {l: missing.join(', '), N}))}<small>${esc(T('Tu peux déjà prendre ce qui est dans les parts reçues, ou ajouter les autres et tout prendre d’un coup.'))} ${pv ? `🛡️ ${esc(T('Parts vérifiées : intactes.'))}` : esc(T('En consultation, les parts ne sont pas vérifiées.'))}</small></div>
                <div class="cl-seg"><label class="button secondary cl-addpart">⤒ ${esc(missing.length === 1 ? T('Ajouter la part {n}…', {n: missing[0]}) : T('Ajouter une part…'))}<input type="file" accept=".lcnda-colis" multiple hidden data-k-direct data-cl-addpart></label></div>` : `<p class="cl-ok2">🛡️ ${esc(pv ? T('Toutes les parts sont là et vérifiées : intactes.') : T('Toutes les parts sont là.'))}</p>`}
            ${code ? `<p class="cl-code">🔑 ${esc(T('Code de vérification'))} : <b data-cl-code>${esc(code)}</b> <small>${esc(T('Si c’est le même code chez toi et chez l’envoyeur, le colis vient bien de lui et n’a pas été modifié (à comparer par téléphone, pas par le même mail).'))}</small></p>` : ''}
            ${pv?.already ? `<p class="cl-note">📒 ${esc(T('Déjà rangé le {d}.', {d: dateFr(pv.already)}))}</p>` : ''}
            ${ro() ? (UI().notice ? UI().notice('info', T('Mode consultation : on peut regarder le colis, pas le ranger dans la base.')) : '') : ''}
            <div><p class="cl-tag">${esc(T('Ce que tu veux garder'))}</p><div class="cl-items">${rows || `<p class="cl-empty">—</p>`}</div></div>
            ${persons ? `<div><p class="cl-tag">👤 ${esc(T('Les personnes des photos'))}</p><div class="cl-items">${persons}</div></div>` : ''}
            ${!ro() && Object.keys(dups).length ? `<div><p class="cl-tag">${esc(T('Les doublons'))}</p><div class="cl-seg" role="group" aria-label="${esc(T('Doublons'))}"><button type="button" data-cl-dup="skip" aria-pressed="${st.dup === 'skip'}">${esc(T('Ne pas les reprendre'))}</button><button type="button" data-cl-dup="both" aria-pressed="${st.dup === 'both'}">${esc(T('Garder les deux'))}</button></div></div>` : ''}
            ${ro() ? '' : `<p class="cl-note">${esc(T('Chaque chose gardée porte « 📦 reçu de {who}, le {d} ». Après l’import, « ↶ Annuler » enlève tout ce qui vient du colis.', {who: g.from || T('l’envoyeur'), d: new Date().toLocaleDateString('fr-FR')}))}</p>`}`;
        let dlg = document.querySelector(`dialog.cl-recv[data-id="${id}"]`);
        const buttons = [['close', T('Fermer'), 'secondary is-ter'], ['look', T('👀 Regarder sans ranger')], ...(ro() ? [] : [['keep', nKeep ? T('✓ Garder les {n} cochés', {n: nKeep}) : T('✓ Garder'), 'primary']])];
        if (!dlg) {
            dlg = modal({title: `📦 ${T('Colis reçu')}`, cls: 'cl-recv', body, buttons});
            dlg.dataset.id = id;
            dlg.addEventListener('change', async e => {
                const t = e.target;
                if (t.matches('[data-cl-keep]')) { t.checked ? st.keep.add(t.dataset.clKeep) : st.keep.delete(t.dataset.clKeep); showReceived(id); }
                if (t.matches('[data-cl-addpart]')) { const fs = [...t.files]; for (const f of fs) await receivePart(f); }
            });
            dlg.addEventListener('click', async e => {
                const b = e.target.closest('button'); if (!b) return;
                if (b.dataset.clPch) { let v = b.dataset.v; if (v === 'pick') { const it = await (window.LCNDA_PICKER || A()).openPicker?.({kind: 'person', title: T('Relier à quelle fiche ?')}); if (!it?.id) return; v = `link:${Number(it.id)}`; } st.persons[b.dataset.clPch] = v; showReceived(id); return; }
                if (b.dataset.clDup) { st.dup = b.dataset.clDup; showReceived(id); return; }
                if (b.dataset.clBtn === 'close') { dlg.close(); return; }
                if (b.dataset.clBtn === 'look') { look(id, g, avail, !!pv); return; }
                if (b.dataset.clBtn === 'keep') importNow(id, g, b);
            });
        } else {
            dlg.querySelector('[data-cl-body]').innerHTML = body;
            dlg.querySelector('[data-cl-acts]').innerHTML = buttons.map(([k, l, c = 'secondary']) => `<button type="button" class="button ${c}" data-cl-btn="${esc(k)}">${esc(l)}</button>`).join('');
        }
    }

    async function importNow(id, g, btn) {
        const rx = RX.get(id), st = RXDLG.get(id);
        const keep = [...st.keep]; if (!keep.length) { toast(T('Coche au moins une chose à garder.'), 'error'); return; }
        btn.disabled = true;
        try {
            const r = await post('colis_import', {colis_id: id, password: rx.password || '', keep, dup: st.dup, persons: st.persons});
            // les choses des modules (registre) : rangées par leur module
            const undos = [], done = [], files = [];
            for (const x of r.extras || []) {
                const ty = TYPES.get(x.type);
                if (!ty?.importItem) continue;
                try { const res = await ty.importItem(x.data, {media: x.media, map: r.media_map || {}, from: r.from, title: x.title}); if (res?.undo) undos.push(res.undo); if (res?.file) files.push(res.file); done.push({type: x.type, ref: res?.ref ?? '', title: x.title}); } catch (err) { toast(`${x.title} : ${err.message}`, 'error'); }
            }
            if (done.length) { try { await post('colis_extra_done', {log_id: r.log_id, items: done}); } catch (_) {} }
            document.querySelector(`dialog.cl-recv[data-id="${id}"]`)?.close();
            const c = r.created || {};
            undoToast(T('📦 Colis rangé : {m} fichiers, {p} personnes, {g} ensembles', {m: c.media || 0, p: c.persons || 0, g: (c.groups || 0) + done.length}), {icon: '📦', undo: async () => { for (const u of undos.reverse()) { try { await u(); } catch (_) {} } await post('colis_undo', {log_id: r.log_id}); A().refreshCurrentView?.(); }});
            afterImport(id, r, files);
        } catch (e) { btn.disabled = false; toast(e.message, 'error'); }
    }
    function afterImport(id, r, files = []) {
        const dlg = modal({title: `📦 ${T('Colis rangé')}`, wide: false, body: `<p>${esc(T('Tout ce qui vient du colis porte « 📦 reçu de {who} ».', {who: r.from || T('l’envoyeur')}))}</p>${r.created?.skipped_dups ? `<p class="cl-pc">${esc(T('{n} doublons pas repris.', {n: r.created.skipped_dups}))}</p>` : ''}${r.created?.refused ? `<p class="cl-pc">${esc(T('{n} fichiers refusés (type non accepté).', {n: r.created.refused}))}</p>` : ''}${files.length ? `<p class="cl-tag">${esc(T('Fichiers d’outils à ouvrir'))}</p><ul class="cl-list">${files.map((f, i) => `<li><span>📎 ${esc(f.name)}<small> — ${esc(T(f.hint || ''))}</small></span><button type="button" class="button small secondary" data-cl-tf="${i}">⤓ ${esc(T('Enregistrer'))}</button></li>`).join('')}</ul>` : ''}`,
            buttons: [['close', T('Fermer')], ...(r.from ? [['reply', T('↩️ Répondre par un colis'), 'primary']] : [])]});
        dlg.querySelector('[data-cl-acts]').addEventListener('click', e => { const b = e.target.closest('[data-cl-btn]'); if (!b) return; dlg.close(); if (b.dataset.clBtn === 'reply') reply(id); });
        dlg.querySelector('[data-cl-body]').addEventListener('click', e => { const b = e.target.closest('[data-cl-tf]'); if (!b) return; const f = files[Number(b.dataset.clTf)]; downloadBlob(new Blob([f.text], {type: 'application/json'}), f.name); });
    }
    /** ↩️ répondre : la fenêtre du colis, le nom déjà mis, et ce qui a été ajouté depuis (identifications, photos des mêmes personnes, du même jour) */
    async function reply(colisId) {
        let r; try { r = await get('colis_reply', {colis_id: colisId}); } catch (e) { toast(e.message, 'error'); return; }
        const ids = (r.media || []).map(x => x.id);
        if (ids.length) { const d = draft(); d.src.push(`media:${ids.join('-')}`); setDraft(d); }
        else toast(T('Rien de neuf depuis ce colis pour l’instant : ajoute ce que tu veux.'));
        openBuilder({to: r.to || '', message: ''});
    }

    /** 👀 regarder sans ranger : photos, vidéos, sons, textes ; un document se télécharge, un HTML ne s'affiche jamais */
    async function look(id, g, avail, server) {
        const rx = RX.get(id);
        const files = Object.entries(g.files || {}).filter(([f]) => avail(f)).slice(0, 2000);
        const dlg = modal({title: `👀 ${T('Regarder sans ranger')}`, cls: 'cl-look', body: `<p class="cl-pc">${esc(T('Rien n’est rangé dans ta généalogie : on regarde seulement.'))}</p><div class="cl-grid2" data-cl-grid></div>`, buttons: [['', T('Fermer'), 'primary']]});
        dlg.querySelector('[data-cl-acts]').addEventListener('click', () => dlg.close());
        const urls = [];
        dlg.addEventListener('cl-closed', () => urls.forEach(u => URL.revokeObjectURL(u)));
        const grid = dlg.querySelector('[data-cl-grid]');
        const MIME = {jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', avif: 'image/avif', mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg', m4a: 'audio/mp4', flac: 'audio/flac', pdf: 'application/pdf', txt: 'text/plain', md: 'text/plain', csv: 'text/plain'};
        const local = async (f, meta) => { // les octets lus ici, dans la page (parts ouvertes dans cette séance)
            const z = await zipNs(); const ext2 = meta.ext ? `.${meta.ext}` : ''; const ch = Number(meta.chunks || 0); const blobs = [];
            const names = ch ? Array.from({length: ch}, (_, i) => `f/${f}${ext2}.p${i + 1}`) : [`f/${f}${ext2}`];
            for (const n of names) {
                let found = null;
                for (const [part, file] of Object.entries(rx.files || {})) { const l = rx.local?.[part] || (rx.local[part] = await readLocal(file, rx.password || '')); if (l.byName.get(n)) { found = l.byName.get(n); break; } }
                if (!found) return null;
                blobs.push(await found.getData(new z.BlobWriter(), rx.password ? {password: rx.password} : {}));
            }
            return new Blob(blobs, {type: MIME[meta.ext] || 'application/octet-stream'});
        };
        for (const [f, meta] of files) {
            const cell = document.createElement('figure'); cell.className = 'cl-cell'; grid.appendChild(cell);
            const cap = `<figcaption>${esc(meta.title || f)}${meta.credit || meta.licence ? `<small>© ${esc([meta.credit, meta.licence].filter(Boolean).join(', '))}</small>` : ''}${g.nodiffuse ? `<small>🚫 ${esc(T('à ne pas diffuser'))}</small>` : ''}</figcaption>`;
            const url = server && !rx.password ? `api.php?action=colis_view&colis_id=${id}&f=${f}${gParam()}` : null;
            const kind = MIME[meta.ext]?.split('/')[0] || 'other';
            const getUrl = async () => { if (url) return url; const b = await local(f, meta); if (!b) return null; const u = URL.createObjectURL(b); urls.push(u); return u; };
            if (kind === 'image') { const u = await getUrl(); cell.innerHTML = u ? `<img src="${esc(u)}" alt="" loading="lazy">${cap}` : cap; }
            else if (kind === 'video' || kind === 'audio') { cell.innerHTML = `<button type="button" class="button secondary">${kind === 'video' ? '🎞' : '🎧'} ${esc(T('Lire', {ctx: 'play'}))}</button>${cap}`; cell.querySelector('button').addEventListener('click', async () => { const u = await getUrl(); if (!u) return; const el = document.createElement(kind); el.controls = true; el.src = u; cell.querySelector('button').replaceWith(el); el.play?.().catch(() => {}); }); }
            else if (meta.ext === 'txt' || meta.ext === 'md' || meta.ext === 'csv') { cell.innerHTML = `<button type="button" class="button secondary">📄 ${esc(T('Lire', {ctx: 'texte'}))}</button>${cap}`; cell.querySelector('button').addEventListener('click', async () => { const b = url ? await (await fetch(url)).blob() : await local(f, meta); if (!b) return; const pre = document.createElement('pre'); pre.className = 'cl-pre'; pre.textContent = (await b.text()).slice(0, 200000); cell.querySelector('button').replaceWith(pre); }); }
            else { cell.innerHTML = `<button type="button" class="button secondary">⤓ ${esc(T('Télécharger'))}</button>${cap}`; cell.querySelector('button').addEventListener('click', async () => { if (url) { download(url, `${meta.title || f}.${meta.ext || 'bin'}`); return; } const b = await local(f, meta); if (b) downloadBlob(new Blob([b], {type: 'application/octet-stream'}), `${meta.title || f}.${meta.ext || 'bin'}`); }); }
        }
        // les textes du colis (traitement de texte) : leur texte seul, jamais leur HTML
        (g.groups || []).filter(x => x.kind === 'text').forEach(x => { const cell = document.createElement('figure'); cell.className = 'cl-cell is-text'; const html = (x.data?.doc?.sections || []).map(s => String(s.html || '')).join('\n'); const tmp = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html'); cell.innerHTML = `<pre class="cl-pre"></pre><figcaption>📝 ${esc(x.title)}</figcaption>`; cell.querySelector('pre').textContent = (tmp.body.textContent || '').slice(0, 200000); grid.appendChild(cell); });
        (g.groups || []).filter(x => x.kind === 'recueil').forEach(x => { const cell = document.createElement('figure'); cell.className = 'cl-cell is-text'; cell.innerHTML = `<pre class="cl-pre"></pre><figcaption>📚 ${esc(x.title)}</figcaption>`; cell.querySelector('pre').textContent = (x.data?.pages || []).map((p, i) => `${p.label || `p. ${i + 1}`}\n${p.transcription || ''}`).join('\n\n').slice(0, 200000); grid.appendChild(cell); });
    }

    /* ═════════ 📮 demander un colis ═════════ */
    function askDialog() {
        const P = prefs();
        const dlg = modal({title: `📮 ${T('Demander un colis')}`, body: `<p class="cl-pc">${esc(T('Un petit fichier à envoyer à quelqu’un qui a l’app : en l’ouvrant, il voit ta demande et l’app lui prépare le colis.'))}</p>
            <label class="cl-f">${esc(T('Ton nom'))}<input type="text" data-a-from value="${esc(P.from || '')}" maxlength="120"></label>
            <label class="cl-f">${esc(T('Un petit mot'))}<textarea rows="2" data-a-msg maxlength="2000"></textarea></label>
            <label class="cl-f">${esc(T('Les personnes (une par ligne : nom, et dates si tu les as)'))}<textarea rows="3" data-a-persons maxlength="4000" placeholder="Jeanne MAZAUD 1902-1987"></textarea></label>
            <div class="cl-row">${[['photos', '🖼 Photos'], ['actes', '📜 Actes'], ['textes', '📝 Textes'], ['videos', '🎞 Vidéos'], ['sons', '🎧 Sons']].map(([k, l]) => `<label><input type="checkbox" data-a-kind="${k}" ${k === 'photos' ? 'checked' : ''}> ${esc(T(l))}</label>`).join('')}</div>
            <label class="cl-f">${esc(T('Autre chose ?'))}<input type="text" data-a-free maxlength="400"></label>`,
        buttons: [['', T('Annuler')], ['ok', T('⤓ Enregistrer la demande'), 'primary']]});
        dlg.querySelector('[data-cl-acts]').addEventListener('click', e => {
            const b = e.target.closest('[data-cl-btn]'); if (!b) return;
            if (b.dataset.clBtn !== 'ok') { dlg.close(); return; }
            const v = s => dlg.querySelector(s).value.trim();
            const persons = v('[data-a-persons]').split('\n').map(clean).filter(Boolean).slice(0, 50).map(l => { const m = l.match(/^(.*?)[\s,]+(\d{3,4}(?:\s*[-–]\s*\d{3,4})?)\s*$/); return m ? {name: m[1].trim().slice(0, 120), dates: m[2]} : {name: l.slice(0, 120), dates: ''}; });
            const req = {format: 'lcnda-demande-colis', version: 1, from: v('[data-a-from]').slice(0, 120), made: new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10), message: v('[data-a-msg]').slice(0, 2000), persons, kinds: [...dlg.querySelectorAll('[data-a-kind]:checked')].map(i => i.dataset.aKind), text: v('[data-a-free]').slice(0, 400)};
            setPrefs({from: req.from});
            downloadBlob(new Blob([JSON.stringify(req, null, 1)], {type: 'application/json'}), `demande-colis${req.from ? '-' + req.from.normalize('NFD').replace(/[^\w]+/g, '-').toLowerCase().slice(0, 30) : ''}.lcnda-demande-colis`);
            toast(T('📮 Demande prête : envoie le fichier comme tu veux.')); dlg.close();
        });
    }
    async function openAsk(file) {
        let req;
        try { if (file.size > 200000) throw new Error(); req = safeJson(await file.text()); if (req?.format !== 'lcnda-demande-colis' || !Array.isArray(req.persons)) throw new Error(); } catch (_) { toast(T('Ce fichier n’est pas une demande de colis LCNDA.'), 'error'); return; }
        const from = clean(req.from).slice(0, 120), persons = req.persons.slice(0, 50).map(p => ({name: clean(p?.name).slice(0, 120), dates: clean(p?.dates).slice(0, 30)})).filter(p => p.name);
        const kinds = (Array.isArray(req.kinds) ? req.kinds : []).filter(k => ['photos', 'actes', 'textes', 'videos', 'sons'].includes(k));
        const found = [];
        if (!ro()) for (const p of persons) { try { const r = await get('colis_find_person', {name: p.name, dates: p.dates}); found.push({...p, match: r.persons || []}); } catch (_) { found.push({...p, match: []}); } }
        const dlg = modal({title: `📮 ${T('Demande de colis')}`, body: `<p class="cl-from">${esc([from ? T('de {who}', {who: from}) : '', clean(req.made).slice(0, 10)].filter(Boolean).join(' · '))}</p>
            ${req.message ? `<p class="cl-note cl-msg">✉️ « ${esc(clean(req.message).slice(0, 2000))} »</p>` : ''}
            ${kinds.length ? `<p>${esc(T('Ce qu’il voudrait : {k}', {k: kinds.map(k => T({photos: 'photos', actes: 'actes', textes: 'textes', videos: 'vidéos', sons: 'sons'}[k])).join(', ')}))}</p>` : ''}
            ${req.text ? `<p>${esc(clean(req.text).slice(0, 400))}</p>` : ''}
            <div class="cl-items">${(ro() ? persons.map(p => ({...p, match: []})) : found).map((p, i) => `<div class="cl-it"><span class="cl-tx"><b>${esc(p.name)}${p.dates ? ` (${esc(p.dates)})` : ''}</b><small>${esc(p.match?.length ? T('chez toi : {l}', {l: p.match.map(m => `${m.name}${m.years ? ` (${m.years})` : ''}${m.living ? ` — ${T('vivante')}` : ''}`).join(' ; ')}) : T('pas trouvé chez toi'))}</small></span>${p.match?.[0] ? `<input type="checkbox" data-ask-p="${p.match[0].id}" ${p.match[0].living ? '' : 'checked'} aria-label="${esc(p.name)}">` : ''}</div>`).join('')}</div>
            <p class="cl-pc">${esc(T('Les fiches confidentielles ne sont jamais proposées ; une personne vivante, seulement avec son accord, dans la fenêtre du colis.'))}</p>`,
        buttons: [['', T('Fermer')], ...(ro() ? [] : [['go', T('📦 Préparer le colis'), 'primary']])]});
        dlg.querySelector('[data-cl-acts]').addEventListener('click', e => {
            const b = e.target.closest('[data-cl-btn]'); if (!b) return;
            const ids = [...dlg.querySelectorAll('[data-ask-p]:checked')].map(i => Number(i.dataset.askP));
            dlg.close(); if (b.dataset.clBtn !== 'go') return;
            const d = draft(); ids.forEach(id => d.src.push(`person:${id}`)); setDraft(d);
            openBuilder({to: from, message: ''});
        });
    }

    /* ═════════ 📦 la page : Réglages → 📤 Partager → 📦 Colis (le carnet) ═════════ */
    const TAB = 'colis';
    ext.maintenance = ext.maintenance || {};
    const registerTab = () => { const tabs = A()?.defaultMaintenanceTabs; if (tabs && !tabs.some(t => t[0] === TAB)) tabs.push([TAB, '14e', '📦 Colis']); const k = ext.maintKeywords; if (k && !k[TAB]) k[TAB] = 'colis envoyer recevoir photos videos recueil album paquet cle usb parts carnet'; };
    registerTab(); document.addEventListener('DOMContentLoaded', registerTab, {once: true});
    colis.openPage = () => { S().maintenanceTab = TAB; A().setModule?.('maintenance'); };
    ext.maintenance[TAB] = async token => {
        const ws = A().$ ? A().$('#workspace') : document.getElementById('workspace'); if (!ws) return;
        const k = ro();
        let c = {entries: [], stats: {sent: 0, recv: 0, photos_sent: 0, photos_recv: 0, peers: []}, who_has: []}, inbox = null;
        try { c = await get('colis_carnet'); } catch (_) {}
        if (!k && /Electron/i.test(navigator.userAgent)) { try { inbox = await get('colis_inbox'); } catch (_) {} }
        if (token && S().workspaceToken && token !== S().workspaceToken) return;
        const head = UI().pageHeader ? UI().pageHeader({icon: '📦', title: T('Colis'), help: esc(T('Envoyer à quelqu’un qui a l’app un mélange de recueils, photos, vidéos, textes, paniers… avec les vrais fichiers. Rien ne part par Internet.'))}) : `<h2>📦 ${esc(T('Colis'))}</h2>`;
        const s = c.stats;
        const entry = e => `<li class="cl-log${e.state === 'undone' ? ' is-undone' : ''}" data-cl-log="${e.id}"><span class="cl-ic" aria-hidden="true">${e.dir === 'sent' ? '📤' : '📥'}</span><span class="cl-tx"><b>${esc(e.dir === 'sent' ? T('Envoyé à {who}', {who: e.peer || '—'}) : T('Reçu de {who}', {who: e.peer || '—'}))}</b><small>${esc([dateFr(e.at), e.summary, T('{n} fichiers', {n: e.files}), e.code ? `🔑 ${e.code}` : '', e.living ? T('{n} vivante(s)', {n: e.living}) : '', e.state === 'undone' ? T('retiré') : ''].filter(Boolean).join(' · '))}</small></span>
            ${k || e.state === 'undone' ? '' : `<span class="cl-lacts">${e.dir === 'recv' ? `<button type="button" class="button small secondary" data-cl-reply="${esc(e.colis_id)}">↩️ ${esc(T('Répondre'))}</button><button type="button" class="button small secondary" data-cl-from="${esc(e.colis_id)}">🧹 ${esc(T('Ce qui en vient'))}</button>` : `<button type="button" class="button small secondary" data-cl-suite="${esc(e.peer)}">🔁 ${esc(T('Colis de suite'))}</button>`}</span>`}</li>`;
        ws.innerHTML = `<section class="page cl-page" data-cl-page>${head}
            ${k && UI().notice ? UI().notice('info', T('Mode consultation : on peut regarder un colis, pas le ranger ni en fabriquer.')) : ''}
            <div class="cl-pbtns">${k ? '' : `<button type="button" class="button" data-cl-new>📦 ${esc(T('Préparer un colis'))}</button>`}<label class="button secondary">⤒ ${esc(T('Ouvrir un colis'))}<input type="file" accept=".lcnda-colis,.lcnda-demande-colis" multiple hidden data-k-direct data-cl-open></label>${k ? '' : `<button type="button" class="button secondary" data-cl-ask>📮 ${esc(T('Demander un colis'))}</button>`}</div>
            <div class="cl-stats"><div><small>${esc(T('Envoyés'))}</small><b>${nf(s.sent)}</b></div><div><small>${esc(T('Reçus'))}</small><b>${nf(s.recv)}</b></div><div><small>${esc(T('Fichiers donnés'))}</small><b>${nf(s.photos_sent)}</b></div><div><small>${esc(T('Fichiers reçus'))}</small><b>${nf(s.photos_recv)}</b></div></div>
            ${inbox ? `<section class="cl-box"><h3>📂 ${esc(T('Dossier qui reçoit tout seul'))}</h3><p class="cl-pc">${esc(T('Les parts qui arrivent dans ce dossier sont annoncées ; rien n’est rangé sans toi.'))}</p>
                <div class="cl-grid"><label class="cl-f">${esc(T('Dossier'))}<input type="text" data-cl-idir value="${esc(inbox.dir)}" placeholder="~/Téléchargements/Colis"></label><label class="cl-chk"><input type="checkbox" data-cl-ion ${inbox.enabled ? 'checked' : ''}> ${esc(T('Surveiller ce dossier'))}</label></div>
                <button type="button" class="button small secondary" data-cl-isave>${esc(T('Enregistrer'))}</button>
                ${inbox.files.length ? `<ul class="cl-list">${inbox.files.map(f => `<li><span>${f.new ? '🆕 ' : ''}${esc(f.name)} <small>${esc(size(f.size))}</small></span><button type="button" class="button small secondary" data-cl-iopen="${esc(f.name)}">${esc(T('Ouvrir'))}</button></li>`).join('')}</ul>` : ''}</section>` : ''}
            <section class="cl-box"><h3>📒 ${esc(T('Le carnet des colis'))}</h3>${c.entries.length ? `<ul class="cl-list">${c.entries.map(entry).join('')}</ul>` : `<p class="cl-empty">${esc(T('Aucun colis envoyé ni reçu pour l’instant.'))}</p>`}</section>
            ${s.peers.length ? `<section class="cl-box"><h3>📊 ${esc(T('Par personne'))}</h3><div class="data-table-wrap"><table class="data-table cl-table"><thead><tr><th>${esc(T('Qui'))}</th><th>${esc(T('Envoyés'))}</th><th>${esc(T('Reçus'))}</th><th>${esc(T('Fichiers'))}</th></tr></thead><tbody>${s.peers.map(p => `<tr><td>${esc(p.peer)}</td><td>${nf(p.sent)}</td><td>${nf(p.recv)}</td><td>${nf(p.files)}</td></tr>`).join('')}</tbody></table></div></section>` : ''}
            ${c.who_has.length ? `<section class="cl-box"><h3>🧭 ${esc(T('Qui a quoi'))}</h3><input type="search" class="cl-search" data-cl-wq placeholder="${esc(T('Chercher une photo…'))}" aria-label="${esc(T('Chercher'))}"><ul class="cl-list" data-cl-who>${c.who_has.map(w => `<li data-t="${esc(String(w.title).toLowerCase())}"><span>🖼 ${esc(w.title)}</span><small>${esc(Object.entries(w.peers).map(([p, d]) => `${p} (${dateFr(d)})`).join(', '))}</small></li>`).join('')}</ul></section>` : ''}
        </section>`;
        const root = ws.querySelector('[data-cl-page]');
        root.addEventListener('change', e => { if (e.target.matches('[data-cl-open]')) { colis.openFiles(e.target.files); e.target.value = ''; } });
        root.addEventListener('input', e => { if (e.target.matches('[data-cl-wq]')) { const q = e.target.value.toLowerCase(); root.querySelectorAll('[data-cl-who] li').forEach(li => { li.hidden = !!q && !li.dataset.t.includes(q); }); } });
        root.addEventListener('click', async e => {
            const b = e.target.closest('button'); if (!b || k) return;
            try {
                if (b.matches('[data-cl-new]')) return openBuilder();
                if (b.matches('[data-cl-ask]')) return askDialog();
                if (b.dataset.clReply) return reply(b.dataset.clReply);
                if (b.dataset.clSuite !== undefined) return openBuilder({to: b.dataset.clSuite, suite: true});
                if (b.dataset.clFrom) return fromColis(b.dataset.clFrom);
                if (b.matches('[data-cl-isave]')) { await post('colis_inbox_set', {dir: root.querySelector('[data-cl-idir]').value, enabled: root.querySelector('[data-cl-ion]').checked}); toast(T('Enregistré.')); return ext.maintenance[TAB](); }
                if (b.dataset.clIopen) return receivePart(null, b.dataset.clIopen);
            } catch (err) { toast(err.message, 'error'); }
        });
    };
    /** 🧹 tout ce qui vient d'un colis, et « Retirer tout » (↶ le range de nouveau) */
    async function fromColis(cid) {
        let r; try { r = await get('colis_from', {colis_id: cid}); } catch (e) { toast(e.message, 'error'); return; }
        const ICO = {media: '🖼', person: '👤', album: '🖼', recueil: '📚', text: '📝', basket: '🧺', investigation: '🔎', place: '📍'};
        const shown = r.items.filter(x => ICO[x.type]);
        const dlg = modal({title: `🧹 ${T('Tout ce qui vient de ce colis')}`, body: shown.length ? `<ul class="cl-list">${shown.map(x => `<li><span>${ICO[x.type]} ${esc(x.label || x.type)}</span></li>`).join('')}</ul>` : `<p class="cl-empty">${esc(T('Rien de ce colis n’est rangé.'))}</p>`,
            buttons: [['', T('Fermer')], ...(shown.length ? [['rm', T('🧹 Retirer tout'), 'danger']] : [])]});
        dlg.querySelector('[data-cl-acts]').addEventListener('click', async e => {
            const b = e.target.closest('[data-cl-btn]'); if (!b) return; dlg.close();
            if (b.dataset.clBtn !== 'rm') return;
            try {
                const x = await post('colis_remove_all', {colis_id: cid});
                for (const it of x.extras || []) { const ty = TYPES.get(it.type); try { await ty?.removeItem?.(it.ref); } catch (_) {} }
                undoToast([T('🧹 {n} éléments retirés', {n: x.undone}), x.kept ? T('{n} gardés : tu t’en es servi depuis.', {n: x.kept}) : ''].filter(Boolean).join(' · '), {icon: '🧹', undo: x.can_reimport ? async () => { const rx = RX.get(cid); await post('colis_reimport', {colis_id: cid, password: rx?.password || ''}); ext.maintenance[TAB](); } : null});
                ext.maintenance[TAB]();
            } catch (err) { toast(err.message, 'error'); }
        });
    }

    /* ═════════ « 📦 Mettre dans un colis » dans les ⋯ et le clic droit ═════════ */
    const num = v => Number(v) || 0;
    function scopeAt(t) {
        if (!(t instanceof Element)) return null;
        const row = t.closest('[data-ctx-menu], .ui-row, .ui-card, tr, li, article, [class*="-card"], [class*="-row"]') || t;
        const inRow = sel => t.closest(sel) || row.querySelector?.(sel);
        let el;
        if ((el = inRow('[data-open-recueil]'))) return {kind: 'recueil', id: num(el.dataset.openRecueil)};
        if (t.closest('.h-rc-one') && S().hRecueil?.id) return {kind: 'recueil', id: num(S().hRecueil.id)};
        if ((el = inRow('[data-alb-card], [data-alb-open], [data-alb-id]'))) { const id = num(el.dataset.albCard || el.dataset.albOpen || el.dataset.albId); if (id) return {kind: 'album', id}; }
        if ((el = t.closest('[data-et-tool="textdoc"]'))) { const id = num(el.querySelector('[data-et-open]')?.dataset.etOpen); if (id) return {kind: 'text', id}; }
        if ((el = t.closest('[data-pn-b]'))) return {kind: 'basket', id: num(el.dataset.pnB)};
        if (t.closest('[data-pn]')) { try { const s = JSON.parse(localStorage.getItem('genealogie-paniers-ouvert') || 'null'); if (s?.t === 'b' && num(s.id)) return {kind: 'basket', id: num(s.id)}; } catch (_) {} }
        if ((el = t.closest('.cx-panel'))) { const id = num(el.querySelector('[data-cx-bsel]')?.value); if (id) return {kind: 'basket', id}; }
        if ((el = inRow('[data-open-investigation]'))) return {kind: 'investigation', id: num(el.dataset.openInvestigation)};
        if ((el = inRow('[data-open-person]'))) { const id = num(el.dataset.openPerson); if (id) return {kind: 'person', id}; }
        const st = S();
        if (st.module === 'documents' && t.closest('#workspace')) { const ids = ext.onglets?.documents?.visibleIds?.() || []; if (ids.length) return {kind: 'media', id: ids.slice(0, 5000)}; }
        // les modules inscrits : un élément qui se reconnaît lui-même (registre : at(el) → id)
        for (const ty of TYPES.values()) { if (typeof ty.at === 'function') { try { const id = ty.at(t, row); if (id != null) return {kind: ty.type, id}; } catch (_) {} } }
        return null;
    }
    const menuItem = sc => ({icon: '📦', label: T('Mettre dans un colis'), help: T('avec les vrais fichiers, pour quelqu’un qui a l’app'), run: () => colis.add(sc.kind, sc.id), _colis: true});
    function ctxColis(e) {
        if (ro()) return [];
        let sc = scopeAt(e.target);
        if (!sc && e.target instanceof Element) { // clic droit sur un coin de la ligne : on la reconnaît par son ⋯, comme au clic
            const row = e.target.closest('[data-ctx-menu], .ui-row, .ui-card, tr, li, article');
            const more = row && [...row.querySelectorAll('button')].find(b => b.matches('[data-ps-more], .ui-presets-more, button[data-more], [aria-label="Plus d’actions"], [aria-label="Plus d\'actions"]') || (b.textContent || '').trim() === '⋯');
            if (more) sc = scopeAt(more);
        }
        return sc ? [menuItem(sc)] : [];
    }
    ctxColis._colis = true;
    function wire() {
        const U = UI(); if (!U.menuAt) return false;
        if (!(U.ctxExtras || []).some(f => f._colis)) (U.ctxExtras = U.ctxExtras || []).push(ctxColis);
        if (!U.menuAt._colis) {
            const orig = U.menuAt;
            U.menuAt = function (anchor, items, opts) {
                try {
                    const viaCtx = U._menuPoint && Date.now() - (U._menuPoint.t || 0) < 1500 && (U._menuPoint.extras || []).some(it => it && it._colis); // clic droit : seulement si ses extras ont déjà le colis (sinon on le prend du ⋯, comme au clic)
                    if (anchor instanceof Element && Array.isArray(items) && !viaCtx && !ro() && !anchor.closest('.ui-actmenu, .cl-modal') && !items.some(it => it && it._colis)) {
                        const sc = scopeAt(anchor); if (sc) items = [...items, '-', menuItem(sc)];
                    }
                } catch (_) {}
                return orig.call(this, anchor, items, opts);
            };
            Object.keys(orig).forEach(k => { U.menuAt[k] = orig[k]; });
            U.menuAt._colis = true;
        }
        // un clic droit qui ouvre le menu propre de la ligne (UI.contextMenu, ex. un dépouillement) : la même entrée que son ⋯
        if (U.contextMenu && !U.contextMenu._colis) {
            const origC = U.contextMenu;
            U.contextMenu = function (e, items, o) {
                try { if (e && Array.isArray(items) && !items.some(it => it && it._colis)) { const add = ctxColis(e); if (add.length) items = [...items, '-', ...add]; } } catch (_) {}
                return origC.call(this, e, items, o);
            };
            U.contextMenu._colis = true;
        }
        return true;
    }
    if (!wire()) document.addEventListener('DOMContentLoaded', () => { wire(); setTimeout(wire, 1500); }, {once: true}); else setTimeout(wire, 1500);

    /* ═════════ 🖱 un colis lâché n'importe où dans l'app (les zones de dépôt existantes gardent leurs fichiers) ═════════ */
    const maybeFiles = dt => !!dt && [...(dt.types || [])].includes('Files');
    let veil = null, veilT = 0;
    document.addEventListener('dragover', e => {
        if (e.defaultPrevented || !maybeFiles(e.dataTransfer) || document.querySelector('dialog[open]:not(.cl-modal)')) return;
        const items = [...(e.dataTransfer.items || [])].filter(i => i.kind === 'file');
        if (items.length && items.some(i => i.type && i.type !== 'application/octet-stream' && i.type !== 'application/json')) return;
        e.preventDefault(); try { e.dataTransfer.dropEffect = 'copy'; } catch (_) {}
        if (!veil) { veil = document.createElement('div'); veil.className = 'cl-veil'; veil.setAttribute('aria-hidden', 'true'); veil.innerHTML = `<b>📦 ${esc(T('Lâche le colis : il sera ouvert, rien n’est rangé sans toi'))}</b>`; document.body.appendChild(veil); }
        clearTimeout(veilT); veilT = setTimeout(() => { veil?.remove(); veil = null; }, 400);
    });
    document.addEventListener('drop', e => {
        veil?.remove(); veil = null;
        if (e.defaultPrevented) return;
        const files = [...(e.dataTransfer?.files || [])].filter(f => isColis(f) || isAsk(f));
        if (!files.length) return;
        e.preventDefault();
        colis.openFiles(files);
    });

    /* ═════════ 📂 le dossier qui reçoit : une annonce au lancement (jamais rangé tout seul) ═════════ */
    setTimeout(async () => {
        if (!window.GENEALOGY_READY || ro() || !/Electron/i.test(navigator.userAgent)) return;
        try { const r = await get('colis_inbox'); if (r.new) toast(T('📦 {n} part(s) de colis arrivée(s) dans ton dossier : Réglages → 📤 Partager → 📦 Colis.', {n: r.new}), 'info'); } catch (_) {}
    }, 8000);

    Object.assign(colis, {openBuilder, askDialog, receivePart, reply, printLabel, scopeAt, _codeOf: codeOf});
})();
