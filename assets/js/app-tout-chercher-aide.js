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
    /* 🔎 « pers » (lib/tout_chercher_pers.php) : rangées dans leurs familles */
    {
        const fam = k => FAMILIES.find(f => f[0] === k)?.[3], sub = (k, s) => fam(k)?.find(x => x[0] === s)?.[2];
        fam('lire')?.push(['autrement', 'Lire les mots autrement', [
            r('lire:fautes', 'les noms de personnes à une ou deux lettres près : Mazaut trouve aussi MAZAULT', 'Mazaut lire:fautes', 2),
            r('lire:prénoms', 'les autres formes d’un prénom : Jean ≈ Jehan, Johannes, Jeannot', 'Jean lire:prénoms', 2),
            r('lire:anciens-noms', 'un ancien nom de commune trouve ceux qui y sont nés, mariés ou morts', 'Montagut lire:anciens-noms', 2),
            r('champ:', 'les mots seulement dans un champ : nom, prénom, métier, note, lieu, titre', 'Valombre champ:nom', 2),
            r('proche:', 'les mots cherchés à 3 mots au plus l’un de l’autre, dans le même texte', 'Pierre MAZAUD proche:3', 3)]]);
        fam('dates')?.push(['calendrier', 'Mois, jours, saisons et calendriers', [
            r('mois:', 'un événement tel mois (mois:mai+juin pour plusieurs)', 'événement:mariage mois:mai', 2),
            r('jour:', 'un jour de la semaine (dates complètes seulement)', 'jour:dimanche', 2),
            r('saison:', 'hiver (décembre à février), printemps, été, automne', 'saison:hiver', 2),
            r('calendrier:', 'une date écrite en calendrier républicain ou julien', 'calendrier:républicain', 2)]]);
        sub('personnes', 'ages')?.push(r('écart-âge:', 'des époux nés à 10 ans ou plus d’écart', 'écart-âge:10..', 2),
            r('âge-mère:', 'né d’une mère de 18 ans ou moins', 'âge-mère:..18', 2),
            r('âge-père:', 'né d’un père de 50 ans ou plus', 'âge-père:50..', 3),
            r('durée-mariage:', 'un mariage de 40 ans ou plus (jusqu’à la mort du premier des deux)', 'durée-mariage:40..', 3),
            r('délai-baptême:', 'baptisé de 0 à 3 jours après sa naissance (dates complètes)', 'délai-baptême:0..3', 3));
        fam('parmi')?.push(['parente', 'La parenté et les proches', [
            r('cousins:"…"', 'les cousins de quelqu’un : germains, issus de germains…', 'cousins:"Jean MAZAUD"', 2),
            r('lignée-père:"…"', 'sa lignée de père en fils : ses pères et ses fils', 'lignée-père:"Jean MAZAUD"', 2),
            r('lignée-mère:"…"', 'sa lignée de mère en fille', 'lignée-mère:"Marie VALOMBRE"', 3),
            r('contemporains:"…"', 'ceux qui ont un événement entre sa naissance et sa mort', 'contemporains:"Jean MAZAUD"', 3),
            r('même-lieu:"…"', 'ceux qui ont un événement dans un lieu de sa vie', 'même-lieu:"Jean MAZAUD"', 3)]]);
        sub('parties', 'dans')?.push(r('dans:cartes', 'Mes cartes, les diagrammes et les cartes anciennes', 'moulin dans:cartes', 3),
            r('dans:trésors', 'les trésors de la famille (une lettre scellée ne se lit pas avant sa date)', 'tourte dans:trésors', 3),
            r('dans:corbeille', 'ce qui a été jeté et peut encore être remis', 'Durand dans:corbeille', 3));
    }
    /* 🔎 « fam » (lib/tout_chercher_fam.php) : lieux, famille, actes, métiers */
    {
        const fam = k => FAMILIES.find(f => f[0] === k)?.[3];
        fam('lieux')?.push(['terrain', 'Le terrain et les communes', [
            r('zone:"…"', 'les lieux dans une zone entourée au lasso sur la Carte (✏ Dessiner sur la carte, ou 🔎 dans la zone choisie)', 'zone:"45.1,1.2;45.3,1.2;45.2,1.5"', 2),
            r('altitude:', 'les lieux à 1000 m ou plus (altitude notée sur le lieu, ou le relief installé)', 'altitude:1000..', 2),
            r('avec:commune-disparue', 'les communes qui n’existent plus (fusionnées ou supprimées, d’après l’histoire des communes de l’INSEE)', 'avec:commune-disparue', 3)]]);
        fam('famille')?.push(['situations', 'Situations de famille', [
            r('avec:veuf', 'veuf ou veuve : le conjoint est mort avant lui ou elle', 'avec:veuf', 2),
            r('avec:jumeau', 'né le même jour qu’un frère ou une sœur', 'avec:jumeau', 2),
            r('rang:', 'le rang parmi les enfants : aîné, cadet, benjamin, unique', 'rang:aîné', 2),
            r('avec:famille-recomposee', 'des enfants de deux mariages', 'avec:famille-recomposee', 2),
            r('avec:enfant-naturel', 'né sans père connu, ou reconnu plus tard', 'avec:enfant-naturel', 3),
            r('avec:placement', 'placé, adopté, mis en nourrice', 'avec:placement', 3),
            r('avec:mariage-cousins', 'les époux ont un ancêtre commun', 'avec:mariage-cousins', 3),
            r('avec:implexe', 'un ancêtre qui revient plusieurs fois dans l’arbre', 'avec:implexe', 3)]]);
        fam('sources')?.push(['actes', 'Les actes', [
            r('acte:', 'le type d’acte : naissance, baptême, mariage, décès, notarial…', 'acte:mariage', 2),
            r('registre:', 'le registre : paroissial, état-civil, notarial…', 'registre:paroissial', 2),
            r('cité:', 'cité dans un acte comme parrain, témoin ou déclarant', 'cité:parrain', 2),
            r('signé:', 'a signé (oui) ou ne sait signer (non)', 'signé:non', 2),
            r('preuve:', 'où en est la preuve : prouvée, probable, possible, réfutée, à-vérifier', 'preuve:prouvee', 3),
            r('langue:', 'la langue de l’acte', 'langue:latin', 3),
            r('avec:mention-marginale', 'un acte avec une mention en marge', 'avec:mention-marginale', 3),
            r('avec:contradiction', 'un même événement noté avec des années ou des lieux différents', 'avec:contradiction', 3)]]);
        fam('personnes')?.push(['metiers', 'Métiers et condition', [
            r('famille-métier:', 'une famille de métiers : agriculture, artisanat, commerce, clergé…', 'famille-métier:agriculture', 2),
            r('avec:changement-metier', 'a eu au moins deux métiers différents', 'avec:changement-metier', 2),
            r('avec:metier-disparu', 'un métier qui n’existe plus guère', 'avec:metier-disparu', 3),
            r('avec:proprietaire', 'propriétaire (métier ou cadastre)', 'avec:proprietaire', 3),
            r('avec:noble · avec:clerge · avec:elu', 'noble, homme d’Église, maire ou élu', 'avec:elu', 3),
            r('avec:sait-lire', 'sait lire (degré d’instruction des registres matricules)', 'avec:sait-lire', 3),
            r('diplôme:', 'un diplôme : diplôme:oui pour n’importe lequel', 'diplôme:oui', 3)]]);
    }
    /* 🔎 « work » (lib/tout_chercher_work.php) : documents, militaire, biens, ADN, contexte, mon travail, qualité, la carte */
    {
        const fam = k => FAMILIES.find(f => f[0] === k)?.[3], sub = (k, s) => fam(k)?.find(x => x[0] === s)?.[2];
        sub('documents', 'sortes')?.push(r('pages:', 'le nombre de pages d’un document (pages rangées ensemble ; une image seule = 1 page ; un PDF n’est pas compté)', 'pages:2..', 3),
            r('durée:', 'la durée d’un son ou d’une vidéo, en minutes (mesurée à la première lecture)', 'durée:5..30', 3),
            r('avec:doublon-image', 'le même fichier d’image en double (sauf les paires dites « pas un doublon »)', 'avec:doublon-image', 3));
        fam('personnes')?.push(['militaire', 'Militaire, biens, ADN', [
            r('classe:', 'la classe de la fiche matricule', 'classe:1910..1915', 2),
            r('régiment:', 'le régiment ou l’unité (fiche matricule, parcours du poilu)', 'régiment:126', 2),
            r('avec:blessé', 'blessé ou gazé (parcours du poilu, fiche matricule)', 'avec:blessé', 2),
            r('avec:testament', 'a fait un testament (Héritages et successions) ; aussi les actes et les dossiers', 'avec:testament', 2),
            r('dot:', 'une dot ou un montant d’un acte, en euros d’aujourd’hui (même calcul que « Combien ça vaut ? », un ordre de grandeur)', 'dot:5000..', 3),
            r('avec:adn', 'testé ADN (un kit à son nom)', 'avec:adn', 3),
            r('cm:', 'l’ADN partagé avec une correspondance, en centimorgans', 'cm:100..400', 3),
            r('haplogroupe:', 'l’haplogroupe Y ou mitochondrial, par son début', 'haplogroupe:R1b', 3)]]);
        fam('dates')?.push(['contexte', 'Le contexte du jour', [
            r('liturgie:', 'un événement pendant le Carême ou l’Avent (Pâques calculée chaque année ; calendrier julien avant 1583)', 'liturgie:carême', 2),
            r('avec:même-jour', 'un événement le même jour qu’un événement de l’histoire (Wikidata, et l’Histoire de l’app)', 'avec:même-jour', 3),
            r('météo:', 'le temps du jour de l’événement : pluie, neige, gel, chaleur, sec (packs météo installés ; date exacte et lieu situé)', 'météo:neige', 3)]]);
        sub('travail', 'suivi')?.push(r('état-enquête:', 'les enquêtes en cours, en pause ou terminées, et leurs personnes', 'état-enquête:en-pause', 2),
            r('avec:tâche', 'une enquête avec un rappel pas encore fait', 'avec:tâche', 2),
            r('avec:pistes', 'des pistes à creuser (enquêtes, pistes trouvées par l’app)', 'avec:pistes', 2),
            r('avec:épinglé', 'une note rapide épinglée, ou un panier épinglé', 'avec:épinglé', 3),
            r('avec:vu-récemment', 'les fiches ouvertes ces derniers temps sur cet appareil', 'avec:vu-récemment', 2),
            r('importé:', 'ajouté par un import (les 20 derniers, qu’on peut encore annuler) ou par les archives en ligne', 'importé:gedcom', 3),
            r('saisi-par:', 'saisi par un compte de la famille (proposition acceptée ou saisie directe)', 'saisi-par:Mamie', 3),
            r('avec:acte-manquant', 'un ancêtre à qui il manque un acte (« Que manque-t-il ? »)', 'avec:acte-manquant', 2),
            r('avec:fin-de-ligne', 'un ancêtre sans parents connus, une branche fermée, un mur de brique', 'avec:fin-de-ligne', 2));
        fam('sources')?.push(['qualite', 'Qualité et doutes', [
            r('avec:incohérence', 'une alerte du Contrôle de la base (dates, âges, lieux…)', 'avec:incohérence', 2),
            r('avec:doublon', 'un doublon possible (Contrôle de la base)', 'avec:doublon', 2),
            r('avec:homonyme', 'quelqu’un d’autre porte le même prénom et le même nom', 'avec:homonyme', 2),
            r('avec:à-vérifier', 'dans la liste 📋 Doutes', 'avec:à-vérifier', 3),
            r('avec:hypothèse', 'une hypothèse en cours sur cette personne', 'avec:hypothèse', 3),
            r('avec:à-relire', 'une transcription lue mais pas encore relue', 'avec:à-relire', 3),
            r('rempli:', 'la fiche remplie à plus de N % (le même calcul que la fiche)', 'rempli:>80', 3)]]);
        sub('resultats', 'ranger')?.push(r('🗺 Carte', 'les lieux des personnes trouvées sur une carte ; un clic sur un lieu l’ajoute à la barre', 'MAZAUD', 2, {n: 'Voir'}));
        // 🌳 l'arbre des personnes trouvées ; 👁 l'historique des fiches ouvertes (lib/fiches_ouvertes.php : il commence à une date, dite en haut de l'aide)
        sub('resultats', 'ranger')?.push(r('🌳 Arbre', 'les liens de famille (parent, enfant, conjoint) entre les personnes trouvées, en diagramme ; « 📊 Ouvrir dans Mes diagrammes » le garde', 'VALOMBRE', 2, {n: 'Voir'}));
        sub('travail', 'suivi')?.push(r('avec:jamais-ouvert', 'les fiches jamais ouvertes depuis le début de l’historique des fiches ouvertes (sa date est dite en haut de cette aide) : les ouvertures plus anciennes ne sont pas connues', 'avec:jamais-ouvert', 2),
            r('avec:déjà-ouvert', 'les fiches ouvertes au moins une fois depuis le début de l’historique', 'avec:déjà-ouvert', 3),
            r('ouvert:', 'les fiches ouvertes ces 7 derniers jours (7j), ces 30 derniers jours (mois), ces 12 derniers mois (année), ou au moins une fois une année (2026)', 'ouvert:7j', 2),
            r('avec:jamais-regardé', 'jamais ouverte ET dans aucune de mes recherches enregistrées (les 12 premières, 500 personnes chacune) : une fiche qui n’a jamais été regardée de près', 'avec:jamais-regardé', 3));
    }
    /* 🔎 « c2 » (lib/tout_chercher_c2.php) : morts, fratries, mariages, Sosa, portraits, lettres, souvenirs */
    {
        const fam = k => FAMILIES.find(f => f[0] === k)?.[3];
        fam('personnes')?.push(['mort', 'La mort et la sépulture', [
            r('mort-à:', 'mort à l’hôpital, à l’hospice, en mer (lieu, adresse ou description du décès), à l’étranger, aux colonies (avant l’indépendance)', 'mort-à:hôpital', 2),
            r('avec:sépulture', 'une tombe notée (Cimetière), ou une inhumation avec son lieu', 'avec:sépulture', 2),
            r('avec:accident', 'la cause ou la description du décès dit un accident : noyé, chute, écrasé, foudroyé…', 'avec:accident', 2),
            r('mort-proche:', 'mort le même jour (jour) ou à 7 jours près (semaine) qu’un parent, un enfant, un frère, une sœur, son conjoint', 'mort-proche:semaine', 3),
            r('avec:mort-année-naissance-enfant', 'mort l’année de la naissance d’un de ses enfants', 'avec:mort-année-naissance-enfant', 3),
            r('avec:décès-groupés', 'au moins 3 décès au même lieu en 30 jours (dates complètes) : une épidémie locale ?', 'avec:décès-groupés', 3),
            r('avec:portrait · sans:portrait', 'avec ou sans portrait sur la fiche', 'sans:portrait', 2),
            r('avec:prénom-autre-sexe', 'un prénom donné surtout à l’autre sexe (fichier des prénoms de l’INSEE importé, sinon les prénoms de la base) : Jean-Marie', 'avec:prénom-autre-sexe', 3)]]);
        fam('famille')?.push(['fratries', 'Fratries, naissances et mariages', [
            r('avec:mariage-même-jour-fratrie', 'deux frères et sœurs mariés le même jour', 'avec:mariage-même-jour-fratrie', 2),
            r('écart-fratrie:', 'les parents dont le dernier enfant est né 20 ans ou plus après l’aîné', 'écart-fratrie:20..', 3),
            r('avec:enfant-tardif', 'un enfant à 45 ans ou plus (mère), 60 ans ou plus (père) ; âge-mère: trouve l’enfant', 'avec:enfant-tardif', 2),
            r('né-mariage-parents:', 'né le jour même (jour) ou le mois même (mois) du mariage de ses parents', 'né-mariage-parents:mois', 3),
            r('avec:posthume', 'né après la mort de son père', 'avec:posthume', 2),
            r('avec:enfant-trouvé', 'enfant trouvé, abandonné, pupille, de parents inconnus', 'avec:enfant-trouvé', 2),
            r('avec:né-hors-domicile', 'né ailleurs que là où ses parents habitaient cette année-là (résidence, domicile, recensement)', 'avec:né-hors-domicile', 3),
            r('délai-baptême:0..1', 'baptisé le jour même ou le lendemain de sa naissance', 'délai-baptême:0..1', 3),
            r('avec:épouse-plus-âgée', 'l’épouse est née avant son mari', 'avec:épouse-plus-âgée', 2),
            r('avec:veuf-épouse-veuve', 'les deux époux avaient perdu un conjoint avant ce mariage', 'avec:veuf-épouse-veuve', 3),
            r('avec:échange-mariages', 'deux frères et sœurs mariés à deux frères et sœurs d’une autre famille', 'avec:échange-mariages', 3),
            r('avec:mariage-village-époux', 'marié dans le village (de naissance) de l’époux, pas dans celui de l’épouse', 'avec:mariage-village-époux', 3),
            r('avec:contrat-mariage', 'un contrat de mariage (événement, ou acte de Héritages et successions)', 'avec:contrat-mariage', 2),
            r('avec:divorce', 'un divorce ou une séparation', 'avec:divorce', 2),
            r('durée-mariage:50..', 'plus de 50 ans de mariage', 'durée-mariage:50..', 3),
            r('avec:branche-éteinte', 'une descendance déclarée éteinte (Branches fermées)', 'avec:branche-éteinte', 3)]]);
        fam('parmi')?.push(['sosa', 'Les numéros Sosa', [
            r('avec:sosa-pair · avec:sosa-impair', 'les ancêtres de la personne de départ, côté père (pair) ou côté mère (impair, avec elle-même)', 'avec:sosa-pair', 2),
            r('chemins:', 'un ancêtre présent 3 fois ou plus chez la personne de départ (implexe)', 'chemins:3..', 3)]]);
        fam('documents')?.push(['cites', 'Lettres et souvenirs', [
            r('avec:lettre', 'cité dans une lettre ou une carte postale (fiche liée, visage nommé, expéditeur, destinataire)', 'avec:lettre', 2),
            r('avec:mémoire', 'un souvenir de la Mémoire familiale rattaché à la personne', 'avec:mémoire', 2)]]);
        fam('sources')?.push(['actes-vie', 'Naissance, baptême, âge', [
            r('sans:naissance · sans:baptême', 'un baptême sans naissance notée, ou une naissance sans baptême', 'sans:naissance', 3),
            r('avec:âge-différent', 'l’âge écrit au décès (« âgé de 54 ans ») n’est pas l’âge calculé', 'avec:âge-différent', 3)]]);
    }
    /* 🔎 « c3 » (lib/tout_chercher_c3.php) : lieux de vie, métiers, sources, documents, génération */
    {
        const fam = k => FAMILIES.find(f => f[0] === k)?.[3], sub = (k, s) => fam(k)?.find(x => x[0] === s)?.[2];
        sub('lieux', 'bouger')?.push(r('avec:exode-rural', 'né dans un village (moins de 2 000 habitants), un événement plus tard dans une ville (10 000 et plus) ; la population d’aujourd’hui, celle du répertoire des lieux', 'avec:exode-rural', 2),
            r('avec:retour-village', 'mort ou inhumé là où il est né, après un événement ailleurs', 'avec:retour-village', 2),
            r('avec:enfants-lieux-différents', 'des parents dont les enfants (2 et plus) sont nés chacun dans un lieu différent', 'avec:enfants-lieux-différents', 3),
            r('même-adresse:"…"', 'la même adresse, dans le même lieu, que quelqu’un (événements, recensements)', 'même-adresse:"Jean MAZAUD"', 3));
        sub('lieux', 'ou')?.push(r('département:', 'le département du lieu ; un ancien nom (Seine-et-Oise, Basses-Pyrénées, Mont-Blanc…) ne vaut que pour les années où il a existé', 'département:"Seine-et-Oise" année:1850..1900', 2));
        sub('lieux', 'flou')?.push(r('sans:coordonnees dans:lieux', 'les lieux eux-mêmes, sans coordonnées sur la carte', 'sans:coordonnees dans:lieux', 3));
        sub('personnes', 'vie')?.push(r('métier-comme:', 'le même métier que le père, la mère ou un grand-père', 'métier-comme:père', 2),
            r('domaine-métier:', 'un domaine du dictionnaire des métiers anciens : eau, forêt, mine, route, terre, fer…', 'domaine-métier:eau', 2),
            r('métiers:', 'le nombre de métiers différents notés (6 au plus sont comptés)', 'métiers:3..', 3),
            r('avec:métier-différent-fratrie', 'un métier qu’aucun de ses frères et sœurs n’a', 'avec:métier-différent-fratrie', 3),
            r('avec:femme-métier', 'une femme avec un métier noté (pas « ménagère », pas « sans profession »)', 'avec:femme-métier', 2),
            r('service:', 'garde national, pompier, soldat de carrière (le métier écrit, la fiche matricule)', 'service:pompier', 3));
        sub('sources', 'preuves')?.push(r('avec:une-seule-source', 'une seule source pour toute la fiche et ses événements', 'avec:une-seule-source', 2),
            r('avec:lien-image', 'une citation qui donne le lien de la vue en ligne de l’acte', 'avec:lien-image', 2),
            r('avec:relevé', 'trouvé par un relevé, une table ou une source indirecte, et pas d’acte original noté', 'avec:relevé', 3),
            r('avec:date-recensement', 'la naissance n’est datée que par un recensement (aucun acte de naissance ou de baptême cité)', 'avec:date-recensement', 3),
            r('avec:autre-arbre', 'venu d’un témoignage, d’un arbre en ligne, d’un compte de la famille ou de l’arbre FamilySearch', 'avec:autre-arbre', 3),
            r('transcrit-par:', 'la transcription : à la main, lue par l’IA, lue par l’OCR', 'transcrit-par:ia', 3));
        sub('documents', 'sortes')?.push(r('datée-par:', 'une photo datée dans 🕵️ Enquête photo par la mode ou le photographe (« -sûr » : indice prouvé ou probable)', 'datée-par:photographe', 3),
            r('ocr:"…"', 'un mot dans le texte reconnu par l’OCR', 'ocr:"moulin"', 2),
            r('avec:voix', 'un son ou une vidéo de la personne', 'avec:voix', 2),
            r('avec:trop-petit', 'une image trop petite pour imprimer (pas même un A6 à 300 ppp)', 'avec:trop-petit', 3));
        sub('parmi', 'arbre')?.push(r('génération:', 'la génération depuis la personne de départ (5 : Sosa 16 à 31)', 'génération:5', 2),
            r('cousins:"…" + Générations', 'même ancêtre que quelqu’un à moins de N générations : cousins, et le nombre de générations du volet', 'cousins:"Jean MAZAUD"', 3),
            r('avec:isolé', 'ni parents, ni conjoint, ni enfants dans la base', 'avec:isolé', 2));
        sub('dates', 'saisie')?.push(r('ajouté:semaine · mois · année', 'ajouté cette semaine, ce mois-ci, cette année', 'ajouté:semaine', 2));
    }
    /* 🔎 « c1 » (lib/tout_chercher_c1.php) : surnoms, prénoms reçus, enfants, remariages, distances, sources, couleurs */
    {
        const fam = k => FAMILIES.find(f => f[0] === k)?.[3];
        fam('personnes')?.push(['prenoms-c1', 'Surnoms et prénoms', [
            r('surnom:', 'un surnom (« dit … », variante surnom, souvenir, événement NICK) ; surnom:oui ou avec:surnom : tous ceux qui en ont un', 'surnom:"Pitou"', 2),
            r('avec:surnom', 'tous ceux qui ont un surnom', 'avec:surnom', 1),
            r('prénom-reçu:', 'd’où vient le prénom (le même calcul que 👶 Transmission des prénoms) : frère (un frère ou une sœur mort avant), parrain, grand-parent, parent, oncle, saint', 'prénom-reçu:frère', 2),
            r('prénom-époque:', 'premier prénom rare (porté une seule fois) ou courant (parmi les 10 plus portés) pour son sexe et ses 50 ans, dans ta généalogie (au moins 20 naissances)', 'prénom-époque:rare', 3),
            r('sans:sexe · sans:nom', 'les fiches sans sexe noté, ou sans nom de famille', 'sans:nom', 2)]]);
        fam('famille')?.push(['enfants-c1', 'Enfants, veuvages et remariages', [
            r('enfants-morts:', 'le nombre d’enfants morts avant 5 ans (dates de naissance et de décès connues)', 'enfants-morts:3..', 2),
            r('petits-enfants:', 'le nombre de petits-enfants', 'petits-enfants:20..', 2),
            r('avec:morte-en-couches', 'une mère morte au plus 42 jours après une naissance, ou dont la cause du décès dit « en couches »', 'avec:morte-en-couches', 2),
            r('avec:survécu-à-ses-enfants', 'tous ses enfants sont morts avant lui (dates de décès connues)', 'avec:survécu-à-ses-enfants', 2),
            r('avec:remarié-dans-l-année', 'remarié moins d’un an après la mort de son conjoint', 'avec:remarié-dans-l-année', 2),
            r('avec:demi-frère', 'au moins un demi-frère ou une demi-sœur (un seul parent en commun)', 'avec:demi-frère', 2),
            r('avec:doubles-noces', 'deux mariages le même jour au même endroit (date complète)', 'avec:doubles-noces', 3),
            r('avec:né-avant-le-mariage', 'né avant le mariage de ses parents (reconnu, légitimé)', 'avec:né-avant-le-mariage', 2),
            r('mois-après-mariage:', 'l’enfant né N mois après le mariage de ses parents (..7 : moins de 8 mois)', 'mois-après-mariage:..7', 2),
            r('avec:mort-dans-l-année-du-mariage', 'mort moins d’un an après son mariage', 'avec:mort-dans-l-année-du-mariage', 3),
            r('avec:centenaire', 'mort à 100 ans ou plus (comme âge-décès:100..) ; plus de 90 ans : âge-décès:90..', 'avec:centenaire', 1),
            r('âge-en:', 'l’âge pendant une année, vivant cette année-là (sans année : 1789, la Révolution)', 'âge-en:"1789:20..30"', 3)]]);
        fam('parmi')?.push(['liens-c1', 'Parrains et anniversaires', [
            r('parrain-de:"…"', 'le parrain ou la marraine de quelqu’un (témoins du baptême, liens notés)', 'parrain-de:"Jean MAZAUD"', 2),
            r('même-anniversaire:"…"', 'né le même jour de l’année que quelqu’un', 'même-anniversaire:"Jean MAZAUD"', 3),
            r('actes-témoin:', 'témoin, parrain ou marraine dans N actes ou plus', 'actes-témoin:5..', 3)]]);
        fam('lieux')?.push(['distances-c1', 'Distances et pays', [
            r('sans:migration', 'né et mort au même endroit (le contraire de avec:migration)', 'sans:migration', 2),
            r('lieux-de-vie:', 'le nombre de lieux différents dans sa vie', 'lieux-de-vie:4..', 2),
            r('conjoint-km:', 'conjoint né à cette distance (km, coordonnées des lieux de naissance)', 'conjoint-km:50..', 3),
            r('avec:conjoint-même-village', 'conjoint né dans le même village', 'avec:conjoint-même-village', 2),
            r('mort-loin:', 'mort à cette distance (km) du dernier lieu de vie noté avant', 'mort-loin:100..', 3),
            r('avec:changé-de-pays', 'un lieu (de la personne, ou le lieu lui-même) passé d’un pays à un autre depuis 1816 (frontières CShapes, à 3 km près)', 'avec:changé-de-pays', 3)]]);
        fam('sources')?.push(['cotes-c1', 'Cotes et citations', [
            r('sans:cote', 'une source sans cote', 'sans:cote', 2),
            r('citations:', 'une source citée N fois (citations:1 : une seule fois)', 'citations:1', 2),
            r('type:acte sans:texte', 'l’image de l’acte n’est pas encore transcrite', 'type:acte sans:texte', 1)]]);
        fam('documents')?.push(['teinte-c1', 'Couleur et personnes nommées', [
            r('teinte:', 'en couleur ou en noir et blanc (sépia compris), d’après l’empreinte calculée par 🔍 Images semblables', 'teinte:noir-et-blanc', 2),
            r('sans:personne', 'une photo où personne n’est nommé (ni fiche liée, ni visage nommé)', 'sans:personne', 2)]]);
        fam('travail')?.push(['paniers-c1', 'Paniers et étiquettes', [
            r('avec:panier', 'dans un panier, n’importe lequel (panier:"…" pour un panier précis)', 'avec:panier', 2),
            r('avec:étiquette', 'avec une étiquette, n’importe laquelle (étiquette:"…" pour une étiquette précise)', 'avec:étiquette', 2),
            r('modifié:', 'modifié depuis une date : modifié:2026-01..', 'modifié:mois', 2)]]);
    }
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
            ${ext.fichesOuvertes && !document.body.classList.contains('is-kiosk') ? `<p class="tc-note tc-hist">👁 <span data-fo-since>${esc(ext.fichesOuvertes.sinceText())}</span></p>` : ''}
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
