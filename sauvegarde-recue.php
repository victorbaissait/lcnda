<?php
declare(strict_types=1);

/**
 * 🖥️ Sauvegarde vers un autre ordinateur de la maison : la SEULE adresse de PHP qu'un appareil de la sorte « sauvegarde » peut
 * joindre (la porte du wifi, electron/lan-gate.js, et lib/reseau_local.php refusent tout le reste ; l'appareil a été accepté sur
 * CET ordinateur avec le code à 6 chiffres affiché sur les deux écrans). Trois actions : où en est la copie (state), la suite
 * (put, reprise au bon endroit), fin et vérification (done : empreinte SHA-256, garde les N dernières). La copie arrive CHIFFRÉE
 * (AES-256, clé de secours restée sur l'ordinateur qui envoie) : cet ordinateur ne peut pas la lire. Réception coupée au départ
 * (Réglages → 🖥️ Sauvegarde vers un autre ordinateur → « Recevoir les sauvegardes »). Code : lib/inattendues3.php (i3_rx_main).
 */
require __DIR__ . '/lib/bootstrap.php';
require_once __DIR__ . '/lib/inattendues3.php';
i3_rx_main();
