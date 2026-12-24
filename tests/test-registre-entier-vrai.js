/* LCNDA — 📚 « Tout un registre », la suite de test-registre-entier.js, à l'écran, avec un registre (inventé) donné pour de vrai :
 * un .zip de photos avec son tableau et ses zones, l'envoi coupé puis repris, la vérification gardée, les fiches, la mise à jour, tout défaire ;
 * un envoi arrêté puis repris le lendemain ; un PDF, un tableau collé, des photos déjà dans l'app, un recueil déjà fait, les portes d'entrée ;
 * en consultation, au téléphone. Deux fichiers pour que chacun reste court. Lancer : node tests/test-registre-entier-vrai.js (sauté avec NO_BROWSER=1) */
'use strict';
process.env.RGT_ECRAN = process.env.RGT_ECRAN || 'vrai,reprise,autres,invite';
require('./test-registre-entier.js');
