<?php
/** Base temporaire de tests/test-audit-10.js (noms inventés) : php base.php <racine de l'app> [nombre de personnes en plus] */
require $argv[1] . '/lib/paths.php';
$p0 = new PDO('sqlite:' . DATA_DIR . '/genealogy.sqlite'); $p0->exec((string) file_get_contents(APP_ROOT . '/data/schema.sql')); $p0 = null;
require $argv[1] . '/lib/bootstrap.php'; $pdo = db(); require_once $argv[1] . '/lib/visibilite.php';
$pdo->exec("INSERT INTO places(id,name,county,country,latitude,longitude,admin4_code) VALUES(1,'Aubusson','Creuse','France',45.956,2.168,'23008'),(2,'Limoges','Haute-Vienne','France',45.8336,1.2611,'87085'),(3,'Allanche','Cantal','France',45.2294,2.9337,'15001')");
$t = []; foreach ($pdo->query('SELECT id, gedcom_tag FROM event_types') as $r) { $t[$r['gedcom_tag']] ??= (int) $r['id']; }
$add = function (int $id, string $first, string $last, string $sex, string $status, int $birth = 0, int $death = 0, array $more = []) use ($pdo, $t): void {
    $p = ['id' => $id, 'first_name' => $first, 'last_name' => $last, 'gender' => $sex, 'living_status' => $status] + $more; $k = array_keys($p);
    $pdo->prepare('INSERT INTO persons(' . implode(',', $k) . ') VALUES(' . implode(',', array_fill(0, count($k), '?')) . ')')->execute(array_values($p));
    foreach (['BIRT' => $birth, 'DEAT' => $death] as $tag => $y) { if ($y) { $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,sort_date,year,place_id) VALUES('person',?,?,?,?,?,1)")->execute([$id, $t[$tag], "12 mai $y", "$y-05-12", $y]); } }
};
$add(1, 'Pierre', 'MAZAUD', 'male', 'deceased', 1800, 1860, ['is_start' => 1, 'occupation' => 'docteur en médecine']);
$add(2, 'Marie', 'DURAND', 'female', 'deceased', 1805, 1871);
$add(3, 'Honoré', 'VALOMBRE', 'male', 'deceased', 1840, 1901, ['occupation' => 'peintre']);
$add(4, 'Zoé', 'MAZAUD', 'female', 'living', 1950, 0, ['middle_name' => 'Louise', 'occupation' => 'couturière']);
$add(5, 'Jean-Baptiste', 'LACOMBE', 'male', 'living', 1960);
$add(6, 'Paulin', 'LACOMBE', 'male', 'unknown', 1985);
$add(7, 'Luce', 'DURAND', 'female', 'unknown');
$add(8, 'Firmin', 'VALOMBRE', 'male', 'deceased', 1820, 1890, ['is_private' => 1]);
$pdo->exec('INSERT INTO families(id,partner1_id,partner2_id) VALUES(1,1,2),(2,3,7)');
$pdo->prepare("INSERT INTO events(scope,family_id,event_type_id,date_text,sort_date,year,place_id) VALUES('family',1,?,'3 mai 1828','1828-05-03',1828,1),('family',2,?,'12 mai 1961','1961-05-12',1961,1)")->execute([$t['MARR'], $t['MARR']]);
$pdo->exec("INSERT INTO notes(entity_type,entity_id,title,body) VALUES('person',3,'Parrain','Il a été parrain.')");
$pdo->prepare("INSERT INTO events(id,scope,person_id,event_type_id,date_text,sort_date,year,place_id,is_private) VALUES(900,'person',2,?,'7 juin 1806','1806-06-07',1806,1,1)")->execute([$t['BAPM'] ?? $t['CHR'] ?? $t['BIRT']]); // 🔒 un événement confidentiel
$png = base64_decode('iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAFklEQVR4nGP8z8DAwMDAxMDAwMDAAAANHQEDasKb6QAAAABJRU5ErkJggg=='); @mkdir(MEDIA_DIR, 0777, true);
foreach ([1 => 'Acte ancien', 2 => 'Acte de Zoé', 3 => 'Acte de Firmin', 4 => 'Acte de Honoré'] as $id => $title) { file_put_contents(MEDIA_DIR . "/essai-$id.png", $png . str_repeat("\0", $id)); $pdo->prepare("INSERT INTO media(id,title,media_type,filename) VALUES(?,?,'image',?)")->execute([$id, $title, "essai-$id.png"]); }
$pdo->exec("INSERT INTO media_links(media_id,entity_type,entity_id) VALUES(2,'person',4),(3,'person',8),(4,'person',3)");
// une grande famille : couples de génération en génération (les plus jeunes sont vivants)
if (($n = (int) ($argv[2] ?? 0)) > 0) {
    $pdo->beginTransaction(); $names = ['MAZAUD', 'LACOMBE', 'DURAND', 'VALOMBRE']; $first = ['Jean', 'Marie', 'Pierre', 'Anne', 'Paul', 'Jeanne', 'Louis', 'Rose'];
    $note = $pdo->prepare("INSERT INTO notes(entity_type,entity_id,title,body) VALUES('person',?,'Récit',?)");
    for ($i = 0, $id = 100; $i < $n; $i++, $id++) { $y = 1650 + intdiv($i * 330, $n); $add($id, $first[$i % 8] . ' ' . $first[intdiv($i, 8) % 8], $names[intdiv($i, 3) % 4] . ($i % 97), $i % 2 ? 'female' : 'male', $y > 1930 ? 'living' : 'deceased', $y, $y > 1930 ? 0 : $y + 60); $note->execute([$id, "Il est parti avec {$first[$i % 7]} {$names[$i % 4]}" . ($i % 89) . " en $y."]); }
    $fam = $pdo->prepare('INSERT INTO families(partner1_id,partner2_id) VALUES(?,?)'); $kid = $pdo->prepare('INSERT INTO family_children(family_id,child_id) VALUES(?,?)');
    for ($i = 0; $i + 1 < $n; $i += 2) { $fam->execute([100 + $i, 101 + $i]); $f = (int) $pdo->lastInsertId(); foreach ([$i + intdiv($n, 8), $i + intdiv($n, 8) + 1] as $c) { if ($c < $n) { $kid->execute([$f, 100 + $c]); } } }
    $pdo->commit();
}
echo 'ok';
