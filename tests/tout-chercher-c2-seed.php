<?php
// Les données des critères « c2 » de 🔎 Tout chercher (tests/test-tout-chercher-c2.js), après tests/prendre-depuis-seed.js :
// des familles VALOMBRE (noms inventés) où chaque critère a ses bons et ses mauvais exemples. Lancé dans le dossier de l'app, GENEALOGY_DATA_DIR = la base d'essai.
require 'lib/paths.php';
require 'lib/bootstrap.php'; $db = db();
$tag = fn(string $t) => (int) $db->query("SELECT id FROM event_types WHERE gedcom_tag='$t' ORDER BY id LIMIT 1")->fetchColumn();
$db->beginTransaction();
// les lieux : Pradelles et Rive-Basse (France), Lyon (France), Genève (Suisse), Alger (Algérie)
$db->exec("INSERT INTO places(id,name,county,country,latitude,longitude) VALUES(991001,'Pradelles','Haute-Loire','France',44.7717,3.8853),(991002,'Rive-Basse','Gironde','France',44.84,-0.58),
    (991003,'Lyon','Rhône','France',45.76,4.83),(991004,'Genève','Genève','Suisse',46.2,6.14),(991005,'Alger','Alger','Algérie',36.75,3.06)");
const PR = 991001, RB = 991002, LY = 991003, GE = 991004, AL = 991005;
$per = $db->prepare("INSERT INTO persons(id,first_name,last_name,gender,living_status) VALUES(?,?,'VALOMBRE',?,?)");
$P = [9301 => ['Jean', 'male'], 9302 => ['Marie', 'female'], 9303 => ['Pierre', 'male'], 9304 => ['Paul', 'male'], 9305 => ['Louise', 'female'], 9306 => ['Rose', 'female'], 9307 => ['Lucie', 'female'],
    9308 => ['Hugues', 'male'], 9309 => ['Berthe', 'female'], 9310 => ['Gaston', 'male'], 9311 => ['Odile', 'female'], 9312 => ['Armand', 'male'], 9313 => ['Zélie', 'female'], 9314 => ['Octave', 'male'],
    9315 => ['Émile', 'male'], 9316 => ['Léon', 'male'], 9317 => ['Victor', 'male'], 9318 => ['Firmin', 'male'], 9320 => ['Lucien', 'male'], 9321 => ['Gilles', 'male'], 9322 => ['Germaine', 'female'],
    9323 => ['Basile', 'male'], 9324 => ['Anne', 'female'], 9325 => ['Claude', 'male'], 9326 => ['Ida', 'female'], 9330 => ['Eugène', 'male'], 9331 => ['Jules', 'male'], 9332 => ['Rémi', 'male'],
    9333 => ['Noël', 'male'], 9334 => ['Agathe', 'female'], 9335 => ['Félix', 'male'], 9336 => ['Hector', 'male'], 9337 => ['Honorine', 'female'], 9338 => ['Isidore', 'male'], 9339 => ['Justin', 'male'],
    9340 => ['Jean-Marie', 'male'], 9341 => ['Théo', 'male'], 9342 => ['Yves', 'male'], 9343 => ['Agnès', 'female'], 9344 => ['Ursule', 'female'], 9345 => ['Valentin', 'male'], 9346 => ['Wilfried', 'male'],
    9347 => ['Xavier', 'male']];
foreach ($P as $id => [$f, $g]) { $per->execute([$id, $f, $g, $id === 9320 ? 'living' : 'deceased']); }
$ev = function (int $p, string $t, string $date, ?int $place = null, string $desc = '', string $cause = '') use ($db, $tag) {
    $db->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year,sort_date,place_id,description,cause) VALUES('person',?,?,?,?,?,?,?,?)")
        ->execute([$p, $tag($t), $date, (int) substr($date, 0, 4), $date, $place, $desc, $cause]);
    return (int) $db->lastInsertId();
};
$fev = function (int $f, string $t, string $date, ?int $place = null) use ($db, $tag) {
    $db->prepare("INSERT INTO events(scope,family_id,event_type_id,date_text,year,sort_date,place_id) VALUES('family',?,?,?,?,?,?)")->execute([$f, $tag($t), $date, (int) substr($date, 0, 4), $date, $place]);
};
$fam = function (?int $a, ?int $b, array $kids, string $marr = '', ?int $place = null) use ($db, $fev) {
    $db->prepare('INSERT INTO families(partner1_id,partner2_id) VALUES(?,?)')->execute([$a, $b]); $f = (int) $db->lastInsertId();
    if ($marr !== '') { $fev($f, 'MARR', $marr, $place); }
    foreach ($kids as $k) { $db->prepare('INSERT INTO family_children(family_id,child_id) VALUES(?,?)')->execute([$f, $k]); }
    return $f;
};
// 👪 Jean (né à Pradelles, 1750) × Marie (née à Rive-Basse, 1748 : plus âgée), mariés à Pradelles le 1er juin 1770 (le village de l'époux) :
//    Pierre né le jour même du mariage, Paul 1772, Louise 1793 (Marie a 45 ans ; 23 ans entre l'aîné et la dernière)
$ev(9301, 'BIRT', '1750-03-02', PR); $ev(9302, 'BIRT', '1748-05-05', RB);
$fam(9301, 9302, [9303, 9304, 9305], '1770-06-01', PR);
$ev(9303, 'BIRT', '1770-06-01', PR); $ev(9304, 'BIRT', '1772-03-03', PR); $ev(9305, 'BIRT', '1793-02-02', PR);
// ⚰ Jean et Paul morts le 5 janvier 1810, Pierre le 10 (à Pradelles : décès groupés) ; Paul « âgé de 40 ans » (il en avait 37), Jean « âgé de 59 ans » (juste)
$ev(9301, 'DEAT', '1810-01-05', PR, 'âgé de 59 ans'); $ev(9304, 'DEAT', '1810-01-05', PR, 'âgé de 40 ans'); $ev(9303, 'DEAT', '1810-01-10', PR); $ev(9302, 'DEAT', '1800-03-03', PR);
// 🔁 Hugues × Berthe : Rose 1772 et Lucie 1774 (née après la mort de son père, mort l'année de sa naissance)
$ev(9308, 'BIRT', '1740-01-01', RB); $ev(9309, 'BIRT', '1745-01-01', RB); $ev(9308, 'DEAT', '1774-01-01', RB);
$fam(9308, 9309, [9306, 9307], '1771-01-01');
$ev(9306, 'BIRT', '1772-02-02', RB); $ev(9307, 'BIRT', '1774-06-06', RB);
// 💍 Pierre × Rose et Paul × Lucie, le même jour : deux frères mariés à deux sœurs (échange de mariages)
$fam(9303, 9306, [], '1795-05-05'); $fam(9304, 9307, [], '1795-05-05');
// 💍 Gaston (veuf d'Odile, morte en 1778) × Berthe (veuve de Hugues) en 1780, avec un contrat de mariage ; Xavier né le 25 janvier 1780 (le mois du mariage)
$ev(9310, 'BIRT', '1742-01-01', RB); $ev(9311, 'DEAT', '1778-01-01', RB);
$fam(9310, 9311, [], '1765-01-01');
$fg = $fam(9310, 9309, [9347], '1780-01-01'); $fev($fg, 'MARC', '1779-12-20');
$ev(9347, 'BIRT', '1780-01-25', RB);
// 💔 Armand × Zélie : divorcés ; Armand mort à l'Hôtel-Dieu de Lyon, Zélie à l'hospice
$fd = $fam(9312, 9313, [], '1820-01-01'); $fev($fd, 'DIV', '1830-01-01');
$ev(9312, 'DEAT', '1850-02-02', LY, 'décédé à l’Hôtel-Dieu'); $ev(9313, 'DEAT', '1860-02-02', LY, 'à l’hospice des vieillards');
// 🌊 Octave mort en mer ; Émile à Genève (étranger) ; Léon à Alger en 1900 (colonies) ; Victor à Alger en 1990 (étranger, plus colonie) ; Firmin noyé (accident)
$ev(9314, 'DEAT', '1880-03-03', null, 'mort en mer au large de Terre-Neuve'); $ev(9315, 'DEAT', '1900-04-04', GE); $ev(9316, 'DEAT', '1900-05-05', AL); $ev(9317, 'DEAT', '1990-06-06', AL);
$ev(9318, 'DEAT', '1890-07-07', RB, '', 'noyé dans la Garonne');
// 🌳 Lucien (personne de départ, vivant) : Gilles × Germaine ; Gilles fils de Basile × Anne ; Germaine fille de Claude × Ida ; Claude fils de Basile × Anne (implexe : Basile et Anne deux fois)
$fam(9321, 9322, [9320]); $fam(9323, 9324, [9321, 9325]); $fam(9325, 9326, [9322]);
$ev(9320, 'BIRT', '1990-01-01', PR);
$db->prepare("INSERT OR REPLACE INTO app_settings(key, value) VALUES('genealogie-sosa-root', ?)")->execute([json_encode(9320)]);
// 🍂 Eugène : descendance déclarée éteinte ; Jules abandonné (placement) ; Rémi « enfant trouvé » ; Noël en nourrice (pas trouvé)
$db->prepare("INSERT INTO closed_branches(person_id, direction, certainty, reason) VALUES(9330, 'descendance', 'certain', 'extinct')")->execute();
$db->prepare("INSERT INTO child_placements(person_id, kind, institution) VALUES(9331, 'abandon', 'Hospice de Rive-Basse'), (9333, 'nourrice', '')")->execute();
$ev(9332, 'BIRT', '1820-08-08', RB, 'enfant trouvé, de père et mère inconnus');
// 🖼 Agathe a un portrait ; Félix est lié à une lettre ; Hector à une simple photo ; Honorine a un souvenir dans la Mémoire familiale
$db->exec("INSERT INTO media(id, title, media_type, filename) VALUES(992001, 'Portrait d’Agathe', 'image', 'img001.png'), (992003, 'Photo d’Hector', 'image', 'img003.png')");
$db->exec("INSERT INTO media(id, title, media_type, filename, correspondence_type) VALUES(992002, 'Lettre de 1915', 'image', 'img002.png', 'lettre')");
$db->exec('UPDATE persons SET portrait_media_id=992001 WHERE id=9334');
$db->exec("INSERT INTO media_links(media_id, entity_type, entity_id) VALUES(992002, 'person', 9335), (992003, 'person', 9336)");
$db->exec("INSERT INTO family_memories(id, kind, title, content) VALUES(993001, 'recipe', 'La tourte d’Honorine', 'Pâte brisée…')");
$db->exec("INSERT INTO family_memory_people(memory_id, person_id, role) VALUES(993001, 9337, 'transmitted')");
// ⛪ Isidore : un baptême sans naissance ; Justin : naissance et baptême
$ev(9338, 'CHR', '1801-02-02', PR); $ev(9339, 'BIRT', '1801-03-03', PR); $ev(9339, 'CHR', '1801-03-04', PR);
// 🏠 Yves × Agnès habitent Pradelles (1820, 1822) : Théo né à Rive-Basse en 1820 (hors du domicile), Ursule à Pradelles en 1822
$fy = $fam(9342, 9343, [9341, 9344], '1819-04-10');
$ev(9342, 'RESI', '1820-01-01', PR); $ev(9342, 'RESI', '1822-01-01', PR);
$ev(9341, 'BIRT', '1820-04-04', RB); $ev(9344, 'BIRT', '1822-05-05', PR);
// ⚰ Valentin inhumé à Pradelles ; Wilfried a une tombe notée
$ev(9345, 'BURI', '1850-01-01', PR);
$db->exec("INSERT INTO graves(id, cemetery_name, city) VALUES(994001, 'Cimetière de Pradelles', 'Pradelles')");
$db->exec('INSERT INTO grave_persons(grave_id, person_id) VALUES(994001, 9346)');
$db->commit();
echo json_encode(['ok' => 1]);
