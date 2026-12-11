<?php
// Les données de tests/test-tout-chercher-vues-histoire.js, après tests/prendre-depuis-seed.js : une petite famille DURAND (noms inventés)
// pour l'historique des fiches ouvertes et la vue « 🌳 Arbre » ; l'historique est remis à zéro (tables retirées). Lancé dans le dossier de l'app.
require 'lib/paths.php';
require 'lib/bootstrap.php'; $db = db();
$db->beginTransaction();
$per = $db->prepare('INSERT OR REPLACE INTO persons(id,first_name,last_name,gender,living_status) VALUES(?,?,?,?,?)');
foreach ([[9601, 'Pierre', 'DURAND', 'male', 'deceased'], [9602, 'Marie', 'LACOMBE', 'female', 'deceased'], [9603, 'Jean', 'DURAND', 'male', 'deceased'], [9604, 'Anne', 'DURAND', 'female', 'deceased'],
    [9605, 'Louise', 'MAZAUD', 'female', 'deceased'], [9606, 'Paul', 'DURAND', 'male', 'deceased'], [9607, 'Émile', 'DURAND', 'male', 'deceased'], [9608, 'Lucas', 'VALOMBRE', 'male', 'living']] as $r) { $per->execute($r); }
$fam = function (int $a, int $b, array $kids) use ($db) {
    $db->prepare('INSERT INTO families(partner1_id,partner2_id) VALUES(?,?)')->execute([$a, $b]); $f = (int) $db->lastInsertId();
    foreach ($kids as $k) { $db->prepare('INSERT INTO family_children(family_id,child_id) VALUES(?,?)')->execute([$f, $k]); }
};
// Pierre × Marie : Jean et Anne ; Jean × Louise : Paul ; Anne × Lucas (vivant) ; Émile : seul
$fam(9601, 9602, [9603, 9604]); $fam(9603, 9605, [9606]); $fam(9604, 9608, []);
$db->commit();
foreach (['person_views', 'person_views_undo', 'person_views_meta'] as $t) { $db->exec("DROP TABLE IF EXISTS $t"); }
echo json_encode(['ok' => 1]);
