<?php
// Les données en plus pour les trésors du lot 21 ter (tests/test-tresors-lot21ter.js), après tests/tresors-seed.php,
// tests/tresors-jeux2-seed.php et tests/tresors-lot21-seed.php : une personne disparue récemment (la page hommage), deux contacts
// du répertoire des vivants (l'annuaire, où vit la famille : jamais en consultation), deux recettes (l'une d'une fiche confidentielle,
// jamais montrée), une signature de la fiche confidentielle (jamais montrée), des métiers anciens.
require 'lib/paths.php';
require 'lib/bootstrap.php'; $db = db();
require_once 'lib/tresors.php'; tresors_ensure($db); tresor_mem_ensure($db);
$tag = fn(string $t) => (int) $db->query("SELECT id FROM event_types WHERE gedcom_tag='$t' LIMIT 1")->fetchColumn();
$B = $tag('BIRT'); $D = $tag('DEAT');
$pl = fn(string $n) => (int) $db->query('SELECT id FROM places WHERE name=' . $db->quote($n))->fetchColumn();
$pid = fn(string $first, string $last) => (int) $db->query('SELECT id FROM persons WHERE first_name=' . $db->quote($first) . ' AND last_name=' . $db->quote($last) . ' ORDER BY id LIMIT 1')->fetchColumn();
$ev = function (int $p, int $t, string $d, string $place) use ($db, $pl) { $db->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year,sort_date,place_id) VALUES('person',?,?,?,?,?,?)")->execute([$p, $t, $d, (int) substr($d, 0, 4), $d, $pl($place)]); };

// 🕯️ une personne disparue l'an dernier (la page hommage), fille de Louis MAZAUD
$db->prepare("INSERT INTO persons(first_name,last_name,gender,living_status,occupation) VALUES('Odette','MAZAUD','female','deceased','couturière')")->execute(); $odette = (int) $db->lastInsertId();
$ev($odette, $B, '1931-02-14', 'Naves'); $ev($odette, $D, (date('Y') - 1) . '-11-02', 'Tulle');
$f = (int) $db->query('SELECT f.id FROM families f WHERE f.partner1_id=' . $pid('Louis', 'MAZAUD') . ' LIMIT 1')->fetchColumn();
if (!$f) { $db->prepare('INSERT INTO families(partner1_id) VALUES(?)')->execute([$pid('Louis', 'MAZAUD')]); $f = (int) $db->lastInsertId(); }
$db->prepare('INSERT INTO family_children(family_id,child_id) VALUES(?,?)')->execute([$f, $odette]);
// des métiers anciens (les métiers à mimer, les métiers disparus)
$db->prepare("UPDATE persons SET occupation='sabotier' WHERE id=?")->execute([$pid('Pierre', 'MAZAUD')]);
$db->prepare("UPDATE persons SET occupation='tonnelier' WHERE id=?")->execute([$pid('Louis', 'MAZAUD')]);
$db->prepare("UPDATE persons SET occupation='forgeron' WHERE id=?")->execute([$pid('Jules', 'VALOMBRE')]);

// 📇 le répertoire des vivants : seulement chez soi, jamais en consultation
$db->prepare("INSERT INTO living_contacts(first_name,last_name,relationship,email,phone_mobile,address,postal_code,city,country) VALUES('Camille','LACOMBE','cousine','camille@example.test','06 12 34 56 78','3 rue des Tilleuls','19100','Brive-la-Gaillarde','France')")->execute();
$db->prepare("INSERT INTO living_contacts(first_name,last_name,relationship,city,postal_code,country) VALUES('Nina','DURAND','petite-nièce','Tulle','19000','France')")->execute();

// 🥘 deux recettes : celle de Rosalie (sur la carte), celle de la fiche confidentielle (jamais montrée)
$rec = function (string $title, int $from) use ($db) {
    $db->prepare("INSERT INTO family_memories(kind, title, content, data_json) VALUES('recipe', ?, 'Les cerises, la pâte, le four.', ?)")->execute([$title, json_encode(['from' => (string) $from])]); $m = (int) $db->lastInsertId();
    $db->prepare("INSERT INTO family_memory_people(memory_id, person_id, role) VALUES(?, ?, 'transmitted')")->execute([$m, $from]);
};
$rec('Le clafoutis de Rosalie', $pid('Rosalie', 'MAZAUD'));
$rec('La tourte d’Hortense', $pid('Hortense', 'VALOMBRE'));

// ✍️ une signature de la fiche confidentielle : jamais montrée
$mid = (int) $db->query("SELECT id FROM media WHERE filename='acte-1903.png'")->fetchColumn();
$db->prepare("INSERT INTO media_tags(media_id, person_id, x, y, w, h, tag_type) VALUES(?,?,5,5,30,20,'signature')")->execute([$mid, $pid('Hortense', 'VALOMBRE')]);
echo 'ok';
