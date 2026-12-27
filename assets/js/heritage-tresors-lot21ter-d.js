/**
 * ✨ Trésors — lot 21 ter (4/4) : 📚 Garder (aides communes : ext.L21 et ext.L21t).
 *  Les mots d'enfants, les valeurs de la famille, le carnet de voyage illustré, le carnet des fêtes de famille, l'annuaire de la famille
 *  (le 📇 Répertoire des vivants de Listes, mis en page : seulement ce qui a été tapé, rien n'est envoyé, rien en mode consultation ni
 *  chez un invité du réseau local), « Combien sommes-nous ? » (les descendants d'un ancêtre), le portrait chinois de l'ancêtre,
 *  l'acrostiche du nom, ton prénom dans toutes les langues (équivalents courants écrits pour l'app, ↗ Wiktionnaire), où vit la famille
 *  aujourd'hui (la commune seulement, placée au centre de la commune : liste des communes de l'Insee, Licence Ouverte), le planning des
 *  visites aux aînés, la galerie des écritures à la main (les signatures repérées sur les médias, aussi : ✍️ Le mur des signatures) et
 *  le défilé de mode de la famille (les photos de famille rangées par décennie).
 *  Les trésors qui parlent des vivants d'aujourd'hui (mots d'enfants, voyages, fêtes, visites, annuaire, où vit la famille) ne s'ouvrent
 *  pas en mode consultation ; le serveur cache aussi ces sortes-là (TRESOR_KIOSK_HIDDEN, lib/tresors.php).
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const F = ext.tresorFeatures = ext.tresorFeatures || [];
    ext.tresorRelated = ext.tresorRelated || {};
    const A = () => window.LCNDA_APP;
    const H = () => ext.L21, L = () => ext.L21t;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m))); // 🌐 app-i18n.js
    const N = s => s;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const D = ext.L21td = {};
    const loc = () => (window.LCNDA_I18N?.locale ? window.LCNDA_I18N.locale() : 'fr-FR');
    const goContacts = () => { A().state.listType = 'living_contacts'; A().setModule('listes'); };
    const dt = iso => (iso ? ext.tresors.T.dateFr(iso) : '');

    /* ═════════ 🗣️ 38. Les mots d'enfants ═════════ */
    F.push({key: 'mots-enfants', group: 'memoire', icon: '🗣️', title: 'Les mots d’enfants', desc: '« Un crocrodile », « la pistoche »… les drôles de mots et les phrases des petits, avec leur âge et la date, pour en faire un petit livre à offrir.', render: (host, T) => L().kept(host, T, {
        kind: 'kidword', hidden: true, icon: '🗣️', add: i18n('＋ Garder ce mot'),
        intro: `<p class="h-l21-note">${esc(i18n('Les mots et les phrases des enfants, gardés sur cet ordinateur. Ils ne sont pas montrés en mode consultation.'))}</p>`,
        fields: [{n: 'child', l: i18n('L’enfant'), req: true, max: 40, ph: 'Lucie'}, {n: 'age', l: i18n('Son âge'), max: 30, ph: i18n('3 ans')}, {n: 'word', l: i18n('Ce qu’il ou elle a dit'), t: 'area', req: true, max: 400, ph: i18n('« Regarde, un crocrodile ! »')}, {n: 'meaning', l: i18n('Ça voulait dire'), max: 160, wide: true}, {n: 'date', l: i18n('Le jour'), t: 'date'}],
        title: d => `${d.child} — ${d.word}`, body: 'word', sort: (a, b) => String(b.data?.date || '').localeCompare(String(a.data?.date || '')), empty: i18n('Aucun mot gardé pour l’instant.'),
        item: x => `<b>${esc(x.data?.child)}</b>${x.data?.age ? ` (${esc(x.data.age)})` : ''} : « ${esc(x.data?.word)} »${x.data?.meaning ? ` — <i>${esc(x.data.meaning)}</i>` : ''}${x.data?.date ? ` · <small>${esc(dt(x.data.date))}</small>` : ''}`,
        print: items => H().print(i18n('Les mots d’enfants'), L().textPages(i18n('Les mots d’enfants'), items.map(x => `« ${x.data?.word} » — ${x.data?.child}${x.data?.age ? `, ${x.data.age}` : ''}${x.data?.meaning ? ` (${x.data.meaning})` : ''}${x.data?.date ? ` · ${dt(x.data.date)}` : ''}`), {size: 5.2, sub: i18n('Petit livre de famille')}))})});

    /* ═════════ 🧭 39. Les valeurs de la famille ═════════ */
    const VALUES = [N('le travail bien fait'), N('l’entraide'), N('la parole donnée'), N('l’hospitalité'), N('la curiosité'), N('le courage'), N('la bonne humeur'), N('la patience'), N('le respect des anciens'), N('la débrouillardise'), N('la gourmandise'), N('le goût d’apprendre')];
    F.push({key: 'valeurs-famille', group: 'memoire', icon: '🧭', title: 'Les valeurs de la famille', desc: 'Ce qui compte chez nous, et d’où ça vient : « ici, on ne laisse personne dehors », la phrase de grand-père, l’exemple d’une arrière-grand-mère. En affiche.', render: (host, T) => L().kept(host, T, {
        kind: 'value', icon: '🧭', add: i18n('＋ Ajouter cette valeur'),
        intro: `<p class="h-l21-note">${esc(i18n('Les valeurs de la famille, avec la phrase qui les dit et l’ancêtre qui les incarnait. Une affiche à imprimer.'))}</p>`,
        fields: [{n: 'value', l: i18n('La valeur'), req: true, max: 80, list: VALUES.map(x => i18n(x))}, {n: 'saying', l: i18n('La phrase ou le dicton de la famille'), max: 200, wide: true, ph: i18n('« Ici, on ne laisse personne dehors. »')}, {n: 'person', l: i18n('L’ancêtre qui la montrait'), t: 'person'}, {n: 'story', l: i18n('Un souvenir qui la raconte'), t: 'area', max: 600}],
        title: d => d.value, body: 'story', empty: i18n('Aucune valeur notée pour l’instant.'),
        item: (x, tr) => { const p = tr.byId.get(Number(x.data?.person)); return `<b>${esc(x.data?.value)}</b>${x.data?.saying ? ` — ${esc(x.data.saying)}` : ''}${p ? ` · ${esc(ext.tresors.T.name(p))}` : ''}${x.data?.story ? `<br><small>${esc(x.data.story)}</small>` : ''}`; },
        print: (items, tr) => { const T = ext.tresors.T, rows = items.slice(0, 8), h = Math.min(30, 220 / Math.max(1, rows.length));
            H().print(i18n('Les valeurs de la famille'), [H().a4(`<rect x="12" y="12" width="186" height="273" fill="none" stroke="#111" stroke-width="1.2"/><text x="105" y="38" text-anchor="middle" font-size="13" font-weight="700">${H().x(i18n('Nos valeurs'))}</text><text x="105" y="47" text-anchor="middle" font-size="4.5" fill="#555">${H().x(H().surname(T, tr) ? i18n('La famille {name}', {name: H().surname(T, tr)}) : '')}</text>
                ${rows.map((x, i) => { const y = 62 + i * h, p = tr.byId.get(Number(x.data?.person)); return `<text x="105" y="${H().r(y)}" text-anchor="middle" font-size="8" font-weight="700" fill="#1f4e9a">${H().x(String(x.data?.value || '').toUpperCase())}</text>${x.data?.saying ? `<text x="105" y="${H().r(y + 7)}" text-anchor="middle" font-size="4.6" font-style="italic">${H().x(x.data.saying)}</text>` : ''}${p ? `<text x="105" y="${H().r(y + 13)}" text-anchor="middle" font-size="3.8" fill="#555">${H().x(T.name(p))}</text>` : ''}`; }).join('')}`)]); }})});

    /* ═════════ 🧳 40. Le carnet de voyage illustré ═════════ */
    const SCENES = [['mer', N('La mer')], ['montagne', N('La montagne')], ['ville', N('La ville')], ['campagne', N('La campagne')]];
    D.scene = (k, x, y, w, h) => { const r = H().r, sky = `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#dceefb"/><circle cx="${r(x + w * .82)}" cy="${r(y + h * .25)}" r="${r(h * .1)}" fill="#f9d71c"/>`;
        if (k === 'mer') return sky + `<rect x="${x}" y="${r(y + h * .55)}" width="${w}" height="${r(h * .45)}" fill="#2a7de1"/><path d="M${x},${r(y + h * .62)} q${r(w / 12)},-3 ${r(w / 6)},0 t${r(w / 6)},0 t${r(w / 6)},0 t${r(w / 6)},0 t${r(w / 6)},0 t${r(w / 6)},0" fill="none" stroke="#fff" stroke-width="0.6"/><path d="M${r(x + w * .3)},${r(y + h * .55)} l${r(w * .08)},-${r(h * .2)} l0,${r(h * .2)} z" fill="#fff" stroke="#111" stroke-width="0.4"/>`;
        if (k === 'montagne') return sky + `<path d="M${x},${y + h} L${r(x + w * .3)},${r(y + h * .3)} L${r(x + w * .55)},${r(y + h * .7)} L${r(x + w * .75)},${r(y + h * .4)} L${x + w},${y + h} Z" fill="#7d8a96" stroke="#111" stroke-width="0.4"/><path d="M${r(x + w * .25)},${r(y + h * .4)} L${r(x + w * .3)},${r(y + h * .3)} L${r(x + w * .35)},${r(y + h * .4)} Z" fill="#fff"/>`;
        if (k === 'ville') return sky + [0, 1, 2, 3, 4].map(i => { const bw = w / 5, bh = h * (.35 + ((i * 37) % 5) / 10); return `<rect x="${r(x + i * bw + 1)}" y="${r(y + h - bh)}" width="${r(bw - 2)}" height="${r(bh)}" fill="${['#c9a27a', '#b08968', '#d8c3a5', '#a3866a', '#c2b280'][i]}" stroke="#111" stroke-width="0.4"/>`; }).join('');
        return sky + `<rect x="${x}" y="${r(y + h * .6)}" width="${w}" height="${r(h * .4)}" fill="#7cb342"/>${[.2, .45, .7].map(f => L().fir(x + w * f, y + h * .65, h * .3, '#2e7d32')).join('')}`; };
    F.push({key: 'carnet-voyage', group: 'memoire', icon: '🧳', title: 'Le carnet de voyage illustré', desc: 'Les voyages de la famille, chacun avec son petit dessin (la mer, la montagne, la ville…), ce qu’on a vu, mangé, rapporté : un carnet à imprimer.', render: (host, T) => L().kept(host, T, {
        kind: 'trip', hidden: true, icon: '🧳', add: i18n('＋ Ajouter ce voyage'),
        intro: `<p class="h-l21-note">${esc(i18n('Les voyages d’aujourd’hui, gardés sur cet ordinateur. Ils ne sont pas montrés en mode consultation.'))}</p>`,
        fields: [{n: 'title', l: i18n('Le voyage'), req: true, max: 80, ph: i18n('Les vacances à la mer')}, {n: 'where', l: i18n('Où'), max: 80}, {n: 'country', l: i18n('Le pays'), max: 60}, {n: 'date', l: i18n('Quand'), t: 'date'}, {n: 'who', l: i18n('Qui était du voyage'), max: 160, wide: true},
            {n: 'scene', l: i18n('Le dessin'), t: 'select', opts: SCENES.map(([k, l]) => [k, i18n(l)])}, {n: 'story', l: i18n('Ce qu’on a vu, mangé, rapporté'), t: 'area', max: 1200}],
        title: d => d.title, body: 'story', sort: (a, b) => String(b.data?.date || '').localeCompare(String(a.data?.date || '')), empty: i18n('Aucun voyage noté pour l’instant.'),
        item: x => `<b>${esc(x.data?.title)}</b>${x.data?.where ? ` · ${esc(x.data.where)}` : ''}${x.data?.country ? ` (${esc(x.data.country)})` : ''}${x.data?.date ? ` · <small>${esc(dt(x.data.date))}</small>` : ''}${x.data?.story ? `<br><small>${esc(String(x.data.story).slice(0, 200))}</small>` : ''}`,
        print: items => H().print(i18n('Le carnet de voyage'), items.map(x => H().a4(`<text x="105" y="22" text-anchor="middle" font-size="10" font-weight="700">${H().x(x.data?.title || '')}</text><text x="105" y="30" text-anchor="middle" font-size="4.5" fill="#555">${H().x([x.data?.where, x.data?.country, dt(x.data?.date)].filter(Boolean).join(' · '))}</text>
            <g>${D.scene(x.data?.scene || 'campagne', 30, 38, 150, 90)}</g><rect x="30" y="38" width="150" height="90" fill="none" stroke="#111" stroke-width="1"/>${x.data?.who ? H().lines(30, 140, H().wrap(i18n('Du voyage : {who}', {who: x.data.who}), 80), 4.4, 1.4) : ''}${H().lines(30, 156, H().wrap(x.data?.story || '', 70).slice(0, 26), 4.6, 1.5)}`)))})});

    /* ═════════ 🎊 41. Le carnet des fêtes de famille ═════════ */
    const FEASTS = [['anniv', N('Un anniversaire')], ['mariage', N('Un mariage')], ['naissance', N('Une naissance')], ['reunion', N('Une réunion de famille')], ['nouvel-an', N('Le Nouvel An')], ['hiver', N('Les fêtes de fin d’année')], ['autre', N('Une autre fête')]];
    F.push({key: 'fetes-famille', group: 'memoire', icon: '🎊', title: 'Le carnet des fêtes de famille', desc: 'Chaque fête de famille : qui était là, où, le menu, ce qui a fait rire. Au fil des années, le carnet raconte la famille d’aujourd’hui.', render: (host, T) => L().kept(host, T, {
        kind: 'feast', hidden: true, icon: '🎊', add: i18n('＋ Ajouter cette fête'),
        intro: `<p class="h-l21-note">${esc(i18n('Les fêtes de la famille d’aujourd’hui, gardées sur cet ordinateur. Elles ne sont pas montrées en mode consultation.'))}</p>`,
        fields: [{n: 'occasion', l: i18n('L’occasion'), t: 'select', opts: FEASTS.map(([k, l]) => [k, i18n(l)])}, {n: 'title', l: i18n('Le nom de la fête'), req: true, max: 80, ph: i18n('Les 80 ans de Mamie')}, {n: 'date', l: i18n('Le jour'), t: 'date'}, {n: 'where', l: i18n('Où'), max: 80},
            {n: 'who', l: i18n('Qui était là'), max: 300, wide: true}, {n: 'menu', l: i18n('Le menu'), t: 'area', max: 600}, {n: 'story', l: i18n('Ce qui a fait rire, le souvenir'), t: 'area', max: 1000}],
        title: d => d.title, body: 'story', sort: (a, b) => String(b.data?.date || '').localeCompare(String(a.data?.date || '')), empty: i18n('Aucune fête notée pour l’instant.'),
        item: x => `${esc((FEASTS.find(f => f[0] === x.data?.occasion) || FEASTS[6])[1] ? i18n((FEASTS.find(f => f[0] === x.data?.occasion) || FEASTS[6])[1]) : '')} · <b>${esc(x.data?.title)}</b>${x.data?.date ? ` · <small>${esc(dt(x.data.date))}</small>` : ''}${x.data?.where ? ` · ${esc(x.data.where)}` : ''}${x.data?.who ? `<br><small>${esc(x.data.who)}</small>` : ''}`,
        print: items => H().print(i18n('Le carnet des fêtes de famille'), L().textPages(i18n('Le carnet des fêtes de famille'), items.flatMap(x => [`${x.data?.title}${x.data?.date ? ` — ${dt(x.data.date)}` : ''}${x.data?.where ? `, ${x.data.where}` : ''}`, x.data?.who ? i18n('Qui était là : {who}', {who: x.data.who}) : '', x.data?.menu ? i18n('Le menu : {menu}', {menu: x.data.menu}) : '', x.data?.story || ''].filter(Boolean)), {size: 4.8}))})});

    /* ═════════ 📇 42. L'annuaire de la famille ═════════ */
    async function renderDirectory(host, T) {
        L().injectCss(); if (L().kiosk()) return L().noKiosk(host, T);
        const r = await T.api('list', {type: 'living_contacts', limit: 150}).catch(() => ({rows: []})), rows = (r.rows || []).slice().sort((a, b) => `${a.last_name} ${a.first_name}`.localeCompare(`${b.last_name} ${b.first_name}`, 'fr'));
        const tel = x => x.phone_mobile || x.phone || x.phone_landline || '', addr = x => [x.address, [x.postal_code, x.city].filter(Boolean).join(' '), x.country].filter(Boolean).join(', ');
        host.innerHTML = `<p class="h-l21-note">${esc(i18n('L’annuaire se fait avec le 📇 Répertoire des vivants (Listes) : seulement ce que tu y as tapé toi-même. Il reste sur cet ordinateur : rien n’est envoyé, et il ne s’ouvre pas en mode consultation ni sur un appareil invité.'))}</p>
            ${rows.length ? `<div class="h-l21-table-wrap" style="overflow-x:auto;max-width:100%"><table class="h-l21-table" data-directory><thead><tr><th>${esc(i18n('Nom et prénom'))}</th><th>${esc(i18n('Lien de parenté'))}</th><th>${esc(i18n('Téléphone'))}</th><th>${esc(i18n('Courriel'))}</th><th>${esc(i18n('Adresse'))}</th></tr></thead><tbody>${rows.map(x => `<tr><td><b>${esc(String(x.last_name || '').toUpperCase())}</b> ${esc(x.first_name)}</td><td>${esc(x.relationship)}</td><td>${esc(tel(x))}</td><td style="overflow-wrap:anywhere">${esc(x.email)}</td><td>${esc(addr(x))}</td></tr>`).join('')}</tbody></table></div>`
                : T.empty(i18n('Le répertoire des vivants est vide : ajoute les coordonnées de la famille dans Listes › 📇 Répertoire des vivants.'), {icon: '📇'})}`;
        T.actions(host, {print: rows.length ? {attrs: 'data-l21-print', run: () => T.printNode(i18n('L’annuaire de la famille'), host.querySelector('[data-directory]'), 'table{width:100%;border-collapse:collapse;font-size:10pt}th,td{border:1px solid #111;padding:2mm;text-align:left;vertical-align:top}')} : null, more: [{label: i18n('📇 Le répertoire des vivants'), run: goContacts}]});
    }
    F.push({key: 'annuaire-famille', group: 'memoire', icon: '📇', title: 'L’annuaire de la famille', desc: 'Les téléphones, courriels et adresses de la famille d’aujourd’hui, en une page à imprimer, à partir du répertoire des vivants. Rien ne sort de l’ordinateur.', render: renderDirectory});

    /* ═════════ 👨‍👩‍👧‍👦 43. Combien sommes-nous ? ═════════ */
    D.countDesc = (T, tr, id) => { const all = T.descendants(tr, [id]), gens = new Map(); all.forEach(x => { const p = tr.byId.get(x.id); if (!p) return; if (!gens.has(x.gen)) gens.set(x.gen, {n: 0, living: 0, named: []}); const g = gens.get(x.gen); g.n++; if (H().safe(p)) g.named.push(p); else g.living++; });
        return {total: all.length, gens: [...gens].sort((a, b) => a[0] - b[0])}; };
    async function renderHowMany(host, T) {
        L().injectCss(); const tr = await T.tree(), list = tr.people.filter(p => H().safe(p) && (tr.kids.get(p.id) || []).length);
        if (!list.length) { host.innerHTML = T.empty(i18n('Il faut des ancêtres avec des enfants dans l’arbre.'), {icon: '👨‍👩‍👧‍👦'}); return; }
        const best = list.map(p => [p, T.descendants(tr, [p.id]).length]).sort((a, b) => b[1] - a[1])[0][0];
        const c = H().creation(host, T, {
            intro: i18n('Tous les descendants d’un ancêtre notés dans l’arbre, génération par génération. Les vivants et les fiches confidentielles sont comptés, sans être nommés.'),
            controls: `<label>${esc(i18n('L’ancêtre'))}<select name="who">${H().personOptions(T, list, best.id)}</select></label>`,
            draw: form => { const p = tr.byId.get(Number(form.elements.who.value)); if (!p) return null; const r = D.countDesc(T, tr, p.id), title = i18n('Combien sommes-nous ?');
                const ord = g => [i18n('enfants'), i18n('petits-enfants'), i18n('arrière-petits-enfants')][g - 1] || i18n('{n}e génération', {n: String(g)});
                let y = 92; const rows = r.gens.map(([g, o]) => { const line = `<text x="25" y="${y}" font-size="6" font-weight="700">${o.n}</text><text x="45" y="${y}" font-size="5">${H().x(ord(g))}</text>${o.living ? `<text x="185" y="${y}" text-anchor="end" font-size="3.6" fill="#555">${H().x(i18n('dont {n} vivant(s) ou confidentiel(s)', {n: String(o.living)}))}</text>` : ''}${H().lines(45, y + 6, H().wrap(o.named.slice(0, 14).map(q => q.first || T.name(q)).join(', ') + (o.named.length > 14 ? '…' : ''), 90).slice(0, 2), 3.6, 1.3, 'fill="#333"')}`; y += 20; return line; }).join('');
                return {pages: [H().a4(`<text x="105" y="30" text-anchor="middle" font-size="13" font-weight="700">${H().x(title)}</text><text x="105" y="44" text-anchor="middle" font-size="6">${H().x(i18n('Les descendants de {name}', {name: T.name(p)}))} (${H().x(T.life(p))})</text>
                    <text x="105" y="72" text-anchor="middle" font-size="22" font-weight="700" fill="#1f4e9a" data-total="${r.total}">${r.total}</text>${rows}`)], title, name: H().slug(`combien-${T.name(p)}`)}; }});
        return c;
    }
    F.push({key: 'combien-sommes-nous', group: 'memoire', icon: '👨‍👩‍👧‍👦', title: '« Combien sommes-nous ? »', desc: 'Choisis un ancêtre : combien d’enfants, de petits-enfants, d’arrière-petits-enfants… toute sa descendance notée dans l’arbre, en une affiche.', render: renderHowMany});

    /* ═════════ 🀄 44. Le portrait chinois de l'ancêtre ═════════ */
    const CHINESE = [['animal', N('Si c’était un animal')], ['plant', N('Une fleur ou un arbre')], ['object', N('Un objet')], ['color', N('Une couleur')], ['dish', N('Un plat')], ['song', N('Une chanson ou une musique')], ['place', N('Un lieu')], ['season', N('Une saison')], ['word', N('Un mot')]];
    F.push({key: 'portrait-chinois', group: 'memoire', icon: '🀄', title: 'Le portrait chinois de l’ancêtre', desc: '« Si c’était un animal, ce serait… » : chacun raconte un ancêtre par des images. Un jeu de veillée, puis une jolie page à imprimer.', render: (host, T) => L().kept(host, T, {
        kind: 'chinese', icon: '🀄', add: i18n('＋ Garder ce portrait'),
        intro: `<p class="h-l21-note">${esc(i18n('Un jeu de veillée : on choisit un ancêtre, et chacun répond « si c’était un animal, ce serait… ». Ce n’est pas un fait, c’est la façon dont la famille se souvient.'))}</p>`,
        fields: [{n: 'person', l: i18n('L’ancêtre'), t: 'person', req: true}, ...CHINESE.map(([k, l]) => ({n: k, l: `${i18n(l)}…`, max: 80})), {n: 'by', l: i18n('Raconté par'), max: 60}],
        title: d => i18n('Portrait chinois'), empty: i18n('Aucun portrait chinois pour l’instant.'),
        item: (x, tr) => { const p = tr.byId.get(Number(x.data?.person)); return `<b>${esc(p ? T.name(p) : '?')}</b>${x.data?.by ? ` · <small>${esc(i18n('raconté par {by}', {by: x.data.by}))}</small>` : ''}<br>${CHINESE.filter(([k]) => x.data?.[k]).map(([k, l]) => `${esc(i18n(l))} : <i>${esc(x.data[k])}</i>`).join(' · ')}`; },
        print: (items, tr) => H().print(i18n('Le portrait chinois'), items.map(x => { const p = tr.byId.get(Number(x.data?.person)), qs = CHINESE.filter(([k]) => x.data?.[k]);
            return H().a4(`<text x="105" y="26" text-anchor="middle" font-size="11" font-weight="700">${H().x(i18n('Le portrait chinois de {name}', {name: p ? T.name(p) : '?'}))}</text>${p ? `<svg x="80" y="34" width="50" height="60" viewBox="0 0 50 60">${H().face(T, p, 0, 0, 50, 60)}</svg>` : ''}
                ${qs.map(([k, l], i) => `<text x="30" y="${110 + i * 17}" font-size="5" fill="#555">${H().x(i18n(l))}, ${H().x(i18n('ce serait…'))}</text><text x="40" y="${118 + i * 17}" font-size="7" font-weight="700" fill="#1f4e9a">${H().x(x.data[k])}</text>`).join('')}${x.data?.by ? `<text x="105" y="285" text-anchor="middle" font-size="4" fill="#555">${H().x(i18n('raconté par {by}', {by: x.data.by}))}</text>` : ''}`); }))})});

    /* ═════════ 🔠 45. L'acrostiche du nom ═════════ */
    async function renderAcrostic(host, T) {
        L().injectCss(); const tr = await T.tree(), sur = H().surname(T, tr) || 'MAZAUD', words = (H().words(T, tr) || []).map(x => x.w);
        const sugg = ch => words.filter(w => w[0] === ch).slice(0, 3).join(', ');
        host.innerHTML = `<form class="h-l21-panel h-l21-form h-tr-noprint" data-acro-form data-lc-nosubmit><label>${esc(i18n('Le nom ou le prénom'))}<input name="word" maxlength="16" value="${esc(sur)}"></label></form><div data-acro-lines></div><div data-acro-out></div>`;
        const form = host.querySelector('[data-acro-form]'), lines = host.querySelector('[data-acro-lines]'), out = host.querySelector('[data-acro-out]');
        const letters = () => H().up(form.elements.word.value).slice(0, 16).split('');
        const build = () => { lines.innerHTML = `<div class="h-l21-panel h-l21-form h-tr-noprint">${letters().map((ch, i) => `<label class="h-l21t-wide">${esc(i18n('{ch} comme…', {ch}))}${sugg(ch) ? ` <small>(${esc(i18n('idées : {list}', {list: sugg(ch)}))})</small>` : ''}<input data-acro-i="${i}" maxlength="70" placeholder="${esc(ch)}…"></label>`).join('')}</div>`; paint(); };
        const svg = () => { const ls = letters(), vals = [...lines.querySelectorAll('[data-acro-i]')].map(x => x.value.trim()), h = Math.min(26, 230 / Math.max(1, ls.length));
            return H().a4(`<rect x="12" y="12" width="186" height="273" fill="none" stroke="#111" stroke-width="1.2"/><text x="105" y="34" text-anchor="middle" font-size="9" font-weight="700">${H().x(ls.join(''))}</text>${ls.map((ch, i) => { const y = 54 + i * h; return `<text x="30" y="${H().r(y + h * .45)}" font-size="${H().r(h * .8)}" font-weight="700" fill="#b3261e">${H().x(ch)}</text><text x="${H().r(32 + h * .7)}" y="${H().r(y + h * .45)}" font-size="${H().r(Math.min(7, h * .35))}">${H().x(vals[i] ? vals[i].replace(new RegExp(`^${ch}`, 'i'), '') : '')}</text>`; }).join('')}`); };
        const paint = () => { out.innerHTML = `<div class="h-l21-sheet" data-acro>${svg()}</div>`; };
        form.addEventListener('input', build); lines.addEventListener('input', paint); build();
        T.actions(host, {print: {attrs: 'data-l21-print', run: () => H().print(i18n('L’acrostiche'), [svg()])}, exports: [{icon: '✒️', label: i18n('Dessin SVG'), name: () => `acrostiche-${H().slug(form.elements.word.value)}.svg`, make: () => svg()}]});
    }
    F.push({key: 'acrostiche', group: 'memoire', icon: '🔠', title: 'L’acrostiche du nom', desc: 'Le nom de la famille écrit de haut en bas, et une ligne pour chaque lettre (des idées viennent de l’arbre : prénoms, villages, métiers). Un poème-affiche à encadrer.', render: renderAcrostic});

    /* ═════════ 🌍 46. Ton prénom dans toutes les langues ═════════ */
    // les équivalents les plus courants (écrits pour l'app) : en, es, de, it, pt, pl, nl ; chaque prénom renvoie au Wiktionnaire ↗
    const NAMES = {Jean: ['John', 'Juan', 'Johann', 'Giovanni', 'João', 'Jan', 'Jan'], Jeanne: ['Joan', 'Juana', 'Johanna', 'Giovanna', 'Joana', 'Joanna', 'Johanna'], Pierre: ['Peter', 'Pedro', 'Peter', 'Pietro', 'Pedro', 'Piotr', 'Pieter'], Jacques: ['James', 'Jaime', 'Jakob', 'Giacomo', 'Jaime', 'Jakub', 'Jacob'],
        Louis: ['Lewis', 'Luis', 'Ludwig', 'Luigi', 'Luís', 'Ludwik', 'Lodewijk'], Louise: ['Louise', 'Luisa', 'Luise', 'Luisa', 'Luísa', 'Ludwika', 'Louise'], Marie: ['Mary', 'María', 'Maria', 'Maria', 'Maria', 'Maria', 'Maria'], Anne: ['Anne', 'Ana', 'Anna', 'Anna', 'Ana', 'Anna', 'Anna'],
        Catherine: ['Catherine', 'Catalina', 'Katharina', 'Caterina', 'Catarina', 'Katarzyna', 'Catharina'], Marguerite: ['Margaret', 'Margarita', 'Margarete', 'Margherita', 'Margarida', 'Małgorzata', 'Margaretha'], François: ['Francis', 'Francisco', 'Franz', 'Francesco', 'Francisco', 'Franciszek', 'Frans'], Françoise: ['Frances', 'Francisca', 'Franziska', 'Francesca', 'Francisca', 'Franciszka', 'Francisca'],
        Joseph: ['Joseph', 'José', 'Josef', 'Giuseppe', 'José', 'Józef', 'Jozef'], Antoine: ['Anthony', 'Antonio', 'Anton', 'Antonio', 'António', 'Antoni', 'Anton'], Charles: ['Charles', 'Carlos', 'Karl', 'Carlo', 'Carlos', 'Karol', 'Karel'], Henri: ['Henry', 'Enrique', 'Heinrich', 'Enrico', 'Henrique', 'Henryk', 'Hendrik'],
        Guillaume: ['William', 'Guillermo', 'Wilhelm', 'Guglielmo', 'Guilherme', 'Wilhelm', 'Willem'], Michel: ['Michael', 'Miguel', 'Michael', 'Michele', 'Miguel', 'Michał', 'Michiel'], Paul: ['Paul', 'Pablo', 'Paul', 'Paolo', 'Paulo', 'Paweł', 'Paul'], Étienne: ['Stephen', 'Esteban', 'Stephan', 'Stefano', 'Estêvão', 'Szczepan', 'Stefan'],
        Nicolas: ['Nicholas', 'Nicolás', 'Nikolaus', 'Nicola', 'Nicolau', 'Mikołaj', 'Nicolaas'], Georges: ['George', 'Jorge', 'Georg', 'Giorgio', 'Jorge', 'Jerzy', 'Joris'], Thomas: ['Thomas', 'Tomás', 'Thomas', 'Tommaso', 'Tomás', 'Tomasz', 'Thomas'], André: ['Andrew', 'Andrés', 'Andreas', 'Andrea', 'André', 'Andrzej', 'Andries'],
        Rose: ['Rose', 'Rosa', 'Rosa', 'Rosa', 'Rosa', 'Róża', 'Roos'], Hélène: ['Helen', 'Elena', 'Helene', 'Elena', 'Helena', 'Helena', 'Helena'], Élisabeth: ['Elizabeth', 'Isabel', 'Elisabeth', 'Elisabetta', 'Isabel', 'Elżbieta', 'Elisabeth'], Madeleine: ['Magdalene', 'Magdalena', 'Magdalena', 'Maddalena', 'Madalena', 'Magdalena', 'Magdalena'],
        Thérèse: ['Theresa', 'Teresa', 'Theresia', 'Teresa', 'Teresa', 'Teresa', 'Theresia'], Julien: ['Julian', 'Julián', 'Julian', 'Giuliano', 'Juliano', 'Julian', 'Julian'], Lucie: ['Lucy', 'Lucía', 'Luzia', 'Lucia', 'Lúcia', 'Łucja', 'Lucia'], Claire: ['Clare', 'Clara', 'Klara', 'Chiara', 'Clara', 'Klara', 'Clara'],
        Martin: ['Martin', 'Martín', 'Martin', 'Martino', 'Martinho', 'Marcin', 'Maarten'], Philippe: ['Philip', 'Felipe', 'Philipp', 'Filippo', 'Filipe', 'Filip', 'Filip'], Laurent: ['Lawrence', 'Lorenzo', 'Lorenz', 'Lorenzo', 'Lourenço', 'Wawrzyniec', 'Laurens'], Joséphine: ['Josephine', 'Josefina', 'Josephine', 'Giuseppina', 'Josefina', 'Józefina', 'Josephine'],
        Jules: ['Julius', 'Julio', 'Julius', 'Giulio', 'Júlio', 'Juliusz', 'Julius'], Victor: ['Victor', 'Víctor', 'Viktor', 'Vittorio', 'Vítor', 'Wiktor', 'Victor'], Émile: ['Emil', 'Emilio', 'Emil', 'Emilio', 'Emílio', 'Emil', 'Emiel'], Augustin: ['Augustine', 'Agustín', 'Augustin', 'Agostino', 'Agostinho', 'Augustyn', 'Augustinus'],
        Marcel: ['Marcel', 'Marcelo', 'Marcel', 'Marcello', 'Marcelo', 'Marceli', 'Marcel'], Hugo: ['Hugh', 'Hugo', 'Hugo', 'Ugo', 'Hugo', 'Hugo', 'Hugo'], Lucas: ['Luke', 'Lucas', 'Lukas', 'Luca', 'Lucas', 'Łukasz', 'Lucas'], Emma: ['Emma', 'Emma', 'Emma', 'Emma', 'Ema', 'Emma', 'Emma']};
    const LANGS = ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl'];
    D.equivalents = first => { const k = Object.keys(NAMES).find(x => H().fold(x) === H().fold(first)); return k ? {fr: k, list: NAMES[k]} : null; };
    async function renderNameLangs(host, T) {
        L().injectCss(); const tr = await T.tree(), st = H().startSafe(T, tr), inTree = [...new Set(tr.people.filter(H().safe).map(p => (p.first || '').split(/[\s-]/)[0]))].filter(f => D.equivalents(f));
        const lname = c => { try { return new Intl.DisplayNames([loc()], {type: 'language'}).of(c); } catch (_) { return c; } };
        host.innerHTML = `<form class="h-l21-panel h-l21-form" data-nl-form data-lc-nosubmit><label>${esc(i18n('Le prénom'))}<input name="first" maxlength="30" list="h-l21t-nl" value="${esc(D.equivalents(st?.first?.split(/[\s-]/)[0] || '') ? st.first.split(/[\s-]/)[0] : inTree[0] || 'Jean')}"><datalist id="h-l21t-nl">${Object.keys(NAMES).map(n => `<option>${esc(n)}</option>`).join('')}</datalist></label></form><div data-nl-out></div>
            ${inTree.length ? `<p class="h-l21-note">${esc(i18n('Les prénoms des ancêtres qu’on sait traduire : {list}', {list: inTree.join(', ')}))}</p>` : ''}`;
        const form = host.querySelector('[data-nl-form]'), out = host.querySelector('[data-nl-out]');
        const draw = () => { const e = D.equivalents(form.elements.first.value.trim());
            out.innerHTML = e ? `<div class="h-l21-grid" data-nl>${e.list.map((n, i) => `<article class="h-l21-card"><h4>${esc(lname(LANGS[i]))}</h4><p class="h-l21-big">${esc(n)}</p>${H().src(`https://fr.wiktionary.org/wiki/${encodeURIComponent(n)}`, i18n('Wiktionnaire'))}</article>`).join('')}</div><p class="h-l21-note">${esc(i18n('Les équivalents les plus courants ; il en existe souvent d’autres (diminutifs, formes régionales).'))} ${H().src(`https://fr.wiktionary.org/wiki/${encodeURIComponent(e.fr)}`, i18n('{name} dans le Wiktionnaire', {name: e.fr}))}</p>`
                : T.empty(i18n('Ce prénom n’est pas encore dans la liste de l’app. Essaie un prénom de la liste, ou cherche-le dans le Wiktionnaire.'), {icon: '🌍', hint: ''}) + `<p>${H().src(`https://fr.wiktionary.org/wiki/${encodeURIComponent(form.elements.first.value.trim())}`, i18n('Wiktionnaire'))}</p>`; };
        form.addEventListener('input', draw); draw();
        T.actions(host, {print: {attrs: 'data-l21-print', run: () => { const e = D.equivalents(form.elements.first.value.trim()); if (!e) return; H().print(i18n('Ton prénom dans toutes les langues'), [H().a4(`<text x="105" y="40" text-anchor="middle" font-size="20" font-weight="700">${H().x(e.fr)}</text>${e.list.map((n, i) => `<text x="60" y="${80 + i * 26}" font-size="6" fill="#555">${H().x(lname(LANGS[i]))}</text><text x="110" y="${80 + i * 26}" font-size="11" font-weight="700" fill="#1f4e9a">${H().x(n)}</text>`).join('')}`)]); }}});
    }
    F.push({key: 'prenom-langues', group: 'memoire', icon: '🌍', title: 'Ton prénom dans toutes les langues', desc: 'Jean devient John, Juan, Johann, Giovanni, João, Jan… Ton prénom et ceux des ancêtres dans sept langues, avec le Wiktionnaire pour en savoir plus.', render: renderNameLangs});

    /* ═════════ 🏘️ 47. Où vit la famille aujourd'hui ═════════ */
    D.geocode = (CC, city, postal) => { const f = H().fold(city).replace(/^(st|ste)\b/, m => (m === 'st' ? 'saint' : 'sainte')).replace(/[^a-z0-9]+/g, ' ').trim(); if (!f) return null;
        const hits = Object.entries(CC?.c || {}).filter(([, v]) => H().fold(v[0]).replace(/[^a-z0-9]+/g, ' ').trim() === f); if (!hits.length) return null;
        const dep = String(postal || '').slice(0, 2), best = hits.find(([k]) => dep && k.startsWith(dep)) || hits[0]; return {name: best[1][0], lat: best[1][1], lng: best[1][2]}; };
    async function renderWhereNow(host, T) {
        L().injectCss(); if (L().kiosk()) return L().noKiosk(host, T);
        const [r, CC] = await Promise.all([T.api('list', {type: 'living_contacts', limit: 150}).catch(() => ({rows: []})), L().data('cc-communes.json.gz')]);
        const towns = new Map(), abroad = new Map();
        (r.rows || []).forEach(x => { if (!x.city) return; const fr = !x.country || /^fr/i.test(H().fold(x.country)), g = fr ? D.geocode(CC, x.city, x.postal_code) : null;
            if (g) { const k = g.name; if (!towns.has(k)) towns.set(k, {...g, who: []}); towns.get(k).who.push(x.first_name || ''); } else { const k = `${x.city}${x.country ? `, ${x.country}` : ''}`; abroad.set(k, [...(abroad.get(k) || []), x.first_name || '']); } });
        const pts = [...towns.values()].map(t => ({lat: t.lat, lng: t.lng, label: t.name}));
        host.innerHTML = `<p class="h-l21-note">${esc(i18n('D’après les villes du 📇 Répertoire des vivants : seulement la commune, posée en son centre (jamais l’adresse). Cette carte reste sur cet ordinateur ; elle ne s’ouvre pas en mode consultation, ni sur un appareil invité, ni dans un partage.'))}</p>
            ${towns.size || abroad.size ? `${pts.length ? `<div class="h-l21t-svgbox" data-where-map>${H().mapSvg(pts)}</div>` : ''}<ul class="h-l21-list" data-where-list>${[...towns.values()].sort((a, b) => b.who.length - a.who.length).map(t => `<li><b>${esc(t.name)}</b> · ${esc(t.who.filter(Boolean).join(', '))}</li>`).join('')}${[...abroad].map(([k, w]) => `<li><b>${esc(k)}</b> · ${esc(w.filter(Boolean).join(', '))}</li>`).join('')}</ul>
                <p class="h-l21-note">${H().src('https://www.insee.fr/fr/information/2560452', i18n('Les communes : Insee, Licence Ouverte'))}</p>` : T.empty(i18n('Aucune ville dans le répertoire des vivants pour l’instant.'), {icon: '🏘️'})}`;
        T.actions(host, {print: towns.size || abroad.size ? {attrs: 'data-l21-print', run: () => T.printNode(i18n('Où vit la famille aujourd’hui'), host, '.h-l21-src{display:none}[data-where-map] svg{width:100%;height:auto}')} : null, more: [{label: i18n('📇 Le répertoire des vivants'), run: goContacts}]});
    }
    F.push({key: 'ou-vit-famille', group: 'memoire', icon: '🏘️', title: 'Où vit la famille aujourd’hui', desc: 'La carte des villes où vit la famille, d’après le répertoire des vivants : la commune seulement, jamais l’adresse, et rien ne sort de l’ordinateur.', render: renderWhereNow});
    ext.tresorRelated['ou-vit-famille'] = [[i18n('📇 L’annuaire de la famille'), () => ext.tresors.open('annuaire-famille')]];
    ext.tresorRelated['annuaire-famille'] = [[i18n('🏘️ Où vit la famille aujourd’hui'), () => ext.tresors.open('ou-vit-famille')]];

    /* ═════════ 👵 48. Le planning des visites aux aînés ═════════ */
    F.push({key: 'visites-aines', group: 'memoire', icon: '👵', title: 'Le planning des visites aux aînés', desc: 'Qui va voir Mamie, et quand ? Un planning tout simple pour se relayer auprès des aînés de la famille, à imprimer et à coller sur le frigo.', render: (host, T) => L().kept(host, T, {
        kind: 'visit', hidden: true, icon: '👵', add: i18n('＋ Ajouter cette visite'),
        intro: `<p class="h-l21-note">${esc(i18n('Le planning reste sur cet ordinateur. Il n’est pas montré en mode consultation.'))}</p>`,
        fields: [{n: 'elder', l: i18n('Chez qui'), req: true, max: 60, ph: i18n('Mamie Jeanne')}, {n: 'date', l: i18n('Le jour'), t: 'date', req: true}, {n: 'who', l: i18n('Qui y va'), req: true, max: 80}, {n: 'note', l: i18n('À apporter, à faire'), max: 200, wide: true}],
        title: d => `${d.elder} — ${d.date}`, body: 'note', sort: (a, b) => String(a.data?.date || '').localeCompare(String(b.data?.date || '')), empty: i18n('Aucune visite prévue pour l’instant.'),
        list: items => { const today = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10), next = items.filter(x => (x.data?.date || '') >= today), past = items.filter(x => (x.data?.date || '') < today);
            const li = x => `<li data-kept="${x.id}"><b>${esc(dt(x.data?.date))}</b> · ${esc(x.data?.elder)} · ${esc(i18n('{who} y va', {who: x.data?.who || ''}))}${x.data?.note ? ` — ${esc(x.data.note)}` : ''}${L().ro() ? '' : `${(x.data?.date || '') <= today ? ` <button type="button" class="h-tr-link h-tr-noprint" data-l30-stamp="${x.id}" title="${esc(i18n('Un tampon sur la carte à tampons des visites'))}">${esc(i18n('🃏 Poser un tampon'))}</button>` : ''} <button type="button" class="h-tr-link h-tr-noprint" data-kept-del="${x.id}">${esc(i18n('Supprimer'))}</button>`}</li>`;
            return `<h3>${esc(i18n('À venir'))}</h3>${next.length ? `<ul class="h-l21-list" data-visits-next>${next.map(li).join('')}</ul>` : `<p>${esc(i18n('Rien de prévu.'))}</p>`}${past.length ? `<details><summary>${esc(i18n('Les visites passées ({n})', {n: String(past.length)}))}</summary><ul class="h-l21-list">${past.slice(-30).reverse().map(li).join('')}</ul></details>` : ''}`; },
        print: items => { const today = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10), next = items.filter(x => (x.data?.date || '') >= today).slice(0, 30);
            H().print(i18n('Le planning des visites'), [H().a4(`<text x="105" y="26" text-anchor="middle" font-size="12" font-weight="700">${H().x(i18n('Le planning des visites'))}</text>${next.map((x, i) => `<rect x="15" y="${36 + i * 8.2}" width="180" height="8.2" fill="${i % 2 ? '#fff' : '#f1f5fb'}" stroke="#111" stroke-width="0.2"/><text x="18" y="${41.6 + i * 8.2}" font-size="4">${H().x(dt(x.data?.date))}</text><text x="62" y="${41.6 + i * 8.2}" font-size="4" font-weight="700">${H().x(x.data?.elder || '')}</text><text x="110" y="${41.6 + i * 8.2}" font-size="4">${H().x(x.data?.who || '')}</text><text x="150" y="${41.6 + i * 8.2}" font-size="3.4" fill="#555">${H().x(String(x.data?.note || '').slice(0, 30))}</text>`).join('')}`)]); }})});

    /* ═════════ ✒️ 49. La galerie des écritures à la main ═════════ */
    async function renderHands(host, T) {
        L().injectCss(); const tr = await T.tree(), r = await T.api('tresor_signatures').catch(() => ({signatures: []})), sigs = (r.signatures || []).filter(s => H().safe(tr.byId.get(s.person_id)));
        if (!sigs.length) { host.innerHTML = T.empty(i18n('Aucune signature repérée pour l’instant'), {icon: '✒️', hint: i18n('Ouvre un acte dans la visionneuse des médias, puis « ＋ Identifier une signature » : encadre la signature et dis de qui elle est.')}); T.actions(host, {more: [{label: i18n('✍️ Le mur des signatures'), run: () => ext.tresors.open('signatures')}]}); return; }
        const lin = H().lineage(T, tr, 12), order = new Map(lin.map((x, i) => [x.p.id, i])), byP = new Map();
        sigs.forEach(s => { if (!byP.has(s.person_id)) byP.set(s.person_id, []); byP.get(s.person_id).push(s); });
        const people = [...byP.keys()].map(id => tr.byId.get(id)).sort((a, b) => (order.get(a.id) ?? 999) - (order.get(b.id) ?? 999) || (a.by || 0) - (b.by || 0));
        host.innerHTML = `<p class="h-l21-note">${esc(i18n('L’écriture de chaque ancêtre, découpée sur les actes et les lettres où sa signature a été repérée, rangée par personne (la lignée d’abord). Les images viennent des médias de l’ordinateur.'))}</p><div class="h-l21-grid" data-hands>${people.map(p => `<article class="h-l21-card" data-hand-p="${p.id}"><h4>${esc(T.name(p))}</h4><p class="h-l21-note">${esc(T.life(p))}${p.occ ? ` · ${esc(p.occ)}` : ''}</p><div data-hand-imgs></div></article>`).join('')}</div>`;
        for (const p of people) { const box = host.querySelector(`[data-hand-p="${p.id}"] [data-hand-imgs]`); for (const s of byP.get(p.id).slice(0, 4)) { const u = await L().crop(`media/${encodeURIComponent(s.filename)}`, {x: s.x, y: s.y, w: s.w, h: s.h}, 360, 110, 1.05); if (u && box) box.insertAdjacentHTML('beforeend', `<figure style="margin:4px 0"><img src="${u}" alt="" style="width:100%;height:auto;border:1px solid var(--ink,#111);background:#fff">${s.year ? `<figcaption><small>${s.year}${s.title ? ` · ${esc(s.title)}` : ''}</small></figcaption>` : ''}</figure>`); } }
        T.actions(host, {print: {attrs: 'data-l21-print', run: () => T.printNode(i18n('La galerie des écritures'), host.querySelector('[data-hands]'), '[data-hands]{display:grid;grid-template-columns:1fr 1fr;gap:4mm}.h-l21-card{border:1px solid #111;padding:2mm;break-inside:avoid}img{max-width:100%}')}, more: [{label: i18n('✍️ Le mur des signatures'), run: () => ext.tresors.open('signatures')}]});
    }
    F.push({key: 'galerie-ecritures', group: 'memoire', icon: '✒️', title: 'La galerie des écritures à la main', desc: 'La signature et l’écriture de chaque ancêtre, découpées sur les actes et les lettres, rangées par personne : on voit la main de chaque génération.', render: renderHands});
    ext.tresorRelated['galerie-ecritures'] = [[i18n('✍️ Le mur des signatures'), () => ext.tresors.open('signatures')]];

    /* ═════════ 👗 50. Le défilé de mode de la famille ═════════ */
    async function renderFashion(host, T) {
        L().injectCss(); const tr = await T.tree(), photos = (await L().photos(T, tr)).filter(m => m.y), byDec = new Map();
        photos.forEach(m => { const d = Math.floor(m.y / 10) * 10; if (!byDec.has(d)) byDec.set(d, []); byDec.get(d).push(m); });
        const decs = [...byDec].sort((a, b) => a[0] - b[0]);
        host.innerHTML = decs.length ? `<p class="h-l21-note">${esc(i18n('Les photos de famille datées, rangées par décennie : les chapeaux, les cols, les robes et les costumes changent sous tes yeux. Seules les photos où ne paraissent que des ancêtres sont montrées.'))}</p>
            <div data-fashion>${decs.map(([d, l]) => `<section data-dec="${d}"><h3>${esc(i18n('Les années {d}', {d: String(d)}))} ${L().wps(`Mode des années ${d}`, i18n('La mode de ces années-là (Wikipédia)'))}</h3><div class="h-l21t-pick" style="max-height:none">${l.slice(0, 12).map(m => `<figure style="margin:0;border:2px solid var(--ink,#111);background:var(--card-bg,#fff);min-width:0"><img src="${esc(m.thumb)}" alt="${esc(m.title)}" loading="lazy" style="width:100%;height:120px;object-fit:cover;display:block"><figcaption style="font-size:11px;padding:2px;overflow-wrap:anywhere">${esc(m.y)} · ${esc(T.and(m.people.slice(0, 2).map(id => T.name(tr.byId.get(id)))))}</figcaption></figure>`).join('')}</div></section>`).join('')}</div>`
            : T.empty(i18n('Il faut des photos de famille datées, où paraissent des ancêtres.'), {icon: '👗'});
        T.actions(host, {print: decs.length ? {attrs: 'data-l21-print', run: () => T.printNode(i18n('Le défilé de mode de la famille'), host.querySelector('[data-fashion]'), '.h-l21t-pick{display:grid;grid-template-columns:repeat(4,1fr);gap:3mm}figure{margin:0;break-inside:avoid}img{width:100%;height:40mm;object-fit:cover}.h-l21-src{display:none}section{break-inside:avoid}')} : null});
    }
    F.push({key: 'defile-mode', group: 'memoire', icon: '👗', title: 'Le défilé de mode de la famille', desc: 'Les photos de famille rangées par décennie : les chapeaux de 1900, les robes de 1930, les cols de 1970… le défilé de mode des ancêtres.', render: renderFashion});
})();
