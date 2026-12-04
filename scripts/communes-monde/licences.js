'use strict';
/**
 * 🏘 Communes du monde : les licences OUVERTES acceptées pour un jeu geoBoundaries (texte exact de « boundaryLicense » dans ses
 * métadonnées → mention courte et adresse de la licence). Un jeu sous une autre licence n'est JAMAIS mis dans un pack
 * (build.js s'arrête ; catalogue.js ne le propose pas) : « Other - Direct Permission », « Other - Humanitarian », licences propres
 * d'un institut (swisstopo, INE…), licences non lues (Korea Open Government License, Singapore Open Data License, CC BY 2.5 India,
 * Pixabay) restent dehors.
 */
/** les licences ouvertes acceptées (texte exact de geoBoundaries → mention courte et adresse) */
const OUVERTES = {
    'Open Data Commons Open Database License 1.0': ['ODbL 1.0', 'https://opendatacommons.org/licenses/odbl/1-0/'],
    'Public Domain': ['domaine public', ''],
    'CC0 1.0 Universal (CC0 1.0) Public Domain Dedication': ['CC0 1.0', 'https://creativecommons.org/publicdomain/zero/1.0/'],
    'Creative Commons Attribution 4.0 International (CC BY 4.0)': ['CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/'],
    'Creative Commons Attribution 4.0 (CC BY 4.0)': ['CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/'],
    'Creative Commons Attribution 3.0 Intergovernmental Organisations (CC BY 3.0 IGO)': ['CC BY 3.0 IGO', 'https://creativecommons.org/licenses/by/3.0/igo/'],
    'Creative Commons Attribution 3.0 License': ['CC BY 3.0', 'https://creativecommons.org/licenses/by/3.0/'],
    'Creative Commons Attribution 2.5 Generic': ['CC BY 2.5', 'https://creativecommons.org/licenses/by/2.5/'],
    'Creative Commons Attribution-ShareAlike 2.0': ['CC BY-SA 2.0', 'https://creativecommons.org/licenses/by-sa/2.0/'],
    'Creative Commons Attribution-ShareAlike 3.0 Unported': ['CC BY-SA 3.0', 'https://creativecommons.org/licenses/by-sa/3.0/'],
    'Creative Commons Attribution-ShareAlike 4.0 International License': ['CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0/'],
    'Open Government Licence v3.0': ['Open Government Licence v3.0', 'https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/'],
    'Open Government Canada 2.0': ['Open Government Licence – Canada 2.0', 'https://open.canada.ca/en/open-government-licence-canada'],
    'Data license Germany - Attribution - Version 2.0': ['dl-de/by-2-0', 'https://www.govdata.de/dl-de/by-2-0'],
    'Etalab Open License 2.0': ['Licence Ouverte 2.0', 'https://www.etalab.gouv.fr/licence-ouverte-open-licence/'],
    'Open Data Commons Public Domain Dedication and License (PDDL) v1.0': ['PDDL 1.0', 'https://opendatacommons.org/licenses/pddl/1-0/'],
    'Open Data Commons Attribution License 1.0': ['ODC-By 1.0', 'https://opendatacommons.org/licenses/by/1-0/'],
};
module.exports = {OUVERTES};
