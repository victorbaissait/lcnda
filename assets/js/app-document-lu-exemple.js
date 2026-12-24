/* LCNDA — 📄 « Un document » : les exemples inventés (« Essayer avec un exemple »), chargés seulement quand on les demande.
 * Tout y est inventé : personnes, lieux, cotes. LCNDA_DOC_DEMO(2) : un rapport ; (3) : une version plus récente du même rapport ;
 * ('livre') : un livre d'histoire locale. Rien n'est rangé dans la base (heritage-document-lu*.js, D.demo). */
window.LCNDA_DOC_DEMO = version => {
    if (version === 'livre') return window.LCNDA_DOC_LIVRE();
    const N = [], v3 = version > 2; let page = 1; const p = n => { page = n; }, h = (lvl, text) => N.push({t: 'h', lvl, text, page}), t = (k, text) => N.push({t: k, text, page}), li = (...l) => l.forEach(x => t('li', x)), tab = (...rows) => N.push({t: 'table', rows, page});
    h(1, 'Étienne Mazaud, tailleur de pierre');
    t('p', 'Enquête sur un ancêtre dont on ne connaît ni le village ni les parents. Rapport préparé à partir de six mois de recherches.');
    t('p', v3 ? 'Version 3, 20 décembre 2026' : 'Version 2, 12 novembre 2026');
    t('cap', 'Document inventé pour essayer l’outil : ces personnes, ces lieux et ces cotes n’existent pas.');
    p(2); h(2, 'L’essentiel');
    t('p', 'Étienne Mazaud arrive à Valombre vers 1805. Il y épouse Jeanne Lacombe le 9 février 1808, taille la pierre du pont neuf, et meurt le 14 mars 1831, dans sa maison du faubourg du Pont.');
    t('p', v3 ? 'On sait maintenant d’où il vient : son baptême est à Grandval.' : 'On ne sait pas d’où il vient. Une lettre de famille parle de Grandval : c’est la meilleure piste.');
    h(3, 'Comment lire les degrés'); li('Établi : un acte le dit.', 'Probable : plusieurs indices vont dans le même sens.', 'Hypothèse : une idée à vérifier, rien de plus.', 'Inconnu : aucun document ne répond.');
    h(3, 'Ce que je ne sais pas'); if (!v3) li('Son village de naissance, de façon prouvée.', 'Le nom de sa mère.'); li('Où il se trouvait entre 1801 et 1805.');
    p(3); h(2, 'Les faits, un par un, avec leur preuve');
    tab(['Question', 'Ce qu’on peut dire', 'Degré', 'Preuve'],
        ['Prénom', 'Étienne, dans tous les actes', 'Établi', 'P1 à P5'], ['Nom', 'Mazaud ; « Mazeau » en 1808, « Masaud » en 1831', 'Établi', 'P1, P4'],
        ['Naissance', v3 ? '4 mai 1778, à Grandval' : 'Vers 1778, d’après son âge au mariage', v3 ? 'Établi' : 'Probable', v3 ? 'P6' : 'P1'],
        ['Lieu de naissance', v3 ? 'Grandval : son baptême y est' : 'Grandval, si la lettre parle bien de lui', v3 ? 'Établi' : 'Hypothèse', v3 ? 'P6' : 'P5'],
        ['Père', 'Léonard Mazaud, maçon, mort avant 1808', 'Établi', 'P1'], ['Mère', v3 ? 'Marie Rochebrune' : 'Son nom n’est écrit nulle part', v3 ? 'Établi' : 'Inconnu', v3 ? 'P6' : ''],
        ['Métier', 'Tailleur de pierre, puis entrepreneur', 'Établi', 'P1 à P4'], ['Mariage', '9 février 1808, avec Jeanne Lacombe', 'Établi', 'P1'], ['Enfants', 'Rose, Martial, Antoine', 'Établi', 'P2, P3'],
        ['Domicile', '« au faubourg du Pont », de 1809 à 1831', 'Établi', 'P2 à P4'], ['Décès', '14 mars 1831, à Valombre', 'Établi', 'P4'], ['Savait-il signer ?', 'Oui : il signe « E. Mazaud » en 1808', 'Établi', 'P1']);
    p(4); h(2, 'Chronologie');
    tab(['Date', 'Événement', 'Source'],
        [v3 ? '4 mai 1778' : 'Vers 1778', v3 ? 'Naissance et baptême d’Étienne Mazaud à Grandval' : 'Naissance d’Étienne Mazaud, peut-être à Grandval', v3 ? 'P6' : 'P1, P5'], ['1801', 'Le chantier du pont de Grandval s’arrête : les tailleurs de pierre partent.', 'histoire locale'],
        ['Vers 1805', 'Il arrive à Valombre avec deux compagnons, Martin Durand et Pierre Montredon.', 'P5'], ['9 févr. 1808', 'Mariage d’Étienne Mazaud et de Jeanne Lacombe', 'P1'], ['22 juin 1809', 'Naissance de Rose, leur fille aînée', 'P2'],
        ['3 janv. 1812', 'Naissance de Martial', 'P3'], ['17 oct. 1815', 'Naissance d’Antoine', 'P3'], ['1818', 'Il travaille au pont neuf de Valombre, comme entrepreneur.', 'registre des travaux'], ['14 mars 1831', 'Mort d’Étienne Mazaud, faubourg du Pont', 'P4'], ['1836', 'Sa veuve et Antoine vivent encore au faubourg du Pont.', 'recensement']);
    p(5); h(2, 'Les actes'); h(3, 'P1. Le mariage, 9 février 1808'); t('cap', 'AD, 3 E 214, image 88, acte 5. Commune de Valombre.');
    t('q', 'L’an mil huit cent huit et le neuf février, par devant nous Simon Boisredon maire de Valombre, sont comparus Étienne Mazeau tailleur de pierre, âgé de trente ans, fils majeur de défunt Léonard Mazeau maçon et de [illisible], et Jeanne Lacombe âgée de vingt-quatre ans, fille de Pierre Lacombe laboureur, en présence de Martin Durand et de Pierre Montredon, tailleurs de pierre, amis de l’époux, lesquels ont signé avec nous, sauf l’épouse qui a dit ne savoir.');
    h(4, 'Ce que l’acte prouve'); li('Étienne a trente ans en 1808 : il est né vers 1778.', 'Son père s’appelait Léonard, et il était déjà mort.', 'Ses deux témoins sont du même métier que lui.');
    h(4, 'Ce que l’acte ne prouve pas'); li('Son lieu de naissance : la ligne est restée blanche.');
    p(6); h(3, 'P2. Naissance de Rose, 22 juin 1809'); t('cap', 'AD, 3 E 215, image 41, acte 63.');
    t('q', 'Le vingt-trois juin mil huit cent neuf, Catherine Rochebrune sage-femme nous a présenté Rose, née hier au faubourg du Pont, fille d’Étienne Mazaud tailleur de pierre et de Jeanne Lacombe son épouse.');
    h(3, 'P3. Naissances de Martial et d’Antoine, 1812 et 1815'); t('cap', 'AD, 3 E 216, images 12 et 187.'); t('p', 'Martial naît le 3 janvier 1812, Antoine le 17 octobre 1815. Le père signe les deux actes.');
    p(7); h(3, 'P4. Le décès, 14 mars 1831'); t('cap', 'AD, 3 E 221, image 30, acte 17.');
    t('q', 'Le quinze mars mil huit cent trente et un, Martin Durand et Antoine Mazaud fils du défunt nous ont déclaré que Étienne Masaud entrepreneur, âgé de cinquante-trois ans, époux de Jeanne Lacombe, est décédé hier à six heures du matin en sa maison du faubourg du Pont.');
    h(4, 'Ce que l’acte prouve'); li('Il est mort le 14 mars. Le 15 est le jour de la déclaration.');
    h(3, 'P5. La lettre de Grandval, vers 1820'); t('cap', 'Papiers de famille, lettre sans date, photo 3.');
    t('q', 'Ton frère Étienne, qui est au pont de Valombre avec Durand et Montredon, ne nous écrit plus depuis la mort de notre père.');
    t('p', 'La lettre est signée Léonard Mazaud, le jeune. Si c’est bien son frère, la famille vient de Grandval.');
    if (v3) { h(3, 'P6. Le baptême, 4 mai 1778'); t('cap', 'AD, 4 E 96, image 214. Paroisse de Grandval.'); t('q', 'Le quatre may mil sept cent soixante dix huit a été baptisé Étienne, né ce jour, fils de Léonard Mazaud maçon et de Marie Rochebrune sa femme, parrain Étienne Durand, marraine Rose Rochebrune.'); }
    p(8); h(2, 'Les gens autour de lui');
    tab(['Nom', 'Qui c’est', 'Né', 'Mort', 'Degré', 'Preuve'],
        ['Martin Durand', 'Tailleur de pierre, témoin en 1808, déclarant en 1831', 'vers 1776', 'après 1831', 'Établi', 'P1, P4'], ['Pierre Montredon', 'Tailleur de pierre, témoin en 1808', '', '', 'Établi', 'P1'], ['Léonard Mazaud, le jeune', 'Signe la lettre de Grandval, peut-être son frère', '', 'après 1820', 'Hypothèse', 'P5'], ['Simon Boisredon', 'Maire de Valombre, il marie Étienne en 1808', '', '', 'Établi', 'P1'], ['Catherine Rochebrune', 'Sage-femme, elle présente Rose en 1809', '', '', 'Établi', 'P2']);
    t('p', 'Martin Durand est la meilleure piste. S’il vient de Grandval, Étienne en vient sans doute aussi.');
    p(9); h(2, 'Ce que je n’ai pas trouvé'); li('Son baptême à Valombre entre 1770 et 1785 : tous les registres sont lus, il n’y est pas.', 'Un contrat de mariage : la table des contrats de Valombre ne donne ni Mazaud ni Lacombe entre 1807 et 1809.');
    h(2, 'Toutes les façons d’écrire son nom'); tab(['Date', 'Document', 'Graphie'], ['9 février 1808', 'P1, mariage', 'Mazeau'], ['22 juin 1809', 'P2, naissance de Rose', 'Mazaud'], ['Vers 1820', 'P5, lettre', 'Mazaud'], ['15 mars 1831', 'P4, décès', 'Masaud']);
    p(10); h(2, 'Où chercher'); const O = [['Cote', 'Intitulé', 'Ce que j’en attends', 'Priorité']]; if (!v3) O.push(['4 E 96', 'Registres paroissiaux de Grandval, 1770-1792', 'Son baptême, et le nom de sa mère', '1']);
    O.push(['2 Q 88', 'Table des décès du bureau de Valombre, 1825-1835', 'Sa succession : ses biens et ses héritiers', '1'], ['2 O 512', 'Travaux du pont neuf de Valombre, 1816-1820', 'Les paiements, et peut-être son village d’origine', '2'], ['3 U 7/41', 'Justice de paix de Valombre, 1805-1808', 'Un acte de notoriété avant le mariage', '3']); tab(...O);
    h(3, 'À faire'); if (v3) li('Chercher le mariage de Léonard Mazaud et de Marie Rochebrune à Grandval, avant 1778.'); else li('Lire les baptêmes de Grandval, de 1776 à 1780, en cherchant Mazaud, Mazeau et Masaud.'); li('Chercher Martin Durand dans les mêmes registres.', 'Demander à la mairie de Valombre le dossier du pont neuf.');
    p(11); h(2, 'Ce qui était faux, et que j’ai corrigé');
    tab(['La version 1 disait', 'C’est', 'Comment je m’en suis aperçu'], ['Étienne est mort le 15 mars 1831.', 'Le 14 mars. Le 15 est la déclaration.', 'Relecture de P4'], ['Rose est née à Grandval.', 'À Valombre, au faubourg du Pont', 'L’image de P2']);
    h(2, 'Lettres prêtes'); h(3, 'Lettre 1. Mairie de Valombre'); t('p', 'Bonjour, je cherche le dossier des travaux du pont neuf de Valombre, entre 1816 et 1820. Mon ancêtre Étienne Mazaud y travaillait comme entrepreneur. Gardez-vous les marchés, les états de paiement ou la liste des ouvriers ? Merci d’avance pour votre aide.');
    p(12); h(2, 'Sources'); li('Archives départementales, état civil de Valombre : 3 E 214 à 3 E 221.', 'Papiers de famille : une lettre de Grandval, sans date, photographiée recto et verso.', '« Le pont neuf de Valombre », bulletin de la commune, 1932, p. 14 à 19.');
    return N;
};
/* un livre d'histoire locale, inventé lui aussi : deux pages de garde, puis la page 1 */
window.LCNDA_DOC_LIVRE = () => {
    const N = []; let page = 1; const p = n => { page = n; }, h = (lvl, text) => N.push({t: 'h', lvl, text, page}), t = (...l) => l.forEach(x => N.push({t: 'p', text: x, page})), tab = (...rows) => N.push({t: 'table', rows, page});
    h(1, 'Valombre, son pont et ses moulins'); t('Par Antoine Rochebrune, instituteur', '1912'); N.push({t: 'cap', text: 'Livre inventé pour essayer l’outil : ces personnes et ces lieux n’existent pas.', page});
    p(2); t('Tiré à deux cents exemplaires pour les habitants de la commune.');
    p(3); h(2, 'Le bourg et ses hameaux'); t('Valombre comptait cent douze maisons en 1793. La plupart bordaient la rue du Four, qui montait de la rivière à la halle.', 'Le faubourg du Pont n’existait pas encore. Il naquit avec le chantier du pont neuf, quand les ouvriers venus d’ailleurs y bâtirent leurs maisons.', 'Le hameau des Combes appartenait presque tout entier aux Lacombe, laboureurs de père en fils.');
    p(4); h(2, 'Le pont neuf'); t('Les travaux commencèrent en avril 1818. Le conseil les confia à Étienne Mazaud, tailleur de pierre, qui habitait déjà le faubourg.', 'Mazaud n’était pas du pays. Les anciens disaient qu’il était venu de Grandval avec deux camarades, à pied, ses outils sur le dos.', 'Le pont fut ouvert aux charrettes le 12 septembre 1820. On y passa ce jour-là sans payer.');
    p(5); h(2, 'La crue de 1827'); t('Dans la nuit du 3 au 4 octobre 1827, la rivière emporta le moulin du bas et onze maisons. Le pont neuf tint bon.', 'Pierre Lacombe perdit sa grange et deux bœufs. Martin Durand, tailleur de pierre, sauva une famille entière avec une échelle.', 'Le maire fit planter des peupliers le long de la berge l’année suivante.');
    p(6); h(2, 'Les meuniers'); t('Le moulin du Gué resta aux mains des Rochebrune de 1762 à 1840. Jean Rochebrune le céda alors à son gendre.', 'Le moulin du bas, lui, ne fut jamais reconstruit. On en voyait encore la roue vers 1850.');
    p(7); h(2, 'Les maires de Valombre'); tab(['Nom', 'Métier', 'Années'], ['Simon Boisredon', 'notaire', '1800 à 1815'], ['Jacques Grandval', 'marchand', '1815 à 1830'], ['Pierre Durand', 'aubergiste', '1830 à 1848'], ['Antoine Mazaud', 'entrepreneur', '1848 à 1860']);
    p(8); h(2, 'Quelques familles'); t('Mazaud. Tailleurs de pierre, puis entrepreneurs. Le premier du nom mourut au faubourg en 1831. Son fils Antoine Mazaud fut maire.', 'Lacombe. Laboureurs aux Combes depuis au moins 1680. Jeanne Lacombe épousa Étienne Mazaud en 1808.', 'Durand. Aubergistes et tailleurs de pierre. Rien ne dit que les deux branches soient parentes.');
    return N;
};
/* qui a fait chaque exemple, où est la page 1, les noms à chercher ; ce que la fiche inventée sait déjà (« Déjà sur sa fiche », « Sa fiche dit autre chose ») */
window.LCNDA_DOC_PAR = {2: {q: 'gens', nom: 'Rose Montredon', an: '2026', p1: 1, noms: ''}, 3: {q: 'gens', nom: 'Rose Montredon', an: '2026', p1: 1, noms: ''}, livre: {q: 'livre', nom: 'Antoine Rochebrune', an: '1912', p1: 3, noms: 'Mazaud, Lacombe, Durand'}};
window.LCNDA_DOC_FICHE = {mariage: ['9 février 1808', '9 févr. 1808'], mort: ['15 mars 1831'], 'fait|metier': ['Tailleur de pierre'], prenom: ['Étienne']};
