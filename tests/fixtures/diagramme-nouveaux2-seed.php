<?php
/**
 * Petite généalogie inventée pour tests/test-diagramme-nouveaux2.js (impasses, sources par génération, progression, ADN,
 * infographie d'une vie) :
 *  - Jean MAZAUD (° 1818 Naves, † 1884 Naves, bûcheron), personne de départ, × 1842 Marie LACOMBE ; enfants Pierre (° 1845),
 *    Louise (° 1848) et une fiche confidentielle ; parents Antoine MAZAUD (° 1790) et Anne BESSE (° 1795) ;
 *    père d'Antoine : Guillaume MAZAUD (° 1760) ; la mère d'Antoine, les parents d'Anne et ceux de Guillaume manquent ;
 *  - Anne BESSE : branche fermée « Enfant trouvé, parents inconnus » ; Guillaume : « 🧱 Je bloque ici » ;
 *  - sources : Jean « État civil de Naves » (naissance 1818) + un recensement ; Antoine « Archives départementales »
 *    (naissance 1790 → registres paroissiaux) ; Anne « Minutes du notaire Faure » ; Guillaume « Notes de famille » (autres) ;
 *  - dates d'ajout : 5 fiches en janvier 2025, 2 en mars 2025 (+ la confidentielle et Zoé) ; actes en février 2025 ;
 *    un média en mars 2025 ; 2 sources dans le journal en février 2025, les autres sans date ;
 *  - Zoé FAURIE, vivante (° 1990) ; un test ADN : deux grappes (MAZAUD, LACOMBE), une correspondance seule, une reliée
 *    à la fiche confidentielle.
 *   GENEALOGY_DATA_DIR=… php tests/fixtures/diagramme-nouveaux2-seed.php   → « ok n2 {json des numéros} »
 */
require __DIR__ . '/../../lib/paths.php';
(new PDO('sqlite:' . DATA_DIR . '/genealogy.sqlite'))->exec(file_get_contents(APP_ROOT . '/data/schema.sql'));
require __DIR__ . '/../../lib/bootstrap.php';
$pdo = db();
$tag = static fn(string $t) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$t' ORDER BY id LIMIT 1")->fetchColumn();
$T = ['BIRT' => $tag('BIRT'), 'DEAT' => $tag('DEAT'), 'MARR' => $tag('MARR'), 'OCCU' => $tag('OCCU')];
$place = static function (string $n, float $la, float $lo) use ($pdo): int { $pdo->prepare("INSERT INTO places(name,county,country,latitude,longitude) VALUES(?,'Corrèze','France',?,?)")->execute([$n, $la, $lo]); return (int) $pdo->lastInsertId(); };
$P = ['naves' => $place('Naves', 45.31, 1.77), 'chanteix' => $place('Chanteix', 45.32, 1.62), 'tulle' => $place('Tulle', 45.267, 1.77)];
$addP = static function (string $f, string $l, string $g, string $created, string $status = 'deceased', int $private = 0, string $occ = '') use ($pdo): int {
    $pdo->prepare('INSERT INTO persons(first_name,last_name,gender,living_status,is_private,occupation,created_at) VALUES(?,?,?,?,?,?,?)')->execute([$f, $l, $g, $status, $private, $occ, $created]); return (int) $pdo->lastInsertId(); };
$ev = static function (?int $p, int $t, int $y, ?int $pl, ?int $fam = null) use ($pdo): int {
    $pdo->prepare("INSERT INTO events(scope,person_id,family_id,event_type_id,date_text,year,sort_date,place_id,created_at) VALUES(?,?,?,?,?,?,?,?,'2025-02-10 09:00:00')")->execute([$fam ? 'family' : 'person', $p, $fam, $t, (string) $y, $y, sprintf('%04d-05-01', $y), $pl]);
    return (int) $pdo->lastInsertId(); };
$fam = static function (int $a, int $b, array $kids) use ($pdo): int {
    $pdo->prepare('INSERT INTO families(partner1_id,partner2_id) VALUES(?,?)')->execute([$a, $b ?: null]); $f = (int) $pdo->lastInsertId();
    foreach ($kids as $k) { $pdo->prepare('INSERT INTO family_children(family_id,child_id) VALUES(?,?)')->execute([$f, $k]); }
    return $f; };
$jan = '2025-01-15 10:00:00'; $mar = '2025-03-02 10:00:00';
$jean = $addP('Jean', 'MAZAUD', 'male', $jan, 'deceased', 0, 'bûcheron'); $marie = $addP('Marie', 'LACOMBE', 'female', $jan);
$antoine = $addP('Antoine', 'MAZAUD', 'male', $jan); $anne = $addP('Anne', 'BESSE', 'female', $jan); $guillaume = $addP('Guillaume', 'MAZAUD', 'male', $jan);
$pierre = $addP('Pierre', 'MAZAUD', 'male', $mar); $louise = $addP('Louise', 'MAZAUD', 'female', $mar);
$secret = $addP('Secret', 'MAZAUD', 'female', 'pas une date', 'deceased', 1); $zoe = $addP('Zoé', 'FAURIE', 'female', 'pas une date', 'living');
$pdo->exec("UPDATE persons SET is_start=1 WHERE id=$jean");
$jb = $ev($jean, $T['BIRT'], 1818, $P['naves']); $ev($jean, $T['DEAT'], 1884, $P['naves']);
$ev($marie, $T['BIRT'], 1822, $P['chanteix']); $ev($marie, $T['DEAT'], 1899, $P['naves']);
$ab = $ev($antoine, $T['BIRT'], 1790, $P['naves']); $ev($antoine, $T['DEAT'], 1850, $P['naves']); $ev($anne, $T['BIRT'], 1795, null); $ev($anne, $T['DEAT'], 1860, null);
$ev($guillaume, $T['BIRT'], 1760, null); $ev($guillaume, $T['DEAT'], 1820, null);
$ev($pierre, $T['BIRT'], 1845, $P['naves']); $ev($pierre, $T['DEAT'], 1916, $P['tulle']); $ev($louise, $T['BIRT'], 1848, $P['naves']); $ev($louise, $T['DEAT'], 1931, $P['tulle']);
$ev($secret, $T['BIRT'], 1850, $P['naves']); $ev($zoe, $T['BIRT'], 1990, $P['tulle']);
$pdo->prepare("UPDATE events SET title='scieur de long' WHERE id=?")->execute([$ev($jean, $T['OCCU'], 1856, $P['tulle'])]);
$fam($guillaume, 0, [$antoine]); $fam($antoine, $anne, [$jean]);
$fj = $fam($jean, $marie, [$pierre, $louise, $secret]); $ev(null, $T['MARR'], 1842, $P['chanteix'], $fj);
// ce que l'app sait des impasses
$pdo->prepare("INSERT INTO closed_branches(person_id,direction,certainty,reason) VALUES(?,'ascendance','certain','foundling')")->execute([$anne]);
require_once APP_ROOT . '/lib/ou_chercher.php'; ouc_schema($pdo);
$pdo->prepare("INSERT INTO brick_walls(person_id,manual,status) VALUES(?,1,'open')")->execute([$guillaume]);
// sources
$src = static function (string $title, string $type, string $et, int $eid, ?string $logged) use ($pdo): int {
    $pdo->prepare('INSERT INTO sources(title,source_type) VALUES(?,?)')->execute([$title, $type]); $s = (int) $pdo->lastInsertId();
    $pdo->prepare('INSERT INTO source_links(source_record_id,entity_type,entity_id) VALUES(?,?,?)')->execute([$s, $et, $eid]);
    if ($logged) { $pdo->prepare("INSERT INTO change_log(entity_type,entity_id,action,summary,created_at) VALUES('source',?,'create','Ajout',?)")->execute([$s, $logged]); }
    return $s; };
$src('État civil de Naves, naissances 1818', 'archive', 'event', $jb, '2025-02-15 08:00:00');
$src('Archives départementales', 'archive', 'event', $ab, '2025-02-20 08:00:00');
$src('Minutes du notaire Faure', 'archive', 'person', $anne, null);
$src('Notes de famille', 'other', 'person', $guillaume, null);
$pdo->prepare("INSERT INTO census_records(year,status,place_id) VALUES(1836,'found',?)")->execute([$P['naves']]); $c = (int) $pdo->lastInsertId();
$pdo->prepare('INSERT INTO census_members(census_id,person_id,is_primary) VALUES(?,?,1)')->execute([$c, $jean]);
// un média en mars 2025
$pdo->prepare("INSERT INTO media(title,media_type,filename,created_at) VALUES('Portrait','image','portrait.jpg','2025-03-01 12:00:00')")->execute(); $m = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO media_links(media_id,entity_type,entity_id) VALUES(?,'person',?)")->execute([$m, $jean]);
// 🧬 un test ADN : grappe MAZAUD (Paul, Jeanne, Marc), grappe LACOMBE (Anne, Louis), Yves seul, « Cousin caché » relié à la fiche confidentielle
dna_ensure($pdo);
$pdo->prepare("INSERT INTO dna_kits(person_id,label,company) VALUES(?,'Kit de Jean','Test')")->execute([$jean]); $kit = (int) $pdo->lastInsertId();
foreach ([['Paul MAZAUD', 1700, null, ['Jeanne MAZAUD', 'Marc MAZAUD']], ['Jeanne MAZAUD', 850, null, ['Paul MAZAUD', 'Marc MAZAUD']], ['Marc MAZAUD', 400, null, ['Paul MAZAUD']],
    ['Anne LACOMBE', 300, null, ['Louis LACOMBE', 'Cousin caché']], ['Louis LACOMBE', 150, null, ['Anne LACOMBE']], ['Yves PETIT', 25, null, []], ['Cousin caché', 60, $secret, ['Anne LACOMBE']]] as [$n, $cm, $pid, $sh]) {
    $pdo->prepare('INSERT INTO dna_matches(kit_id,name,person_id,shared_cm,side,data_json) VALUES(?,?,?,?,?,?)')->execute([$kit, $n, $pid, $cm, '', json_encode(['shared_matches' => $sh], JSON_UNESCAPED_UNICODE)]);
}
echo 'ok n2 ' . json_encode(compact('jean', 'marie', 'antoine', 'anne', 'guillaume', 'pierre', 'louise', 'secret', 'zoe', 'kit')) . "\n";
