<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/*
 * 📚 « Tout un registre » (Listes › Ranger ce qu'on a trouvé) : quelqu'un a relevé tous les noms d'un registre (un auteur, un cousin,
 * une association, une IA, ou soi-même) ; on donne son tableau et les photos, l'app fait le recueil et son dépouillement, puis on vérifie
 * nom par nom, la zone de chaque nom allumée sur la photo.
 *
 *  - rgt_registres : le relevé (qui l'a fait, le tableau d'origine gardé, ses colonnes, où l'on en était, ce qui a été créé) ;
 *  - rgt_photos    : la photo que cite le tableau (« 3196 ») → le média de l'app (jamais recopié : même empreinte = même média) ;
 *  - rgt_lignes    : une ligne du tableau = un nom : ce que le tableau dit (jamais retouché), ce que l'utilisateur a corrigé,
 *                    son suivi, sa zone sur chaque photo (en % de l'image), son doute, son état ; la personne relevée du dépouillement
 *                    (archive_digest_people) suit toute seule : on cherche, on relie, on compte comme d'habitude ;
 *  - rgt_avant     : l'état d'avant la dernière mise à jour (↶ Annuler, même le lendemain).
 *
 * On réutilise : lib/recueils.php (recueil, pages, images), lib/recueil_toc.php (chapitres), lib/recueil_depouillement.php (le dépouillement
 * relié aux pages, « Relier à une fiche », la citation), save_media_tag (l'identification sur la photo), lib/lots.php (l'envoi des photos).
 * Lecture : n'écrit rien, ne crée aucune table. Consultation : lecture seule, personne peut-être vivante cachée.
 * Écran : assets/js/heritage-registre-entier.js ; moteur : assets/js/app-registre-entier-core.js ; essai : tests/test-registre-entier.js.
 */

require_once __DIR__ . '/recueil_depouillement.php';

const RGT_CHAMPS = ['nom', 'prenom', 'rang', 'lecture', 'grade', 'metier', 'age', 'naissance', 'lieu', 'date', 'role', 'note'];
const RGT_NOMS = ['rang' => 'N°', 'grade' => 'Grade', 'naissance' => 'Naissance', 'lieu' => 'Lieu', 'date' => 'Date', 'role' => 'Rôle'];
const RGT_LIGNES = 60000;  // un très gros registre
const RGT_PHOTOS = 8000;
const RGT_VIVANT = 100;    // née il y a moins de 100 ans, et rien ne dit qu'elle est morte : peut-être vivante

function rgt_has(PDO $pdo): bool { return db_table_exists($pdo, 'rgt_registres') && db_table_exists($pdo, 'rgt_lignes') && db_table_exists($pdo, 'rgt_photos'); }

function rgt_ensure(PDO $pdo): void
{
    $pdo->exec("CREATE TABLE IF NOT EXISTS rgt_registres (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        etat TEXT NOT NULL DEFAULT 'envoi',
        recueil_id INTEGER,
        deja INTEGER NOT NULL DEFAULT 0,
        archive_digest_id INTEGER,
        titre TEXT NOT NULL DEFAULT '',
        cote TEXT NOT NULL DEFAULT '',
        qui_json TEXT NOT NULL DEFAULT '{}',
        fichier TEXT NOT NULL DEFAULT '',
        table_media_id INTEGER,
        table_nouveau INTEGER NOT NULL DEFAULT 0,
        cols_json TEXT NOT NULL DEFAULT '{}',
        plan_json TEXT NOT NULL DEFAULT '{}',
        recu_json TEXT NOT NULL DEFAULT '{}',
        annee INTEGER NOT NULL DEFAULT 0,
        pos INTEGER NOT NULL DEFAULT 0,
        q TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(recueil_id) REFERENCES recueils(id) ON DELETE CASCADE,
        FOREIGN KEY(table_media_id) REFERENCES media(id) ON DELETE SET NULL
    )");
    $pdo->exec("CREATE TABLE IF NOT EXISTS rgt_photos (
        registre_id INTEGER NOT NULL,
        k TEXT NOT NULL,
        ordre INTEGER NOT NULL DEFAULT 0,
        nom TEXT NOT NULL DEFAULT '',
        media_id INTEGER,
        nouveau INTEGER NOT NULL DEFAULT 0,
        w INTEGER NOT NULL DEFAULT 0,
        h INTEGER NOT NULL DEFAULT 0,
        info_json TEXT NOT NULL DEFAULT '',
        PRIMARY KEY(registre_id, k),
        FOREIGN KEY(registre_id) REFERENCES rgt_registres(id) ON DELETE CASCADE,
        FOREIGN KEY(media_id) REFERENCES media(id) ON DELETE SET NULL
    )");
    // digest_person_id sans clé étrangère, exprès : une personne relevée remise par « ↶ Annuler » reprend son numéro, le lien se refait tout seul
    $pdo->exec("CREATE TABLE IF NOT EXISTS rgt_lignes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        registre_id INTEGER NOT NULL,
        n REAL NOT NULL DEFAULT 0,
        digest_person_id INTEGER,
        ks TEXT NOT NULL DEFAULT '',
        cherche TEXT NOT NULL DEFAULT '',
        sure TEXT NOT NULL DEFAULT 'sure',
        etat TEXT NOT NULL DEFAULT '',
        hors INTEGER NOT NULL DEFAULT 0,
        ajout INTEGER NOT NULL DEFAULT 0,
        vivant INTEGER NOT NULL DEFAULT 0,
        lu_json TEXT NOT NULL DEFAULT '{}',
        moi_json TEXT NOT NULL DEFAULT '',
        suivi_json TEXT NOT NULL DEFAULT '',
        zones_json TEXT NOT NULL DEFAULT '',
        zmoi_json TEXT NOT NULL DEFAULT '',
        non_json TEXT NOT NULL DEFAULT '',
        lien_json TEXT NOT NULL DEFAULT '',
        vers INTEGER NOT NULL DEFAULT 0,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(registre_id) REFERENCES rgt_registres(id) ON DELETE CASCADE
    )");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_rgt_lignes_reg ON rgt_lignes(registre_id, n)');
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_rgt_lignes_dp ON rgt_lignes(digest_person_id)');
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_rgt_registres_rec ON rgt_registres(recueil_id)');
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_rgt_registres_dig ON rgt_registres(archive_digest_id)');
    $pdo->exec("CREATE TABLE IF NOT EXISTS rgt_avant (
        registre_id INTEGER PRIMARY KEY,
        quand TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        quoi TEXT NOT NULL DEFAULT '',
        donnees TEXT NOT NULL DEFAULT '',
        FOREIGN KEY(registre_id) REFERENCES rgt_registres(id) ON DELETE CASCADE
    )");
}

/* ═════════ petites aides ═════════ */
function rgt_json(mixed $v): string { return (string) json_encode($v, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE); }
function rgt_arr(mixed $s): array { $v = is_string($s) && $s !== '' ? json_decode($s, true) : null; return is_array($v) ? $v : []; }
function rgt_txt(mixed $v, int $max = 500): string { return is_scalar($v) ? mb_substr(safe_text((string) $v), 0, $max) : ''; }
/** « LACOMBE  Étienne » → « lacombe etienne » (comme fold() du moteur) */
function rgt_fold(string $s): string { return str_replace(['’', '`', '´'], "'", rcdp_fold($s)); }
/** la clé d'une photo, telle que le moteur l'écrit (« 3196 », « feuille 12 b ») */
function rgt_key(mixed $k): string { $k = is_scalar($k) ? trim((string) $k) : ''; return $k === '' || mb_strlen($k) > 160 || str_contains($k, ',') || preg_match('/[\x00-\x1f|]/', $k) ? '' : $k; }
function rgt_keys(mixed $l, int $max = 60): array { $out = []; foreach (array_slice(is_array($l) ? $l : [], 0, $max) as $k) { $k = rgt_key($k); if ($k !== '' && !in_array($k, $out, true)) { $out[] = $k; } } return $out; }

function rgt_row(PDO $pdo, int $id): array
{
    if ($id <= 0 || !rgt_has($pdo)) { throw new LcndaBadInput('Ce registre n’existe plus.'); }
    $s = $pdo->prepare('SELECT * FROM rgt_registres WHERE id=?'); $s->execute([$id]); $r = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    if (!$r) { throw new LcndaBadInput('Ce registre n’existe plus.'); }
    return $r;
}
/** en consultation : pas un recueil non communicable */
function rgt_cache(PDO $pdo, array $r): bool
{
    if (!rcdp_kiosk()) { return false; }
    if ((string) $r['etat'] !== 'pret' || empty($r['recueil_id'])) { return true; }
    return rcdp_recueil_row($pdo, (int) $r['recueil_id']) === null;
}
function rgt_touch(PDO $pdo, int $id): void { $pdo->prepare('UPDATE rgt_registres SET updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([$id]); }

/** les valeurs d'une ligne du tableau, bornées : {nom, prenom, …, photos[], coupe[], plus{}} ; rien de vide */
function rgt_lu(array $v): array
{
    $out = [];
    foreach (RGT_CHAMPS as $k) { $t = rgt_txt($v[$k] ?? '', $k === 'note' ? 4000 : 600); if ($t !== '') { $out[$k] = $t; } }
    foreach (['photos', 'coupe'] as $k) { $l = rgt_keys($v[$k] ?? []); if ($l) { $out[$k] = $l; } }
    $plus = [];
    foreach (array_slice(is_array($v['plus'] ?? null) ? $v['plus'] : [], 0, 80, true) as $k => $t) { $k = rgt_txt((string) $k, 160); $t = rgt_txt($t, 2000); if ($k !== '' && $t !== '') { $plus[$k] = $t; } }
    if ($plus) { $out['plus'] = $plus; }
    if (safe_int($v['src'] ?? 0) > 0) { $out['src'] = safe_int($v['src']); }
    return $out;
}
/** les corrections de l'utilisateur : {champ: valeur} (« photos » s'écrit « 12, 13 ») ; une valeur vide compte (il a effacé) */
function rgt_moi(mixed $v): array
{
    $out = [];
    foreach (array_slice(is_array($v) ? $v : [], 0, 100, true) as $k => $t) { $k = rgt_txt((string) $k, 160); if ($k !== '' && is_scalar($t)) { $out[$k] = rgt_txt($t, $k === 'note' ? 4000 : 2000); } }
    return $out;
}
/** ce que l'app dit aujourd'hui : la correction, sinon le tableau */
function rgt_val(array $lu, array $moi, string $k): string
{
    if (array_key_exists($k, $moi)) { return (string) $moi[$k]; }
    if (in_array($k, RGT_CHAMPS, true)) { return (string) ($lu[$k] ?? ''); }
    return (string) ($lu['plus'][$k] ?? '');
}
/** une zone : la demi-hauteur puis quatre points (x, y), en % de la photo */
function rgt_zone(mixed $z, float $max = 130.0): ?array
{
    if (!is_array($z) || count($z) !== 9) { return null; }
    $out = [];
    foreach (array_values($z) as $i => $x) { if (!is_int($x) && !is_float($x)) { return null; } $x = (float) $x; if (!is_finite($x) || $x < ($i ? -$max * .3 : 0) || $x > $max) { return null; } $out[] = round($x, 3); }
    return $out[0] > 0 ? $out : null;
}
/** {photo: zone} ; dans zmoi, null = « pas de zone ici » */
function rgt_zones(mixed $l, float $max = 130.0, bool $nul = false): array
{
    $out = [];
    foreach (array_slice(is_array($l) ? $l : [], 0, 60, true) as $k => $z) { $k = rgt_key((string) $k); if ($k === '') { continue; } if ($z === null) { if ($nul) { $out[$k] = null; } continue; } $z = rgt_zone($z, $max); if ($z) { $out[$k] = $z; } }
    return $out;
}
/** les photos d'une ligne (corrigées par l'utilisateur, sinon celles du tableau) : « ,3196,3197, » */
function rgt_ks(array $lu, array $moi, ?array $mk): string
{
    $l = $mk ?? [...($lu['photos'] ?? []), ...($lu['coupe'] ?? [])];
    return $l ? ',' . implode(',', array_values(array_unique($l))) . ',' : '';
}
function rgt_an(string $s): int { return preg_match('/(?<!\d)(1[0-9]{3}|20[0-9]{2})(?!\d)/', $s, $m) ? (int) $m[1] : 0; }
/** peut-être vivante ? d'après la naissance, sinon l'âge et l'année du registre, sinon l'année du registre seule */
function rgt_vivant(array $lu, array $moi, int $annee): int
{
    $now = (int) date_ici('Y'); $birth = rgt_an(rgt_val($lu, $moi, 'naissance')); $doc = rgt_an(rgt_val($lu, $moi, 'date')) ?: $annee;
    if (!$birth && $doc && preg_match('/^\D*(\d{1,3})\b/', rgt_val($lu, $moi, 'age'), $m) && !preg_match('/mois|jour|sem/i', rgt_val($lu, $moi, 'age'))) { $birth = $doc - (int) $m[1]; }
    if ($birth) { return $birth > $now - RGT_VIVANT ? 1 : 0; }
    return $doc && $doc > $now - RGT_VIVANT ? 1 : 0;
}

/** Une ligne → les colonnes de la personne relevée (Listes › Dépouillements) ; ce que l'app ne connaît pas va dans « extra_info », rien n'est perdu */
function rgt_personne(array $lu, array $moi, bool $neA): array
{
    $v = static fn(string $k): string => rgt_val($lu, $moi, $k);
    $extra = [];
    foreach (RGT_NOMS as $k => $t) { if ($k === 'lieu' && $neA) { continue; } $x = $v($k); if ($x !== '') { $extra[] = $t . ' : ' . $x; } }
    foreach (array_unique([...array_map('strval', array_keys($lu['plus'] ?? [])), ...array_map('strval', array_diff(array_keys($moi), RGT_CHAMPS, ['photos']))]) as $k) { $x = $v($k); if ($x !== '') { $extra[] = $k . ' : ' . $x; } }
    return ['first_name' => mb_substr($v('prenom'), 0, 300), 'last_name' => mb_substr($v('nom'), 0, 300), 'age_text' => mb_substr($v('age'), 0, 100), 'birth_place' => $neA ? mb_substr($v('lieu'), 0, 300) : '',
        'occupation' => mb_substr($v('metier'), 0, 300), 'extra_info' => mb_substr(implode(' · ', $extra), 0, 4000), 'notes' => mb_substr($v('note'), 0, 4000)];
}

/** Où est chaque photo du registre : k → [media_id, image_id, page_id] (toujours l'état du moment : une page déplacée dans le recueil suit) */
function rgt_places(PDO $pdo, array $r): array
{
    $out = []; $img = [];
    if (!empty($r['recueil_id'])) { $s = $pdo->prepare('SELECT id, media_id, page_id FROM recueil_images WHERE recueil_id=? ORDER BY page_id IS NULL, id DESC'); $s->execute([(int) $r['recueil_id']]); foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $i) { if ($i['page_id'] !== null || !isset($img[(int) $i['media_id']])) { $img[(int) $i['media_id']] = [(int) $i['id'], (int) $i['page_id']]; } } }
    $s = $pdo->prepare('SELECT k, media_id FROM rgt_photos WHERE registre_id=? ORDER BY ordre, k'); $s->execute([(int) $r['id']]);
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $p) { $mid = (int) $p['media_id']; $out[(string) $p['k']] = [$mid, $img[$mid][0] ?? 0, $img[$mid][1] ?? 0]; }
    foreach (rgt_photos_en_plus($pdo, $r) as $k => $p) { if (empty($out[(string) $k][0])) { $out[(string) $k] = [(int) $p['media_id'], $img[(int) $p['media_id']][0] ?? 0, $img[(int) $p['media_id']][1] ?? 0]; } } // celle qui manquait aussi
    return $out;
}
/** « IMG_3196.JPG » → « 3196 » (comme photoKey() du moteur) */
function rgt_photo_key(string $n): string
{
    $n = str_replace('\\', '/', $n); $p = strrpos($n, '/'); $b = (string) preg_replace('/\.(jpe?g|png|webp|tiff?|heic|heif|gif|bmp|avif)$/i', '', $p === false ? $n : substr($n, $p + 1));
    $b = (string) preg_replace('/^(photo|image|vue|img|dsc[nf]?|p)[ _-]*(?=\d)/', '', rgt_fold(mb_strtolower((string) preg_replace('/[,;|!]+/', ' ', $b))));
    return rgt_key(preg_match('/^\d{1,15}$/', $b) ? (string) (int) $b : trim(mb_substr($b, -150)));
}
/** « Registre 1793 — IMG_3196 » : l'app donne ce titre quand plusieurs photos arrivent avec un seul titre ; le tableau, lui, cite « 3196 » */
function rgt_photo_fin(string $titre): string { $p = mb_strrpos($titre, ' — '); return $p === false ? '' : rgt_photo_key(mb_substr($titre, $p + 3)); }
/** tout ce que les noms du registre citent : k => vrai */
function rgt_cites(PDO $pdo, int $id): array
{
    $s = $pdo->prepare("SELECT DISTINCT ks FROM rgt_lignes WHERE registre_id=? AND ks<>''"); $s->execute([$id]); $o = [];
    foreach ($s->fetchAll(PDO::FETCH_COLUMN) as $ks) { foreach (explode(',', trim((string) $ks, ',')) as $k) { $o[$k] = true; } } return $o;
}
/** ce qui est une photo : l'image, et aussi le « document » ou la « carte postale » dont le fichier est une image (une page de registre est souvent classée « document ») */
const RGT_PHOTO = "(m.media_type='image' OR lower(m.filename) GLOB '*.jpg' OR lower(m.filename) GLOB '*.jpeg' OR lower(m.filename) GLOB '*.png' OR lower(m.filename) GLOB '*.webp' OR lower(m.filename) GLOB '*.gif' OR lower(m.filename) GLOB '*.avif' OR lower(m.filename) GLOB '*.bmp' OR lower(m.filename) GLOB '*.tif' OR lower(m.filename) GLOB '*.tiff' OR lower(m.filename) GLOB '*.hei[cf]')";
/** les photos ajoutées au recueil depuis (Recueils › ajouter des photos) : elles rejoignent le registre sous leur numéro → k => photo */
function rgt_photos_en_plus(PDO $pdo, array $r): array
{
    if (empty($r['recueil_id'])) { return []; } $out = [];
    $s = $pdo->prepare("SELECT i.media_id, m.title, m.filename, m.thumbnail FROM recueil_images i JOIN media m ON m.id=i.media_id WHERE i.recueil_id=? AND i.page_id IS NOT NULL AND i.role<>'detail' AND " . RGT_PHOTO . " AND NOT EXISTS(SELECT 1 FROM rgt_photos p WHERE p.registre_id=? AND p.media_id=i.media_id) ORDER BY i.id LIMIT 4000");
    $s->execute([(int) $r['recueil_id'], (int) $r['id']]);
    $l = $s->fetchAll(PDO::FETCH_ASSOC); if (!$l) { return []; } $s = $pdo->prepare('SELECT k FROM rgt_photos WHERE registre_id=? AND media_id IS NOT NULL'); $s->execute([(int) $r['id']]); $pris = array_flip(array_map('strval', $s->fetchAll(PDO::FETCH_COLUMN))); $num = []; $cites = null;
    foreach ($l as $p) { // au même titre qu'une autre : « titre (2) », comme distinctes() du moteur ; aucune ne se perd
        $b = rgt_photo_key((string) $p['title']) ?: (rgt_photo_key((string) $p['filename']) ?: 'photo'); $f = rgt_photo_fin((string) $p['title']);
        if ($f !== '') { $cites ??= rgt_cites($pdo, (int) $r['id']); if (!isset($cites[$b]) && isset($cites[$f]) && !isset($out[$f]) && !isset($pris[$f])) { $b = $f; } }
        for ($k = $b, $j = $num[$b] ?? 1; isset($out[$k]) || isset($pris[$k]);) { $k = $b . ' (' . ++$j . ')'; } $num[$b] = $j; $out[$k] = $p;
    }
    return $out;
}
/** … et elles y sont écrites à la première écriture ; les noms qui attendaient leur photo vont à sa page */
function rgt_photos_rejoindre(PDO $pdo, array $r): void
{
    $l = rgt_photos_en_plus($pdo, $r); if (!$l) { return; } $s = $pdo->prepare('SELECT COALESCE(MAX(ordre),0) FROM rgt_photos WHERE registre_id=?'); $s->execute([(int) $r['id']]); $o = (int) $s->fetchColumn(); $s->closeCursor();
    $ins = $pdo->prepare('INSERT INTO rgt_photos(registre_id, k, ordre, nom, media_id) VALUES(?,?,?,?,?) ON CONFLICT(registre_id, k) DO UPDATE SET media_id=excluded.media_id, w=0, h=0 WHERE rgt_photos.media_id IS NULL'); $n = 0;
    foreach ($l as $k => $p) { $ins->execute([(int) $r['id'], (string) $k, ++$o, rgt_txt($p['title'] ?: $p['filename'], 300), (int) $p['media_id']]); $n += $ins->rowCount(); }
    if ($n && $r['etat'] === 'pret') { rgt_pages_citees($pdo, $r, true); }
}
/** page du recueil → numéro de page du dépouillement */
function rgt_dpages(PDO $pdo, array $r): array
{
    if (empty($r['archive_digest_id']) || !rcdp_has($pdo)) { return []; }
    $s = $pdo->prepare('SELECT page_id, digest_page FROM recueil_digest_pages WHERE archive_digest_id=?'); $s->execute([(int) $r['archive_digest_id']]);
    $out = []; foreach ($s->fetchAll(PDO::FETCH_NUM) as $x) { $out[(int) $x[0]] = (string) $x[1]; }
    return $out;
}
/** la page du dépouillement où ranger une ligne : la page de sa première photo connue */
function rgt_dpage(string $ks, array $places, array $dp): string
{
    foreach (explode(',', trim($ks, ',')) as $k) { $p = $places[$k][2] ?? 0; if ($p && isset($dp[$p])) { return $dp[$p]; } }
    return '';
}
function rgt_ne_a(array $r): bool { return !empty(rgt_arr($r['cols_json'])['neA']); }

/* ═════════ 1. donner : le registre, ses photos, ses lignes (rien n'est visible ailleurs avant « Fabriquer ») ═════════ */
function rgt_qui(mixed $q): array
{
    $q = is_array($q) ? $q : []; $k = in_array($q['q'] ?? '', ['livre', 'gens', 'asso', 'ia', 'moi'], true) ? $q['q'] : '';
    return ['q' => $k, 'nom' => rgt_txt($q['nom'] ?? '', 200), 'titre' => rgt_txt($q['titre'] ?? '', 300), 'an' => rgt_txt($q['an'] ?? '', 40)];
}
/** les colonnes et les feuilles, telles que l'utilisateur les a vérifiées */
function rgt_cols(mixed $c): array
{
    $c = is_array($c) ? $c : []; $cols = []; $sheets = [];
    foreach (array_slice(is_array($c['cols'] ?? null) ? $c['cols'] : [], 0, 100) as $x) { if (is_array($x)) { $cols[] = ['c' => safe_int($x['c'] ?? 0), 'name' => rgt_txt($x['name'] ?? '', 160), 'field' => preg_match('/^[a-z]{0,12}$|^-$/', (string) ($x['field'] ?? '')) ? (string) $x['field'] : '']; } }
    foreach (array_slice(is_array($c['feuilles'] ?? null) ? $c['feuilles'] : [], 0, 60) as $x) { if (is_array($x)) { $sheets[] = ['name' => rgt_txt($x['name'] ?? '', 160), 'n' => safe_int($x['n'] ?? 0), 'kind' => rgt_txt($x['kind'] ?? '', 12)]; } }
    $ne = false; foreach ($cols as $x) { if ($x['field'] === 'lieu' && preg_match('/^ne(e|\(e\))? a\b|naissance|origine/', rgt_fold($x['name']))) { $ne = true; } }
    return ['feuille' => rgt_txt($c['feuille'] ?? '', 160), 'cols' => $cols, 'feuilles' => $sheets, 'neA' => $ne];
}
/** les pages voulues : [{k: [photos, la meilleure devant], nom}] ; une photo n'est que sur une page */
function rgt_pages(mixed $l): array
{
    $out = []; $seen = [];
    foreach (array_slice(is_array($l) ? $l : [], 0, RGT_PHOTOS) as $p) {
        if (!is_array($p)) { continue; }
        $k = array_values(array_filter(rgt_keys($p['k'] ?? [], 200), static function ($x) use (&$seen) { if (isset($seen[$x])) { return false; } $seen[$x] = true; return true; }));
        if ($k) { $out[] = ['k' => $k, 'nom' => rgt_txt($p['nom'] ?? '', 200), 'dp' => rgt_txt($p['dp'] ?? '', 20)]; }
    }
    return $out;
}
function rgt_chapitres(mixed $l): array
{
    $out = [];
    foreach (array_slice(is_array($l) ? $l : [], 0, 300) as $c) { if (is_array($c) && ($t = rgt_txt($c['titre'] ?? '', 200)) !== '') { $a = max(1, safe_int($c['de'] ?? 1)); $out[] = ['titre' => $t, 'de' => $a, 'a' => max($a, safe_int($c['a'] ?? $a))]; } }
    return $out;
}

function rgt_start(PDO $pdo, array $d): array
{
    rgt_ensure($pdo);
    $id = safe_int($d['id'] ?? 0); if ($id) { $was = rgt_row($pdo, $id); if ($was['etat'] !== 'envoi') { throw new LcndaBadInput('Ce registre est déjà fabriqué.'); } } // un envoi arrêté, repris au même endroit
    $rid = safe_int($d['recueil_id'] ?? 0);
    if ($rid) {
        if (!rcdp_recueil_row($pdo, $rid)) { throw new LcndaBadInput('Ce recueil n’existe plus.'); }
        $s = $pdo->prepare("SELECT id FROM rgt_registres WHERE recueil_id=? AND etat='pret' LIMIT 1"); $s->execute([$rid]); $have = (int) $s->fetchColumn(); $s->closeCursor();
        if ($have) { throw new LcndaBadInput('Ce recueil a déjà son relevé des noms : mets-le à jour avec le nouveau tableau.'); }
    }
    $titre = rgt_txt($d['titre'] ?? '', 200); if ($titre === '') { throw new LcndaBadInput('Donne un titre au recueil.'); }
    $pages = rgt_pages($d['pages'] ?? []); if (!$pages) { throw new LcndaBadInput('Il me faut au moins une photo.'); }
    $cote = rgt_txt($d['cote'] ?? '', 300);
    $plan = ['pages' => $pages, 'chapitres' => rgt_chapitres($d['chapitres'] ?? []), 'chap' => rgt_txt($d['chap'] ?? '', 160), 'nomme' => in_array($d['nomme'] ?? '', ['ordre', 'photo', 'texte'], true) ? $d['nomme'] : 'ordre',
        'lieu' => rgt_txt($d['lieu'] ?? '', 300), 'date' => rgt_txt($d['date'] ?? '', 100), 'type' => rgt_txt($d['type'] ?? '', 40), 'n' => min(RGT_LIGNES, max(0, safe_int($d['n'] ?? 0)))];
    $v = [$rid, $titre, $cote, rgt_json(rgt_qui($d['qui'] ?? [])), rgt_txt($d['fichier'] ?? '', 200), rgt_json(rgt_cols($d['cols'] ?? [])), rgt_json($plan), rgt_an($plan['date']) ?: rgt_an($titre)];
    if ($id) {
        $pdo->prepare('UPDATE rgt_registres SET deja=?, titre=?, cote=?, qui_json=?, fichier=?, cols_json=?, plan_json=?, annee=?, table_media_id=NULL, table_nouveau=0, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([...$v, $id]);
        $pdo->prepare('DELETE FROM rgt_lignes WHERE registre_id=?')->execute([$id]); // le tableau repart en entier (moins d'une seconde), son fichier aussi : ce n'est peut-être plus le même ; les photos arrivées, elles, restent
        $want = []; foreach ($pages as $p) { foreach ($p['k'] as $k) { $want[$k] = true; } } $gone = (int) $was['table_nouveau'] ? [(int) $was['table_media_id']] : []; $s = $pdo->prepare('SELECT k, media_id, nouveau FROM rgt_photos WHERE registre_id=?'); $s->execute([$id]);
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $p) { if (isset($want[(string) $p['k']])) { continue; } $pdo->prepare('DELETE FROM rgt_photos WHERE registre_id=? AND k=?')->execute([$id, (string) $p['k']]); if ((int) $p['nouveau'] && (int) $p['media_id']) { $gone[] = (int) $p['media_id']; } } if ($gone) { rgt_medias_retirer($pdo, $gone); }
    } else {
        $pdo->prepare("INSERT INTO rgt_registres(etat, deja, titre, cote, qui_json, fichier, cols_json, plan_json, annee) VALUES('envoi',?,?,?,?,?,?,?,?)")->execute($v); $id = (int) $pdo->lastInsertId();
    }
    $info = []; foreach (array_slice(is_array($d['photos'] ?? null) ? $d['photos'] : [], 0, RGT_PHOTOS) as $p) { if (is_array($p) && ($k = rgt_key($p['k'] ?? '')) !== '') { $info[$k] = $p; } }
    $ins = $pdo->prepare('INSERT INTO rgt_photos(registre_id, k, ordre, nom, info_json, w, h) VALUES(?,?,?,?,?,?,?) ON CONFLICT(registre_id, k) DO UPDATE SET ordre=excluded.ordre, nom=excluded.nom, info_json=excluded.info_json'); $o = 0;
    foreach ($pages as $p) { foreach ($p['k'] as $k) {
        $x = $info[$k] ?? []; $i = []; foreach (['nature', 'texte', 'nettete', 'dossier'] as $f) { $y = rgt_txt($x[$f] ?? '', 600); if ($y !== '') { $i[$f] = $y; } }
        $ins->execute([$id, $k, ++$o, rgt_txt($x['nom'] ?? $k, 300), $i ? rgt_json($i) : '', max(0, min(100000, safe_int($x['w'] ?? 0))), max(0, min(100000, safe_int($x['h'] ?? 0)))]);
    } }
    return ['id' => $id];
}

/** les lignes, par paquets ; renvoyées deux fois (coupure), elles ne sont pas doublées : le numéro d'ordre décide */
function rgt_add_lines(PDO $pdo, array $d): array
{
    $r = rgt_row($pdo, safe_int($d['id'] ?? 0)); if ($r['etat'] !== 'envoi') { throw new LcndaBadInput('Ce registre est déjà fabriqué.'); }
    $rows = array_slice(is_array($d['lignes'] ?? null) ? $d['lignes'] : [], 0, 2000); $id = (int) $r['id'];
    $have = $pdo->prepare('SELECT 1 FROM rgt_lignes WHERE registre_id=? AND n=?');
    $ins = rgt_insert($pdo); $n = 0;
    foreach ($rows as $x) {
        if (!is_array($x)) { continue; }
        $at = rgt_rang($x['n'] ?? 0); if ($at <= 0) { continue; }
        $have->execute([$id, $at]); $was = $have->fetchColumn(); $have->closeCursor(); if ($was) { continue; }
        $ins->execute(rgt_params($id, $at, $x, (int) $r['annee'], 200000.0)); $n++;
    }
    $s = $pdo->prepare('SELECT COUNT(*) FROM rgt_lignes WHERE registre_id=?'); $s->execute([$id]);
    return ['added' => $n, 'n' => (int) $s->fetchColumn()];
}
/** la place d'une ligne dans le registre : 12, ou 12,5 pour un nom ajouté entre deux autres ; 0 = refusée */
function rgt_rang(mixed $n): float { $n = is_int($n) || is_float($n) ? round((float) $n, 6) : 0.0; return is_finite($n) && $n > 0 && $n <= RGT_LIGNES * 2 ? $n : 0.0; }
function rgt_insert(PDO $pdo): PDOStatement
{
    return $pdo->prepare('INSERT INTO rgt_lignes(registre_id, n, ks, cherche, sure, etat, hors, ajout, vivant, lu_json, moi_json, suivi_json, zones_json, zmoi_json, non_json) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)');
}
/** ce que l'écran envoie pour une ligne → les colonnes de rgt_lignes (tout est borné ici) */
function rgt_params(int $rid, float $n, array $x, int $annee, float $zmax = 130.0): array
{
    $lu = rgt_lu(is_array($x['lu'] ?? null) ? $x['lu'] : []); $moi = rgt_moi($x['moi'] ?? []); $mk = array_key_exists('photos', $moi) ? rgt_keys($x['mk'] ?? []) : null;
    $suivi = []; foreach (array_slice(is_array($x['suivi'] ?? null) ? $x['suivi'] : [], -60) as $h) { if (is_array($h) && count($h) >= 3) { $suivi[] = [rgt_txt($h[0], 160), rgt_txt($h[1], 600), rgt_txt($h[2], 600)]; } }
    $z = rgt_zones($x['z'] ?? [], $zmax); $zm = rgt_zones($x['zm'] ?? [], 130.0, true);
    $non = array_values(array_unique(array_filter(array_map('intval', array_slice(is_array($x['non'] ?? null) ? $x['non'] : [], 0, 200)), static fn($i) => $i > 0)));
    $sure = in_array($x['sure'] ?? '', ['sure', 'doute', 'illisible'], true) ? $x['sure'] : 'sure'; $etat = in_array($x['etat'] ?? '', ['ok', 'fix', 'doute'], true) ? $x['etat'] : '';
    return [$rid, $n, rgt_ks($lu, $moi, $mk), rgt_fold(rgt_val($lu, $moi, 'nom') . ' ' . rgt_val($lu, $moi, 'prenom')), $sure, $etat, empty($x['hors']) ? 0 : 1, empty($x['ajout']) ? 0 : 1, rgt_vivant($lu, $moi, $annee),
        rgt_json($lu ?: (object) []), $moi ? rgt_json($moi) : '', $suivi ? rgt_json($suivi) : '', $z ? rgt_json($z) : '', $zm ? rgt_json($zm) : '', $non ? rgt_json($non) : ''];
}

/** des photos que le tableau cite, lesquelles sont déjà dans l'app (le même nom de fichier, gardé dans le titre) ? Rien n'est écrit : l'écran les montre, l'utilisateur les prend.
 *  Un numéro porté par plusieurs photos : celle qui va avec les autres (le même recueil, sinon ajoutée le même jour) */
function rgt_app(PDO $pdo, array $d): array
{
    $want = array_flip(rgt_keys($d['keys'] ?? [], 12000)); $c = $in = $poids = $out = $ou = $quand = []; $doubles = 0; if (!$want) { return ['photos' => [], 'ou' => [], 'doubles' => 0]; }
    if (db_table_exists($pdo, 'recueil_images')) { foreach ($pdo->query('SELECT DISTINCT media_id, recueil_id FROM recueil_images WHERE page_id IS NOT NULL')->fetchAll(PDO::FETCH_NUM) as $x) { $in[(int) $x[0]][] = 'r' . (int) $x[1]; } }
    $s = $pdo->query('SELECT m.id, m.title, m.filename, m.thumbnail, m.created_at FROM media m WHERE ' . RGT_PHOTO . ' ORDER BY m.id');
    while ($m = $s->fetch(PDO::FETCH_ASSOC)) {
        $k = ''; foreach ([rgt_photo_key(str_replace(['/', '\\'], ' ', (string) $m['title'])), rgt_photo_fin((string) $m['title']), rgt_photo_key((string) $m['filename'])] as $c1) { if ($c1 !== '' && isset($want[$c1])) { $k = $c1; break; } } if ($k === '') { continue; }
        $jour = 'j' . jour_note((string) $m['created_at']); $quand[$jour] ??= (string) $m['created_at']; $c[$k][] = $m + ['g' => [...($in[(int) $m['id']] ?? []), $jour]];
    }
    $s->closeCursor();
    foreach ($c as $l) { $vu = []; foreach ($l as $m) { foreach ($m['g'] as $g) { $vu[$g] = true; } } foreach ($vu as $g => $_) { $poids[$g] = ($poids[$g] ?? 0) + 1; } }
    foreach ($c as $k => $l) {
        $best = null; $top = -1.0; $par = ''; foreach ($l as $m) { foreach ($m['g'] as $g) { $p = $poids[$g] + ($g[0] === 'r' ? .5 : 0); if ($p > $top) { $top = $p; $best = $m; $par = $g; } } }
        if (count($l) > 1) { $doubles++; } $ou[$par] = ($ou[$par] ?? 0) + 1;
        $out[] = ['k' => (string) $k, 'id' => (int) $best['id'], 'title' => (string) $best['title'], 'filename' => (string) $best['filename'], 'thumbnail' => (string) ($best['thumbnail'] ?: $best['filename'])];
    }
    arsort($ou); $la = []; foreach (array_slice($ou, 0, 6, true) as $g => $n) { if ($g[0] === 'r') { $rec = rcdp_recueil_row($pdo, (int) substr($g, 1)); $la[] = ['recueil' => (int) substr($g, 1), 'titre' => (string) ($rec['title'] ?? ''), 'n' => $n, 'registre' => rgt_de($pdo, (int) substr($g, 1))]; } else { $la[] = ['jour' => $quand[$g] ?? '', 'n' => $n]; } }
    return ['photos' => $out, 'ou' => $la, 'doubles' => $doubles];
}
/** une photo est arrivée (envoyée par lib/lots.php, ou déjà dans l'app : la même empreinte) */
function rgt_set_photos(PDO $pdo, array $d): array
{
    $r = rgt_row($pdo, safe_int($d['id'] ?? 0)); if ($r['etat'] !== 'envoi') { throw new LcndaBadInput('Ce registre est déjà fabriqué.'); }
    $m = $pdo->prepare('SELECT m.created_at FROM media m WHERE m.id=? AND ' . RGT_PHOTO); $n = 0;
    $u = $pdo->prepare('UPDATE rgt_photos SET media_id=?, nouveau=?, w=CASE WHEN ?>0 THEN ? ELSE w END, h=CASE WHEN ?>0 THEN ? ELSE h END WHERE registre_id=? AND k=?');
    foreach (array_slice(is_array($d['items'] ?? null) ? $d['items'] : [], 0, 500) as $x) {
        if (!is_array($x)) { continue; }
        $mid = safe_int($x['media_id'] ?? 0); $m->execute([$mid]); $le = $m->fetchColumn(); $m->closeCursor(); if ($le === false) { continue; }
        $neuf = !empty($x['nouveau']) && (string) $le >= (string) $r['created_at']; // une photo d'avant ce registre n'est jamais « ajoutée par l'envoi » : « Tout défaire » n'y touche pas
        $w = max(0, min(100000, safe_int($x['w'] ?? 0))); $h = max(0, min(100000, safe_int($x['h'] ?? 0)));
        $u->execute([$mid, $neuf ? 1 : 0, $w, $w, $h, $h, (int) $r['id'], rgt_key($x['k'] ?? '')]); $n += $u->rowCount();
    }
    return ['set' => $n] + rgt_etat_envoi($pdo, (int) $r['id']);
}
function rgt_etat_envoi(PDO $pdo, int $id): array
{
    $s = $pdo->prepare('SELECT COUNT(*), SUM(media_id IS NOT NULL) FROM rgt_photos WHERE registre_id=?'); $s->execute([$id]); $x = $s->fetch(PDO::FETCH_NUM) ?: [0, 0]; $s->closeCursor();
    $s = $pdo->prepare('SELECT COUNT(*) FROM rgt_lignes WHERE registre_id=?'); $s->execute([$id]);
    return ['photos' => (int) $x[0], 'envoyees' => (int) $x[1], 'lignes' => (int) $s->fetchColumn()];
}
/** le tableau d'origine, gardé sans retouche avec le recueil */
function rgt_set_table(PDO $pdo, array $d): array
{
    $r = rgt_row($pdo, safe_int($d['id'] ?? 0)); $mid = safe_int($d['media_id'] ?? 0);
    $s = $pdo->prepare('SELECT created_at FROM media WHERE id=?'); $s->execute([$mid]); $le = $s->fetchColumn(); $s->closeCursor(); if ($le === false) { throw new LcndaBadInput('Le tableau n’a pas été gardé : recommence.'); }
    $pdo->prepare('UPDATE rgt_registres SET table_media_id=?, table_nouveau=? WHERE id=?')->execute([$mid, !empty($d['nouveau']) && (string) $le >= (string) $r['created_at'] ? 1 : 0, (int) $r['id']]);
    return ['ok' => true];
}
/** ce qu'il reste à envoyer (reprendre après une coupure) */
function rgt_reste(PDO $pdo, int $id): array
{
    $r = rgt_row($pdo, $id); if ($r['etat'] !== 'envoi') { throw new LcndaBadInput('Ce registre est déjà fabriqué.'); }
    $s = $pdo->prepare('SELECT k, nom FROM rgt_photos WHERE registre_id=? AND media_id IS NULL ORDER BY ordre, k'); $s->execute([$id]);
    return ['id' => $id, 'titre' => (string) $r['titre'], 'manque' => $s->fetchAll(PDO::FETCH_ASSOC), 'table' => !empty($r['table_media_id']), 'attendues' => safe_int(rgt_arr($r['plan_json'])['n'] ?? 0)] + rgt_etat_envoi($pdo, $id);
}

/** Les zones d'une ligne, toutes en % de leur photo. « !3196 » : reçue en points de la photo (l'écran ne l'avait pas ouverte) → convertie ici.
 *  $photos : k → [media_id, largeur, hauteur] ; $perdues : celles dont la photo manque, ou qui tombent en dehors */
function rgt_en_pct(PDO $pdo, array $zones, array &$photos, int &$perdues): array
{
    static $fn = []; $out = [];
    foreach ($zones as $k => $q) {
        $k = (string) $k; $pts = str_starts_with($k, '!'); if ($pts) { $k = substr($k, 1); }
        if (!isset($photos[$k])) { $perdues++; continue; }
        if ($pts) {
            if (!$photos[$k][1] || !$photos[$k][2]) { $o = spl_object_id($pdo); $s = $fn[$o] ??= $pdo->prepare('SELECT filename FROM media WHERE id=?'); $s->execute([$photos[$k][0]]); $f = (string) $s->fetchColumn(); $s->closeCursor(); [$photos[$k][1], $photos[$k][2]] = rgt_taille($f); }
            [, $w, $h] = $photos[$k]; if (!$w || !$h) { $perdues++; $photos[$k][1] = $photos[$k][2] = 0; continue; }
            $q = array_map(static fn($v, $i) => $v * 100 / ($i % 2 ? $w : $h), $q, array_keys($q)); // [demi-hauteur, x, y, x, y…] : rangs impairs = x
        }
        $q = rgt_zone($q); if ($q) { $out[$k] = $q; } else { $perdues++; }
    }
    return $out;
}

/* ═════════ 2. fabriquer : tout d'un coup, dans une seule écriture ; et tout défaire ═════════ */
/** largeur et hauteur telles que l'image se montre (l'orientation de l'appareil comprise) */
function rgt_taille(string $file): array
{
    $path = MEDIA_DIR . '/' . ltrim(str_replace('\\', '/', $file), '/'); if ($file === '' || str_contains($file, '..') || !is_file($path)) { return [0, 0]; }
    $i = @getimagesize($path); if (!is_array($i)) { return [0, 0]; } $w = (int) $i[0]; $h = (int) $i[1];
    if (($i[2] ?? 0) === IMAGETYPE_JPEG && ($f = @fopen($path, 'rb'))) { // l'orientation est dans les premiers blocs du fichier
        $b = (string) fread($f, 131072); fclose($f); $p = 2; $n = strlen($b);
        while ($p + 4 <= $n && $b[$p] === "\xFF") { $m = ord($b[$p + 1]); if ($m === 0xDA) { break; } $s = (ord($b[$p + 2]) << 8) | ord($b[$p + 3]);
            if ($m === 0xE1 && substr($b, $p + 4, 6) === "Exif\0\0") { if (image_exif_orientation(substr($b, $p + 10, $s)) >= 5) { [$w, $h] = [$h, $w]; } break; } $p += 2 + $s; }
    }
    return [$w, $h];
}
function rgt_tailles(PDO $pdo, string $ids): array
{
    $out = []; $s = $pdo->prepare('SELECT filename FROM media WHERE id=?');
    foreach (array_slice(array_unique(array_filter(array_map('intval', explode(',', $ids)), static fn($i) => $i > 0)), 0, 400) as $id) { $s->execute([$id]); $f = $s->fetchColumn(); $s->closeCursor(); if ($f !== false) { $out[$id] = rgt_taille((string) $f); } }
    return ['tailles' => (object) $out];
}

function rgt_build(PDO $pdo, array $d): array
{
    $r = rgt_row($pdo, safe_int($d['id'] ?? 0)); $id = (int) $r['id'];
    if ($r['etat'] !== 'envoi') { throw new LcndaBadInput('Ce registre est déjà fabriqué.'); }
    $plan = rgt_arr($r['plan_json']); $e = rgt_etat_envoi($pdo, $id);
    if ($e['envoyees'] < $e['photos'] && empty($d['sans'])) { throw new LcndaBadInput(i18n_t('Des photos manquent encore ({n}) : reprends l’envoi.', ['n' => (string) ($e['photos'] - $e['envoyees'])])); }
    if ($e['lignes'] < (int) ($plan['n'] ?? 0)) { throw new LcndaBadInput('Le tableau n’est pas arrivé en entier : reprends l’envoi.'); }
    if (!$e['envoyees']) { throw new LcndaBadInput('Il me faut au moins une photo.'); }
    $s = $pdo->prepare('SELECT k, media_id, w, h, nom FROM rgt_photos WHERE registre_id=? AND media_id IS NOT NULL ORDER BY ordre, k'); $s->execute([$id]);
    $ph = []; foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $p) { $ph[(string) $p['k']] = $p; }
    $qui = rgt_arr($r['qui_json']); $cols = rgt_arr($r['cols_json']); $recu = ['images' => [], 'chapitres' => []];
    // 📚 le recueil, sa campagne de photos, ses pages (les prises du même jour ensemble, la meilleure retenue)
    if ((int) $r['deja']) { $rid = (int) $r['deja']; if (!rcdp_recueil_row($pdo, $rid)) { throw new LcndaBadInput('Ce recueil n’existe plus.'); } }
    else {
        $rid = (int) save_recueil($pdo, ['title' => $r['titre'], 'reference' => $r['cote'], 'place_text' => $plan['lieu'] ?? '', 'date_text' => $plan['date'] ?? '', 'icon' => '📚', 'description' => rgt_source_text($qui)])['id'];
        $recu['recueil'] = $rid;
        $s = $pdo->prepare('SELECT id FROM recueil_versions WHERE recueil_id=? ORDER BY position, id LIMIT 1'); $s->execute([$rid]); $vid = (int) $s->fetchColumn(); $s->closeCursor();
        $insP = $pdo->prepare('INSERT INTO recueil_pages(recueil_id, position, label) VALUES(?,?,?)');
        $insI = $pdo->prepare("INSERT INTO recueil_images(recueil_id, version_id, page_id, media_id, role, position) VALUES(?,?,?,?,'page',?)");
        $best = $pdo->prepare('UPDATE recueil_pages SET best_image_id=? WHERE id=?');
        $link = $pdo->prepare("INSERT INTO family_collection_media(collection_type, collection_id, media_id, position, role) SELECT 'recueil', ?, ?, ?, '' WHERE NOT EXISTS (SELECT 1 FROM family_collection_media WHERE collection_type='recueil' AND collection_id=? AND media_id=?)");
        $pos = 0; $ip = 0; $num = [];
        foreach ($plan['pages'] ?? [] as $i => $pg) {
            $ks = array_values(array_filter($pg['k'], static fn($k) => isset($ph[$k]))); if (!$ks) { continue; }
            $insP->execute([$rid, ++$pos, (string) $pg['nom']]); $pid = (int) $pdo->lastInsertId(); $num[$i + 1] = $pid; $done = []; $first = 0;
            foreach ($ks as $k) { $mid = (int) $ph[$k]['media_id']; if (isset($done[$mid])) { continue; } $done[$mid] = true; $insI->execute([$rid, $vid, $pid, $mid, ++$ip]); $first = $first ?: (int) $pdo->lastInsertId(); $link->execute([$rid, $mid, $ip, $rid, $mid]); }
            if (count($done) > 1) { $best->execute([$first, $pid]); }
        }
        $recu['chapitres'] = rgt_faire_chapitres($pdo, $rid, $plan['chapitres'] ?? [], $num);
    }
    // 📑 son dépouillement, relié page à page (les photos y sont reliées, jamais recopiées)
    $pages = rcdp_recueil_pages($pdo, $rid); if (!$pages) { throw new LcndaBadInput('Ce recueil n’a pas de page.'); }
    $types = archive_digest_record_types(); $type = isset($types[$plan['type'] ?? '']) ? $plan['type'] : 'autre';
    $dg = rcdp_create($pdo, ['recueil_id' => $rid, 'from_page_id' => $pages[0]['id'], 'to_page_id' => $pages[count($pages) - 1]['id'], 'start_page' => '1', 'record_type' => $type, 'year_text' => (string) ($plan['date'] ?? '') ?: ((int) $r['annee'] ? (string) $r['annee'] : ''), 'mode' => 'new']);
    $did = (int) $dg['archive_digest_id']; $recu['depouillement'] = $did;
    $src = rgt_source_text($qui); if ($src !== '') { $pdo->prepare('UPDATE archive_digest_entries SET notes=? WHERE id=?')->execute([$src, $did]); }
    $r['recueil_id'] = $rid; $r['archive_digest_id'] = $did;
    // 👤 chaque nom : une personne relevée du dépouillement, à la bonne page ; les zones passent en % de leur photo
    $places = rgt_places($pdo, $r); $dp = rgt_dpages($pdo, $r); $dim = []; $lost = 0; $n = 0;
    foreach ($ph as $k => $p) { $dim[$k] = [(int) $p['media_id'], (int) $p['w'], (int) $p['h']]; }
    $s = $pdo->prepare('SELECT id, ks, hors, lu_json, moi_json, zones_json FROM rgt_lignes WHERE registre_id=? AND digest_person_id IS NULL ORDER BY n, id LIMIT 1000');
    $ins = rgt_insert_person($pdo); $upd = $pdo->prepare('UPDATE rgt_lignes SET digest_person_id=?, zones_json=? WHERE id=?');
    while (true) {
        $s->execute([$id]); $rows = $s->fetchAll(PDO::FETCH_ASSOC); $s->closeCursor(); if (!$rows) { break; }
        foreach ($rows as $x) {
            $lu = rgt_arr($x['lu_json']); $moi = rgt_arr($x['moi_json']); $z = rgt_en_pct($pdo, rgt_arr($x['zones_json']), $dim, $lost);
            $p = rgt_personne($lu, $moi, !empty($cols['neA'])); $page = rgt_dpage((string) $x['ks'], $places, $dp);
            $ins->execute([$did, null, ...array_values($p), $page, '', '']); $pid = (int) $pdo->lastInsertId();
            if ((int) $x['hors']) { $pdo->prepare('DELETE FROM archive_digest_people WHERE id=?')->execute([$pid]); }
            $upd->execute([$pid, $z ? rgt_json($z) : '', (int) $x['id']]); $n++;
        }
    }
    $pdo->prepare("UPDATE rgt_registres SET etat='pret', recueil_id=?, archive_digest_id=?, recu_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=?")->execute([$rid, $did, rgt_json($recu), $id]);
    log_change($pdo, 'recueil', $rid, 'registre', 'Registre entier « ' . $r['titre'] . ' » : ' . $n . ' noms, ' . count($pages) . ' pages');
    return ['id' => $id, 'recueil_id' => $rid, 'archive_digest_id' => $did, 'noms' => $n, 'pages' => count($pages), 'zones_perdues' => $lost];
}
function rgt_insert_person(PDO $pdo): PDOStatement
{
    return $pdo->prepare('INSERT INTO archive_digest_people(archive_digest_id, id, first_name, last_name, age_text, birth_place, occupation, extra_info, notes, page_number, household_key, address) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)');
}
/** « Source des noms : « titre », relevé fait par X, 1987 » (dans la langue de l'app) */
function rgt_source_text(array $q): string
{
    $who = (string) ($q['nom'] ?? ''); $by = match ($q['q'] ?? '') { 'ia' => $who !== '' ? i18n_t('relevé fait par une IA ({nom})', ['nom' => $who]) : i18n_t('relevé fait par une IA'), 'moi' => i18n_t('relevé fait par moi'), '' => $who, default => $who !== '' ? i18n_t('relevé fait par {nom}', ['nom' => $who]) : '' };
    $l = array_values(array_filter([(string) ($q['titre'] ?? '') !== '' ? '« ' . $q['titre'] . ' »' : '', $by, (string) ($q['an'] ?? '')], static fn($x) => $x !== ''));
    return $l ? i18n_t('Source des noms : {x}', ['x' => implode(', ', $l)]) : '';
}
/** 📑 un chapitre du sommaire par chapitre du relevé ; $num : rang de la page → son numéro en base */
function rgt_faire_chapitres(PDO $pdo, int $rid, array $list, array $num): array
{
    if (!$list || !$num) { return []; }
    require_once __DIR__ . '/recueil_toc.php';
    $out = []; $rang = array_keys($num);
    foreach ($list as $c) {
        $in = array_values(array_filter($rang, static fn($i) => $i >= $c['de'] && $i <= $c['a'])); if (!$in) { continue; }
        $out[] = ['title' => $c['titre'], 'page_from' => $num[$in[0]], 'page_to' => $num[$in[count($in) - 1]]];
    }
    return $out ? recueil_toc_accept($pdo, ['recueil_id' => $rid, 'chapters' => $out])['ids'] : [];
}

/** les fichiers que cet envoi avait ajoutés, et qui ne servent nulle part ailleurs */
function rgt_medias_retirer(PDO $pdo, array $mids): int
{
    if (!$mids) { return 0; }
    require_once __DIR__ . '/media_sert_ailleurs.php'; $gone = 0; $files = []; $used = media_sert_ailleurs($pdo, $mids); $f = $pdo->prepare('SELECT filename, thumbnail FROM media WHERE id=?'); $del = $pdo->prepare('DELETE FROM media WHERE id=?');
    foreach (array_unique($mids) as $mid) { if (isset($used[$mid])) { continue; } $f->execute([$mid]); $m = $f->fetch(PDO::FETCH_ASSOC); $f->closeCursor(); if (!$m) { continue; } $del->execute([$mid]); array_push($files, (string) $m['filename'], (string) $m['thumbnail']); $gone++; }
    media_fichiers_effacer($pdo, $files);
    return $gone;
}
/** ↶ tout défaire : le recueil, son dépouillement, les noms, et les photos que cet envoi avait ajoutées (jamais une photo qui sert ailleurs) */
function rgt_undo(PDO $pdo, array $d): array
{
    $r = rgt_row($pdo, safe_int($d['id'] ?? 0)); $id = (int) $r['id']; $recu = rgt_arr($r['recu_json']);
    $s = $pdo->prepare("SELECT id, lien_json FROM rgt_lignes WHERE registre_id=? AND lien_json<>''"); $s->execute([$id]);
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $x) { rgt_defaire_lien($pdo, rgt_arr($x['lien_json'])); } // ce que « C'est sa fiche » avait ajouté
    $s = $pdo->prepare('SELECT media_id FROM rgt_photos WHERE registre_id=? AND nouveau=1 AND media_id IS NOT NULL'); $s->execute([$id]); $mids = array_map('intval', $s->fetchAll(PDO::FETCH_COLUMN));
    $tabs = array_map('intval', $recu['tables'] ?? []); if ((int) $r['table_nouveau'] && (int) $r['table_media_id']) { $tabs[] = (int) $r['table_media_id']; } // le tableau d'origine, et ceux des mises à jour
    $did = (int) ($r['archive_digest_id'] ?? 0); if ($did && archive_digest_row($pdo, $did)) { delete_archive_digest($pdo, ['id' => $did]); }
    $pdo->prepare('DELETE FROM rgt_registres WHERE id=?')->execute([$id]);
    $rid = (int) ($recu['recueil'] ?? 0); if ($rid && rcdp_recueil_row($pdo, $rid)) { delete_recueil($pdo, ['id' => $rid]); }
    $gone = rgt_medias_retirer($pdo, $mids); rgt_medias_retirer($pdo, $tabs);
    log_change($pdo, 'recueil', $rid ?: null, 'registre', 'Registre entier « ' . $r['titre'] . ' » annulé');
    return ['undone' => true, 'photos' => $gone, 'gardees' => count(array_unique($mids)) - $gone];
}

/* ═════════ 3. lire : tout le registre, pour vérifier ═════════ */
function rgt_list(PDO $pdo): array
{
    if (!rgt_has($pdo)) { return ['registres' => []]; }
    $out = []; $k = rcdp_kiosk();
    $c = []; foreach ($pdo->query("SELECT registre_id, COUNT(*) AS n, SUM(etat IN ('ok','fix')) AS v, SUM(etat='doute') AS d, SUM(etat='fix') AS f FROM rgt_lignes WHERE hors=0 GROUP BY registre_id")->fetchAll(PDO::FETCH_ASSOC) as $x) { $c[(int) $x['registre_id']] = $x; }
    foreach ($pdo->query('SELECT r.*, c.title AS recueil FROM rgt_registres r LEFT JOIN recueils c ON c.id=r.recueil_id WHERE r.etat<>\'maj\' ORDER BY r.updated_at DESC, r.id DESC LIMIT 200')->fetchAll(PDO::FETCH_ASSOC) as $r) {
        if ($k && rgt_cache($pdo, $r)) { continue; }
        $x = $c[(int) $r['id']] ?? []; $e = $r['etat'] === 'envoi' ? rgt_etat_envoi($pdo, (int) $r['id']) : null;
        $out[] = ['id' => (int) $r['id'], 'etat' => $r['etat'], 'titre' => (string) ($r['recueil'] ?? '') ?: (string) $r['titre'], 'cote' => (string) $r['cote'], 'recueil_id' => (int) $r['recueil_id'], 'archive_digest_id' => (int) $r['archive_digest_id'],
            'noms' => (int) ($x['n'] ?? 0), 'verifies' => (int) ($x['v'] ?? 0), 'corriges' => (int) ($x['f'] ?? 0), 'revoir' => (int) ($x['d'] ?? 0), 'envoi' => $e, 'updated_at' => (string) $r['updated_at'], 'source' => rgt_source_text(rgt_arr($r['qui_json']))];
    }
    return ['registres' => $out];
}
/** le registre d'un recueil (ou d'un dépouillement), s'il en a un */
function rgt_de(PDO $pdo, int $recueil, int $digest = 0): int
{
    if (!rgt_has($pdo)) { return 0; }
    $s = $pdo->prepare("SELECT id FROM rgt_registres WHERE etat='pret' AND " . ($digest ? 'archive_digest_id=?' : 'recueil_id=?') . ' ORDER BY id DESC LIMIT 1'); $s->execute([$digest ?: $recueil]); $id = (int) $s->fetchColumn(); $s->closeCursor();
    return $id;
}
function rgt_get(PDO $pdo, array $q): array
{
    $id = safe_int($q['id'] ?? 0) ?: rgt_de($pdo, safe_int($q['recueil'] ?? 0), safe_int($q['digest'] ?? 0));
    if (!$id && safe_int($q['ligne'] ?? 0) && rgt_has($pdo)) { $s = $pdo->prepare('SELECT registre_id FROM rgt_lignes WHERE id=?'); $s->execute([safe_int($q['ligne'])]); $id = (int) $s->fetchColumn(); $s->closeCursor(); }
    if (!$id) { return ['registre' => null]; }
    $r = rgt_row($pdo, $id); if (rgt_cache($pdo, $r)) { throw new LcndaBadInput('Mode consultation : ce registre n’est pas communicable.'); }
    if ($r['etat'] !== 'pret') { return ['registre' => null, 'envoi' => rgt_reste($pdo, $id)]; }
    $k = rcdp_kiosk(); $plan = rgt_arr($r['plan_json']);
    $rec = rcdp_recueil_row($pdo, (int) $r['recueil_id']) ?: []; $dp = rgt_dpages($pdo, $r); $places = rgt_places($pdo, $r);
    $s = $pdo->prepare('SELECT p.k, p.nom, p.media_id, p.w, p.h, p.info_json, m.filename, m.thumbnail, m.title FROM rgt_photos p LEFT JOIN media m ON m.id=p.media_id WHERE p.registre_id=? ORDER BY p.ordre, p.k'); $s->execute([$id]);
    $plus = rgt_photos_en_plus($pdo, $r); $photos = []; foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $p) { if (!(int) $p['media_id'] && isset($plus[(string) $p['k']])) { $p = $plus[(string) $p['k']] + ['w' => 0, 'h' => 0] + $p; } $photos[] = ['k' => (string) $p['k'], 'nom' => $p['nom'], 'media_id' => (int) $p['media_id'], 'filename' => (string) $p['filename'], 'thumbnail' => (string) ($p['thumbnail'] ?: $p['filename']), 'w' => (int) $p['w'], 'h' => (int) $p['h'], 'info' => rgt_arr($p['info_json']) ?: null, 'page' => $places[(string) $p['k']][2] ?? 0]; }
    $vus = array_flip(array_map('strval', array_column($photos, 'k'))); foreach ($plus as $kk => $p) { if (!isset($vus[(string) $kk])) { $photos[] = ['k' => (string) $kk, 'nom' => (string) ($p['title'] ?: $p['filename']), 'media_id' => (int) $p['media_id'], 'filename' => (string) $p['filename'], 'thumbnail' => (string) ($p['thumbnail'] ?: $p['filename']), 'w' => 0, 'h' => 0, 'info' => null, 'page' => $places[(string) $kk][2] ?? 0]; } }
    $s = $pdo->prepare('SELECT p.id, p.label, i.media_id AS best FROM recueil_pages p LEFT JOIN recueil_images i ON i.id=p.best_image_id WHERE p.recueil_id=? ORDER BY p.position, p.id'); $s->execute([(int) $r['recueil_id']]);
    $pages = []; foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $n => $p) { $pages[] = ['id' => (int) $p['id'], 'num' => $n + 1, 'nom' => (string) $p['label'], 'best' => (int) $p['best'], 'dp' => $dp[(int) $p['id']] ?? '']; }
    // les lignes : du JSON déjà écrit, assemblé tel quel (17 000 lignes ne remplissent pas la mémoire)
    $s = $pdo->prepare('SELECT l.*, a.id AS ap, a.person_id, a.first_name AS af, a.last_name AS al, p.first_name AS pf, p.last_name AS pl, p.is_private AS p_private, p.living_status AS p_living FROM rgt_lignes l
        LEFT JOIN archive_digest_people a ON a.id=l.digest_person_id LEFT JOIN persons p ON p.id=a.person_id WHERE l.registre_id=? ORDER BY l.n, l.id'); $s->execute([$id]);
    $vit = (int) $r['archive_digest_id'] && rcdp_digest_row($pdo, (int) $r['archive_digest_id']) !== null; // le dépouillement est encore là
    $lines = []; $hidden = 0; $j = static fn($x, $v) => $x !== '' && $x !== null ? $x : $v;
    while ($x = $s->fetch(PDO::FETCH_ASSOC)) {
        if ($k && ((int) $x['vivant'] || (int) $x['hors'] || (!empty($x['person_id']) && rcdp_person_hidden($x)))) { if (!(int) $x['hors']) { $hidden++; } continue; }
        $moi = $j($x['moi_json'], '{}');
        // corrigé (ou retiré) dans Listes › Dépouillements depuis : cela compte ici aussi
        if ($x['ap'] !== null) {
            $al = (string) $x['al']; $af = (string) $x['af'];
            $pareil = $x['moi_json'] === '' && ($al === '' ? !str_contains($x['lu_json'], '"nom":') : str_contains($x['lu_json'], '"nom":' . rgt_json($al))) && ($af === '' ? !str_contains($x['lu_json'], '"prenom":') : str_contains($x['lu_json'], '"prenom":' . rgt_json($af)));
            if (!$pareil) { $lu = rgt_arr($x['lu_json']); $m = rgt_arr($moi); if (rgt_val($lu, $m, 'nom') !== $al) { $m['nom'] = $al; } if (rgt_val($lu, $m, 'prenom') !== $af) { $m['prenom'] = $af; } if ($m) { $moi = rgt_json($m); } }
        } elseif ($vit && (int) $x['digest_person_id'] && !(int) $x['hors']) { if ($k) { continue; } $x['hors'] = 1; }
        $lines[] = '[' . (int) $x['id'] . ',' . (float) $x['n'] . ',' . $j($x['lu_json'], '{}') . ',' . $moi . ',' . $j($x['suivi_json'], '[]') . ',"' . $x['sure'] . '","' . $x['etat'] . '",' . (int) $x['hors'] . ',' . (int) $x['ajout'] . ','
            . $j($x['zones_json'], '{}') . ',' . $j($x['zmoi_json'], '{}') . ',' . (int) $x['ap'] . ',' . (int) $x['person_id'] . ',' . rgt_json($x['person_id'] ? trim($x['pf'] . ' ' . $x['pl']) : '') . ',' . $j($x['non_json'], '[]') . ',' . (int) $x['vivant'] . ']';
    }
    $s->closeCursor();
    $tab = null; if ((int) $r['table_media_id'] && !$k) { $s = $pdo->prepare('SELECT id, title, filename FROM media WHERE id=?'); $s->execute([(int) $r['table_media_id']]); $tab = $s->fetch(PDO::FETCH_ASSOC) ?: null; $s->closeCursor(); }
    $av = null; if (!$k && db_table_exists($pdo, 'rgt_avant')) { $s = $pdo->prepare('SELECT quand, quoi FROM rgt_avant WHERE registre_id=?'); $s->execute([$id]); $av = $s->fetch(PDO::FETCH_ASSOC) ?: null; $s->closeCursor(); }
    return ['registre' => ['id' => $id, 'recueil_id' => (int) $r['recueil_id'], 'archive_digest_id' => (int) $r['archive_digest_id'], 'deja' => (int) $r['deja'], 'titre' => (string) ($rec['title'] ?? $r['titre']), 'cote' => (string) ($rec['reference'] ?? $r['cote']),
        'qui' => rgt_arr($r['qui_json']), 'fichier' => (string) $r['fichier'], 'table' => $tab, 'cols' => rgt_arr($r['cols_json']), 'nomme' => $plan['nomme'] ?? 'ordre', 'chap' => (string) ($plan['chap'] ?? ''), 'annee' => (int) $r['annee'], 'pos' => (int) $r['pos'], 'q' => (string) $r['q'],
        'caches' => $hidden, 'avant' => $av, 'created_at' => (string) $r['created_at']], 'photos' => $photos, 'pages' => $pages, 'lignes' => $lines];
}

/* ═════════ 4. vérifier : chaque geste est gardé tout de suite, et le dépouillement suit ═════════ */
/** la personne relevée du dépouillement dit la même chose que la ligne (colonnes visées une par une : la fiche reliée, le foyer… ne bougent pas) */
function rgt_suit(PDO $pdo, array $r, array $x, array $places, array $dp): int
{
    static $la = [], $st = []; $o = spl_object_id($pdo); $did = (int) $r['archive_digest_id']; $pid = (int) $x['digest_person_id'];
    $la[$o . ':' . $did] ??= $did > 0 && rcdp_digest_row($pdo, $did) !== null;
    if (!$la[$o . ':' . $did]) { return $pid; } // le dépouillement a été supprimé : le registre continue sans lui
    if ((int) $x['hors']) { if ($pid) { $pdo->prepare('DELETE FROM archive_digest_people WHERE id=? AND archive_digest_id=?')->execute([$pid, $did]); } return $pid; }
    $p = rgt_personne(rgt_arr($x['lu_json']), rgt_arr($x['moi_json']), rgt_ne_a($r)); $page = rgt_dpage((string) $x['ks'], $places, $dp);
    if ($pid) {
        $u = $st[$o] ??= $pdo->prepare('UPDATE archive_digest_people SET first_name=?, last_name=?, age_text=?, birth_place=?, occupation=?, extra_info=?, notes=?, page_number=?, updated_at=CURRENT_TIMESTAMP WHERE id=? AND archive_digest_id=?');
        $u->execute([...array_values($p), $page, $pid, $did]); if ($u->rowCount()) { return $pid; }
    }
    $s = $pdo->prepare('SELECT 1 FROM archive_digest_people WHERE id=?'); $s->execute([$pid]); $pris = $s->fetchColumn(); $s->closeCursor();
    rgt_insert_person($pdo)->execute([$did, $pid && !$pris ? $pid : null, ...array_values($p), $page, '', '']); $new = (int) $pdo->lastInsertId();
    $l = rgt_arr($x['lien_json'] ?? ''); // remise après « Retirer » : sa fiche reliée revient avec elle
    if (!empty($l['person_id']) && person_exists($pdo, (int) $l['person_id'])) { $pdo->prepare('UPDATE archive_digest_people SET person_id=? WHERE id=?')->execute([(int) $l['person_id'], $new]); }
    return $new;
}
function rgt_ligne_row(PDO $pdo, int $id): array
{
    if ($id <= 0 || !rgt_has($pdo)) { throw new LcndaBadInput('Ce nom n’est plus dans le registre.'); }
    $s = $pdo->prepare('SELECT * FROM rgt_lignes WHERE id=?'); $s->execute([$id]); $x = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    if (!$x) { throw new LcndaBadInput('Ce nom n’est plus dans le registre.'); }
    return $x;
}
function rgt_save(PDO $pdo, array $d): array
{
    $r = rgt_row($pdo, safe_int($d['id'] ?? 0)); $id = (int) $r['id']; if ($r['etat'] !== 'pret') { throw new LcndaBadInput('Fabrique d’abord le recueil.'); }
    rgt_photos_rejoindre($pdo, $r);
    $annee = (int) $r['annee']; $ids = []; $n = 0; $rows = array_slice(is_array($d['lignes'] ?? null) ? $d['lignes'] : [], 0, 3000); $dels = array_slice(is_array($d['del'] ?? null) ? $d['del'] : [], 0, 3000);
    if ($rows || $dels) {
        $places = rgt_places($pdo, $r); $dp = rgt_dpages($pdo, $r);
        $get = $pdo->prepare('SELECT * FROM rgt_lignes WHERE id=? AND registre_id=?');
        $upd = $pdo->prepare('UPDATE rgt_lignes SET ks=?, cherche=?, etat=?, hors=?, vivant=?, moi_json=?, suivi_json=?, zmoi_json=?, non_json=?, digest_person_id=?, updated_at=CURRENT_TIMESTAMP WHERE id=?');
        foreach ($rows as $x) {
            if (!is_array($x)) { continue; } $lid = safe_int($x['id'] ?? 0);
            if (!$lid) { // ＋ un nom oublié
                $at = rgt_rang($x['n'] ?? 0); if ($at <= 0) { continue; }
                $c = $pdo->prepare('SELECT COUNT(*) FROM rgt_lignes WHERE registre_id=?'); $c->execute([$id]); if ((int) $c->fetchColumn() >= RGT_LIGNES) { throw new LcndaBadInput('Ce registre a trop de lignes.'); }
                $x['ajout'] = 1; rgt_insert($pdo)->execute(rgt_params($id, $at, $x, $annee)); $lid = (int) $pdo->lastInsertId(); $get->execute([$lid, $id]); $new = $get->fetch(PDO::FETCH_ASSOC); $get->closeCursor();
                $pid = rgt_suit($pdo, $r, $new, $places, $dp); if ($pid) { $pdo->prepare('UPDATE rgt_lignes SET digest_person_id=? WHERE id=?')->execute([$pid, $lid]); }
                $ids[(string) safe_int($x['i'] ?? 0)] = $lid; $n++; continue;
            }
            $get->execute([$lid, $id]); $old = $get->fetch(PDO::FETCH_ASSOC); $get->closeCursor(); if (!$old) { continue; }
            // ce que dit le tableau ne se retouche jamais : seulement ce que l'utilisateur a corrigé, son suivi, sa zone
            $p = rgt_params($id, (float) $old['n'], ['lu' => rgt_arr($old['lu_json']), 'sure' => $old['sure'], 'z' => [], 'ajout' => $old['ajout']] + $x, $annee);
            $now = ['ks' => $p[2], 'cherche' => $p[3], 'etat' => $p[5], 'hors' => $p[6], 'vivant' => $p[8], 'moi_json' => $p[10], 'suivi_json' => $p[11], 'zmoi_json' => $p[13], 'non_json' => $p[14]];
            $pid = $now['moi_json'] !== $old['moi_json'] || (int) $now['hors'] !== (int) $old['hors'] || $now['ks'] !== $old['ks'] || !(int) $old['digest_person_id'] ? rgt_suit($pdo, $r, $now + $old, $places, $dp) : (int) $old['digest_person_id'];
            $upd->execute([...array_values($now), $pid ?: null, $lid]); $n++;
        }
        foreach (array_map('intval', $dels) as $lid) { // un nom ajouté, puis « Annuler »
            $get->execute([$lid, $id]); $old = $get->fetch(PDO::FETCH_ASSOC); $get->closeCursor(); if (!$old || !(int) $old['ajout']) { continue; }
            rgt_defaire_lien($pdo, rgt_arr($old['lien_json'])); if ((int) $old['digest_person_id']) { $pdo->prepare('DELETE FROM archive_digest_people WHERE id=? AND archive_digest_id=?')->execute([(int) $old['digest_person_id'], (int) $r['archive_digest_id']]); }
            $pdo->prepare('DELETE FROM rgt_lignes WHERE id=?')->execute([$lid]); $n++;
        }
    }
    if (is_array($d['set'] ?? null)) { rgt_reglage($pdo, $r, $d['set']); }
    if (isset($d['pos'])) { $pdo->prepare('UPDATE rgt_registres SET pos=? WHERE id=?')->execute([safe_int($d['pos']) ?: (int) ($ids[(string) safe_int($d['posi'] ?? 0)] ?? 0), $id]); }
    if (isset($d['q'])) { $pdo->prepare('UPDATE rgt_registres SET q=? WHERE id=?')->execute([rgt_txt($d['q'], 12), $id]); }
    rgt_touch($pdo, $id);
    return ['saved' => $n, 'ids' => (object) $ids];
}
/** le titre, la cote (le recueil et le dépouillement suivent), qui l'a fait */
function rgt_reglage(PDO $pdo, array $r, array $s): void
{
    $id = (int) $r['id']; $rid = (int) $r['recueil_id']; $did = (int) $r['archive_digest_id'];
    if (isset($s['titre'])) { $t = rgt_txt($s['titre'], 200); if ($t === '') { throw new LcndaBadInput('Donne un titre au recueil.'); } $pdo->prepare('UPDATE rgt_registres SET titre=? WHERE id=?')->execute([$t, $id]); $pdo->prepare('UPDATE recueils SET title=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([$t, $rid]); }
    if (isset($s['cote'])) { $c = rgt_txt($s['cote'], 300); $pdo->prepare('UPDATE rgt_registres SET cote=? WHERE id=?')->execute([$c, $id]); $pdo->prepare('UPDATE recueils SET reference=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([$c, $rid]); if ($did) { $pdo->prepare('UPDATE archive_digest_entries SET archive_reference=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([$c, $did]); } }
    if (isset($s['qui'])) {
        $old = rgt_source_text(rgt_arr($r['qui_json'])); $q = rgt_qui($s['qui']); $new = rgt_source_text($q); $pdo->prepare('UPDATE rgt_registres SET qui_json=? WHERE id=?')->execute([rgt_json($q), $id]);
        foreach ([['recueils', 'description', $rid], ['archive_digest_entries', 'notes', $did]] as [$t, $c, $x]) { if ($x && $old !== $new) { $pdo->prepare("UPDATE $t SET $c=? WHERE id=? AND ($c=? OR trim(COALESCE($c,''))='')")->execute([$new, $x, $old]); } } // seulement si personne n'a réécrit ce texte
    }
}

/* ═════════ les pages : réunir, séparer, montrer d'abord, renommer, chapitres (après la création aussi) ═════════ */
/** L'écran envoie toutes les pages voulues ; seules les différences sont écrites. Pour annuler, il renvoie celles d'avant. */
function rgt_pages_set(PDO $pdo, array $d): array
{
    $r = rgt_row($pdo, safe_int($d['id'] ?? 0)); $id = (int) $r['id']; $rid = (int) $r['recueil_id']; if ($r['etat'] !== 'pret' || !rcdp_recueil_row($pdo, $rid)) { throw new LcndaBadInput('Fabrique d’abord le recueil.'); }
    $want = rgt_pages($d['pages'] ?? []); if (!$want) { throw new LcndaBadInput('Aucune page.'); } rgt_photos_rejoindre($pdo, $r);
    $places = rgt_places($pdo, $r); $dp = rgt_dpages($pdo, $r); $all = rcdp_recueil_pages($pdo, $rid); $label = array_column($all, 'label', 'id'); $taken = []; $order = []; $numOf = []; $vu = []; $moved = false; $after = 0;
    $s = $pdo->prepare('SELECT best_image_id FROM recueil_pages WHERE id=?'); $img = $pdo->prepare('UPDATE recueil_images SET page_id=? WHERE id=?');
    foreach ($want as $i => $w) {
        $ks = array_values(array_filter($w['k'], static fn($k) => !empty($places[$k][1]))); if (!$ks) { continue; }
        $pid = 0; foreach ($ks as $k) { $p = $places[$k][2]; if ($p && !isset($taken[$p])) { $pid = $p; break; } }
        if (!$pid) { $pid = (int) save_recueil_page($pdo, ['recueil_id' => $rid, 'after' => $after])['id']; $moved = true; $label[$pid] = ''; }
        $taken[$pid] = true; $order[] = $pid; $numOf[$i + 1] = $pid; $vu[$pid] = $w['dp']; $after = $pid;
        foreach ($ks as $k) { if ($places[$k][2] !== $pid) { $pdo->prepare('UPDATE recueil_pages SET best_image_id=NULL WHERE best_image_id=? AND id<>?')->execute([$places[$k][1], $pid]); $img->execute([$pid, $places[$k][1]]); $moved = true; } }
        $s->execute([$pid]); $b = (int) $s->fetchColumn(); $s->closeCursor(); $first = $places[$ks[0]][1];
        if ($b !== $first && (count($ks) > 1 || $b)) { $pdo->prepare('UPDATE recueil_pages SET best_image_id=? WHERE id=?')->execute([count($ks) > 1 ? $first : null, $pid]); }
        if (array_key_exists($pid, $label) && $label[$pid] !== $w['nom']) { $pdo->prepare('UPDATE recueil_pages SET label=? WHERE id=?')->execute([$w['nom'], $pid]); }
    }
    if ($moved) {
        // une page vidée par « Réunir » s'en va, sauf si on y a écrit quelque chose
        $left = $pdo->prepare("SELECT p.id FROM recueil_pages p WHERE p.recueil_id=? AND trim(p.transcription)='' AND trim(p.notes)='' AND NOT EXISTS(SELECT 1 FROM recueil_images i WHERE i.page_id=p.id) AND NOT EXISTS(SELECT 1 FROM recueil_links l WHERE l.page_from=p.id OR l.page_to=p.id)"); $left->execute([$rid]);
        $was = []; foreach ($places as $p) { $was[$p[2]] = true; }
        $vides = []; $did = (int) $r['archive_digest_id'];
        foreach (array_map('intval', $left->fetchAll(PDO::FETCH_COLUMN)) as $pid) { if (isset($was[$pid]) && !isset($taken[$pid])) { delete_recueil_page($pdo, ['id' => $pid]); $pdo->prepare('DELETE FROM recueil_digest_pages WHERE page_id=?')->execute([$pid]); if (isset($dp[$pid])) { $vides[] = $dp[$pid]; } } }
        if ((int) $r['archive_digest_id'] && rcdp_digest_row($pdo, (int) $r['archive_digest_id'])) {
            rgt_pages_neuves($pdo, $r, $order, $dp, $vu, $vides);
        }
        rgt_repage($pdo, $r); if ($vides) { rgt_digest_pages($pdo, $did, [], $vides); }
    }
    $plan = rgt_arr($r['plan_json']); $recu = rgt_arr($r['recu_json']);
    if (array_key_exists('chapitres', $d)) {
        require_once __DIR__ . '/recueil_toc.php';
        if (!empty($recu['chapitres'])) { recueil_toc_remove($pdo, ['recueil_id' => $rid, 'ids' => $recu['chapitres']]); }
        $recu['chapitres'] = rgt_faire_chapitres($pdo, $rid, rgt_chapitres($d['chapitres']), $numOf);
    }
    foreach (['nomme', 'chap'] as $k) { if (isset($d[$k])) { $plan[$k] = rgt_txt($d[$k], 160); } }
    unset($plan['pages'], $plan['chapitres']);
    $pdo->prepare('UPDATE rgt_registres SET plan_json=?, recu_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([rgt_json($plan), rgt_json($recu), $id]); recueil_touch($pdo, $rid);
    return ['pages' => count($order)];
}
/** des pages du recueil entrent dans le dépouillement, à leur place : « 12 bis » juste après la page 12 ; après la dernière, le numéro suivant.
 *  $order : les pages, dans l'ordre ; $dp : page → numéro (complété ici) ; $vu : le numéro qu'une page avait, si elle revient ; $vides : numéros rendus */
function rgt_pages_neuves(PDO $pdo, array $r, array $order, array &$dp, array $vu = [], array $vides = []): void
{
    $did = (int) $r['archive_digest_id']; $used = array_flip(array_map('strval', array_values($dp))); foreach ($vides as $n) { unset($used[$n]); }
    $la = array_flip(array_map('strval', rcdp_digest_pages($pdo, $did))); $der = -1; foreach ($order as $i => $pid) { if (isset($dp[$pid])) { $der = $i; } } $prev = '0'; $neuves = [];
    foreach ($order as $i => $pid) {
        if (isset($dp[$pid])) { $prev = (string) $dp[$pid]; continue; }
        $avant = $vu[$pid] ?? ''; $base = (string) preg_replace('/ (bis|ter|\(\d+\))$/', '', $prev); $suite = ctype_digit($base) ? (string) ((int) $base + 1) : '';
        if ($avant !== '' && !isset($used[$avant])) { $name = $avant; } // la page d'avant, si elle revient
        elseif ($i > $der && $suite !== '' && !isset($used[$suite]) && !isset($la[$suite])) { $name = $suite; }
        else { foreach ([' bis', ' ter', ...array_map(static fn($n) => " ($n)", range(4, 60))] as $x) { if (!isset($used[$base . $x])) { break; } } $name = $base . $x; }
        $used[$name] = true; $dp[$pid] = $name; $prev = $name; $neuves[$pid] = $name;
    }
    if (!$neuves) { return; } rgt_digest_pages($pdo, $did, array_values($neuves));
    // les pages qui se suivent sont reliées ensemble : une ligne dans l'historique, pas cinq cents
    $rang = array_flip(array_map('strval', rcdp_digest_pages($pdo, $did))); $num = []; foreach (rcdp_recueil_pages($pdo, (int) $r['recueil_id']) as $p) { $num[$p['id']] = $p['num']; } $lots = []; $n = -1; $der = -9;
    foreach ($neuves as $pid => $name) { $ici = $rang[$name] ?? -9; if ($ici < 0 || $ici !== $der + 1 || count($lots[$n]['pages']) >= 1000) { $lots[++$n] = ['de' => (string) $name, 'pages' => []]; } $lots[$n]['pages'][] = ['id' => $pid, 'num' => $num[$pid] ?? 1, 'label' => '']; $der = $ici; }
    foreach ($lots as $l) { rcdp_do_link($pdo, (int) $r['recueil_id'], $l['pages'], $did, $l['de'], true); }
}
/** des photos arrivées après coup (ajoutées au recueil, ou citées par un nouveau tableau) : leur page entre dans le dépouillement, et leurs noms y vont */
function rgt_pages_citees(PDO $pdo, array $r, bool $toujours = false): void
{
    $did = (int) $r['archive_digest_id']; $rid = (int) $r['recueil_id']; if (!$did || !$rid || rcdp_digest_row($pdo, $did) === null) { return; }
    $places = rgt_places($pdo, $r); $dp = rgt_dpages($pdo, $r); $neuves = [];
    $s = $pdo->prepare('SELECT DISTINCT ks FROM rgt_lignes WHERE registre_id=? AND hors=0'); $s->execute([(int) $r['id']]);
    foreach ($s->fetchAll(PDO::FETCH_COLUMN) as $ks) { foreach (explode(',', trim((string) $ks, ',')) as $k) { $p = $places[$k][2] ?? 0; if ($p && !isset($dp[$p])) { $neuves[$p] = true; } } }
    if (!$neuves && !$toujours) { return; }
    if ($neuves) { rgt_pages_neuves($pdo, $r, array_values(array_filter(array_column(rcdp_recueil_pages($pdo, $rid), 'id'), static fn($p) => isset($dp[$p]) || isset($neuves[$p]))), $dp); }
    rgt_repage($pdo, $r);
}
/** les pages d'un dépouillement : ajouter celles qui manquent, retirer celles qui n'ont plus rien (ni nom, ni photo, ni texte, ni note) */
function rgt_digest_pages(PDO $pdo, int $did, array $plus, array $moins = []): void
{
    $d = $did ? rcdp_digest_row($pdo, $did) : null; if (!$d) { return; }
    $pages = array_values(array_filter(rgt_arr($d['pages_json'] ?? ''), 'is_array')); $have = array_map(static fn($p) => (string) ($p['number'] ?? ''), $pages); $n = count($pages);
    foreach ($plus as $x) { if (!in_array($x, $have, true)) { $pages[] = ['number' => $x, 'status' => 'todo', 'content_type' => 'acts', 'act_from' => '', 'act_to' => '', 'note' => '']; } }
    if ($moins) {
        $sert = []; foreach (['recueil_digest_pages' => 'digest_page', 'archive_digest_media' => 'page_number', 'archive_digest_people' => 'page_number', 'archive_digest_transcription_lines' => 'page_number'] as $t => $c) { if (!db_table_exists($pdo, $t)) { continue; } $s = $pdo->prepare("SELECT DISTINCT $c FROM $t WHERE archive_digest_id=?"); $s->execute([$did]); foreach ($s->fetchAll(PDO::FETCH_COLUMN) as $x) { $sert[(string) $x] = true; } }
        $pages = array_filter($pages, static fn($p) => !in_array((string) ($p['number'] ?? ''), $moins, true) || isset($sert[(string) $p['number']]) || trim((string) ($p['note'] ?? '')) !== '' || ($p['status'] ?? 'todo') !== 'todo');
    }
    if (count($pages) === $n) { return; } usort($pages, static fn($a, $b) => strnatcasecmp((string) ($a['number'] ?? ''), (string) ($b['number'] ?? '')));
    $pdo->prepare('UPDATE archive_digest_entries SET pages_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([rgt_json(array_values($pages)), $did]);
}
/** chaque photo et chaque nom retrouvent leur page dans le dépouillement */
function rgt_repage(PDO $pdo, array $r): void
{
    $places = rgt_places($pdo, $r); $dp = rgt_dpages($pdo, $r); $s = $pdo->prepare('SELECT digest_person_id, ks FROM rgt_lignes WHERE registre_id=? AND digest_person_id IS NOT NULL'); $s->execute([(int) $r['id']]);
    $u = $pdo->prepare('UPDATE archive_digest_people SET page_number=? WHERE id=? AND archive_digest_id=? AND page_number<>?');
    foreach ($s->fetchAll(PDO::FETCH_NUM) as [$pid, $ks]) { $p = rgt_dpage((string) $ks, $places, $dp); $u->execute([$p, (int) $pid, (int) $r['archive_digest_id'], $p]); }
    $u = $pdo->prepare('UPDATE archive_digest_media SET page_number=? WHERE archive_digest_id=? AND media_id=? AND page_number<>?'); foreach ($places as [$mid, , $page]) { if (isset($dp[$page])) { $u->execute([$dp[$page], (int) $r['archive_digest_id'], $mid, $dp[$page]]); } }
}

/* ═════════ « Peut-être ta fiche ? » ═════════ */
function rgt_maybe(PDO $pdo, int $line): array
{
    if (rcdp_kiosk()) { return ['fiches' => []]; }
    $x = rgt_ligne_row($pdo, $line); $s = $pdo->prepare('SELECT * FROM archive_digest_people WHERE id=?'); $s->execute([(int) $x['digest_person_id']]); $a = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    if (!$a) { return ['fiches' => []]; }
    if ((int) $a['person_id']) { return ['fiches' => [], 'reliee' => rgt_fiche($pdo, (int) $a['person_id'])]; }
    $non = rgt_arr($x['non_json']); $out = [];
    foreach (rcdp_maybe($pdo, $a) as $f) { if (!in_array((int) $f['person_id'], $non, true)) { $out[] = rgt_fiche($pdo, (int) $f['person_id']) ?? $f; } }
    return ['fiches' => $out];
}
function rgt_fiche(PDO $pdo, int $id): ?array
{
    $s = $pdo->prepare("SELECT p.id, p.first_name, p.last_name, (SELECT e.year FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id=p.id AND t.gedcom_tag='BIRT' ORDER BY e.id LIMIT 1) AS b,
        (SELECT e.year FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id=p.id AND t.gedcom_tag='DEAT' ORDER BY e.id LIMIT 1) AS d FROM persons p WHERE p.id=?"); $s->execute([$id]); $p = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    return $p ? ['person_id' => (int) $p['id'], 'name' => trim($p['first_name'] . ' ' . $p['last_name']), 'years' => $p['b'] || $p['d'] ? '(' . ($p['b'] ?: '?') . '–' . ($p['d'] ?: '') . ')' : ''] : null;
}
/** « ✓ C'est sa fiche » : la ligne est reliée, le dépouillement cité, et la zone devient l'identification de cette personne sur la photo */
function rgt_link(PDO $pdo, array $d): array
{
    $x = rgt_ligne_row($pdo, safe_int($d['id'] ?? 0)); $r = rgt_row($pdo, (int) $x['registre_id']); $pid = safe_int($d['person_id'] ?? 0);
    if (!person_exists($pdo, $pid)) { throw new LcndaBadInput('Fiche introuvable.'); }
    if ((int) $x['hors'] || !(int) $x['digest_person_id'] || !archive_digest_row($pdo, (int) $r['archive_digest_id'])) { throw new LcndaBadInput('Ce nom n’est plus dans le dépouillement.'); }
    rgt_defaire_lien($pdo, rgt_arr($x['lien_json'])); // une autre fiche était reliée : son identification repart
    $l = rcdp_person_link($pdo, ['id' => (int) $x['digest_person_id'], 'person_id' => $pid]);
    $out = ['person_id' => $pid, 'dp' => (int) $x['digest_person_id'], 'cite' => $l['cite'], 'tag' => 0]; $lock = function_exists('person_is_locked') && person_is_locked($pdo, $pid);
    $z = rgt_zones_de($x); $k = rgt_key($d['k'] ?? ''); if (!isset($z[$k])) { $k = (string) (array_key_first($z) ?? ''); }
    if (isset($z[$k]) && !$lock) {
        $places = rgt_places($pdo, $r); $mid = $places[$k][0] ?? 0; [$a, $b, $w, $h] = rgt_cadre($z[$k]);
        if ($mid) { $t = save_media_tag($pdo, ['media_id' => $mid, 'person_id' => $pid, 'x' => $a, 'y' => $b, 'w' => $w, 'h' => $h, 'confidence' => 'certain', 'note' => 'Son nom dans « ' . $r['titre'] . ' »']); $out['tag'] = (int) $t['id']; $out['media_id'] = $mid; }
    }
    $pdo->prepare('UPDATE rgt_lignes SET lien_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([rgt_json($out), (int) $x['id']]);
    return ['id' => (int) $x['id'], 'fiche' => rgt_fiche($pdo, $pid), 'zone' => (bool) $out['tag'], 'verrou' => $lock];
}
function rgt_unlink(PDO $pdo, array $d): array
{
    $x = rgt_ligne_row($pdo, safe_int($d['id'] ?? 0)); $l = rgt_arr($x['lien_json']); $l['dp'] = (int) $x['digest_person_id']; rgt_defaire_lien($pdo, $l);
    $pdo->prepare("UPDATE rgt_lignes SET lien_json='', updated_at=CURRENT_TIMESTAMP WHERE id=?")->execute([(int) $x['id']]);
    return ['id' => (int) $x['id']];
}
function rgt_defaire_lien(PDO $pdo, array $l): void
{
    if (!empty($l['dp'])) { $s = $pdo->prepare('SELECT 1 FROM archive_digest_people WHERE id=?'); $s->execute([(int) $l['dp']]); $ok = $s->fetchColumn(); $s->closeCursor(); if ($ok) { rcdp_person_link($pdo, ['id' => (int) $l['dp'], 'person_id' => 0]); } }
    if (!empty($l['cite']['links']) || !empty($l['cite']['sources'])) { require_once __DIR__ . '/recueil_depouillement2.php'; rcdp2_cite_undo($pdo, ['undo' => $l['cite']]); }
    if (!empty($l['tag'])) { $s = $pdo->prepare('SELECT 1 FROM media_tags WHERE id=?'); $s->execute([(int) $l['tag']]); $ok = $s->fetchColumn(); $s->closeCursor(); if ($ok) { delete_media_tag($pdo, ['tag_id' => (int) $l['tag']]); } }
}
/** les zones d'une ligne : celles que l'utilisateur a redessinées passent devant */
function rgt_zones_de(array $x): array
{
    $z = rgt_arr($x['zones_json']); foreach (rgt_arr($x['zmoi_json']) as $k => $q) { if ($q === null) { unset($z[$k]); } else { $z = [$k => $q] + $z; } }
    $out = []; foreach ($z as $k => $q) { if (is_array($q) && count($q) === 9) { $out[(string) $k] = $q; } }
    return $out;
}
/** le cadre droit (x, y, largeur, hauteur, en %) qui entoure une zone penchée */
function rgt_cadre(array $z): array
{
    $x = [$z[1], $z[3], $z[5], $z[7]]; $y = [$z[2], $z[4], $z[6], $z[8]]; $h = $z[0]; $a = max(0, min($x) - $h * .3); $b = max(0, min($y) - $h); $c = min(100, max($x) + $h * .3); $e = min(100, max($y) + $h);
    return [round($a, 2), round($b, 2), round(max(.5, $c - $a), 2), round(max(.5, $e - $b), 2)];
}

/* ═════════ 5. mettre à jour : un tableau plus récent ═════════
 * L'écran compare, l'utilisateur choisit ; les lignes voulues arrivent d'abord à part (rgt_maj_debut, puis rgt_lignes par paquets, chacune disant
 * quelle ligne elle remplace), puis tout passe en une seule écriture (rgt_maj). L'état d'avant est gardé : ↶ Annuler, même demain. */
function rgt_maj_debut(PDO $pdo, array $d): array
{
    rgt_ensure($pdo); $r = rgt_row($pdo, safe_int($d['id'] ?? 0)); if ($r['etat'] !== 'pret') { throw new LcndaBadInput('Fabrique d’abord le recueil.'); }
    $s = $pdo->prepare("SELECT table_media_id FROM rgt_registres WHERE etat='maj' AND deja=? AND table_nouveau=1 AND table_media_id IS NOT NULL"); $s->execute([(int) $r['id']]); $old = array_map('intval', $s->fetchAll(PDO::FETCH_COLUMN));
    $pdo->prepare("DELETE FROM rgt_registres WHERE etat='maj' AND deja=?")->execute([(int) $r['id']]); rgt_medias_retirer($pdo, $old); // une mise à jour coupée avant la fin : on recommence
    $pdo->prepare("INSERT INTO rgt_registres(etat, deja, titre, fichier, cols_json, plan_json, qui_json, annee) VALUES('maj',?,?,?,?,?,?,?)")
        ->execute([(int) $r['id'], (string) $r['titre'], rgt_txt($d['fichier'] ?? '', 200), rgt_json(rgt_cols($d['cols'] ?? [])), rgt_json(['n' => max(0, safe_int($d['n'] ?? 0))]), rgt_json(isset($d['qui']) ? rgt_qui($d['qui']) : rgt_arr($r['qui_json'])), (int) $r['annee']]);
    return ['id' => (int) $pdo->lastInsertId()];
}
function rgt_maj_lignes(PDO $pdo, array $d): array
{
    $r = rgt_row($pdo, safe_int($d['id'] ?? 0)); if ($r['etat'] !== 'maj') { throw new LcndaBadInput('Cette mise à jour est déjà finie.'); }
    $id = (int) $r['id']; $ins = rgt_insert($pdo); $have = $pdo->prepare('SELECT 1 FROM rgt_lignes WHERE registre_id=? AND n=?'); $v = $pdo->prepare('UPDATE rgt_lignes SET vers=? WHERE id=?'); $n = 0;
    foreach (array_slice(is_array($d['lignes'] ?? null) ? $d['lignes'] : [], 0, 2000) as $x) {
        if (!is_array($x)) { continue; } $at = rgt_rang($x['n'] ?? 0); if ($at <= 0) { continue; }
        $have->execute([$id, $at]); $was = $have->fetchColumn(); $have->closeCursor(); if ($was) { continue; }
        $ins->execute(rgt_params($id, $at, $x, (int) $r['annee'], 200000.0)); $lid = (int) $pdo->lastInsertId(); if (safe_int($x['vers'] ?? 0)) { $v->execute([safe_int($x['vers']), $lid]); } $n++;
    }
    return ['added' => $n];
}
const RGT_GARDE = ['id', 'n', 'digest_person_id', 'ks', 'cherche', 'sure', 'etat', 'hors', 'ajout', 'vivant', 'lu_json', 'moi_json', 'suivi_json', 'zones_json', 'zmoi_json', 'non_json', 'lien_json'];
/** l'état de tout le registre, gardé avant une mise à jour */
function rgt_photo_avant(PDO $pdo, array $r, string $quoi): void
{
    $id = (int) $r['id']; $s = $pdo->prepare('SELECT ' . implode(',', RGT_GARDE) . ' FROM rgt_lignes WHERE registre_id=? ORDER BY n, id'); $s->execute([$id]); $l = [];
    while ($x = $s->fetch(PDO::FETCH_NUM)) { $l[] = rgt_json($x); } $s->closeCursor();
    $head = array_intersect_key($r, array_flip(['fichier', 'table_media_id', 'table_nouveau', 'cols_json', 'qui_json']));
    $t = '{"tete":' . rgt_json($head) . ',"lignes":[' . implode(',', $l) . ']}';
    $pdo->prepare('INSERT OR REPLACE INTO rgt_avant(registre_id, quand, quoi, donnees) VALUES(?,CURRENT_TIMESTAMP,?,?)')->execute([$id, mb_substr($quoi, 0, 200), base64_encode((string) gzdeflate($t, 6))]);
}
function rgt_maj(PDO $pdo, array $d): array
{
    memory_at_least(512);
    $m = rgt_row($pdo, safe_int($d['id'] ?? 0)); if ($m['etat'] !== 'maj') { throw new LcndaBadInput('Cette mise à jour est déjà finie.'); }
    $r = rgt_row($pdo, (int) $m['deja']); $id = (int) $r['id']; $mid = (int) $m['id'];
    $s = $pdo->prepare('SELECT COUNT(*) FROM rgt_lignes WHERE registre_id=?'); $s->execute([$mid]); $have = (int) $s->fetchColumn(); $s->closeCursor();
    if (!$have || $have < safe_int(rgt_arr($m['plan_json'])['n'] ?? 0)) { throw new LcndaBadInput('Le nouveau tableau n’est pas arrivé en entier : recommence.'); }
    rgt_photos_rejoindre($pdo, $r); rgt_photo_avant($pdo, $r, (string) $m['fichier']);
    $r['cols_json'] = $m['cols_json'];
    $recu = rgt_arr($r['recu_json']); $tab = [(int) $r['table_media_id'], (int) $r['table_nouveau']];
    if ((int) $m['table_media_id']) { if ($tab[0] && $tab[1]) { $recu['tables'] = [...($recu['tables'] ?? []), $tab[0]]; } $tab = [(int) $m['table_media_id'], (int) $m['table_nouveau']]; } // l'ancien tableau reste dans Documents
    $pdo->prepare('UPDATE rgt_registres SET fichier=?, cols_json=?, qui_json=?, table_media_id=?, table_nouveau=?, recu_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([(string) $m['fichier'], (string) $m['cols_json'], (string) $m['qui_json'], $tab[0] ?: null, $tab[1], rgt_json($recu), $id]);
    $dim = []; $lost = 0; $s = $pdo->prepare('SELECT k, media_id, w, h FROM rgt_photos WHERE registre_id=? AND media_id IS NOT NULL'); $s->execute([$id]); foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $p) { $dim[(string) $p['k']] = [(int) $p['media_id'], (int) $p['w'], (int) $p['h']]; }
    $old = []; $s = $pdo->prepare('SELECT id, digest_person_id, lien_json, non_json FROM rgt_lignes WHERE registre_id=?'); $s->execute([$id]); foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $x) { $old[(int) $x['id']] = $x; }
    $places = rgt_places($pdo, $r); $dp = rgt_dpages($pdo, $r); $keep = []; $n = ['neuves' => 0, 'gardees' => 0, 'retirees' => 0];
    $upd = $pdo->prepare('UPDATE rgt_lignes SET n=?, ks=?, cherche=?, sure=?, etat=?, hors=?, ajout=?, vivant=?, lu_json=?, moi_json=?, suivi_json=?, zones_json=?, zmoi_json=?, digest_person_id=?, updated_at=CURRENT_TIMESTAMP WHERE id=?');
    $mv = $pdo->prepare('UPDATE rgt_lignes SET registre_id=?, vers=0, digest_person_id=?, zones_json=? WHERE id=?');
    $s = $pdo->prepare('SELECT * FROM rgt_lignes WHERE registre_id=? ORDER BY n, id'); $s->execute([$mid]); $rows = $s->fetchAll(PDO::FETCH_ASSOC); $s->closeCursor();
    foreach ($rows as $x) {
        $v = (int) $x['vers']; $z = rgt_en_pct($pdo, rgt_arr($x['zones_json']), $dim, $lost); $x['zones_json'] = $z ? rgt_json($z) : '';
        if ($v && isset($old[$v]) && !isset($keep[$v])) { // la même ligne, relue : elle garde sa personne relevée, sa fiche reliée
            $keep[$v] = true; $x['digest_person_id'] = (int) $old[$v]['digest_person_id']; $x['lien_json'] = $old[$v]['lien_json']; $pid = rgt_suit($pdo, $r, $x, $places, $dp);
            $upd->execute([$x['n'], $x['ks'], $x['cherche'], $x['sure'], $x['etat'], $x['hors'], $x['ajout'], $x['vivant'], $x['lu_json'], $x['moi_json'], $x['suivi_json'], $x['zones_json'], $x['zmoi_json'], $pid ?: null, $v]); $n['gardees']++;
        } else { $x['digest_person_id'] = 0; $pid = rgt_suit($pdo, $r, $x, $places, $dp); $mv->execute([$id, $pid ?: null, $x['zones_json'], (int) $x['id']]); $n['neuves']++; }
    }
    foreach ($old as $lid => $x) { if (isset($keep[$lid])) { continue; } rgt_defaire_lien($pdo, rgt_arr($x['lien_json'])); $pdo->prepare('DELETE FROM archive_digest_people WHERE id=? AND archive_digest_id=?')->execute([(int) $x['digest_person_id'], (int) $r['archive_digest_id']]); $pdo->prepare('DELETE FROM rgt_lignes WHERE id=?')->execute([$lid]); $n['retirees']++; }
    rgt_pages_citees($pdo, $r); $pdo->prepare('DELETE FROM rgt_registres WHERE id=?')->execute([$mid]);
    log_change($pdo, 'recueil', (int) $r['recueil_id'], 'registre', 'Registre « ' . $r['titre'] . ' » mis à jour : ' . $n['neuves'] . ' noms nouveaux, ' . $n['retirees'] . ' retirés');
    return ['id' => $id] + $n;
}
/** ↶ remettre le registre comme avant la dernière mise à jour (ce qui a été vérifié entre-temps aussi : l'écran le dit) */
function rgt_maj_undo(PDO $pdo, array $d): array
{
    memory_at_least(512);
    $r = rgt_row($pdo, safe_int($d['id'] ?? 0)); $id = (int) $r['id'];
    $s = $pdo->prepare('SELECT donnees FROM rgt_avant WHERE registre_id=?'); $s->execute([$id]); $t = $s->fetchColumn(); $s->closeCursor();
    $a = $t ? json_decode((string) @gzinflate((string) base64_decode((string) $t)), true) : null; if (!is_array($a) || !is_array($a['lignes'] ?? null)) { throw new LcndaBadInput('Il n’y a pas de mise à jour à annuler.'); }
    $h = $a['tete'] ?? []; $r['cols_json'] = (string) ($h['cols_json'] ?? $r['cols_json']);
    $recu = rgt_arr($r['recu_json']); $tab = (int) ($h['table_media_id'] ?? 0); if ((int) $r['table_media_id'] && (int) $r['table_media_id'] !== $tab && (int) $r['table_nouveau']) { $recu['tables'] = [...($recu['tables'] ?? []), (int) $r['table_media_id']]; }
    $recu['tables'] = array_values(array_diff($recu['tables'] ?? [], [$tab])); if ($tab) { $s = $pdo->prepare('SELECT 1 FROM media WHERE id=?'); $s->execute([$tab]); if (!$s->fetchColumn()) { $tab = 0; } $s->closeCursor(); }
    $pdo->prepare('UPDATE rgt_registres SET fichier=?, cols_json=?, qui_json=?, table_media_id=?, table_nouveau=?, recu_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([(string) ($h['fichier'] ?? ''), $r['cols_json'], (string) ($h['qui_json'] ?? $r['qui_json']), $tab ?: null, $tab ? (int) ($h['table_nouveau'] ?? 0) : 0, rgt_json($recu), $id]);
    $places = rgt_places($pdo, $r); $dp = rgt_dpages($pdo, $r); $was = [];
    $have = []; $s = $pdo->prepare('SELECT id, digest_person_id, lien_json FROM rgt_lignes WHERE registre_id=?'); $s->execute([$id]); foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $x) { $have[(int) $x['id']] = $x; }
    $put = $pdo->prepare('INSERT OR REPLACE INTO rgt_lignes(registre_id,' . implode(',', RGT_GARDE) . ') VALUES(?' . str_repeat(',?', count(RGT_GARDE)) . ')');
    foreach ($a['lignes'] as $x) {
        if (!is_array($x) || count($x) !== count(RGT_GARDE)) { continue; } $x = array_combine(RGT_GARDE, $x); $was[(int) $x['id']] = true;
        if (isset($have[(int) $x['id']])) { $x['lien_json'] = $have[(int) $x['id']]['lien_json']; }
        $x['digest_person_id'] = rgt_suit($pdo, $r, $x, $places, $dp) ?: null; $put->execute([$id, ...array_values($x)]);
    }
    foreach ($have as $lid => $x) { if (isset($was[$lid])) { continue; } rgt_defaire_lien($pdo, rgt_arr($x['lien_json'])); $pdo->prepare('DELETE FROM archive_digest_people WHERE id=? AND archive_digest_id=?')->execute([(int) $x['digest_person_id'], (int) $r['archive_digest_id']]); $pdo->prepare('DELETE FROM rgt_lignes WHERE id=?')->execute([$lid]); }
    $pdo->prepare('DELETE FROM rgt_avant WHERE registre_id=?')->execute([$id]);
    log_change($pdo, 'recueil', (int) $r['recueil_id'], 'registre', 'Registre « ' . $r['titre'] . ' » : mise à jour annulée');
    return ['id' => $id, 'lignes' => count($was)];
}

/* ═════════ 6. montrer ailleurs : la page du recueil, le dépouillement, la recherche ═════════ */
/** en consultation : ni les personnes peut-être vivantes, ni celles d'une fiche cachée */
function rgt_visible(string $l = 'l'): string { return "$l.hors=0" . (rcdp_kiosk() ? " AND $l.vivant=0 AND NOT EXISTS(SELECT 1 FROM archive_digest_people ax JOIN persons px ON px.id=ax.person_id WHERE ax.id=$l.digest_person_id AND (px.is_private=1 OR px.living_status='living'))" : ''); }
function rgt_ligne_out(array $x): array
{
    $lu = rgt_arr($x['lu_json']); $moi = rgt_arr($x['moi_json']);
    return ['id' => (int) $x['id'], 'nom' => rgt_val($lu, $moi, 'nom'), 'prenom' => rgt_val($lu, $moi, 'prenom'), 'rang' => rgt_val($lu, $moi, 'rang'), 'sure' => (string) $x['sure'], 'etat' => (string) $x['etat']];
}
/** les noms d'une page du recueil, avec la zone de chacun sur chaque photo de la page */
function rgt_page(PDO $pdo, int $page): array
{
    if ($page <= 0 || !rgt_has($pdo)) { return ['registre' => 0, 'noms' => []]; }
    $s = $pdo->prepare('SELECT recueil_id FROM recueil_pages WHERE id=?'); $s->execute([$page]); $rid = (int) $s->fetchColumn(); $s->closeCursor(); $id = $rid ? rgt_de($pdo, $rid) : 0;
    if (!$id) { return ['registre' => 0, 'noms' => []]; } $r = rgt_row($pdo, $id); if (rgt_cache($pdo, $r)) { return ['registre' => 0, 'noms' => []]; }
    $ks = []; foreach (rgt_places($pdo, $r) as $k => $p) { if ($p[2] === $page) { $ks[(string) $k] = $p[0]; } }
    if (!$ks) { return ['registre' => $id, 'noms' => []]; }
    $w = implode(' OR ', array_fill(0, count($ks), "l.ks LIKE ? ESCAPE '\\'"));
    return ['registre' => $id, 'noms' => rgt_noms($pdo, $id, $w, array_map(static fn($k) => '%,' . addcslashes((string) $k, '%_\\') . ',%', array_keys($ks)), $ks), 'digest' => (int) $r['archive_digest_id'], 'source' => rgt_source_text(rgt_arr($r['qui_json']))];
}
/** des noms prêts à montrer, avec leur zone sur chaque photo demandée ($ks : photo → media) */
function rgt_noms(PDO $pdo, int $id, string $where, array $params, array $ks): array
{
    $s = $pdo->prepare('SELECT l.*, a.person_id, p.first_name AS pf, p.last_name AS pl FROM rgt_lignes l LEFT JOIN archive_digest_people a ON a.id=l.digest_person_id LEFT JOIN persons p ON p.id=a.person_id WHERE l.registre_id=? AND ' . rgt_visible() . " AND ($where) ORDER BY l.n, l.id LIMIT 1000"); $s->execute([$id, ...$params]); $out = [];
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $x) { $z = []; foreach (rgt_zones_de($x) as $k => $q) { if (isset($ks[$k])) { $z[$ks[$k]] = $q; } } $out[] = rgt_ligne_out($x) + ['pid' => (int) $x['digest_person_id'], 'zones' => (object) $z, 'person_id' => (int) $x['person_id'], 'fiche' => $x['person_id'] ? trim($x['pf'] . ' ' . $x['pl']) : '']; }
    return $out;
}
/** les noms d'une page d'un dépouillement (les mêmes, et la personne relevée de chacun) */
function rgt_digest(PDO $pdo, int $did, string $page): array
{
    $id = $did > 0 ? rgt_de($pdo, 0, $did) : 0; if (!$id) { return ['registre' => 0, 'noms' => []]; } $r = rgt_row($pdo, $id); if (rgt_cache($pdo, $r)) { return ['registre' => 0, 'noms' => []]; }
    $ks = array_map(static fn($p) => $p[0], rgt_places($pdo, $r));
    return ['registre' => $id, 'recueil_id' => (int) $r['recueil_id'], 'noms' => $page === '' ? [] : rgt_noms($pdo, $id, "a.archive_digest_id=? AND trim(COALESCE(a.page_number,''))=?", [$did, mb_substr($page, 0, 40)], $ks), 'source' => rgt_source_text(rgt_arr($r['qui_json']))];
}
/** où ouvrir un nom : son recueil, sa page, sa photo, sa zone */
function rgt_ou(PDO $pdo, int $line): array
{
    $x = rgt_ligne_row($pdo, $line); $r = rgt_row($pdo, (int) $x['registre_id']); if (rgt_cache($pdo, $r)) { throw new LcndaBadInput('Mode consultation : ce registre n’est pas communicable.'); }
    if (rcdp_kiosk()) { $s = $pdo->prepare('SELECT 1 FROM rgt_lignes l WHERE l.id=? AND ' . rgt_visible()); $s->execute([$line]); $ok = $s->fetchColumn(); $s->closeCursor(); if (!$ok) { throw new LcndaBadInput('Mode consultation : ce nom est caché.'); } }
    $places = rgt_places($pdo, $r); $z = rgt_zones_de($x); $best = null;
    foreach ([...array_keys($z), ...explode(',', trim((string) $x['ks'], ','))] as $k) { $p = $places[(string) $k] ?? null; if ($p && $p[2]) { $best = $p; break; } }
    return rgt_ligne_out($x) + ['registre' => (int) $r['id'], 'recueil_id' => (int) $r['recueil_id'], 'page_id' => $best[2] ?? 0, 'media_id' => $best[0] ?? 0];
}
/** 🔎 ⌘K : un nom dans tous les registres → la bonne photo, la zone allumée */
function rgt_search(PDO $pdo, string $q, int $max = 12): array
{
    if (!rgt_has($pdo)) { return ['aucun' => true, 'noms' => []]; }
    $w = array_slice(array_values(array_filter(explode(' ', rgt_fold(mb_substr($q, 0, 120))), static fn($x) => $x !== '')), 0, 6); if (mb_strlen(implode('', $w)) < 2) { return ['noms' => []]; }
    $one = (int) $pdo->query("SELECT COUNT(*) FROM rgt_registres WHERE etat='pret'")->fetchColumn(); if (!$one) { return ['aucun' => true, 'noms' => []]; }
    $s = $pdo->prepare("SELECT l.*, r.titre, c.title FROM rgt_lignes l JOIN rgt_registres r ON r.id=l.registre_id AND r.etat='pret' LEFT JOIN recueils c ON c.id=r.recueil_id WHERE " . rgt_visible() . str_repeat(" AND l.cherche LIKE ? ESCAPE '\\'", count($w)) . ' ORDER BY (l.cherche LIKE ? ESCAPE \'\\\') DESC, l.registre_id, l.n LIMIT ' . max(1, min(60, $max)));
    $s->execute([...array_map(static fn($x) => '%' . addcslashes($x, '%_\\') . '%', $w), addcslashes($w[0], '%_\\') . '%']); $out = []; $memo = [];
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $x) { $l = rgt_lieu($pdo, $x, $memo); if ($l) { $out[] = rgt_ligne_out($x) + ['registre' => (int) $x['registre_id'], 'titre' => (string) ($x['title'] ?: $x['titre'])] + $l; } }
    return ['noms' => $out];
}
/** la page du recueil où est une ligne ($memo : chaque registre n'est lu qu'une fois) ; null : pas communicable en consultation */
function rgt_lieu(PDO $pdo, array $x, array &$memo): ?array
{
    $g = (int) $x['registre_id'];
    if (!array_key_exists($g, $memo)) { $r = rgt_row($pdo, $g); $memo[$g] = rgt_cache($pdo, $r) ? null : [rgt_places($pdo, $r), array_column(rcdp_recueil_pages($pdo, (int) $r['recueil_id']), null, 'id'), (int) $r['recueil_id']]; }
    if ($memo[$g] === null) { return null; } [$places, $pages, $rid] = $memo[$g];
    $p = 0; foreach (explode(',', trim((string) $x['ks'], ',')) as $k) { $p = $places[$k][2] ?? 0; if ($p) { break; } } $pg = $pages[$p] ?? null;
    return ['recueil_id' => $rid, 'page_id' => $p, 'page' => $pg ? (string) $pg['label'] : '', 'num' => $pg ? (int) $pg['num'] : 0];
}
/** 🔎 « Tout chercher » : la sorte « Registres » (lib/tout_chercher.php : tc_kinds, tc_items) */
function rgt_tc_kind(PDO $pdo): array
{
    $c = static fn(string $x) => "COALESCE(a.$x,'')"; $non = [];
    if (rcdp_kiosk()) { foreach ($pdo->query('SELECT * FROM rgt_registres')->fetchAll(PDO::FETCH_ASSOC) as $r) { if (rgt_cache($pdo, $r)) { $non[] = (int) $r['id']; } } }
    return ['part' => 'sources', 'label' => 'Registres', 'from' => "rgt_lignes l JOIN rgt_registres r ON r.id=l.registre_id AND r.etat='pret' JOIN archive_digest_people a ON a.id=l.digest_person_id", 'id' => 'l.id',
        'self' => [$c('first_name') . "||' '||" . $c('last_name'), $c('occupation') . "||' '||" . $c('birth_place') . "||' '||" . $c('extra_info') . "||' '||" . $c('notes')], 'via' => [], 'base' => 'l.hors=0',
        'select' => 'l.id, l.registre_id, l.ks, l.sure, l.etat, a.first_name, a.last_name, a.occupation, a.birth_place, a.extra_info, a.notes, r.titre, r.annee, (SELECT c.title FROM recueils c WHERE c.id=r.recueil_id) AS title', 'order' => 'a.last_name COLLATE NOCASE, a.first_name COLLATE NOCASE, l.id',
        'f' => ['who' => 'a.person_id IN (SELECT id FROM temp.tc_who)', 'when_event' => 'r.annee BETWEEN :y1 AND :y2', 'when_added' => 'r.created_at', 'when_modified' => 'l.updated_at', 'kiosk' => rgt_visible() . ($non ? ' AND l.registre_id NOT IN (' . implode(',', $non) . ')' : '')]];
}
function rgt_tc_items(PDO $pdo, array $rows, array $rx): array
{
    $out = []; $memo = [];
    foreach ($rows as $x) {
        $l = rgt_lieu($pdo, $x, $memo); if (!$l) { continue; } $name = trim(trim((string) $x['first_name']) . ' ' . mb_strtoupper(trim((string) $x['last_name']))); $sub = trim((string) $x['occupation']); $text = trim(implode(' · ', array_filter(array_map(static fn($k) => trim((string) $x[$k]), ['occupation', 'birth_place', 'extra_info', 'notes']))));
        $pg = $l['page'] !== '' ? $l['page'] : ($l['num'] ? tc_t('Page {n}', ['n' => $l['num']]) : '');
        $out[] = ['k' => 'regline', 'id' => (int) $x['id'], 't' => $name !== '' ? $name : tc_t('Nom non lu'), 's' => implode(' · ', array_filter([trim((string) ($x['title'] ?: $x['titre'])), $pg])), 'x' => tc_excerpt($text, $rx), 'l' => tc_t('registre') . ($x['etat'] === 'doute' || ($x['etat'] === '' && $x['sure'] !== 'sure') ? ' · ' . tc_t('lecture douteuse') : ''), 'y' => (int) $x['annee'] ?: null, 'm' => $sub, 'r' => tc_hits($name, $rx) * 3 + tc_hits($text, $rx)];
    }
    return $out;
}

/* ═════════ les demandes de l'écran ═════════ */
function rgt_dispatch(PDO $pdo, string $action, bool $isWrite, array $payload): never
{
    try {
        if ($isWrite && rcdp_kiosk()) { throw new LcndaBadInput('Mode consultation : rien ne peut être modifié.'); }
        if (!$isWrite) {
            json_response(match ($action) {
                'rgt_list' => rgt_list($pdo),
                'rgt_get' => rgt_get($pdo, $_GET),
                'rgt_reste' => rgt_reste($pdo, safe_int($_GET['id'] ?? 0)),
                'rgt_tailles' => rgt_tailles($pdo, (string) ($_GET['ids'] ?? '')),
                'rgt_maybe' => rgt_maybe($pdo, safe_int($_GET['ligne'] ?? 0)),
                'rgt_page' => rgt_page($pdo, safe_int($_GET['page'] ?? 0)),
                'rgt_digest' => rgt_digest($pdo, safe_int($_GET['id'] ?? 0), trim((string) ($_GET['page'] ?? ''))),
                'rgt_ou' => rgt_ou($pdo, safe_int($_GET['ligne'] ?? 0)),
                'rgt_search' => rgt_search($pdo, (string) ($_GET['q'] ?? ''), safe_int($_GET['max'] ?? 12)),
                default => throw new LcndaBadInput('Demande inconnue.'),
            });
        }
        if ($action === 'rgt_app') { json_response(['result' => rgt_app($pdo, $payload)]); } // rien n'est écrit : seulement une longue liste à demander
        $pdo->beginTransaction();
        $out = match ($action) {
            'rgt_start' => rgt_start($pdo, $payload),
            'rgt_lignes' => rgt_add_lines($pdo, $payload),
            'rgt_photos' => rgt_set_photos($pdo, $payload),
            'rgt_table' => rgt_set_table($pdo, $payload),
            'rgt_build' => rgt_build($pdo, $payload),
            'rgt_undo' => rgt_undo($pdo, $payload),
            'rgt_save' => rgt_save($pdo, $payload),
            'rgt_pages' => rgt_pages_set($pdo, $payload),
            'rgt_link' => rgt_link($pdo, $payload),
            'rgt_unlink' => rgt_unlink($pdo, $payload),
            'rgt_maj_debut' => rgt_maj_debut($pdo, $payload),
            'rgt_maj_lignes' => rgt_maj_lignes($pdo, $payload),
            'rgt_maj' => rgt_maj($pdo, $payload),
            'rgt_maj_undo' => rgt_maj_undo($pdo, $payload),
            default => throw new LcndaBadInput('Demande inconnue.'),
        };
        if (db_table_exists($pdo, 'tc_stamp')) { $pdo->exec('UPDATE tc_stamp SET n=n+1 WHERE k=1'); } // « Tout chercher » garde ses résultats tant que ce tampon ne bouge pas (lib/tout_chercher_index.php)
        $pdo->commit();
        json_response(['result' => $out]);
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) { $pdo->rollBack(); }
        json_response(['error' => $e instanceof LcndaBadInput || !function_exists('readable_error_message') ? $e->getMessage() : readable_error_message($e)], $e instanceof LcndaBadInput ? 422 : 400);
    }
}
