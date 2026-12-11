/* LCNDA — 🔎 Tout chercher : « ? Comment chercher » (maquette-tout-chercher-complet.html, partie « ? Comment chercher »).
 *  Toute l'aide de la barre, rangée sur trois niveaux : les familles (repliables) → leurs sous-familles → chaque fonction, avec
 *  « Ce que tu tapes », « Ce que ça trouve » et un exemple qui se met dans la barre d'un clic (une case à cocher : l'exemple la coche).
 *  N'y figure que ce qui marche vraiment : les signes lus par le serveur (lib/tout_chercher.php : tc_tokens, tc_parse) et chaque
 *  « clé:valeur » de tc_apply_fields (les mêmes que app-tout-chercher-barre.js : KEYS) ; rien de « bientôt ».
 *  En haut, une case de recherche (C1, UI.searchField) filtre l'aide tout de suite, sans tenir compte des accents ni des majuscules,
 *  et dit « N lignes sur M contiennent « … » » ; les mots trouvés sont surlignés (texte échappé d'abord).
 *  Trois niveaux de détail : ⭐ L'essentiel · 🔎 Plus précis · 🧪 Tout (retenu dans « genealogie-tout-chercher » : prefs.helpLv).
 *  Exemples : noms inventés seulement (MAZAUD, LACOMBE, DURAND, VALOMBRE).
 *  API : LCNDA_EXT.tcAide = {html(ctx), mount(box, ctx), FAMILIES, rows(), count(lv)}   Essais : tests/test-tout-chercher-aide.js
 */
(() => {
    'use strict';
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const UI = () => window.LCNDA_UI || {};
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const foldCh = c => c.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    const fold = s => foldCh(String(s ?? '')).trim();
    const loc = () => (document.documentElement.lang || 'fr');
    const nf = n => Number(n || 0).toLocaleString(loc());

    /* ═════ l'aide : [clé, icône, famille, [[clé, sous-famille, [lignes]]]] ═════
     * une ligne : {s: ce qu'on tape (les signes, séparés par « · », les mêmes dans toutes les langues), n: son nom, w: ce que ça trouve,
     *             ex: l'exemple (mis dans la barre), o: la case qu'il coche, lv: 1 l'essentiel · 2 plus précis · 3 tout} */
    const r = (s, w, ex, lv, more = {}) => ({s, w, ex, lv, ...more});
    const FAMILIES = [
        ['mots', '🔤', 'Les mots et les signes', [
            ['signes', 'Les signes de base', [
                r('', 'tout ce qui contient tous ces mots, dans n’importe quel ordre', 'meunier Saint-Flour', 1, {n: 'des mots séparés'}),
                r('"…"', 'l’expression exacte, mots collés dans cet ordre : « moulin de la Rive » ne trouve pas « la Rive du moulin »', '"moulin de la Rive"', 1, {n: 'guillemets'}),
                r('ET', 'les deux à la fois (c’est déjà le cas sans rien écrire)', 'MAZAUD ET Lacombe', 1),
                r('OU', 'l’un ou l’autre, ou les deux', 'meunier OU farinier', 1),
                r('-mot · SAUF', 'enlève ce qui contient ce mot', 'Durand -Paris', 1),
                r('*', 'n’importe quelle fin de mot', 'cordonn*', 1),
                r('( )', 'regroupe pour dire ce qui va ensemble', 'Valombre ET (1789 OU 1790)', 1)]],
            ['plus', 'Encore des signes', [
                r('MAZAUD = mazaud', 'les majuscules ne comptent pas (sauf avec « Majuscules exactes »)', 'mazaud', 1),
                r('« … »', 'l’expression exacte, comme avec "…"', '«moulin de la Rive»', 2, {n: 'guillemets français'}),
                r('-"…"', 'enlève ce qui contient cette expression exacte', 'meunier -"moulin de la Rive"', 2),
                r('Saint Flour = Saint-Flour', 'dans une expression, un tiret, une apostrophe ou un espace se valent', '"Saint Flour"', 2),
                r('-( … )', 'enlève ce qui contient l’un des mots du groupe', 'Durand -(Paris OU Lyon)', 3),
                r('a b OU c', 'sans parenthèses, ET passe avant OU : « (a ET b) OU c »', 'Mazaud meunier OU Durand', 3),
                r('AND · OR · NOT', 'les mêmes signes en anglais, en majuscules', 'meunier OR farinier', 3),
                r('&& · ||', 'ET et OU, à la façon des programmeurs', 'meunier || farinier', 3),
                r('mo*', 'au moins deux lettres avant * : sinon, la barre le dit', 'mo*', 3)]]]],
        ['lire', '🔧', 'Comment lire les mots', [
            ['cases', 'Les cases sous la barre', [
                r('☑', '« Helene » trouve « Hélène », « oe » trouve « œ » (coché au départ)', 'Helene', 1, {n: 'Sans tenir compte des accents', o: 'accents'}),
                r('☑', 'les noms de personnes qui se prononcent pareil : Mazaud ≈ Mazaut, Masaud', 'Mazaut', 1, {n: 'Sons proches', o: 'phon'}),
                r('☑', '« Rive » ne trouve plus « Rivière »', 'Rive', 2, {n: 'Mot entier seulement', o: 'word'}),
                r('☑', '« MAZAUD » ne trouve plus « Mazaud » (dans « ＋ Ajouter un critère », onglet Expert)', 'MAZAUD', 3, {n: 'Majuscules exactes', o: 'casse'})]]]],
        ['dates', '📅', 'Dates et périodes', [
            ['annees', 'Années', [
                r('année:', 'une année précise', 'année:1789', 1),
                r('année:a..b', 'entre deux années, comprises', 'année:1780..1830', 1),
                r('avant:', 'jusqu’à cette année, comprise', 'avant:1800', 1),
                r('après:', 'à partir de cette année', 'après:1750', 1),
                r('année:..1700 · année:1780..', 'jusqu’à une année, ou à partir d’une année', 'année:..1700', 2),
                r('année:>1780 · année:<1800', 'après ou avant une année, sans elle', 'année:>1780', 3),
                r('an: · années:', 'd’autres façons d’écrire année:', 'an:1789', 3)]],
            ['siecles', 'Siècles et décennies', [
                r('siècle:', 'un siècle, en chiffres romains ou non (XVIIIe, 18e, 18)', 'siècle:XVIIIe', 2),
                r('décennie:', 'une décennie : décennie:1780 va de 1780 à 1789', 'décennie:1780', 2)]],
            ['evenements', 'Événements', [
                r('événement:', 'une sorte d’événement : naissance, baptême, mariage, décès, inhumation, recensement…', 'événement:mariage année:1790..1800', 2),
                r('date:approx', 'les dates approximatives : « vers », « avant », « entre »…', 'date:approx', 2),
                r('sans:date', 'des événements ou des documents sans date', 'sans:date', 2)]],
            ['saisie', 'Quand tu l’as saisi', [
                r('ajouté:30j', 'ajouté dans l’app ces 30 derniers jours', 'ajouté:30j', 2),
                r('modifié:7j', 'modifié ces 7 derniers jours', 'modifié:7j', 2),
                r('ajouté:2024 · modifié:2023..2024', 'ajouté ou modifié pendant une année, ou entre deux années', 'ajouté:2024', 3)]],
            ['histoire', 'Pendant un moment de l’histoire', [
                r('pendant:guerre', 'un événement de sa vie pendant une guerre', 'pendant:guerre', 2),
                r('pendant:épidémie', 'pendant une épidémie', 'pendant:épidémie', 2),
                r('pendant:révolution', 'pendant la Révolution (1789–1799)', 'pendant:révolution', 2),
                r('pendant:famine', 'pendant une famine', 'pendant:famine', 3),
                r('pendant:hiver', 'pendant un hiver terrible', 'pendant:hiver', 3)]]]],
        ['lieux', '📍', 'Lieux', [
            ['ou', 'Où', [
                r('lieu:', 'un lieu : commune, département, région ou pays', 'lieu:Cantal', 1),
                r('autour:"…" 20km', 'à moins de 20 km d’un lieu (20 km si rien n’est dit, 500 au plus)', 'autour:"Saint-Flour" 20km', 1),
                r('lieu-de:', 'le lieu porte sur la naissance, le décès ou le mariage', 'autour:"Saint-Flour" 10km lieu-de:naissance', 2),
                r('lieu:étranger · avec:etranger', 'un événement hors de France', 'lieu:étranger', 2)]],
            ['bouger', 'Déplacements', [
                r('distance:>100', 'né et mort à plus de 100 km l’un de l’autre', 'distance:>100', 2),
                r('avec:migration', 'pas mort là où il est né', 'avec:migration', 2)]],
            ['flou', 'Lieux à compléter', [
                r('sans:lieu', 'des événements sans lieu', 'sans:lieu', 2),
                r('sans:coordonnees', 'des lieux imprécis, sans coordonnées sur la carte', 'sans:coordonnees', 3)]]]],
        ['personnes', '👤', 'Personnes', [
            ['ident', 'Identité', [
                r('nom:', 'le nom de famille (et ses autres écritures)', 'nom:MAZAUD', 1),
                r('prénom:', 'le prénom (et le deuxième prénom)', 'prénom:Jean', 1),
                r('sexe:femme · sexe:homme', 'les femmes ou les hommes', 'sexe:femme', 2),
                r('statut:décédé · vivant · à-vérifier', 'le statut de la fiche', 'statut:décédé', 2)]],
            ['vie', 'Métier et vie', [
                r('métier:', 'le métier (de la fiche ou d’un événement « profession »)', 'métier:meunier', 1),
                r('métier-père:', 'le métier du père', 'métier-père:meunier', 2),
                r('cause:', 'la cause du décès', 'cause:variole', 2),
                r('avec:mpf', 'mort pour la France', 'avec:mpf', 2),
                r('avec:succession', 'avec un dossier de succession', 'avec:succession', 3)]],
            ['ages', 'Âges', [
                r('âge-décès:', 'mort entre deux âges', 'âge-décès:80..120', 2),
                r('âge-mariage:', 'marié à 18 ans ou moins', 'âge-mariage:..18', 2),
                r('âge-décès:90+', 'à partir de 90 ans', 'âge-décès:90+', 3)]]]],
        ['famille', '👪', 'Famille', [
            ['enfants', 'Enfants et mariages', [
                r('enfants:0 · sans:enfants', 'sans enfant', 'enfants:0', 2),
                r('enfants:>8', 'plus de 8 enfants', 'enfants:>8', 2),
                r('enfants:1..3', 'de 1 à 3 enfants', 'enfants:1..3', 3),
                r('mariages:2+', 'marié deux fois ou plus', 'mariages:2+', 2)]],
            ['manque', 'Ce qui manque', [
                r('sans:parents', 'sans parents connus', 'sans:parents', 2),
                r('sans:conjoint', 'sans conjoint connu', 'sans:conjoint', 2)]]]],
        ['parmi', '👥', 'Parmi quelles personnes', [
            ['arbre', 'Dans l’arbre', [
                r('branche:', 'une branche (ou un nom de famille)', 'branche:VALOMBRE', 2),
                r('ascendants:"…"', 'les ascendants de quelqu’un (prénom et nom)', 'ascendants:"Jean MAZAUD"', 2),
                r('descendants:"…"', 'les descendants de quelqu’un', 'descendants:"Marie VALOMBRE"', 2),
                r('sosa:', 'des numéros Sosa', 'sosa:1..63', 2)]],
            ['ensembles', 'Mes ensembles', [
                r('étiquette:', 'les personnes d’une étiquette', 'étiquette:Meuniers', 3),
                r('liste:', 'les personnes d’une de « Mes listes »', 'liste:"Mes meuniers"', 3),
                r('panier:', 'ce qui est dans un panier', 'panier:Moulins', 3)]]]],
        ['sources', '📜', 'Sources et qualité', [
            ['preuves', 'Sources', [
                r('avec:source · sans:source', 'avec au moins une source, ou sans aucune', 'sans:source', 1),
                r('avec:2-sources', 'au moins deux sources', 'avec:2-sources', 2),
                r('avec:texte · sans:texte', 'avec ou sans texte lu (transcription)', 'avec:texte', 2),
                r('avec:photo · sans:photo', 'avec ou sans photo', 'avec:photo', 1),
                r('cote:', 'la cote d’archives d’une source, d’une transcription ou d’un document', 'cote:"3 E 12"', 2)]]]],
        ['documents', '🖼', 'Documents et photos', [
            ['sortes', 'Sortes et formats', [
                r('type:photo · acte · carte · lettre', 'une sorte de document (carte : carte postale)', 'type:photo', 1),
                r('format:pdf · image · son · vidéo', 'le format du fichier', 'format:pdf', 2),
                r('format:image+pdf', 'plusieurs formats à la fois', 'format:image+pdf', 3),
                r('taille:', 'plus de 5 Mo', 'taille:5', 3),
                r('largeur:', 'au moins 2000 pixels de large', 'largeur:2000', 3)]],
            ['liens', 'Qui et quoi', [
                r('correspondant:', 'l’expéditeur ou le destinataire d’une lettre', 'correspondant:LACOMBE', 2),
                r('avec:personne', 'une personne y est reliée', 'avec:personne', 3),
                r('sans:lien', 'rattaché à aucune fiche', 'sans:lien', 3)]]]],
        ['travail', '🧩', 'Mon travail', [
            ['suivi', 'Enquêtes et favoris', [
                r('enquête:', 'une enquête, et la personne qu’elle suit', 'enquête:"Moulin VALOMBRE"', 2),
                r('avec:favori', 'les personnes marquées favori', 'avec:favori', 2)]]]],
        ['parties', '📂', 'Où chercher', [
            ['dans', 'Les parties de l’app', [
                r('dans:personnes', 'seulement dans les personnes', 'meunier dans:personnes', 1),
                r('dans:a+b', 'dans plusieurs parties à la fois (avec + ou ,)', 'meunier dans:sources+documents', 2),
                r('dans:enquêtes · fiches · lieux', 'les enquêtes, les fiches, les lieux', 'moulin dans:fiches', 2),
                r('dans:atelier', 'l’Atelier, le Journal et les Paniers', 'moulin dans:atelier', 3),
                r('dans:successions', 'les successions', 'Mazaud dans:successions', 3),
                r('dans:données', 'les 🧰 Données installées', 'moulin dans:données', 3)]]]],
        ['resultats', '📊', 'Les résultats', [
            ['ranger', 'Voir et ranger', [
                r('☰ · 📅 · 📊', 'au-dessus des résultats : en liste, sur une frise par décennies, ou comptés (métier, lieu, année, nom, type)', 'meunier', 2, {n: 'Voir'}),
                r('Grouper par', 'ranger la liste par partie, année, nom, lieu ou type', '', 2),
                r('max:', 'le nombre de résultats au plus, par sorte (de 5 à 500)', 'meunier max:200', 3),
                r('⚖ Comparer avec…', 'ce qui est dans cette recherche et pas dans une autre (enregistrée, ou celle d’avant)', '', 3),
                r('🔔 Me prévenir', 'à chaque ouverture, dit s’il y a de nouveaux résultats', '', 3),
                r('🧺 · 📋 · 📍 · 📤', 'tout dans un panier, faire une liste, mettre dans un outil, envoyer vers le Tableur…', '', 2),
                r('Rien trouvé ?', 'l’app propose : sans guillemets, sons proches, « Vouliez-vous dire … ? »', '', 2)]],
            ['clavier', 'Au clavier', [
                r('Entrée', 'chercher', '', 1),
                r('/', 'revenir dans la barre', '', 2),
                r('mét…', 'le début d’une clé : la barre propose « métier: » ; ↑ ↓ pour choisir, Entrée pour prendre, Échap pour fermer', '', 2),
                r('■ Arrêter', 'arrête une recherche trop longue : ce qui est déjà arrivé reste', '', 3)]]]],
    ];
    const LEVELS = [[1, '⭐', 'L’essentiel'], [2, '🔎', 'Plus précis'], [3, '🧪', 'Tout']];
    /** toutes les lignes, avec leur famille et sous-famille */
    function rows() {
        const out = [];
        FAMILIES.forEach(([fk, , fl, subs]) => subs.forEach(([sk, sl, list]) => list.forEach((x, i) => out.push({...x, fk, sk, i, fl, sl}))));
        return out;
    }
    const count = lv => rows().filter(x => x.lv <= lv).length;
    /** le texte d'une ligne où l'on cherche (dans la langue montrée et en français) */
    const hay = x => fold([x.s, x.n ? T(x.n) : '', x.n || '', T(x.w), x.w, x.ex, T(x.fl), T(x.sl)].join(' '));
    const words = q => fold(q).split(/\s+/).filter(Boolean);
    /** surligne les mots cherchés sans tenir compte des accents ; le texte est échappé morceau par morceau */
    function mark(text, ws) {
        const s = String(text ?? '');
        if (!ws.length || !s) return esc(s);
        let f = ''; const at = [];
        for (let i = 0; i < s.length; i++) { const c = foldCh(s[i]); for (let k = 0; k < c.length; k++) at.push(i); f += c; }
        const hit = new Array(s.length).fill(false);
        ws.forEach(w => { let p = f.indexOf(w); while (p >= 0 && w) { for (let k = p; k < p + w.length; k++) hit[at[k]] = true; p = f.indexOf(w, p + w.length); } });
        let out = '', on = false;
        for (let i = 0; i < s.length; i++) { if (hit[i] !== on) { out += hit[i] ? '<mark>' : '</mark>'; on = hit[i]; } out += esc(s[i]); }
        return out + (on ? '</mark>' : '');
    }
    const signHtml = (x, ws) => [x.s ? x.s.split(' · ').map(c => `<code>${mark(c, ws)}</code>`).join(' ') : '', x.n ? mark(T(x.n), ws) : ''].filter(Boolean).join(' ');
    function rowHtml(x, ws) {
        const ex = x.ex ? `<button type="button" class="tc-ex" data-tc-ex="${esc(x.ex)}"${x.o ? ` data-tc-exo="${esc(x.o)}"` : ''} title="${esc(x.o ? T('Coche la case et met l’exemple dans la barre') : T('Mettre dans la barre'))}">${mark(x.ex, ws)}</button>` : '<span class="tc-sub" aria-hidden="true">—</span>';
        return `<tr data-tc-hrow="${esc(`${x.fk}.${x.sk}.${x.i}`)}"><td class="tc-h-s">${signHtml(x, ws)}</td><td class="tc-h-w">${mark(T(x.w), ws)}</td><td class="tc-h-x">${ex}</td></tr>`;
    }
    /** le corps : les familles (repliables), leurs sous-familles, leurs lignes ; st = {q, lv, open: Set} */
    function bodyHtml(st) {
        const ws = words(st.q), all = rows(), searching = ws.length > 0;
        const keep = searching ? all.filter(x => { const h = hay(x); return ws.every(w => h.includes(w)); }) : all.filter(x => x.lv <= st.lv);
        const total = searching ? all.length : count(st.lv);
        let html = '';
        FAMILIES.forEach(([fk, icon, fl, subs], fi) => {
            const mine = keep.filter(x => x.fk === fk); if (!mine.length) return;
            const n = all.filter(x => x.fk === fk && (searching || x.lv <= st.lv)).length;
            const open = searching || st.open.has(fk);
            const letter = String.fromCharCode(65 + fi);
            html += `<details class="tc-hfam" data-tc-hfam="${esc(fk)}"${open ? ' open' : ''}><summary><b>${letter}. ${esc(icon)} ${mark(T(fl), ws)}</b> <small class="tc-count">— ${esc(searching ? T('{a} lignes sur {b}', {a: nf(mine.length), b: nf(n)}) : T('{n} lignes', {n: nf(mine.length)}))}</small></summary>
                ${subs.map(([sk, sl]) => { const list = mine.filter(x => x.sk === sk); if (!list.length) return '';
                    return `<div class="tc-hsub" data-tc-hsub="${esc(sk)}"><h4>${esc(letter)}${subs.findIndex(s => s[0] === sk) + 1}. ${mark(T(sl), ws)}</h4><div class="tc-table-wrap"><table class="tc-table tc-htable"><thead><tr><th>${esc(T('Ce que tu tapes'))}</th><th>${esc(T('Ce que ça trouve'))}</th><th>${esc(T('Exemple'))}</th></tr></thead><tbody>${list.map(x => rowHtml(x, ws)).join('')}</tbody></table></div></div>`; }).join('')}</details>`;
        });
        const say = searching
            ? (keep.length ? T('{a} lignes sur {b} contiennent « {q} ».', {a: nf(keep.length), b: nf(total), q: st.q.trim()}) : T('Aucune ligne ne contient « {q} ».', {q: st.q.trim()}))
            : T('{n} lignes. Clique un exemple : il se met dans la barre.', {n: nf(total)});
        return `<p class="tc-note" data-tc-hsay aria-live="polite">${esc(say)}</p>${html}`;
    }
    function levelsHtml(st) {
        const searching = words(st.q).length > 0;
        return LEVELS.map(([lv, icon, l]) => `<button type="button" role="tab" data-tc-hlv="${lv}" aria-selected="${!searching && st.lv === lv}"${!searching && st.lv === lv ? ' class="on"' : ''}>${icon} ${esc(T(l))} <span class="tc-count">(${nf(count(lv))})</span></button>`).join('');
    }
    /** l'aide (ctx = {state(): {q, lv, open}, setLevel(lv)}) */
    function html(ctx) {
        const st = ctx.state();
        return `<h2>${esc(T('? Comment chercher'))}</h2>
            <div class="tc-hsearch" data-tc-hsf></div>
            <p class="tc-note">${esc(T('Tape un mot (« date », « photo », « cousin »…) : seules les lignes qui en parlent restent.'))}</p>
            <div class="tc-tabs tc-hlv" role="tablist" aria-label="${esc(T('Niveau de détail'))}" data-tc-hlvs>${levelsHtml(st)}</div>
            <div data-tc-hbody>${bodyHtml(st)}</div>`;
    }
    /** après le dessin : la case de recherche (C1), les niveaux, les familles ouvertes */
    function mount(box, ctx) {
        const st = ctx.state(), body = box.querySelector('[data-tc-hbody]'), lvs = box.querySelector('[data-tc-hlvs]');
        const redraw = () => { body.innerHTML = bodyHtml(st); lvs.innerHTML = levelsHtml(st); };
        const slot = box.querySelector('[data-tc-hsf]');
        const onQ = v => { if (v === st.q) return; st.q = v; redraw(); };
        let input;
        if (UI().searchField) { const sf = UI().searchField({placeholder: T('Chercher dans l’aide : « date », « photo », « cousin »…'), value: st.q, delay: 60, label: T('Chercher dans l’aide'), onInput: onQ}); slot.appendChild(sf); input = sf.input; }
        else { slot.innerHTML = `<input type="search" value="${esc(st.q)}" placeholder="${esc(T('Chercher dans l’aide : « date », « photo », « cousin »…'))}" aria-label="${esc(T('Chercher dans l’aide'))}" autocomplete="off">`; input = slot.querySelector('input'); input.addEventListener('input', () => onQ(input.value)); }
        input.setAttribute('data-tc-hq', '');
        // le × de la case et Échap la vident : le filtre suit
        input.addEventListener('input', () => { if (input.value === '' && st.q) onQ(''); });
        input.addEventListener('search', () => onQ(input.value));
        lvs.addEventListener('click', e => { const b = e.target.closest('[data-tc-hlv]'); if (!b) return; st.lv = Number(b.dataset.tcHlv) || 3; if (st.q) { st.q = ''; input.value = ''; input.dispatchEvent(new Event('input', {bubbles: true})); } ctx.setLevel?.(st.lv); redraw(); });
        body.addEventListener('toggle', e => { const d = e.target; if (!d.matches?.('[data-tc-hfam]') || words(st.q).length) return; if (d.open) st.open.add(d.dataset.tcHfam); else st.open.delete(d.dataset.tcHfam); }, true);
    }

    ext.tcAide = {html, mount, FAMILIES, LEVELS, rows, count};
})();
