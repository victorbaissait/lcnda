<?php
/**
 * Petite généalogie (noms inventés : MAZAUD, LACOMBE, DURAND) pour tester les huit diagrammes de plus
 * (tests/test-diagramme-nouveaux1.js, assets/js/heritage-diagram-nouveaux1.js, lib/diagram_nouveaux1.php) :
 *  - Jules MAZAUD ⚭ Berthe DURAND sont cousins germains (F = 1/16) ; Henri ⚭ Louise LACOMBE cousins issus de germains (F = 1/64) ;
 *  - Léon (la personne de départ) : jumeaux nés le même jour, une sœur adoptée, un frère mort petit, un mariage puis un divorce,
 *    une union sans mariage ; Georges (vivant) a une santé notée qui ne doit jamais sortir ; Berthe (décédée) aussi, qui sort
 *    quand « Santé de la famille » est montrée ; la cause du décès de Jules (« d'après l'acte ») ; une fiche confidentielle ;
 *  - des signatures au mariage, des lieux situés, deux événements « à moi » dans « Le monde autour » (un sans source).
 *   GENEALOGY_DATA_DIR=… php tests/fixtures/diagramme-nouveaux1-seed.php     Écrit : « ok n1 leon=… georges=… secret=… jean=… antoine=… ».
 */
chdir(__DIR__ . '/../..');
require 'lib/paths.php';
@mkdir(DATA_DIR, 0777, true);
if (!is_file(DATA_DIR . '/genealogy.sqlite')) {
    $p = new PDO('sqlite:' . DATA_DIR . '/genealogy.sqlite');
    $p->exec(file_get_contents(APP_ROOT . '/data/schema.sql'));
    $p = null;
}
require 'lib/bootstrap.php';
require_once 'lib/sante.php';
$pdo = db();
foreach (['persons', 'families', 'family_children', 'events', 'places'] as $t) { $pdo->exec("DELETE FROM $t"); }
$tag = static function (string $t) use ($pdo): int { $s = $pdo->prepare('SELECT id FROM event_types WHERE gedcom_tag=? ORDER BY id LIMIT 1'); $s->execute([$t]); return (int) $s->fetchColumn(); };
$T = ['BIRT' => $tag('BIRT'), 'DEAT' => $tag('DEAT'), 'MARR' => $tag('MARR'), 'DIV' => $tag('DIV')];
foreach ($T as $k => $v) { if (!$v) { fwrite(STDERR, "type $k absent\n"); exit(1); } }
$pl = [];
foreach (['Tulle' => [45.2675, 1.7703], 'Brive' => [45.1589, 1.5321], 'Paris' => [48.8566, 2.3522], 'Lyon' => [45.764, 4.8357]] as $n => [$la, $lo]) {
    $pdo->prepare("INSERT INTO places(name,country,latitude,longitude) VALUES(?,'France',?,?)")->execute([$n, $la, $lo]); $pl[$n] = (int) $pdo->lastInsertId();
}
$P = static function (string $f, string $l, string $g, string $birth, ?string $death, string $bp = 'Tulle', ?string $dp = null, string $occ = '', string $living = 'deceased') use ($pdo, $T, $pl): int {
    $pdo->prepare('INSERT INTO persons(first_name,last_name,gender,occupation,living_status) VALUES(?,?,?,?,?)')->execute([$f, $l, $g, $occ, $living]); $id = (int) $pdo->lastInsertId();
    $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year,sort_date,place_id) VALUES('person',?,?,?,?,?,?)")->execute([$id, $T['BIRT'], $birth, (int) substr($birth, 0, 4), $birth, $pl[$bp]]);
    if ($death) { $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year,sort_date,place_id) VALUES('person',?,?,?,?,?,?)")->execute([$id, $T['DEAT'], $death, (int) substr($death, 0, 4), $death, $pl[$dp ?? $bp]]); }
    return $id;
};
$F = static function (int $a, int $b, array $kids, ?int $marr = null, array $extra = []) use ($pdo, $T): int {
    $pdo->prepare('INSERT INTO families(partner1_id,partner2_id) VALUES(?,?)')->execute([$a ?: null, $b ?: null]); $f = (int) $pdo->lastInsertId();
    foreach ($kids as $k => $c) { [$cid, $rel] = is_array($c) ? $c : [$c, 'biological']; $pdo->prepare('INSERT INTO family_children(family_id,child_id,relation_to_partner1,relation_to_partner2,position) VALUES(?,?,?,?,?)')->execute([$f, $cid, $rel, $rel, $k]); }
    if ($marr) { $pdo->prepare("INSERT INTO events(scope,family_id,event_type_id,date_text,year,sort_date,signed1,signed2) VALUES('family',?,?,?,?,?,?,?)")->execute([$f, $T['MARR'], (string) $marr, $marr, sprintf('%04d-06-15', $marr), $extra['s1'] ?? null, $extra['s2'] ?? null]); }
    if (!empty($extra['div'])) { $pdo->prepare("INSERT INTO events(scope,family_id,event_type_id,date_text,year,sort_date) VALUES('family',?,?,?,?,?)")->execute([$f, $T['DIV'], (string) $extra['div'], $extra['div'], sprintf('%04d-03-01', $extra['div'])]); }
    return $f;
};
// cousins germains : Jean ⚭ Anne → Pierre, Marie ; Pierre ⚭ Rose → Jules ; Louis ⚭ Marie → Berthe ; Jules ⚭ Berthe → Léon…
$jean = $P('Jean', 'MAZAUD', 'male', '1800-03-01', '1870-01-10', 'Tulle', null, 'laboureur');
$anne = $P('Anne', 'LACOMBE', 'female', '1803-05-02', '1875-02-11');
$pierre = $P('Pierre', 'MAZAUD', 'male', '1826-04-03', '1890-05-12', 'Tulle', null, 'laboureur');
$marie = $P('Marie', 'MAZAUD', 'female', '1828-07-04', '1895-06-13', 'Tulle', 'Brive');
$F($jean, $anne, [$pierre, $marie], 1825, ['s1' => 0, 's2' => 0]);
$rose = $P('Rose', 'DURAND', 'female', '1830-01-05', '1900-01-14', 'Brive');
$louis = $P('Louis', 'DURAND', 'male', '1827-02-06', '1880-02-15', 'Brive', null, 'meunier');
$jules = $P('Jules', 'MAZAUD', 'male', '1852-05-04', '1920-03-16', 'Tulle', null, 'laboureur');
$berthe = $P('Berthe', 'DURAND', 'female', '1854-08-07', '1918-10-17', 'Brive');
$F($pierre, $rose, [$jules], 1850, ['s1' => 1, 's2' => 0]);
$F($louis, $marie, [$berthe], 1851);
$leon = $P('Léon', 'MAZAUD', 'male', '1876-06-10', '1950-04-18', 'Tulle', 'Paris', 'instituteur');
$paul = $P('Paul', 'MAZAUD', 'male', '1878-02-02', '1879-01-19');
$henri0 = $P('Henri', 'MAZAUD', 'male', '1878-02-02', '1940-05-20', 'Tulle', 'Lyon');
$alice = $P('Alice', 'MAZAUD', 'female', '1880-09-08', '1960-06-21');
$petit = $P('Louis', 'MAZAUD', 'male', '1882-10-09', '1883-07-22');
$F($jules, $berthe, [$leon, $paul, $henri0, [$alice, 'adopted'], $petit], 1875, ['s1' => 1, 's2' => 0]);
$lucie = $P('Lucie', 'DURAND', 'female', '1880-11-10', '1960-08-23', 'Brive');
$helene = $P('Hélène', 'MAZAUD', 'female', '1901-12-11', '1990-09-24', 'Paris');
$marc = $P('Marc', 'MAZAUD', 'male', '1903-01-12', '1980-10-25', 'Paris');
$F($leon, $lucie, [$helene, $marc], 1900, ['div' => 1910, 's1' => 1, 's2' => 1]);
$marthe = $P('Marthe', 'LACOMBE', 'female', '1885-02-13', '1970-11-26', 'Paris');
$georges = $P('Georges', 'MAZAUD', 'male', '1912-03-14', null, 'Paris', null, '', 'living');
$F($leon, $marthe, [$georges]);
$secret = $P('Secret', 'MAZAUD', 'female', '1930-04-15', null, 'Paris', null, '', 'deceased');
$F($marc, 0, [$secret]);
$pdo->exec("UPDATE persons SET is_private=1 WHERE id=$secret");
$pdo->exec('UPDATE persons SET is_start=0'); $pdo->exec("UPDATE persons SET is_start=1 WHERE id=$leon");
// cousins issus de germains : Antoine ⚭ Jeanne → Paul, Lucie ; … → Henri ⚭ Louise (F = 1/64)
$antoine = $P('Antoine', 'LACOMBE', 'male', '1820-01-01', '1880-01-01', 'Lyon', null, 'tisserand');
$jeanne = $P('Jeanne', 'DURAND', 'female', '1822-01-01', '1885-01-01', 'Lyon');
$paulL = $P('Paul', 'LACOMBE', 'male', '1845-01-01', '1900-01-01', 'Lyon', null, 'tisserand');
$lucieL = $P('Lucie', 'LACOMBE', 'female', '1847-01-01', '1910-01-01', 'Lyon');
$F($antoine, $jeanne, [$paulL, $lucieL], 1844);
$x1 = $P('Rose', 'DURAND', 'female', '1846-02-01', '1905-01-01', 'Lyon');
$emile = $P('Émile', 'LACOMBE', 'male', '1870-01-01', '1930-01-01', 'Lyon', null, 'tisserand');
$F($paulL, $x1, [$emile], 1869);
$y1 = $P('Jules', 'DURAND', 'male', '1845-03-01', '1901-01-01', 'Lyon');
$alice2 = $P('Alice', 'DURAND', 'female', '1872-01-01', '1940-01-01', 'Lyon');
$F($y1, $lucieL, [$alice2], 1871);
$z1 = $P('Anna', 'MAZAUD', 'female', '1871-05-01', '1935-01-01', 'Lyon');
$henriL = $P('Henri', 'LACOMBE', 'male', '1895-01-01', '1960-01-01', 'Lyon', 'Paris', 'cordonnier');
$F($emile, $z1, [$henriL], 1894);
$w1 = $P('Paul', 'DURAND', 'male', '1870-07-01', '1930-01-01', 'Lyon');
$louise = $P('Louise', 'DURAND', 'female', '1897-01-01', '1970-01-01', 'Lyon');
$F($w1, $alice2, [$louise], 1896);
$annaL = $P('Anna', 'LACOMBE', 'female', '1922-01-01', '2001-01-01', 'Paris');
$F($henriL, $louise, [$annaL], 1920);
// 🩺 la santé : montrée ; Berthe (décédée) et Georges (vivant : ne doit jamais sortir) ; la cause du décès de Jules
sante_ensure($pdo);
$pdo->prepare("INSERT INTO health_records(person_id,kind,label,year) VALUES(?,?,?,?)")->execute([$berthe, 'maladie', 'tuberculose', 1910]);
$pdo->prepare("INSERT INTO health_records(person_id,kind,label,year) VALUES(?,?,?,?)")->execute([$georges, 'maladie', 'asthme', 1950]);
$pdo->prepare("UPDATE events SET cause='choléra' WHERE person_id=? AND event_type_id=?")->execute([$jules, $T['DEAT']]);
sante_show($pdo, ['show' => 1]);
// 🌍 « Le monde autour » : deux événements à moi (l'un sans source : jamais dans le diagramme)
$pdo->exec("CREATE TABLE IF NOT EXISTS history_events (id INTEGER PRIMARY KEY AUTOINCREMENT, from_year INTEGER NOT NULL, to_year INTEGER NOT NULL, date_text TEXT NOT NULL DEFAULT '', title TEXT NOT NULL DEFAULT '', category TEXT NOT NULL DEFAULT 'société', quand TEXT NOT NULL DEFAULT '', description TEXT NOT NULL DEFAULT '', source TEXT NOT NULL DEFAULT '', url TEXT NOT NULL DEFAULT '', place_id INTEGER REFERENCES places(id) ON DELETE SET NULL, reach TEXT NOT NULL DEFAULT 'commune', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
$pdo->prepare("INSERT INTO history_events(from_year,to_year,title,category,source,reach) VALUES(1905,1905,'Fête du village sans source','société','','france')")->execute();
$pdo->prepare("INSERT INTO history_events(from_year,to_year,title,category,source,reach) VALUES(1906,1906,'Inondation de Tulle','hiver','Registre municipal de Tulle','france')")->execute();
echo "ok n1 leon=$leon georges=$georges secret=$secret jean=$jean antoine=$antoine berthe=$berthe jules=$jules\n";
