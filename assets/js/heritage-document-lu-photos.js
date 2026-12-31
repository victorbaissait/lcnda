/* LCNDA — 🖼 « Les photos dont il parle » : l'écran, dans « 📄 Un document ».
 * À l'étape 1, un cadre : les photos que le document cite, celles qui sont dans l'app, celles qui manquent ; on peut les donner (fichiers,
 * dossier, .zip). À l'étape 2, chaque carte montre les photos de sa phrase, et un numéro cité dans la page ouvre la photo.
 * Le moteur : app-photos-citees-core.js ; le serveur : lib/photos_citees.php (pct_*). « Ce qu'en disent tes documents » sur une photo :
 * app-document-lu-portes.js. Essai : tests/test-photos-citees.js. */
(function () {
    'use strict';
    const ext = window.LCNDA_EXT, X = ext.documentLu, {A, UI, M, T, esc, RO, api, nb, pl, toast, D} = X;
    const P = () => window.LCNDA_PHOTOS_CITEES, R = () => window.LCNDA_REGISTRE;
    const write = body => A().api('pct_write', {}, {method: 'POST', body});
    const lot = async (a, body) => { const r = await A().api(a, {}, {method: 'POST', body}); return r.result || r; };
    const IMG = /\.(jpe?g|png|webp|gif|avif|bmp|tiff?|heic|heif)$/i;
    const src = f => 'media/' + encodeURIComponent(f);
    const base = n => String(n).split('/').pop().replace(IMG, '');
    const bt = (a, t, x = '') => `<button type="button" class="button secondary small" data-pct="${a}"${x}>${t}</button>`;

    /* ═════════ les images d'une page web, lues quand le fichier est donné (rien n'est exécuté ni téléchargé) ═════════ */
    const pages = new Map();
    function lirePage(finger, u8) {
        const cs = /charset\s*=\s*["']?(iso-8859-1|windows-1252|latin1)/i.test(new TextDecoder().decode(u8.subarray(0, 2000))) ? 'windows-1252' : 'utf-8';
        pages.set(finger, P().images(new DOMParser().parseFromString(new TextDecoder(cs).decode(u8), 'text/html')));
    }

    /* ═════════ chercher les photos ═════════ */
    const etat = () => (D.pct && D.pct.model === D.model && D.pct.id === D.doc?.id ? D.pct : null);
    /** une fois par document ouvert : la promesse de ce qu'on sait de ses photos */
    function pret() {
        if (!D.model || D.demo || !D.doc?.id) return null;
        let S = etat(); if (S) return S.p;
        const o = X.photosOpt || {}; X.photosOpt = null;
        S = D.pct = {model: D.model, id: D.doc.id, source: o.from || 'auto', filtre: 'tout', max: 60, joint: new Map(), plus: new Set(), toutes: false, rows: [], cites: [], sans: new Map(), photos: new Map(), ready: false};
        S.p = charger(S);
        if (o.files?.length && !RO()) S.p.then(() => donner(S, [...o.files])); // à côté : « donner » recharge, il ne doit pas s’attendre lui-même
        return S.p;
    }
    const photo = p => ({id: p.id, name: p.title, file: p.file, thumb: p.thumb, k: p.k, r: p.r});
    /** toutes les photos de l'app qui répondent à ces numéros */
    async function partout(keys) {
        const by = new Map();
        for (let i = 0; i < keys.length; i += 500) for (const p of (await api('pct_pool', {from: 'app', nums: keys.slice(i, i + 500).join(',')})).photos || []) by.set(p.id, photo(p));
        return [...by.values()];
    }
    async function charger(S) {
        try {
            const [srv, srcs] = await Promise.all([api('pct_doc', {id: S.id}), api('pct_sources')]);
            S.rows = srv.cites || []; S.sources = srcs.sources || [];
            S.source = S.sources.find(s => s.registre && 'registre:' + s.registre === S.source)?.from || S.source; // un registre qui a fait un recueil : la liste montre ce recueil
            const d = D.doc, finger = d.finger;
            if (!pages.has(finger) && d.media && /\.html?$/i.test(d.media.file)) try { lirePage(finger, await X.fetchMedia(d.media)); } catch (_) { /* le fichier n'est plus là */ }
            // sans le fichier : les images gardées la première fois
            S.imgs = pages.get(finger) || [...new Map(S.rows.filter(r => r.how.startsWith('page')).map(r => [r.page_text + '|' + r.phrase, {name: r.page_text, texte: r.phrase}])).values()];
            const veut = new Set([...P().candidats(S.model), ...S.imgs.map(x => R().photoKey(x.name))].filter(k => k && !k.includes(',')));
            const app = await partout([...veut]);
            let pris = S.source;
            if (pris === 'auto') { // le recueil qui a le plus de numéros en commun
                const n = new Map();
                for (const p of app) for (const r of p.r || []) { const s = n.get(r) || n.set(r, new Set()).get(r); for (const k of P().cles(p)) if (veut.has(k)) s.add(k); }
                const best = [...n].sort((a, b) => b[1].size - a[1].size)[0]; pris = best?.[1].size ? 'recueil:' + best[0] : 'app';
            }
            let list = app; S.ailleurs = new Set();
            if (pris !== 'app') {
                list = ((await api('pct_pool', {from: pris})).photos || []).map(photo);
                if (S.source === 'auto') { const have = P().index(list), autres = app.filter(p => !P().cles(p).some(k => have.m.has(k))); S.ailleurs = new Set(autres.map(p => p.id)); list = [...list, ...autres]; }
            }
            S.pris = pris; S.list = list; calculer(S); await garder(S); S.erreur = '';
        } catch (e) { S.erreur = e.message || String(e); }
        S.ready = true; rafraichir(S);
    }
    function calculer(S) {
        const vues = !!X.O.vues, ix = P().index(S.list), c = P().cites(S.model, ix, vues), w = P().pageCites(S.imgs, ix, S.model), deja = new Set(c.map(x => x.id + '|' + x.b));
        S.cites = [...c, ...w.cites.filter(x => !deja.has(x.id + '|' + x.b))];
        S.photos = new Map(S.cites.map(x => [x.id, ix.by.get(x.id)]));
        S.parBloc = new Map(); for (const x of S.cites) (S.parBloc.get(x.b) || S.parBloc.set(x.b, []).get(x.b)).push(x);
        S.ecrits = P().sans(S.model, ix, vues); S.imagesSans = w.missing; S.arch = vues ? 0 : new Set(P().archives(S.model, ix).map(x => x.key)).size;
        decisions(S);
    }
    /** ce que tu as dit (oui, non), et les numéros qui n'ont pas de photo */
    function decisions(S) {
        S.non = new Set(S.rows.filter(r => r.state === 'non').map(r => r.media_id)); S.oui = new Set(S.rows.filter(r => r.state === 'oui').map(r => r.media_id));
        const m = new Map(), put = (key, u) => { const z = m.get(key) || m.set(key, {key, n: 0, us: new Set()}).get(key); z.n++; z.us.add(u); };
        for (const x of S.ecrits) put(x.key, x.u);
        for (const x of S.imagesSans) if (!m.has(x.key)) put(x.key, 1);
        const la = new Set(S.cites.filter(x => !S.non.has(x.id)).map(x => x.key));
        for (const x of S.cites) if (S.non.has(x.id) && !la.has(x.key) && x.how !== 'nombre') put(x.key, x.u); // « ce n’est pas elle » : la bonne manque
        S.sans = new Map([...m].sort((a, b) => P().parNum(a[0], b[0])));
    }
    const sure = (S, x) => S.oui.has(x.id) || x.sure;
    function phraseDe(S, x) {
        if (x.phrase) return x.phrase;
        const b = S.model.blocks[x.b]; let t = b.t === 'tr' ? (x.how === 'index' ? b.cells[x.c].text : b.text) : M().phrase(S.model, x);
        if (t.length > 420) { const i = Math.max(0, t.indexOf(x.key) - 180); t = (i ? '…' : '') + t.slice(i, i + 400) + '…'; }
        return t;
    }
    /** les citations sont gardées dans l'app : la photo saura ce que ce document dit d'elle */
    async function garder(S) {
        if (RO()) return;
        const net = s => String(s || '').replace(/\s+/g, ' ').trim().slice(0, 500);
        const rows = [
            ...S.cites.map(x => ({media_id: x.id, page: x.u, page_text: x.how === 'page' ? x.name : X.pageTxt(x.u), phrase: net(phraseDe(S, x)), how: x.how + (x.sure || x.how === 'nombre' ? '' : '?')})),
            ...S.imagesSans.map(x => ({media_id: 0, page: 1, page_text: x.name, phrase: net(x.texte), how: 'page'})),
        ].slice(0, 60000);
        const sig = l => l.map(r => [r.media_id, r.page, r.how, r.phrase].join('\u0001')).sort().join('\u0002');
        if (sig(rows) === sig(S.rows)) return;
        await write({op: 'set', id: S.id, cites: rows}); S.rows = (await api('pct_doc', {id: S.id})).cites || []; ext.documentPortes?.oublie?.();
    }
    const recharger = S => (S.p = (S.p || Promise.resolve()).then(() => charger(S)));
    function rafraichir(S) {
        dessine(S);
        if (etat() !== S || D.home || D.step !== 2 || !X.$('carte')) return;
        X.sansPerdre(X.$('carte'), X.carte); X.page();
    }

    /* ═════════ le cadre de l'étape 1 ═════════ */
    function cadre(box) {
        if (D.demo || !pret()) return; const S = etat(); if (!S) return;
        if (!S.node) {
            const n = S.node = document.createElement('div'); n.className = 'pct-cadre';
            n.innerHTML = `<h4>🖼 ${esc(T('Les photos dont il parle'))}</h4><input type="file" hidden multiple accept="image/*,.zip" data-pct-in="f"><input type="file" hidden multiple webkitdirectory data-pct-in="d"><div class="pct-corps"></div>`;
            n.addEventListener('click', e => { const b = e.target.closest('[data-pct]'); if (b) geste(S, b); });
            n.addEventListener('change', e => {
                const t = e.target;
                if (t.dataset.pctIn) { const l = [...t.files]; t.value = ''; return donner(S, l); }
                if (t.dataset.pct === 'toutes') S.toutes = t.checked;
                if (t.dataset.pct === 'vues') { X.setO({vues: t.checked}); S.max = 60; S.ready = false; dessine(S); recharger(S); }
                if (t.dataset.pct === 'source') { S.source = t.value; S.max = 60; S.ready = false; dessine(S); recharger(S); }
            });
        }
        box.querySelector('.dlu-3')?.after(S.node); dessine(S);
    }
    const ou = us => { const l = [...us].sort((a, b) => a - b), court = l.slice(0, 6); if (D.unit !== 'page' || court[0] < X.p1()) return court.map(X.wh).join(', ') + (l.length > 6 ? '…' : ''); return T('p. {n}', {n: court.map(X.num).join(', ') + (l.length > 6 ? '…' : '')}); };
    const fois = (n, us) => T('citée {n} fois, {l}', {n: nb(n), l: ou(us)});
    /** une case par photo : son numéro, combien de fois, où, et si c'est sûr */
    function cases(S) {
        const by = new Map();
        for (const x of S.cites) { if (S.non.has(x.id)) continue; const z = by.get(x.id) || by.set(x.id, {id: x.id, key: x.key, n: 0, us: new Set(), sure: false}).get(x.id); z.n++; z.us.add(x.u); if (sure(S, x)) z.sure = true; }
        return [...by.values()].sort((a, b) => P().parNum(a.key, b.key));
    }
    function phrases(S, F) {
        const dedans = new Set(F.map(z => z.key)).size, manque = S.sans.size, n = dedans + manque;
        if (!n) return T('Ce document ne cite aucune photo.');
        let ou1 = '';
        if (S.pris !== 'app') { const t = S.sources.find(s => s.from === S.pris)?.title || ''; ou1 = S.ailleurs.size && F.some(z => S.ailleurs.has(z.id)) ? T('{r}, et le reste de l’app', {r: t}) : t; }
        const a = dedans ? (ou1 ? T(dedans > 1 ? '{n} sont dans l’app ({s})' : '{n} est dans l’app ({s})', {n: nb(dedans), s: ou1}) : T(dedans > 1 ? '{n} sont dans l’app' : '{n} est dans l’app', {n: nb(dedans)})) : '';
        const l = [...S.sans.keys()], m = manque ? T(manque > 1 ? '{n} manquent : {l}' : '{n} manque : {l}', {n: nb(manque), l: l.slice(0, 12).join(', ') + (manque > 12 ? '…' : '')}) : '';
        const suite = [a, m].filter(Boolean).join(', '); return `${T('Ce document cite {n}.', {n: pl(n, 'photo', 'photos')})} ${suite.charAt(0).toLocaleUpperCase()}${suite.slice(1)}.`;
    }
    function dessine(S) {
        const el = S.node?.querySelector('.pct-corps'); if (!el) return;
        if (!S.ready) { el.innerHTML = UI().spinner(T('Je cherche les photos dont il parle…')); return; }
        if (S.erreur) { el.innerHTML = `${UI().notice('error', S.erreur)}<div class="pct-row">${bt('encore', esc(T('Réessayer')))}</div>`; return; }
        const F = cases(S), doute = F.filter(z => !z.sure), ro = RO(), M2 = [...S.sans.values()];
        const L = S.filtre === 'doute' ? doute : S.filtre === 'manque' ? M2 : [...F, ...M2];
        const tuile = z => {
            if (!z.id) return `<div class="pct-t manque"><span class="pct-vide">?</span><b>${esc(z.key)}</b><small>${esc(fois(z.n, z.us))}</small><em>${esc(T('manquante'))}</em></div>`;
            const p = S.photos.get(z.id);
            return `<div class="pct-t"><button type="button" class="pct-img" data-pct-voir="${z.id}" aria-label="${esc(T('Ouvrir la photo {k}', {k: z.key}))}"><img src="${src(p.thumb)}" alt="" loading="lazy"></button><b>${esc(z.key)}</b><small>${esc(fois(z.n, z.us))}</small>${z.sure ? '' : `<em>${esc(T('à vérifier'))}</em>${ro ? '' : bt('oui', '✓ ' + esc(T('C’est bien elle')), ` data-id="${z.id}"`) + bt('non', '✕ ' + esc(T('Ce n’est pas elle')), ` data-id="${z.id}"`)}`}</div>`;
        };
        const E = S.envoi;
        const choix = [...S.sources.map(s => [s.from, `${s.title} (${pl(s.n, 'photo', 'photos')})`]), ['app', T('toutes mes photos')]];
        el.innerHTML = `<p class="pct-bilan">${esc(phrases(S, F))}</p>
<div class="pct-row"><label class="pct-src">${esc(T('Chercher dans'))} <select data-pct="source">${choix.map(([v, t]) => `<option value="${esc(v)}"${v === (S.source === 'auto' ? S.pris : S.source) ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label></div>
${ro || !S.arch && !X.O.vues ? '' : `<label class="dlu-ck pct-vues"><input type="checkbox" data-pct="vues"${X.O.vues ? ' checked' : ''}> <span>${esc(T('Mes photos sont numérotées comme sur le site des archives'))}<small>${esc(X.O.vues ? T('Les images citées après une cote, une bobine ou un registre sont comptées comme tes photos.') : T(S.arch > 1 ? '{n} images citées après une cote, une bobine ou un registre restent avec leur acte : ce ne sont pas tes photos.' : '{n} image citée après une cote, une bobine ou un registre reste avec son acte : ce n’est pas ta photo.', {n: nb(S.arch)}))}</small></span></label>`}
${ro ? '' : E ? `<div class="pct-barre"><div class="dlu-av" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${E.pct}"><i style="width:${E.pct}%"></i></div><span>${esc(E.texte)}</span> ${bt('stop', esc(T('Arrêter')), E.stop ? ' disabled' : '')}</div>`
            : `<div class="pct-row">${bt('fichiers', '⤒ ' + esc(T('Donner les photos')))}${bt('dossier', '⤒ ' + esc(T('Donner un dossier')))}<label class="dlu-ck"><input type="checkbox" data-pct="toutes"${S.toutes ? ' checked' : ''}> ${esc(T('Prendre aussi celles dont il ne parle pas'))}</label></div>`}
${F.length || M2.length ? `<div class="pct-row pct-filtres">${[['tout', 'Toutes', F.length + M2.length], ['doute', 'À vérifier', doute.length], ['manque', 'Manquantes', M2.length]].map(([k, t, n]) => bt('filtre', `${esc(T(t))} (${nb(n)})`, ` data-v="${k}" aria-pressed="${S.filtre === k}"`)).join('')}</div>
<div class="pct-grille">${L.slice(0, S.max).map(tuile).join('')}</div>${L.length ? '' : `<p>${esc(T('Rien ici.'))}</p>`}${L.length > S.max ? `<div class="pct-row">${bt('plus', '＋ ' + esc(T('Voir la suite')))}</div>` : ''}` : ''}`;
    }
    function geste(S, b) {
        const a = b.dataset.pct;
        if (a === 'fichiers') return S.node.querySelector('[data-pct-in="f"]').click();
        if (a === 'dossier') return S.node.querySelector('[data-pct-in="d"]').click();
        if (a === 'filtre') { S.filtre = b.dataset.v; S.max = 60; return dessine(S); }
        if (a === 'plus') { S.max += 60; return dessine(S); }
        if (a === 'stop' && S.envoi) { S.envoi.stop = true; return dessine(S); }
        if (a === 'encore') { S.ready = false; dessine(S); return recharger(S); }
        if (a === 'oui' || a === 'non') return avis(S, a, Number(b.dataset.id));
    }

    /* ═════════ « C'est bien elle » · « Ce n'est pas elle » ═════════ */
    async function relire(S) { S.rows = (await api('pct_doc', {id: S.id})).cites || []; decisions(S); ext.documentPortes?.oublie?.(); rafraichir(S); }
    async function avis(S, op, id) {
        const ids = z => S.rows.filter(r => z.has(r.media_id)).map(r => r.id), mes = new Set([id]);
        // deux photos pour le même numéro : dire « c’est elle » écarte l’autre
        const cle = S.cites.find(x => x.id === id)?.key, autres = new Set(op === 'oui' ? S.cites.filter(x => x.key === cle && x.id !== id).map(x => x.id) : []);
        try {
            const avant = (await write({op, ids: ids(mes)})).avant;
            if (autres.size) avant.push(...(await write({op: 'non', ids: ids(autres)})).avant);
            await relire(S);
            A().undoToast(op === 'oui' ? T('Photo {k} : c’est bien elle.', {k: cle}) : T('Photo {k} : ce n’est pas elle.', {k: cle}), {undo: async () => { await write({op: 'avis', avant}); await relire(S); }});
        } catch (e) { toast(e.message, 'error'); }
    }

    /* ═════════ « ⤒ Donner les photos » : fichiers, dossier ou .zip ═════════ */
    async function donner(S, files) {
        if (!files.length || RO() || S.envoi) return;
        const E = S.envoi = {pct: 0, texte: T('Je regarde les fichiers…'), stop: false}; dessine(S);
        let token = '', fait = 0, neuf = 0, deja = 0, rate = 0, pourquoi = '';
        try {
            const l = [];
            for (const f of files) {
                if (/\.zip$/i.test(f.name)) { const z = await R().unzip(f); if (!z) throw new Error(T('Ce fichier .zip est abîmé ou coupé.')); l.push(...z.filter(e => IMG.test(e.name))); }
                else if (IMG.test(f.name)) l.push({name: f.webkitRelativePath || f.name, size: f.size, blob: async () => f});
            }
            let todo = [...R().distinctes(l.filter(f => !/(^|\/)\./.test(f.name))).values()];
            if (!S.toutes) { // seulement celles dont il parle
                const ix = P().index([...S.list, ...todo.map((f, i) => ({id: 'f' + i, name: base(f.name)}))]);
                const oui = new Set([...P().cites(S.model, ix, !!X.O.vues), ...P().pageCites(S.imgs, ix, S.model).cites].map(x => x.id));
                todo = todo.filter((f, i) => oui.has('f' + i));
            }
            if (!todo.length) { toast(l.length ? T('Il ne parle d’aucune de ces photos.') : T('Aucune photo dans ce que tu as donné.')); return; }
            token = (await lot('lot_begin', {count: todo.length, name: T('Photos d’un document')})).token;
            const total = todo.length, file = [...todo];
            const un = async f => {
                let b = await f.blob(), name = f.name.split('/').pop();
                if (/\.(heic|heif|tiff?|bmp)$/i.test(name)) { // le navigateur ne montre pas ces formats : gardée en JPEG
                    const i = await createImageBitmap(b).catch(async () => createImageBitmap(await ext.convertBitmap(b))), c = document.createElement('canvas'); c.width = i.width; c.height = i.height; c.getContext('2d').drawImage(i, 0, 0);
                    b = await new Promise(r => c.toBlob(r, 'image/jpeg', .93)); name = name.replace(IMG, '.jpg');
                }
                const u = new Uint8Array(await b.arrayBuffer()), sha = window.LCNDA_IMPORT_DOSSIER?.sha256Hex ? await window.LCNDA_IMPORT_DOSSIER.sha256Hex(u) : crypto?.subtle ? [...new Uint8Array(await crypto.subtle.digest('SHA-256', u))].map(x => x.toString(16).padStart(2, '0')).join('') : '';
                if (sha && Number((await lot('lot_dup_check', {items: [{size: u.length, sha256: sha}]}))?.dups?.[sha])) { deja++; return; }
                const fd = new FormData(), h = {'X-CSRF-Token': A().state.csrf}; if (typeof window.LCNDA_GENEALOGY === 'string') h['X-Genealogy'] = window.LCNDA_GENEALOGY;
                for (const [k, v] of [['csrf', A().state.csrf], ['token', token], ['mode', 'new'], ['name', name], ['title', base(name)]]) fd.append(k, v);
                fd.append('file', new Blob([u], {type: b.type || 'image/jpeg'}), name);
                const r = await fetch('api.php?action=lot_item', {method: 'POST', body: fd, headers: h}).catch(() => { E.stop = true; throw new Error(T('la connexion avec l’app est coupée')); }), j = await r.json().catch(() => ({}));
                if (!r.ok || j.error) throw new Error(j.error || T('l’envoi a été refusé'));
                neuf++;
            };
            const bras = async () => {
                while (file.length && !E.stop) {
                    try { await un(file.shift()); } catch (e) { rate++; pourquoi = e.message; }
                    E.pct = Math.round(++fait / total * 100); E.texte = T('{a} photos sur {b}', {a: nb(fait), b: nb(total)}); dessine(S);
                }
            };
            await Promise.all([bras(), bras(), bras()]);
        } catch (e) { toast(e.message, 'error'); } finally { S.envoi = null; dessine(S); }
        if (!token) return;
        await recharger(S);
        if (rate) toast(T(rate > 1 ? '{n} photos n’ont pas pu être envoyées : {e}' : '{n} photo n’a pas pu être envoyée : {e}', {n: nb(rate), e: pourquoi}), 'error');
        const dit = [neuf && T(neuf > 1 ? '{n} photos rangées dans Documents.' : '{n} photo rangée dans Documents.', {n: nb(neuf)}), deja && T(deja > 1 ? '{n} étaient déjà dans l’app.' : '{n} était déjà dans l’app.', {n: nb(deja)})].filter(Boolean).join(' ');
        if (neuf) A().undoToast(dit, {undo: async () => { await lot('lot_undo', {token}); ext.documentPortes?.oublie?.(); await recharger(S); }}); else if (dit) toast(dit);
    }

    /* ═════════ l'étape 2 : les photos de la phrase, et les numéros cliquables ═════════ */
    /** les photos citées dans la phrase (ou la ligne de tableau) d'une proposition */
    function deLa(S, x) {
        const by = new Map();
        for (const a of [...x.ou, ...x.F.flatMap(F => F.plus || [])]) {
            const b = S.model.blocks[a.b]; if (!b) continue; let i = 0, j = Infinity;
            if (b.t !== 'tr') { const s = M().phrase(S.model, a), d = b.text.indexOf(s); if (s && d >= 0) { i = d; j = d + s.length; } }
            for (const c of S.parBloc.get(a.b) || []) {
                if (S.non.has(c.id) || c.how !== 'page' && !(c.i < j && c.j > i)) continue;
                const z = by.get(c.id) || by.set(c.id, {id: c.id, key: c.key, sure: false}).get(c.id); if (sure(S, c)) z.sure = true;
            }
        }
        return [...by.values()].slice(0, 60);
    }
    const coche = (S, x, l) => S.joint.get(x.key) ?? l.every(z => z.sure);
    function html(x, ro, dest) {
        if (!pret()) return ''; const S = etat(); if (!S?.ready || !S.parBloc) return '';
        const l = deLa(S, x); if (!l.length) return '';
        const tout = S.plus.has(x.key), fiche = !ro && (X.grp(dest) === 'Sa fiche' || x.s === 'gens');
        return `<div class="pct-c"><div class="pct-mini">${(tout ? l : l.slice(0, 4)).map(z => `<button type="button" class="pct-img" data-pct-voir="${z.id}" aria-label="${esc(T('Ouvrir la photo {k}', {k: z.key}))}"><img src="${src(S.photos.get(z.id).thumb)}" alt="" loading="lazy"><small>${esc(z.sure ? z.key : T('{k}, à vérifier', {k: z.key}))}</small></button>`).join('')}${!tout && l.length > 4 ? `<button type="button" class="button secondary small" data-pct-plus="${x.no}">＋ ${nb(l.length - 4)}</button>` : ''}</div>
${fiche ? `<label class="dlu-ck"><input type="checkbox" data-pct-joint="${x.no}"${coche(S, x, l) ? ' checked' : ''}> ${esc(T(l.length > 1 ? 'Joindre ces photos à la fiche' : 'Joindre cette photo à la fiche'))}</label>` : ''}</div>`;
    }
    /** ce qui part avec l'info prise */
    function pour(x) { const S = etat(); if (!S?.parBloc) return []; const l = deLa(S, x); return l.length && coche(S, x, l) ? l.map(z => z.id) : []; }
    /** dans la page affichée : la place de chaque numéro cité */
    const marques = b => { const S = etat(); return S?.parBloc ? (S.parBloc.get(b.i) || []).filter(x => x.j > x.i && !S.non.has(x.id)).map(x => ({b: x.b, c: x.c, i: x.i, j: x.j, cl: 'ph', ph: x.id, k: x.key})) : []; };
    /** sur un PDF : un bouton par-dessus chaque numéro */
    function zones(pg, n, w, h) {
        pg.querySelectorAll('.pct-zone').forEach(e => e.remove());
        let o = ''; const vu = new Set();
        for (const b of D.U.get(n) || []) for (const r of marques(b)) for (const z of M().rects(D.model, r)) {
            const k = [z.x, z.y].map(Math.round).join(); if (z.page !== n || vu.has(k)) continue; vu.add(k);
            o += `<button type="button" class="pct-zone" data-pct-voir="${r.ph}" aria-label="${esc(T('Ouvrir la photo {k}', {k: r.k}))}" style="left:${z.x / w * 100}%;top:${z.y / h * 100}%;width:${z.w / w * 100}%;height:${z.h / h * 100}%"></button>`;
        }
        pg.insertAdjacentHTML('beforeend', o);
    }

    function ouvrir(id) {
        const S = etat(); if (!S?.photos.has(id)) return;
        const l = cases(S).map(z => S.photos.get(z.id)), i = l.findIndex(p => p.id === id); if (i < 0) l.push(S.photos.get(id));
        A().openLightbox?.(l.map(p => ({id: p.id, filename: p.file, thumbnail: p.thumb, title: p.name, media_type: 'image'})), i < 0 ? l.length - 1 : i, true);
    }
    document.addEventListener('click', e => {
        if (!X.root?.contains(e.target)) return;
        const v = e.target.closest('[data-pct-voir]'), plus = e.target.closest('[data-pct-plus]');
        if (v) { if (v.tagName === 'MARK' && String(getSelection())) return; e.preventDefault(); e.stopPropagation(); return ouvrir(Number(v.dataset.pctVoir)); }
        if (plus) { e.stopPropagation(); etat()?.plus.add(D.all[+plus.dataset.pctPlus].key); X.carte(); }
    }, true);
    document.addEventListener('change', e => { const t = e.target; if (t.dataset?.pctJoint !== undefined && X.root?.contains(t)) etat()?.joint.set(D.all[+t.dataset.pctJoint].key, t.checked); });

    X.photos = {pret, cadre, html, pour, marques, zones, lirePage};
})();
