<?php
// Les données en plus pour les trésors « jeux et maison » (tests/test-tresors-jeux2.js), après tests/tresors-seed.php :
// des résidences (RESI), une branche MAZAUD / LACOMBE / VALOMBRE, deux objets de famille (avec leur transmission) et une maison.
require 'lib/paths.php';
require 'lib/bootstrap.php'; $db = db();
$tag = fn(string $t) => (int) $db->query("SELECT id FROM event_types WHERE gedcom_tag='$t' LIMIT 1")->fetchColumn();
$B = $tag('BIRT'); $D = $tag('DEAT'); $R = $tag('RESI');
$pl = fn(string $n) => (int) $db->query('SELECT id FROM places WHERE name=' . $db->quote($n))->fetchColumn();
foreach ([['Meymac', 45.535, 2.146], ['Égletons', 45.406, 2.046], ['Ussel', 45.548, 2.309]] as [$n, $la, $lo]) { $db->prepare('INSERT INTO places(name, latitude, longitude, country) VALUES(?,?,?,?)')->execute([$n, $la, $lo, 'France']); }
$ev = function (int $pid, int $t, string $d, string $place) use ($db, $pl) { $db->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year,sort_date,place_id) VALUES('person',?,?,?,?,?,?)")->execute([$pid, $t, $d, (int) substr($d, 0, 4), $d, $pl($place)]); };
$person = function (string $first, string $last, string $g, string $birth, string $bplace, string $death, string $dplace, array $homes) use ($db, $ev, $B, $D, $R) {
    $db->prepare("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES(?,?,?,'deceased')")->execute([$first, $last, $g]); $id = (int) $db->lastInsertId();
    $ev($id, $B, $birth, $bplace); $ev($id, $D, $death, $dplace); foreach ($homes as [$y, $place]) { $ev($id, $R, $y, $place); }
    return $id;
};
$a = $person('Baptiste', 'MAZAUD', 'male', '1822-04-02', 'Meymac', '1890-01-09', 'Naves', [['1850-01-01', 'Naves'], ['1872-01-01', 'Naves']]);
$b = $person('Toinette', 'LACOMBE', 'female', '1826-09-15', 'Égletons', '1899-03-03', 'Naves', [['1851-01-01', 'Naves']]);
$c = $person('Firmin', 'VALOMBRE', 'male', '1840-02-20', 'Ussel', '1911-12-12', 'Meymac', [['1866-01-01', 'Ussel'], ['1881-01-01', 'Meymac']]);
$d = $person('Mélanie', 'DURAND', 'female', '1844-06-06', 'Tulle', '1920-08-08', 'Égletons', [['1870-01-01', 'Égletons']]);
// les résidences de deux personnes de l'arbre d'origine : Antoine MARTIN (1) et Jean MARTIN (5) ont vécu à Naves, puis Paris
$ev(1, $R, '1880-01-01', 'Naves'); $ev(5, $R, '1910-01-01', 'Paris');

// 🏺 deux objets de famille, l'un passé de main en main
$db->prepare("INSERT INTO family_objects(title, kind, description, origin_text, holder_person_id, holder_text, location_text) VALUES(?,?,?,?,?,?,?)")
    ->execute(['Horloge comtoise', 'Meuble', 'Une horloge à balancier en laiton, cadran émaillé.', 'Achetée à la foire de Meymac', null, 'Cousine Anne VALOMBRE', 'Dans l’entrée, à Égletons']);
$o1 = (int) $db->lastInsertId();
$db->prepare('INSERT INTO family_object_transfers(object_id, from_person_id, to_person_id, date_text, year, position) VALUES(?,?,?,?,?,0)')->execute([$o1, $a, $c, '1890', 1890]);
$db->prepare("INSERT INTO family_objects(title, kind, description, origin_text) VALUES('Livre de messe', 'Livre', 'Couverture en cuir, prénoms écrits à la main.', 'Cadeau de communion')")->execute();

// 🏠 une maison de l'outil Maison, à Naves, avec ses habitants
require_once 'lib/houses.php'; houses_ensure($db);
$data = json_encode(['meta' => ['people' => [['id' => $a, 'label' => 'Baptiste MAZAUD', 'role' => 'propriétaire'], ['id' => $b, 'label' => 'Toinette LACOMBE', 'role' => '']], 'note' => ''], 'floors' => [['level' => 0, 'name' => 'Rez-de-chaussée', 'walls' => [], 'rooms' => []]], 'versions' => [['id' => 'v1', 'label' => 'La ferme', 'date' => '1850']], 'ver' => 'v1'], JSON_UNESCAPED_UNICODE);
$db->prepare("INSERT INTO houses(name, place_id, place_text, period, data_json) VALUES('La ferme des MAZAUD', ?, 'Naves', 'vers 1850', ?)")->execute([$pl('Naves'), $data]);
echo 'ok';
