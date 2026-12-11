<?php
// Les données des critères « c1 » de 🔎 Tout chercher (tests/test-tout-chercher-c1.js), après tests/prendre-depuis-seed.js :
// une famille VALOMBRE (noms inventés) où chaque critère a ses bons et ses mauvais exemples. Lancé dans le dossier de l'app, GENEALOGY_DATA_DIR = la base d'essai.
require 'lib/paths.php';
require 'lib/bootstrap.php'; $db = db();
require_once 'lib/image_prints.php'; image_prints_schema($db);
require_once 'lib/connexions.php'; cx_schema($db);
require_once 'lib/relations_reseau.php'; rs_schema($db);
$tag = fn(string $t) => (int) $db->query("SELECT id FROM event_types WHERE gedcom_tag='$t' ORDER BY id LIMIT 1")->fetchColumn();
$db->beginTransaction();
// les lieux : Pradelles, Langogne (6 km), Lyon, Paris ; Strasbourg (allemande de 1871 à 1918) et Chambéry (sarde jusqu'en 1860) ont changé de pays
$db->exec("INSERT INTO places(id,name,county,country,latitude,longitude) VALUES(996001,'Pradelles','Haute-Loire','France',44.7717,3.8853),(996002,'Langogne','Lozère','France',44.7272,3.8553),
    (996003,'Lyon','Rhône','France',45.76,4.83),(996004,'Strasbourg','Bas-Rhin','France',48.5734,7.7521),(996005,'Chambéry','Savoie','France',45.5646,5.9178),(996006,'Paris','Paris','France',48.8566,2.3522)");
const PR = 996001, LA = 996002, LY = 996003, ST = 996004, CH = 996005, PA = 996006;
$per = $db->prepare("INSERT INTO persons(id,first_name,last_name,gender,living_status) VALUES(?,?,?,?,?)");
$P = [9601 => ['Jean', 'male'], 9602 => ['Marie', 'female'], 9603 => ['Pierre', 'male'], 9604 => ['Baptiste', 'male'], 9605 => ['Baptiste', 'male'], 9606 => ['Séraphine', 'female'],
    9607 => ['Louise', 'female'], 9608 => ['Paul', 'male'], 9609 => ['Rose', 'female'], 9610 => ['Berthe', 'female'], 9611 => ['Jean', 'male'], 9612 => ['Lucie', 'female'], 9613 => ['Claude', 'male'],
    9614 => ['Dominique', 'unknown'], 9615 => ['Inconnue', 'female'], 9616 => ['Séraphine', 'female'], 9617 => ['Hugues', 'male'], 9618 => ['Gaston', 'male'], 9619 => ['Octave', 'male'], 9640 => ['Zoé', 'female']];
foreach ($P as $id => [$f, $g]) { $per->execute([$id, $f, $id === 9615 ? '' : ($id === 9616 ? 'LACOMBE' : 'VALOMBRE'), $g, $id === 9640 ? 'living' : 'deceased']); }
$ev = function (int $p, string $t, string $date, ?int $place = null, string $title = '') use ($db, $tag) {
    $db->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year,sort_date,place_id,title) VALUES('person',?,?,?,?,?,?,?)")->execute([$p, $tag($t), $date, (int) substr($date, 0, 4), $date, $place, $title]);
    return (int) $db->lastInsertId();
};
$fam = function (?int $a, ?int $b, array $kids, string $marr = '', ?int $place = null) use ($db, $tag) {
    $db->prepare('INSERT INTO families(partner1_id,partner2_id) VALUES(?,?)')->execute([$a, $b]); $f = (int) $db->lastInsertId(); $m = 0;
    if ($marr !== '') { $db->prepare("INSERT INTO events(scope,family_id,event_type_id,date_text,year,sort_date,place_id) VALUES('family',?,?,?,?,?,?)")->execute([$f, $tag('MARR'), $marr, (int) substr($marr, 0, 4), $marr, $place]); $m = (int) $db->lastInsertId(); }
    foreach ($kids as $k) { $db->prepare('INSERT INTO family_children(family_id,child_id) VALUES(?,?)')->execute([$f, $k]); }
    return $m;
};
$wit = fn(int $event, int $p, string $note) => $db->prepare('INSERT INTO event_witnesses(event_id, person_id, note) VALUES(?,?,?)')->execute([$event, $p, $note]);
// 👪 Jean (Pradelles 1700-1760, « Pitou ») × Marie (née à Langogne, 6 km), mariés à Pradelles le 1er juin 1725 :
//    Claude né AVANT (1724), Pierre 6 mois après, Baptiste (mort à 9 mois) puis un 2e Baptiste (mort à 1 an : le prénom du frère mort), Séraphine (marraine Séraphine LACOMBE) ;
//    Marie meurt 30 jours après Séraphine (en couches) ; Jean se remarie 7 mois plus tard avec Louise (née à Lyon) : Paul (demi-frère des autres)
$bJean = $ev(9601, 'BIRT', '1700-03-10', PR); $ev(9601, 'DEAT', '1760-05-01', PR);
$ev(9602, 'BIRT', '1705-07-07', LA); $ev(9602, 'DEAT', '1735-02-20', PR);
$fam(9601, 9602, [9613, 9603, 9604, 9605, 9606], '1725-06-01', PR);
$ev(9613, 'BIRT', '1724-08-08', PR); $ev(9613, 'DEAT', '1780-01-01', PR);
$bPierre = $ev(9603, 'BIRT', '1725-12-15', PR); $ev(9603, 'DEAT', '1755-01-01', PR);
$ev(9604, 'BIRT', '1728-04-04', PR); $ev(9604, 'DEAT', '1729-01-01', PR);
$ev(9605, 'BIRT', '1730-05-05', PR); $ev(9605, 'DEAT', '1731-06-06', PR);
$bSera = $ev(9606, 'BIRT', '1735-01-21', PR); $ev(9606, 'DEAT', '1790-01-01', PR);
$wit($bSera, 9616, 'marraine');
$ev(9607, 'BIRT', '1710-02-02', LY); $ev(9607, 'DEAT', '1770-01-01', PR);
$mLouise = $fam(9601, 9607, [9608], '1735-09-01', PR);
$ev(9608, 'BIRT', '1737-01-01', PR); $ev(9608, 'DEAT', '1800-01-01', PR);
// 💍 doubles noces le 10 juin 1750 à Pradelles : Pierre × Rose (née à Pradelles : le même village) et Paul × Berthe (née à Paris) ;
//    Jean (petit-fils, le prénom du grand-père) ; Berthe meurt 17 jours après Lucie, dans l'année du mariage ; Lucie vit 101 ans ; Rose survit à son seul enfant
$ev(9609, 'BIRT', '1728-08-08', PR); $ev(9609, 'DEAT', '1790-01-01', PR);
$ev(9610, 'BIRT', '1730-03-03', PA); $ev(9610, 'DEAT', '1751-02-01', PR);
$mPierre = $fam(9603, 9609, [9611], '1750-06-10', PR);
$mPaul = $fam(9608, 9610, [9612], '1750-06-10', PR);
$ev(9611, 'BIRT', '1751-03-01', PR); $ev(9611, 'DEAT', '1760-01-01', PR);
$ev(9612, 'BIRT', '1751-01-15', PR); $ev(9612, 'DEAT', '1852-03-01', PR);
// 🕊 Gaston (« le Rouge ») témoin des trois mariages de Jean (le 2e), Pierre et Paul ; parrain de Pierre (une relation notée)
foreach ([$mLouise, $mPierre, $mPaul] as $m) { $wit($m, 9618, 'témoin'); }
$ev(9618, 'NICK', '1760-01-01', null, 'le Rouge');
$db->prepare("INSERT INTO person_relations(person_id, other_id, rel_type) VALUES(9603, 9618, 'parrain')")->execute();
$db->prepare("INSERT INTO name_variants(person_id, type, first_name) VALUES(9601, 'nickname', 'Pitou')")->execute();
// 🎂 Hugues, né un 1er janvier comme Paul, à Chambéry ; 22 ans en 1789
$ev(9617, 'BIRT', '1760-01-01', CH); $ev(9617, 'DEAT', '1820-01-01', LY);
// 📍 Octave : Strasbourg, Lyon, Paris, puis mort à Pradelles (loin de Paris)
$bOct = $ev(9619, 'BIRT', '1850-04-04', ST); $ev(9619, 'RESI', '1870-01-01', LY); $ev(9619, 'RESI', '1880-01-01', PA); $ev(9619, 'DEAT', '1900-01-01', PR);
// ❔ sans sexe, sans nom ; 🔒 Zoé, vivante, née à Strasbourg, « Zouzou »
$ev(9614, 'BIRT', '1740-01-01', PR); $ev(9615, 'BIRT', '1741-01-01', PR);
$ev(9640, 'BIRT', '1990-01-01', ST); $ev(9640, 'NICK', '2000-01-01', null, 'Zouzou');
// 📊 prénoms des filles nées en 1620 (aucune autre naissance entre 1600 et 1649) : 12 Marguerite, 7 Catherine, 1 Zéphyrine
$id = 9620;
foreach (array_merge(array_fill(0, 12, 'Marguerite'), array_fill(0, 7, 'Catherine'), ['Zéphyrine']) as $n) { $per->execute([$id, $n, 'VALOMBRE', 'female', 'deceased']); $ev($id, 'BIRT', '1620-0' . (1 + $id % 9) . '-1' . ($id % 9), null); $id++; }
// 📜 sources : le registre (coté, cité deux fois), des notes (sans cote, citées une fois)
$db->prepare("INSERT INTO sources(id, title, archive_cote) VALUES(996101, 'Registre de Pradelles', '3 E 12'), (996102, 'Notes de famille VALOMBRE', '')")->execute();
$sl = $db->prepare("INSERT INTO source_links(entity_type, entity_id, source_record_id) VALUES('event', ?, ?)");
$sl->execute([$bJean, 996101]); $sl->execute([$bPierre, 996101]); $sl->execute([$bSera, 996102]);
// 🖼 images : une photo de groupe en couleur (personne de nommé), un portrait gris (Jean), une carte sépia (un visage nommé : Marie),
//    une page de registre (liée à la source seulement), une photo de la naissance d'Octave (Strasbourg)
$mi = $db->prepare("INSERT INTO media(id, title, media_type, filename) VALUES(?,?,'image',?)");
foreach ([[996201, 'Groupe VALOMBRE', 'img031.png'], [996202, 'Portrait de Jean VALOMBRE', 'img032.png'], [996203, 'Carte VALOMBRE', 'img033.png'], [996204, 'Registre VALOMBRE', 'img034.png'], [996205, 'Naissance VALOMBRE', 'img035.png']] as $m) { $mi->execute($m); }
$ml = $db->prepare('INSERT INTO media_links(media_id, entity_type, entity_id) VALUES(?,?,?)');
$ml->execute([996202, 'person', 9601]); $ml->execute([996204, 'source', 996101]); $ml->execute([996205, 'event', $bOct]);
$db->prepare("INSERT INTO media_tags(media_id, person_id) VALUES(996203, 9602)")->execute();
$px = static function (callable $f): string { $s = ''; for ($i = 0; $i < 256; $i++) { [$r, $g, $b] = $f($i); $s .= chr($r) . chr($g) . chr($b); } return base64_encode($s); };
$rainbow = $px(static function (int $i): array { $h = $i * 6 / 256; $x = (int) round(255 * (1 - abs(fmod($h, 2) - 1))); return [[255, $x, 0], [$x, 255, 0], [0, 255, $x], [0, $x, 255], [$x, 0, 255], [255, 0, $x]][(int) floor($h) % 6]; });
$gray = $px(static fn(int $i): array => [$i, $i, $i]);
$sepia = $px(static function (int $i): array { $v = 0.4 + 0.6 * $i / 255; return [(int) (230 * $v), (int) (170 * $v), (int) (110 * $v)]; });
$ip = $db->prepare("INSERT INTO image_prints(media_id, filename, data) VALUES(?,?,?)");
foreach ([[996201, $rainbow], [996202, $gray], [996203, $sepia]] as [$m, $c]) { $ip->execute([$m, 'x', json_encode(['c' => $c, 'sat' => 0])]); }
// 🧺 un panier (Pierre, la photo de groupe, le registre) ; 🏷 une étiquette (Paul, les notes)
$db->exec("INSERT INTO cx_baskets(id, name) VALUES(996301, 'Panier VALOMBRE')");
$bi = $db->prepare('INSERT INTO cx_basket_items(basket_id, kind, ref_id) VALUES(996301, ?, ?)');
$bi->execute(['person', 9603]); $bi->execute(['media', 996201]); $bi->execute(['source', 996101]);
$db->exec("INSERT INTO labels(id, name) VALUES(996401, 'À revoir VALOMBRE')");
$ll = $db->prepare('INSERT INTO label_links(label_id, entity_type, entity_id) VALUES(996401, ?, ?)');
$ll->execute(['person', 9608]); $ll->execute(['source', 996102]);
$db->commit();
echo json_encode(['ok' => 1]);
