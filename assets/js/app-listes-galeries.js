/* LCNDA — 🖼 Les images et les guides de l'Enquête photo, aussi en listes de données (📋 Listes → 🧰 Données et l'onglet 📊 Données).
 *
 * Une liste par famille de galerie (heritage-enquete-photo-galeries.js : le même chargeur, le même pack tv-<famille>.json.gz du lot V) :
 *   🚩 Drapeaux (les drapeaux des pays, livrés : assets/vendor/flag-icons ; + régions, villes, d'autrefois quand tv-flags est installé ;
 *      + tous les drapeaux de Wikidata d'une partie du monde pour chaque pack tv-flags_<partie> installé, offert à part au-dessus du
 *      tableau : « 📦 Installer les drapeaux d'Europe de l'Ouest (≈ 50 Mo) »… — les mêmes lignes que la galerie, sans doublon),
 *   🎖 Décorations, 🖼 Procédés photo, 🚲 Véhicules, 👒 Coiffes, 🎩 Uniformes, ⛪ Églises, 🏛 Bâtiments, 🔨 Outils, 🛋 Objets de la maison,
 *   🪧 Plaques émaillées, 📮 Timbres, 🛡 Blasons (pas installé : l'écran « 📦 Installer » du moteur, les mêmes packs que la galerie).
 *   Colonnes : la vignette et le nom, la sorte, le pays (et le continent pour les drapeaux), le lieu, les dates (« en usage » pour les
 *   drapeaux, « pas avant » ailleurs), la licence et l'auteur de chaque image, ↗ Commons et ↗ Wikidata.
 *   Au-dessus du tableau : « Couleur | Noir et blanc | Comme sur une photo ancienne » (les filtres de la galerie), le pack (installé, ou
 *   « 📦 Installer les drapeaux des régions, villes et d'autrefois ») et les crédits. Au bout de chaque ligne : 📎 🧺 (le moteur) et
 *   « 🔎 Ouvrir dans la galerie » (la galerie, filtrée sur cette image). Pas de 📍 Autour de… : les packs n'ont pas de coordonnées.
 *   🚩 aussi : la colonne « Versions » (combien de versions du drapeau Wikidata connaît pour son propriétaire), « 🕘 Versions » au bout
 *   des lignes qui en ont plusieurs (la frise de la galerie), et l'affichage « 🕘 Toutes les versions » (une ligne par version : le
 *   propriétaire, ses années, son numéro) pour que 📅 Période trouve, par ex., le drapeau de la France de 1830–1958 en 1900.
 *   Au départ : un drapeau par ligne.
 * Et les guides (lus, pas copiés) : 📚 Repères pour dater une photo (heritage-enquete-photo-guides-data.js), 📜 Mots anciens et latin
 *   des actes (heritage-atelier-plus2-data.js + aide-langues/la.js), 👔 Tenues de métier et occasions de photo (heritage-enquete-photo-suite.js).
 * Lecture seule (rien n'est écrit) ; mode consultation : rien ne s'installe. Essai : tests/test-liste-drapeaux.js.
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const UI = () => window.LCNDA_UI || {};
    const G = () => ext.enquetePhotoGalleries || null;
    const GP = () => ext.grandsPacks || null;
    const E = () => ext.dataListsEngine || {};
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const kiosk = () => document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly') || !!window.LCNDA_GUEST;
    const http = u => (/^https?:\/\/[^\s"'<>]+$/i.test(String(u || '')) ? String(u) : '');
    const link = (u, n) => (UI().extLink ? UI().extLink(u, n) : `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">↗ ${esc(n)}</a>`);
    const openUrl = u => { if (http(u)) window.open(u, '_blank', 'noopener'); };
    const NOW = new Date().getFullYear();
    const F = (key, label, type = 'text', x = {}) => ({key, label, type, ...x});
    const K_MODE = 'lcnda-listes-galeries-rendu';
    const readMode = () => { try { const m = localStorage.getItem(K_MODE); return ['color', 'bw', 'ortho'].includes(m) ? m : 'color'; } catch (_) { return 'color'; } };
    const writeMode = m => { try { localStorage.setItem(K_MODE, m); } catch (_) {} };

    /* ═════════ les galeries : une liste par famille ═════════ */
    // le thème de chaque famille (les 20 thèmes de app-listes-themes.js : aucun n'est ajouté)
    const THEME = {flags: 'pouvoirs', decorations: 'guerres', processes: 'images', vehicles: 'routes', coiffes: 'images', uniforms: 'guerres', churches: 'croire',
        buildings: 'village', tools: 'metiers', household: 'fetes', signs: 'village', stamps: 'prix', arms: 'noms', houses: 'village'};
    const FLAG_CAT = {pays: 'Pays', region: 'Région', ville: 'Ville', historique: SENS('Ancien', 'former'), autre: 'Autre'};
    const idOf = k => `epg_${k}`;
    const isFlags = k => k === 'flags';
    const wd = q => (/^Q\d+$/.test(String(q || '')) ? `https://www.wikidata.org/wiki/${q}` : '');
    const ccName = cc => { if (!/^[a-z]{2}$/.test(String(cc || ''))) return ''; try { return G()?.countryName?.(cc) || cc.toUpperCase(); } catch (_) { return cc.toUpperCase(); } };
    function rowOf(k, fam, r) {
        const country = ccName(r.cc), cont = r.cont || '';
        return {key: r.id, name: r.name, cat: T(isFlags(k) ? FLAG_CAT[r.cat] || fam.cats[r.cat] || r.cat : fam.cats[r.cat] || r.cat), country, cont,
            place: r.place && r.place !== cont && r.place !== country ? r.place : '', from: r.from ?? null, to: r.to ?? null, lic: r.lic || '', author: r.author || '', desc: r.desc || '',
            page: http(r.page), wd: wd(r.q), licurl: http(r.licurl), _src: r.src, _cat: r.cat, _cc: r.cc || '', _q: r.q || '',
            ...(isFlags(k) ? {nv: r.nv || 1, _vkey: r.vkey || ''} : {})};
    }
    const RANK = {p: 'Préféré', n: 'Normal', d: 'Déprécié'};
    /** 🕘 Toutes les versions : une ligne par version (le propriétaire, ses années, son numéro) ; un drapeau sans versions connues : sa ligne */
    async function versionRows(k) {
        const g = G(); if (!g?.load) return [];
        const fam = g.FAMILIES[k], data = await g.load(k), vs = data.versions || {}, out = [], done = new Set();
        packState[k] = stateOf(k, data);
        let step = 0;
        for (const r of data.rows) {
            if (++step % 4000 === 0) await pause();
            const base = rowOf(k, fam, r), grp = r.vkey && vs[r.vkey];
            if (!grp) { out.push({...base, vi: 1, years: g.period(r), rank: ''}); continue; }
            if (done.has(grp.key)) continue; done.add(grp.key);
            for (const v of grp.list) out.push({...base, key: `${grp.key}#${v.i}`, name: grp.name, from: v.from, to: v.to, vi: v.i, nv: grp.list.length, years: g.period(v), rank: T(RANK[v.rank] || ''),
                lic: v.lic || '', author: v.author || '', licurl: http(v.licurl), desc: v.note || '', file: v.file, page: v.shipped ? base.page : http(g.commonsPage(v.file)), _src: v.src || '', _vkey: grp.key, _vi: v.i});
        }
        return out;
    }
    const pause = () => (G()?.yieldNow ? G().yieldNow() : Promise.resolve());
    const packState = {}; // k → {installed, n, built, packs} (packs : chaque pack de la galerie, pour 🚩 aussi ceux des parties du monde)
    const stateOf = (k, data) => ({installed: !!data.installed, n: data.packs?.[G().packOf(k)]?.n ?? data.rows.filter(r => !String(r.id).startsWith('fi-')).length, built: data.meta?.built || '', packs: data.packs || {}});
    async function loadFam(k) {
        const g = G(); if (!g?.load) return [];
        const fam = g.FAMILIES[k], data = await g.load(k);
        packState[k] = stateOf(k, data);
        const out = []; // 🚩 jusqu'à 66 000 lignes : par paquets, la page répond entre deux (un clic sur un autre onglet n'attend pas)
        for (let i = 0; i < data.rows.length; i++) { if (i && i % 4000 === 0) await pause(); out.push(rowOf(k, fam, data.rows[i])); }
        return out;
    }
    /** installé ? (le sommaire des grands packs, sans lire le pack ; sinon la galerie le lit) */
    async function packInstalled(k) {
        const gp = GP(), id = G().packOf(k);
        if (gp?.installed) return (await gp.installed(/^tv-/)).includes(id);
        return !!(await G().load(k)).installed;
    }
    const thumb = r => `<span class="ldg-name"><span class="ldg-th">${r._src ? `<img src="${esc(r._src)}" alt="" loading="lazy" decoding="async">` : r._vkey ? `<span class="muted" title="${esc(T('Image pas dans l’app'))}" aria-hidden="true">🚩</span>` : ''}</span><span class="ldg-nm">${esc(r.name)}</span></span>`;
    const openGallery = (k, r) => { try { G()?.open?.(k, {filter: {cat: r._cat || '', q: r.name || '', country: /^[a-z]{2}$/.test(r._cc) ? r._cc : ''}}); } catch (e) { A().toast?.(e.message, 'error'); } };
    const sources = k => (isFlags(k) ? 'flag-icons, Wikimedia Commons, Wikidata (MIT ; licence de chaque image ; CC0)' : 'Wikimedia Commons, Wikidata (licence de chaque image ; CC0)');

    /** au-dessus du tableau : le rendu des vignettes, le pack, les crédits ; au bout de chaque ligne : 🔎 Ouvrir dans la galerie */
    function painted(k, res) {
        const page = res.closest('.ld-page'); if (!page) return;
        try { G()?.ensureFilters?.(); } catch (_) {}
        const mode = readMode(); page.dataset.ldgRender = mode;
        let box = page.querySelector('[data-ldg-tools]');
        if (!box) {
            box = document.createElement('div'); box.className = 'ldg-tools'; box.dataset.ldgTools = k;
            const items = (G()?.MODE_LABEL || [['color', 'Couleur'], ['bw', 'Noir et blanc'], ['ortho', 'Comme sur une photo ancienne']]).map(([m, l]) => ({on: m === mode, attrs: `data-ldg-mode="${m}"`, html: esc(T(l))}));
            const seg = UI().segmented ? UI().segmented({items, label: T('Rendu des images')}) : `<span class="segmented" role="group" aria-label="${esc(T('Rendu des images'))}">${items.map(i => `<button type="button"${i.on ? ' class="is-active"' : ''} ${i.attrs} aria-pressed="${i.on}">${i.html}</button>`).join('')}</span>`;
            box.innerHTML = `<div class="ldg-row">${seg}</div><p class="ui-hint" data-ldg-why ${mode === 'ortho' ? '' : 'hidden'}>${esc(T('Avant les années 1920-1930, les plaques et les films voyaient le bleu mais pas le rouge (« orthochromatiques ») : un rouge sortait presque noir et un bleu presque blanc ; « Noir et blanc » montre un film plus récent (panchromatique), où chaque couleur garde sa clarté.'))}</p>
                <div data-ldg-pack></div><p class="ldg-cred muted" data-ldg-cred></p>`;
            res.parentElement.insertBefore(box, res);
            page.addEventListener('click', e => {
                const m = e.target.closest('button[data-ldg-mode]');
                if (m) { writeMode(m.dataset.ldgMode); page.dataset.ldgRender = m.dataset.ldgMode; (UI().segPick || (b => b.parentElement.querySelectorAll('button').forEach(x => { x.classList.toggle('is-active', x === b); x.setAttribute('aria-pressed', String(x === b)); })))(m); const w = page.querySelector('[data-ldg-why]'); if (w) w.hidden = m.dataset.ldgMode !== 'ortho'; return; }
                const vb = e.target.closest('[data-ldg-vers]');
                if (vb) { const r = E().page?.()?.rows?.()[Number(vb.dataset.ldgVers)]; if (r?._vkey) G()?.openVersions?.(r._vkey, {mode: readMode()})?.catch?.(x => A().toast?.(x.message, 'error')); return; }
                const b = e.target.closest('[data-ldg-gal]'); if (!b) return;
                const r = E().page?.()?.rows?.()[Number(b.dataset.ldgGal)]; if (r) openGallery(k, r);
            });
        }
        const ps = packState[k] || {}, gp = GP(), id = G()?.packOf?.(k) || '';
        const packBox = box.querySelector('[data-ldg-pack]');
        const more = G()?.morePacksHtml ? G().morePacksHtml(k, ps.packs || {}, {attr: 'data-ldg-more'}) : ''; // 🚩 les parties du monde, 🚲 automobiles et trains, avions, bateaux
        if (isFlags(k)) packBox.innerHTML = (ps.installed
            ? `<p class="ldg-pack muted" data-ldg-installed>📦 ${esc(T('Pack installé'))} · ${esc(T('{n} images', {n: Number(ps.n || 0).toLocaleString('fr-FR')}))}${ps.built ? ` · ${esc(ps.built)}` : ''}${!kiosk() && gp?.removeHtml ? ' ' + gp.removeHtml(id) : ''}</p>`
            : `<div class="ui-notice ldg-pack" data-ldg-offer>${esc(T('Les drapeaux des pays d’aujourd’hui sont déjà là. Pour les régions, les villes et les drapeaux d’autrefois, installe le pack (une fois ; ensuite sans Internet).'))} ${kiosk() ? `<span class="muted">${esc(T('Mode consultation : rien ne s’installe.'))}</span>` : (gp?.offerHtml?.(id, {label: T('Installer les drapeaux des régions, villes et d’autrefois')}) || '')}</div>`) + more;
        else packBox.innerHTML = ps.installed ? `<p class="ldg-pack muted" data-ldg-installed>📦 ${esc(T('Pack installé'))} · ${esc(T('{n} images', {n: Number(ps.n || 0).toLocaleString('fr-FR')}))}${ps.built ? ` · ${esc(ps.built)}` : ''}${!kiosk() && gp?.removeHtml ? ' ' + gp.removeHtml(id) : ''}</p>${more}` : more;
        box.querySelector('[data-ldg-cred]').innerHTML = `${esc(isFlags(k) ? T('Drapeaux des pays : flag-icons (licence MIT).') : '')} ${esc(T('Données Wikidata (CC0), images Wikimedia Commons : licence et auteur sous chaque image.'))} ${isFlags(k) ? link('https://github.com/lipis/flag-icons/blob/main/LICENSE', 'flag-icons (MIT)') : ''} ${link('https://www.wikidata.org/wiki/Wikidata:Copyright', 'Wikidata (CC0)')}`;
        // 🔎 au bout de chaque ligne, à côté de 📎 et 🧺
        const rowsNow = E().page?.()?.rows?.() || [];
        res.querySelectorAll('tr[data-ld-row]').forEach(tr => {
            if (tr.querySelector('[data-ldg-gal]')) return;
            const i = tr.dataset.ldRow, r = rowsNow[Number(i)];
            const vers = r && r._vkey && r.nv > 1 ? `<button type="button" class="ld-act ldg-vers" data-ldg-vers="${esc(i)}" title="${esc(T('🕘 Toutes les versions ({n})', {n: r.nv}))}" aria-label="${esc(T('🕘 Toutes les versions ({n})', {n: r.nv}))}">🕘 ${esc(T('Versions'))}</button>` : '';
            const btn = vers + `<button type="button" class="ld-act ldg-gal" data-ldg-gal="${esc(i)}" title="${esc(T('🔎 Ouvrir dans la galerie'))}" aria-label="${esc(T('🔎 Ouvrir dans la galerie'))}">🔎</button>`;
            const acts = tr.querySelector('td.ld-acts');
            if (acts) acts.insertAdjacentHTML('afterbegin', btn); else tr.insertAdjacentHTML('beforeend', `<td class="ld-acts">${btn}</td>`);
        });
    }

    function galleryList(k) {
        const fam = G().FAMILIES[k], flags = isFlags(k), useTo = !!fam.useTo;
        const tail = [F('lic', 'Licence', 'enum'), F('author', 'Auteur'), F('desc', 'Description'),
            F('page', flags ? 'Page de l’image (Commons ou flag-icons)' : 'Page de l’image (Commons)', 'url'), F('wd', 'Wikidata', 'url'), F('licurl', 'La licence', 'url')];
        const per = r => (r.from != null ? [r.from, r.to ?? NOW] : r.to != null ? [r.to, r.to] : null);
        // 🚩 un drapeau par ligne (au départ) | 🕘 Toutes les versions (une ligne par version)
        const views = flags ? {views: [{id: 'flags', icon: '🚩', label: 'Un drapeau par ligne'},
            {id: 'versions', icon: '🕘', label: 'Toutes les versions', load: () => versionRows(k), rowKey: r => r.key,
                fields: [F('name', 'Nom', 'text', {html: thumb}), F('vi', 'Version n°', 'number'), F('nv', 'Versions', 'number'), F('years', 'Années'), F('from', 'En usage depuis', 'year'), F('to', 'En usage jusqu’en', 'year'),
                    F('rank', 'Rang sur Wikidata', 'enum'), F('cat', 'Sorte', 'enum'), F('country', 'Pays', 'enum'), F('cont', 'Continent', 'enum'), F('file', 'Fichier (Commons)'), ...tail]}]} : {};
        return {id: idOf(k), icon: fam.icon, label: fam.title, group: 'Le monde', theme: THEME[k] || 'images',
            get source() { return T(sources(k)); }, sourceUrl: flags ? 'https://github.com/lipis/flag-icons' : 'https://commons.wikimedia.org/', licence: flags ? 'MIT ; CC0 ; Commons' : 'CC0 ; Commons',
            pack: G().packOf(k), keywords: ['image', 'galerie', 'photo', 'Commons'],
            ...(flags ? {} : {installed: () => packInstalled(k), install: () => (GP()?.choose ? GP().choose(G().packOf(k)) : GP()?.install?.(G().packOf(k)))}),
            load: () => loadFam(k),
            fields: [F('name', 'Nom', 'text', {html: thumb}), F('cat', 'Sorte', 'enum'), F('country', 'Pays', 'enum'), ...(flags ? [F('cont', 'Continent', 'enum')] : []), F('place', 'Lieu', 'place'),
                F('from', useTo ? 'En usage depuis' : 'Pas avant', 'year'), F('to', useTo ? 'En usage jusqu’en' : 'Jusqu’en', 'year'), ...(flags ? [F('nv', 'Versions', 'number')] : []), ...tail],
            period: per, ...views,
            open: r => openGallery(k, r), rowKey: r => r.key, cards: true, hideCols: ['desc'], defaultSort: ['name', 'asc'],
            itemOf: (r, it) => ({...it, title: String(r.name || '').slice(0, 200), value: [r.cat, r.country || r.place, r.from != null || r.to != null ? [r.from, r.to].map(x => x ?? '…').join('–') : '', r.lic ? T('licence {l}', {l: r.lic}) : '', r.author].filter(Boolean).join(' · ').slice(0, 2000),
                origin: {...(it.origin || {}), url: r.page || r.wd || it.origin?.url || ''}}),
            painted: res => painted(k, res)};
    }

    /* ═════════ les guides : lus dans leurs fichiers ═════════ */
    const STEP = {support: 'Le support', texte: 'Les textes', lieu: 'Le lieu', gens: 'Les gens', objets: 'Les objets', date: 'La date'};
    const reperesRows = () => {
        const D = ext.enquetePhotoGuidesData, U = D?.URL || {}, out = [];
        for (const [k, s] of Object.entries(D?.DATA || {})) for (const g of s.groups || []) for (const it of g.items || []) {
            out.push({key: `${k}.${g.k}.${out.length}`, step: T(STEP[k] || k), group: `${g.icon || ''} ${T(g.n)}`.trim(), name: T(it.n), desc: it.t ? T(it.t) : '', from: it.from ?? null, to: it.to ?? null,
                src: it.w ? U.w(it.w) : g.main ? U.w(g.main) : '', wd: g.q ? U.q(g.q) : '', cc: g.cc ? U.cc(g.cc) : '', _k: k, _g: g.k});
        }
        return out;
    };
    const galOfGuide = r => { const f = ext.enquetePhotoGuides?.GALLERY?.[`${r._k}.${r._g}`]; return f && G()?.FAMILIES?.[f] ? f : ''; };
    function guidePainted(res) {
        const page = res.closest('.ld-page'); if (!page) return;
        if (!page.dataset.ldgBound) { page.dataset.ldgBound = '1'; page.addEventListener('click', e => { const b = e.target.closest('[data-ldg-ggal]'); if (!b) return; const r = E().page?.()?.rows?.()[Number(b.dataset.ldgGgal)]; const f = r && galOfGuide(r); if (f) G().open(f, {filter: r._g}); }); }
        res.querySelectorAll('tr[data-ld-row]').forEach(tr => {
            const r = E().page?.()?.rows?.()[Number(tr.dataset.ldRow)]; if (!r || !galOfGuide(r) || tr.querySelector('[data-ldg-ggal]')) return;
            const btn = `<button type="button" class="ld-act ldg-gal" data-ldg-ggal="${esc(tr.dataset.ldRow)}" title="${esc(T('🔎 Ouvrir dans la galerie'))}" aria-label="${esc(T('🔎 Ouvrir dans la galerie'))}">🔎</button>`;
            const acts = tr.querySelector('td.ld-acts'); if (acts) acts.insertAdjacentHTML('afterbegin', btn); else tr.insertAdjacentHTML('beforeend', `<td class="ld-acts">${btn}</td>`);
        });
    }
    const LAT_K = {mot: 'Mot', formule: 'Formule', metier: 'Métier', mois: 'Mois', nombre: 'Nombre', parente: 'Parenté'};
    const LAT_A = {bapteme: 'Baptême', mariage: 'Mariage', sepulture: 'Sépulture', general: 'Tous les actes'};
    const motsRows = () => {
        const out = [], sensDe = t => window.LCNDA_AIDE_LECTURE?.sens?.(t) ?? t; // 🌐 le sens dans la langue de l'app
        (ext.txPlus2Data?.MOTS || []).forEach((m, i) => out.push({key: `fr${i}`, word: m.forms[0], forms: m.forms.join(', '), lang: T('Français d’autrefois'), kind: T('Mot d’autrefois'), act: '', meaning: sensDe(m.d), example: '', srcName: m.src, src: http(m.url)}));
        const la = (window.LCNDA_AIDE_LANGS || []).find(l => l && l.code === 'la'), lsrc = la?.sources?.[0];
        (la?.entries || []).forEach((e, i) => out.push({key: `la${i}`, word: e.t, forms: [e.t, ...(e.alt || [])].join(', '), lang: T('Latin'), kind: T(LAT_K[e.k] || e.k), act: T(LAT_A[e.a] || e.a || ''), meaning: sensDe(e.d), example: e.ex || '',
            srcName: (la.sources || []).map(s => s.label.split(' — ')[0]).filter((x, j, a) => a.indexOf(x) === j).join(', '), src: http(lsrc?.url)}));
        return out;
    };
    const CERT = {proven: 'Prouvé', probable: 'Probable', supposed: 'Supposé'};
    const tenuesRows = () => {
        const out = [];
        for (const [k, g] of Object.entries(ext.enquetePhotoSuite?.GUIDES || {})) for (const it of g.items || [])
            out.push({key: `${k}.${it.k || out.length}`, name: T(it.n), guide: `${g.icon} ${T(g.title)}`, desc: it.t ? T(it.t) : '', jobs: (it.w || []).map(x => T(x)), from: it.from ?? null, cert: T(CERT[it.cert] || ''), src: http(it.url)});
        return out;
    };
    const GUIDE_LISTS = () => [
        {id: 'epg_reperes', icon: '📚', label: 'Repères pour dater une photo', group: 'Chercher', theme: 'images', source: 'Wikipédia, Wikimedia Commons, Wikidata (liens vers chaque page source)', sourceUrl: 'https://fr.wikipedia.org/wiki/Histoire_de_la_photographie',
            keywords: ['enquête photo', 'dater', 'photo'], load: async () => reperesRows(), rowKey: r => r.key, cards: true,
            fields: [F('name', 'Repère'), F('step', 'Étape', 'enum'), F('group', 'Groupe', 'enum'), F('desc', 'Ce qu’on voit'), F('from', 'Pas avant', 'year'), F('to', 'Pas après', 'year'), F('src', 'Wikipédia', 'url'), F('wd', 'Wikidata', 'url'), F('cc', 'Wikimedia Commons', 'url')],
            period: r => (r.from != null ? [r.from, r.to ?? NOW] : r.to != null ? [r.to, r.to] : null), open: r => openUrl(r.src),
            itemOf: (r, it) => ({...it, title: r.name, value: [r.step, r.group, r.from ? T('pas avant {y}', {y: String(r.from)}) : '', r.to ? T('pas après {y}', {y: String(r.to)}) : '', r.desc].filter(Boolean).join(' · ').slice(0, 2000), origin: {...(it.origin || {}), url: r.src}}),
            painted: res => guidePainted(res)},
        {id: 'tx_mots_latin', icon: '📜', label: 'Mots anciens et latin des actes', group: 'Chercher', theme: 'livres', source: 'CNRTL, Wikipédia, FamilySearch, GenWiki (une source par mot)', sourceUrl: 'https://www.familysearch.org/en/wiki/Latin_Genealogical_Word_List',
            keywords: ['latin', 'vieux mots', 'glossaire', 'atelier'], load: async () => motsRows(), rowKey: r => r.key, cards: true, hideCols: ['forms'],
            fields: [F('word', 'Mot'), F('meaning', SENS('Sens', 'meaning')), F('lang', 'Langue', 'enum'), F('kind', 'Sorte', 'enum'), F('act', 'Acte', 'enum'), F('forms', SENS('Formes', 'forms')), F('example', 'Exemple'), F('srcName', 'Source', 'enum'), F('src', 'La source', 'url')],
            open: r => openUrl(r.src),
            itemOf: (r, it) => ({...it, title: r.word, value: `${r.meaning}${r.srcName ? ` (${r.srcName})` : ''}`.slice(0, 2000), origin: {...(it.origin || {}), url: r.src}})},
        {id: 'epg_tenues', icon: '👔', label: 'Tenues de métier et occasions de photo', group: 'Chercher', theme: 'images', source: 'Wikipédia (une page par repère)', sourceUrl: 'https://fr.wikipedia.org/',
            keywords: ['enquête photo', 'métier', 'occasion'], load: async () => tenuesRows(), rowKey: r => r.key, cards: true,
            fields: [F('name', 'Repère'), F('guide', 'Guide', 'enum'), F('desc', 'Ce qu’on voit'), F('jobs', 'Métiers à chercher dans l’arbre', 'enum'), F('from', 'Pas avant', 'year'), F('cert', 'Certitude de l’indice', 'enum'), F('src', 'Wikipédia', 'url')],
            period: r => (r.from != null ? [r.from, NOW] : null), open: r => openUrl(r.src),
            itemOf: (r, it) => ({...it, title: r.name, value: [r.guide, r.desc].filter(Boolean).join(' · ').slice(0, 2000), origin: {...(it.origin || {}), url: r.src}})}];

    /* ═════════ l'enregistrement (une fois) ═════════ */
    let done = false;
    function register() {
        if (done || !G()?.FAMILIES) return done;
        done = true;
        (ext.dataLists = ext.dataLists || []).push(...G().KEYS.map(galleryList), ...GUIDE_LISTS());
        return true;
    }
    if (!register()) document.addEventListener('DOMContentLoaded', () => { if (!register()) setTimeout(register, 300); }, {once: true});
    // 📦 un pack installé ou retiré : les lignes sont relues ; la liste des drapeaux (toujours là) se redessine
    window.addEventListener('lcnda:installs-changed', () => {
        if (!G()) return;
        G().KEYS.forEach(k => { try { E().forget?.(idOf(k)); } catch (_) {} });
        setTimeout(() => {
            const page = document.querySelector('#workspace .ld-page[data-ld-page="epg_flags"]:not([data-ld-missing])');
            const d = page && (E().list?.() || []).find(x => x.id === 'epg_flags');
            if (d) { try { E().render(d, A().state?.workspaceToken); } catch (e) { console.error(e); } }
        }, 60);
    });
    ext.listesGaleries = {THEME, idOf, rowsOf: loadFam, versionRows, reperesRows, motsRows, tenuesRows, register};
})();
