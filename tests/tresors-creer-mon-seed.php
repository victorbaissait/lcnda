<?php
// 🪄 Créer son trésor (tests/test-tresors-creer-mon.js) : l'arbre d'essai des Trésors (tests/tresors-design-seed.php, familles fictives
// MAZAUD, LACOMBE, DURAND, VALOMBRE ; Léa MAZAUD et ses parents vivants) + une fiche confidentielle (Catherine VALOMBRE) et le lieu Valombre.
ob_start(); require __DIR__ . '/tresors-design-seed.php'; ob_end_clean();
$db = db();
$id = (int) $db->query("SELECT id FROM persons WHERE living_status<>'living' ORDER BY id LIMIT 1 OFFSET 2")->fetchColumn();
$db->prepare("UPDATE persons SET first_name='Catherine', last_name='VALOMBRE', is_private=1 WHERE id=?")->execute([$id]);
// 🔒 une fiche cachée (vivante ou confidentielle) a un nom à elle : les homonymes publics de l'arbre d'essai (8 « Catherine VALOMBRE »,
// 4 « Louise LACOMBE ») prennent un autre prénom, sinon un quiz au hasard en consultation montrait une homonyme décédée et publique
// et faisait croire à une fuite (tests/test-tresors-confidentiel-hasard.js)
foreach ($db->query("SELECT id, first_name, last_name FROM persons WHERE living_status='living' OR is_private=1")->fetchAll() as $h) {
    $db->prepare("UPDATE persons SET first_name=CASE WHEN gender='female' THEN 'Anne' ELSE 'Jean' END WHERE first_name=? AND last_name=? AND id<>? AND living_status<>'living' AND COALESCE(is_private,0)=0")->execute([$h['first_name'], $h['last_name'], $h['id']]);
}
$db->prepare('INSERT INTO places(name, latitude, longitude, country) VALUES(?,?,?,?)')->execute(['Valombre', 44.1, 0.5, 'France']);
echo 'ok';
