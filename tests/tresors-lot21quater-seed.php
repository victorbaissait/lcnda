<?php
// Les données en plus pour les trésors du lot 21 quater (tests/test-tresors-lot21quater.js), après tests/tresors-seed.php,
// tests/tresors-jeux2-seed.php, tests/tresors-lot21-seed.php et tests/tresors-lot21ter-seed.php : un élément de chaque nouvelle sorte
// gardée. Ce qui vient des vivants d'aujourd'hui (une phrase, un vote, une lettre au bébé, un vœu, un mot doux) n'est jamais servi en
// consultation ; le haïku d'un ancêtre, si.
require 'lib/paths.php';
require 'lib/bootstrap.php'; $db = db();
require_once 'lib/tresors.php'; tresors_ensure($db);
$pid = fn(string $first, string $last) => (int) $db->query('SELECT id FROM persons WHERE first_name=' . $db->quote($first) . ' AND last_name=' . $db->quote($last) . ' ORDER BY id LIMIT 1')->fetchColumn();
$put = function (string $kind, string $title, array $data, ?int $person = null) use ($db) {
    $db->prepare('INSERT INTO tresor_items(kind, person_id, title, body, data_json) VALUES(?,?,?,?,?)')->execute([$kind, $person, $title, '', json_encode($data, JSON_UNESCAPED_UNICODE)]);
};
$put('quote', 'Tonton Zéphyrin — Qui dort dîne', ['text' => 'Qui dort dîne, mais qui dîne dort mieux', 'author' => 'Tonton Zéphyrin']);
$put('wish', 'Zéphyrin — Une cousinade au bord du lac', ['who' => 'Zéphyrin', 'wish' => 'Une cousinade au bord du lac']);
$put('sweetword', 'Mamie Zélie — Merci pour les crêpes', ['to' => 'Mamie Zélie', 'text' => 'Merci pour les crêpes du dimanche']);
$put('babyletter', 'Petit bébé — Zéphyrin', ['to' => 'Petit bébé', 'from' => 'Zéphyrin', 'text' => 'Bienvenue chez les Zéphyrin']);
$put('photovote', 'Zéphyrin — belle', ['voter' => 'Zéphyrin', 'cat' => 'belle', 'media' => 0]);
$put('haiku', 'Les sabots dans l’eau', ['l1' => 'Les sabots dans l’eau', 'l2' => 'Rosalie rit au lavoir', 'l3' => 'le linge s’envole'], $pid('Rosalie', 'MAZAUD'));
echo 'ok';
