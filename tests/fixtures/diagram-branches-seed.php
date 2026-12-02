<?php
/**
 * Petite généalogie inventée pour tests/test-diagram-branches.js (carte mentale « Une personne et ses branches » et
 * les autres panneaux de heritage-diagram-nouveaux.js) :
 *  - Jean MAZAUD (° 1850 Naves, † 1920 Tulle, cultivateur), personne de départ, × 1878 Louise DURAND à Naves ;
 *    parents Pierre MAZAUD (forgeron, catholique) et Marie LACOMBE ; grands-parents Antoine MAZAUD (cause : vieillesse),
 *    Anne DURAND (Brive), Louis LACOMBE (meunier), Jeanne DURAND (Paris, protestante) ; arrière-grand-père Guillaume MAZAUD
 *    (cause : fièvre, né à Liège, Belgique) ;
 *  - enfants Paul (1880) et Rose (1883) ; petit-fils Henri (1910) ; arrière-petits-enfants : Lucie (vivante) et Zoé
 *    (née en 1950, sans décès : vivante probable) ; frère Jacques MAZAUD × Anna LACOMBE, leur fils Émile ;
 *  - deux sources (archive, internet) et un média rattachés à Jean ;
 *  - avec BIG=5000 : 5 000 fiches de plus (des lignées de 10 générations) pour la rapidité.
 *   GENEALOGY_DATA_DIR=… php tests/fixtures/diagram-branches-seed.php   → « ok db {json des numéros} »
 */
require __DIR__ . '/../../lib/paths.php';
(new PDO('sqlite:' . DATA_DIR . '/genealogy.sqlite'))->exec(file_get_contents(APP_ROOT . '/data/schema.sql'));
require __DIR__ . '/../../lib/bootstrap.php';
$pdo = db();
$tag = static fn(string $t) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$t' ORDER BY id LIMIT 1")->fetchColumn();
$T = ['BIRT' => $tag('BIRT'), 'DEAT' => $tag('DEAT'), 'MARR' => $tag('MARR'), 'OCCU' => $tag('OCCU'), 'RELI' => $tag('RELI')];
if (!$T['RELI']) { $pdo->exec("INSERT INTO event_types(name, label, gedcom_tag, scope) VALUES('religion','Religion','RELI','person')"); $T['RELI'] = $tag('RELI'); }
$place = static function (string $n, string $county, float $la, float $lo) use ($pdo): int { $pdo->prepare('INSERT INTO places(name,county,latitude,longitude) VALUES(?,?,?,?)')->execute([$n, $county, $la, $lo]); return (int) $pdo->lastInsertId(); };
$PL = ['naves' => $place('Naves, Corrèze, France', 'Corrèze', 45.31, 1.77), 'tulle' => $place('Tulle, Corrèze, France', 'Corrèze', 45.267, 1.77), 'chanteix' => $place('Chanteix, Corrèze, France', 'Corrèze', 45.32, 1.62),
    'brive' => $place('Brive-la-Gaillarde, Corrèze, France', 'Corrèze', 45.16, 1.53), 'paris' => $place('Paris, Paris, France', 'Paris', 48.85, 2.35), 'liege' => $place('Liège, Liège, Belgique', '', 50.63, 5.57)];
$addP = static function (string $f, string $l, string $g, string $status = 'deceased', string $occ = '') use ($pdo): int {
    $pdo->prepare('INSERT INTO persons(first_name,last_name,gender,living_status,occupation) VALUES(?,?,?,?,?)')->execute([$f, $l, $g, $status, $occ]); return (int) $pdo->lastInsertId(); };
$ev = static function (?int $p, int $t, int $y, ?int $pl, ?int $fam = null, string $title = '', string $cause = '') use ($pdo): int {
    $pdo->prepare('INSERT INTO events(scope,person_id,family_id,event_type_id,date_text,year,sort_date,place_id,title,cause) VALUES(?,?,?,?,?,?,?,?,?,?)')->execute([$fam ? 'family' : 'person', $p, $fam, $t, (string) $y, $y, sprintf('%04d-%02d-12', $y, ($y % 12) + 1), $pl, $title, $cause]);
    return (int) $pdo->lastInsertId(); };
$fam = static function (int $a, int $b, array $kids) use ($pdo): int {
    $pdo->prepare('INSERT INTO families(partner1_id,partner2_id) VALUES(?,?)')->execute([$a, $b ?: null]); $f = (int) $pdo->lastInsertId();
    foreach ($kids as $i => $k) { $pdo->prepare('INSERT INTO family_children(family_id,child_id,position) VALUES(?,?,?)')->execute([$f, $k, $i]); }
    return $f; };
$life = static function (int $p, int $b, ?int $d, int $bp, ?int $dp = null, string $cause = '') use ($ev, $T) { $ev($p, $T['BIRT'], $b, $bp); if ($d) { $ev($p, $T['DEAT'], $d, $dp ?? $bp, null, '', $cause); } };
$S = [];
$S['jean'] = $addP('Jean', 'MAZAUD', 'male', 'deceased', 'cultivateur'); $life($S['jean'], 1850, 1920, $PL['naves'], $PL['tulle']);
$S['pierre'] = $addP('Pierre', 'MAZAUD', 'male', 'deceased', 'forgeron'); $life($S['pierre'], 1820, 1880, $PL['naves'], $PL['tulle']); $ev($S['pierre'], $T['RELI'], 1820, null, null, 'Catholique');
$S['marie'] = $addP('Marie', 'LACOMBE', 'female', 'deceased', 'ménagère'); $life($S['marie'], 1825, 1890, $PL['chanteix'], $PL['naves']);
$S['antoine'] = $addP('Antoine', 'MAZAUD', 'male', 'deceased', 'laboureur'); $life($S['antoine'], 1790, 1850, $PL['naves'], null, 'Vieillesse');
$S['anne'] = $addP('Anne', 'DURAND', 'female'); $life($S['anne'], 1795, 1860, $PL['brive'], $PL['naves']);
$S['louis'] = $addP('Louis', 'LACOMBE', 'male', 'deceased', 'meunier'); $life($S['louis'], 1800, 1870, $PL['chanteix']);
$S['jeanne'] = $addP('Jeanne', 'DURAND', 'female'); $life($S['jeanne'], 1802, 1875, $PL['paris'], $PL['chanteix']); $ev($S['jeanne'], $T['RELI'], 1802, null, null, 'Protestante');
$S['guillaume'] = $addP('Guillaume', 'MAZAUD', 'male', 'deceased', 'laboureur'); $life($S['guillaume'], 1760, 1820, $PL['liege'], $PL['naves'], 'Fièvre');
$S['louise'] = $addP('Louise', 'DURAND', 'female'); $life($S['louise'], 1855, 1930, $PL['brive'], $PL['tulle']);
$S['paul'] = $addP('Paul', 'MAZAUD', 'male', 'deceased', 'instituteur'); $life($S['paul'], 1880, 1950, $PL['naves'], $PL['paris']);
$S['rose'] = $addP('Rose', 'MAZAUD', 'female'); $life($S['rose'], 1883, 1960, $PL['naves'], $PL['tulle']);
$S['henri'] = $addP('Henri', 'MAZAUD', 'male', 'deceased', 'employé'); $life($S['henri'], 1910, 1990, $PL['paris']);
$S['lucie'] = $addP('Lucie', 'MAZAUD', 'female', 'living'); $life($S['lucie'], 1962, null, $PL['paris']);
$S['zoe'] = $addP('Zoé', 'MAZAUD', 'female', 'unknown'); $life($S['zoe'], 1950, null, $PL['paris']);
$S['jacques'] = $addP('Jacques', 'MAZAUD', 'male', 'deceased', 'maçon'); $life($S['jacques'], 1852, 1910, $PL['naves'], $PL['paris']);
$S['anna'] = $addP('Anna', 'LACOMBE', 'female'); $life($S['anna'], 1856, 1925, $PL['chanteix']);
$S['emile'] = $addP('Émile', 'MAZAUD', 'male'); $life($S['emile'], 1880, 1944, $PL['paris']);
$pdo->exec("UPDATE persons SET is_start=1 WHERE id={$S['jean']}");
$fam($S['guillaume'], 0, [$S['antoine']]); $fam($S['antoine'], $S['anne'], [$S['pierre']]); $fam($S['louis'], $S['jeanne'], [$S['marie']]);
$fam($S['pierre'], $S['marie'], [$S['jean'], $S['jacques']]);
$fj = $fam($S['jean'], $S['louise'], [$S['paul'], $S['rose']]); $ev(null, $T['MARR'], 1878, $PL['naves'], $fj);
$fp = $fam($S['paul'], 0, [$S['henri']]); $fh = $fam($S['henri'], 0, [$S['lucie'], $S['zoe']]);
$fq = $fam($S['jacques'], $S['anna'], [$S['emile']]); $ev(null, $T['MARR'], 1879, $PL['chanteix'], $fq);
$ev($S['jean'], $T['OCCU'], 1880, $PL['naves'], null, 'cultivateur');
// sources et média de Jean
$hasType = (bool) $pdo->query("SELECT 1 FROM pragma_table_info('sources') WHERE name='source_type'")->fetchColumn();
foreach ([['État civil de Naves, naissances 1850', 'archive', 'Archives de la Corrèze'], ['Fiche matricule en ligne', 'internet', '']] as [$title, $type, $agency]) {
    if ($hasType) { $pdo->prepare('INSERT INTO sources(title,source_type,agency) VALUES(?,?,?)')->execute([$title, $type, $agency]); } else { $pdo->prepare('INSERT INTO sources(title,agency) VALUES(?,?)')->execute([$title, $agency]); }
    $pdo->prepare("INSERT INTO source_links(source_record_id,entity_type,entity_id,page) VALUES(?,'person',?,'')")->execute([(int) $pdo->lastInsertId(), $S['jean']]);
}
$pdo->prepare("INSERT INTO media(title,media_type,filename) VALUES('Portrait de Jean','image','jean.jpg')")->execute();
$pdo->prepare("INSERT INTO media_links(media_id,entity_type,entity_id) VALUES(?,'person',?)")->execute([(int) $pdo->lastInsertId(), $S['jean']]);
// 5 000 fiches de plus : des lignées de 10 générations (rapidité)
if ((int) getenv('BIG') > 0) {
    $n = (int) getenv('BIG'); $pdo->beginTransaction(); $names = ['MAZAUD', 'LACOMBE', 'DURAND']; $pls = array_values($PL); $prev = [$S['guillaume']];
    for ($i = 0; $i < $n; $i++) {
        $g = $i % 2 ? 'female' : 'male'; $p = $addP('P' . $i, $names[$i % 3], $g, 'deceased', ['laboureur', 'meunier', 'tisserand', ''][$i % 4]); $y = 1750 - ($i % 300);
        $life($p, $y, $y + 30 + ($i % 50), $pls[$i % 6], $pls[($i + 2) % 6]);
        if ($i % 2 === 1) { $fam($p - 1, $p, [array_shift($prev) ?? $S['guillaume']]); }
        $prev[] = $p;
    }
    $pdo->commit();
}
echo 'ok db ' . json_encode($S) . "\n";
