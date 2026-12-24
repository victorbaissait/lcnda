<?php
declare(strict_types=1);

/**
 * 🔗 La SEULE adresse que joint le lien avec une app d’IA de cet ordinateur (electron/lien-ia.js). Éteinte au départ ; chaque demande
 * est signée avec le jeton montré une seule fois (lib/trouvailles_porte.php), sinon « Refusé ». Quatre demandes : etat, fiche (celle
 * que tu as ouverte pour l’IA, jamais une personne vivante ni confidentielle), deposer (des lignes « à vérifier », rien n’est rangé),
 * avancement. Code : lib/trouvailles_lien.php (trvl_main).
 * Elle passe par api.php seulement pour avoir ses protections (vivants, confidentiel) : trvl_main() répond dès la première ligne et
 * s’arrête là, aucune autre action de l’app n’est joignable d’ici.
 */
define('LCNDA_LIEN_IA', true);
require __DIR__ . '/api.php';
