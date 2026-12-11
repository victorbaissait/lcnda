<?php
// Les données des critères « fam » de 🔎 Tout chercher (tests/test-tout-chercher-bientot-fam.js), après tests/prendre-depuis-seed.js :
// une famille VALOMBRE (noms inventés) où chaque critère a ses bons et ses mauvais exemples. Lancé dans le dossier de l'app, GENEALOGY_DATA_DIR = la base d'essai.
require 'lib/paths.php';
require 'lib/bootstrap.php'; $db = db();
require_once 'lib/transcriptions.php'; act_transcriptions_ensure($db);
require_once 'lib/cotes.php'; cotes_ensure($db);
require_once 'lib/preuve.php'; preuve_schema($db);
$tag = fn(string $t) => (int) $db->query("SELECT id FROM event_types WHERE gedcom_tag='$t' ORDER BY id LIMIT 1")->fetchColumn();
$slug = fn(string $s) => (int) $db->query("SELECT id FROM event_types WHERE slug='$s' LIMIT 1")->fetchColumn();
$db->beginTransaction();
// les lieux : Pradelles (haut, 1150 m), Arlod (commune disparue : Valserhône depuis 2019), Rive-Basse (bas, 40 m)
$db->exec("INSERT INTO places(id,name,county,country,latitude,longitude,admin2_code) VALUES(990001,'Pradelles','Haute-Loire','France',44.7717,3.8853,'43'),(990002,'Arlod','Ain','France',46.0833,5.8167,'01'),(990003,'Rive-Basse','Gironde','France',44.84,-0.58,'33')");
$db->exec('UPDATE places SET altitude=1150 WHERE id=990001'); $db->exec('UPDATE places SET altitude=40 WHERE id=990003');
$per = $db->prepare("INSERT INTO persons(id,first_name,last_name,gender,living_status,occupation) VALUES(?,?,'VALOMBRE',?,?,?)");
$P = [9101 => ['Jean', 'male', 'meunier'], 9102 => ['Marie', 'female', ''], 9103 => ['Anne', 'female', ''], 9104 => ['Pierre', 'male', ''], 9105 => ['Paul', 'male', ''], 9106 => ['Jacques', 'male', ''],
    9107 => ['Louise', 'female', ''], 9108 => ['Étienne', 'male', ''], 9110 => ['Hugues', 'male', ''], 9111 => ['Rose', 'female', ''], 9112 => ['Guy', 'male', ''], 9113 => ['Gilles', 'male', ''],
    9114 => ['Germaine', 'female', ''], 9115 => ['Lucie', 'female', ''], 9116 => ['Berthe', 'female', ''], 9117 => ['Claude', 'male', ''], 9118 => ['Victor', 'male', ''], 9119 => ['Gaston', 'male', ''],
    9120 => ['Henri', 'male', ''], 9121 => ['Odile', 'female', ''], 9122 => ['Firmin', 'male', 'laboureur'], 9123 => ['Ernest', 'male', 'propriétaire'], 9124 => ['Armand', 'male', 'écuyer'],
    9125 => ['Basile', 'male', 'curé'], 9126 => ['Léon', 'male', 'maire'], 9127 => ['Octave', 'male', ''], 9128 => ['Émile', 'male', ''], 9129 => ['Zoé', 'female', '']];
foreach ($P as $id => [$f, $g, $o]) { $per->execute([$id, $f, $g, $id === 9129 ? 'living' : 'deceased', $o]); }
$ev = function (int $p, string $t, string $date, ?int $place = null, string $desc = '') use ($db, $tag) {
    $db->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year,sort_date,place_id,description) VALUES('person',?,?,?,?,?,?,?)")->execute([$p, $tag($t), $date, (int) substr($date, 0, 4), $date, $place, $desc]);
    return (int) $db->lastInsertId();
};
$fam = function (?int $a, ?int $b, array $kids, string $marr = '', ?int $place = null) use ($db, $tag) {
    $db->prepare('INSERT INTO families(partner1_id,partner2_id) VALUES(?,?)')->execute([$a, $b]); $f = (int) $db->lastInsertId();
    if ($marr !== '') { $db->prepare("INSERT INTO events(scope,family_id,event_type_id,date_text,year,sort_date,place_id) VALUES('family',?,?,?,?,?,?)")->execute([$f, $tag('MARR'), $marr, (int) substr($marr, 0, 4), $marr, $place]); }
    foreach ($kids as $k) { $db->prepare('INSERT INTO family_children(family_id,child_id) VALUES(?,?)')->execute([$f, $k]); }
    return $f;
};
// 👪 Jean (né à Pradelles) × Marie (morte en 1790) : Louise 1770 (aînée), Pierre et Paul le 1er mai 1775 (jumeaux), Jacques 1780 (benjamin) ; puis Jean × Anne en 1792 : Étienne (enfant unique)
$ev(9101, 'BIRT', '1750-03-02', 990001); $ev(9101, 'DEAT', '1810-01-05', 990001); $ev(9102, 'DEAT', '1790-02-01', 990003);
$f1 = $fam(9101, 9102, [9107, 9104, 9105, 9106], '1768-06-01', 990001);
$db->exec("UPDATE events SET signed1=1, signed2=0 WHERE family_id=$f1");
$ev(9107, 'BIRT', '1770-04-04', 990001); $bPierre = $ev(9104, 'BIRT', '1775-05-01', 990001); $ev(9105, 'BIRT', '1775-05-01', 990001); $ev(9106, 'BIRT', '1780-09-09', 990003);
$fam(9101, 9103, [9108], '1792-05-05', 990001); $ev(9108, 'BIRT', '1795-01-01', 990002);
// 🔗 Guy × Berthe → Gilles et Germaine ; Hugues (fils de Gilles) × Rose (fille de Germaine) : cousins germains ; leur fille Lucie (personne de départ : implexe)
$fam(9112, 9116, [9113, 9114]); $fam(9113, null, [9110]); $fam(null, 9114, [9111]); $fam(9110, 9111, [9115], '1840-02-02', 990003);
$db->prepare("INSERT OR REPLACE INTO app_settings(key, value) VALUES('genealogie-sosa-root', ?)")->execute([json_encode(9115)]);
// 🍼 enfant naturel, placé
$ev(9117, 'BIRT', '1801-03-03', 990003, 'enfant naturel de Germaine VALOMBRE');
$db->prepare("INSERT INTO child_placements(person_id, kind, institution) VALUES(9118, 'hospice', 'Hospice de Rive-Basse')")->execute();
// 🕊 parrain (note du lien), témoin (sans note) ; ⚖️ deux naissances différentes ; 📑 dossier de preuve prouvé
$db->prepare("INSERT INTO event_witnesses(event_id, person_id, note) VALUES(?, 9119, 'parrain')")->execute([$bPierre]);
$mid = (int) $db->query("SELECT id FROM events WHERE family_id=$f1")->fetchColumn();
$db->prepare("INSERT INTO event_witnesses(event_id, person_id, note) VALUES(?, 9120, '')")->execute([$mid]);
$ev(9121, 'BIRT', '1801-01-01', 990003); $ev(9121, 'BIRT', '1803-01-01', 990003);
$db->prepare("INSERT INTO proof_cases(subject, person_id, question, certainty) VALUES('identity', 9121, 'Qui est Odile ?', 'proved')")->execute();
// 📜 un acte de mariage transcrit (Jean), avec une mention en marge (Jacques) ; la cote d'un registre paroissial ; le baptême de Pierre en latin
$db->prepare("INSERT INTO act_transcriptions(title, kind, body, data_json) VALUES('Mariage VALOMBRE', 'mariage', 'Le premier juin 1768…', ?)")->execute([json_encode(['people' => [['person_id' => 9101, 'role' => 'epoux']]])]);
$db->prepare("INSERT INTO act_transcriptions(title, kind, body, data_json) VALUES('Naissance de Jacques', 'naissance', ?, ?)")->execute(["Le neuf septembre 1780…\n———\nMention en marge :\nMarié en 1805", json_encode(['people' => [['person_id' => 9106, 'role' => 'sujet']]])]);
$db->prepare("INSERT INTO sources(id, title, archive_cote) VALUES(990101, 'Registre de Pradelles', '3 E 12')")->execute();
$db->prepare("INSERT INTO archive_cotes(cote, cote_key, doc_type, title) VALUES('3 E 12', '3e12', 'paroissial', 'Pradelles, BMS')")->execute();
$db->prepare("INSERT INTO source_links(entity_type, entity_id, source_record_id) VALUES('event', ?, 990101)")->execute([$bPierre]);
$db->prepare("INSERT INTO record_languages(entity_type, entity_id, language, certainty) VALUES('event', ?, 'latin', 'certain')")->execute([$bPierre]);
// ⚒ métiers : Firmin laboureur puis meunier ; Ernest propriétaire ; Armand écuyer ; Basile curé ; Léon maire ; Octave sait lire (fiche matricule) ; Émile bachelier
$ev(9122, 'OCCU', '1820-01-01', null, 'meunier');
$db->exec("UPDATE persons SET military_data='{\"degre_instruction_gen\":\"3\"}' WHERE id=9127");
$db->exec("UPDATE persons SET military_data='{\"degre_instruction_gen\":\"0\"}' WHERE id=9128");
$db->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year,title) VALUES('person',9128,?,'1890',1890,'Baccalauréat')")->execute([$tag('GRAD')]);
// 🔒 Zoé est vivante, à Pradelles (jamais en consultation)
$ev(9129, 'BIRT', '1990-01-01', 990001);
$db->commit();
echo json_encode(['ok' => 1, 'reco' => $slug('reconnaissance')]);
