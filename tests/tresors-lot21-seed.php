<?php
// Les données en plus pour les trésors du lot 21 (tests/test-tresors-lot21.js), après tests/tresors-seed.php et tests/tresors-jeux2-seed.php :
// trois familles de plus (sept familles « parents et enfants » pour les dominos), une fiche confidentielle (jamais montrée),
// deux photos datées (et une avec une personne vivante, jamais montrée), une expression de la famille, un entretien enregistré (son WAV).
require 'lib/paths.php';
require 'lib/bootstrap.php'; $db = db();
require_once 'lib/tresors.php'; tresors_ensure($db);
$tag = fn(string $t) => (int) $db->query("SELECT id FROM event_types WHERE gedcom_tag='$t' LIMIT 1")->fetchColumn();
$B = $tag('BIRT'); $D = $tag('DEAT'); $M = $tag('MARR');
$pl = fn(string $n) => (int) $db->query('SELECT id FROM places WHERE name=' . $db->quote($n))->fetchColumn();
$pid = fn(string $first, string $last) => (int) $db->query('SELECT id FROM persons WHERE first_name=' . $db->quote($first) . ' AND last_name=' . $db->quote($last) . ' ORDER BY id LIMIT 1')->fetchColumn();
$ev = function (int $p, int $t, string $d, string $place) use ($db, $pl) { $db->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year,sort_date,place_id) VALUES('person',?,?,?,?,?,?)")->execute([$p, $t, $d, (int) substr($d, 0, 4), $d, $pl($place)]); };
$person = function (string $first, string $last, string $g, string $birth, string $bplace, string $death, string $dplace, int $private = 0) use ($db, $ev, $B, $D) {
    $db->prepare("INSERT INTO persons(first_name,last_name,gender,living_status,is_private) VALUES(?,?,?,'deceased',?)")->execute([$first, $last, $g, $private]); $id = (int) $db->lastInsertId();
    $ev($id, $B, $birth, $bplace); $ev($id, $D, $death, $dplace); return $id;
};
$couple = function (int $a, int $b, string $date, string $place, array $kids) use ($db, $M, $pl) {
    $db->prepare('INSERT INTO families(partner1_id,partner2_id) VALUES(?,?)')->execute([$a, $b]); $f = (int) $db->lastInsertId();
    $db->prepare("INSERT INTO events(scope,family_id,event_type_id,date_text,year,sort_date,place_id) VALUES('family',?,?,?,?,?,?)")->execute([$f, $M, $date, (int) substr($date, 0, 4), $date, $pl($place)]);
    foreach ($kids as $k) { $db->prepare('INSERT INTO family_children(family_id,child_id) VALUES(?,?)')->execute([$f, $k]); }
    return $f;
};
$baptiste = $pid('Baptiste', 'MAZAUD'); $toinette = $pid('Toinette', 'LACOMBE'); $firmin = $pid('Firmin', 'VALOMBRE'); $melanie = $pid('Mélanie', 'DURAND');
$pierre = $person('Pierre', 'MAZAUD', 'male', '1852-05-01', 'Naves', '1920-02-02', 'Naves');
$rose = $person('Rosalie', 'MAZAUD', 'female', '1855-07-07', 'Naves', '1931-03-03', 'Tulle');
$couple($baptiste, $toinette, '1850-06-10', 'Naves', [$pierre, $rose]);
$jules = $person('Jules', 'VALOMBRE', 'male', '1868-01-11', 'Ussel', '1940-04-04', 'Meymac');
$lise = $person('Lise', 'VALOMBRE', 'female', '1872-09-09', 'Ussel', '1950-05-05', 'Ussel');
$secret = $person('Hortense', 'VALOMBRE', 'female', '1875-02-02', 'Ussel', '1960-06-06', 'Ussel', 1); // 🔒 fiche confidentielle : jamais montrée
$couple($firmin, $melanie, '1866-04-20', 'Ussel', [$jules, $lise, $secret]);
$jeanne = $person('Jeannette', 'DURAND', 'female', '1858-12-12', 'Tulle', '1935-01-01', 'Naves');
$louis = $person('Louis', 'MAZAUD', 'male', '1880-03-03', 'Naves', '1951-07-07', 'Naves');
$couple($pierre, $jeanne, '1879-05-15', 'Naves', [$louis]);

// 🖼️ deux photos datées de personnes disparues (Devine l'année), et une photo de la personne vivante (jamais montrée)
$photo = function (string $file, string $title, string $date, array $people) use ($db) {
    copy(MEDIA_DIR . '/portrait-jean.png', MEDIA_DIR . '/' . $file);
    $db->prepare("INSERT INTO media(title, media_type, filename, thumbnail, date_text) VALUES(?, 'image', ?, ?, ?)")->execute([$title, $file, $file, $date]); $m = (int) $db->lastInsertId();
    foreach ($people as $p) { $db->prepare("INSERT INTO media_links(media_id, entity_type, entity_id) VALUES(?, 'person', ?)")->execute([$m, $p]); }
    return $m;
};
$photo('noce-1925.png', 'La noce de 1925', '1925', [$pid('Jean', 'MARTIN')]);
$photo('moisson-1902.png', 'La moisson', '1902', [$pierre]);
$photo('vacances-1998.png', 'Les vacances de Léa', '1998', [$pid('Léa', 'MARTIN')]);
// trois de plus (« Devine l'année » se joue avec au moins cinq photos datées)
$photo('foire-1910.png', 'La foire aux bestiaux', '1910', [$louis]);
$photo('ecole-1888.png', 'La photo de classe', '1888', [$louis]);
$photo('lavoir-1935.png', 'Au lavoir', '1935', [$rose]);

// 📕 une expression de la famille (Listes › Mémoire familiale)
$db->prepare("INSERT INTO family_memories(kind, title, content, origin_text) VALUES('expression', 'Faire la grole', 'Bouder dans son coin', 'Corrèze')")->execute(); $mem = (int) $db->lastInsertId();
$db->prepare("INSERT INTO family_memory_people(memory_id, person_id, role) VALUES(?, ?, 'transmitted')")->execute([$mem, $pid('Marie', 'DURAND')]);
$db->prepare("INSERT INTO family_memories(kind, title, content) VALUES('expression', 'Avoir la peau du ventre bien tendue', 'Avoir trop mangé')")->execute();
$db->prepare("INSERT INTO family_memory_people(memory_id, person_id, role) VALUES(?, ?, 'transmitted')")->execute([(int) $db->lastInsertId(), $secret]);

// 🎙️ un entretien enregistré : 1,5 s de son (WAV 8 kHz, 16 bits)
$sr = 8000; $n = (int) (1.5 * $sr); $pcm = '';
for ($i = 0; $i < $n; $i++) { $pcm .= pack('v', (int) (8000 * sin(2 * M_PI * 440 * $i / $sr)) & 0xffff); }
file_put_contents(MEDIA_DIR . '/entretien-test.wav', 'RIFF' . pack('V', 36 + strlen($pcm)) . 'WAVEfmt ' . pack('VvvVVvv', 16, 1, 1, $sr, $sr * 2, 2, 16) . 'data' . pack('V', strlen($pcm)) . $pcm);
$db->prepare("INSERT INTO media(title, media_type, filename) VALUES('Entretien avec Marie', 'audio', 'entretien-test.wav')")->execute(); $am = (int) $db->lastInsertId();
$db->prepare("INSERT INTO tresor_items(kind, person_id, title, body, data_json) VALUES('interview', ?, 'Entretien avec Marie DURAND', '', ?)")->execute([$pid('Marie', 'DURAND'), json_encode(['media_id' => $am, 'chapters' => [['q' => 'Ton enfance ?', 't' => 0]], 'duration' => 1.5])]);
echo 'ok';
