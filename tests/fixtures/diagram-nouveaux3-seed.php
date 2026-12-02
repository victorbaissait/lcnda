<?php
/**
 * Petite généalogie inventée pour tests/test-diagramme-nouveaux3.js (plan avec données, barres radiales, soleil hiérarchique) :
 *  - Paul MAZAUD (° 1861 Naves, † 1931 Tulle), personne de départ ; ses parents Pierre MAZAUD (menuisier, ° 1830 Naves, † 1899)
 *    et Louise DURAND (° 1832 Aurillac, † 1910) ; Pierre est fils de Jean MAZAUD (cultivateur, ° 1802 Naves, † 1871, une source)
 *    et Marie LACOMBE (° 1806 Naves, † 1880) ; Louise est fille d'Antoine DURAND (cultivateur, ° 1798 Aurillac, † 1860)
 *    et Rose LACOMBE (° 1801, † 1866, photo) ;
 *  - Julie MAZAUD (° 1990 Naves, informaticienne) : vivante ; Henri DURAND (° 1790 Buenos Aires, † 1850) : fiche confidentielle ;
 *  - deux sources (archive : AD Corrèze, 3 E 123 ; Internet : Geneanet) ; une image « plan.png » dans les médias.
 *   GENEALOGY_DATA_DIR=… php tests/fixtures/diagram-nouveaux3-seed.php   → « ok dn3 {json des numéros} »
 */
require __DIR__ . '/../../lib/paths.php';
(new PDO('sqlite:' . DATA_DIR . '/genealogy.sqlite'))->exec(file_get_contents(APP_ROOT . '/data/schema.sql'));
require __DIR__ . '/../../lib/bootstrap.php';
$pdo = db();
$tag = static fn(string $t) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$t' ORDER BY id LIMIT 1")->fetchColumn();
$T = ['BIRT' => $tag('BIRT'), 'DEAT' => $tag('DEAT'), 'OCCU' => $tag('OCCU')];
$place = static function (string $n, string $c, string $st, string $ctry) use ($pdo): int { $pdo->prepare('INSERT INTO places(name,county,state,country) VALUES(?,?,?,?)')->execute([$n, $c, $st, $ctry]); return (int) $pdo->lastInsertId(); };
$P = ['naves' => $place('Naves', 'Corrèze', 'Nouvelle-Aquitaine', 'France'), 'tulle' => $place('Tulle', 'Corrèze', 'Nouvelle-Aquitaine', 'France'),
    'aurillac' => $place('Aurillac', 'Cantal', 'Auvergne-Rhône-Alpes', 'France'), 'ba' => $place('Buenos Aires', '', '', 'Argentine')];
$addP = static function (string $f, string $l, string $g, string $life = 'deceased', string $occ = '', int $priv = 0) use ($pdo): int { $pdo->prepare('INSERT INTO persons(first_name,last_name,gender,living_status,occupation,is_private) VALUES(?,?,?,?,?,?)')->execute([$f, $l, $g, $life, $occ, $priv]); return (int) $pdo->lastInsertId(); };
$ev = static function (int $p, int $t, int $y, ?int $pl, string $title = '') use ($pdo): int { $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year,sort_date,place_id,title) VALUES('person',?,?,?,?,?,?,?)")->execute([$p, $t, (string) $y, $y, sprintf('%04d-01-01', $y), $pl, $title]); return (int) $pdo->lastInsertId(); };
$fam = static function (int $a, int $b, array $kids) use ($pdo): int { $pdo->prepare('INSERT INTO families(partner1_id,partner2_id) VALUES(?,?)')->execute([$a, $b]); $f = (int) $pdo->lastInsertId(); foreach ($kids as $k) { $pdo->prepare('INSERT INTO family_children(family_id,child_id) VALUES(?,?)')->execute([$f, $k]); } return $f; };
$paul = $addP('Paul', 'MAZAUD', 'male'); $pierre = $addP('Pierre', 'MAZAUD', 'male', 'deceased', 'menuisier'); $louise = $addP('Louise', 'DURAND', 'female');
$jean = $addP('Jean', 'MAZAUD', 'male', 'deceased', 'cultivateur'); $marie = $addP('Marie', 'LACOMBE', 'female'); $antoine = $addP('Antoine', 'DURAND', 'male'); $rose = $addP('Rose', 'LACOMBE', 'female');
$julie = $addP('Julie', 'MAZAUD', 'female', 'living', 'informaticienne'); $henri = $addP('Henri', 'DURAND', 'male', 'deceased', 'tisserand', 1);
$pdo->exec("UPDATE persons SET is_start=1 WHERE id=$paul");
foreach ([[$paul, 1861, 'naves', 1931, 'tulle'], [$pierre, 1830, 'naves', 1899, 'naves'], [$louise, 1832, 'aurillac', 1910, 'naves'], [$jean, 1802, 'naves', 1871, 'naves'], [$marie, 1806, 'naves', 1880, 'naves'],
    [$antoine, 1798, 'aurillac', 1860, 'aurillac'], [$rose, 1801, null, 1866, null], [$henri, 1790, 'ba', 1850, 'ba']] as [$p, $b, $bp, $d, $dp]) {
    $ev($p, $T['BIRT'], $b, $bp ? $P[$bp] : null); $ev($p, $T['DEAT'], $d, $dp ? $P[$dp] : null);
}
$ev($julie, $T['BIRT'], 1990, $P['naves']);
$ev($antoine, $T['OCCU'], 1830, $P['aurillac'], 'cultivateur');
$fam($pierre, $louise, [$paul]); $fam($jean, $marie, [$pierre]); $fam($antoine, $rose, [$louise]);
// les sources
$src = static function (string $title, string $agency, string $type, string $cote) use ($pdo): int {
    $cols = array_column($pdo->query("SELECT name FROM pragma_table_info('sources')")->fetchAll(), 'name');
    $pdo->prepare('INSERT INTO sources(title,agency) VALUES(?,?)')->execute([$title, $agency]); $id = (int) $pdo->lastInsertId();
    if (in_array('source_type', $cols, true)) { $pdo->prepare('UPDATE sources SET source_type=? WHERE id=?')->execute([$type, $id]); }
    if (in_array('archive_cote', $cols, true)) { $pdo->prepare('UPDATE sources SET archive_cote=? WHERE id=?')->execute([$cote, $id]); }
    return $id;
};
$s1 = $src('Naissances de Naves 1802', 'AD Corrèze', 'archive', '3 E 123'); $s2 = $src('Arbre en ligne', 'Geneanet', 'internet', '');
$pdo->prepare("INSERT INTO source_links(entity_type,entity_id,source_record_id) VALUES('person',?,?)")->execute([$jean, $s1]);
$pdo->prepare("INSERT INTO source_links(entity_type,entity_id,source_record_id) VALUES('person',?,?)")->execute([$jean, $s2]);
// une image : le plan (4 × 3 px), et la photo de Rose
$png = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAQAAAADCAIAAAA7ljmRAAAAEklEQVR4nGP4z8AARwzEcQAA2r0K/nC35OUAAAAASUVORK5CYII=');
file_put_contents(MEDIA_DIR . '/plan.png', $png);
$pdo->prepare("INSERT INTO media(title,media_type,filename) VALUES('Plan du cimetière','image','plan.png')")->execute(); $plan = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO media_links(media_id,entity_type,entity_id) VALUES(?,'person',?)")->execute([$plan, $rose]);
echo 'ok dn3 ' . json_encode(['paul' => $paul, 'pierre' => $pierre, 'louise' => $louise, 'jean' => $jean, 'marie' => $marie, 'antoine' => $antoine, 'rose' => $rose, 'julie' => $julie, 'henri' => $henri, 'naves' => $P['naves'], 'plan' => $plan]) . "\n";
