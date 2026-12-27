/**
 * ✨ Trésors — lot 26 (3/3), avec les aides de heritage-tresors-lot26.js (ext.L26) et ce que lit lib/tresors_lot26.php (tresor26).
 * Ici : 🤝 L'arbre des parrains et marraines, 🐾 L'arbre de nos animaux, 🗣 Les langues de la famille sur une carte, 🏛 Le musée de
 * la famille (les plus vieux documents et objets, avec leurs cartels), 📓 Le carnet qui voyage entre cousins (chacun ajoute sa page ;
 * ⤓ fichier, fusion d'un fichier reçu, ↶ Annuler), 🥘 L'arbre d'une recette (qui l'a transmise à qui).
 * Et les trésors qui existaient déjà, améliorés ici (posé après leur dessin, sans toucher leur fichier) :
 *   🏺 L'inventaire des objets de famille : « 🎁 À qui je transmets », objet par objet et personne par personne, avec ↶ Annuler —
 *      jamais en consultation ni pour un invité (le serveur ne les donne pas : TRESOR_KIOSK_HIDDEN) ;
 *   🔢 Notre famille en chiffres : « 🧑 L'ancêtre moyen » (le prénom, le métier, l'âge et le village les plus fréquents) ;
 *   🎼 La musique de l'arbre : « 🎵 La mélodie de la lignée », une note par ancêtre (Web Audio, rien ne part), la partition, ⤓ WAV.
 * Règles : comme le lot (H.safe dans ce qui s'imprime ou s'exporte ; consultation : lecture seule ; réglages sous
 * « genealogie-tresors-lot26 »).
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const F = ext.tresorFeatures = ext.tresorFeatures || [];
    ext.tresorRelated = ext.tresorRelated || {};
    const H = () => ext.L21, X = ext.L26, A = () => window.LCNDA_APP;
    if (!X) return;
    const {i18n, esc} = X;
    const get = (T, what) => T.api('tresor26', {what}).catch(() => ({}));

    /* ═════════ 🤝 35. L'arbre des parrains et marraines ═════════ */
    /** le lien entre le parrain (ou la marraine) et l'enfant : grand-parent, oncle ou tante, frère ou sœur, cousin… */
    X.godLink = (tr, gp, gc) => { const par = p => [p?.father, p?.mother].filter(Boolean), f = gp.gender === 'female';
        const P = par(gc), G = P.flatMap(id => par(tr.byId.get(id)));
        if (G.includes(gp.id)) return f ? i18n('sa grand-mère') : i18n('son grand-père');
        if (P.some(id => par(tr.byId.get(id)).some(x => par(gp).includes(x)))) return f ? i18n('sa tante') : i18n('son oncle');
        if (par(gp).some(x => P.includes(x))) return f ? i18n('sa sœur') : i18n('son frère');
        if (G.some(id => par(tr.byId.get(id)).some(x => par(tr.byId.get(par(gp)[0])).includes(x) || par(tr.byId.get(par(gp)[1])).includes(x)))) return f ? i18n('sa cousine') : i18n('son cousin');
        return ''; };
    async function renderGod(host, T) {
        X.css(); host.classList.add('h-l24'); const [tr, d] = await Promise.all([T.tree(), get(T, 'godparents')]);
        const rows = (d.rows || []).map(r => ({gp: tr.byId.get(r.gp), gc: tr.byId.get(r.gc), role: r.role})).filter(r => H().safe(r.gp) && H().safe(r.gc)).sort((a, b) => (a.gc.by || 9999) - (b.gc.by || 9999));
        if (!rows.length) { host.innerHTML = T.empty(i18n('Aucun parrain ni aucune marraine noté pour un ancêtre disparu.'), {icon: '🤝', hint: i18n('Sur une naissance ou un baptême, ajoute un témoin et écris « parrain » ou « marraine » dans sa note.')}); return; }
        const c = H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Qui a été le parrain ou la marraine de qui : souvent un grand-parent, un oncle ou une tante. Et parfois, un filleul devient à son tour parrain.'))}</p>`,
            controls: `${X.colorSlot('p', i18n('Les parrains'), '#1f4e9a')}${X.colorSlot('m', i18n('Les marraines'), '#b5179e')}`,
            draw: form => {
                const cp = X.color(form, 'p', '#1f4e9a'), cm = X.color(form, 'm', '#b5179e'), x = H().x, pages = [], per = 11;
                const links = rows.map(o => ({...o, link: X.godLink(tr, o.gp, o.gc)})), gpSet = new Set(rows.map(o => o.gp.id)), chains = rows.filter(o => gpSet.has(o.gc.id)).length;
                for (let i = 0; i < links.length; i += per) { let s = `<text x="105" y="18" text-anchor="middle" font-size="8" font-weight="700">${x(i18n('L’arbre des parrains et marraines'))}</text>`;
                    if (!i) s += `<text x="105" y="26" text-anchor="middle" font-size="3.6">${x(i18n('{n} liens notés · {k} filleuls devenus parrain ou marraine', {n: String(links.length), k: String(chains)}))}</text>`;
                    links.slice(i, i + per).forEach((o, k) => { const y = 34 + k * 23, col = o.role === 'marraine' ? cm : cp;
                        s += `<rect x="14" y="${y}" width="74" height="18" fill="#fff" stroke="${col}" stroke-width="0.7"/><text x="17" y="${y + 6}" font-size="3.6" font-weight="700">${x(H().wrap(T.name(o.gp), 34)[0])}</text><text x="17" y="${y + 10.5}" font-size="2.8">${x(T.life(o.gp))}</text><text x="17" y="${y + 15}" font-size="2.8" fill="${col}">${x(o.role === 'marraine' ? i18n('marraine') : i18n('parrain'))}${o.link ? x(' · ' + o.link) : ''}</text>`;
                        s += `<path d="M90,${y + 9} H118" stroke="${col}" stroke-width="0.8"/><path d="M114,${y + 6.5} L118,${y + 9} L114,${y + 11.5}" fill="none" stroke="${col}" stroke-width="0.8"/>`;
                        s += `<rect x="120" y="${y}" width="76" height="18" fill="#f8f8f8" stroke="#111" stroke-width="0.5"/><text x="123" y="${y + 7}" font-size="3.6" font-weight="700">${x(H().wrap(T.name(o.gc), 34)[0])}</text><text x="123" y="${y + 12}" font-size="2.8">${x(T.life(o.gc))}${gpSet.has(o.gc.id) ? x(' · ' + i18n('devenu parrain ou marraine')) : ''}</text>`; });
                    pages.push(H().a4(s)); }
                return {pages, title: i18n('L’arbre des parrains et marraines'), name: 'parrains-et-marraines', links};
            }});
        X.setup(c.form, 'arbre-parrains');
        X.acts(host, T, c, [{icon: '📊', label: i18n('Tableau (CSV)'), name: 'parrains.csv', make: () => X.csv([[i18n('Parrain ou marraine'), i18n('Filleul'), i18n('Lien')], ...(c.last?.links || []).map(o => [T.name(o.gp), T.name(o.gc), o.link])])}]);
    }
    F.push({key: 'arbre-parrains', group: 'decouvrir', icon: '🤝', title: 'L’arbre des parrains et marraines', desc: 'Qui a été le parrain ou la marraine de qui, d’après les témoins des naissances et des baptêmes : le grand-père, la tante, le cousin…', render: renderGod});

    /* ═════════ 🐾 36. L'arbre de nos animaux ═════════ */
    const PET_ICON = {chien: '🐕', chat: '🐈', cheval: '🐎', lapin: '🐇', rongeur: '🐹', oiseau: '🐦', poisson: '🐟', reptile: '🐢', ferme: '🐄'};
    async function renderPets(host, T) {
        X.css(); host.classList.add('h-l24'); const [tr, d] = await Promise.all([T.tree(), get(T, 'pets')]), pets = d.rows || [], byId = new Map(pets.map(p => [p.id, p]));
        if (!pets.length) { host.innerHTML = T.empty(i18n('Aucun animal pour l’instant.'), {icon: '🐾', hint: i18n('Les chiens, chats, chevaux de la famille se notent dans Listes › Animaux de compagnie.')}); return; }
        const owners = p => p.owners.map(id => tr.byId.get(id)).filter(H().safe).map(o => T.name(o)), ic = p => PET_ICON[p.species] || '🐾';
        const withKin = pets.filter(p => (p.sire && byId.has(p.sire)) || (p.dam && byId.has(p.dam)));
        const c = H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Les animaux de la famille : leurs dates, leurs maîtres disparus, et leurs parents quand ils sont notés. Choisis un animal pour voir son arbre.'))}</p>`,
            controls: `<label>${esc(i18n('L’animal'))}<select name="pet"><option value="">${esc(i18n('Tous les animaux'))}</option>${pets.map(p => `<option value="${p.id}" ${withKin[0]?.id === p.id ? 'selected' : ''}>${esc(`${ic(p)} ${p.name}`)}</option>`).join('')}</select></label>${X.colorSlot('ink', i18n('La couleur'), '#8d5524')}`,
            draw: form => {
                const ink = X.color(form, 'ink', '#8d5524'), x = H().x, pet = byId.get(Number(form.elements.pet.value)), card = (p, cx, cy, w = 58) => p
                    ? `<rect x="${cx}" y="${cy}" width="${w}" height="22" fill="#fffaf0" stroke="${ink}" stroke-width="0.6"/><text x="${cx + 3}" y="${cy + 7}" font-size="4.2" font-weight="700">${x(`${ic(p)} ${p.name}`.slice(0, 26))}</text><text x="${cx + 3}" y="${cy + 12}" font-size="2.9">${x([p.breed, p.birth || p.death ? `${p.birth || '?'} – ${p.death || ''}` : ''].filter(Boolean).join(' · ').slice(0, 40))}</text><text x="${cx + 3}" y="${cy + 17}" font-size="2.7" fill="#555">${x(owners(p).join(', ').slice(0, 42))}</text>`
                    : `<rect x="${cx}" y="${cy}" width="${w}" height="22" fill="#f3f3f3" stroke="#bbb" stroke-width="0.4" stroke-dasharray="1.5 1"/><text x="${cx + w / 2}" y="${cy + 12}" text-anchor="middle" font-size="3" fill="#999">${x(i18n('inconnu'))}</text>`;
                if (pet) { const s1 = byId.get(pet.sire), d1 = byId.get(pet.dam), g = [byId.get(s1?.sire), byId.get(s1?.dam), byId.get(d1?.sire), byId.get(d1?.dam)];
                    let s = `<text x="148.5" y="18" text-anchor="middle" font-size="8" font-weight="700" fill="${ink}">${x(i18n('L’arbre de {name}', {name: pet.name}))}</text>${card(pet, 16, 94)}${card(s1, 112, 50)}${card(d1, 112, 138)}`;
                    g.forEach((q, i) => { s += card(q, 214, 28 + i * 44, 70); }); s += `<path d="M74,105 H92 V61 H112 M92,105 V149 H112 M170,61 H192 V39 H214 M192,61 V83 H214 M170,149 H192 V127 H214 M192,149 V171 H214" fill="none" stroke="${ink}" stroke-width="0.5"/>`;
                    const kids = pets.filter(p => p.sire === pet.id || p.dam === pet.id); if (kids.length) s += `<text x="16" y="190" font-size="3.6">${x(i18n('Ses petits : {list}', {list: kids.map(k => k.name).join(', ')}).slice(0, 140))}</text>`;
                    return {pages: [H().a4(s, true)], land: true, title: i18n('L’arbre de {name}', {name: pet.name}), name: 'arbre-animal'}; }
                const list = pets.slice().sort((a, b) => (a.birth || 9999) - (b.birth || 9999)), pages = [];
                for (let i = 0; i < list.length; i += 24) { let s = `<text x="105" y="18" text-anchor="middle" font-size="8" font-weight="700" fill="${ink}">${x(i18n('Nos animaux'))}</text>`;
                    list.slice(i, i + 24).forEach((p, k) => { s += card(p, 14 + (k % 3) * 62, 28 + Math.floor(k / 3) * 32); }); pages.push(H().a4(s)); }
                return {pages, title: i18n('Nos animaux'), name: 'nos-animaux'};
            }});
        X.setup(c.form, 'arbre-animaux'); X.acts(host, T, c);
    }
    F.push({key: 'arbre-animaux', group: 'memoire', icon: '🐾', title: 'L’arbre de nos animaux', desc: 'Les chiens, chats et chevaux de la famille : leurs dates, leurs maîtres, et l’arbre de ceux dont les parents sont connus.', render: renderPets});

    /* ═════════ 🗣 48. Les langues de la famille ═════════ */
    const LANG_COL = ['#e63946', '#1d3557', '#2a9d8f', '#f4a261', '#6a4c93', '#8ac926', '#ff595e', '#1982c4', '#b5838d', '#6d597a'];
    async function renderLangs(host, T) {
        if (ext.L31?.hello && !host.dataset.l31Sub) return ext.L31.tabs(host, T, 'langues-famille', [['carte', i18n('La carte'), h => renderLangs(h, T)], ['bonjour', i18n('👋 Dire bonjour'), h => ext.L31.hello(h, T)]]); // 👋 lot 31
        X.css(); host.classList.add('h-l24'); const [tr, d] = await Promise.all([T.tree(), get(T, 'languages')]);
        const rows = (d.rows || []).map(r => ({...r, p: tr.byId.get(r.person_id)})).filter(r => H().safe(r.p)), by = new Map();
        rows.forEach(r => { const k = r.language.toLowerCase(); if (!by.has(k)) by.set(k, {lang: r.language, people: []}); if (!by.get(k).people.includes(r.p)) by.get(k).people.push(r.p); });
        if (!by.size) { host.innerHTML = T.empty(i18n('Aucune langue notée sur la fiche d’un ancêtre disparu.'), {icon: '🗣', hint: i18n('Sur une fiche, la rubrique « Langues parlées » : le breton, l’occitan, le flamand, l’italien…')}); return; }
        const langs = [...by.values()].sort((a, b) => b.people.length - a.people.length);
        const c = H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Qui parlait quoi dans la famille, d’après les langues notées sur les fiches : chaque point est un ancêtre, à son lieu de naissance, de la couleur de sa langue.'))}</p>`,
            controls: `<label>${esc(i18n('Le titre'))}<input name="title" maxlength="50" value="${esc(i18n('Les langues de la famille'))}"></label>`,
            draw: form => {
                const x = H().x, r = H().r, pts = []; langs.forEach((l, i) => l.people.forEach(p => { const ll = X.ll(tr, p.bplace); if (ll) pts.push({...ll, col: LANG_COL[i % LANG_COL.length], p, k: i}); }));
                let s = `<text x="148.5" y="16" text-anchor="middle" font-size="8" font-weight="700">${x(form.elements.title.value.trim())}</text><rect x="12" y="24" width="180" height="172" fill="#eef4fb" stroke="#111" stroke-width="0.5"/>`;
                if (pts.length) { const P = X.proj(pts, 16, 28, 172, 164), seen = new Map();
                    pts.forEach(o => { const key = `${o.id}`, n = seen.get(key) || 0; seen.set(key, n + 1); const px = P.x(o.lng) + n * 2.2, py = P.y(o.lat);
                        s += `<circle cx="${r(px)}" cy="${r(py)}" r="1.8" fill="${o.col}" stroke="#111" stroke-width="0.25"/>`; if (!n) s += `<text x="${r(px + 2.6)}" y="${r(py - 1.6)}" font-size="2.6">${x(o.name)}</text>`; }); }
                else s += `<text x="102" y="110" text-anchor="middle" font-size="4" fill="#777">${x(i18n('Aucun lieu de naissance placé sur la carte.'))}</text>`;
                langs.slice(0, 10).forEach((l, i) => { const y = 30 + i * 17; s += `<circle cx="202" cy="${y}" r="2.4" fill="${LANG_COL[i % LANG_COL.length]}" stroke="#111" stroke-width="0.3"/><text x="207" y="${y + 1.4}" font-size="4.2" font-weight="700">${x(l.lang)}</text>`;
                    s += H().lines(207, y + 6, H().wrap(l.people.map(p => T.name(p)).join(', '), 46).slice(0, 2), 2.7, 1.2, 'fill="#444"'); });
                return {pages: [H().a4(s, true)], land: true, title: form.elements.title.value.trim() || i18n('Les langues de la famille'), name: 'langues-de-la-famille'};
            },
            after: (res, out) => out.insertAdjacentHTML('beforeend', `<ul class="h-l21-list" data-lang-list>${langs.map(l => `<li><b>${esc(l.lang)}</b> · ${esc(l.people.map(p => T.name(p)).join(', '))}</li>`).join('')}</ul>`)});
        X.setup(c.form, 'langues-famille'); X.acts(host, T, c);
    }
    F.push({key: 'langues-famille', group: 'lieux', icon: '🗣', title: 'Les langues de la famille', desc: 'Qui parlait quoi, d’après les langues notées sur les fiches, posé sur une carte : le patois du village, la langue du pays quitté…', render: renderLangs});
    ext.tresorRelated['langues-famille'] = [[i18n('🌍 Ton prénom dans toutes les langues'), () => ext.tresors.open('prenom-langues')]];

    /* ═════════ 🏛 33. Le musée de la famille ═════════ */
    async function renderMuseum(host, T) {
        X.css(); host.classList.add('h-l24');
        const [tr, d, objs] = await Promise.all([T.tree(), get(T, 'museum'), T.api('family_objects').then(r => r.objects || []).catch(() => [])]);
        const docs = (d.rows || []).filter(m => m.persons.every(id => H().safe(tr.byId.get(id)))).slice(0, 24);
        const who = (pp, txt) => (pp ? (H().safe(tr.byId.get(Number(pp.id))) ? `${pp.first_name || ''} ${pp.last_name || ''}`.trim() : '') : txt || '');
        const items = objs.map(o => { const ys = (o.transfers || []).map(t => Number(t.year) || Number(String(t.date_text || '').match(/1\d{3}/)?.[0])).filter(Boolean), ph = (o.media || []).find(m => m.media_type === 'image');
            const was = (o.transfers || []).map(t => who(t.from_person, t.from_text)).filter(Boolean);
            return {kind: 'obj', title: o.title, year: ys.length ? Math.min(...ys) : null, date: ys.length ? String(Math.min(...ys)) : '', about: [o.kind, o.description].filter(Boolean).join(' — '), from: [o.origin_text, was.length ? i18n('A appartenu à {list}', {list: [...new Set(was)].join(', ')}) : ''].filter(Boolean).join(' · '), src: ph ? `media/${encodeURIComponent(ph.thumbnail || ph.filename)}` : ''}; });
        const all = [...docs.map(m => ({kind: 'doc', title: m.title, year: m.year, date: m.date_text, about: m.about, from: m.persons.map(id => T.name(tr.byId.get(id))).filter(Boolean).join(', '), src: m.src})), ...items]
            .sort((a, b) => (a.year || 9999) - (b.year || 9999)).slice(0, 30);
        if (!all.length) { host.innerHTML = T.empty(i18n('Le musée est encore vide : il faut des documents datés ou des objets de famille.'), {icon: '🏛', hint: i18n('Ajoute une date aux vieux documents dans Médias, ou des objets dans 🏺 L’inventaire des objets de famille.')}); return; }
        const pref = X.pref('musee-famille'), title = pref.title || i18n('Le musée de la famille {name}', {name: X.surname(T, tr)});
        host.innerHTML = `<p class="h-l21-note">${esc(i18n('Une salle de musée pour les plus vieux trésors de la famille : les documents datés et les objets, du plus ancien au plus récent, chacun avec son cartel. Imprime les cartels pour les poser à côté des vrais objets.'))}</p>
            <div class="h-l26-row h-tr-noprint">${X.ro() ? '' : `<label>${esc(i18n('Le nom de la salle'))}<input data-mu-title maxlength="60" value="${esc(title)}"></label>`}</div><h3 data-mu-h>${esc(title)}</h3>
            <div class="h-l26-room" data-museum>${all.map(o => `<figure class="h-l26-frame" style="margin:0">${o.src ? `<img src="${esc(o.src)}" alt="${esc(o.title)}" loading="lazy">` : `<div class="h-l26-ico" aria-hidden="true">${o.kind === 'obj' ? '🏺' : '📜'}</div>`}
                <figcaption class="h-l26-cartel"><b>${esc(o.title)}</b>${o.date ? `${esc(o.date)}<br>` : ''}${o.about ? `${esc(o.about.slice(0, 160))}<br>` : ''}${o.from ? `<i>${esc(o.from.slice(0, 140))}</i>` : ''}</figcaption></figure>`).join('')}</div>`;
        host.querySelector('[data-mu-title]')?.addEventListener('input', e => { X.setPref('musee-famille', {title: e.target.value}); host.querySelector('[data-mu-h]').textContent = e.target.value; });
        const cartels = () => { const x = H().x, pages = [], t = host.querySelector('[data-mu-title]')?.value || title;
            for (let i = 0; i < all.length; i += 8) { let s = `<text x="105" y="14" text-anchor="middle" font-size="5" font-weight="700">${x(t)}</text>`;
                all.slice(i, i + 8).forEach((o, k) => { const cx = 14 + (k % 2) * 94, cy = 22 + Math.floor(k / 2) * 68;
                    s += `<rect x="${cx}" y="${cy}" width="88" height="62" fill="#fffdf6" stroke="#111" stroke-width="0.5"/><text x="${cx + 5}" y="${cy + 9}" font-size="4.6" font-weight="700">${x(H().wrap(o.title, 36)[0])}</text><text x="${cx + 5}" y="${cy + 15}" font-size="3.4">${x(o.date || '')}</text>`;
                    s += H().lines(cx + 5, cy + 23, H().wrap(o.about || '', 48).slice(0, 5), 3, 1.3) + H().lines(cx + 5, cy + 47, H().wrap(o.from || '', 48).slice(0, 3), 2.8, 1.3, 'font-style="italic" fill="#444"'); });
                pages.push(H().a4(s)); }
            return pages; };
        T.actions(host, {print: {label: i18n('Les cartels'), title: i18n('Les cartels à découper (aperçu, ⤓ PDF)'), run: () => H().print(i18n('Les cartels du musée'), cartels())}});
    }
    F.push({key: 'musee-famille', group: 'memoire', icon: '🏛', title: 'Le musée de la famille', desc: 'Une salle de musée avec les plus vieux documents et objets de la famille, du plus ancien au plus récent, chacun avec son cartel à imprimer.', render: renderMuseum});
    ext.tresorRelated['musee-famille'] = [[i18n('🏺 L’inventaire des objets de famille'), () => ext.tresors.open('objets-famille')]];

    /* ═════════ 📓 32. Le carnet qui voyage entre cousins ═════════ */
    const uid = () => (crypto?.randomUUID ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`);
    async function renderCarnet(host, T) {
        X.css(); host.classList.add('h-l24');
        if (X.kiosk()) { host.innerHTML = T.empty(i18n('Le carnet des cousins est écrit par la famille d’aujourd’hui : il ne se montre pas en consultation.'), {icon: '📓'}); return; }
        let pages = [];
        const write = body => T.post('tresor26_write', body).then(r => r?.result || r);
        const load = async () => { pages = (await get(T, 'carnet')).pages || []; draw(); };
        const draw = () => {
            const list = host.querySelector('[data-cb-list]');
            list.innerHTML = pages.length ? pages.map(p => `<article class="h-l26-card" data-cb="${p.id}" style="border-left:10px solid ${esc(p.color)}"><h4>${esc(p.title || i18n('La page de {name}', {name: p.author}))}</h4><p class="h-l26-muted">${esc(i18n('Écrite par {name}', {name: p.author}))} · ${esc(p.written_at)}</p><p style="white-space:pre-line">${esc(p.body)}</p>
                ${X.ro() ? '' : `<div class="h-l26-row h-tr-noprint" style="margin:8px 0 0"><button type="button" class="button small secondary" data-cb-edit>${esc(i18n('✎ Modifier'))}</button><button type="button" class="button small secondary" data-cb-del>${esc(i18n('🗑 Retirer'))}</button></div>`}</article>`).join('')
                : T.empty(i18n('Le carnet est encore vide : écris la première page, puis envoie le fichier au cousin suivant.'), {icon: '📓'});
            host.querySelector('[data-cb-n]').textContent = i18n('{n} pages', {n: String(pages.length)});
        };
        host.innerHTML = `<p class="h-l21-note">${esc(i18n('Un carnet qui passe d’un cousin à l’autre : chacun ajoute sa page (un souvenir, une recette, une nouvelle), puis ⤓ enregistre le fichier et l’envoie au suivant. Celui qui le reçoit le fusionne ici : les pages déjà là ne sont pas doublées.'))}</p>
            ${X.ro() ? '' : `<form class="h-l21-panel h-tr-noprint" data-cb-form data-lc-nosubmit><div class="h-l26-row"><label>${esc(i18n('Ton nom'))}<input name="author" maxlength="80" required autocomplete="off"></label><label>${esc(i18n('Le titre de ta page'))}<input name="title" maxlength="120" autocomplete="off"></label>${X.colorSlot('color', i18n('Ta couleur'), '#2a7de1')}</div>
            <label style="display:grid;gap:5px">${esc(i18n('Ta page'))}<textarea class="h-l26-ta" name="body" maxlength="6000"></textarea></label><input type="hidden" name="id" value="">
            <div class="h-l26-row" style="margin-top:8px"><button type="submit" class="button" data-cb-save>${esc(i18n('＋ Ajouter ma page'))}</button><label class="button secondary" style="cursor:pointer">${esc(i18n('🔀 Fusionner un carnet reçu'))}<input type="file" accept=".json,application/json" data-cb-file hidden></label></div></form>`}
            <p class="h-l26-muted" data-cb-n></p><div class="h-l26-cards" data-cb-list></div>`;
        const form = host.querySelector('[data-cb-form]');
        if (form) { X.setup(form, 'carnet-cousins');
            form.addEventListener('submit', async () => { const f = form.elements, page = {id: Number(f.id.value) || 0, author: f.author.value.trim(), title: f.title.value.trim(), body: f.body.value.trim(), color: X.color(form, 'color', '#2a7de1'), uid: uid()};
                if (!page.author) return T.fail(f.author, i18n('Écris ton nom.')); if (!page.body) return T.fail(f.body, i18n('Écris ta page.'));
                try { await write({op: 'save', page}); f.body.value = ''; f.title.value = ''; f.id.value = ''; host.querySelector('[data-cb-save]').textContent = i18n('＋ Ajouter ma page'); T.toast(i18n('Enregistré.'), 'success'); await load(); } catch (err) { T.toast(err.message || String(err), 'error'); } });
            host.querySelector('[data-cb-file]').addEventListener('change', async e => { const file = e.target.files?.[0]; e.target.value = ''; if (!file) return;
                let data; try { data = JSON.parse(await file.text()); } catch (_) { T.toast(i18n('Ce fichier n’est pas un carnet des cousins.'), 'error'); return; }
                const list = Array.isArray(data?.pages) ? data.pages : null; if (!list || data.type !== 'lcnda-carnet-cousins') { T.toast(i18n('Ce fichier n’est pas un carnet des cousins.'), 'error'); return; }
                try { const r = await write({op: 'import', pages: list}); await load(); const msg = i18n('{n} pages ajoutées ({m} déjà là).', {n: String(r.added || 0), m: String(r.same || 0)});
                    if (r.ids?.length && A().undoToast) A().undoToast(msg, {undo: async () => { await write({op: 'unimport', ids: r.ids}); await load(); }}); else T.toast(msg, 'success'); } catch (err) { T.toast(err.message || String(err), 'error'); } }); }
        host.querySelector('[data-cb-list]').addEventListener('click', async e => { const art = e.target.closest('[data-cb]'); if (!art) return; const p = pages.find(x => x.id === Number(art.dataset.cb)); if (!p) return;
            if (e.target.closest('[data-cb-edit]') && form) { const f = form.elements; f.id.value = p.id; f.author.value = p.author; f.title.value = p.title; f.body.value = p.body; host.querySelector('[data-cb-save]').textContent = i18n('Enregistrer'); f.body.focus(); return; }
            if (e.target.closest('[data-cb-del]')) { try { const r = await write({op: 'delete', id: p.id}); await load(); const msg = i18n('« {title} » supprimé.', {title: p.title || p.author});
                if (r?.undo && A().undoToast) A().undoToast(msg, {undo: async () => { await write({op: 'restore', undo: r.undo}); await load(); }}); else T.toast(msg); } catch (err) { T.toast(err.message || String(err), 'error'); } } });
        const book = () => { const x = H().x, cover = H().a4(`<text x="105" y="120" text-anchor="middle" font-size="12" font-weight="700">${x(i18n('Le carnet des cousins'))}</text><text x="105" y="134" text-anchor="middle" font-size="5">${x(i18n('{n} pages', {n: String(pages.length)}))}</text><text x="105" y="144" text-anchor="middle" font-size="4" fill="#555">${x([...new Set(pages.map(p => p.author))].join(', ').slice(0, 120))}</text>`); return [cover, ...pages.map(p => H().a4(`<rect x="10" y="10" width="190" height="277" fill="none" stroke="${p.color}" stroke-width="1.2"/><text x="105" y="26" text-anchor="middle" font-size="8" font-weight="700">${x(p.title || i18n('La page de {name}', {name: p.author}))}</text><text x="105" y="34" text-anchor="middle" font-size="4" fill="#555">${x(i18n('Écrite par {name}', {name: p.author}))} · ${x(p.written_at)}</text>${H().lines(20, 48, H().wrap(p.body, 76).slice(0, 52), 4.4, 1.3)}`))]; };
        T.actions(host, {print: {label: i18n('Le carnet'), title: i18n('Le carnet, une page par cousin (aperçu, ⤓ PDF)'), run: () => H().print(i18n('Le carnet des cousins'), book())},
            exports: [{icon: '📓', label: i18n('Le carnet à envoyer (fichier)'), name: () => `carnet-des-cousins-${new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10)}.json`, media: false,
                make: async () => new Blob([JSON.stringify({type: 'lcnda-carnet-cousins', version: 1, saved: new Date().toISOString(), pages: pages.map(({uid: u, author, title, body, color, written_at: w}) => ({uid: u, author, title, body, color, written_at: w}))}, null, 1)], {type: 'application/json'})}]});
        await load();
    }
    F.push({key: 'carnet-cousins', group: 'memoire', icon: '📓', title: 'Le carnet qui voyage entre cousins', desc: 'Un carnet qui passe de cousin en cousin : chacun ajoute sa page, l’enregistre dans un fichier et l’envoie au suivant, qui le fusionne.', render: renderCarnet});

    /* ═════════ 🥘 31. L'arbre d'une recette ═════════ */
    /** le chemin de la cuisinière (ou du cuisinier) jusqu'à une personne, de parent à enfant → [personnes] ou null */
    X.descPath = (tr, from, to) => { const prev = new Map([[from.id, null]]); let cur = [from.id];
        for (let g = 0; g < 15 && cur.length; g++) { if (cur.includes(to.id)) { const out = []; for (let q = to.id; q != null; q = prev.get(q)) out.unshift(tr.byId.get(q)); return out; }
            const nx = []; cur.forEach(id => (tr.kids.get(id) || []).forEach(k => { if (!prev.has(k)) { prev.set(k, id); nx.push(k); } })); cur = nx; }
        return null; };
    async function renderRecipeTree(host, T) {
        X.css(); host.classList.add('h-l24'); const [tr, rec] = await Promise.all([T.tree(), T.items('recipe').catch(() => [])]), root = T.start(tr);
        if (!rec.length) { host.innerHTML = T.empty(i18n('Aucune recette pour l’instant.'), {icon: '🥘', hint: i18n('Ajoute les recettes de la famille dans 🥘 Le livre de recettes, avec qui la faisait.')}); return; }
        const fromP = r => (/^\d+$/.test(String(r.data?.from ?? '')) ? tr.byId.get(Number(r.data.from)) : null), label = p => (H().safe(p) ? T.name(p) : i18n('quelqu’un de la famille d’aujourd’hui'));
        const c = H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Qui a transmis la recette à qui : de celle ou celui qui la faisait, de parent à enfant, jusqu’à la personne choisie. Les personnes d’aujourd’hui ne sont pas nommées sur ce qui s’imprime.'))}</p>`,
            controls: `<label>${esc(i18n('La recette'))}<select name="rec">${rec.map(r => `<option value="${r.id}">${esc(r.title)}</option>`).join('')}</select></label>
                <label>${esc(i18n('Jusqu’à'))}<select name="to"><option value="">${esc(i18n('La personne de départ'))}</option>${H().personOptions(T, tr.people.filter(H().safe), 0)}</select></label>${X.colorSlot('ink', i18n('La couleur'), '#b5651d')}`,
            one: true,
            draw: form => {
                const r = rec.find(x => String(x.id) === form.elements.rec.value) || rec[0], cook = fromP(r), to = tr.byId.get(Number(form.elements.to.value)) || root, ink = X.color(form, 'ink', '#b5651d'), x = H().x;
                const chain = cook && to ? (X.descPath(tr, cook, to) || [cook]) : cook ? [cook] : [], free = !cook && r.data?.from ? String(r.data.from).replace(/^txt:/, '') : '';
                let s = `<text x="105" y="22" text-anchor="middle" font-size="9" font-weight="700" fill="${ink}">${x(r.title)}</text><text x="105" y="31" text-anchor="middle" font-size="4">${x(i18n('L’arbre de la recette'))}</text>`;
                const steps = chain.length ? chain.map(label) : [free || i18n('cuisinière ou cuisinier inconnu')];
                steps.forEach((t, i) => { const y = 44 + i * 30; s += `<rect x="55" y="${y}" width="100" height="18" fill="#fff8ec" stroke="${ink}" stroke-width="0.7"/><text x="105" y="${y + 8}" text-anchor="middle" font-size="4.4" font-weight="700">${x(t)}</text>`;
                    const p = chain[i]; if (p && H().safe(p) && T.life(p)) s += `<text x="105" y="${y + 14}" text-anchor="middle" font-size="3.2">${x(T.life(p))}</text>`;
                    if (i < steps.length - 1) s += `<path d="M105,${y + 18} V${y + 30}" stroke="${ink}" stroke-width="0.8"/><path d="M101.5,${y + 26} L105,${y + 30} L108.5,${y + 26}" fill="none" stroke="${ink}" stroke-width="0.8"/><text x="110" y="${y + 25.5}" font-size="3" fill="#555">${x(i18n('l’a transmise à'))}</text>`; });
                if (chain.length === 1 && cook && to && cook !== to) s += `<text x="105" y="${78}" text-anchor="middle" font-size="3.4" fill="#777">${x(i18n('Pas de lien de parent à enfant trouvé jusqu’à la personne choisie.'))}</text>`;
                if (r.data?.story) s += H().lines(20, 255, H().wrap(r.data.story, 80).slice(0, 6), 3.6, 1.3, 'font-style="italic"');
                return {pages: [H().a4(s)], title: i18n('L’arbre de la recette : {title}', {title: r.title}), name: 'arbre-de-la-recette'};
            }});
        X.setup(c.form, 'arbre-recette'); X.acts(host, T, c);
    }
    F.push({key: 'arbre-recette', group: 'memoire', icon: '🥘', title: 'L’arbre d’une recette', desc: 'Une recette de famille et le chemin qu’elle a fait : de celle ou celui qui la faisait, de parent à enfant, jusqu’à aujourd’hui.', render: renderRecipeTree});
    ext.tresorRelated['arbre-recette'] = [[i18n('🥘 Le livre de recettes'), () => ext.tresors.open('recettes')]];

    /* ═════════ 🏺 30. « À qui je transmets » (l'inventaire des objets de famille, amélioré) ═════════ */
    X.decorate('objets-famille', async (host, T) => {
        const more = X.more(host, 'transmets');
        if (X.kiosk()) { // jamais en consultation ni pour un invité : ni la ligne « À qui il ira », ni la liste
            const hide = () => host.querySelectorAll('[data-obj-heir]').forEach(dd => { dd.previousElementSibling?.remove(); dd.remove(); });
            hide(); new MutationObserver(hide).observe(host, {childList: true, subtree: true}); more.innerHTML = ''; return; }
        const draw = async () => {
            const [objs, heirs, tr] = await Promise.all([T.api('family_objects').then(r => r.objects || []).catch(() => []), T.items('object_to').catch(() => []), T.tree()]), byObj = new Map(objs.map(o => [Number(o.id), o])), groups = new Map();
            heirs.forEach(h => { const o = byObj.get(Number(h.data?.object_id)); if (!o) return; const p = h.person_id ? tr.byId.get(Number(h.person_id)) : null, who = p ? T.name(p) : (h.data?.to_text || '?'); if (!groups.has(who)) groups.set(who, []); groups.get(who).push({h, o}); });
            const left = objs.filter(o => !heirs.some(h => Number(h.data?.object_id) === Number(o.id)));
            more.innerHTML = `<section class="h-l26-card" data-transmets><h3>${esc(i18n('🎁 À qui je transmets'))}</h3><p class="h-l26-muted">${esc(i18n('Objet par objet, à qui chacun ira. Cette liste ne se montre jamais en consultation ni à un invité.'))}</p>
                ${groups.size ? [...groups].map(([who, l]) => `<h4>${esc(who)}</h4><ul class="h-l26-chain">${l.map(({h, o}) => `<li>${esc(o.title)}${h.body ? ` <span class="h-l26-muted">— ${esc(h.body)}</span>` : ''}${X.ro() ? '' : ` <button type="button" class="button small secondary" data-tm-del="${h.id}" data-tm-title="${esc(o.title)}">${esc(i18n('✕ Retirer'))}</button>`}</li>`).join('')}</ul>`).join('') : `<p>${esc(i18n('Rien n’est encore décidé.'))}</p>`}
                ${left.length ? `<p class="h-l26-muted" data-tm-left>${esc(i18n('Pas encore décidé : {list}', {list: left.map(o => o.title).join(', ')}))}</p>` : ''}</section>`;
        };
        more.onclick = async e => { const b = e.target.closest('[data-tm-del]'); if (!b) return; await T.removeUndo(Number(b.dataset.tmDel), {msg: i18n('« À qui il ira » retiré pour « {title} ».', {title: b.dataset.tmTitle}), after: async () => { await draw(); host.querySelector('[data-obj-q]')?.dispatchEvent(new Event('input', {bubbles: true})); }}); };
        let t = 0; new MutationObserver(() => { clearTimeout(t); t = setTimeout(() => { if (more.isConnected) draw(); }, 400); }).observe(host, {childList: true});
        await draw();
    });

    /* ═════════ 🧑 47. L'ancêtre moyen (Notre famille en chiffres, amélioré) ═════════ */
    X.average = (T, tr) => { const safe = tr.people.filter(H().safe), top = arr => { const m = new Map(); arr.filter(Boolean).forEach(v => m.set(v, (m.get(v) || 0) + 1)); return [...m].sort((a, b) => b[1] - a[1])[0]?.[0] || ''; };
        const med = arr => { const a = arr.filter(Number.isFinite).sort((x, y) => x - y); return a.length ? Math.round((a[(a.length - 1) >> 1] + a[a.length >> 1]) / 2) : null; };
        const one = sex => { const l = safe.filter(p => p.gender === sex); return {first: top(l.map(X.first)), occ: top(l.map(p => p.occ && p.occ.toLowerCase())), age: med(l.filter(p => p.by && p.dy).map(p => p.dy - p.by)), place: top(l.map(p => T.place(tr, p.bplace))), born: med(l.map(p => p.by)), n: l.length}; };
        return {m: one('male'), f: one('female'), n: safe.length}; };
    X.decorate('famille-chiffres', async (host, T) => {
        const tr = await T.tree(), a = X.average(T, tr), more = X.more(host, 'ancetre-moyen');
        const txt = (o, female) => { if (!o.n) return ''; const bits = [female ? i18n('Elle s’appellerait {first}', {first: o.first || '?'}) : i18n('Il s’appellerait {first}', {first: o.first || '?'})];
            if (o.born) bits.push(female ? i18n('née vers {year}', {year: String(Math.round(o.born / 10) * 10)}) : i18n('né vers {year}', {year: String(Math.round(o.born / 10) * 10)}));
            if (o.place) bits.push(T.at(o.place)); if (o.occ) bits.push(i18n('{occ} de son état', {occ: o.occ})); if (o.age != null) bits.push(i18n('et vivrait {n} ans', {n: String(o.age)}));
            return bits.join(', ') + '.'; };
        more.innerHTML = a.n ? `<section class="h-l26-card" data-avg><h3>${esc(i18n('🧑 L’ancêtre moyen'))}</h3><p class="h-l26-muted">${esc(i18n('Le prénom, le métier, le village et l’âge les plus fréquents chez les {n} ancêtres disparus, réunis en une seule personne imaginaire.', {n: String(a.n)}))}</p>
            ${a.m.n ? `<p class="h-l24-big" data-avg-m>👨 ${esc(txt(a.m, false))}</p>` : ''}${a.f.n ? `<p class="h-l24-big" data-avg-f>👩 ${esc(txt(a.f, true))}</p>` : ''}</section>` : '';
    });

    /* ═════════ 🎵 50. La mélodie de la lignée (La musique de l'arbre, améliorée) ═════════ */
    const SCALE = [0, 2, 4, 7, 9]; // une gamme sans fausse note (pentatonique)
    /** une note par ancêtre, dans l'ordre des numéros Sosa : la hauteur vient de l'année de naissance, la durée de la longueur de la vie */
    X.melody = (T, tr, root, gens = 4) => X.tree(T, tr, root, gens).filter(a => H().safe(a.p)).sort((a, b) => a.sosa - b.sosa).map((a, i) => {
        const y = a.p.by || 1850, step = Math.max(0, Math.min(14, Math.round((y - 1600) / 30))), midi = 60 + Math.floor(step / 5) * 12 + SCALE[step % 5] - 12, life = a.p.by && a.p.dy ? a.p.dy - a.p.by : 50;
        return {p: a.p, sosa: a.sosa, midi, dur: 0.25 + Math.min(90, Math.max(5, life)) / 90 * 0.5, i}; });
    const hz = m => 440 * 2 ** ((m - 69) / 12);
    const play = (ac, out, notes, t0) => { let t = t0; notes.forEach(n => { const o = ac.createOscillator(), g = ac.createGain(); o.type = n.p.gender === 'female' ? 'triangle' : 'sine'; o.frequency.value = hz(n.midi);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + n.dur); o.connect(g); g.connect(out); o.start(t); o.stop(t + n.dur + 0.05); n.t = t - t0; t += n.dur * 0.9; }); return t - t0; };
    X.staff = (T, notes, ink = '#1f2a44') => { const x = H().x, r = H().r, per = 16, rows = Math.ceil(notes.length / per) || 1; let s = '';
        for (let k = 0; k < rows; k++) { const oy = 30 + k * 62; for (let l = 0; l < 5; l++) s += `<line x1="14" y1="${oy + l * 4}" x2="196" y2="${oy + l * 4}" stroke="#555" stroke-width="0.3"/>`;
            notes.slice(k * per, k * per + per).forEach((n, j) => { const nx = 26 + j * 10.8, ny = oy + 16 - (n.midi - 64) * 0.9;
                s += `<ellipse cx="${r(nx)}" cy="${r(ny)}" rx="1.9" ry="1.4" fill="${ink}" transform="rotate(-20 ${r(nx)} ${r(ny)})"/><line x1="${r(nx + 1.7)}" y1="${r(ny)}" x2="${r(nx + 1.7)}" y2="${r(ny - 9)}" stroke="${ink}" stroke-width="0.35"/>`;
                s += `<text x="${r(nx)}" y="${oy + 30}" text-anchor="middle" font-size="2.3">${x(X.first(n.p))}</text><text x="${r(nx)}" y="${oy + 33.5}" text-anchor="middle" font-size="2" fill="#666">${n.sosa}</text>`; }); }
        return s; };
    X.decorate('musique', async (host, T) => {
        const tr = await T.tree(), st = H().startSafe(T, tr), more = X.more(host, 'melodie'); if (!st) { more.innerHTML = ''; return; }
        more.innerHTML = `<section class="h-l26-card" data-mel><h3>${esc(i18n('🎵 La mélodie de la lignée'))}</h3><p class="h-l26-muted">${esc(i18n('Une note par ancêtre disparu, dans l’ordre des numéros Sosa : plus l’ancêtre est né tard, plus la note est aiguë ; plus sa vie a été longue, plus la note dure.'))}</p>
            <div class="h-l26-row h-tr-noprint"><label>${esc(i18n('À partir de'))}<select data-mel-who>${H().personOptions(T, tr.people.filter(H().safe), st.id)}</select></label><label>${esc(i18n('Générations'))}<input type="number" data-mel-g min="2" max="6" value="4" style="width:5em"></label>
            <button type="button" class="button" data-mel-play>${esc(i18n('▶ Écouter'))}</button><button type="button" class="button secondary" data-mel-stop>⏹</button><button type="button" class="button secondary" data-mel-wav>${esc(i18n('⤓ Fichier son (WAV)'))}</button><button type="button" class="button secondary" data-mel-print>${esc(i18n('🖨 La partition'))}</button></div>
            <div class="h-l26-svg" data-mel-staff></div></section>`;
        const $ = s => more.querySelector(s); let ac = null;
        const notes = () => X.melody(T, tr, tr.byId.get(Number($('[data-mel-who]').value)) || st, Math.max(2, Math.min(6, Number($('[data-mel-g]').value) || 4)) - 1);
        const page = () => { const n = notes(); return H().a4(`<text x="105" y="18" text-anchor="middle" font-size="7" font-weight="700">${H().x(i18n('La mélodie de la lignée'))}</text>${X.staff(T, n)}`); };
        const draw = () => { $('[data-mel-staff]').innerHTML = page(); }; draw();
        const stop = () => { if (ac) { const a = ac; ac = null; a.close().catch(() => {}); } };
        $('[data-mel-who]').addEventListener('change', () => { stop(); draw(); }); $('[data-mel-g]').addEventListener('input', () => { stop(); draw(); });
        $('[data-mel-play]').addEventListener('click', () => { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) { T.toast(i18n('Ce navigateur ne sait pas jouer de sons.'), 'error'); return; } stop(); ac = new AC(); const out = ac.createGain(); out.gain.value = 0.8; out.connect(ac.destination); play(ac, out, notes(), ac.currentTime + 0.1); });
        $('[data-mel-stop]').addEventListener('click', stop);
        $('[data-mel-wav]').addEventListener('click', async () => { const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext, wav = ext.tresorMusic?.wav; if (!OAC || !wav) { T.toast(i18n('Ce navigateur ne sait pas fabriquer de fichier son.'), 'error'); return; }
            const n = notes(), len = n.reduce((t, k) => t + k.dur * 0.9, 0) + 1, sr = 22050, oc = new OAC(2, Math.ceil(sr * len), sr), out = oc.createGain(); out.gain.value = 0.8; out.connect(oc.destination); play(oc, out, n, 0.05);
            T.download('la-melodie-de-la-lignee.wav', wav(await oc.startRendering())); });
        $('[data-mel-print]').addEventListener('click', () => H().print(i18n('La mélodie de la lignée'), [page()]));
        const obs = new MutationObserver(() => { if (!more.isConnected) { stop(); obs.disconnect(); } }); obs.observe(document.getElementById('workspace') || document.body, {childList: true, subtree: true});
    });
})();
