/* LCNDA — 🧭 « Chercher dans les archives en ligne, pas à pas » : le tuto, suite de « 🗂 Les séries, c'est quoi ? »
 * (heritage-series-archives.js). Chargé à la demande avec « 📚 Regarde là » (LCNDA_LAZY, groupe « regardeLa »).
 *   Huit étapes (quoi, où, le site, la cote, le registre, feuilleter, la source, pas en ligne), toutes les lettres, les deux pièges, un
 *   petit exercice, les mots, les sources. Chaque explication porte le numéro de sa source (app-cotes-core.js : SOURCES), avec son lien ↗.
 *   Rien n'est écrit ici qui ne soit dans une de ces sources ou dans la liste officielle ; ce qui n'est pas sûr porte « ? à vérifier ».
 *   À ton goût : étapes cachées ou déplacées, les tiennes en plus, taille du texte, ta note pour un numéro dans un département,
 *   tes vraies cotes comme exemples, impression (une page ou tout le tuto). Gardé avec les réglages de « Regarde là » (tuto).
 *   LCNDA_EXT.regardeTuto = {open({at, cote, dep})}. Maquette validée : docs/design/archives-qui-parlent.html (#tuto). */
(function () {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {}, RL = ext.regardeLa, RU = ext.regardeUi, M = window.LCNDA_INVENTAIRES, C = window.LCNDA_COTES;
    if (!RL || !RU || !C) return;
    const A = () => window.LCNDA_APP || {}, UI = () => window.LCNDA_UI || {}, I = () => window.LCNDA_I18N;
    const T = (s, v) => (I() ? I().t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const LANG = () => I()?.lang || 'fr', plural = (n, a, b) => A().plural(n, a, b), CE = new Date().getFullYear();
    const cut = (t, n) => (t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t), cap = t => t[0].toUpperCase() + t.slice(1);
    const ref = (...l) => RU.marks(l, true);

    /* ═════════ les textes fixes (ceux de la maquette validée) ═════════ */
    /** l'acte cherché : [nom, délai en ans, année → [le registre, la série, sources], l'acte de « Regarde là »] */
    const FIND = {
        naissance: ['Une naissance', 75, a => (a < 1793 ? ['le registre des baptêmes de la paroisse', 'E, E dépôt ou GG', [2, 3, 9]] : ['le registre des naissances', 'E, et E dépôt pour l’exemplaire de la commune', [2, 9]]), 'birth'],
        mariage: ['Un mariage', 75, a => (a < 1793 ? ['le registre des mariages de la paroisse', 'E, E dépôt ou GG', [2, 3, 9]] : ['le registre des mariages', 'E, et E dépôt pour l’exemplaire de la commune', [2, 9]]), 'marriage'],
        deces: ['Un décès', 0, a => (a < 1793 ? ['le registre des sépultures de la paroisse', 'E, E dépôt ou GG', [2, 3, 9]] : a > 1969 ? ['l’acte à la mairie ; la date et le lieu sont dans le fichier des décès de l’Insee', 'rien à chercher en archives', [9]] : ['le registre des décès', 'E, et E dépôt pour l’exemplaire de la commune', [2, 9]]), 'death'],
        notaire: ['Un contrat, un testament, une vente', 75, () => ['les minutes du notaire, c’est-à-dire les actes gardés chez lui', 'E, avec un numéro qui change selon le département', [2, 6]], 'contract'],
        succession: ['Ce qu’il a laissé', 50, a => (a < 1791 ? ['le contrôle des actes et le centième denier', 'C, le plus souvent 2 C', [2, 6]] : ['les tables des décès et les déclarations de succession, au bureau de l’enregistrement', '3 Q, le plus souvent', [2, 6]]), 'succession'],
        recensement: ['Qui vit dans la maison', 75, a => (a < 1836 ? ['les listes d’habitants : rares, à demander à la commune', 'F dans une commune, L ou 6 M au département', [3, 6]] : ['la liste du recensement de la commune', '6 M, le plus souvent ; 1 F dans une commune', [3, 6]]), 'census'],
        soldat: ['Un soldat', 50, a => (a < 1800 ? ['les papiers de l’armée, au Service historique de la Défense', 'classement propre à l’armée', [4, 9]] : ['la liste du tirage au sort, puis le registre matricule', '1 R, le plus souvent', [6]]), 'military'],
        terre: ['Une terre, une maison', 0, a => (a < 1808 ? ['les actes de notaires et les papiers des seigneurs', 'E, et B pour les procès', [2]] : ['le cadastre, puis les hypothèques', '3 P et 4 Q, le plus souvent', [2, 6]]), 'land'],
        tutelle: ['Des orphelins, une dispute', 100, a => (a < 1790 ? ['les papiers du tribunal local', 'B', [2]] : ['les actes du juge de paix : tutelle, conseil de famille, scellés', '4 U, le plus souvent', [5, 6]]), 'guardian'],
        enfant: ['Un enfant trouvé, un malade', 25, () => ['les registres de l’hôpital et des enfants assistés', 'X, ou H dépôt pour les papiers de l’hôpital lui-même', [1, 2, 6]], 'hospital']};
    const SERVICES = [['Archives départementales', 'Paroisses, état civil, notaires, recensements, impôts, justice, tirage au sort.', [2]], ['Mairie, archives de la commune', 'L’exemplaire de la commune, les délibérations, les listes d’habitants. Une petite commune (moins de 2 000 habitants) dépose en principe ses vieux registres au département.', [3]],
        ['Archives nationales', 'Les 122 études de notaires de Paris, les dispenses de mariage (BB/15), les papiers des ministères.', [8, 9]], ['Service historique de la Défense', 'Les dossiers de soldats. Au 90e anniversaire de la naissance, ils partent au département où le soldat a été recruté.', [9]],
        ['Archives nationales d’outre-mer, Aix-en-Provence', 'Les anciennes colonies.', [9]], ['Archives nationales du monde du travail, Roubaix', 'Entreprises, syndicats, associations du travail.', [9]], ['Fichier des décès de l’Insee', 'Les décès depuis 1970, liste incomplète.', [9]]];
    const EXAMPLES = ['4 E 3 12', '2 C 145', '3 Q 2 57', '6 M 214', '1 R 1188', 'E dépôt 562', '5 Mi 33', '1412 W 8', 'GG 12', 'MC/ET/XII/340', 'BB/15/214', '1 J 57'];
    const OPEN_AT = {naissance: [75, 'Naissance ou mariage : 75 ans après l’acte', 'Naissance ou mariage'], deces: [0, 'Décès : tout de suite', 'Décès'], notaire: [75, 'Acte de notaire : 75 ans', 'Acte de notaire'], recensement: [75, 'Recensement : 75 ans', 'Recensement'], militaire: [50, 'Dossier qui touche à la vie privée, papiers de l’armée : 50 ans', 'Armée, vie privée'], medical: [25, 'Dossier médical : 25 ans après le décès (120 ans après la naissance si on ne connaît pas le décès)', 'Dossier médical (année du décès)'], mineur: [100, 'Procès avec un mineur : 100 ans', 'Procès avec un mineur']};
    const QUIZ = [['Tu lis « GG 12 ». Où est ce papier ?', ['Aux archives d’une commune', 'Aux Archives départementales', 'Aux Archives nationales'], 0, 'Deux lettres pareilles : la commune, avant 1790. GG, ce sont les paroisses.', [3]],
        ['« 1412 W 8 » : un papier de quelle époque ?', ['Du Moyen Âge', 'De la Révolution', 'D’après 1940'], 2, 'W : les papiers récents, rangés par ordre d’arrivée.', [2]], ['« 5 Mi 33 », c’est :', ['Une carte postale', 'La photo d’un registre', 'Un acte de notaire'], 1, 'Mi : microfilm. L’original a sa propre cote, ailleurs.', [2]],
        ['« 3 E » veut dire « notaires » :', ['Partout en France', 'Dans beaucoup de départements, pas dans tous', 'Seulement à Paris'], 1, 'Regarde le tableau plus haut : ailleurs, c’est l’état civil.', [6]], ['La vue 84 à l’écran, c’est :', ['La page 84 du registre', 'Une photo, qui montre souvent deux pages', 'L’acte numéro 84'], 1, 'La vue compte les photos. Le folio est écrit à la main sur la feuille.', []]];
    const WORDS = [['Série', 'les papiers d’un même sujet, sous une lettre.', [1]], ['Sous-série', 'un groupe dans la série, avec un numéro devant : 3 Q.', [1]], ['Fonds', 'tous les papiers venus du même endroit : un notaire, un tribunal, une famille.', [1]], ['Article', 'ce qu’on t’apporte sur la table : un registre, un carton ou une liasse.', [1]], ['Liasse', 'un paquet de papiers attachés ensemble (mot courant).', []],
        [SENS('Inventaire', 'finding-aid'), 'la liste des articles d’un fonds, avec leurs cotes.', [6]], ['E dépôt', 'les archives d’une commune, gardées par le département.', [2]], ['Versement', 'un envoi de papiers récents par une administration : série W.', [2]], ['Minute', 'l’original d’un acte, gardé par le notaire (mot courant).', []], ['Répertoire', 'la liste des actes d’un notaire, dans l’ordre des dates. Son double va au greffe : souvent 8 U.', [5, 6]], ['Table décennale', 'dix ans d’actes dans l’ordre alphabétique.', [15]], ['Greffe', 'le secrétariat du tribunal ; il gardait le second exemplaire.', [11]]];
    const TWO = ['D', 'E', 'F', 'G', 'H', 'L', 'P', 'Q', 'R', 'S'], NUMBERS = ['1 E', '2 E', '3 E', '4 E', '5 E', '1 M', '6 M', '1 Q', '3 Q', '4 Q', '1 R', '4 U', '1 J'], CITED = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 15];
    const SERVS = {dep: ['Archives départementales', 'Archives départementales, {x}'], com: ['Archives d’une commune', 'Archives de la commune de {x}'], an: ['Archives nationales', 'Archives nationales'], mairie: ['Mairie', 'Mairie de {x}']};
    const OUS = [['', 'Je ne sais pas'], ['dep', 'Un département'], ['com', 'Une commune'], ['hop', 'Un hôpital'], ['an', 'Archives nationales']];
    /** les étapes : [clé, pictogramme, mot court, titre, à quoi elle sert] */
    const STEPS = [['quoi', '🎯', 'Quoi', 'Qu’est-ce que je cherche ?', 'Un seul acte à la fois. Choisis-le et fais glisser l’année : le registre et la série changent.'], ['ou', '🏛', 'Où', 'Quel service le garde ?', 'Le plus souvent, les Archives du département. Voici les autres portes.'],
        ['site', '💻', 'Le site', 'Ouvrir le bon site', 'Chaque département a le sien, et aucun n’a le même menu. Voici les mots à repérer.'], ['cote', '🏷', 'La cote', 'Lire la cote', 'La cote est l’adresse d’un papier. Écris-en une : l’app l’explique morceau par morceau.'], ['registre', '📖', 'Le registre', 'Choisir le bon registre', 'Cinq réflexes avant de tourner les pages.'],
        ['feuilleter', '📄', 'Feuilleter', 'Feuilleter sans se perdre', 'La vue est la photo à l’écran. Le folio est écrit à la main sur la feuille. Ouvre au milieu, puis coupe en deux : essaie.'], ['source', '✍️', 'La source', 'Noter la source', 'Dans dix ans, quelqu’un doit retrouver la page. Remplis une fois : l’app écrit la référence.'], ['hors', '📮', 'Pas en ligne', 'Ce n’est pas en ligne', 'C’est fréquent, surtout pour les notaires. Rien n’est perdu.']];
    const TAIL = [['lettres', '🔤', 'Les lettres'], ['pieges', '⚠', 'Les pièges'], ['exercice', '✅', 'À toi'], ['mots', '📖', 'Les mots'], ['sources', '📎', 'Les sources']];

    /* ═════════ ce qui est retenu (étapes faites, notes, étapes à soi…) ═════════ */
    const START = () => ({faits: [], moi: {}, hide: [], order: [], mine: [], size: 15, simple: 0, dep: ''}), mem = () => ({...START(), ...RL.settings().tuto});
    const keep = patch => { const z = START(), o = {}; for (const [k, v] of Object.entries({...mem(), ...patch})) if (JSON.stringify(v) !== JSON.stringify(z[k])) o[k] = v; RL.save({tuto: o}); };
    /** toutes les étapes, les siennes comprises, dans l'ordre choisi */
    const allSteps = () => { const t = mem(), l = [...STEPS, ...t.mine.map(x => [x.id, '★', x.t, x.t, '', x.x])], at = k => { const i = t.order.indexOf(k); return i < 0 ? 100 + l.findIndex(s => s[0] === k) : i; }; return [...l].sort((a, b) => at(a[0]) - at(b[0])); };

    /* ═════════ le registre d'essai : 184 vues, une date à trouver ═════════ */
    const VIEWS = 184, J0 = Date.UTC(1830, 0, 1), J1 = Date.UTC(1832, 11, 31), GOAL = Date.UTC(1831, 9, 14);
    const dateOf = v => new Date(J0 + (J1 - J0) * (v - 1) / (VIEWS - 1)), say = d => (LANG() === 'fr' ? `${d.getUTCDate() === 1 ? '1er' : d.getUTCDate()} ${d.toLocaleDateString('fr-FR', {month: 'long', timeZone: 'UTC'})} ${d.getUTCFullYear()}` : d.toLocaleDateString(LANG(), {day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'}));
    const GOALV = (() => { let m = 1; for (let v = 1; v <= VIEWS; v++) if (+dateOf(v) <= GOAL) m = v; return m; })();
    /** couper en deux : {a, b, v, n} et le sens choisi → l'état suivant, ou le même avec un mot si c'est l'autre côté */
    function jump(F, way) { const right = GOALV > F.v ? 1 : -1; if (way !== right) return {...F, wrong: right}; const a = way > 0 ? F.v + 1 : F.a, b = way < 0 ? F.v - 1 : F.b; return {a, b, v: Math.floor((a + b) / 2), n: F.n + 1, wrong: 0}; }

    /* ═════════ la fenêtre ═════════ */
    const lead = (title, body, tag = '', cls = '') => `<div class="rla-lead${cls ? ' is-' + cls : ''}"><div><b>${title}</b>${tag ? `<span>${tag}</span>` : ''}</div><p>${body}</p></div>`;
    const field = (k, label, type = 'text', x = '') => `<label>${esc(T(label))}<input type="${type}" data-tu="${k}" autocomplete="off"${x}></label>`;
    const select = (k, label, opts, cls = '') => `<label${cls}>${esc(T(label))}<select data-tu="${k}">${opts.map(([v, l]) => `<option value="${esc(v)}">${esc(T(l))}</option>`).join('')}</select></label>`;
    function open(o = {}) {
        if (!ext.openDialog) return null;
        const d = ext.openDialog({eyebrow: RU.caps('🏛 Archives'), title: T('🧭 Chercher dans les archives en ligne, pas à pas'), wide: true, submitLabel: T('Fermer'), onSubmit: () => true, body: '<div class="rla-tuto rla-host"></div>'});
        d.classList.add('rla-dialog'); const host = d.querySelector('.rla-tuto'); draw(host, {act: 'naissance', an: 1831, dec: o.cote || '4 E 3 12', ou: '', let: 'dep', num: '3 E', dep: o.dep || mem().dep || '', sv: 'dep', sq: '', sc: '', sn: '', sl: '', sa: '', sx: '', so: '', da: 'naissance', dy: 1950});
        RU.load().then(async () => { if (!host.isConnected) return; fillDeps(host); await RU.counts(); if (host.isConnected) refresh(host); }).catch(e => { if (host.isConnected) { host._tu.no = e?.message || T('Ça n’a pas marché. Essaie encore.'); numero(host); } });
        mineCotes(host); if (o.at) setTimeout(() => goTo(host, o.at, false), 60); return d;
    }
    /** fait défiler l'intérieur de la fenêtre, jamais la fenêtre elle-même (scrollIntoView ferait glisser les deux, et l'en-tête cacherait le titre) : `el` juste sous l'en-tête, ou au milieu */
    function reach(host, el, smooth = true, mid = false) {
        const head = host.closest('dialog')?.querySelector('.modal-head'), calm = !smooth || matchMedia('(prefers-reduced-motion: reduce)').matches;
        let box = host; while (box && !(/auto|scroll/.test(getComputedStyle(box).overflowY) && box.scrollHeight > box.clientHeight + 1)) box = box.parentElement; if (!box) return;
        const r = el.getBoundingClientRect(), b = box.getBoundingClientRect(), top = Math.max(head?.getBoundingClientRect().bottom || 0, b.top);
        box.scrollTo({top: box.scrollTop + r.top - top - (mid ? Math.max(12, (b.bottom - top - r.height) / 2) : 12), behavior: calm ? 'auto' : 'smooth'});
    }
    const goTo = (host, k, smooth = true) => { const el = host.querySelector(`[data-tu-sec="${k}"]`); if (el) { reach(host, el, smooth); el.focus({preventScroll: true}); } };

    const BODY = {
        quoi: () => `<div class="rla-duo"><div class="rla-f">${select('act', 'Je cherche', Object.entries(FIND).map(([k, v]) => [k, v[0]]), ' class="rla-w"')}<label class="rla-w"><span>${esc(T('Vers', {ctx: 'around'}))} <b data-tu-out="an"></b></span><input type="range" min="1600" max="2000" data-tu="an"></label></div><div data-tu-out="un" aria-live="polite"></div></div>`,
        ou: () => `<div class="rla-tb"><table><thead><tr><th scope="col">${esc(T('Service'))}</th><th scope="col">${esc(T('On y trouve'))}</th></tr></thead><tbody>${SERVICES.map(([a, b, r]) => `<tr><td><b>${esc(T(a))}</b></td><td>${esc(T(b))}${ref(...r)}</td></tr>`).join('')}</tbody></table></div>`,
        site: () => `<div class="rla-duo"><div><h4>${esc(T('Les mots du menu, souvent'))}</h4><ul>${['« Archives en ligne », « Archives numérisées », « Recherche ».', '« Registres paroissiaux et d’état civil ».', '« Tables décennales » : commence par là.', '« Recensements », « Registres matricules », « Cadastre », « Notaires ».'].map(x => `<li>${esc(T(x))}</li>`).join('')}</ul></div>
            <div><h4>${esc(T('L’app t’y emmène'))}</h4><ul>${['« 🏛 Actes en ligne aux archives » dit jusqu’à quelle année c’est en ligne, et à qui écrire sinon.', '« 🌍 Où chercher ? » ouvre le site du département de ton ancêtre.', '« 📚 Regarde là » donne la cote à taper dans le site.'].map(x => `<li>${esc(T(x))}</li>`).join('')}</ul>
            <div class="rla-bt"><button type="button" class="button small secondary" data-tu-go="dispo">${esc(T('🏛 Actes en ligne aux archives'))}</button><button type="button" class="button small secondary" data-tu-go="ouc">${esc(T('🌍 Où chercher ?'))}</button><button type="button" class="button small secondary" data-tu-go="liste">📚 ${esc(T('Chercher dans les inventaires'))}</button></div></div></div>`,
        cote: () => `<div class="rla-duo"><div><div class="rla-f"><label class="rla-w">${esc(T('La cote'))}<input type="text" data-tu="dec" maxlength="200" autocomplete="off" data-i18n-off></label>${select('ou', 'Où l’as-tu lue ?', OUS)}<label>${esc(T('Département'))}<select data-tu="dep" data-tu-deps></select></label></div>
            <div class="rla-bt rla-ex" data-tu-out="ex"></div><h4>${esc(T('Comment on fabrique une cote'))}</h4><p>${esc(T('La règle date de 1841 : un numéro pour le groupe, une lettre pour le sujet, un numéro pour le registre. L’exemple du ministre : « 2 C (24) », le vingt-quatrième article du deuxième groupe de la série C.'))}${ref(1)} ${esc(T('On l’écrit aujourd’hui « 2 C 24 ».'))}</p>
            ${RL.RO() ? '' : `<div class="rla-f"><label class="rla-w">${esc(T('Ce numéro veut dire autre chose chez toi ?'))}<input type="text" data-tu-note maxlength="300" placeholder="${esc(T('Ici, 4 E = les notaires'))}"></label></div><button type="button" class="button small secondary" data-tu-b="note">✎ ${esc(T('Garder ma note'))}</button>`}</div><div data-tu-out="cote" aria-live="polite"></div></div>`,
        registre: () => `<ul class="rla-big"><li><b>${esc(T('La table d’abord.'))}</b> ${esc(T('Depuis la loi du 20 septembre 1792, chaque registre finit par une table alphabétique, et tous les dix ans on en fait une seule : la table décennale.'))}${ref(15)}</li><li><b>${esc(T('Deux exemplaires.'))}</b> ${esc(T('Un reste à la commune, l’autre part au district, plus tard au greffe du tribunal, puis aux archives du département.'))}${ref(15, 11)} ${esc(T('Page arrachée, encre effacée : ouvre l’autre.'))}</li>
            <li><b>${esc(T('« Collection communale », « collection départementale » ou « du greffe »'))}</b> : ${esc(T('ce sont ces deux exemplaires, chacun avec sa cote. En Haute-Marne, par exemple : E dépôt et 1 E.'))}${ref(6)}</li><li><b>${esc(T('Un mariage ?'))}</b> ${esc(T('Le greffe gardait aussi les papiers des époux : actes de naissance, consentements.'))}${ref(11)}</li><li><b>${esc(T('Rien à la bonne date ?'))}</b> ${esc(T('Regarde un an avant et un an après, puis la commune voisine.'))}</li></ul>`,
        feuilleter: () => `<div class="rla-duo"><div data-tu-out="six"></div><div><h4>${esc(T('Pourquoi ça va vite'))}</h4><p>${esc(T('184 vues, une date à trouver. En coupant en deux à chaque fois, 8 sauts suffisent toujours, au lieu de tout lire.'))}</p><h4>${esc(T('Trois mots'))}</h4><ul>${[['Vue', 'une photo, souvent deux pages.'], ['Folio', 'une feuille, avec une face (recto) et un dos (verso).'], ['Page', 'un seul côté.']].map(([a, b]) => `<li><b>${esc(T(a))}</b> : ${esc(T(b))}</li>`).join('')}</ul><p class="muted">${esc(T('Note toujours lequel tu donnes : la vue 84 et le folio 84 sont rarement au même endroit.'))}</p></div></div>`,
        source: () => `<div class="rla-duo"><div class="rla-f">${select('sv', 'Service', Object.entries(SERVS).map(([k, v]) => [k, v[0]]))}${field('sq', 'Lequel', 'text', ` placeholder="${esc(T('Haute-Marne'))}"`)}${field('sc', 'Cote', 'text', ' placeholder="1 E 12"')}${field('sn', 'Quel registre', 'text', ` placeholder="${esc(T('registre des naissances'))}"`)}${field('sl', 'Commune')}${field('sa', 'Années', 'text', ' placeholder="1806"')}${field('sx', 'Vue', 'text', ' placeholder="84"')}${field('so', 'Acte ou folio', 'text', ` placeholder="${esc(T('acte n° 17'))}"`)}</div>
            <div><div class="rla-phr"><small>${esc(T('Ta source'))}</small><p data-tu-out="sept" data-i18n-off></p></div><p class="muted" data-tu-out="septm" role="status"></p><div class="rla-bt"><button type="button" class="button small" data-tu-b="copy">⧉ ${esc(T('Copier'))}</button></div><p>${esc(T('Colle-la dans la source de l’acte, sur sa fiche. Tu n’as rien trouvé ? « 🚫 Recherches sans résultat », dans une enquête, garde la même ligne, pour ne pas relire deux fois.'))}</p></div></div>`,
        hors: () => `<div class="rla-duo"><ul class="rla-big"><li><b>${esc(T('L’inventaire'))}</b> ${esc(T('donne la cote. Cherche-le sur FranceArchives ou dans « 📚 Regarde là ».'))}</li><li><b>${esc(T('La salle de lecture'))}</b> : ${esc(T('viens avec tes cotes, « 🗄 Préparer une visite » les range.'))}</li><li><b>${esc(T('Le courrier'))}</b> : ${esc(T('une seule demande, avec les noms, la date et la cote. « 📮 Actes à demander » écrit la lettre.'))} <button type="button" class="link-button" data-tu-go="courriers">${esc(T('Ouvrir'))}</button></li><li><b>${esc(T('L’entraide'))}</b> : ${esc(T('un lecteur sur place prend parfois la photo pour toi.'))}</li></ul>
            <div><h4>${esc(T('Est-ce déjà ouvert à tous ?'))}</h4><div class="rla-f">${select('da', 'Quel papier ?', Object.entries(OPEN_AT).map(([k, v]) => [k, v[2]]), ' class="rla-w"')}${field('dy', 'Année', 'number', ` min="1700" max="${CE}" inputmode="numeric"`)}</div><div data-tu-out="huit" aria-live="polite"></div></div></div>`};

    function draw(host, g) {
        const t = mem(), steps = allSteps().filter(s => !t.hide.includes(s[0])), F = host._tu?.F || {a: 1, b: VIEWS, v: 1, n: 0, wrong: 0}, Z = host._tu?.Z || QUIZ.map(() => -1); host._tu = {g, F, Z, ex: host._tu?.ex || [], no: host._tu?.no || ''}; host.style.setProperty('--rla-size', t.size + 'px');
        host._rla = {person: 0, act: '', open: new Map(), rows: new Map(), draw: () => {}};
        const sec = (k, title, body, i = 0) => `<section class="rla-sec" data-tu-sec="${esc(k)}" tabindex="-1"><h3>${i ? `<span class="rla-n">${i}</span>` : ''}<span>${title}</span></h3>${body}</section>`;
        host.innerHTML = `<p>${esc(T('Huit étapes, de « je ne sais pas où aller » à « ma source est notée ». Chaque explication porte un petit numéro : c’est sa source, en bas, avec son lien.'))} <b data-tu-out="faits" role="status"></b></p>
            <p class="rla-know"><b>${esc(T('À savoir d’abord.'))}</b> ${esc(T('Dans les départements, les lettres sont les mêmes partout. Les numéros, eux, changent de l’un à l’autre. L’app dit toujours « ✓ règle commune », « ≈ le plus souvent » ou « ↔ change selon l’endroit ».'))}</p>
            <nav class="rla-som" aria-label="${esc(T('Les étapes'))}">${steps.map((s, i) => `<button type="button" class="button small secondary" data-tu-to="${esc(s[0])}">${i + 1}. ${esc(s[5] !== undefined ? s[2] : T(s[2]))}</button>`).join('')}${TAIL.map(s => `<button type="button" class="button small secondary" data-tu-to="${s[0]}">${s[1]} ${esc(T(s[2], {ctx: 'alphabet'}))}</button>`).join('')}</nav>
            ${steps.map((s, i) => sec(s[0], `${s[1]} ${esc(s[5] !== undefined ? s[3] : T(s[3]))}`, `${s[4] ? `<p>${esc(T(s[4]))}</p>` : ''}${s[5] !== undefined ? `<p class="rla-own" data-i18n-off>${esc(s[5])}</p>` : BODY[s[0]]()}<label class="rla-fait"><input type="checkbox" data-tu-fait="${esc(s[0])}"${t.faits.includes(s[0]) ? ' checked' : ''}> ${esc(T('C’est fait'))}</label>`, i + 1)).join('')}
            ${sec('lettres', `🔤 ${esc(T('Toutes les lettres'))}`, `<p>${esc(T('Choisis le service. Pour un département, l’app ajoute ce qu’elle lit dans la liste officielle.'))}</p><div class="rla-f">${select('let', 'Service', [['dep', 'Archives départementales'], ['com', 'Archives d’une commune'], ['hop', 'Archives d’un hôpital'], ['an', 'Archives nationales']])}<label data-tu-ld>${esc(T('Mon département'))}<select data-tu="dep" data-tu-deps></select></label></div>
                <label class="ui-toggle"><input type="checkbox" data-tu="simple"><i></i><span>${esc(T('Seulement les plus utiles en généalogie'))}</span></label><div class="rla-lett" data-tu-out="lettres"></div><p class="rla-bt"><button type="button" class="button small" data-tu-b="aide">⧉ ${esc(T('Copier l’aide-mémoire'))}</button><button type="button" class="button small secondary" data-tu-b="print">🖨 ${esc(T('Imprimer'))}</button></p>`)}
            ${sec('pieges', `⚠ ${esc(T('Les deux pièges'))}`, `<h4>1. ${esc(T('La même lettre, deux sens'))}</h4><p>${esc(T('La cote ne dit pas toujours quel service l’a écrite. Regarde-le avant de conclure.'))}${ref(2, 3)}</p><div class="rla-tb"><table><thead><tr><th scope="col">${esc(T('Lettre', {ctx: 'alphabet'}))}</th><th scope="col">${esc(T('Dans une commune'))}</th><th scope="col">${esc(T('Dans un département'))}</th></tr></thead><tbody>${TWO.map(k => `<tr><td><b>${k}</b></td><td>${esc(T(C.COM[k][0]))}</td><td>${esc(T(C.DEP[k][0]))}</td></tr>`).join('')}</tbody></table></div>
                <h4>2. ${esc(T('Le même numéro, un autre département'))}</h4><div class="rla-f"><label>${esc(T('Quel numéro ?'))}<select data-tu="num">${NUMBERS.map(k => `<option>${k}</option>`).join('')}</select></label></div><div data-tu-out="numero" aria-live="polite"></div>`)}
            ${sec('exercice', `✅ ${esc(T('À toi'))} <small data-tu-out="quizn" role="status"></small>`, '<div data-tu-out="quiz"></div>')}
            ${sec('mots', `📖 ${esc(T('Les mots'))}`, `<div class="rla-gloss">${WORDS.map(([a, b, r]) => `<p><b>${esc(T(a))}</b> : ${esc(T(b))}${ref(...r)}</p>`).join('')}</div>`)}
            <details class="rla-adv" data-tu-gout><summary>🎨 ${esc(T('À ton goût'))}</summary><div data-tu-out="gout"></div></details>
            ${sec('sources', `📎 ${esc(T('Les sources'))}`, `<p>${esc(T('Livres et lois du domaine public, pages sous licence libre, listes officielles ouvertes. La page des Archives nationales est seulement citée. Ce que je n’ai pas pu vérifier n’est pas écrit, ou porte « ? à vérifier ».'))}</p><ul class="rla-src">${CITED.map(RU.srcLine).join('')}</ul>`)}`;
        fillDeps(host); refresh(host); if (!host._on) { host._on = 1; listen(host); }
    }
    const out = (host, k) => host.querySelector(`[data-tu-out="${k}"]`);
    function fillDeps(host) { const X = RU.X, g = host._tu.g; host.querySelectorAll('[data-tu-deps]').forEach(s => { s.innerHTML = X ? RU.depOptions(g.dep, 'Je ne sais pas') : `<option value="">${esc(T('Je ne sais pas'))}</option>`; s.value = g.dep; if (s.value !== g.dep) s.value = ''; }); }
    function values(host) { const g = host._tu.g; host.querySelectorAll('[data-tu]').forEach(e => { const k = e.dataset.tu; if (k === 'simple') e.checked = !!mem().simple; else if (e.value !== String(g[k] ?? '')) e.value = g[k] ?? ''; }); }
    function refresh(host) { values(host); const p = {un, cote, ex, six, sept, huit, lettres, numero, quiz, faits, gout}; for (const k in p) p[k](host); }

    /* ═════════ les parties vivantes ═════════ */
    function un(host) {
        const h = out(host, 'un'), g = host._tu.g; if (!h) return; out(host, 'an').textContent = g.an;
        const [, wait, f, act] = FIND[g.act], a = Number(g.an), [what, ser, src] = f(a), sick = g.act === 'enfant', o = a + (sick ? 120 : wait) + 1, ok = !wait || o <= CE, // (un malade : l'année choisie est celle du registre, pas celle de son décès ; sûr seulement passé 120 ans)
            civil = ['naissance', 'mariage', 'deces'].includes(g.act) && a >= 1793;
        const why = wait ? T(g.act === 'tutelle' ? 'La loi demande {n} ans quand un enfant mineur est nommé.' : sick ? 'La loi demande {n} ans après le décès pour un dossier médical.' : 'La loi demande {n} ans.', {n: wait}) + (sick ? ' ' + T('Si on ne connaît pas le décès : 120 ans après la naissance.') : '') : T('Pas d’attente pour ce papier.');
        h.innerHTML = lead(esc(T('Le bon registre')), `${esc(cap(T(what)))}.${ref(...src)}`, `✓ ${a}`, 'ok') + lead(esc(T('La série')), `${esc(T(ser))}.`, esc(T('≈ le plus souvent')), 'often')
            + lead(esc(ok ? T('Ouvert à tous') : sick ? T('Selon l’année du décès') : T('Pas avant {y}', {y: o})), `${esc(why)}${ref(10)}${ok ? (civil && a > 1910 ? ` ${esc(T('En ligne, les registres s’arrêtent souvent vers 1910 ou 1920 : après, écris à la mairie.'))}${ref(9)}` : '') : g.act === 'naissance' || g.act === 'mariage' ? ' ' + esc(T('Une personne de la famille proche peut l’avoir avant, à la mairie.')) : ''}`, ok ? `✓ ${esc(T('oui'))}` : sick ? esc(T('? à vérifier')) : `🔒 ${esc(T('fermé'))}`, ok ? 'ok' : 'no')
            + (act ? `<p class="rla-bt"><button type="button" class="button small" data-tu-b="vers">📚 ${esc(T('Regarde là, pour cet acte'))}</button></p>` : '');
    }
    function cote(host) { const h = out(host, 'cote'), g = host._tu.g; if (h) h.innerHTML = RU.deco(String(g.dec), {ou: g.ou, dep: g.dep, tuto: 1}); }
    function ex(host) { const h = out(host, 'ex'); if (!h) return; const mine = host._tu.ex; h.innerHTML = `${mine.length ? `<span class="rla-lab">${esc(T('Les tiennes'))}</span>${mine.map(x => `<button type="button" class="button small secondary" data-tu-ex="${esc(x)}" data-i18n-off>${esc(x)}</button>`).join('')}<span class="rla-lab">${esc(T('Des exemples'))}</span>` : ''}${EXAMPLES.map(x => `<button type="button" class="button small secondary" data-tu-ex="${x}" data-i18n-off>${x}</button>`).join('')}`; }
    /** tes vraies cotes comme exemples : celles de tes pistes et de « 🏷 Cotes » */
    async function mineCotes(host) {
        const l = new Set(); try { const r = await A().api('rla_list', {all: 1}); ((r?.result || r)?.rows || []).forEach(x => { const c = String(x.cote || '').split(';')[0].trim(); if (c && c.length < 40) l.add(c); }); } catch (_) {}
        if (l.size < 6 && !RL.RO()) { try { const r = await A().api('enquetes_plus', {op: 'cotes_known'}); Object.values((r?.result || r)?.known || {}).forEach(x => { const c = String(x?.cote || '').trim(); if (c && c.length < 40 && l.size < 6) l.add(c); }); } catch (_) {} }
        if (l.size && host.isConnected) { host._tu.ex = [...l].slice(0, 6); ex(host); }
    }
    function six(host) {
        const h = out(host, 'six'), F = host._tu.F; if (!h) return; const d = dateOf(F.v), e = dateOf(Math.min(VIEWS, F.v + 1)), ok = F.v === GOALV, f = F.v - 1, goal = say(new Date(GOAL));
        h.innerHTML = `<div class="rla-vue" role="img" aria-label="${esc(T('Vue {n} : deux pages, actes du {d}', {n: F.v, d: say(d)}))}"><div><span class="rla-vt muted">${esc(f ? T('folio {n}, dos (verso)', {n: f}) : T('couverture du registre'))}</span><b>${esc(say(d))}</b><i></i><i></i></div><div><span class="rla-vt"><span class="muted">${esc(T('folio {n}, face (recto)', {n: f + 1}))}</span><span class="rla-fol">${f + 1}</span></span><b>${esc(say(new Date((+d + +e) / 2)))}</b><i></i><i></i></div></div>
            <p role="status"><b>${esc(T('Vue {n} sur {m}.', {n: F.v, m: VIEWS}))}</b> ${esc(ok ? T('Trouvé en {n} : l’acte du {d} est là.', {n: plural(F.n, 'saut', 'sauts'), d: goal}) : T('Tu cherches le {d}. Il est avant, ou après ?', {d: goal}))}</p>
            <div class="rla-bt">${ok ? `<button type="button" class="button small" data-tu-saut="0">↺ ${esc(T('Recommencer'))}</button>` : `<button type="button" class="button small secondary" data-tu-saut="-1">← ${esc(T('Avant'))}</button><button type="button" class="button small" data-tu-saut="1">${esc(T('Après'))} →</button>`}</div>
            ${F.wrong ? `<p class="rla-know">${esc(T(F.wrong > 0 ? 'Le {a} est avant le {b} : va plus loin.' : 'Le {a} est après le {b} : va plus tôt.', {a: say(d), b: goal}))}</p>` : ''}`;
    }
    function sept(host) {
        const h = out(host, 'sept'); if (!h) return; const g = Object.fromEntries(Object.entries(host._tu.g).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v])), what = [g.sn, g.sl].filter(Boolean).join(', ');
        const empty = !['sq', 'sc', 'sn', 'sl', 'sa', 'sx', 'so'].some(k => g[k]);
        h.textContent = empty ? T('Remplis les cases : la phrase s’écrit ici.') : [T(SERVS[g.sv][1], {x: g.sq || '?'}), g.sc, what, g.sa, g.sx && T('vue {n}', {n: g.sx}), g.so].filter(Boolean).join(', ') + '.';
        const miss = [!g.sc && T('la cote'), !g.sa && T('l’année'), !g.sx && T('le numéro de la vue')].filter(Boolean), l = miss.length > 1 ? T('{a} et {b}', {a: miss.slice(0, -1).join(', '), b: miss[miss.length - 1]}) : miss[0] || '';
        out(host, 'septm').textContent = empty ? '' : miss.length ? T('Il manque {x} : quelqu’un d’autre aurait du mal à retrouver la page.', {x: l}) : T('Complet : n’importe qui peut retrouver la page.');
    }
    function huit(host) {
        const h = out(host, 'huit'), g = host._tu.g; if (!h) return; const y = Number(g.dy); if (!(y >= 1000 && y <= CE + 1)) { h.innerHTML = `<p class="rla-hint">${esc(T('Écris une année.'))}</p>`; return; }
        const [n, t] = OPEN_AT[g.da], o = y + n + (n ? 1 : 0), wait = n && o > CE;
        h.innerHTML = lead(esc(wait ? T('Ouvert en {y}', {y: o}) : T('Tu peux le demander')), `${esc(T(t))}.${ref(10)}`, wait ? esc(T('encore {n}', {n: plural(o - CE, 'an', 'ans')})) : `✓ ${esc(T('ouvert'))}`, wait ? 'no' : 'ok');
    }
    /* ── les lettres : la règle commune, et ce que la liste montre dans ce département ── */
    const plain = k => k.normalize('NFD').replace(/[\u0300-\u036f\s]/g, '').toUpperCase();
    const titleOf = (s, n = 78) => { const X = RU.X, t = (s.rows[0] != null ? X.row(s.rows[0]).title : '').trim(), k = s.show.replace(/ /g, ' ?'); return /^(à|a) v[ée]rifier$/i.test(t) ? '' : cut(t.replace(new RegExp(`^${k}( \\d+)?\\s*[-:.]\\s*`, 'i'), ''), n); };
    const hereOf = (S, k) => { const X = RU.X, o = new Map(); S.filter(s => plain(s.key.replace(/^\d+ /, '')) === plain(k) && (/^[HXQ]|dépôt/.test(k) || !['hop', 'com'].includes(X.row(s.rows[0]).k))).sort((a, b) => b.n - a.n).forEach(s => { const t = titleOf(s); if (t) o.set(t, [...(o.get(t) || []), s.show]); }); return [...o].slice(0, 3).map(([t, l]) => `${l.slice(0, 4).join(', ')}${l.length > 4 ? '…' : ''} : ${t}`); };
    function lettres(host) {
        const h = out(host, 'lettres'), g = host._tu.g; if (!h) return; const X = RU.X, L = {dep: C.DEP, com: C.COM, hop: C.HOP, an: C.AN}[g.let], S = X && g.let === 'dep' && g.dep ? X.series(g.dep) : []; host.querySelector('[data-tu-ld]').hidden = g.let !== 'dep';
        h.innerHTML = Object.entries(L).filter(([, v]) => !mem().simple || v[3]).map(([k, [t, q, r]]) => { const e = hereOf(S, k), so = g.let === 'com' ? Object.entries(C.COMS).filter(([s]) => s.replace(/^\d+ /, '') === k) : [];
            return `<div><kbd data-i18n-off>${esc(k)}</kbd><span>${esc(T(t))}${RU.marks(r, true)}${q ? ` <small class="rla-in">(${esc(T(q))})</small>` : ''}${e.length ? `<small>${esc(T('Ici :'))} <span data-i18n-off>${e.map(esc).join(' · ')}</span></small>` : ''}${so.length ? `<small>${so.map(([s, x]) => `${esc(s)} ${esc(T(x))}`).join(' · ')}</small>` : ''}</span></div>`; }).join('');
    }
    function numero(host) {
        const h = out(host, 'numero'), g = host._tu.g, X = RU.X; if (!h) return; if (!X) { h.innerHTML = host._tu.no ? UI().notice('warn', esc(host._tu.no)) : UI().spinner(T('Lecture de la liste…'), {inline: true}); return; }
        const o = {}; let n = 0;
        for (const d of X.deps) { const s = X.series(d).find(z => z.key === g.num); if (!s) continue; n++; const k = s.kinds[0][0], [ico, name] = M.KINDS[k] || ['📁', 'Autre'], id = k === 'aut' ? 'zz' : k; (o[id] = o[id] || [`${ico} ${T(k === 'aut' ? 'Autre chose, ou titre trop court pour le dire' : name)}`, []])[1].push([X.depName(d), s.rows[0] ? X.row(s.rows[0]).title : '']); }
        h.innerHTML = `<p>${esc(T('« {k} » existe dans {n} de la liste.', {k: g.num, n: plural(n, 'département', 'départements')}))}${ref(6)}</p><div class="rla-bigr">${Object.entries(o).sort((a, b) => (a[0] === 'zz') - (b[0] === 'zz') || b[1][1].length - a[1][1].length).map(([, [t, l]]) => `<div><b>${esc(t)}</b><span data-i18n-off>${l.map(([nm, ti]) => `<span title="${esc(ti)}">${esc(nm)}</span>`).join(', ')}</span></div>`).join('')}</div>`;
    }
    function quiz(host) {
        const Z = host._tu.Z, h = out(host, 'quiz'); if (!h) return;
        h.innerHTML = QUIZ.map(([q, r, b, p, s], i) => `<div class="rla-quiz"><h4>${i + 1}. ${esc(T(q))}</h4>${r.map((x, j) => `<button type="button" data-tu-qz="${i}.${j}" class="${Z[i] < 0 ? '' : j === b ? 'is-good' : j === Z[i] ? 'is-bad' : ''}"${Z[i] === j ? ' aria-pressed="true"' : ''}>${Z[i] >= 0 && j === b ? '✓ ' : ''}${esc(T(x))}</button>`).join('')}${Z[i] >= 0 ? `<p class="rla-know" role="status"><b>${esc(T(Z[i] === b ? 'Oui.' : 'Pas tout à fait.'))}</b> ${esc(T(p))}${RU.marks(s, true)}</p>` : ''}</div>`).join('');
        const ok = Z.filter((z, i) => z === QUIZ[i][2]).length, n = Z.filter(z => z >= 0).length; out(host, 'quizn').textContent = n ? T('{a} sur {b}', {a: plural(ok, 'juste', 'justes'), b: n}) : '';
    }
    function faits(host) { const t = mem(), l = allSteps().filter(s => !t.hide.includes(s[0])), n = l.filter(s => t.faits.includes(s[0])).length; out(host, 'faits').textContent = T('{a} sur {b}', {a: plural(n, 'étape faite', 'étapes faites'), b: l.length}); }

    /* ═════════ à ton goût, copier, imprimer ═════════ */
    function gout(host) {
        const t = mem(), l = allSteps(), ro = RL.RO();
        out(host, 'gout').innerHTML = `<p class="muted">${esc(T('Décoche une étape pour la cacher. Pour changer l’ordre, glisse ⠿ ou touche ↑ ↓.'))}</p><ul class="rla-sortes">${l.map((s, i) => `<li><label><input type="checkbox" data-tu-show="${esc(s[0])}"${t.hide.includes(s[0]) ? '' : ' checked'}> ${s[1]} ${esc(s[5] !== undefined ? s[3] : T(s[3]))}</label>${s[5] !== undefined ? `<button type="button" class="icon-button small" data-tu-del="${esc(s[0])}" aria-label="${esc(T('Supprimer cette étape'))}">🗑</button>` : ''}<button type="button" class="icon-button small" data-tu-up="${esc(s[0])}"${i ? '' : ' disabled'} aria-label="${esc(T('Monter : {x}', {x: s[5] !== undefined ? s[3] : T(s[3])}))}">↑</button><button type="button" class="icon-button small" data-tu-down="${esc(s[0])}"${i < l.length - 1 ? '' : ' disabled'} aria-label="${esc(T('Descendre : {x}', {x: s[5] !== undefined ? s[3] : T(s[3])}))}">↓</button></li>`).join('')}</ul>
            ${ro ? '' : `<div class="rla-f" data-tu-mine><label class="rla-w">${esc(T('Une étape à toi : son titre'))}<input name="t" maxlength="80" autocomplete="off"></label><label class="rla-w">${esc(T('Ce qu’il faut faire'))}<textarea name="x" rows="2" maxlength="1000"></textarea></label><p class="rla-w"><button type="button" class="button small" data-tu-b="mienne">＋ ${esc(T('Ajouter cette étape'))}</button></p></div>`}
            <div class="rla-ranges" data-tu-size></div><p><button type="button" class="button small secondary" data-tu-b="raz">↺ ${esc(T('Remettre comme au départ'))}</button></p>`;
        const f = UI().rangeField({label: T('Taille du texte'), min: 13, max: 20, value: t.size, unit: 'px', default: 15}); f.input.addEventListener('input', () => { keep({size: Number(f.input.value)}); host.style.setProperty('--rla-size', f.input.value + 'px'); }); out(host, 'gout').querySelector('[data-tu-size]').appendChild(f);
    }
    function mienne(host) {
        const box = host.querySelector('[data-tu-mine]'), t = box.querySelector('[name=t]'), n = t.value.trim(); if (!n) { t.focus(); A().toast?.(T('Écris au moins son titre.'), 'error'); return; }
        const before = mem(); keep({mine: [...before.mine, {id: 'm' + Date.now().toString(36), t: n, x: box.querySelector('[name=x]').value.trim()}].slice(0, 30)}); again(host); A().undoToast?.(T('Étape ajoutée.'), {undo: () => { keep(before); again(host); }});
    }
    /** tout redessiner sans perdre sa place ; « same » : la partie « À ton goût » reste telle quelle (on y range une liste) */
    function again(host, same = false) {
        const mine = same && host.querySelector('[data-tu-gout]'), at = document.activeElement; const box = host.closest('dialog') || document.scrollingElement, sc = [...(function* () { for (let e = host; e; e = e.parentElement) if (e.scrollTop) yield [e, e.scrollTop]; })()], open = host.querySelector('details.rla-adv')?.open; draw(host, host._tu.g); if (mine) { host.querySelector('[data-tu-gout]').replaceWith(mine); if (mine.contains(at)) at.focus({preventScroll: true}); } else if (open) host.querySelector('details.rla-adv').open = true;
        sc.forEach(([e, y]) => { e.scrollTop = y; }); return box;
    }
    /** l'aide-mémoire d'un département : les lettres utiles, puis ce que la liste montre pour chaque numéro */
    function sheet(g) {
        const X = RU.X, own = X && g.dep ? X.series(g.dep).filter(s => /^\d/.test(s.key)).slice(0, 60).map(s => [s.show, titleOf(s, 90) || '?']) : [];
        return {title: g.dep && X ? T('Lire une cote : {d}', {d: X.depName(g.dep)}) : T('Lire une cote'), letters: Object.entries(C.DEP).filter(([, v]) => v[3]).map(([k, v]) => [k, T(v[0])]), own};
    }
    function print(host) {
        const g = host._tu.g, s = sheet(g), src = `<p style="font-size:9pt">${esc(T('Sources :'))} ${CITED.map(n => `${n}. ${esc(T(C.SOURCES[n][0]))} (${esc(T(C.SOURCES[n][2]))})`).join(' · ')}</p>`, table = l => `<table style="width:100%;border-collapse:collapse;font-size:10pt">${l.map(([a, b]) => `<tr><td style="border:1px solid #000;padding:3px 7px;font-weight:700;white-space:nowrap">${esc(a)}</td><td style="border:1px solid #000;padding:3px 7px">${esc(b)}</td></tr>`).join('')}</table>`;
        const one = `<section data-k-page><h2>${esc(s.title)}</h2>${table(s.letters)}</section>${s.own.length ? `<section data-k-page><h2>${esc(T('Dans ce département, d’après la liste officielle'))}</h2>${table(s.own)}</section>` : ''}`;
        const at = (f, y) => { const [what, ser] = f(y); return `${T(what)} (${T(ser)})`; };
        const words = {quoi: Object.values(FIND).map(([name, , f]) => { const n = at(f, 1850), v = at(f, 1750); return `${T(name)} : ${n === v ? n : `${T('vers {y}', {y: 1850})}, ${n} ; ${T('vers {y}', {y: 1750})}, ${v}`}`; }),
            cote: [`${T('La règle date de 1841 : un numéro pour le groupe, une lettre pour le sujet, un numéro pour le registre. L’exemple du ministre : « 2 C (24) », le vingt-quatrième article du deuxième groupe de la série C.')} ${T('On l’écrit aujourd’hui « 2 C 24 ».')}`, T('Dans les départements, les lettres sont les mêmes partout. Les numéros, eux, changent de l’un à l’autre. L’app dit toujours « ✓ règle commune », « ≈ le plus souvent » ou « ↔ change selon l’endroit ».')],
            hors: Object.values(OPEN_AT).map(x => T(x[1])), ou: SERVICES.map(([a, b]) => `${T(a)} : ${T(b)}`), site: ['« Archives en ligne », « Archives numérisées », « Recherche ».', '« Registres paroissiaux et d’état civil ».', '« Tables décennales » : commence par là.', '« Recensements », « Registres matricules », « Cadastre », « Notaires ».'].map(x => T(x))};
        const steps = `<section data-k-page><h2>${esc(T('Chercher dans les archives en ligne, pas à pas'))}</h2><ol>${allSteps().filter(z => !mem().hide.includes(z[0])).map(z => { const li = [...(['ou', 'site'].includes(z[0]) ? [] : host.querySelector(`[data-tu-sec="${z[0]}"]`)?.querySelectorAll('.rla-big li, .rla-duo ul li') || [])].map(x => { const c = x.cloneNode(true); c.querySelectorAll('sup, button').forEach(y => y.remove()); return c.textContent.replace(/\s+/g, ' ').trim(); }).concat(words[z[0]] || []); return `<li style="margin:0 0 8pt"><b>${esc(z[5] !== undefined ? z[3] : T(z[3]))}</b><br>${esc(z[5] !== undefined ? z[5] : T(z[4]))}${li.length ? `<ul>${li.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}</li>`; }).join('')}</ol>${src}</section>`;
        UI().openPrintDialog?.({title: T('Chercher dans les archives en ligne, pas à pas'), key: 'rla-tuto', photos: false, options: [{key: 'quoi', type: 'radio', label: T('Quoi imprimer ?'), value: 'aide', choices: [['aide', T('L’aide-mémoire'), T('les lettres, et les numéros de ce département')], ['tout', T('Tout le tuto'), T('les étapes, puis l’aide-mémoire')]]}], html: c => ((c?.quoi || c?.options?.quoi) === 'tout' ? steps + one : one)});
    }

    /* ═════════ les gestes ═════════ */
    function listen(host) {
        host.addEventListener('input', e => {
            const t = e.target, k = t.dataset.tu, g = host._tu.g; if (!k) return;
            if (k === 'simple') { keep({simple: t.checked ? 1 : 0}); return lettres(host); }
            g[k] = t.value; if (k === 'dep') { keep({dep: t.value}); host.querySelectorAll('[data-tu-deps]').forEach(s => { s.value = t.value; }); }
            if (k === 'an' || k === 'act') un(host); else if (k === 'dec' || k === 'ou') cote(host); else if (k === 'dep') { cote(host); lettres(host); } else if (k === 'let') lettres(host); else if (k === 'num') numero(host); else if (k === 'da' || k === 'dy') huit(host); else sept(host);
        });
        host.addEventListener('keydown', e => { if (e.key !== 'Enter' || !e.target.matches('input:not([type=checkbox])')) return; e.preventDefault(); if (e.target.matches('[data-tu-note]')) host.querySelector('[data-tu-b="note"]').click(); else if (e.target.closest('[data-tu-mine]')) mienne(host); }); // « Entrée » ne ferme pas la fenêtre
        host.addEventListener('change', e => {
            const t = e.target, m = mem(); if (t.dataset.tuFait) { keep({faits: t.checked ? [...new Set([...m.faits, t.dataset.tuFait])] : m.faits.filter(x => x !== t.dataset.tuFait)}); return faits(host); }
            if (t.dataset.tuShow) { keep({hide: t.checked ? m.hide.filter(x => x !== t.dataset.tuShow) : [...m.hide, t.dataset.tuShow]}); again(host); host.querySelector(`[data-tu-show="${t.dataset.tuShow}"]`)?.focus({preventScroll: true}); }
        });
        host.addEventListener('click', e => {
            const b = e.target.closest('button'); if (!b) return; const d = b.dataset, g = host._tu.g;
            if (d.tuTo) return goTo(host, d.tuTo);
            if (d.rlaSrc) { const li = host.querySelector(`[data-tu-sec="sources"] [data-rla-num="${d.rlaSrc}"]`); if (li) { reach(host, li, false, true); li.classList.add('is-hit'); setTimeout(() => li.classList.remove('is-hit'), 1600); li.querySelector('a')?.focus({preventScroll: true}); } return; }
            if (d.tuEx !== undefined) { g.dec = d.tuEx; g.ou = ''; values(host); return cote(host); }
            if (d.tuSaut !== undefined) { const w = Number(d.tuSaut); host._tu.F = w ? jump(host._tu.F, w) : {a: 1, b: VIEWS, v: 1, n: 0, wrong: 0}; six(host); (host.querySelector(`[data-tu-saut="${w || 1}"]`) || host.querySelector('[data-tu-saut]'))?.focus({preventScroll: true}); return; }
            if (d.tuQz) { const [i, j] = d.tuQz.split('.').map(Number); host._tu.Z[i] = j; quiz(host); host.querySelector(`[data-tu-qz="${d.tuQz}"]`)?.focus({preventScroll: true}); return; }
            if (d.tuUp || d.tuDown) { if (RU.moveLi(b, !!d.tuUp)) { keep({order: [...b.closest('ul').querySelectorAll('[data-tu-show]')].map(x => x.dataset.tuShow)}); again(host, true); } return; }
            if (d.tuDel) { const m = mem(); keep({mine: m.mine.filter(x => x.id !== d.tuDel), hide: m.hide.filter(x => x !== d.tuDel), order: m.order.filter(x => x !== d.tuDel), faits: m.faits.filter(x => x !== d.tuDel)}); again(host); A().undoToast?.(T('Étape supprimée.'), {undo: () => { keep(m); again(host); }}); return; }
            if (d.tuGo) { const st = A().state; if (d.tuGo === 'liste') return RL.open({}); document.querySelectorAll('dialog[open]').forEach(x => x.close()); if (d.tuGo === 'dispo') { st.maintenanceTab = 'archives_dispo'; A().persistUiState?.(); A().setModule?.('maintenance'); } else if (d.tuGo === 'ouc') { st.researchKind = 'ou_chercher'; A().setModule?.('recherche'); } else { st.listType = 'courriers'; A().setModule?.('listes'); } return; }
            if (d.tuB === 'vers') { const act = FIND[g.act][3], a = Number(g.an); RL.open({act, q: '', dep: g.dep || '', from: a - 2, to: a + 2, k: (M.NEEDS[act] || []).filter(x => !x[2] && x[0] !== 'com').map(x => x[0])}); }
            else if (d.tuB === 'copy') RU.copy(out(host, 'sept').textContent, T('La source est copiée.'));
            else if (d.tuB === 'aide') { const s = sheet(g); RU.copy([s.title, ...s.letters.map(x => x.join(' : ')), ...(s.own.length ? ['', T('Dans ce département, d’après la liste officielle'), ...s.own.map(x => x.join(' : '))] : [])].join('\n'), T('L’aide-mémoire est copié.')); }
            else if (d.tuB === 'print') print(host); else if (d.tuB === 'mienne') mienne(host);
            else if (d.tuB === 'note') { const inp = host.querySelector('[data-tu-note]'), v = inp.value.trim(), r = C.decode(String(g.dec), {ou: g.ou || 'dep', dep: g.dep}), m = mem(); if (!r.key) { A().toast?.(T('Écris d’abord une cote que l’app reconnaît.'), 'error'); return; }
                const k = `${r.dep || g.dep || ''}|${r.key}`, moi = {...m.moi}; if (v) moi[k] = v; else delete moi[k]; keep({moi}); inp.value = ''; cote(host); A().undoToast?.(v ? T('Noté pour {k}.', {k: r.key}) : T('Note effacée.'), {undo: () => { keep({moi: m.moi}); cote(host); }}); }
            else if (d.tuB === 'raz') { const m = mem(); RL.save({tuto: {}}); host._tu.F = {a: 1, b: VIEWS, v: 1, n: 0, wrong: 0}; host._tu.Z = QUIZ.map(() => -1); again(host); A().undoToast?.(T('Le tuto est comme au départ.'), {undo: () => { keep(m); again(host); }}); }
        });
    }

    ext.regardeTuto = {open, jump, GOALV, VIEWS, dateOf, FIND, QUIZ, STEPS, WORDS, SERVICES, OPEN_AT, EXAMPLES, CITED};
})();
