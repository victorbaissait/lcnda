/**
 * ✨ Trésors — lot 21 (2/3) : 🔭 Découvrir et 🕯️ Garder la mémoire (aides communes : ext.L21, heritage-tresors-lot21.js).
 *  Découvrir : records de la famille, herbier (catalogue des espèces livré, lib/especes-catalogue.json, Wikidata CC0 ; plantes reliées
 *  aux fiches : esp_plants), animaux de la ferme (races locales livrées : tr_place, lib/terroir.php — Wikidata CC0), tubes de chaque
 *  époque (↗ liens seulement, aucun son copié), valise de l'émigrant (faits sourcés ↗), menu d'un repas de noces (spécialités de la région,
 *  ↗ Wikipédia), notre famille en chiffres (affiche).
 *  Garder : la toise, les dessins des enfants, les premières fois, le mur des voix, le petit dictionnaire de la famille (les « Expressions »
 *  de Listes › Mémoire familiale, family_memories), le kit de la cousinade, l'exposé pour l'école, la boîte à secrets (chiffrée dans le
 *  navigateur avec WebCrypto : PBKDF2 + AES-GCM ; la phrase secrète n'est jamais gardée ni envoyée).
 * Ce qui se garde va dans tresor_items (lib/tresors.php : height, drawing, first, voices, secret) ; en consultation, rien ne s'écrit,
 * et ni les secrets ni ce qui parle des enfants d'aujourd'hui ne sont montrés.
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const F = ext.tresorFeatures = ext.tresorFeatures || [];
    ext.tresorRelated = ext.tresorRelated || {};
    const A = () => window.LCNDA_APP;
    const H = () => ext.L21;
    const B = ext.L21b = {}; // ce que ce fichier prête aux autres (et aux essais)
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m))); // 🌐 app-i18n.js
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const ro = () => document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly') || !!window.LCNDA_GUEST;
    const kiosk = () => document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST;
    const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
    const dist = (a, b) => { const R = 6371, t = x => x * Math.PI / 180, dLa = t(b.lat - a.lat), dLo = t(b.lng - a.lng), h = Math.sin(dLa / 2) ** 2 + Math.cos(t(a.lat)) * Math.cos(t(b.lat)) * Math.sin(dLo / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
    /** un trésor gardé dans tresor_items : la liste, le formulaire (sauf en consultation), ↶ Annuler à la suppression */
    const notInKiosk = (host, T) => { H().injectCss(); host.innerHTML = T.empty(i18n('Pas en mode consultation : ce trésor parle des enfants d’aujourd’hui ou de secrets.'), {icon: '🔒'}); };

    /* ═════════ 🏆 Les records de la famille ═════════ */
    B.records = (T, tr) => {
        const S = tr.people.filter(H().safe), out = [], best = (list, f) => list.reduce((b, x) => { const v = f(x); return v != null && (!b || v > b.v) ? {x, v} : b; }, null);
        const old = best(S.filter(p => p.by && p.dy), p => p.dy - p.by); if (old) out.push({k: 'doyen', icon: '🎂', title: i18n('Le doyen ou la doyenne'), value: i18n('{n} ans', {n: String(old.v)}), who: [old.x], text: T.name(old.x) + ' (' + T.life(old.x) + ')'});
        const kids = best(S, p => { const n = new Set(tr.kids.get(p.id) || []).size; return n || null; }); if (kids) out.push({k: 'enfants', icon: '👶', title: i18n('Le plus d’enfants'), value: String(kids.v), who: [kids.x], text: T.name(kids.x)});
        const pl = id => tr.places[id]; // tr.evBy : les événements de chacun, déjà rangés (relire tous les événements pour chaque personne bloquait la page sur un grand arbre)
        const trav = best(S, p => { const ps = [...new Set((tr.evBy.get('p' + p.id) || []).filter(e => e.place).map(e => e.place))].map(pl).filter(x => x && x.lat != null); if (ps.length < 2) return null; let m = 0; ps.forEach(a => ps.forEach(b => { m = Math.max(m, dist(a, b)); })); return Math.round(m); });
        if (trav) out.push({k: 'voyage', icon: '🧳', title: i18n('Le plus grand voyageur'), value: i18n('{n} km', {n: String(trav.v)}), who: [trav.x], text: T.name(trav.x)});
        const mar = best(tr.families.filter(f => f.my && [f.a, f.b].every(id => H().safe(tr.byId.get(id)))), f => { const a = tr.byId.get(f.a), b = tr.byId.get(f.b); return a.dy && b.dy ? Math.min(a.dy, b.dy) - f.my : null; });
        if (mar) { const a = tr.byId.get(mar.x.a), b = tr.byId.get(mar.x.b); out.push({k: 'mariage', icon: '💍', title: i18n('Le plus long mariage'), value: i18n('{n} ans', {n: String(mar.v)}), who: [a, b], text: `${T.name(a)} & ${T.name(b)} (${mar.x.my})`}); }
        let young = null; tr.families.forEach(f => { if (!f.my) return; [f.a, f.b].map(id => tr.byId.get(id)).filter(q => H().safe(q) && q.by && f.my - q.by > 10).forEach(q => { if (!young || f.my - q.by < young.v) young = {p: q, v: f.my - q.by}; }); });
        if (young) out.push({k: 'jeune', icon: '🌱', title: i18n('Le plus jeune marié'), value: i18n('{n} ans', {n: String(young.v)}), who: [young.p], text: T.name(young.p)});
        const oldest = S.filter(p => p.by).sort((a, b) => a.by - b.by)[0]; if (oldest) out.push({k: 'ancien', icon: '📜', title: i18n('La plus ancienne date connue'), value: String(oldest.by), who: [oldest], text: T.name(oldest)});
        return out;
    };
    async function renderRecords(host, T) {
        H().injectCss(); const tr = await T.tree(), recs = B.records(T, tr);
        host.innerHTML = recs.length ? `<div class="h-l21-grid" data-records>${recs.map(r => `<article class="h-l21-card" data-rec="${r.k}"><h4>${r.icon} ${esc(r.title)}</h4><p class="h-l21-big">${esc(r.value)}</p><p>${esc(r.text)}</p><p class="h-tr-noprint">${r.who.map(p => `<button type="button" class="h-tr-link" data-rec-open="${p.id}">↗ ${esc(i18n('La fiche de {name}', {name: T.name(p)}))}</button>`).join(' ')}</p></article>`).join('')}</div>
            <p class="h-l21-note">${esc(i18n('Calculés d’après les dates et les lieux des fiches (ni les vivants ni les fiches confidentielles) : chaque record renvoie à sa fiche, qui en est la source.'))}</p>` : T.empty(i18n('Pas encore assez de dates dans l’arbre pour des records.'), {icon: '🏆'});
        host.addEventListener('click', e => { const b = e.target.closest('[data-rec-open]'); if (b) T.openPerson(Number(b.dataset.recOpen)); });
        T.actions(host, {print: {attrs: 'data-l21-print', run: () => T.printNode(i18n('Les records de la famille'), host, '.h-l21-grid{display:grid;grid-template-columns:1fr 1fr;gap:5mm}.h-l21-card{border:2px solid #111;padding:4mm;break-inside:avoid}.h-l21-big{font-size:22pt;font-weight:800;margin:2mm 0}')}});
    }
    F.push({key: 'records-famille', group: 'decouvrir', icon: '🏆', title: 'Les records de la famille', desc: 'Le doyen, le plus d’enfants, le plus grand voyageur, le plus long mariage, le plus jeune marié : les champions de l’arbre, chacun avec sa fiche.', render: renderRecords});

    /* ═════════ 🌿 L'herbier de la famille ═════════ */
    async function renderHerbier(host, T) {
        H().injectCss(); const tr = await T.tree();
        const [mine, pack] = await Promise.all([T.api('esp_plants').then(r => r.rows || []).catch(() => []), T.api('esp_pack_info').then(r => r.packs || {}).catch(() => ({}))]);
        const famPlaces = [...new Set(H().lineage(T, tr, 8).flatMap(x => [x.p.bplace, x.p.dplace]).map(id => T.place(tr, id)).filter(Boolean))];
        const linked = mine.filter(r => !r.person_id || H().safe(tr.byId.get(r.person_id))).map(r => ({qid: r.qid, fr: r.label, la: r.la, where: [r.place_name, r.house_name, r.person_id ? T.name(tr.byId.get(r.person_id)) : ''].filter(Boolean).join(' · '), mine: true}));
        let cat = 'arbres', catalog = [];
        const loadCat = async () => { catalog = await T.api('esp_catalog', {kind: 'plante', cat}).then(r => r.rows || r.items || []).catch(() => []); };
        await loadCat();
        const c = H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Une planche par plante, avec la place pour coller une feuille séchée et noter où et quand on l’a cueillie. D’abord les plantes reliées aux fiches, puis celles du catalogue livré avec l’app (sans Internet).'))}${pack && Object.values(pack).some(x => x?.installed) ? '' : ' ' + esc(i18n('Le catalogue ne dit pas où pousse chaque plante : choisis celles qui poussent autour des lieux de la famille.'))}</p>`,
            controls: `<div><span class="pk-lab">${esc(i18n('Du catalogue'))}</span>${H().seg('cat', [['arbres', i18n('🌳 Arbres et haies')], ['champs', i18n('🌾 Champs d’autrefois')], ['verger', i18n('🍎 Verger et vigne')], ['fleurs', i18n('🌸 Fleurs')]], cat)}</div><label>${esc(i18n('Combien'))}<select name="n">${[4, 6, 8, 12].map(n => `<option ${n === 6 ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`,
            draw: async form => {
                const want = H().segVal(form, 'cat'); if (want !== cat) { cat = want; await loadCat(); }
                const list = [...linked, ...catalog.slice(0, Number(form.elements.n.value) || 6).map(r => ({qid: r.qid, fr: r.fr, la: r.la, where: '', mine: false}))]; if (!list.length) return null;
                const pages = []; for (let i = 0; i < list.length; i += 2) pages.push(H().a4(list.slice(i, i + 2).map((p, k) => { const y = 10 + k * 143;
                    return `<g data-plant="${esc(p.qid)}"><rect x="12" y="${y}" width="186" height="136" fill="#fbf8ef" stroke="#111" stroke-width="0.6"/><rect x="22" y="${y + 10}" width="110" height="105" fill="none" stroke="#999" stroke-width="0.4" stroke-dasharray="2 1.5"/><text x="77" y="${y + 64}" text-anchor="middle" font-size="4" fill="#aaa">${H().x(i18n('colle ici une feuille séchée'))}</text>
                        <text x="140" y="${y + 20}" font-size="6.5" font-weight="700">${H().x(p.fr)}</text><text x="140" y="${y + 27}" font-size="4.2" font-style="italic">${H().x(p.la)}</text>${H().lines(140, y + 38, H().wrap(p.where || i18n('Lieux de la famille : {list}', {list: famPlaces.slice(0, 4).join(', ')}), 26).slice(0, 5), 3.4, 1.35)}
                        <text x="140" y="${y + 100}" font-size="3.6">${H().x(i18n('Cueillie le : ____________'))}</text><text x="140" y="${y + 108}" font-size="3.6">${H().x(i18n('À : ____________'))}</text><text x="140" y="${y + 126}" font-size="2.6" fill="#555">${H().x(`Wikidata ${p.qid} (CC0)`)}</text></g>`; }).join('')));
                return {pages, title: i18n('L’herbier de la famille'), name: 'herbier', list};
            },
            after: (r, out) => out.insertAdjacentHTML('afterbegin', `<ul class="h-l21-list" data-herb-list style="grid-column:1/-1">${r.list.map(p => `<li>${p.mine ? '🌱' : '📗'} <b>${esc(p.fr)}</b> <i>${esc(p.la)}</i>${p.where ? ` — ${esc(p.where)}` : ''} ${H().src(`https://www.wikidata.org/wiki/${encodeURIComponent(p.qid)}`, 'Wikidata (CC0)')}</li>`).join('')}</ul>`)});
        void c;
    }
    F.push({key: 'herbier', group: 'decouvrir', icon: '🌿', title: 'L’herbier de la famille', desc: 'Les arbres, cultures et fleurs des lieux de la famille, du catalogue livré avec l’app, et les plantes reliées aux fiches : des planches pour y coller une feuille.', render: renderHerbier});

    /* ═════════ 🐄 Les animaux de la ferme des ancêtres ═════════ */
    async function renderFarm(host, T) {
        H().injectCss(); const tr = await T.tree();
        const places = [...new Set(H().lineage(T, tr, 8).map(x => x.p.bplace).filter(Boolean))].slice(0, 8);
        host.innerHTML = window.LCNDA_UI?.spinner ? window.LCNDA_UI.spinner(i18n('Lecture…')) : '…';
        const res = await Promise.all(places.map(id => T.api('tr_place', {place_id: id}).then(r => ({id, r})).catch(() => ({id, r: null}))));
        const rows = new Map(); res.forEach(({id, r}) => (r?.races || []).forEach(x => { if (!rows.has(x.qid)) rows.set(x.qid, {...x, at: new Set()}); rows.get(x.qid).at.add(T.place(tr, id)); }));
        const by = new Map(); [...rows.values()].forEach(x => { if (!by.has(x.species_label)) by.set(x.species_label, []); by.get(x.species_label).push(x); });
        host.innerHTML = rows.size ? `<div data-farm>${[...by].map(([sp, l]) => `<section class="h-l21-panel"><h3>${esc(l[0].icon)} ${esc(i18n(sp))}</h3><ul class="h-l21-list">${l.slice(0, 8).map(x => `<li data-race="${esc(x.qid)}"><b>${esc(x.name)}</b>${x.dep_names || x.origin ? ` <small>(${esc(x.dep_names || x.origin)})</small>` : ''}${x.desc ? `<br><small>${esc(x.desc)}</small>` : ''}<br><small>${esc(i18n('Près de : {list}', {list: [...x.at].join(', ')}))}</small> ${H().src(x.url, 'Wikidata (CC0)')} ${x.wp ? H().src(x.wp, 'Wikipédia') : ''}</li>`).join('')}</ul></section>`).join('')}</div>
            <p class="h-l21-note">${esc(i18n('Les races locales livrées avec l’app (Wikidata, CC0 ; région d’origine : Wikipédia, CC BY-SA), autour des lieux de naissance des ancêtres. Rien n’est chargé sur Internet ici : les liens ↗ ouvrent les pages.'))}</p>`
            : T.empty(i18n('Aucune race locale connue autour des lieux de naissance des ancêtres.'), {icon: '🐄', hint: i18n('Il faut des lieux de France avec leur commune (ou leurs coordonnées).')});
        T.actions(host, {print: {attrs: 'data-l21-print', run: () => T.printNode(i18n('Les animaux de la ferme des ancêtres'), host, '.h-l21-panel{border:2px solid #111;padding:3mm;margin:0 0 4mm;break-inside:avoid}.h-l21-list{list-style:none;padding:0}')}});
    }
    F.push({key: 'animaux-ferme', group: 'decouvrir', icon: '🐄', title: 'Les animaux de la ferme des ancêtres', desc: 'Les vaches, chevaux, moutons, cochons et poules des races de leur pays, d’après les lieux de naissance de l’arbre (données livrées, sourcées).', render: renderFarm});

    /* ═════════ 🎶 Les tubes de chaque époque (liens seulement) ═════════ */
    B.songLinks = y => [
        ...(y >= 1900 ? [{label: i18n('Chansons de {year} (Wikipédia)', {year: String(y)}), url: `https://fr.wikipedia.org/wiki/Cat%C3%A9gorie:Chanson_de_${y}`}] : []),
        {label: i18n('Chercher « chanson {year} » (Wikipédia)', {year: String(y)}), url: `https://fr.wikipedia.org/w/index.php?search=${encodeURIComponent(`chanson ${y}`)}`},
        {label: i18n('Partitions de {year} (Gallica, BnF)', {year: String(y)}), url: `https://gallica.bnf.fr/services/engine/search/sru?operation=searchRetrieve&version=1.2&query=${encodeURIComponent(`(dc.type all "partition") and (dc.date all "${y}")`)}`}];
    async function renderSongs(host, T) {
        H().injectCss(); const tr = await T.tree(), rows = [];
        H().lineage(T, tr, 6).forEach(({p}) => { if (p.by) rows.push({y: p.by, what: i18n('Naissance de {name}', {name: T.name(p)})}); if (p.by && p.by + 20 < (p.dy || 9999)) rows.push({y: p.by + 20, what: i18n('Les 20 ans de {name}', {name: T.name(p)})}); });
        tr.families.forEach(f => { if (!f.my) return; const a = tr.byId.get(f.a), b = tr.byId.get(f.b); if ([a, b].every(x => H().safe(x))) rows.push({y: f.my, what: i18n('Mariage de {name}', {name: `${a.first} & ${b.first}`})}); });
        rows.sort((a, b) => a.y - b.y);
        host.innerHTML = rows.length ? `<p class="h-l21-note">${esc(i18n('Ce qu’on chantait l’année d’une naissance, des 20 ans ou d’un mariage : des liens ↗ vers les listes de chansons et les partitions de l’année. Aucun son n’est copié ni joué ici.'))}</p><ul class="h-l21-list" data-songs>${rows.map(r => `<li><b>${r.y}</b> · ${esc(r.what)}<br>${B.songLinks(r.y).map(l => H().src(l.url, l.label)).join(' ')}</li>`).join('')}</ul>` : T.empty(i18n('Pas encore de dates dans l’arbre.'), {icon: '🎶'});
        T.actions(host, {print: {attrs: 'data-l21-print', run: () => T.printNode(i18n('Les tubes de chaque époque'), host)}});
    }
    F.push({key: 'tubes-epoque', group: 'decouvrir', icon: '🎶', title: 'Les tubes de chaque époque', desc: 'Ce qu’on chantait l’année d’une naissance, des 20 ans ou d’un mariage dans la famille : des liens vers les chansons et les partitions de l’année.', render: renderSongs});

    /* ═════════ 🧳 La valise de l'émigrant ═════════ */
    const SRC_V = {ellis: ['https://fr.wikipedia.org/wiki/Ellis_Island', 'Ellis Island (Wikipédia)'], steer: ['https://en.wikipedia.org/wiki/Steerage', 'Steerage (Wikipedia)'], riband: ['https://fr.wikipedia.org/wiki/Ruban_bleu', 'Ruban bleu (Wikipédia)'],
        cgt: ['https://fr.wikipedia.org/wiki/Compagnie_g%C3%A9n%C3%A9rale_transatlantique', 'Compagnie générale transatlantique (Wikipédia)'], hotel: ['https://fr.wikipedia.org/wiki/H%C3%B4tel_des_immigrants', 'Hôtel des immigrants, Buenos Aires (Wikipédia)'], musee: ['https://www.histoire-immigration.fr/', 'Musée national de l’histoire de l’immigration']};
    B.voyageFacts = (dest, y) => {
        const out = [], f = (t, s) => out.push({t, s: SRC_V[s]});
        if (dest === 'usa' || dest === 'canada') {
            f(y < 1865 ? i18n('Avant les années 1860, on traverse surtout en voilier : il faut compter plusieurs semaines (souvent cinq à six).') : y < 1900 ? i18n('Avec les paquebots à vapeur, la traversée de l’Atlantique ne prend plus qu’une dizaine de jours.') : y < 1930 ? i18n('Vers 1900–1930, les grands paquebots traversent en une semaine environ.') : i18n('Dans les années 1930, les paquebots les plus rapides traversent en quatre à cinq jours.'), y < 1930 ? 'steer' : 'riband');
            f(i18n('La plupart voyagent en « entrepont » (troisième classe), le billet le moins cher, entassés sous le pont.'), 'steer');
            if (dest === 'usa' && y >= 1892 && y <= 1954) f(i18n('À New York, les émigrants passent par Ellis Island (ouvert de 1892 à 1954) : visite médicale et questions avant d’entrer.'), 'ellis');
            if (y >= 1864) f(i18n('Depuis la France, une grande ligne part du Havre vers New York.'), 'cgt');
        } else if (dest === 'argentine') { f(i18n('La traversée vers Buenos Aires dure plusieurs semaines en voilier, deux à trois semaines en vapeur.'), 'steer'); if (y >= 1911) f(i18n('À Buenos Aires, l’Hôtel des immigrants (ouvert en 1911) accueille les nouveaux arrivants quelques jours.'), 'hotel'); }
        else if (dest === 'algerie') f(i18n('De Marseille, les bateaux à vapeur rejoignent Alger en un à deux jours.'), 'cgt');
        f(i18n('On emportait peu : une malle ou une valise, des papiers, des vêtements, des outils de son métier, parfois une photo et des graines du pays.'), 'musee');
        return out;
    };
    const ITEMS = ['Les papiers (passeport, acte de naissance)', 'Le billet du bateau', 'Des vêtements chauds', 'Les outils du métier', 'Une photo de la famille', 'Des graines du pays', 'Une lettre de recommandation', 'Un peu d’argent cousu dans la doublure', 'Du pain et du fromage pour le voyage'];
    async function renderSuitcase(host, T) {
        const tr = await T.tree(), list = tr.people.filter(H().safe);
        const guess = p => { const far = (tr.evBy.get('p' + p.id) || []).filter(e => e.place).map(e => tr.places[e.place]).filter(x => x && x.lng != null); return far.some(x => x.lng < -30 && x.lat > 45) ? 'canada' : far.some(x => x.lng < -30 && x.lat < 0) ? 'argentine' : far.some(x => x.lng < -30) ? 'usa' : far.some(x => x.lat < 37.5 && x.lat > 30 && x.lng > -3 && x.lng < 10) ? 'algerie' : ''; };
        const def = list.find(p => guess(p)) || H().startSafe(T, tr) || list[0];
        if (!def) { H().injectCss(); host.innerHTML = T.empty(i18n('Il faut au moins une personne disparue dans l’arbre.'), {icon: '🧳'}); return; }
        H().creation(host, T, {controls: `<label>${esc(i18n('Qui part'))}<select name="who">${H().personOptions(T, list, def.id)}</select></label>
                <label>${esc(i18n('Vers'))}<select name="dest">${[['usa', 'Les États-Unis'], ['canada', 'Le Canada'], ['argentine', 'L’Argentine'], ['algerie', 'L’Algérie']].map(([k, l]) => `<option value="${k}" ${guess(def) === k ? 'selected' : ''}>${esc(i18n(l))}</option>`).join('')}</select></label>
                <label>${esc(i18n('L’année du départ'))}<input type="number" name="year" min="1700" max="2000" value="${def.by ? def.by + 22 : 1890}" style="width:90px"></label>
                <fieldset style="border:0;padding:0;margin:0"><legend class="pk-lab">${esc(i18n('Dans la valise'))}</legend>${ITEMS.map((t, i) => `<label class="checkbox-line"><input type="checkbox" name="it" value="${i}" ${i < 6 ? 'checked' : ''}> ${esc(i18n(t))}</label>`).join('')}<label>${esc(i18n('Autre chose'))}<input name="other" maxlength="60"></label></fieldset>`,
            intro: `<p class="h-l21-note">${esc(i18n('Ce qu’il ou elle a pu emporter, la durée du voyage et l’arrivée, selon l’année et la destination : des ordres de grandeur, chacun avec sa source ↗.'))}</p>`,
            draw: form => {
                const e = form.elements, p = tr.byId.get(Number(e.who.value)), y = Number(e.year.value) || 1890, dest = e.dest.value, facts = B.voyageFacts(dest, y);
                const items = [...form.querySelectorAll('[name=it]:checked')].map(x => i18n(ITEMS[Number(x.value)])).concat(e.other.value.trim() ? [e.other.value.trim()] : []);
                let s = `<text x="105" y="20" text-anchor="middle" font-size="9" font-weight="700">${H().x(i18n('La valise de {name}', {name: p ? T.name(p) : ''}))}</text><text x="105" y="28" text-anchor="middle" font-size="5" fill="#555">${H().x(i18n('Départ en {year}, vers {dest}', {year: String(y), dest: form.querySelector('[name=dest] option:checked').textContent}))}</text>`;
                s += `<rect x="35" y="45" width="140" height="95" fill="#a0673a" stroke="#111" stroke-width="1"/><rect x="85" y="35" width="40" height="12" fill="none" stroke="#111" stroke-width="2.5"/><rect x="35" y="45" width="140" height="10" fill="#7a4a24"/>${H().lines(45, 68, items.map(t => '• ' + t).flatMap(t => H().wrap(t, 48)).slice(0, 12), 4.2, 1.45, 'fill="#fff"')}`;
                s += H().lines(20, 160, facts.flatMap(f => H().wrap('— ' + f.t, 80)), 4.2, 1.45) + H().lines(20, 255, [i18n('Sources :'), ...[...new Set(facts.map(f => i18n(f.s[1]) + ' — ' + f.s[0]))]].flatMap(t => H().wrap(t, 110)), 2.8, 1.4, 'fill="#555"');
                return {pages: [H().a4(s)], title: i18n('La valise de {name}', {name: p ? T.name(p) : ''}), name: 'valise', facts};
            },
            after: (r, out) => out.insertAdjacentHTML('beforeend', `<ul class="h-l21-list" data-facts>${r.facts.map(f => `<li>${esc(f.t)} ${H().src(f.s[0], i18n(f.s[1]))}</li>`).join('')}</ul>`)});
    }
    F.push({key: 'valise-emigrant', group: 'decouvrir', icon: '🧳', title: 'La valise de l’émigrant', desc: 'Ce qu’un ancêtre parti au loin a pu emporter, combien de temps durait le voyage et comment on arrivait : selon l’année et la destination, avec les sources.', render: renderSuitcase});

    /* ═════════ 🍽️ Le menu d'un repas de noces d'antan ═════════ */
    B.MENUS = {limousin: ['Cuisine limousine', ['Bouillon de poule', 'Pâté de pommes de terre', 'Potée limousine', 'Fromages de la ferme', 'Clafoutis aux cerises']], bretagne: ['Cuisine bretonne', ['Galettes de sarrasin', 'Kig ha farz', 'Far breton', 'Crêpes au beurre', 'Cidre']],
        alsace: ['Cuisine alsacienne', ['Bouchée à la reine', 'Choucroute garnie', 'Baeckeoffe', 'Kougelhopf', 'Vin blanc d’Alsace']], provence: ['Cuisine provençale', ['Anchoïade', 'Daube provençale', 'Aïoli', 'Fougasse', 'Calissons']],
        normandie: ['Cuisine normande', ['Soupe à l’oseille', 'Poulet vallée d’Auge', 'Trou normand', 'Camembert', 'Teurgoule']], auvergne: ['Cuisine auvergnate', ['Soupe aux choux', 'Potée auvergnate', 'Truffade', 'Saint-nectaire', 'Pompe aux pommes']],
        sudouest: ['Cuisine gasconne', ['Garbure', 'Confit de canard', 'Haricots tarbais', 'Croustade aux pommes', 'Armagnac']], nord: ['Cuisine du Nord-Pas-de-Calais', ['Flamiche aux poireaux', 'Carbonade flamande', 'Potjevleesch', 'Maroilles', 'Tarte au sucre']],
        savoie: ['Cuisine savoyarde', ['Soupe de légumes', 'Diots au vin blanc', 'Crozets', 'Tomme de Savoie', 'Gâteau de Savoie']], france: ['Cuisine française', ['Bouillon gras', 'Poule au pot', 'Rôti et ses légumes', 'Plateau de fromages', 'Tarte aux fruits']]};
    B.regionOf = pl => { if (!pl || pl.lat == null) return 'france'; const {lat, lng} = pl;
        if (lng < -1.0 && lat > 47.2) return 'bretagne'; if (lat > 49.8) return 'nord'; if (lat > 48.3 && lng > -1.8 && lng < 1.8) return 'normandie'; if (lng > 6.8 && lat > 47.4) return 'alsace';
        if (lng > 5.6 && lat > 45.0 && lat < 46.5) return 'savoie'; if (lat < 44.4 && lng > 4.4) return 'provence'; if (lat >= 45.0 && lat <= 46.5 && lng >= 0.6 && lng <= 2.6) return 'limousin';
        if (lat >= 44.6 && lat <= 46.3 && lng >= 2.0 && lng <= 4.0) return 'auvergne'; if (lat < 44.8 && lng < 1.8) return 'sudouest'; return 'france'; };
    async function renderMenu(host, T) {
        const tr = await T.tree(), fams = tr.families.filter(f => f.my && [f.a, f.b].every(id => H().safe(tr.byId.get(id)))).sort((a, b) => a.my - b.my);
        if (!fams.length) { H().injectCss(); host.innerHTML = T.empty(i18n('Il faut un mariage daté (entre deux personnes disparues) dans l’arbre.'), {icon: '🍽️'}); return; }
        const label = f => `${T.name(tr.byId.get(f.a))} & ${T.name(tr.byId.get(f.b))} (${f.my})`;
        H().creation(host, T, {controls: `<label>${esc(i18n('Le mariage'))}<select name="fam">${fams.map(f => `<option value="${f.id}">${esc(label(f))}</option>`).join('')}</select></label>`,
            intro: `<p class="h-l21-note">${esc(i18n('Un menu imaginé d’après les spécialités de la région et l’époque du mariage, pas le vrai menu de ce jour-là (s’il a été gardé, recopie-le !).'))}</p>`,
            draw: form => {
                const f = tr.families.find(x => x.id === Number(form.elements.fam.value)); if (!f) return null;
                const a = tr.byId.get(f.a), b = tr.byId.get(f.b), pl = tr.places[f.mplace] || tr.places[a.bplace] || tr.places[b.bplace], reg = B.regionOf(pl), [wiki, dishes] = B.MENUS[reg];
                const list = [...dishes, ...(f.my >= 1900 ? ['Pièce montée'] : [])], url = `https://fr.wikipedia.org/wiki/${encodeURIComponent(wiki.replace(/ /g, '_'))}`;
                let s = `<rect x="20" y="15" width="170" height="267" fill="#fffdf6" stroke="#8a6b3a" stroke-width="1.2"/><rect x="24" y="19" width="162" height="259" fill="none" stroke="#8a6b3a" stroke-width="0.4"/><text x="105" y="45" text-anchor="middle" font-size="12" font-style="italic">${H().x(i18n('Menu'))}</text><text x="105" y="58" text-anchor="middle" font-size="5.6">${H().x(i18n('du repas de noces de'))}</text><text x="105" y="70" text-anchor="middle" font-size="7.5" font-weight="700">${H().x(`${a.first} ${(a.last || '').toUpperCase()} & ${b.first} ${(b.last || '').toUpperCase()}`)}</text><text x="105" y="80" text-anchor="middle" font-size="5">${H().x([T.dateFr(f.md, f.my), T.place(tr, f.mplace)].filter(Boolean).join(' · '))}</text>`;
                list.forEach((d, i) => { s += `<text x="105" y="${105 + i * 17}" text-anchor="middle" font-size="7">${H().x(i18n(d))}</text><text x="105" y="${111 + i * 17}" text-anchor="middle" font-size="3" fill="#8a6b3a">❦</text>`; });
                s += `<text x="105" y="268" text-anchor="middle" font-size="2.8" fill="#777">${H().x(i18n('Menu imaginé d’après : {src}', {src: `${wiki} (Wikipédia) — ${url}`}))}</text>`;
                return {pages: [H().a4(s)], title: i18n('Menu de noces'), name: 'menu-noces', src: {url, wiki, more: f.my >= 1900}};
            },
            after: (r, out) => out.insertAdjacentHTML('beforeend', `<p class="h-l21-note" data-menu-src>${H().src(r.src.url, `${r.src.wiki} (Wikipédia)`)} ${r.src.more ? H().src('https://fr.wikipedia.org/wiki/Croquembouche', 'Croquembouche (Wikipédia)') : ''}</p>`)});
    }
    F.push({key: 'menu-noces', group: 'decouvrir', icon: '🍽️', title: 'Le menu d’un repas de noces d’antan', desc: 'Pour un mariage de l’arbre, un menu imaginé d’après les spécialités de la région et de l’époque, à imprimer comme une vraie carte, avec ses sources.', render: renderMenu});

    /* ═════════ 🔢 Notre famille en chiffres (affiche) ═════════ */
    B.figures = (T, tr) => {
        const S = tr.people.filter(p => !p.priv), dead = S.filter(p => p.by && p.dy), top = list => { const m = new Map(); list.filter(Boolean).forEach(x => m.set(x, (m.get(x) || 0) + 1)); return [...m].sort((a, b) => b[1] - a[1])[0] || null; };
        const st = T.start(tr), gens = st ? Math.max(0, ...T.ancestors(tr, st.id, 40).map(a => a.gen)) + 1 : 0;
        const couples = tr.families.filter(f => f.children.length), first = S.filter(p => p.by).sort((a, b) => a.by - b.by)[0];
        return [['👥', i18n('personnes dans l’arbre'), S.length], ['🌳', i18n('générations'), gens], ['📍', i18n('lieux'), Object.keys(tr.places).length], ['📜', i18n('la plus ancienne naissance'), first ? first.by : '—'],
            ['⏳', i18n('ans : la durée de vie moyenne'), dead.length ? Math.round(dead.reduce((s, p) => s + p.dy - p.by, 0) / dead.length) : '—'], ['👶', i18n('enfants par couple, en moyenne'), couples.length ? (couples.reduce((s, f) => s + f.children.length, 0) / couples.length).toFixed(1) : '—'],
            ['🔤', i18n('le prénom le plus donné'), top(S.map(p => p.first?.split(/[\s-]/)[0]))?.[0] || '—'], ['🏷️', i18n('le nom le plus porté'), top(S.map(p => (p.last || '').toUpperCase()))?.[0] || '—'], ['🔨', i18n('le métier le plus fréquent'), top(S.map(p => p.occ))?.[0] || '—'],
            ['🕰️', i18n('années vécues, en tout'), dead.reduce((s, p) => s + p.dy - p.by, 0)]];
    };
    async function renderFigures(host, T) {
        const tr = await T.tree();
        H().creation(host, T, {controls: `<label>${esc(i18n('Le titre'))}<input name="title" maxlength="50" value="${esc(i18n('La famille {name} en chiffres', {name: H().surname(T, tr) || 'MAZAUD'}))}"></label><div><span class="pk-lab">${esc(i18n('Couleur'))}</span>${H().seg('col', [['#2a7de1', i18n('Bleu')], ['#1e6b2f', i18n('Vert')], ['#9b1c1c', i18n('Rouge')]], '#2a7de1')}</div>`,
            draw: form => { const fig = B.figures(T, tr), col = H().segVal(form, 'col');
                let s = `<rect x="0" y="0" width="210" height="40" fill="${col}"/><text x="105" y="26" text-anchor="middle" font-size="11" font-weight="800" fill="#fff">${H().x(form.elements.title.value)}</text>`;
                fig.forEach(([ic, lab, v], i) => { const x = 12 + (i % 2) * 96, y = 50 + Math.floor(i / 2) * 47; s += `<rect x="${x}" y="${y}" width="90" height="42" fill="#fff" stroke="#111" stroke-width="0.8"/><rect x="${x + 2.5}" y="${y + 2.5}" width="90" height="42" fill="${col}" opacity=".15"/><text x="${x + 6}" y="${y + 14}" font-size="9">${ic}</text><text x="${x + 84}" y="${y + 22}" text-anchor="end" font-size="${String(v).length > 9 ? 9 : 15}" font-weight="900">${H().x(v)}</text>${H().lines(x + 6, y + 31, H().wrap(lab, 36).slice(0, 2), 4, 1.25)}`; });
                return {pages: [H().a4(s)], title: form.elements.title.value, name: 'famille-en-chiffres', fig}; }});
    }
    F.push({key: 'famille-chiffres', group: 'decouvrir', icon: '🔢', title: 'Notre famille en chiffres', desc: 'Une affiche : combien de personnes, de générations, de lieux, la durée de vie moyenne, le prénom le plus donné, le métier le plus fréquent…', render: renderFigures});

    /* ═════════ 📏 La toise ═════════ */
    const COLORS = ['#2a7de1', '#c0392b', '#1e8449', '#b9770e', '#7d3c98', '#117a65'];
    B.toiseSvg = items => {
        const kids = [...new Set(items.map(x => x.data?.child || x.title))], maxCm = Math.max(120, ...items.map(x => Number(x.data?.cm) || 0)) + 10;
        let s = `<rect x="70" y="20" width="40" height="250" fill="#f6e7c8" stroke="#111" stroke-width="0.8"/>`;
        for (let cm = 0; cm <= maxCm; cm += 10) { const y = 270 - (cm / maxCm) * 250; s += `<line x1="70" y1="${H().r(y)}" x2="${cm % 50 ? 80 : 90}" y2="${H().r(y)}" stroke="#111" stroke-width="0.4"/><text x="66" y="${H().r(y + 1.4)}" text-anchor="end" font-size="3.5">${cm}</text>`; }
        items.slice().sort((a, b) => (Number(a.data?.cm) || 0) - (Number(b.data?.cm) || 0)).forEach((x, i) => { const k = kids.indexOf(x.data?.child || x.title), cm = Number(x.data?.cm) || 0, y = H().r(270 - (cm / maxCm) * 250), col = COLORS[k % COLORS.length];
            s += `<line x1="70" y1="${y}" x2="${112 + (i % 3) * 30}" y2="${y}" stroke="${col}" stroke-width="0.8"/><text x="${113 + (i % 3) * 30}" y="${H().r(y - 0.8)}" font-size="3.2" fill="${col}" font-weight="700">${H().x(`${x.data?.child || x.title} · ${cm} cm`)}</text><text x="${113 + (i % 3) * 30}" y="${H().r(y + 2.8)}" font-size="2.6" fill="#555">${H().x(x.data?.date || '')}</text>`; });
        return H().a4(`<text x="105" y="12" text-anchor="middle" font-size="7" font-weight="700">${H().x(i18n('La toise de la famille'))}</text>${s}`);
    };
    async function renderToise(host, T) {
        H().injectCss(); if (kiosk()) return notInKiosk(host, T);
        const draw = async () => {
            const items = (await T.items('height')).sort((a, b) => String(a.data?.date).localeCompare(String(b.data?.date)));
            const kids = [...new Set(items.map(x => x.data?.child))];
            host.innerHTML = `${ro() ? '' : `<form class="h-l21-panel h-l21-form" data-toise-form><label>${esc(i18n('L’enfant'))}<input name="child" maxlength="40" list="l21-kids" required placeholder="Lucie"><datalist id="l21-kids">${kids.map(k => `<option>${esc(k)}</option>`).join('')}</datalist></label><label>${esc(i18n('La date'))}<input type="date" name="date" value="${today()}" required></label><label>${esc(i18n('Taille (cm)'))}<input type="number" name="cm" min="30" max="230" step="0.5" required style="width:90px"></label><label>${esc(i18n('Un mot'))}<input name="note" maxlength="80"></label><button class="button" type="submit">${esc(i18n('＋ Ajouter la mesure'))}</button></form>`}
                ${items.length ? `<div class="h-l21-out"><div class="h-l21-sheet" data-toise-chart>${B.toiseSvg(items)}</div><ul class="h-l21-list" data-toise-list>${items.map(x => `<li><b>${esc(x.data?.child)}</b> · ${esc(x.data?.cm)} cm · ${esc(T.dateFr(x.data?.date))}${x.body ? ` — ${esc(x.body)}` : ''} ${ro() ? '' : `<button type="button" class="h-tr-link" data-toise-del="${x.id}">${esc(i18n('Supprimer'))}</button>`}</li>`).join('')}</ul></div>` : T.empty(i18n('Aucune mesure pour l’instant'), {icon: '📏', hint: i18n('Note la taille des enfants à chaque anniversaire : la toise se dessine toute seule.')})}
                <p class="h-l21-note">${esc(i18n('Gardé sur cet ordinateur seulement, jamais montré en mode consultation.'))}</p>`;
            T.actions(host, {print: items.length ? {attrs: 'data-l21-print', run: () => H().print(i18n('La toise de la famille'), [B.toiseSvg(items)])} : null});
        };
        host.addEventListener('submit', async e => { const f = e.target.closest('[data-toise-form]'); if (!f) return; e.preventDefault(); const el = f.elements;
            if (!el.child.value.trim()) return T.fail(el.child, i18n('Écris le prénom de l’enfant.'));
            await T.save({kind: 'height', title: el.child.value.trim(), body: el.note.value.trim(), data: {child: el.child.value.trim(), date: el.date.value, cm: Number(el.cm.value)}}); T.toast(i18n('Mesure ajoutée.'), 'success'); draw(); });
        host.addEventListener('click', e => { const d = e.target.closest('[data-toise-del]'); if (d) T.removeUndo(Number(d.dataset.toiseDel), {msg: i18n('Mesure supprimée.'), after: draw}); });
        await draw();
    }
    F.push({key: 'toise', group: 'memoire', icon: '📏', title: 'La toise', desc: 'La taille des enfants au fil des années, comme les traits au crayon sur le chambranle de la porte : une toise qui se dessine, à imprimer.', render: renderToise});

    /* ═════════ 🖍️ Les dessins des enfants ═════════ */
    async function renderDrawings(host, T) {
        H().injectCss(); if (kiosk()) return notInKiosk(host, T);
        const draw = async () => {
            const items = (await T.items('drawing')).sort((a, b) => String(b.data?.date).localeCompare(String(a.data?.date)));
            host.innerHTML = `${ro() ? '' : `<form class="h-l21-panel h-l21-form" data-dr-form><label>${esc(i18n('Le dessin (photo ou scan)'))}<input type="file" name="file" accept="image/*" required></label><label>${esc(i18n('Le titre'))}<input name="title" maxlength="80" placeholder="${esc(i18n('La maison de mamie'))}"></label><label>${esc(i18n('Par'))}<input name="artist" maxlength="40" required placeholder="Lucie"></label><label>${esc(i18n('Âge'))}<input type="number" name="age" min="1" max="18" style="width:70px"></label><label>${esc(i18n('La date'))}<input type="date" name="date" value="${today()}"></label><button class="button" type="submit">${esc(i18n('＋ Ranger le dessin'))}</button></form>`}
                ${items.length ? `<div class="h-l21-grid" data-dr-list>${items.map(x => `<figure class="h-l21-card" style="margin:0" data-dr="${x.id}"><img src="media/${encodeURIComponent(x.data?.filename || '')}" alt="${esc(x.title)}" style="width:100%;height:170px;object-fit:contain;background:#fff;border:2px solid var(--ink,#111)" loading="lazy"><figcaption><b>${esc(x.title)}</b><br><small>${esc(i18n('par {name}', {name: x.data?.artist || '?'}))}${x.data?.age ? ` (${esc(i18n('{n} ans', {n: String(x.data.age)}))})` : ''} · ${esc(T.dateFr(x.data?.date))}</small>${ro() ? '' : ` <button type="button" class="h-tr-link h-tr-noprint" data-dr-del="${x.id}">${esc(i18n('Retirer'))}</button>`}</figcaption></figure>`).join('')}</div>` : T.empty(i18n('Aucun dessin rangé pour l’instant'), {icon: '🖍️', hint: i18n('Photographie ou scanne les dessins : ils sont datés et rangés dans les médias de cet ordinateur.')})}`;
            T.actions(host, {print: items.length ? {attrs: 'data-l21-print', run: () => T.printNode(i18n('Les dessins des enfants'), host.querySelector('[data-dr-list]'), '.h-l21-grid{display:grid;grid-template-columns:1fr 1fr;gap:5mm}figure{margin:0;break-inside:avoid;border:1px solid #999;padding:3mm}figure img{width:100%;height:80mm;object-fit:contain}')} : null});
        };
        host.addEventListener('submit', async e => { const f = e.target.closest('[data-dr-form]'); if (!f) return; e.preventDefault(); const el = f.elements, file = el.file.files[0];
            if (!file) return T.fail(el.file, i18n('Choisis l’image du dessin.')); if (!el.artist.value.trim()) return T.fail(el.artist, i18n('Écris qui l’a dessiné.'));
            const title = el.title.value.trim() || i18n('Dessin de {name}', {name: el.artist.value.trim()});
            const m = await T.upload(file, 'image', title, file.name || 'dessin.png');
            await T.save({kind: 'drawing', title, data: {media_id: m.media_id, filename: m.filename, artist: el.artist.value.trim(), age: Number(el.age.value) || null, date: el.date.value}});
            T.toast(i18n('Dessin rangé.'), 'success'); draw(); });
        host.addEventListener('click', e => { const d = e.target.closest('[data-dr-del]'); if (d) T.removeUndo(Number(d.dataset.drDel), {msg: i18n('Dessin retiré (l’image reste dans les médias).'), after: draw}); });
        await draw();
    }
    F.push({key: 'dessins-enfants', group: 'memoire', icon: '🖍️', title: 'Les dessins des enfants', desc: 'Les dessins photographiés ou scannés, datés, avec le prénom et l’âge : une galerie gardée sur cet ordinateur, à imprimer.', render: renderDrawings});

    /* ═════════ 🌟 Les premières fois ═════════ */
    const FIRSTS = ['Premier sourire', 'Première dent', 'Premiers pas', 'Premier mot', 'Premier jour d’école', 'Premier vélo sans roulettes', 'Premier voyage', 'Première nuit chez les grands-parents'];
    async function renderFirsts(host, T) {
        H().injectCss(); if (kiosk()) return notInKiosk(host, T);
        const draw = async () => {
            const items = (await T.items('first')).sort((a, b) => String(a.data?.date).localeCompare(String(b.data?.date)));
            host.innerHTML = `${ro() ? '' : `<form class="h-l21-panel h-l21-form" data-fi-form><label>${esc(i18n('Qui'))}<input name="who" maxlength="40" required placeholder="Lucie"></label><label>${esc(i18n('Quoi'))}<input name="what" maxlength="80" list="l21-firsts" required><datalist id="l21-firsts">${FIRSTS.map(f => `<option>${esc(i18n(f))}</option>`).join('')}</datalist></label><label>${esc(i18n('La date'))}<input type="date" name="date" value="${today()}"></label><label>${esc(i18n('Ce qui s’est passé'))}<input name="note" maxlength="200"></label><button class="button" type="submit">${esc(i18n('＋ Garder ce moment'))}</button></form>`}
                ${items.length ? `<ol class="h-l21-list" data-fi-list>${items.map(x => `<li><b>${esc(T.dateFr(x.data?.date))}</b> · ${esc(x.data?.who)} : ${esc(x.title)}${x.body ? `<br><small>${esc(x.body)}</small>` : ''} ${ro() ? '' : `<button type="button" class="h-tr-link h-tr-noprint" data-fi-del="${x.id}">${esc(i18n('Supprimer'))}</button>`}</li>`).join('')}</ol>` : T.empty(i18n('Aucune première fois pour l’instant'), {icon: '🌟'})}`;
            T.actions(host, {print: items.length ? {attrs: 'data-l21-print', run: () => T.printNode(i18n('Les premières fois'), host.querySelector('[data-fi-list]'))} : null});
        };
        host.addEventListener('submit', async e => { const f = e.target.closest('[data-fi-form]'); if (!f) return; e.preventDefault(); const el = f.elements;
            await T.save({kind: 'first', title: el.what.value.trim(), body: el.note.value.trim(), data: {who: el.who.value.trim(), date: el.date.value}}); T.toast(i18n('Gardé.'), 'success'); draw(); });
        host.addEventListener('click', e => { const d = e.target.closest('[data-fi-del]'); if (d) T.removeUndo(Number(d.dataset.fiDel), {after: draw}); });
        await draw();
    }
    F.push({key: 'premieres-fois', group: 'memoire', icon: '🌟', title: 'Les premières fois', desc: 'Premiers pas, premier mot, première dent, premier jour d’école : les grands petits moments, datés, dans l’ordre.', render: renderFirsts});

    /* ═════════ 🎧 Le mur des voix ═════════ */
    B.voiceSources = async T => {
        const [ivs, extra] = await Promise.all([T.items('interview').catch(() => []), T.items('voices').catch(() => [])]);
        const cfg = extra.find(x => x.title === '__order__') || null, adds = extra.filter(x => x.title !== '__order__');
        const ids = [...ivs.map(x => x.data?.media_id), ...adds.map(x => x.data?.media_id)].filter(Boolean).join(',');
        const media = ids ? ((await T.api('tresor_media', {ids}).catch(() => ({}))).media || []) : [], byId = new Map(media.map(m => [Number(m.id), m]));
        let list = [...ivs.map(x => ({key: 'i' + x.id, title: x.title, person_id: x.person_id, m: byId.get(Number(x.data?.media_id)), chapters: x.data?.chapters || []})), ...adds.map(x => ({key: 'v' + x.id, id: x.id, title: x.title, person_id: x.person_id, m: byId.get(Number(x.data?.media_id)), chapters: []}))].filter(x => x.m);
        const order = cfg?.data?.order || []; list.sort((a, b) => { const i = order.indexOf(a.key), j = order.indexOf(b.key); return (i < 0 ? 1e6 : i) - (j < 0 ? 1e6 : j); });
        return {list, cfg};
    };
    async function renderVoices(host, T) {
        H().injectCss(); const tr = await T.tree();
        let {list, cfg} = await B.voiceSources(T);
        const saveOrder = async () => { if (ro()) return; const r = await T.save({id: cfg?.id, kind: 'voices', title: '__order__', data: {order: list.map(x => x.key)}}); if (!cfg) cfg = {id: r?.id || r?.result?.id}; };
        const draw = () => {
            host.innerHTML = `${ro() ? '' : `<form class="h-l21-panel h-l21-form" data-vo-form><label>${esc(i18n('Ajouter un enregistrement (son)'))}<input type="file" name="file" accept="audio/*" required></label><label>${esc(i18n('Le titre'))}<input name="title" maxlength="80" required placeholder="${esc(i18n('Mémé chante la berceuse'))}"></label><button class="button" type="submit">${esc(i18n('＋ Ajouter au mur'))}</button></form>`}
                ${list.length ? `<div class="h-l21-grid" data-vo-wall>${list.map((x, i) => { const p = tr.byId.get(x.person_id); return `<article class="h-l21-card" data-vo="${esc(x.key)}">${p ? `<div style="display:flex;gap:8px;align-items:center">${window.LCNDA_UI?.avatar ? window.LCNDA_UI.avatar({id: p.id, first_name: p.first, last_name: p.last, gender: p.gender, photo: T.portraitUrl(p), name: p.name}, 40, {noSosa: true}) : ''}<b>${esc(T.name(p))}</b></div>` : ''}<h4>${esc(x.title)}</h4><audio controls preload="none" src="media/${encodeURIComponent(x.m.filename)}" style="width:100%"></audio>${x.chapters.length ? `<small>${esc(i18n('{n} questions', {n: String(x.chapters.length)}))}</small>` : ''}
                    ${ro() ? '' : `<div class="h-l21-acts h-tr-noprint"><button type="button" class="button small secondary" data-vo-up="${i}" ${i ? '' : 'disabled'} aria-label="${esc(i18n('Monter'))}">↑</button><button type="button" class="button small secondary" data-vo-down="${i}" ${i < list.length - 1 ? '' : 'disabled'} aria-label="${esc(i18n('Descendre'))}">↓</button>${x.id ? `<button type="button" class="h-tr-link" data-vo-del="${x.id}">${esc(i18n('Retirer'))}</button>` : ''}</div>`}</article>`; }).join('')}</div>` : T.empty(i18n('Aucun enregistrement pour l’instant'), {icon: '🎧', hint: i18n('Les entretiens enregistrés (🎙️ L’entretien guidé) viennent ici tout seuls ; ajoute aussi une chanson, un message, un rire.')})}`;
            T.actions(host, {primary: list.length ? {label: i18n('▶ Écouter à la suite'), attrs: 'data-vo-all', run: () => { const au = [...host.querySelectorAll('[data-vo-wall] audio')]; au.forEach((a, k) => { a.onended = () => au[k + 1]?.play().catch(() => {}); }); au[0]?.play().catch(() => {}); }} : null});
            ext.voixThemes?.decorate?.(host, list); // ☎️ les thèmes de chaque voix et « 🎲 un souvenir au hasard » (app-inattendues-2a.js)
        };
        host.addEventListener('click', async e => {
            const up = e.target.closest('[data-vo-up],[data-vo-down]'); if (up) { const i = Number(up.dataset.voUp ?? up.dataset.voDown), j = up.dataset.voUp != null ? i - 1 : i + 1; [list[i], list[j]] = [list[j], list[i]]; draw(); await saveOrder(); return; }
            const d = e.target.closest('[data-vo-del]'); if (d) await T.removeUndo(Number(d.dataset.voDel), {msg: i18n('Retiré du mur (le son reste dans les médias).'), after: async () => { ({list, cfg} = await B.voiceSources(T)); draw(); }});
        });
        host.addEventListener('submit', async e => { const f = e.target.closest('[data-vo-form]'); if (!f) return; e.preventDefault(); const el = f.elements, file = el.file.files[0]; if (!file) return T.fail(el.file, i18n('Choisis le fichier son.'));
            const m = await T.upload(file, 'audio', el.title.value.trim(), file.name || 'voix.webm'); await T.save({kind: 'voices', title: el.title.value.trim(), data: {media_id: m.media_id}});
            ({list, cfg} = await B.voiceSources(T)); draw(); T.toast(i18n('Ajouté au mur des voix.'), 'success'); });
        draw();
    }
    F.push({key: 'mur-des-voix', group: 'memoire', icon: '🎧', title: 'Le mur des voix', desc: 'Toutes les voix de la famille au même endroit : les entretiens enregistrés, une chanson, un message. Dans l’ordre choisi, à écouter à la suite.', render: renderVoices});

    /* ═════════ 📕 Le petit dictionnaire de la famille (les expressions de Mémoire familiale) ═════════ */
    async function renderDict(host, T) {
        H().injectCss(); const tr = await T.tree();
        const mem = await T.api('family_memories', {kind: 'expression'}).then(r => r.memories || []).catch(() => []);
        const who = m => (m.people || []).map(x => { const p = tr.byId.get(Number(x.person?.id)); if (!p || p.priv) return ''; return H().safe(p) ? T.name(p) : p.first; }).filter(Boolean);
        // une expression liée à une fiche confidentielle (ou absente de l'arbre montré, en consultation) n'est pas reprise
        const hidden = m => (m.people || []).some(x => { const p = tr.byId.get(Number(x.person?.id)); return !p || p.priv; });
        const entries = mem.filter(m => !hidden(m)).map(m => ({word: m.title, def: m.content, origin: m.origin_text, who: who(m)})).sort((a, b) => a.word.localeCompare(b.word, 'fr'));
        const go = () => { A().state.listType = 'family_memories'; A().setModule('listes'); };
        host.innerHTML = entries.length ? `<div class="h-l21-panel" data-dict>${entries.map((e, i) => `${!i || H().up(entries[i - 1].word)[0] !== H().up(e.word)[0] ? `<h3 style="margin-top:12px">${esc(H().up(e.word)[0] || '#')}</h3>` : ''}<p data-dict-word><b>${esc(e.word)}</b> — ${esc(e.def || '…')}${e.origin ? ` <i>(${esc(e.origin)})</i>` : ''}${e.who.length ? ` <small>— ${esc(i18n('dit par {names}', {names: T.and(e.who)}))}</small>` : ''}</p>`).join('')}</div>`
            : T.empty(i18n('Aucune expression de la famille pour l’instant'), {icon: '📕', hint: i18n('Ajoute-les dans Listes › Mémoire familiale, sorte « Expression » : la phrase, ce qu’elle veut dire, qui la disait.')});
        T.actions(host, {primary: ro() ? null : {label: i18n('＋ Une expression (Mémoire familiale)'), attrs: 'data-dict-add', run: go},
            print: entries.length ? {attrs: 'data-l21-print', run: () => ext.tresorPrint(i18n('Le petit dictionnaire de la famille'), '@page{size:A5;margin:12mm}.pg{font-family:Georgia,serif;columns:2;column-gap:6mm;font-size:10pt}.pg h1{column-span:all;text-align:center}h3{font-size:16pt;border-bottom:1px solid #111;margin:4mm 0 1mm}p{margin:0 0 2mm;break-inside:avoid}', `<div class="pg"><h1>${esc(i18n('Le petit dictionnaire de la famille'))}</h1>${host.querySelector('[data-dict]').innerHTML}</div>`)} : null});
    }
    F.push({key: 'dictionnaire-famille', group: 'memoire', icon: '📕', title: 'Le petit dictionnaire de la famille', desc: 'Les expressions et les mots à nous (Listes › Mémoire familiale) rangés de A à Z, avec ce qu’ils veulent dire et qui les disait : un petit livre à imprimer.', render: renderDict});
    ext.tresorRelated['dictionnaire-famille'] = [[i18n('📒 Mémoire familiale (Listes)'), () => { A().state.listType = 'family_memories'; A().setModule('listes'); }]];

    /* ═════════ 🎪 Le kit de la cousinade ═════════ */
    B.branches = (T, tr, fam, living) => {
        const ok = p => p && !p.priv && (living || H().safe(p));
        return fam.children.map(cid => tr.byId.get(cid)).filter(Boolean).map((c, i) => ({head: c, color: COLORS[i % COLORS.length], people: [c, ...T.descendants(tr, [c.id], 12).map(d => tr.byId.get(d.id))].filter(ok)}));
    };
    async function renderCousinade(host, T) {
        const tr = await T.tree(), fams = tr.families.filter(f => f.children.length >= 2 && [f.a, f.b].filter(Boolean).every(id => tr.byId.get(id) && !tr.byId.get(id).priv)).sort((a, b) => (a.my || 9999) - (b.my || 9999));
        if (!fams.length) { H().injectCss(); host.innerHTML = T.empty(i18n('Il faut un couple avec au moins deux enfants dans l’arbre.'), {icon: '🎪'}); return; }
        const lab = f => [f.a, f.b].map(id => tr.byId.get(id)).filter(Boolean).map(p => T.name(p)).join(' & ');
        H().creation(host, T, {controls: `<label>${esc(i18n('Les ancêtres communs'))}<select name="fam">${fams.map(f => `<option value="${f.id}">${esc(lab(f))}</option>`).join('')}</select></label>
                <div><span class="pk-lab">${esc(i18n('Imprimer'))}</span>${H().seg('what', [['inv', i18n('✉️ L’invitation')], ['badge', i18n('🏷️ Les badges')], ['plan', i18n('🪑 Le plan de table')]], 'inv')}</div>
                <label>${esc(i18n('La date'))}<input name="when" maxlength="40" value="${esc(i18n('le dimanche 4 juillet'))}"></label><label>${esc(i18n('Le lieu'))}<input name="where" maxlength="60" value="${esc(i18n('à la salle des fêtes de Valombre'))}"></label>
                ${kiosk() ? '' : `<label class="checkbox-line"><input type="checkbox" name="living"> ${esc(i18n('Avec les cousins vivants (badges et plan de table, pour la fête seulement)'))}</label>`}`,
            intro: `<p class="h-l21-note">${esc(i18n('Une branche par enfant du couple, chacune sa couleur : l’invitation, les badges et le plan de table à imprimer. Pour les jeux : le bingo de la cousinade et le quiz ; pour le mur : la frise géante.'))}</p>`,
            draw: form => {
                const e = form.elements, f = tr.families.find(x => x.id === Number(e.fam.value)), br = B.branches(T, tr, f, !!e.living?.checked), what = H().segVal(form, 'what'), title = i18n('La cousinade des descendants de {names}', {names: lab(f)});
                if (what === 'inv') { let s = `<rect x="15" y="15" width="180" height="267" fill="none" stroke="#111" stroke-width="1.2"/><text x="105" y="50" text-anchor="middle" font-size="14" font-weight="800">${H().x(i18n('Grande cousinade !'))}</text>${H().lines(105, 70, H().wrap(title, 40), 7, 1.3, 'text-anchor="middle"')}<text x="105" y="110" text-anchor="middle" font-size="8">${H().x(e.when.value)}</text><text x="105" y="122" text-anchor="middle" font-size="6">${H().x(e.where.value)}</text>`;
                    br.forEach((b, i) => { s += `<rect x="${30 + (i % 3) * 52}" y="${150 + Math.floor(i / 3) * 22}" width="48" height="18" fill="${b.color}" opacity=".25" stroke="${b.color}"/><text x="${54 + (i % 3) * 52}" y="${161 + Math.floor(i / 3) * 22}" text-anchor="middle" font-size="4.4" font-weight="700">${H().x(i18n('Branche {name}', {name: b.head.first || T.name(b.head)}))}</text>`; });
                    s += `<text x="105" y="250" text-anchor="middle" font-size="5">${H().x(i18n('Apporte tes photos, tes souvenirs et ton plus beau sourire.'))}</text>`; return {pages: [H().a4(s)], title, name: 'cousinade-invitation'}; }
                if (what === 'badge') { const all = br.flatMap(b => b.people.map(p => ({p, b}))), pages = []; for (let i = 0; i < all.length; i += 10) pages.push(H().a4(all.slice(i, i + 10).map(({p, b}, k) => { const x = 12 + (k % 2) * 95, y = 12 + Math.floor(k / 2) * 55;
                    return `<g data-badge><rect x="${x}" y="${y}" width="90" height="50" fill="#fff" stroke="#111" stroke-width="0.6"/><rect x="${x}" y="${y}" width="90" height="12" fill="${b.color}"/><text x="${x + 45}" y="${y + 8.5}" text-anchor="middle" font-size="4.6" fill="#fff" font-weight="700">${H().x(i18n('Branche {name}', {name: b.head.first || T.name(b.head)}))}</text><text x="${x + 45}" y="${y + 30}" text-anchor="middle" font-size="${p.living ? 9 : 7}" font-weight="800">${H().x(p.living ? p.first : T.name(p))}</text><text x="${x + 45}" y="${y + 40}" text-anchor="middle" font-size="3.6" fill="#555">${H().x(p.living ? '' : T.life(p))}</text></g>`; }).join(''))); return {pages, title, name: 'cousinade-badges'}; }
                let s = `<text x="105" y="16" text-anchor="middle" font-size="8" font-weight="700">${H().x(i18n('Le plan de table'))}</text>`;
                br.forEach((b, i) => { const x = 12 + (i % 2) * 96, y = 26 + Math.floor(i / 2) * 88, names = b.people.map(p => (p.living ? p.first : T.name(p)));
                    s += `<circle cx="${x + 45}" cy="${y + 40}" r="20" fill="${b.color}" opacity=".2" stroke="${b.color}"/><text x="${x + 45}" y="${y + 42}" text-anchor="middle" font-size="4.6" font-weight="700">${H().x(i18n('Table {n}', {n: String(i + 1)}))}</text><text x="${x + 45}" y="${y + 8}" text-anchor="middle" font-size="5" font-weight="700" fill="${b.color}">${H().x(i18n('Branche {name}', {name: b.head.first || T.name(b.head)}))}</text>${H().lines(x + 2, y + 68, names.slice(0, 6).map(n => '• ' + n), 3.4, 1.3)}`; });
                return {pages: [H().a4(s)], title, name: 'cousinade-plan'};
            }});
        ext.tresorRelated['kit-cousinade'] = [[i18n('🎯 Le bingo de la cousinade'), () => ext.tresors.open('bingo-cousinade')], [i18n('🗓️ La frise géante'), () => ext.tresors.open('frise-geante')]];
    }
    F.push({key: 'kit-cousinade', group: 'memoire', icon: '🎪', title: 'Le kit de la cousinade', desc: 'Tout pour la grande fête de famille : l’invitation, les badges aux couleurs de chaque branche, le plan de table par branche, et les jeux.', render: renderCousinade});

    /* ═════════ 🎒 L'exposé pour l'école ═════════ */
    async function renderSchool(host, T) {
        const tr = await T.tree(), st = T.start(tr), list = H().lineage(T, tr, 6).filter(x => x.gen > 0).map(x => x.p);
        if (!list.length) { H().injectCss(); host.innerHTML = T.empty(i18n('Il faut au moins un ancêtre disparu dans l’arbre.'), {icon: '🎒'}); return; }
        const path = p => { const out = []; let cur = p; for (let k = 0; k < 12 && cur; k++) { out.unshift(cur); cur = tr.people.find(c => (c.father === cur.id || c.mother === cur.id) && (c.id === st?.id || T.ancestors(tr, st?.id || 0, 30).some(a => a.id === c.id))); } return out; };
        H().creation(host, T, {controls: `<label>${esc(i18n('Mon ancêtre'))}<select name="who">${H().personOptions(T, list, list[Math.min(2, list.length - 1)].id)}</select></label><label>${esc(i18n('Mon prénom'))}<input name="me" maxlength="30" placeholder="Lucie"></label><label>${esc(i18n('Ma classe'))}<input name="cls" maxlength="20" placeholder="CM1"></label>`,
            intro: `<p class="h-l21-note">${esc(i18n('Deux pages pour présenter un ancêtre en classe : sa fiche, son histoire racontée simplement, le chemin de l’arbre jusqu’à toi, et des questions à poser à la famille. Ton nom ne sort pas de l’ordinateur : écris-le à la main si tu préfères.'))}</p>`,
            draw: form => {
                const e = form.elements, p = tr.byId.get(Number(e.who.value)); if (!p) return null;
                const story = H().kidStory(T, tr, p), chain = path(p).filter(x => x.id !== st?.id), me = e.me.value.trim() || i18n('Moi');
                const p1 = H().a4(`<text x="105" y="18" text-anchor="middle" font-size="9" font-weight="800">${H().x(i18n('Mon ancêtre : {name}', {name: T.name(p)}))}</text><text x="105" y="26" text-anchor="middle" font-size="4.4" fill="#555">${H().x([me, e.cls.value].filter(Boolean).join(' · '))}</text>${H().face(T, p, 15, 35, 60, 75)}
                    ${H().lines(82, 44, [`${i18n('Né(e)')} : ${T.dateFr(p.bd, p.by) || '?'} ${T.place(tr, p.bplace) ? '· ' + T.place(tr, p.bplace) : ''}`, `${i18n('Mort(e)')} : ${T.dateFr(p.dd, p.dy) || '?'} ${T.place(tr, p.dplace) ? '· ' + T.place(tr, p.dplace) : ''}`, `${i18n('Métier')} : ${p.occ || '?'}`, `${i18n('Âge atteint')} : ${p.by && p.dy ? p.dy - p.by : '?'}`].flatMap(t => H().wrap(t, 42)), 4.6, 1.5)}
                    <text x="15" y="128" font-size="6" font-weight="700">${H().x(i18n('Son histoire'))}</text>${H().lines(15, 138, story.flatMap(t => H().wrap(t, 72)), 4.6, 1.45)}`);
                let tree = ''; [...chain, {first: me, last: '', id: 0}].forEach((x, i) => { const y = 40 + i * 22; tree += `<rect x="60" y="${y}" width="90" height="15" fill="${x.id ? '#fff' : '#c4dcf5'}" stroke="#111" stroke-width="0.6"/><text x="105" y="${y + 9.5}" text-anchor="middle" font-size="4.8" font-weight="700">${H().x(x.id ? T.name(x) : me)}</text>${i < chain.length ? `<line x1="105" y1="${y + 15}" x2="105" y2="${y + 22}" stroke="#111"/>` : ''}`; });
                const qs = [i18n('Qui, dans la famille, se souvient de lui ou d’elle ?'), i18n('Y a-t-il une photo, un objet, une lettre qui vient de lui ou d’elle ?'), i18n('Comment vivait-on à cette époque dans son village ?')];
                const p2 = H().a4(`<text x="105" y="18" text-anchor="middle" font-size="8" font-weight="800">${H().x(i18n('De mon ancêtre jusqu’à moi'))}</text>${tree}<text x="15" y="${Math.min(240, 60 + (chain.length + 1) * 22)}" font-size="6" font-weight="700">${H().x(i18n('Mes questions à la famille'))}</text>${qs.map((q, i) => `<text x="15" y="${Math.min(250, 70 + (chain.length + 1) * 22) + i * 14}" font-size="4.4">${H().x('• ' + q)}</text><line x1="15" y1="${Math.min(250, 70 + (chain.length + 1) * 22) + i * 14 + 6}" x2="195" y2="${Math.min(250, 70 + (chain.length + 1) * 22) + i * 14 + 6}" stroke="#bbb" stroke-width="0.3"/>`).join('')}`);
                return {pages: [p1, p2], title: i18n('Mon exposé : {name}', {name: T.name(p)}), name: 'expose-ecole'};
            }});
    }
    F.push({key: 'expose-ecole', group: 'memoire', icon: '🎒', title: 'L’exposé pour l’école', desc: 'Le kit de l’enfant pour présenter un ancêtre en classe : sa fiche, son histoire, le chemin de l’arbre jusqu’à lui, des questions à poser. Deux pages à imprimer.', render: renderSchool});

    /* ═════════ 🔐 La boîte à secrets (chiffrée dans le navigateur) ═════════ */
    const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf))), unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
    const keyOf = async (pass, salt, iter) => { const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']); return crypto.subtle.deriveKey({name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256'}, base, {name: 'AES-GCM', length: 256}, false, ['encrypt', 'decrypt']); };
    /** chiffrer : PBKDF2 (SHA-256, 250 000 tours) puis AES-GCM 256 ; seul le texte chiffré, le sel et le vecteur sont gardés */
    B.seal = async (text, pass) => { const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12)), iter = 250000, key = await keyOf(pass, salt, iter);
        const ct = await crypto.subtle.encrypt({name: 'AES-GCM', iv}, key, new TextEncoder().encode(text)); return {ct: b64(ct), salt: b64(salt), iv: b64(iv), iter, alg: 'PBKDF2-SHA256/AES-GCM-256'}; };
    /** déchiffrer → le texte, ou null si la phrase secrète est fausse */
    B.unseal = async (box, pass) => { try { const key = await keyOf(pass, unb64(box.salt), Number(box.iter) || 250000); const pt = await crypto.subtle.decrypt({name: 'AES-GCM', iv: unb64(box.iv)}, key, unb64(box.ct)); return new TextDecoder().decode(pt); } catch (_) { return null; } };
    async function renderSecrets(host, T) {
        H().injectCss(); if (kiosk()) return notInKiosk(host, T);
        if (!window.crypto?.subtle) { host.innerHTML = T.empty(i18n('Ce navigateur ne sait pas chiffrer (WebCrypto absent).'), {icon: '⛔'}); return; }
        const draw = async () => {
            const items = await T.items('secret');
            host.innerHTML = `<p class="h-l21-warn" data-secret-warn>${esc(i18n('⚠️ La phrase secrète n’est jamais gardée ni envoyée : si elle est perdue, le secret ne pourra plus jamais être lu, par personne.'))}</p>
                ${ro() ? '' : `<form class="h-l21-panel h-l21-form" data-sec-form><label>${esc(i18n('Le titre (visible)'))}<input name="title" maxlength="80" required placeholder="${esc(i18n('Pour les 18 ans de Lucie'))}"></label><label style="flex:1 1 100%">${esc(i18n('Le secret'))}<textarea name="text" rows="4" required maxlength="20000"></textarea></label>
                    <label>${esc(i18n('S’ouvre à partir du'))}<input type="date" name="open"></label><label>${esc(i18n('Pour (les personnes choisies)'))}<input name="for" maxlength="120" placeholder="Lucie, Paul"></label>
                    <label>${esc(i18n('Phrase secrète'))}<input type="password" name="pass" minlength="8" required autocomplete="new-password"></label><label>${esc(i18n('La même, encore'))}<input type="password" name="pass2" required autocomplete="new-password"></label><label>${esc(i18n('Un indice (facultatif, visible)'))}<input name="hint" maxlength="80"></label><button class="button" type="submit">${esc(i18n('🔐 Chiffrer et ranger'))}</button></form>`}
                ${items.length ? `<ul class="h-l21-list" data-sec-list>${items.map(x => { const locked = x.open_at && x.open_at > today(); return `<li data-sec="${x.id}"><b>🔐 ${esc(x.title)}</b>${x.data?.for ? ` · ${esc(i18n('pour {names}', {names: x.data.for}))}` : ''}${x.open_at ? ` · ${esc(i18n('s’ouvre le {date}', {date: T.dateFr(x.open_at)}))}` : ''}${x.data?.hint ? `<br><small>${esc(i18n('Indice : {hint}', {hint: x.data.hint}))}</small>` : ''}
                    <div class="h-l21-acts">${locked ? `<small>${esc(i18n('Encore fermée.'))}</small>` : `<input type="password" data-sec-pass placeholder="${esc(i18n('Phrase secrète'))}" autocomplete="off"><button type="button" class="button small" data-sec-open>${esc(i18n('🔓 Ouvrir'))}</button>`}${ro() ? '' : `<button type="button" class="h-tr-link" data-sec-del="${x.id}">${esc(i18n('Supprimer'))}</button>`}</div><div data-sec-out></div></li>`; }).join('')}</ul>` : T.empty(i18n('Aucun secret pour l’instant'), {icon: '🔐'})}`;
        };
        host.addEventListener('submit', async e => { const f = e.target.closest('[data-sec-form]'); if (!f) return; e.preventDefault(); const el = f.elements;
            if (el.pass.value.length < 8) return T.fail(el.pass, i18n('Au moins 8 caractères.')); if (el.pass.value !== el.pass2.value) return T.fail(el.pass2, i18n('Les deux phrases ne sont pas les mêmes.'));
            const box = await B.seal(el.text.value, el.pass.value); el.pass.value = el.pass2.value = el.text.value = '';
            await T.save({kind: 'secret', title: el.title.value.trim(), body: box.ct, open_at: el.open.value || '', data: {salt: box.salt, iv: box.iv, iter: box.iter, alg: box.alg, for: el.for.value.trim(), hint: el.hint.value.trim()}});
            T.toast(i18n('Secret chiffré et rangé. Garde bien la phrase secrète !'), 'success'); draw(); });
        host.addEventListener('click', async e => {
            const o = e.target.closest('[data-sec-open]'); if (o) { const li = o.closest('[data-sec]'), x = (await T.items('secret')).find(i => i.id === Number(li.dataset.sec)), pass = li.querySelector('[data-sec-pass]').value, out = li.querySelector('[data-sec-out]');
                if (x.open_at && x.open_at > today()) return; const txt = await B.unseal({ct: x.body, salt: x.data.salt, iv: x.data.iv, iter: x.data.iter}, pass); li.querySelector('[data-sec-pass]').value = '';
                out.innerHTML = txt == null ? `<p class="h-l21-warn" data-sec-bad>${esc(i18n('Ce n’est pas la bonne phrase secrète.'))}</p>` : `<blockquote class="h-l21-card" data-sec-text style="white-space:pre-wrap">${esc(txt)}</blockquote>`; return; }
            const d = e.target.closest('[data-sec-del]'); if (d) T.removeUndo(Number(d.dataset.secDel), {msg: i18n('Secret supprimé.'), after: draw});
        });
        await draw();
    }
    F.push({key: 'boite-secrets', group: 'memoire', icon: '🔐', title: 'La boîte à secrets', desc: 'Un message chiffré sur cet ordinateur, qui s’ouvre à une date ou pour les personnes choisies, avec une phrase secrète jamais gardée : perdue, elle ne se retrouve pas.', render: renderSecrets});
})();
