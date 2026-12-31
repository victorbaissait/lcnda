/* LCNDA — 🗂 « Tout d'un coup » (Listes › Ranger ce qu'on a trouvé) : des photos, un PDF, une page web, un tableau, un dossier ou un .zip,
 * donnés ensemble, même mélangés. L'app les trie sur place et dit ce qui va avec quoi, étape par étape :
 *   1. les photos et le tableau de noms (et les données d'une page web) → un recueil (📚 Tout un registre) ;
 *   2. chaque texte (PDF, Word, page web…) → lu, avec les photos qu'il cite (📄 Un document, heritage-document-lu-photos.js) ;
 *   3. le reste est nommé : rien n'est oublié sans le dire.
 * Rien n'est écrit dans l'app ici, rien ne part sur Internet : chaque étape a son écran, sa vérification et son « ↶ Annuler ». Le tri dure
 * le temps de la séance (les fichiers restent chez toi) ; une petite barre le rappelle dans les autres parties (barre).
 * Ouvert depuis une enquête, une fiche ou un recueil (bouton de app-ranger-trouve.js), il le retient (C) : ce qu'on range va dans l'enquête ou sur la
 * fiche, et les photos du recueil servent de départ : il suffit de donner le PDF, la page web ou le tableau qui en parle.
 *   LCNDA_EXT.rangerEnsemble = {donner(files), barre(place, partie), fait(partie, ids), plan()}. Essai : tests/test-ranger-trouve.js. */
(function () {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {}, M = window.LCNDA_REGISTRE;
    const A = () => window.LCNDA_APP || {}, UI = () => window.LCNDA_UI || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const nb = n => Number(n || 0).toLocaleString(document.documentElement.lang || 'fr-FR'), pl = (n, un, des) => A().plural(n, un, des);
    const IMG = M.IMG, TAB = /\.(xlsx|xlsm|ods|csv|tsv)$/i, TXT = /\.(pdf|docx|odt|rtf|md|txt|html?)$/i, DATA = /\.(js|json)$/i, court = n => String(n).split('/').pop();
    let P = null, C = null, root = null, tour = 0; // le tri en cours ; d'où l'on vient : {person, name} · {inv, title} · {recueil, title, photos: Map(clé → nom)}
    /** les photos déjà dans le recueil ouvert : leurs numéros servent à reconnaître celles que cite un texte */
    async function photosDuRecueil(c) {
        if (!c?.recueil || c.photos) return; c.photos = new Map();
        try { const l = (await A().api('pct_pool', {from: 'recueil:' + c.recueil})).photos || []; c.n = l.length; for (const p of l) for (const n of [p.k, p.title, /^[0-9a-f]{20,}\./i.test(p.file) ? '' : p.file]) { const k = n && M.photoKey(String(n).split(/ [—–] /).pop()); if (k && !c.photos.has(k)) c.photos.set(k, p.title || p.file); } } catch (_) { /* sans la liste, le texte se lit quand même */ }
    }

    /* ═════════ lire et trier (tout se passe dans la page) ═════════ */
    const type = n => ({pdf: 'application/pdf', html: 'text/html', htm: 'text/html', txt: 'text/plain', md: 'text/markdown'}[n.split('.').pop().toLowerCase()] || '');
    /** les fichiers donnés, ceux d'un .zip compris : [{name, size, file() → File, zip: le .zip d'où il vient}] */
    async function ouvrir(files) {
        const out = [], bad = [];
        for (const f of files) {
            const name = f.chemin || f.webkitRelativePath || f.name; if (/(^|\/)(\.|__MACOSX)/.test(name) || /(^|\/)(thumbs\.db|desktop\.ini)$/i.test(name)) continue;
            if (!/\.zip$/i.test(f.name)) { out.push({name, size: f.size, zip: null, src: f, file: async () => f}); continue; }
            const l = await M.unzip(f).catch(() => null); if (!l) { bad.push(f.name); continue; }
            l.forEach(x => out.push({name: x.name, size: x.size, zip: f, src: f, file: async () => new File([await x.blob()], court(x.name), {type: type(x.name)})}));
        }
        return {out, bad};
    }
    /** les photos dont parle un texte : seulement un nom ou un numéro qui est vraiment celui d'une photo donnée (jamais une année) */
    function citees(texte, cles) {
        const vu = new Set(); if (!cles.size) return vu;
        for (const m of String(texte).matchAll(/[\p{L}\p{N}_-]*\d{2,}(?:\.\w{3,4})?/gu)) { const k = M.photoKey(m[0]); if (cles.has(k) && !/^(1\d{3}|20\d{2}|2100)$/.test(m[0])) vu.add(k); }
        return vu;
    }
    /** un PDF : son nombre de pages, et quelques pages lues (douze au plus, réparties) pour savoir s'il a du texte et s'il cite tes photos */
    async function voirPdf(f, cles) {
        const LP = window.LCNDA_LIRE_PDF, d = await LP.ouvrir(f), n = d.n, cite = new Set(); let mots = 0; // une page abîmée ou trop longue est passée : les autres suffisent
        try { for (let i = 0, seen = new Set(); i < Math.min(12, n); i++) { const p = Math.min(n, 1 + Math.floor(i * n / Math.min(12, n))); if (seen.has(p)) continue; seen.add(p); try { const t = (await LP.borne(d.doc.getPage(p).then(g => g.getTextContent()), LP.LIM.ensuite)).items.map(x => (x.str || '') + (x.hasEOL ? '\n' : '')).join(' '); mots += t.split(/\s+/).filter(Boolean).length; citees(t, cles).forEach(k => cite.add(k)); } catch (e) { if (e?.name === 'TropLong') await d.rouvrir(); } } } finally { d.fermer(); }
        return {pages: n, mots, cite};
    }
    /** une page web : ses mots, les photos données qu'elle montre, et les fichiers de données qu'elle lit (jamais exécutés) */
    function voirPage(raw, cles, noms) {
        const d = new DOMParser().parseFromString(raw, 'text/html'), cite = new Set(), data = [...d.querySelectorAll('script[src]')].map(s => court(decode(s.getAttribute('src')))).filter(n => noms.has(n.toLowerCase()));
        d.querySelectorAll('img, source, a[href]').forEach(e => { for (const v of [e.getAttribute('src'), e.getAttribute('data-src'), (e.getAttribute('srcset') || '').split(/[\s,]/)[0], e.getAttribute('href')]) { const n = v && court(decode(v.split(/[?#]/)[0])); if (n && IMG.test(n) && cles.has(M.photoKey(n))) cite.add(M.photoKey(n)); } });
        d.querySelectorAll('script, style, template, noscript, nav').forEach(e => e.remove()); const t = (d.body?.textContent || '').replace(/\s+/g, ' ').trim(); citees(t, cles).forEach(k => cite.add(k));
        return {mots: t ? t.split(' ').length : 0, cite, data};
    }
    const decode = s => { try { return decodeURIComponent(s); } catch (_) { return s; } };

    /** le tri : {photos, tables, data, textes: [{f, …}], autres, bad} */
    async function trier(files, dit) {
        await photosDuRecueil(C); const {out, bad} = await ouvrir(files), of = re => out.filter(x => re.test(x.name)), photos = M.distinctes(of(IMG).map(x => ({name: x.name, size: x.size, x}))), cles = new Map([...(C?.photos || []), ...[...photos.keys()].map(k => [M.photoKey(k), k])]);
        const tables = of(TAB), data = of(DATA), noms = new Set(data.map(x => court(x.name).toLowerCase())), textes = [], pris = new Set([...of(IMG), ...tables, ...data]);
        let i = 0; const L = of(TXT).filter(x => !/(^|\/)(license|licence|readme|ofl|copying)(\.\w+)?$/i.test(x.name) && !/licen[cs]e|ofl/i.test(court(x.name)));
        for (const x of L) {
            dit(T('Je regarde « {nom} »…', {nom: court(x.name)}), ++i / L.length); const e = {x, name: court(x.name), pdf: /\.pdf$/i.test(x.name), web: /\.html?$/i.test(x.name), pages: 0, mots: -1, cite: new Set(), data: []};
            try { const f = await x.file(); Object.assign(e, e.pdf ? await voirPdf(f, cles) : e.web ? voirPage(await f.text(), cles, noms) : /\.(txt|md)$/i.test(x.name) ? (t => ({mots: t.split(/\s+/).filter(Boolean).length, cite: citees(t, cles), brut: t.length < 400000 ? t : ''}))(await f.text()) : {}); } catch (err) { e.rate = window.LCNDA_LIRE_PDF.dire(err); e.cle = /^(MotDePasse|PasswordException)$/.test(err?.name || ''); }
            textes.push(e); pris.add(x);
        }
        return {photos, tables, data, textes, autres: out.filter(x => !pris.has(x)), bad};
    }
    /** les étapes, dans l'ordre : le recueil d'abord (les textes s'accrochent ensuite à ses photos) */
    function etapes(t) {
        const S = [], n = t.photos.size, scan = t.textes.filter(e => e.pdf && e.mots === 0), page = t.textes.filter(e => e.web && e.data.length && e.mots < 60 && !e.cite.size);
        const src = [...new Set([...[...t.photos.values()].map(p => p.x.src), ...t.tables.map(x => x.src), ...t.data.map(x => x.src), ...scan.filter(e => !e.x.zip).map(e => e.x.src)])];
        if (t.tables.length || (t.data.length && (n || C?.recueil))) S.push({k: 'recueil', part: 'registre', ico: '📚', src, avec: page, scan});
        for (const e of t.textes) if (!page.includes(e) && !(scan.includes(e) && S.length)) S.push({k: 'texte', part: 'document', ico: e.web ? '🌐' : '📄', e});
        return S;
    }

    /* ═════════ l'écran ═════════ */
    const detail = s => {
        const t = P.t, n = t.photos.size;
        if (s.k === 'recueil') return [n ? pl(n, 'photo', 'photos') : C?.recueil ? T('les photos du recueil « {title} »', {title: C.title}) : '', t.tables.length ? T(t.tables.length > 1 ? 'les tableaux {l}' : 'le tableau {l}', {l: t.tables.slice(0, 3).map(x => `« ${court(x.name)} »`).join(', ')}) : '', s.avec.length ? T('la page web « {nom} » et ses données', {nom: s.avec[0].name}) : t.data.length ? pl(t.data.length, 'fichier de données', 'fichiers de données') : '', s.scan.length ? T('un livre en images : « {nom} »', {nom: s.scan[0].name}) : ''].filter(Boolean).join(' · ');
        const e = s.e, c = [...e.cite]; return [e.pages ? pl(e.pages, 'page', 'pages') : '', e.mots > 0 && !e.pdf ? pl(e.mots, 'mot', 'mots') : '', e.cle ? T('protégé par un mot de passe : il te sera demandé') : e.rate || '', c.length ? T('parle de tes photos ({l}…)', {l: c.slice(0, 4).join(', ')}) : aPhotos() && !e.pdf ? T('ne cite aucune de tes photos') : ''].filter(Boolean).join(' · ');
    };
    const aPhotos = () => !!(P?.t.photos.size || C?.recueil), avec = s => s.e.cite.size > 0 || (s.e.pdf && aPhotos());
    const titre = s => (s.k === 'recueil' ? T(C?.recueil ? 'Les noms du tableau, sur les photos du recueil' : 'Les photos et le tableau : un recueil') : T('Lire « {nom} »', {nom: s.e.name}));
    const quoi = s => (s.k === 'recueil' ? T('Chaque nom du tableau retrouve sa photo. Tu vérifies pas à pas, puis le recueil est fait.') : avec(s) ? T('L’app propose ce qui y est écrit, avec la page, la phrase, et la photo dont elle parle.') : T('L’app propose ce qui y est écrit, avec la page et la phrase.'));
    function dessine(say = '') {
        if (!root?.isConnected) return; const t = P?.t, S = P?.steps || [], first = S.find(s => !s.fait);
        const depot = `<div class="rgx-depot" data-ens-depot><b>${esc(P ? T('Ajouter autre chose, ou recommencer') : C?.recueil ? T('Dépose ici ce qui parle de ces photos : le PDF, la page web, le tableau') : T('Dépose ici tout ce que tu as, même mélangé'))}</b><div class="rgx-row"><button type="button" class="button${P ? ' secondary' : ''}" data-ens="fic">⤒ ${esc(T('Choisir des fichiers'))}</button><button type="button" class="button secondary" data-ens="dos">📁 ${esc(T('Choisir un dossier'))}</button>${P ? `<button type="button" class="button secondary" data-ens="vide">${esc(T('Tout enlever d’ici'))}</button>` : ''}</div>
            <p>${esc(T('Photos, PDF, page web (.html), Word, tableau Excel ou LibreOffice, ou un .zip avec tout dedans. L’app les trie ici, sur ton ordinateur : rien ne part, et rien n’est ajouté sans toi.'))}</p><p class="rgx-lu" data-ens-lu role="status">${say}</p><input type="file" multiple hidden data-ens-in><input type="file" webkitdirectory multiple hidden data-ens-ind></div>`;
        const step = (s, i) => `<li class="rgx-etape${s.fait ? ' is-fait' : s === first ? ' is-now' : ''}"><span class="rgx-no">${s.fait ? '✓' : i + 1}</span><div><h3>${s.ico} <span${s.k === 'texte' ? ' data-i18n-off' : ''}>${esc(titre(s))}</span></h3><p class="rgx-det">${esc(detail(s))}</p><p>${esc(quoi(s))}</p></div><div class="rgx-row"><button type="button" class="button${s === first ? '' : ' secondary'}" data-ens-go="${i}">${esc(s.fait ? T('Rouvrir') : s.k === 'recueil' ? T(C?.recueil ? 'Mettre les noms' : 'Faire le recueil') : T(avec(s) ? 'Lire avec les photos' : 'Lire ce document'))}</button>${s.k === 'texte' && s.e.brut ? `<button type="button" class="button secondary" data-ens-trv="${i}" title="${esc(T('La réponse d’une IA ou d’un cousin : vérifiée ligne par ligne'))}">🧩 ${esc(T('Des trouvailles'))}</button>` : ''}</div></li>`;
        const seules = t && t.photos.size && !S.some(s => s.k === 'recueil') ? UI().notice('info', T(S.length ? 'Tes {n} partent avec le document : l’app garde celles dont il parle, et te demande pour les autres.' : 'Tes {n} n’ont ni tableau ni texte avec elles. Range-les dans Documents, ou ajoute ici ce qui en parle.', {n: pl(t.photos.size, 'photo', 'photos')})) : '';
        const pour = !C ? '' : `<p class="rgx-pour"><span>${C.recueil ? '📚 ' + esc(T('Avec les photos du recueil « {title} »', {title: C.title})) + (C.n ? ` <small>${esc(pl(C.n, 'photo déjà là', 'photos déjà là'))}</small>` : '') : C.inv ? '🔍 ' + esc(T('Tout ira dans l’enquête « {title} »', {title: C.title})) : '👤 ' + esc(T('Pour la fiche de {name}', {name: C.name}))}</span><button type="button" class="button small secondary" data-ens="libre" title="${esc(T('Ranger sans partir de là'))}">✕ ${esc(T('Retirer'))}</button></p>`;
        root.innerHTML = pour + (t ? `<section class="rgx-tri"><h2>${esc(S.length ? T(S.length > 1 ? 'Voici l’ordre à suivre' : 'Voici quoi faire') : T('Je n’ai rien trouvé à lire'))}</h2>${seules}${S.length ? `<ol class="rgx-etapes">${S.map(step).join('')}</ol>` : ''}
            ${t.photos.size && !S.length ? `<div class="rgx-row"><button type="button" class="button" data-ens="docs">📄 ${esc(T('Ouvrir Documents'))}</button></div>` : ''}${t.bad.length ? UI().notice('warn', T('Je n’arrive pas à ouvrir : {l}.', {l: t.bad.join(', ')})) : ''}${t.autres.length ? `<p class="muted">${esc(T('Je ne m’en sers pas : {l}.', {l: t.autres.slice(0, 6).map(x => court(x.name)).join(', ') + (t.autres.length > 6 ? '…' : '')}))}</p>` : ''}</section>` : '')
            + depot + (P ? '' : `<ol class="rgx-comment"><li>${esc(T('Tu donnes tout : tes photos, le PDF, la page web, le tableau.'))}</li><li>${esc(T('L’app dit ce qui va avec quoi : les photos et le tableau font un recueil, le PDF et la page web se lisent à côté des photos dont ils parlent.'))}</li><li>${esc(T('Tu vérifies une info après l’autre. Elle va sur la bonne fiche, avec sa photo, sa page et sa phrase.'))}</li></ol>`);
    }
    async function donner(files, {ajout = true} = {}) {
        files = [...files]; if (!files.length) return; const me = ++tour, all = ajout && P ? [...P.files, ...files.filter(f => !P.files.includes(f))] : files, dit = (m, part) => { const e = root?.querySelector('[data-ens-lu]'); if (e) e.innerHTML = UI().spinner ? UI().spinner(m, {inline: true}) : esc(m); if (part) e?.setAttribute('data-part', String(Math.round(part * 100))); };
        dit(T('Je lis tes fichiers…')); await new Promise(r => setTimeout(r, 20));
        try { const t = await trier(all, dit); if (me !== tour) return; const old = P; P = {files: all, t, steps: etapes(t)}; for (const s of P.steps) { const o = old?.steps.find(z => z.k === s.k && (s.k === 'recueil' || z.e.name === s.e.name)); if (o) Object.assign(s, {fait: o.fait, id: o.id}); } dessine(); root?.querySelector('[data-ens-go]')?.focus({preventScroll: true}); root?.scrollIntoView?.({block: 'start'}); }
        catch (e) { if (me === tour) dessine(esc(T('Je n’arrive pas à lire : {err}', {err: window.LCNDA_LIRE_PDF?.dire(e) || e?.message || String(e)}))); }
    }
    /** ouvrir une étape dans sa partie ; un texte emporte les photos : celles du recueil déjà fait, sinon celles que tu viens de donner */
    async function ouvre(i) {
        const s = P?.steps[i]; if (!s) return; P.now = s; const R = ext.rangerTrouve;
        const qui = C ? {person: C.person || 0, name: C.name || '', investigation: C.inv || 0, title: C.inv ? C.title : ''} : {};
        if (s.k === 'recueil') return R.open('registre', s.id ? {registre: s.id} : {fichiers: s.src, ...(C?.recueil ? {recueil: C.recueil} : {})}); if (s.id) return R.open('document', {doc: s.id});
        const r = P.steps.find(z => z.k === 'recueil' && z.id), ph = [...new Set([...P.t.photos.values()].map(p => p.x.src))];
        try { R.open('document', {...qui, file: await s.e.x.file(), ...(C?.recueil ? {photos: {from: 'recueil:' + C.recueil}} : r ? {photos: {from: 'registre:' + r.id}} : ph.length ? {photos: {files: ph}} : {})}); } catch (e) { A().toast?.(T('Je n’arrive pas à lire : {err}', {err: window.LCNDA_LIRE_PDF?.dire(e) || e?.message || String(e)}), 'error'); }
    }
    /** une partie dit qu'elle a gardé quelque chose : l'étape ouverte est faite */
    function fait(part, id) { const s = P?.now; if (!s || s.part !== part || !(Number(id) > 0)) return; s.fait = true; s.id = Number(id); document.querySelectorAll('[data-rgx-plan]').forEach(b => barre(b, part)); }
    /** le rappel des étapes, sous les onglets des autres parties */
    function barre(place, part) {
        const S = P?.steps || []; place.hidden = part === 'ensemble' || S.length < 2; if (place.hidden) { place.innerHTML = ''; return; }
        place.innerHTML = `<b>🗂 ${esc(T('Tout d’un coup'))}</b>${S.map((s, i) => `<button type="button" class="button small${s === P.now ? '' : ' secondary'}" data-ens-go="${i}"${s === P.now ? ' aria-current="step"' : ''}>${s.fait ? '✓' : i + 1} <span data-i18n-off>${esc(s.k === 'recueil' ? T('Le recueil') : s.e.name.length > 34 ? s.e.name.slice(0, 32) + '…' : s.e.name)}</span></button>`).join('')}`;
    }
    document.addEventListener('click', e => { const b = e.target.closest?.('[data-ens-go]'); if (b) { e.preventDefault(); ouvre(Number(b.dataset.ensGo)); } });

    async function render(box, opts = {}) {
        const me = root = document.createElement('div'); root.className = 'rgx-ens'; box.replaceChildren(root);
        if (opts.porte) { const c = opts.recueil || opts.inv || opts.person ? {person: opts.person, name: opts.name, inv: opts.inv, title: opts.title, recueil: opts.recueil} : null; if ((c?.recueil || 0) !== (C?.recueil || 0)) P = null; C = c; }
        dessine(); photosDuRecueil(C).then(() => { if (root === me && !P && C?.n) dessine(); });
        root.addEventListener('click', e => {
            const b = e.target.closest('button'); if (!b) return; const k = b.dataset.ens;
            if (k === 'fic') root.querySelector('[data-ens-in]').click(); else if (k === 'dos') root.querySelector('[data-ens-ind]').click();
            else if (k === 'vide') { const old = P; tour++; P = null; dessine(); A().undoToast?.(T('La liste est vide. Ce qui est déjà rangé dans l’app y reste.'), {undo: () => { P = old; dessine(); }}); }
            else if (k === 'docs') A().setModule?.('documents');
            else if (k === 'libre') { C = null; if (P) donner(P.files, {ajout: false}); else dessine(); }
            else if (b.dataset.ensTrv) { const s = P.steps[Number(b.dataset.ensTrv)]; P.now = s; ext.rangerTrouve.open('trouvailles', {text: s.e.brut, person: C?.person || 0, inv: C?.inv || 0}); }
        });
        root.addEventListener('change', e => { if (e.target.matches('[data-ens-in],[data-ens-ind]') && e.target.files.length) donner(e.target.files); });
        root.addEventListener('dragover', e => { const d = e.target.closest('[data-ens-depot]'); if (d && e.dataTransfer?.types?.includes('Files')) { e.preventDefault(); d.classList.add('is-over'); } });
        root.addEventListener('dragleave', e => { const d = e.target.closest('[data-ens-depot]'); if (d && !d.contains(e.relatedTarget)) d.classList.remove('is-over'); });
        root.addEventListener('drop', async e => { if (!e.target.closest('[data-ens-depot]')) return; e.preventDefault(); e.stopPropagation(); root.querySelector('[data-ens-depot]').classList.remove('is-over'); const dt = e.dataTransfer; donner(await M.depose(dt)); });
        if (opts.files?.length) donner(opts.files, {ajout: false});
    }
    ext.rangerEnsemble = {donner, barre, fait, plan: () => P, pour: () => C, trier, etapes, citees};
    ext.rangerParts = ext.rangerParts || {}; ext.rangerParts.ensemble = {render};
})();
