<?php
declare(strict_types=1);

/**
 * 🖥️ Sauvegarde vers un autre ordinateur de la maison : la SEULE adresse de PHP qu'un appareil de la sorte « sauvegarde » peut
 * joindre (la porte du wifi, electron/lan-gate.js, et lib/reseau_local.php refusent tout le reste ; l'appareil a été accepté sur
 * CET ordinateur avec le code à 6 chiffres affiché sur les deux écrans). Six actions : info (copies gardées, place), have (« lesquels
 * as-tu ? »), bundle (petits fichiers d'un coup), part (gros fichier par morceaux, repris au bon endroit), copy (la liste des blocs
 * d'une copie ; garde les N dernières sans jamais effacer un bloc encore utilisé), get (une tranche, pour revenir à une copie).
 * Tout arrive CHIFFRÉ, sous des noms opaques (la clé de secours reste sur l'ordinateur qui envoie) : cet ordinateur ne voit ni les
 * noms ni le contenu. Réception coupée au départ ; place limitée (50 Go par défaut). Code : lib/sauvegarde_reseau.php (sr_rx_main).
 */
require __DIR__ . '/lib/bootstrap.php';
require_once __DIR__ . '/lib/inattendues3.php';
i3_rx_main();
