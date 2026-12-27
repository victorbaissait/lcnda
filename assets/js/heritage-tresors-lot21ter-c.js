/**
 * ✨ Trésors — lot 21 ter (3/4) : 🔎 Découvrir (aides communes : ext.L21 et ext.L21t).
 *  Le jour de ta naissance (coffret bébé : la date est tapée, rien n'est gardé), des idées de prénoms tirées de l'arbre (prénoms des
 *  ancêtres, sens d'après le Wiktionnaire CC BY-SA), les anniversaires ronds à venir (les ancêtres seulement ; ceux des vivants restent
 *  dans le widget 🎂 Dates à fêter), l'arbre des talents, les métiers disparus de la famille (dictionnaire livré CC BY-SA, liste
 *  officielle des métiers d'art Etalab), ton métier en 1850, la carte des recettes, le journal du village (une année au village, tirée
 *  des fiches), mes trouvailles de l'année, la rétrospective de l'année familiale (les vivants seulement en nombres), les pays de la
 *  famille (carte du monde Natural Earth, domaine public, livrée avec l'app). Ni vivant, ni fiche confidentielle, ni « masqué au partage ».
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const F = ext.tresorFeatures = ext.tresorFeatures || [];
    ext.tresorRelated = ext.tresorRelated || {};
    const A = () => window.LCNDA_APP;
    const H = () => ext.L21, L = () => ext.L21t;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m))); // 🌐 app-i18n.js
    const N = s => s;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const C = ext.L21tc = {};
    const loc = () => (window.LCNDA_I18N?.locale ? window.LCNDA_I18N.locale() : 'fr-FR');
    const thisYear = () => new Date().getFullYear();
    const domLabel = (M, k) => { const d = M?.domains?.[k]; return d ? `${d.icon} ${i18n(d.label)}` : ''; };
    // les familles de métiers du dictionnaire livré (assets/data/metiers-anciens.json), pour la traduction
    [N('La terre et les bêtes'), N('La forêt et le bois'), N('Le fer et les métaux'), N('Le fil, le tissu et l’habit'), N('Le cuir et les peaux'), N('Le bâtiment et la pierre'), N('Le pain, la viande et la table'), N('Le commerce et les marchés'), N('La route et le transport'), N('La rivière et la mer'), N('Le service et la maison'), N('La justice, l’administration et l’école'), N('L’Église'), N('Les soins'), N('L’armée et la police'), N('La mine, la carrière, le verre et la terre cuite'), N('Le papier, le livre, l’art et la musique'), N('Les rangs et les statuts')];

    /* ═════════ 🍼 27. Le jour de ta naissance (coffret bébé) ═════════ */
    async function renderBirthDay(host, T) {
        L().injectCss(); const tr = await T.tree(), pl = tr.places, places = Object.entries(pl).filter(([, x]) => x.lat != null).map(([id, x]) => [id, x.name]).sort((a, b) => a[1].localeCompare(b[1], 'fr'));
        const lineage = H().lineage(T, tr, 5).filter(x => x.gen > 0);
        const c = H().creation(host, T, {
            intro: i18n('Pour un bébé qui vient de naître (ou un enfant) : sa date de naissance, et ce que disaient le ciel, les prix et la famille ce jour-là. Le prénom et la date sont tapés ici et ne sont gardés nulle part.'),
            controls: `<label>${esc(i18n('Le prénom du bébé'))}<input name="first" maxlength="40" placeholder="Lucie"></label><label>${esc(i18n('Sa date de naissance'))}<input type="date" name="d" value="${new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10)}"></label>
                <label>${esc(i18n('Le lieu (pour le ciel)'))}<select name="pl"><option value="">${esc(i18n('Paris (par défaut)'))}</option>${places.map(([id, n]) => `<option value="${esc(id)}">${esc(n)}</option>`).join('')}</select></label>`,
            draw: async form => {
                const iso = form.elements.d.value || new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10), [y, m, d] = iso.split('-').map(Number), first = form.elements.first.value.trim().slice(0, 40) || i18n('toi'), P = pl[form.elements.pl.value] || {lat: 48.86, lng: 2.35};
                const dt = new Date(y, m - 1, d), wd = dt.toLocaleDateString(loc(), {weekday: 'long'}), lines = [];
                lines.push(i18n('Né(e) un {wd}, le {date}.', {wd, date: T.dateFr(iso)}));
                try { const sk = ext.tresorSky?.sky({date: iso, hour: 22, lat: P.lat, lng: P.lng, catalog: null}); if (sk?.moon?.phase) lines.push(i18n('Ce soir-là, la Lune était : {phase}.', {phase: i18n(sk.moon.phase)})); } catch (_) { /* sans le ciel */ }
                const E = ext.tresorEpoque, D = E?.prixData ? await E.prixData(T, Math.min(y, 2025), '').catch(() => null) : null, pain = D?.goods?.find(g => g.g === 'pain');
                if (pain?.text) lines.push(i18n('Un kilo de pain coûtait environ {price}.', {price: pain.text}));
                const fam = lineage.filter(x => x.p.by && x.p.by <= y).map(x => x.p), alive = fam.filter(p => !p.dy || p.dy >= y);
                const same = tr.people.filter(p => H().safe(p) && p.bd && p.bd.slice(5) === iso.slice(5));
                const anc = fam.slice(0, 6).map(p => (alive.includes(p) ? i18n('{name} avait {n} ans.', {name: T.name(p), n: String(y - p.by)}) : i18n('{name} était né(e) {n} ans plus tôt.', {name: T.name(p), n: String(y - p.by)})));
                const title = i18n('Le jour de la naissance de {first}', {first});
                const svg = H().a4(`<rect x="10" y="10" width="190" height="277" fill="none" stroke="#1f4e9a" stroke-width="1.5"/><rect x="13" y="13" width="184" height="271" fill="none" stroke="#1f4e9a" stroke-width="0.4"/>
                    ${[30, 180].map(x => L().flake(x, 32, 7, '#a87b12', 0.7)).join('')}<text x="105" y="36" text-anchor="middle" font-size="10" font-weight="700">${H().x(title)}</text>
                    ${H().lines(24, 58, lines.flatMap(l => H().wrap(l, 70)), 5, 1.5)}
                    ${anc.length ? `<text x="24" y="118" font-size="6" font-weight="700">${H().x(i18n('Dans la famille, ce jour-là'))}</text>${H().lines(24, 128, anc.flatMap(l => H().wrap(l, 74)), 4.4, 1.45)}` : ''}
                    ${same.length ? `<text x="24" y="196" font-size="6" font-weight="700">${H().x(i18n('Nés le même jour de l’année'))}</text>${H().lines(24, 206, same.slice(0, 5).map(p => `${T.name(p)} (${p.by})`), 4.4, 1.45)}` : ''}
                    <text x="105" y="270" text-anchor="middle" font-size="3.4" fill="#555">${H().x(i18n('Le ciel : calcul de l’app ; le prix du pain : ordre de grandeur du Convertisseur d’autrefois ; la famille : les fiches de l’arbre.'))}</text>`);
                return {pages: [svg], title, name: H().slug(title)};
            }});
        return c;
    }
    ext.tresorRelated['jour-naissance'] = [[i18n('🌌 Le ciel de naissance'), () => ext.tresors.open('ciel')]];
    F.push({key: 'jour-naissance', group: 'decouvrir', icon: '🍼', title: 'Le jour de ta naissance', desc: 'Un coffret pour un bébé : le jour de la semaine, la Lune ce soir-là, le prix du pain, l’âge des arrière-grands-parents… sur une jolie page à imprimer. La date n’est gardée nulle part.', render: renderBirthDay});

    /* ═════════ 👶 28. Des idées de prénoms tirées de l'arbre ═════════ */
    C.babyNames = (T, tr) => { const m = new Map();
        tr.people.filter(p => H().safe(p) && p.dy || (H().safe(p) && p.by && p.by < thisYear() - 110)).forEach(p => { const f = (p.first || '').split(/[\s-]/)[0].trim(); if (f.length < 2) return; const k = H().fold(f); if (!m.has(k)) m.set(k, {first: f, g: p.gender, who: [], y: p.by || 0}); const e = m.get(k); e.who.push(p); if (p.by && (!e.y || p.by < e.y)) e.y = p.by; });
        return [...m.values()].sort((a, b) => b.who.length - a.who.length || a.first.localeCompare(b.first, 'fr')); };
    async function renderBabyNames(host, T) {
        L().injectCss(); const tr = await T.tree(), all = C.babyNames(T, tr), W = await L().data('tr-prenoms.json.gz');
        if (!all.length) { host.innerHTML = T.empty(i18n('Pas encore de prénoms d’ancêtres dans l’arbre.'), {icon: '👶'}); return; }
        const fav = new Set(); let g = 'all';
        const mean = f => { const n = W?.n || {}, k = Object.keys(n).find(x => H().fold(x) === H().fold(f)); return k ? String(n[k]).replace(/↑.*$/, '').trim().slice(0, 220) : ''; };
        const draw = () => { const list = all.filter(x => g === 'all' || x.g === g);
            host.innerHTML = `<p class="h-l21-note">${esc(i18n('Les prénoms des ancêtres (ni les vivants ni les fiches confidentielles), du plus porté au plus rare, pour chercher le prénom d’un bébé. Touche ♡ pour faire ta courte liste (elle n’est pas gardée).'))}</p>
                <div class="h-l21-panel"><span class="pk-lab">${esc(i18n('Pour'))}</span>${H().seg('g', [['all', i18n('Les deux')], ['female', i18n('Une fille')], ['male', i18n('Un garçon')]], g)}</div>
                ${fav.size ? `<p class="h-l21t-q" data-baby-fav>♥ ${esc([...fav].join(', '))}</p>` : ''}
                <div class="h-l21-grid" data-baby-list>${list.slice(0, 60).map(x => { const s = mean(x.first); return `<article class="h-l21-card"><h4><span data-i18n-off>${esc(x.first)}</span> <button type="button" class="h-tr-link" data-baby-fav-btn="${esc(x.first)}" aria-pressed="${fav.has(x.first)}">${fav.has(x.first) ? '♥' : '♡'}</button></h4><p>${esc(i18n('Porté {n} fois, depuis {y} : {list}', {n: String(x.who.length), y: String(x.y || '?'), list: T.and(x.who.slice(0, 3).map(p => T.name(p)))}))}</p>${s ? `<p class="h-l21-note"><span data-i18n-off lang="fr">${esc(s)}</span> ${H().src(`https://fr.wiktionary.org/wiki/${encodeURIComponent(x.first)}`, i18n('Wiktionnaire, CC BY-SA'))}</p>` : ''}</article>`; }).join('')}</div>`; };
        host.addEventListener('click', e => { const s = e.target.closest('[data-seg] [data-v]'); if (s) { g = s.dataset.v; draw(); return; } const f = e.target.closest('[data-baby-fav-btn]'); if (f) { const k = f.dataset.babyFavBtn; fav.has(k) ? fav.delete(k) : fav.add(k); draw(); } });
        draw();
        T.actions(host, {print: {attrs: 'data-l21-print', run: () => { const list = (fav.size ? all.filter(x => fav.has(x.first)) : all.filter(x => g === 'all' || x.g === g)).slice(0, 60); H().print(i18n('Des prénoms de la famille pour un bébé'), L().textPages(i18n('Des prénoms de la famille pour un bébé'), list.map(x => `${x.first} — ${i18n('porté {n} fois, depuis {y}', {n: String(x.who.length), y: String(x.y || '?')})}`), {size: 5})); }}});
    }
    F.push({key: 'prenoms-bebe', group: 'decouvrir', icon: '👶', title: 'Des idées de prénoms pour un bébé', desc: 'Tous les prénoms des ancêtres, du plus porté au plus rare, pour une fille ou un garçon, avec leur sens (Wiktionnaire) et qui les portait. Ta courte liste à imprimer.', render: renderBabyNames});
    ext.tresorRelated['prenoms-bebe'] = [[i18n('👶 Les prénoms qui sautent une génération'), () => ext.tresors.open('prenoms-sauts')]];

    /* ═════════ 🎉 29. Les anniversaires ronds à venir ═════════ */
    /** sur les douze mois qui viennent : les naissances, mariages et décès des ancêtres qui font un compte rond (50, 100, 150… ans ; 25 ans pour un mariage) */
    C.roundDates = (T, tr, from = new Date()) => {
        const out = [], end = new Date(from); end.setFullYear(end.getFullYear() + 1);
        const add = (kind, iso, y, who, icon) => { if (!iso && !y) return; const m = iso ? Number(iso.slice(5, 7)) : null, d = iso ? Number(iso.slice(8, 10)) : null;
            for (const yy of [from.getFullYear(), from.getFullYear() + 1]) { const n = yy - y; if (n <= 0 || n % (kind === 'MARR' ? 25 : 50)) continue; const when = m ? new Date(yy, m - 1, d) : new Date(yy, 11, 31); if (m ? when < new Date(from.getFullYear(), from.getMonth(), from.getDate()) || when > end : yy !== from.getFullYear()) continue; out.push({kind, n, when, exact: !!m, who, icon, iso, y}); } };
        tr.people.filter(H().safe).forEach(p => { add('BIRT', p.bd, p.by, [p], '🎂'); if (p.dy) add('DEAT', p.dd, p.dy, [p], '🕯️'); });
        tr.families.filter(f => f.my && [f.a, f.b].filter(Boolean).every(id => H().safe(tr.byId.get(id)))).forEach(f => add('MARR', f.md, f.my, [f.a, f.b].filter(Boolean).map(id => tr.byId.get(id)), '💍'));
        return out.sort((a, b) => a.when - b.when || b.n - a.n);
    };
    async function renderRound(host, T) {
        L().injectCss(); const tr = await T.tree(), list = C.roundDates(T, tr);
        const txt = x => { const names = T.and(x.who.map(p => T.name(p))); return x.kind === 'BIRT' ? i18n('{names} : né(e) il y a {n} ans', {names, n: String(x.n)}) : x.kind === 'DEAT' ? i18n('{names} : disparu(e) il y a {n} ans', {names, n: String(x.n)}) : i18n('{names} : mariés il y a {n} ans', {names, n: String(x.n)}); };
        host.innerHTML = `<p class="h-l21-note">${esc(i18n('Les douze mois qui viennent : les naissances, mariages et décès des ancêtres qui tombent sur un compte rond. Les anniversaires des vivants restent dans le widget 🎂 Dates à fêter du tableau de bord.'))}</p>
            ${list.length ? `<ul class="h-l21-list" data-round>${list.map(x => `<li><b>${esc(x.exact ? T.dayMonth(x.when.getMonth() + 1, x.when.getDate()) + ' ' + x.when.getFullYear() : String(x.when.getFullYear()))}</b> · ${esc(x.icon)} ${esc(txt(x))}</li>`).join('')}</ul>` : T.empty(i18n('Aucun compte rond dans les douze mois qui viennent.'), {icon: '🎉'})}`;
        T.actions(host, {print: list.length ? {attrs: 'data-l21-print', run: () => T.printNode(i18n('Les anniversaires ronds à venir'), host.querySelector('[data-round]'))} : null, more: [{label: i18n('🎂 Les dates à fêter (tableau de bord)'), run: () => A().setModule('dashboard')}]});
    }
    F.push({key: 'anniversaires-ronds', group: 'decouvrir', icon: '🎉', title: 'Les anniversaires ronds à venir', desc: 'Dans les douze mois : les 100 ans de la naissance d’un arrière-grand-père, les 150 ans d’un mariage… de quoi préparer une fête ou une visite au village.', render: renderRound});

    /* ═════════ 🌳 30. L'arbre des talents ═════════ */
    const TALENTS = [N('la cuisine'), N('le chant'), N('la musique'), N('le jardin'), N('la couture'), N('le bricolage'), N('le dessin'), N('les histoires'), N('le sport'), N('les langues'), N('les chiffres'), N('les animaux'), N('la danse'), N('l’écriture')];
    async function renderTalents(host, T) {
        L().injectCss(); const tr = await T.tree(), M = await L().data('metiers-anciens.json'), B = ext.L21tb, idx = B && M ? B.tradeIndex(M) : [];
        const fromJobs = new Map(); tr.people.filter(H().safe).forEach(p => { if (!p.occ) return; const t = B?.classify(idx, p.occ); const k = t ? t.domain : '?'; if (!fromJobs.has(k)) fromJobs.set(k, []); fromJobs.get(k).push([p, t ? t.name : p.occ]); });
        await L().kept(host, T, {kind: 'talent', hidden: false, icon: '🌳', add: i18n('＋ Ajouter ce talent'),
            intro: `<p class="h-l21-note">${esc(i18n('Les talents de la famille : ceux qu’on devine par les métiers des ancêtres, et ceux que tu ajoutes (« chantait à la veillée », « faisait les meilleures confitures »). Les talents ajoutés ne sont pas montrés en mode consultation.'))}</p>
                ${fromJobs.size ? `<h3>${esc(i18n('D’après les métiers'))}</h3><div class="h-l21-grid" data-talents-jobs>${[...fromJobs].sort((a, b) => b[1].length - a[1].length).map(([k, l]) => `<article class="h-l21-card"><h4>${esc(k === '?' ? i18n('Autres métiers') : domLabel(M, k))}</h4><p>${esc(l.slice(0, 6).map(([p, n]) => `${T.name(p)} (${n})`).join(', '))}</p></article>`).join('')}</div>` : ''}<h3>${esc(i18n('Les talents ajoutés'))}</h3>`,
            fields: [{n: 'person', l: i18n('Qui'), t: 'person', req: true}, {n: 'talent', l: i18n('Son talent'), req: true, max: 80, list: TALENTS.map(x => i18n(x)), ph: i18n('la cuisine')}, {n: 'note', l: i18n('Un souvenir'), max: 200, wide: true}],
            title: d => `${d.talent}`, body: 'note', empty: i18n('Aucun talent ajouté pour l’instant.'),
            item: (x, t) => { const p = t.byId.get(Number(x.data?.person)); return `<b>${esc(x.data?.talent || x.title)}</b> · ${esc(p ? T.name(p) : '')}${x.data?.note ? ` — ${esc(x.data.note)}` : ''}`; },
            print: (items, t) => H().print(i18n('L’arbre des talents'), L().textPages(i18n('L’arbre des talents'), [...[...fromJobs].map(([k, l]) => `${k === '?' ? i18n('Autres métiers') : domLabel(M, k)} : ${l.map(([p, n]) => `${T.name(p)} (${n})`).join(', ')}`), ...items.map(x => { const p = t.byId.get(Number(x.data?.person)); return `${x.data?.talent} : ${p ? T.name(p) : ''}${x.data?.note ? ` — ${x.data.note}` : ''}`; })], {size: 4.6}))});
    }
    F.push({key: 'arbre-talents', group: 'decouvrir', icon: '🌳', title: 'L’arbre des talents', desc: 'Les mains vertes, les cuisinières, les chanteurs, les bricoleurs… les talents devinés par les métiers des ancêtres, et ceux que tu ajoutes.', render: renderTalents});

    /* ═════════ 🕰️ 31. Les métiers disparus de la famille ═════════ */
    // des métiers encore courants aujourd'hui (liste écrite pour l'app : ils ne sont ni « disparus » ni « métiers d'art »)
    const STILL = ['boulanger', 'boucher', 'charcutier', 'cuisinier', 'menuisier', 'macon', 'charpentier', 'couvreur', 'plombier', 'peintre', 'cordonnier', 'coiffeur', 'jardinier', 'agriculteur', 'cultivateur', 'eleveur', 'pecheur', 'marin', 'facteur', 'instituteur', 'institutrice', 'medecin', 'notaire', 'avocat', 'pharmacien', 'infirmier', 'infirmiere', 'boulangere', 'epicier', 'commercant', 'negociant', 'gendarme', 'militaire', 'soldat', 'cheminot', 'mecanicien', 'electricien', 'chauffeur', 'serrurier', 'couturier', 'couturiere', 'vigneron', 'meunier', 'patissier', 'aubergiste', 'cafetier', 'tailleur', 'horloger', 'bijoutier', 'imprimeur', 'libraire', 'cure', 'pretre', 'maire'];
    C.vanished = (T, tr, M, ART) => { const B = ext.L21tb, idx = B.tradeIndex(M), art = new Set((ART?.domaines || []).flatMap(d => (d.metiers || []).flatMap(m => [m.nom, ...(m.specialites || [])])).map(x => H().fold(x))), out = new Map();
        tr.people.filter(H().safe).forEach(p => { if (!p.occ) return; const t = B.classify(idx, p.occ); if (!t) return; const k = t.key, kind = STILL.includes(H().fold(t.key).replace(/[^a-z]/g, '')) ? 'still' : art.has(H().fold(t.name)) || art.has(H().fold(t.fem || '')) ? 'art' : 'gone';
            if (!out.has(k)) out.set(k, {t, kind, who: []}); out.get(k).who.push(p); });
        return [...out.values()].sort((a, b) => b.who.length - a.who.length); };
    async function renderVanished(host, T) {
        L().injectCss(); const tr = await T.tree(), [M, ART] = await Promise.all([L().data('metiers-anciens.json'), L().data('metiers-art.json')]);
        if (!M || !ext.L21tb) { host.innerHTML = T.empty(i18n('Le dictionnaire des métiers anciens n’est pas installé.'), {icon: '🕰️'}); return; }
        const all = C.vanished(T, tr, M, ART), part = k => all.filter(x => x.kind === k);
        const block = (k, title, note) => { const l = part(k); return l.length ? `<h3>${esc(title)}</h3><p class="h-l21-note">${esc(note)}</p><div class="h-l21-grid" data-vanished="${k}">${l.map(x => `<article class="h-l21-card"><h4 data-i18n-off lang="fr">${esc(x.t.name)}</h4><p data-i18n-off lang="fr">${esc(x.t.desc)}</p>${x.t.tools?.length ? `<p class="h-l21-note">${esc(i18n('Ses outils : {list}', {list: x.t.tools.slice(0, 4).join(', ')}))}</p>` : ''}<p>${esc(T.and(x.who.slice(0, 3).map(p => T.name(p))))}</p></article>`).join('')}</div>` : ''; };
        host.innerHTML = all.length ? `${block('gone', i18n('Disparus ou devenus très rares'), i18n('Ni dans la liste officielle des métiers d’art, ni dans notre petite liste des métiers encore courants.'))}${block('art', i18n('Encore vivants comme métiers d’art'), i18n('Ils sont dans la liste officielle des métiers d’art : on peut encore voir ces gestes dans un atelier.'))}${block('still', i18n('Toujours exercés'), i18n('Des métiers qui ont changé, mais qui existent toujours.'))}
            <p class="h-l21-note">${H().src(M.sources?.[2]?.[1] || 'https://fr.wikipedia.org/wiki/Liste_des_anciens_m%C3%A9tiers', i18n('Le dictionnaire des métiers anciens (CC BY-SA)'))} ${ART?.url ? H().src(ART.url, i18n('La liste officielle des métiers d’art (Légifrance)')) : ''}</p>` : T.empty(i18n('Aucun métier ancien reconnu dans les fiches des ancêtres.'), {icon: '🕰️'});
        T.actions(host, {print: all.length ? {attrs: 'data-l21-print', run: () => T.printNode(i18n('Les métiers disparus de la famille'), host, '.h-l21-grid{display:grid;grid-template-columns:1fr 1fr;gap:3mm}.h-l21-card{border:1px solid #111;padding:2mm;break-inside:avoid}.h-l21-src{display:none}')} : null});
    }
    F.push({key: 'metiers-disparus', group: 'decouvrir', icon: '🕰️', title: 'Les métiers disparus de la famille', desc: 'Les métiers des ancêtres qui ont disparu, ceux qui vivent encore comme métiers d’art, et ceux qui existent toujours, avec leurs outils.', render: renderVanished});
    ext.tresorRelated['metiers-disparus'] = [[i18n('🛠️ Les métiers de la lignée'), () => ext.tresors.open('metiers-lignee')]];

    /* ═════════ 🧰 32. Ton métier en 1850 ═════════ */
    const JOBS = [['info', N('informaticien, informaticienne'), ['copiste', 'ecrivain-public'], N('Pas d’ordinateur : ceux qui écrivaient et calculaient pour les autres étaient copistes, écrivains publics ou commis.')], ['prof', N('professeur, professeure'), ['instituteur', 'maitre-d-ecole'], N('L’instituteur apprenait à lire, écrire et compter dans l’école du village, souvent avec plus de cinquante élèves.')],
        ['medecin', N('médecin, infirmier, infirmière'), ['medecin', 'officier-de-sante', 'sage-femme'], N('Au village, on voyait l’officier de santé, la sage-femme ou le rebouteux plus souvent que le médecin.')], ['chauffeur', N('chauffeur, livreur, livreuse'), ['voiturier', 'roulier', 'charretier'], N('Les marchandises voyageaient en charrette : le roulier conduisait ses chevaux sur les routes pendant des jours.')],
        ['vendeur', N('vendeur, vendeuse, commerçant'), ['colporteur', 'mercier', 'epicier'], N('Le colporteur allait de village en village avec sa balle sur le dos : fil, aiguilles, almanachs, images.')], ['cuisinier', N('cuisinier, cuisinière'), ['cuisinier', 'aubergiste'], N('L’aubergiste nourrissait les voyageurs et les rouliers ; à la maison, la cuisine se faisait dans la cheminée.')],
        ['mecanicien', N('mécanicien, mécanicienne'), ['forgeron', 'marechal-ferrant', 'charron'], N('Le forgeron, le maréchal-ferrant et le charron réparaient tout ce qui roulait ou servait aux champs.')], ['bureau', N('employé, employée de bureau'), ['commis', 'greffier', 'clerc'], N('Le commis et le clerc écrivaient tout à la plume : lettres, registres et comptes.')],
        ['police', N('policier, policière, militaire'), ['gendarme', 'garde-champetre', 'soldat'], N('Le garde champêtre surveillait les champs et lisait les avis au son du tambour.')], ['artiste', N('artiste, musicien, musicienne'), ['menetrier', 'musicien'], N('Le ménétrier jouait du violon ou de la vielle aux noces et aux fêtes du village.')],
        ['coiffeur', N('coiffeur, coiffeuse'), ['perruquier', 'barbier'], N('Le barbier rasait, coupait les cheveux… et parfois arrachait les dents.')], ['agriculteur', N('agriculteur, agricultrice'), ['laboureur', 'cultivateur', 'journalier'], N('La plupart des gens travaillaient la terre ; le journalier louait ses bras à la journée.')],
        ['ouvrier', N('ouvrier, ouvrière d’usine'), ['tisserand', 'fileuse', 'mineur'], N('Les premières usines filaient et tissaient le coton ; les mines donnaient le charbon des machines à vapeur.')], ['banquier', N('banquier, comptable'), ['notaire', 'receveur'], N('Le notaire prêtait l’argent et écrivait les contrats ; le receveur levait les impôts.')],
        ['journaliste', N('journaliste, écrivain, écrivaine'), ['imprimeur', 'typographe', 'ecrivain-public'], N('Les journaux se composaient lettre par lettre : le typographe posait chaque caractère de plomb à la main.')], ['nounou', N('assistante maternelle, aide à domicile'), ['nourrice', 'servante'], N('La nourrice gardait et allaitait les bébés des familles de la ville, souvent loin de chez elle.')]];
    async function renderJob1850(host, T) {
        L().injectCss(); const tr = await T.tree(), M = await L().data('metiers-anciens.json'), E = ext.tresorEpoque, B = ext.L21tb, idx = B && M ? B.tradeIndex(M) : [];
        const D = E?.prixData ? await E.prixData(T, 1850, '').catch(() => null) : null;
        host.innerHTML = `<form class="h-l21-panel h-l21-form" data-job-form data-lc-nosubmit><label>${esc(i18n('Ton métier aujourd’hui'))}<select name="job">${JOBS.map(([k, l]) => `<option value="${k}">${esc(i18n(l))}</option>`).join('')}</select></label></form><div data-job-out></div>`;
        const out = host.querySelector('[data-job-out]'), form = host.querySelector('[data-job-form]');
        const draw = () => { const j = JOBS.find(x => x[0] === form.elements.job.value) || JOBS[0], ts = j[2].map(k => M?.trades.find(t => t.key === k) || M?.trades.find(t => H().fold(t.name) === k.replace(/-/g, ' '))).filter(Boolean);
            const anc = tr.people.filter(p => H().safe(p) && p.occ && ts.some(t => B?.classify(idx, p.occ)?.key === t.key));
            out.innerHTML = `<div class="h-l21t-play" data-job="${j[0]}"><p class="h-l21t-q">${esc(i18n('En 1850, tu aurais peut-être été…'))}</p><p>${esc(i18n(j[3]))}</p>
                <div class="h-l21-grid">${ts.map(t => `<article class="h-l21-card"><h4 data-i18n-off lang="fr">${esc(t.name)}</h4><p data-i18n-off lang="fr">${esc(t.desc)}</p>${t.tools?.length ? `<p class="h-l21-note">${esc(i18n('Ses outils : {list}', {list: t.tools.slice(0, 4).join(', ')}))}</p>` : ''}</article>`).join('')}</div>
                ${D?.wageMo?.text ? `<p>${esc(i18n('Un journalier gagnait environ {w} par jour en 1850 (ordre de grandeur du 🪙 Convertisseur d’autrefois).', {w: D.wageMo.text}))}</p>` : ''}
                ${anc.length ? `<p>${esc(i18n('Dans la famille : {list}', {list: T.and(anc.slice(0, 4).map(p => T.name(p)))}))}</p>` : ''}
                <p class="h-l21-note">${esc(i18n('Les correspondances sont un jeu écrit pour l’app, pas une vérité historique.'))} ${H().src(M?.sources?.[2]?.[1] || 'https://fr.wikipedia.org/wiki/Liste_des_anciens_m%C3%A9tiers', i18n('Les métiers anciens'))}</p></div>`; };
        form.addEventListener('change', draw); draw();
        T.actions(host, {print: {attrs: 'data-l21-print', run: () => T.printNode(i18n('Ton métier en 1850'), out, '.h-l21-src{display:none}.h-l21-card{border:1px solid #111;padding:2mm;margin:2mm 0}')}});
    }
    F.push({key: 'metier-1850', group: 'decouvrir', icon: '🧰', title: 'Ton métier en 1850', desc: 'Informaticien ? Tu aurais été écrivain public. Chauffeur ? Roulier. Choisis ton métier d’aujourd’hui et découvre son cousin d’autrefois, ses outils, et ce qu’on gagnait.', render: renderJob1850});

    /* ═════════ 🗺️ 33. La carte des recettes ═════════ */
    async function renderRecipeMap(host, T) {
        L().injectCss(); const tr = await T.tree(), r = await T.api('tresor_memories', {kind: 'recipe'}).catch(() => ({items: []})), items = r.items || [];
        const pts = [], list = [];
        items.forEach(x => { const p = tr.byId.get(Number(x.data?.from)); if (!p || !H().safe(p)) return; const pl = tr.places[p.bplace] || tr.places[p.dplace]; list.push({x, p, pl}); if (pl && pl.lat != null) pts.push({lat: pl.lat, lng: pl.lng, label: x.title.slice(0, 26)}); });
        host.innerHTML = list.length ? `<p class="h-l21-note">${esc(i18n('Les recettes du livre de recettes, posées sur le village de la personne qui les faisait (son lieu de naissance, sinon de décès). Seules les recettes d’ancêtres sont sur la carte.'))}</p>
            <div class="h-l21t-svgbox" data-recipe-map>${H().mapSvg(pts) || ''}</div><ul class="h-l21-list" data-recipe-list>${list.map(({x, p, pl}) => `<li><b>${esc(x.title)}</b> · ${esc(T.name(p))}${pl ? ` · ${esc(pl.name)}` : ''}</li>`).join('')}</ul>`
            : T.empty(i18n('Aucune recette d’ancêtre pour l’instant : ajoute-les dans le livre de recettes, avec « la recette de ».'), {icon: '🗺️'});
        T.actions(host, {print: list.length ? {attrs: 'data-l21-print', run: () => T.printNode(i18n('La carte des recettes'), host)} : null, more: [{label: i18n('🥘 Le livre de recettes'), run: () => ext.tresors.open('recettes')}]});
    }
    F.push({key: 'carte-recettes', group: 'decouvrir', icon: '🗺️', title: 'La carte des recettes', desc: 'Les recettes de la famille posées sur la carte, au village de celle ou celui qui les faisait : la tarte d’ici, la soupe de là-bas.', render: renderRecipeMap});

    /* ═════════ 📰 34. Le journal du village (une année) ═════════ */
    const TAGS = {BIRT: N('Naissance'), BAPM: N('Baptême'), MARR: N('Mariage'), DEAT: N('Décès'), BURI: N('Inhumation'), RESI: N(SENS('Installation', 'settlement')), OCCU: N('Métier'), CENS: N('Recensement'), EMIG: N('Départ'), IMMI: N('Arrivée')};
    C.villageNews = (T, tr, place, year) => tr.events.filter(e => e.place === place && e.y === year && TAGS[e.tag]).map(e => { const who = e.p ? [tr.byId.get(e.p)] : (() => { const f = tr.families.find(x => x.id === e.f); return f ? [f.a, f.b].filter(Boolean).map(id => tr.byId.get(id)) : []; })();
        return who.length && who.every(H().safe) ? {e, who} : null; }).filter(Boolean).sort((a, b) => String(a.e.d || '').localeCompare(String(b.e.d || '')));
    async function renderVillage(host, T) {
        L().injectCss(); const tr = await T.tree(), cnt = new Map();
        tr.events.forEach(e => { if (!e.place || !e.y || !TAGS[e.tag]) return; const who = e.p ? [tr.byId.get(e.p)] : []; if (e.p && !who.every(H().safe)) return; const k = `${e.place}|${e.y}`; cnt.set(k, (cnt.get(k) || 0) + 1); });
        const best = [...cnt].sort((a, b) => b[1] - a[1])[0];
        if (!best) { host.innerHTML = T.empty(i18n('Il faut des événements avec un lieu et une année.'), {icon: '📰'}); return; }
        const places = [...new Set([...cnt.keys()].map(k => k.split('|')[0]))].map(id => [id, tr.places[id]?.name || '?']).sort((a, b) => a[1].localeCompare(b[1], 'fr'));
        const [p0, y0] = best[0].split('|');
        const c = H().creation(host, T, {
            intro: i18n('Une année au village, racontée comme un petit journal : les naissances, les mariages, les décès et les installations de la famille notés dans les fiches.'),
            controls: `<label>${esc(i18n('Le village'))}<select name="pl">${places.map(([id, n]) => `<option value="${esc(id)}" ${id === p0 ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label><label>${esc(i18n('L’année'))}<input type="number" name="y" value="${y0}" min="1500" max="${thisYear()}" style="width:6.5em"></label>`,
            draw: form => { const pl = form.elements.pl.value, y = Number(form.elements.y.value), news = C.villageNews(T, tr, pl, y), name = tr.places[pl]?.name || '', title = i18n('Le journal de {place}', {place: name});
                if (!news.length) return {pages: [H().a4(`<text x="105" y="40" text-anchor="middle" font-size="12" font-weight="700">${H().x(title)}</text><text x="105" y="60" text-anchor="middle" font-size="6">${H().x(i18n('Rien dans les fiches pour {y}. Essaie une autre année.', {y: String(y)}))}</text>`)], title, name: H().slug(title)};
                const arts = news.map(({e, who}) => { const n = T.and(who.map(p => T.name(p))); return [`${i18n(TAGS[e.tag])}${e.d ? ` — ${T.dateFr(e.d)}` : ''}`, e.tag === 'MARR' ? i18n('{names} se sont mariés.', {names: n}) : e.tag === 'DEAT' || e.tag === 'BURI' ? i18n('{names} nous a quittés{age}.', {names: n, age: who[0].by ? i18n(', à {n} ans', {n: String(y - who[0].by)}) : ''}) : e.tag === 'BIRT' || e.tag === 'BAPM' ? i18n('Bienvenue à {names} !', {names: n}) : `${n}${e.what ? ` : ${e.what}` : ''}`]; });
                const col = (list, x) => { let yy = 52, s = ''; list.forEach(([h, t]) => { s += `<text x="${x}" y="${yy}" font-size="4.6" font-weight="700">${H().x(h)}</text>`; yy += 6; const w = H().wrap(t, 44); s += H().lines(x, yy, w, 4.2, 1.35); yy += w.length * 5.7 + 6; }); return s; };
                const half = Math.ceil(arts.length / 2);
                return {pages: [H().a4(`<text x="105" y="26" text-anchor="middle" font-size="15" font-weight="700" letter-spacing="0.5">${H().x(title.toUpperCase())}</text><line x1="15" y1="31" x2="195" y2="31" stroke="#111" stroke-width="1"/><text x="15" y="37" font-size="4">${H().x(i18n('Année {y}', {y: String(y)}))}</text><text x="195" y="37" text-anchor="end" font-size="4">${H().x(i18n('Tiré des fiches de la famille'))}</text><line x1="15" y1="40" x2="195" y2="40" stroke="#111" stroke-width="0.4"/><line x1="105" y1="46" x2="105" y2="280" stroke="#111" stroke-width="0.3"/>${col(arts.slice(0, half), 17)}${col(arts.slice(half), 109)}`)], title, name: H().slug(title)}; }});
        return c;
    }
    F.push({key: 'journal-village', group: 'decouvrir', icon: '📰', title: 'Le journal du village', desc: 'Choisis un village et une année : les naissances, mariages et décès de la famille deviennent un petit journal d’époque, en deux colonnes, à imprimer.', render: renderVillage});

    /* ═════════ 🔦 35. Mes trouvailles de l'année ═════════ */
    async function renderFinds(host, T) {
        L().injectCss(); const tr = await T.tree(), y0 = thisYear(); let y = y0;
        const draw = () => { const touched = tr.people.filter(p => (p.touched || '').startsWith(String(y))), shown = touched.filter(H().safe), hidden = touched.length - shown.length;
            const by = new Map(); shown.forEach(p => { const m = Number(p.touched.slice(5, 7)); by.set(m, [...(by.get(m) || []), p]); });
            host.innerHTML = `<div class="h-l21-panel h-l21-form"><label>${esc(i18n('L’année'))}<input type="number" min="2000" max="${y0}" value="${y}" style="width:6.5em" data-finds-y></label></div>
                <div class="h-l21-grid"><div class="h-l21-card"><h4>${esc(i18n('Fiches enrichies'))}</h4><p class="h-l21-big" data-finds-n>${touched.length}</p></div><div class="h-l21-card"><h4>${esc(i18n('Des ancêtres'))}</h4><p class="h-l21-big">${shown.length}</p>${hidden ? `<p class="h-l21-note">${esc(i18n('et {n} fiche(s) de vivants ou confidentielles, comptées sans être nommées', {n: String(hidden)}))}</p>` : ''}</div></div>
                ${by.size ? `<div data-finds>${[...by].sort((a, b) => b[0] - a[0]).map(([m, l]) => `<h3>${esc(T.month(m))}</h3><ul class="h-l21-list">${l.map(p => `<li>${esc(T.name(p))} ${p.by || p.dy ? `(${esc(T.life(p))})` : ''}</li>`).join('')}</ul>`).join('')}</div>` : T.empty(i18n('Aucune fiche d’ancêtre modifiée cette année-là.'), {icon: '🔦'})}
                <p class="h-l21-note">${esc(i18n('Une fiche compte quand elle a été modifiée pour la dernière fois cette année-là.'))}</p>`; };
        host.addEventListener('change', e => { if (e.target.matches('[data-finds-y]')) { y = Number(e.target.value) || y0; draw(); } });
        draw(); T.actions(host, {print: {attrs: 'data-l21-print', run: () => T.printNode(i18n('Mes trouvailles de l’année {y}', {y: String(y)}), host)}});
    }
    F.push({key: 'trouvailles-annee', group: 'decouvrir', icon: '🔦', title: 'Mes trouvailles de l’année', desc: 'Les ancêtres que tu as trouvés ou complétés cette année, mois par mois : de quoi raconter ta saison de recherches au repas de famille.', render: renderFinds});

    /* ═════════ 🎞️ 36. La rétrospective de l'année familiale ═════════ */
    C.yearSummary = (T, tr, y) => { const ev = tr.events.filter(e => e.y === y && ['BIRT', 'MARR', 'DEAT'].includes(e.tag)), out = {BIRT: {named: [], n: 0}, MARR: {named: [], n: 0}, DEAT: {named: [], n: 0}};
        ev.forEach(e => { const who = e.p ? [tr.byId.get(e.p)] : (() => { const f = tr.families.find(x => x.id === e.f); return f ? [f.a, f.b].filter(Boolean).map(id => tr.byId.get(id)) : []; })(); if (!who.length) return; const o = out[e.tag]; o.n++; if (who.every(H().safe)) o.named.push(T.and(who.map(p => T.name(p)))); });
        return out; };
    async function renderRetro(host, T) {
        L().injectCss(); const tr = await T.tree(), y0 = thisYear();
        const c = H().creation(host, T, {
            intro: i18n('L’année de la famille en une affiche : les naissances, les mariages et les départs notés dans l’arbre. Les vivants n’y sont que comptés, jamais nommés.'),
            controls: `<label>${esc(i18n('L’année'))}<input type="number" name="y" value="${y0}" min="1500" max="${y0}" style="width:6.5em"></label>`,
            draw: form => { const y = Number(form.elements.y.value) || y0, s = C.yearSummary(T, tr, y), touched = tr.people.filter(p => (p.touched || '').startsWith(String(y))).length, title = i18n('Notre année {y}', {y: String(y)});
                const box = (x, icon, label, o) => `<rect x="${x}" y="60" width="56" height="60" fill="#fff" stroke="#111" stroke-width="0.8"/><text x="${x + 28}" y="78" text-anchor="middle" font-size="12">${icon}</text><text x="${x + 28}" y="98" text-anchor="middle" font-size="14" font-weight="700">${o.n}</text><text x="${x + 28}" y="112" text-anchor="middle" font-size="4.5">${H().x(label)}</text>`;
                const lines = [...s.BIRT.named.map(n => `🎂 ${n}`), ...s.MARR.named.map(n => `💍 ${n}`), ...s.DEAT.named.map(n => `🕯️ ${n}`)];
                return {pages: [H().a4(`<rect width="210" height="46" fill="#1f4e9a"/><text x="105" y="30" text-anchor="middle" font-size="16" font-weight="700" fill="#fff">${H().x(title)}</text>${box(15, '🎂', i18n('naissances'), s.BIRT)}${box(77, '💍', i18n('mariages'), s.MARR)}${box(139, '🕯️', i18n('départs'), s.DEAT)}
                    <text x="105" y="140" text-anchor="middle" font-size="5">${H().x(i18n('{n} fiche(s) complétée(s) dans l’arbre cette année-là', {n: String(touched)}))}</text>${H().lines(20, 160, lines.slice(0, 22), 4.6, 1.5)}<text x="105" y="285" text-anchor="middle" font-size="3.5" fill="#555">${H().x(i18n('Tiré des fiches de l’arbre ; les vivants et les fiches confidentielles sont comptés sans être nommés.'))}</text>`)], title, name: H().slug(title)}; }});
        return c;
    }
    F.push({key: 'retrospective-annee', group: 'decouvrir', icon: '🎞️', title: 'La rétrospective de l’année familiale', desc: 'Une affiche de l’année : combien de naissances, de mariages et de départs, et combien de fiches complétées. Les vivants sont comptés, jamais nommés.', render: renderRetro});

    /* ═════════ 🌐 37. Les pays de la famille ═════════ */
    const NE_ALIAS = {'United States of America': 'US', 'Dem. Rep. Congo': 'CD', Congo: 'CG', 'Czechia': 'CZ', 'Bosnia and Herz.': 'BA', 'Central African Rep.': 'CF', 'Dominican Rep.': 'DO', 'Eq. Guinea': 'GQ', 'S. Sudan': 'SS', 'N. Cyprus': 'CY', 'Côte d\'Ivoire': 'CI', 'Macedonia': 'MK', 'North Macedonia': 'MK', 'Russia': 'RU', 'Vietnam': 'VN', 'Laos': 'LA', 'Syria': 'SY', 'Iran': 'IR', 'South Korea': 'KR', 'North Korea': 'KP', 'Moldova': 'MD', 'Bolivia': 'BO', 'Venezuela': 'VE', 'Tanzania': 'TZ', 'eSwatini': 'SZ', 'Brunei': 'BN', 'Taiwan': 'TW', 'Turkey': 'TR', 'W. Sahara': 'EH', 'Solomon Is.': 'SB', 'Fr. Polynesia': 'PF', 'Falkland Is.': 'FK', 'Faeroe Is.': 'FO', 'Vatican': 'VA', 'St. Pierre and Miquelon': 'PM', 'Palestine': 'PS', 'Cabo Verde': 'CV', 'Timor-Leste': 'TL'};
    let neCodes = null;
    /** le nom d'un pays de Natural Earth dans la langue choisie (Intl.DisplayNames, sinon le nom anglais) */
    C.countryName = n => { try { if (!neCodes) { neCodes = {}; const en = new Intl.DisplayNames(['en'], {type: 'region'}); for (let a = 65; a < 91; a++) for (let b = 65; b < 91; b++) { const c = String.fromCharCode(a, b); try { const nm = en.of(c); if (nm && nm !== c) neCodes[nm] = c; } catch (_) { /* code inconnu */ } } }
        const code = NE_ALIAS[n] || neCodes[n]; return code ? new Intl.DisplayNames([loc()], {type: 'region'}).of(code) : n; } catch (_) { return n; } };
    const inRing = (x, y, r) => { let ins = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const xi = r[i], yi = r[i + 1], xj = r[j], yj = r[j + 1]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) ins = !ins; } return ins; };
    const BOX = new WeakMap(); // le cadre de chaque contour (une île lointaine n'est pas suivie point par point)
    const boxOf = r => { let b = BOX.get(r); if (!b) { b = [Infinity, Infinity, -Infinity, -Infinity]; for (let i = 0; i < r.length; i += 2) { if (r[i] < b[0]) b[0] = r[i]; if (r[i + 1] < b[1]) b[1] = r[i + 1]; if (r[i] > b[2]) b[2] = r[i]; if (r[i + 1] > b[3]) b[3] = r[i + 1]; } BOX.set(r, b); } return b; };
    C.countryOf = (W, lat, lng) => { const x = Math.round(lng * 100), y = Math.round(lat * 100); for (const c of W.countries) { const [a, b, cc, d] = c.b; if (x < a || x > cc || y < b || y > d) continue; if (c.r.some(r => { const q = boxOf(r); return x >= q[0] && x <= q[2] && y >= q[1] && y <= q[3] && inRing(x, y, r); })) return c.n; } return null; };
    C.worldSvg = (W, hit) => { const X = v => H().r((v / 100 + 180) * 2), Y = v => H().r((90 - v / 100) * 2);
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 20 720 300" role="img" aria-label="${esc(i18n('Carte du monde'))}"><rect y="20" width="720" height="300" fill="#eef4fb"/>${W.countries.map(c => `<path d="${c.r.map(r => { let s = ''; for (let i = 0; i < r.length; i += 2) s += `${i ? 'L' : 'M'}${X(r[i])},${Y(r[i + 1])}`; return s + 'Z'; }).join('')}" fill="${hit.has(c.n) ? '#2a7de1' : '#dcd6c8'}" stroke="#fff" stroke-width="0.3"/>`).join('')}</svg>`; };
    async function renderCountries(host, T) {
        L().injectCss(); const tr = await T.tree(), W = await L().data('ne-monde-50m.json.gz');
        if (!W) { host.innerHTML = T.empty(i18n('La carte du monde n’est pas installée.'), {icon: '🌐'}); return; }
        const by = new Map(); tr.events.forEach(e => { if (!e.place || !e.p) return; const p = tr.byId.get(e.p), pl = tr.places[e.place]; if (!H().safe(p) || !pl || pl.lat == null) return; const c = C.countryOf(W, pl.lat, pl.lng); if (!c) return; if (!by.has(c)) by.set(c, {people: new Set(), places: new Set(), first: e.y || 9999}); const o = by.get(c); o.people.add(p); o.places.add(pl.name); if (e.y && e.y < o.first) o.first = e.y; });
        const list = [...by].sort((a, b) => b[1].people.size - a[1].people.size);
        host.innerHTML = list.length ? `<p class="h-l21-note">${esc(i18n('Les pays d’aujourd’hui où la famille a vécu, d’après les lieux des fiches des ancêtres (avec latitude et longitude). Les frontières sont celles d’aujourd’hui.'))}</p>
            <div class="h-l21t-svgbox" data-world>${C.worldSvg(W, new Set(by.keys()))}</div><p class="h-l21t-q">${esc(i18n('{n} pays', {n: String(list.length)}))}</p>
            <ul class="h-l21-list" data-countries>${list.map(([c, o]) => `<li><b>${esc(C.countryName(c))}</b> · ${esc(i18n('{n} personne(s), depuis {y}', {n: String(o.people.size), y: String(o.first === 9999 ? '?' : o.first)}))} · <small>${esc([...o.places].slice(0, 4).join(', '))}</small></li>`).join('')}</ul>
            <p class="h-l21-note">${H().src('https://www.naturalearthdata.com/about/terms-of-use/', i18n('Carte du monde : Natural Earth (domaine public)'))}</p>` : T.empty(i18n('Il faut des lieux avec latitude et longitude dans les fiches des ancêtres.'), {icon: '🌐'});
        T.actions(host, {print: list.length ? {attrs: 'data-l21-print', run: () => T.printNode(i18n('Les pays de la famille'), host, '.h-l21-src{display:none}[data-world] svg{width:100%;height:auto}')} : null});
    }
    F.push({key: 'pays-famille', group: 'decouvrir', icon: '🌐', title: 'Les pays de la famille', desc: 'Sur la carte du monde, tous les pays où la famille a vécu, combien de personnes et depuis quand : la France, et parfois bien plus loin.', render: renderCountries});
    ext.tresorRelated['pays-famille'] = [[i18n('🌍 Le tour du monde des ancêtres'), () => ext.tresors.open('tour-du-monde')]];
})();
