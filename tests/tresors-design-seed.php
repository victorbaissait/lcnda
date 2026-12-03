<?php
// Un arbre d'essai assez grand pour 🎨 le design des Trésors (tests/test-tresors-design.js) : 7 générations d'ancêtres, des frères
// et sœurs, peu de prénoms (ils sautent souvent une génération), des métiers anciens. Familles fictives MAZAUD, LACOMBE, DURAND, VALOMBRE.
require 'lib/paths.php';
$p = new PDO('sqlite:' . DATA_DIR . '/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT . '/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $db = db();
$tag = fn(string $t) => (int) $db->query("SELECT id FROM event_types WHERE gedcom_tag='$t' LIMIT 1")->fetchColumn();
$B = $tag('BIRT'); $D = $tag('DEAT'); $M = $tag('MARR'); $O = $tag('OCCU');
$pl = [];
foreach ([['Lectoure', 45.0, 0.6], ['Auch', 43.6, 0.58], ['Condom', 43.96, 0.37], ['Fleurance', 43.85, 0.66]] as [$n, $la, $lo]) { $db->prepare('INSERT INTO places(name, latitude, longitude, country) VALUES(?,?,?,?)')->execute([$n, $la, $lo, 'France']); $pl[] = (int) $db->lastInsertId(); }
$MEN = ['Jean', 'Pierre', 'Louis', 'Henri', 'Antoine', 'Joseph'];
$WOMEN = ['Marie', 'Jeanne', 'Anne', 'Rose', 'Louise', 'Catherine'];
$LAST = ['MAZAUD', 'LACOMBE', 'DURAND', 'VALOMBRE'];
$OCC = ['laboureur', 'cultivateur', 'tisserand', 'sabotier', 'forgeron', 'meunier', 'couturière', 'ménagère', 'journalier', 'menuisier', 'charpentier', 'boulanger', 'instituteur', 'cheminot', 'tailleur', 'maréchal-ferrant'];
$n = 0;
$person = function (string $first, string $last, string $g, int $year, bool $living = false, bool $start = false) use ($db, $B, $D, $O, $pl, $OCC, &$n) {
    $n++; $occ = $living ? '' : $OCC[($n * 7) % count($OCC)];
    $db->prepare('INSERT INTO persons(first_name,last_name,gender,living_status,is_start,occupation) VALUES(?,?,?,?,?,?)')->execute([$first, $last, $g, $living ? 'living' : 'deceased', $start ? 1 : 0, $occ]); $id = (int) $db->lastInsertId();
    $place = $pl[$n % count($pl)];
    $db->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year,sort_date,place_id) VALUES('person',?,?,?,?,?,?)")->execute([$id, $B, "$year-03-12", $year, "$year-03-12", $place]);
    if (!$living) { $dy = $year + 55 + ($n % 20); $db->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year,sort_date,place_id) VALUES('person',?,?,?,?,?,?)")->execute([$id, $D, "$dy-06-01", $dy, "$dy-06-01", $place]);
        $oy = $year + 25; $db->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year,sort_date,place_id,title) VALUES('person',?,?,?,?,?,?,?)")->execute([$id, $O, "$oy-01-01", $oy, "$oy-01-01", $place, $occ]); }
    return $id;
};
$couple = function (int $a, int $b, int $year, array $kids) use ($db, $M, $pl) {
    $db->prepare('INSERT INTO families(partner1_id,partner2_id) VALUES(?,?)')->execute([$a, $b]); $f = (int) $db->lastInsertId();
    $db->prepare("INSERT INTO events(scope,family_id,event_type_id,date_text,year,sort_date,place_id) VALUES('family',?,?,?,?,?,?)")->execute([$f, $M, "$year-05-20", $year, "$year-05-20", $pl[0]]);
    foreach ($kids as $k) { $db->prepare('INSERT INTO family_children(family_id,child_id) VALUES(?,?)')->execute([$f, $k]); }
};
// les ancêtres de Léa MAZAUD, génération par génération (numéros de Sosa : 2k le père, 2k+1 la mère)
$byS = []; $MAXG = 6;
$byS[1] = $person('Léa', 'MAZAUD', 'female', 1990, true, true);
$lastOf = [1 => 'MAZAUD'];
for ($s = 2; $s < (1 << ($MAXG + 1)); $s++) {
    $g = (int) floor(log($s, 2)); $male = $s % 2 === 0;
    $child = intdiv($s, 2); $last = $male ? ($lastOf[$child] ?? $LAST[$s % 4]) : $LAST[($s * 3) % 4];
    $lastOf[$s] = $last;
    $first = $male ? $MEN[($s * 5 + $g) % count($MEN)] : $WOMEN[($s * 5 + $g) % count($WOMEN)];
    $byS[$s] = $person($first, $last, $male ? 'male' : 'female', 1990 - 29 * $g - ($s % 3), $g <= 1);
}
// les couples, avec un frère ou une sœur de plus (même prénom qu'un grand-parent, souvent)
for ($s = 1; $s < (1 << $MAXG); $s++) {
    $f = $byS[2 * $s]; $m = $byS[2 * $s + 1]; $g = (int) floor(log($s, 2)); $kids = [$byS[$s]];
    if ($g >= 1) { $sib = $s % 2 ? $MEN[($s * 3) % count($MEN)] : $WOMEN[($s * 3) % count($WOMEN)]; $kids[] = $person($sib, $lastOf[2 * $s], $s % 2 ? 'male' : 'female', 1990 - 29 * $g + 3); }
    $couple($f, $m, 1990 - 29 * $g - 2, $kids);
}
echo 'ok';
