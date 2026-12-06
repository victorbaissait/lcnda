<?php
// 🪄 Créer son trésor (tests/test-tresors-creer-mon.js) : l'arbre d'essai des Trésors (tests/tresors-design-seed.php, familles fictives
// MAZAUD, LACOMBE, DURAND, VALOMBRE ; Léa MAZAUD et ses parents vivants) + une fiche confidentielle (Catherine VALOMBRE) et le lieu Valombre.
ob_start(); require __DIR__ . '/tresors-design-seed.php'; ob_end_clean();
$db = db();
$id = (int) $db->query("SELECT id FROM persons WHERE living_status<>'living' ORDER BY id LIMIT 1 OFFSET 2")->fetchColumn();
$db->prepare("UPDATE persons SET first_name='Catherine', last_name='VALOMBRE', is_private=1 WHERE id=?")->execute([$id]);
$db->prepare('INSERT INTO places(name, latitude, longitude, country) VALUES(?,?,?,?)')->execute(['Valombre', 44.1, 0.5, 'France']);
echo 'ok';
