<?php
/**
 * Une généalogie de 100 générations pour tests/test-arbres-100-generations.js (noms inventés : MAZAUD, LACOMBE, DURAND, VALOMBRE) :
 *  - une lignée de pères F0 (racine, vivante) … F100, chacun avec une mère M1 … M100 sans parents ;
 *  - un implexe : M3 est la fille de F5 et M5 (la sœur de F4) ;
 *  - une branche large : une ascendance complète de 10 générations au-dessus de M1 (2 046 personnes) ;
 *  - des sources de toutes sortes (fiche, naissance, mariage, média, recensement), une étiquette, un bloc personnalisé.
 *   GENEALOGY_DATA_DIR=… php tests/fixtures/arbres-100-seed.php   → une ligne « ok {json des identifiants} »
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
$pdo = db();
foreach (['persons', 'families', 'family_children', 'events', 'places', 'source_links', 'media_links', 'label_links'] as $t) { $pdo->exec("DELETE FROM $t"); }
$tag = static function (string $t) use ($pdo): int { $s = $pdo->prepare('SELECT id FROM event_types WHERE gedcom_tag=? ORDER BY id LIMIT 1'); $s->execute([$t]); return (int) $s->fetchColumn(); };
$T = ['BIRT' => $tag('BIRT'), 'DEAT' => $tag('DEAT'), 'MARR' => $tag('MARR')];
$pdo->beginTransaction();
$addP = static function (string $f, string $l, string $g, string $living = 'deceased') use ($pdo): int { $pdo->prepare('INSERT INTO persons(first_name,last_name,gender,living_status,occupation) VALUES(?,?,?,?,?)')->execute([$f, $l, $g, $living, 'laboureur']); return (int) $pdo->lastInsertId(); };
$ev = static function (int $p, int $type, ?int $y, string $md = '06-15') use ($pdo): int { $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year,sort_date) VALUES('person',?,?,?,?,?)")->execute([$p, $type, $y ? "$y" : '', $y, $y ? sprintf('%04d-%s', $y, $md) : null]); return (int) $pdo->lastInsertId(); };
$fam = static function (int $a, int $b, int $child) use ($pdo): int {
    $s = $pdo->prepare('SELECT id FROM families WHERE partner1_id=? AND partner2_id=?'); $s->execute([$a, $b]); $f = (int) $s->fetchColumn();
    if (!$f) { $pdo->prepare('INSERT INTO families(partner1_id,partner2_id) VALUES(?,?)')->execute([$a, $b]); $f = (int) $pdo->lastInsertId(); }
    if ($child) { $pdo->prepare('INSERT INTO family_children(family_id,child_id,position) VALUES(?,?,?)')->execute([$f, $child, (int) $pdo->query("SELECT count(*) FROM family_children WHERE family_id=$f")->fetchColumn()]); }
    return $f;
};
$wives = ['LACOMBE', 'DURAND', 'VALOMBRE'];
$F = [0 => $addP('Paul', 'MAZAUD', 'male', 'living')]; $M = [];
$ev($F[0], $T['BIRT'], 1990, '05-01');
for ($g = 1; $g <= 100; $g++) {
    $F[$g] = $addP('Jean' . $g, 'MAZAUD', 'male'); $M[$g] = $addP('Marie' . $g, $wives[$g % 3], 'female');
    if ($g <= 60) { $ev($F[$g], $T['BIRT'], 1990 - 20 * $g); $ev($M[$g], $T['BIRT'], 1992 - 20 * $g); }
}
for ($g = 1; $g <= 100; $g++) { $fam($F[$g], $M[$g], $F[$g - 1]); }
// implexe : M3 est la sœur de F4
$fam($F[5], $M[5], $M[3]);
// la racine a deux enfants vivants
$sp = $addP('Claire', 'LACOMBE', 'female', 'living');
foreach (['Léo', 'Inès'] as $k => $n) { $c = $addP($n, 'MAZAUD', $k ? 'female' : 'male', 'living'); $fam($F[0], $sp, $c); $ev($c, $T['BIRT'], 2018 + $k); }
// une ascendance complète de 10 générations au-dessus de M1
$level = [$M[1]]; $wide = 0;
for ($g = 0; $g < 10; $g++) {
    $next = [];
    foreach ($level as $i => $child) {
        $a = $addP('Pierre' . $g . '_' . $i, $g % 2 ? 'VALOMBRE' : 'DURAND', 'male'); $b = $addP('Anne' . $g . '_' . $i, $g % 2 ? 'DURAND' : 'VALOMBRE', 'female');
        $fam($a, $b, $child); $next[] = $a; $next[] = $b; $wide += 2;
    }
    $level = $next;
}
// big : 15 générations complètes de plus au-dessus de M2 (65 534 personnes : plus que les ~32 000 paramètres de SQLite)
if (($argv[1] ?? '') === 'big') {
    $ins = $pdo->prepare('INSERT INTO persons(first_name,last_name,gender,living_status) VALUES(?,?,?,?)');
    $insF = $pdo->prepare('INSERT INTO families(partner1_id,partner2_id) VALUES(?,?)');
    $insC = $pdo->prepare('INSERT INTO family_children(family_id,child_id,position) VALUES(?,?,0)');
    $level = [$M[2]];
    for ($g = 0; $g < 15; $g++) {
        $next = [];
        foreach ($level as $child) {
            $ins->execute(['Louis', 'LACOMBE', 'male', 'deceased']); $a = (int) $pdo->lastInsertId();
            $ins->execute(['Rose', 'VALOMBRE', 'female', 'deceased']); $b = (int) $pdo->lastInsertId();
            $insF->execute([$a, $b]); $insC->execute([(int) $pdo->lastInsertId(), $child]);
            $next[] = $a; $next[] = $b; $wide += 2;
        }
        $level = $next;
    }
}
// les sources
$pdo->exec("INSERT INTO sources(title) VALUES('Registre paroissial')"); $src = (int) $pdo->lastInsertId();
$link = static function (string $type, int $id) use ($pdo, $src): void { $pdo->prepare('INSERT INTO source_links(entity_type,entity_id,source_record_id) VALUES(?,?,?)')->execute([$type, $id, $src]); };
$link('person', $F[1]);                                                  // F1 : la fiche
$b2 = (int) $pdo->query("SELECT id FROM events WHERE person_id={$F[2]} AND event_type_id={$T['BIRT']}")->fetchColumn(); $link('event', $b2); // F2 : la naissance
$f3 = $fam($F[3], $M[3], 0); $pdo->prepare("INSERT INTO events(scope,family_id,event_type_id,year) VALUES('family',?,?,1932)")->execute([$f3, $T['MARR']]); $link('event', (int) $pdo->lastInsertId()); // F3 : le mariage
$pdo->exec("INSERT INTO media(title,filename) VALUES('Photo','photo.jpg')"); $pdo->prepare("INSERT INTO media_links(media_id,entity_type,entity_id) VALUES(?,'person',?)")->execute([(int) $pdo->lastInsertId(), $F[4]]); // F4 : un média
$pdo->exec("INSERT INTO census_records(year) VALUES(1906)"); $pdo->prepare('INSERT INTO census_members(census_id,person_id,display_name) VALUES(?,?,?)')->execute([(int) $pdo->lastInsertId(), $F[5], 'Jean5 MAZAUD']); // F5 : un recensement
$link('person', $F[6]);                                                  // F6 : la fiche, naissance sans source
$b7 = (int) $pdo->query("SELECT id FROM events WHERE person_id={$F[7]} AND event_type_id={$T['BIRT']}")->fetchColumn(); $link('event', $b7); $ev($F[7], $T['DEAT'], 1900); // F7 : naissance sourcée, décès sans source
$ev($F[2], $T['DEAT'], 2020, '06-14');                                   // F2 : 1950-06-15 → 2020-06-14 : 69 ans
// une étiquette et un bloc personnalisé
$pdo->exec("INSERT OR IGNORE INTO labels(name,color) VALUES('Branche VALOMBRE','#aa3300')"); $lab = (int) $pdo->query("SELECT id FROM labels WHERE name='Branche VALOMBRE'")->fetchColumn();
$pdo->prepare("INSERT INTO label_links(label_id,entity_type,entity_id) VALUES(?,'person',?)")->execute([$lab, $M[1]]);
$block = 0;
try {
    $pdo->exec("INSERT INTO custom_block_defs(uid,name,icon) VALUES('t-arbres-100','Service militaire','🎖')"); $block = (int) $pdo->lastInsertId();
    $pdo->prepare('INSERT INTO custom_block_entries(block_id,person_id,data_json) VALUES(?,?,?)')->execute([$block, $F[1], '{}']);
    $pdo->prepare('INSERT INTO custom_block_entries(block_id,person_id,data_json) VALUES(?,?,?)')->execute([$block, $F[1], '{}']);
} catch (Throwable $e) { $block = 0; }
$pdo->exec('UPDATE persons SET is_start=0'); $pdo->exec('UPDATE persons SET is_start=1 WHERE id=' . $F[0]);
$pdo->commit();
echo 'ok ' . json_encode(['F' => $F, 'M' => $M, 'wide' => $wide, 'label' => $lab, 'block' => $block, 'total' => (int) $pdo->query('SELECT count(*) FROM persons')->fetchColumn()]) . "\n";
