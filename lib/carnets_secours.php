<?php
declare(strict_types=1);
/**
 * 🔒 Sauver les carnets confidentiels : un mot de passe de secours et une feuille à imprimer
 * (maquette validée : docs/design/sauver-les-carnets-confidentiels.html, façon A ; au départ, tous les carnets sont protégés).
 *
 * Sans mot de passe de secours, rien ne change : les carnets sont fermés avec la clé de l'ordinateur (lib/mes_cles.php), une
 * sauvegarde les garde mais ne se relit qu'ici. Avec lui, les carnets ont LEURS clés, une par carnet, à part de 🔑 Mes clés :
 *  - ici, elles sont gardées fermées avec la clé de l'ordinateur : rien à taper, comme avant ;
 *  - dans la base (donc dans toutes les copies), une clé de secours les ferme aussi ; elle s'ouvre avec le mot de passe
 *    (Argon2id) OU avec le code de la feuille. 🔑 Mes clés n'est jamais concerné.
 * Changer de mot de passe, refaire la feuille ou garder un carnet « ici seulement » refait toutes les clés et referme tout, dans
 * une seule opération : une ancienne copie garde l'ancien mot de passe, il n'ouvre pas les nouvelles.
 *
 * Table carnets_cles (créée au premier mot de passe), une « époque » (gen) par jeu de clés :
 *   groupe = un carnet, « * » (la clé de secours), « mot », « feuille » · ou = « ici:<ordinateur> », « secours », « mot », « feuille », « infos ».
 * Un texte fermé : « c1:<époque>:<base64> » ; les anciens (« k1: », « f1: ») se lisent toujours.
 *
 * GET  carnets_secours {op: etat|noms}
 * POST carnets_secours_write {op: choisir|groupes|feuille|feuille_neuve|feuille_ok|retirer|ouvrir|rappel|verifier}
 * Jamais pour un appareil invité ni en consultation.
 */

const CSEC_TABLE = 'carnets_cles';
/** les carnets, dans l'ordre de l'écran (un par clé) */
const CSEC_GROUPS = [
    'journal' => ['📔', 'Mon journal'], 'aidant' => ['🤝', 'Le carnet de l’aidant'], 'scolaire' => ['🎓', 'Le parcours scolaire'], 'comptes' => ['💶', 'Les comptes partagés'],
    'coins' => ['🎣', 'Coins secrets'], 'apres' => ['🕊️', 'Préparer l’après'], 'valeurs' => ['💍', 'Valeur des objets'],
];
/** le code de la feuille : comme la clé de secours de la copie vers un autre ordinateur, sans 0/O, 1/I/L, 2/Z, 5/S, 8/B */
const CSEC_ALPHABET = 'ACDEFGHJKMNPQRTUVWXY34679';
const CSEC_MOT_MIN = 8;

/** ce qui est fermé, table par table : [table, colonne du numéro, colonne fermée, conditions, texte lié (SQL)] */
const CSEC_SOURCES = [
    ['cv_items', 'id', 'sealed', "sealed<>''", "'carnets-vie:' || carnet"],
    ['cv_items', 'id', 'spot', "spot<>''", "'carnets-vie:spot:' || carnet"],
    ['cv_files', 'id', 'data', "data<>'' AND carnet IN ('aidant','scolaire','comptes','journal')", "'carnets-vie:file:' || carnet"],
    ['gia_items', 'id', 'sealed', "sealed<>''", "'gia:' || kind"],
    ['gia_pages', 'kind', 'sealed', "sealed<>''", "'gia:page:' || kind"],
    ['gia_values', 'object_id', 'sealed', "sealed<>''", "'gia:value'"],
];

/** le carnet d'un texte fermé, d'après le texte qui lui est lié */
function csec_group(string $id): string
{
    if (str_starts_with($id, 'carnets-vie:spot:')) { return 'coins'; }
    if (preg_match('/^carnets-vie:(?:file:)?([a-z]+)$/', $id, $m) && isset(CSEC_GROUPS[$m[1]])) { return $m[1]; }
    return $id === 'gia:value' ? 'valeurs' : 'apres';
}
/** « garde:papier:12:20261225-101500-a1b2c3 » (lib/grandes_idees_a.php : ce qu'un enregistrement a remplacé) : le texte lié d'origine */
function csec_row_id(string $id): string
{
    if (!preg_match('/^gia:page:garde:(.+):[0-9]{8}-[0-9]{6}-[0-9a-f]+$/', $id, $m)) { return $id; }
    if (preg_match('/^value:\d+$/', $m[1])) { return 'gia:value'; }
    return preg_match('/^([a-z_]+):\d+$/', $m[1], $k) ? 'gia:' . $k[1] : 'gia:page:' . $m[1];
}

/* ═════════ fermer, ouvrir ═════════ */

function csec_box(string $key, string $ad, string $plain): string
{
    $n = random_bytes(SODIUM_CRYPTO_AEAD_XCHACHA20POLY1305_IETF_NPUBBYTES);
    return base64_encode($n . sodium_crypto_aead_xchacha20poly1305_ietf_encrypt($plain, $ad, $n, $key));
}
function csec_unbox(string $key, string $ad, string $b64): ?string
{
    $n = SODIUM_CRYPTO_AEAD_XCHACHA20POLY1305_IETF_NPUBBYTES;
    $raw = base64_decode($b64, true);
    if (!is_string($raw) || strlen($raw) <= $n || strlen($key) !== SODIUM_CRYPTO_AEAD_XCHACHA20POLY1305_IETF_KEYBYTES) { return null; }
    $p = sodium_crypto_aead_xchacha20poly1305_ietf_decrypt(substr($raw, $n), $ad, substr($raw, 0, $n), $key);
    return is_string($p) ? $p : null;
}

/** les lignes de la table et les clés déjà ouvertes, gardées le temps de la demande (une base = une case) */
function csec_memo(PDO $pdo): ArrayObject
{
    static $m = null;
    $m ??= new WeakMap();
    if (!isset($m[$pdo])) { $m[$pdo] = new ArrayObject(['rows' => null, 'ici' => []]); }
    return $m[$pdo];
}
function csec_forget(PDO $pdo): void { $o = csec_memo($pdo); $o['rows'] = null; $o['ici'] = []; }
/** → [époque => [groupe => [ou => texte]]] ; vide sans la table */
function csec_rows(PDO $pdo): array
{
    $o = csec_memo($pdo);
    if ($o['rows'] === null) {
        $out = [];
        if (db_table_exists($pdo, CSEC_TABLE)) {
            $st = $pdo->query('SELECT gen, groupe, ou, scelle FROM ' . CSEC_TABLE);
            foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) { $out[(string) $r['gen']][(string) $r['groupe']][(string) $r['ou']] = (string) $r['scelle']; }
            $st->closeCursor();
        }
        $o['rows'] = $out;
    }
    return $o['rows'];
}
function csec_put(PDO $pdo, string $gen, string $groupe, string $ou, string $v): void
{
    $pdo->prepare('INSERT INTO ' . CSEC_TABLE . '(gen, groupe, ou, scelle) VALUES(?, ?, ?, ?) ON CONFLICT(gen, groupe, ou) DO UPDATE SET scelle=excluded.scelle')->execute([$gen, $groupe, $ou, $v]);
}
function csec_table(PDO $pdo): void
{
    $pdo->exec('CREATE TABLE IF NOT EXISTS ' . CSEC_TABLE . ' (gen TEXT NOT NULL, groupe TEXT NOT NULL, ou TEXT NOT NULL, scelle TEXT NOT NULL, PRIMARY KEY(gen, groupe, ou))');
}

/** l'ordinateur, reconnu à sa clé (sans la dire) ; null : pas encore de clé ici */
function csec_tag(): ?string
{
    require_once __DIR__ . '/mes_cles.php';
    $m = mes_cles_master('k') ?? mes_cles_master('f');
    if ($m === null) { return null; }
    $t = substr(bin2hex(sodium_crypto_generichash('lcnda-carnets-ici', $m, 16)), 0, 16);
    sodium_memzero($m);
    return $t;
}
/** à côté des bases, jamais dans une copie : les mêmes clés, fermées avec la clé de l'ordinateur (une base reçue de l'autre ordinateur s'ouvre sans retaper) */
function csec_ring_path(): string { return dirname(mes_cles_keyfile()) . '/.carnets-cles.json'; }
function csec_ring(): array
{
    $f = csec_ring_path();
    $j = is_file($f) ? json_decode((string) @file_get_contents($f), true) : null;
    return is_array($j) ? $j : [];
}
/** $gen null : oublier ces époques */
function csec_ring_add(?string $gen, array $sealed): void
{
    $f = csec_ring_path(); $old = umask(0077); $lock = @fopen($f . '.lock', 'c');
    try {
        if ($lock) { flock($lock, LOCK_EX); clearstatcache(true, $f); }
        $j = csec_ring();
        if ($gen === null) { $j = array_diff_key($j, array_flip($sealed)); } else { unset($j[$gen]); $j[$gen] = $sealed; }
        $j = array_slice($j, -40, null, true);
        if (@file_put_contents($f . '.tmp', json_encode($j)) !== false && @rename($f . '.tmp', $f)) { @chmod($f, 0600); }
    } finally { if ($lock) { fclose($lock); } umask($old); }
}

/** une clé gardée ici : $what = un carnet, « * » (secours), « mot », « feuille » ; null = fermée sur cet ordinateur */
function csec_ici(PDO $pdo, string $gen, string $what): ?string
{
    $o = csec_memo($pdo); $c = $o['ici'];
    if (array_key_exists($gen . '|' . $what, $c)) { return $c[$gen . '|' . $what]; }
    require_once __DIR__ . '/mes_cles.php';
    $ad = 'carnets-cle:' . $gen . ':' . $what; $k = null;
    if (csec_tag() !== null) {
        foreach (csec_rows($pdo)[$gen][$what] ?? [] as $ou => $row) { if ($k === null && str_starts_with((string) $ou, 'ici:')) { $k = mes_cles_open($ad, $row); } }
        if ($k === null) { $r = csec_ring()[$gen][$what] ?? null; $k = is_string($r) ? mes_cles_open($ad, $r) : null; }
    }
    $c[$gen . '|' . $what] = $k; $o['ici'] = $c;
    return $k;
}
function csec_infos(PDO $pdo, string $gen): array { $j = json_decode(csec_rows($pdo)[$gen]['*']['infos'] ?? '', true); return is_array($j) ? $j : []; }
/** l'époque dont cet ordinateur a les clés, la plus récente ; null : pas de mot de passe de secours ici */
function csec_current(PDO $pdo): ?string
{
    $best = null; $when = '';
    foreach (array_keys(csec_rows($pdo)) as $gen) {
        $gen = (string) $gen;
        if (csec_ici($pdo, $gen, '*') === null) { continue; }
        $at = (string) (csec_infos($pdo, $gen)['cree'] ?? '');
        if ($best === null || $at > $when) { $best = $gen; $when = $at; }
    }
    return $best;
}

/** fermer un texte de carnet ($id : le texte lié, par ex. « carnets-vie:journal ») */
function csec_seal(string $id, string $plain, ?PDO $pdo = null): string
{
    require_once __DIR__ . '/mes_cles.php';
    $pdo ??= db();
    $gen = csec_current($pdo);
    $k = $gen !== null ? csec_ici($pdo, $gen, csec_group($id)) : null;
    if ($k === null) { return mes_cles_seal($id, $plain); }
    return 'c1:' . $gen . ':' . csec_box($k, 'lcnda-carnet:' . $gen . ':' . $id, $plain);
}
/** null : fermé sur cet ordinateur */
function csec_open(string $id, string $sealed, ?PDO $pdo = null): ?string
{
    require_once __DIR__ . '/mes_cles.php';
    if (!preg_match('/^c1:([0-9a-f]{8}):/', $sealed, $m)) { return mes_cles_open($id, $sealed); }
    $k = csec_ici($pdo ?? db(), $m[1], csec_group($id));
    return $k === null ? null : csec_unbox($k, 'lcnda-carnet:' . $m[1] . ':' . $id, substr($sealed, 12));
}
/** ↶ Annuler rend un texte fermé : refermé avec la clé d'aujourd'hui s'il s'ouvre ici, sinon tel quel (sa clé est ailleurs) ; null : ce n'en est pas un, ou plus aucune clé ne l'ouvre */
function csec_remettre(string $id, string $sealed, ?PDO $pdo = null): ?string
{
    if (!preg_match('/^(?:[kf]1|c1:([0-9a-f]{8})):[A-Za-z0-9+\/=]{40,}$/', $sealed, $m)) { return null; }
    $pdo ??= db();
    $plain = csec_open($id, $sealed, $pdo);
    if ($plain !== null) { return csec_seal($id, $plain, $pdo); }
    return isset($m[1]) && !isset(csec_rows($pdo)[$m[1]]) ? null : $sealed;
}
/** un texte fermé ici que le mot de passe de secours (ou la feuille) ouvrirait */
function csec_ouvrable(string $id, string $sealed, ?PDO $pdo = null): bool
{
    if (!preg_match('/^c1:([0-9a-f]{8}):/', $sealed, $m)) { return false; }
    $pdo ??= db(); $g = csec_rows($pdo)[$m[1]] ?? [];
    return isset($g['*']['mot'], $g[csec_group($id)]['secours']) && csec_ici($pdo, $m[1], '*') === null;
}

/* ═════════ le mot de passe et la feuille ═════════ */

/** espaces simples ; les accents arrivent déjà composés (NFC, fait par l'écran) */
function csec_mot(mixed $v): string { return is_string($v) ? mb_substr(trim((string) preg_replace('/\s+/u', ' ', $v)), 0, 300) : ''; }
/** le garde-fou du serveur ; l'écran, lui, mesure mieux (noms de l'arbre, années, mots courants) */
function csec_trop_facile(string $mot): bool
{
    $l = mb_strtolower($mot);
    return mb_strlen($mot) < CSEC_MOT_MIN || count(array_unique(mb_str_split($l))) < 5 || preg_match('/^[\d\s.\/-]+$/', $mot)
        || in_array($l, ['motdepasse', 'mot de passe', 'password', 'azertyuiop', 'qwertyuiop', 'généalogie', 'genealogie', 'jetaime'], true);
}
function csec_deriver(string $mot, ?array $r = null): array
{
    $sel = $r !== null ? base64_decode((string) ($r['sel'] ?? ''), true) : random_bytes(SODIUM_CRYPTO_PWHASH_SALTBYTES);
    if (!is_string($sel) || strlen($sel) !== SODIUM_CRYPTO_PWHASH_SALTBYTES) { throw new LcndaBadInput(i18n_t('Cette copie du mot de passe de secours est abîmée.')); }
    $ops = $r !== null ? (int) ($r['ops'] ?? 0) : SODIUM_CRYPTO_PWHASH_OPSLIMIT_MODERATE; $mem = $r !== null ? (int) ($r['mem'] ?? 0) : SODIUM_CRYPTO_PWHASH_MEMLIMIT_MODERATE;
    if ($ops < 1 || $ops > 12 || $mem < 8 * 1048576 || $mem > 1024 * 1048576) { throw new LcndaBadInput(i18n_t('Cette copie du mot de passe de secours est abîmée.')); }
    try { $k = sodium_crypto_pwhash(32, $mot, $sel, $ops, $mem, SODIUM_CRYPTO_PWHASH_ALG_ARGON2ID13); }
    catch (SodiumException $e) { // très peu de mémoire libre : un calcul plus petit pour un nouveau mot de passe ; jamais à la place de celui qui est demandé
        if ($r !== null) { throw new RuntimeException(i18n_t('Pas assez de mémoire libre pour vérifier le mot de passe : ferme d’autres programmes et recommence.')); }
        $ops = SODIUM_CRYPTO_PWHASH_OPSLIMIT_MODERATE; $mem = SODIUM_CRYPTO_PWHASH_MEMLIMIT_INTERACTIVE;
        $k = sodium_crypto_pwhash(32, $mot, $sel, $ops, $mem, SODIUM_CRYPTO_PWHASH_ALG_ARGON2ID13);
    }
    return ['k' => $k, 'sel' => base64_encode($sel), 'ops' => $ops, 'mem' => $mem];
}
function csec_code(): string
{
    $g = [];
    for ($i = 0; $i < 6; $i++) { $w = ''; for ($k = 0; $k < 4; $k++) { $w .= CSEC_ALPHABET[random_int(0, strlen(CSEC_ALPHABET) - 1)]; } $g[] = $w; }
    return implode('-', $g);
}
/** le code recopié : majuscules, sans tiret ni espace ; '' s'il n'a pas ses 24 signes */
function csec_code_propre(mixed $v): string
{
    $s = (string) preg_replace('/[^A-Z0-9]+/', '', strtoupper(is_string($v) ? $v : ''));
    return strlen($s) === 24 && strspn($s, CSEC_ALPHABET) === 24 ? $s : '';
}
/** 24 signes tirés au hasard (111 bits) : pas besoin d'un calcul lent */
function csec_code_cle(string $code, string $sel): string { return sodium_crypto_generichash('lcnda-feuille:' . csec_code_propre($code), $sel, 32); }

/* ═════════ refaire les clés, refermer ═════════ */

/** une nouvelle époque : des clés neuves, fermées ici, et par le mot de passe et la feuille pour les carnets choisis → [époque, ce que garde cet ordinateur] */
function csec_epoque(PDO $pdo, array $mot, string $code, array $groupes, array $infos): array
{
    $gen = bin2hex(random_bytes(4)); $R = random_bytes(32); $ici = [];
    $garde = static function (string $what, string $plain) use ($gen, &$ici): void { $ici[$what] = mes_cles_seal('carnets-cle:' . $gen . ':' . $what, $plain); };
    csec_put($pdo, $gen, '*', 'infos', json_encode($infos, JSON_UNESCAPED_UNICODE) ?: '{}');
    csec_put($pdo, $gen, '*', 'mot', (string) json_encode(['v' => 1, 'alg' => 'argon2id13', 'sel' => $mot['sel'], 'ops' => $mot['ops'], 'mem' => $mot['mem'], 'c' => csec_box($mot['k'], 'lcnda-carnet-mot:' . $gen, $R)]));
    $sel = random_bytes(32);
    csec_put($pdo, $gen, '*', 'feuille', (string) json_encode(['v' => 1, 'sel' => base64_encode($sel), 'c' => csec_box(csec_code_cle($code, $sel), 'lcnda-carnet-feuille:' . $gen, $R)]));
    $garde('*', $R); $garde('mot', (string) json_encode(['k' => base64_encode($mot['k'])] + $mot)); $garde('feuille', $code);
    foreach (array_keys(CSEC_GROUPS) as $g) {
        $k = random_bytes(32); $garde($g, $k);
        if (in_array($g, $groupes, true)) { csec_put($pdo, $gen, $g, 'secours', csec_box($R, 'lcnda-carnet-secours:' . $gen . ':' . $g, $k)); }
    }
    $tag = csec_tag();
    foreach ($ici as $what => $s) { csec_put($pdo, $gen, (string) $what, 'ici:' . $tag, $s); }
    return [$gen, $ici];
}
/**
 * Tout ce qui s'ouvre ici, refermé avec les clés de l'époque $gen (null : avec la clé de l'ordinateur, comme sans mot de passe).
 * Ce qui est fermé ici reste tel quel. À appeler dans une transaction. → combien de textes refermés
 */
function csec_refermer(PDO $pdo, ?string $gen): int
{
    $n = 0;
    foreach (CSEC_SOURCES as [$table, $idc, $col, $where, $adSql]) {
        if (!db_table_exists($pdo, $table)) { continue; }
        $st = $pdo->query("SELECT $idc FROM $table WHERE $where"); $ids = $st->fetchAll(PDO::FETCH_COLUMN); $st->closeCursor();
        $one = $pdo->prepare("SELECT $col AS s, $adSql AS ad FROM $table WHERE $idc=?"); $up = $pdo->prepare("UPDATE $table SET $col=? WHERE $idc=?");
        foreach ($ids as $id) { // un par un : une pièce jointe peut peser 4 Mo
            $one->execute([$id]); $r = $one->fetch(PDO::FETCH_ASSOC); $one->closeCursor();
            $sealed = (string) $r['s']; $ad = csec_row_id((string) $r['ad']);
            if ($gen !== null && str_starts_with($sealed, 'c1:' . $gen . ':')) { continue; }
            if ($gen === null && !str_starts_with($sealed, 'c1:')) { continue; }
            $key = $gen !== null ? csec_ici($pdo, $gen, csec_group($ad)) : null;
            if ($gen !== null && $key === null) { continue; } // un carnet « ici seulement » d'un autre ordinateur : on n'a pas sa clé
            $plain = csec_open($ad, $sealed, $pdo);
            if ($plain === null) { continue; }
            $new = $gen !== null ? 'c1:' . $gen . ':' . csec_box($key, 'lcnda-carnet:' . $gen . ':' . $ad, $plain) : mes_cles_seal($ad, $plain);
            if (($gen !== null ? csec_unbox($key, 'lcnda-carnet:' . $gen . ':' . $ad, substr($new, 12)) : mes_cles_open($ad, $new)) !== $plain) { throw new RuntimeException(i18n_t('Le chiffrement ne se relit pas : rien n’a été changé.')); }
            $up->execute([$new, $id]); $n++;
        }
    }
    return $n;
}
/** les époques qui ne ferment plus rien s'en vont */
function csec_menage(PDO $pdo, ?string $sauf): void
{
    foreach (array_keys(csec_rows($pdo)) as $gen) {
        $gen = (string) $gen; if ($gen === $sauf) { continue; }
        foreach (CSEC_SOURCES as [$table, , $col]) {
            if (!db_table_exists($pdo, $table)) { continue; }
            $st = $pdo->prepare("SELECT 1 FROM $table WHERE substr($col, 1, 12)=? LIMIT 1"); $st->execute(['c1:' . $gen . ':']); $used = $st->fetchColumn(); $st->closeCursor();
            if ($used) { continue 2; }
        }
        $pdo->prepare('DELETE FROM ' . CSEC_TABLE . ' WHERE gen=?')->execute([$gen]);
    }
}
/** une seule opération : tout est fait, ou rien n'est changé */
function csec_tx(PDO $pdo, callable $fn): mixed
{
    $pdo->exec('PRAGMA secure_delete = ON'); // ce qui est remplacé ne traîne pas dans le fichier
    begin_write_transaction($pdo);
    try { csec_table($pdo); csec_forget($pdo); $r = $fn(); $pdo->commit(); }
    catch (Throwable $e) { if ($pdo->inTransaction()) { $pdo->rollBack(); } csec_forget($pdo); throw $e; }
    csec_forget($pdo);
    return $r;
}

/**
 * Choisir ou changer le mot de passe ($mot), refaire la feuille ($neuve), choisir les carnets qui s'ouvriront ailleurs ($groupes) :
 * toujours des clés neuves. → [feuille_changee]
 */
function csec_changer(PDO $pdo, ?string $mot, bool $neuve, ?array $groupes): array
{
    require_once __DIR__ . '/mes_cles.php';
    mes_cles_seal('carnets-essai', 'x'); // la clé de l'ordinateur existe (créée au besoin), avant tout
    $m = $mot !== null ? csec_deriver($mot) : null;
    [$gen, $ici, $r] = csec_tx($pdo, static function () use ($pdo, $mot, $m, $neuve, $groupes): array {
        $cur = csec_current($pdo); $avant = $cur !== null ? csec_infos($pdo, $cur) : []; $now = gmdate('Y-m-d\TH:i:s\Z');
        if ($m === null) {
            $j = $cur !== null ? json_decode(csec_ici($pdo, $cur, 'mot') ?? '', true) : null;
            if (!is_array($j)) { throw new LcndaBadInput(i18n_t('Choisis d’abord un nouveau mot de passe de secours sur cet ordinateur.')); }
            $m = ['k' => (string) base64_decode((string) $j['k'], true)] + $j;
        }
        $old = $cur !== null ? csec_ici($pdo, $cur, 'feuille') : null;
        $code = $neuve || $old === null ? csec_code() : $old;
        if ($groupes === null) { $groupes = $cur !== null ? array_values(array_filter(array_keys(CSEC_GROUPS), static fn($g) => isset(csec_rows($pdo)[$cur][$g]['secours']))) : array_keys(CSEC_GROUPS); }
        if (!$groupes) { throw new LcndaBadInput(i18n_t('Plus rien ne s’ouvrirait ailleurs : autant retirer le mot de passe.')); }
        [$gen, $ici] = csec_epoque($pdo, $m, $code, $groupes, ['cree' => $now, 'mot_le' => $mot === null ? ($avant['mot_le'] ?? $now) : $now, 'verifie' => $mot === null ? ($avant['verifie'] ?? $now) : $now,
            'feuille_le' => $code === $old ? ($avant['feuille_le'] ?? $now) : $now, 'imprimee' => $code === $old ? ($avant['imprimee'] ?? '') : '', 'rappel' => $avant['rappel'] ?? 0]);
        csec_forget($pdo);
        csec_refermer($pdo, $gen); csec_menage($pdo, $gen);
        return [$gen, $ici, ['feuille_changee' => $old !== null && $code !== $old]];
    });
    csec_ring_add($gen, $ici);
    return $r;
}

/** ouvrir ici les carnets d'une copie, avec le mot de passe ou le code de la feuille → combien d'époques ouvertes ; 0 : ce n'est pas le bon */
function csec_ouvrir(PDO $pdo, string $secret, bool $feuille): int
{
    require_once __DIR__ . '/mes_cles.php';
    mes_cles_seal('carnets-essai', 'x');
    $ok = [];
    foreach (array_slice(csec_rows($pdo), 0, 30, true) as $gen => $g) {
        $gen = (string) $gen;
        if (csec_ici($pdo, $gen, '*') !== null) { continue; }
        $j = json_decode($g['*'][$feuille ? 'feuille' : 'mot'] ?? '', true); if (!is_array($j)) { continue; }
        if ($feuille) { $sel = base64_decode((string) ($j['sel'] ?? ''), true); if (!is_string($sel) || strlen($sel) !== 32) { continue; } $k = csec_code_cle($secret, $sel); $gard = implode('-', str_split($secret, 4)); }
        else { $m = csec_deriver($secret, $j); $k = $m['k']; $gard = (string) json_encode(['k' => base64_encode($k)] + $m); }
        $R = csec_unbox($k, 'lcnda-carnet-' . ($feuille ? 'feuille' : 'mot') . ':' . $gen, (string) ($j['c'] ?? ''));
        if ($R !== null) { $ok[$gen] = [$R, $gard]; }
    }
    if (!$ok) { return 0; }
    $rings = csec_tx($pdo, static function () use ($pdo, $ok, $feuille): array {
        $tag = csec_tag(); $rows = csec_rows($pdo); $rings = [];
        foreach ($ok as $gen => [$R, $gard]) {
            $gen = (string) $gen; $ici = ['*' => $R, ($feuille ? 'feuille' : 'mot') => $gard];
            foreach (array_keys(CSEC_GROUPS) as $g) {
                $k = isset($rows[$gen][$g]['secours']) ? csec_unbox($R, 'lcnda-carnet-secours:' . $gen . ':' . $g, $rows[$gen][$g]['secours']) : null;
                if ($k !== null) { $ici[$g] = $k; }
            }
            foreach ($ici as $what => $plain) { $ici[$what] = mes_cles_seal('carnets-cle:' . $gen . ':' . $what, $plain); csec_put($pdo, $gen, (string) $what, 'ici:' . $tag, $ici[$what]); }
            $rings[$gen] = $ici;
        }
        csec_forget($pdo);
        $cur = csec_current($pdo); // ce qui a été écrit ici en attendant rejoint les carnets rouverts
        csec_refermer($pdo, $cur); csec_menage($pdo, $cur);
        return $rings;
    });
    foreach ($rings as $gen => $ici) { csec_ring_add((string) $gen, $ici); }
    return count($ok);
}
/** plus de mot de passe : les carnets se referment avec la clé de l'ordinateur ; ce qui est fermé ici garde ses clés de secours */
function csec_retirer(PDO $pdo): void
{
    require_once __DIR__ . '/mes_cles.php';
    $gens = csec_tx($pdo, static function () use ($pdo): array {
        if (csec_current($pdo) === null) { throw new LcndaBadInput(i18n_t('Il n’y a pas de mot de passe de secours sur cet ordinateur.')); }
        csec_refermer($pdo, null); csec_menage($pdo, null); csec_forget($pdo);
        // une époque qui sert encore (un carnet fermé ici) : plus rien n'y est gardé pour cet ordinateur
        $gens = array_values(array_filter(array_map('strval', array_keys(csec_rows($pdo))), static fn($g) => csec_ici($pdo, $g, '*') !== null));
        $del = $pdo->prepare('DELETE FROM ' . CSEC_TABLE . " WHERE gen=? AND ou LIKE 'ici:%'"); foreach ($gens as $g) { $del->execute([$g]); }
        return $gens;
    });
    if ($gens) { csec_ring_add(null, $gens); }
}

/* ═════════ l'état, pour l'écran ═════════ */

/** Après une base remise ou importée : ce qui est illisible ici, et si un mot de passe de secours ou une feuille l'ouvrirait (l'écran le propose alors). */
function csec_apres_copie(PDO $pdo): ?array
{
    require_once __DIR__ . '/mes_cles.php';
    try { $n = (int) mes_cles_sealed_counts($pdo)['unreadable']; } catch (Throwable) { $n = 0; }
    if ($n < 1) { return null; }
    $f = csec_etat($pdo)['fermes'];
    $ouvrable = $f['mot'] || $f['feuille'];
    return ['n' => $n, 'fermes' => $ouvrable, 'phrase' => $ouvrable
        ? i18n_t('Éléments fermés (carnets confidentiels, coins secrets, « Préparer l’après ») : {n}. Ton mot de passe de secours, ou ta feuille, les ouvre : Réglages → Sauvegarde automatique.', ['n' => $n])
        : i18n_t('Éléments chiffrés sur un autre ordinateur (carnets confidentiels, coins secrets, « Préparer l’après ») : {n}. Ils sont gardés tels quels, mais ne se lisent que là-bas : leur clé n’est jamais dans une sauvegarde.', ['n' => $n])];
}

/** ce qui est fermé, carnet par carnet : n (textes), pj (pièces jointes), ferme (fermés ici), dehors (ouverts ici, et ailleurs avec le mot de passe ou la feuille) */
function csec_compte(PDO $pdo): array
{
    require_once __DIR__ . '/mes_cles.php';
    $out = []; foreach (array_keys(CSEC_GROUPS) as $g) { $out[$g] = ['n' => 0, 'pj' => 0, 'ferme' => 0, 'dehors' => 0]; }
    $gens = csec_rows($pdo);
    foreach (CSEC_SOURCES as [$table, $idc, $col, $where, $adSql]) {
        if (!db_table_exists($pdo, $table)) { continue; }
        $pj = $table === 'cv_files';
        // une pièce jointe se compte sans la relire en entier (4 Mo) : le début du texte dit avec quelle clé elle est fermée, et sa page dit si elle s'ouvre
        $sql = $pj ? "SELECT substr(f.data, 1, 12) AS s, 'carnets-vie:' || f.carnet AS ad, i.sealed AS page FROM cv_files f JOIN cv_items i ON i.id=f.item_id WHERE f.deleted=0 AND i.deleted=0 AND f.data<>'' AND f.carnet IN ('aidant','scolaire','comptes','journal')"
            : "SELECT $col AS s, $adSql AS ad FROM $table WHERE $where" . ($table === 'gia_pages' ? " AND kind NOT LIKE 'garde:%'" : ($table === 'gia_values' ? '' : ' AND deleted=0'));
        $st = $pdo->query($sql);
        while ($r = $st->fetch(PDO::FETCH_ASSOC)) {
            $g = csec_group((string) $r['ad']); $s = (string) $r['s']; $gen = preg_match('/^c1:([0-9a-f]{8}):/', $s, $m) ? $m[1] : null;
            $out[$g][$pj ? 'pj' : 'n']++;
            $open = $gen !== null ? csec_ici($pdo, $gen, $g) !== null : ($pj ? ((string) $r['page'] === '' || csec_open((string) $r['ad'], (string) $r['page'], $pdo) !== null) : mes_cles_open((string) $r['ad'], $s) !== null);
            if (!$open) { $out[$g]['ferme']++; }
            elseif ($gen !== null && isset($gens[$gen][$g]['secours'])) { $out[$g]['dehors']++; }
        }
        $st->closeCursor();
    }
    return $out;
}
/** pour les sauvegardes et l'import : combien de fermés, combien d'illisibles ici, combien s'ouvriront ailleurs */
function csec_totaux(PDO $pdo): array
{
    $t = ['sealed' => 0, 'unreadable' => 0, 'ailleurs' => 0];
    foreach (csec_compte($pdo) as $c) { $t['sealed'] += $c['n'] + $c['pj']; $t['unreadable'] += $c['ferme']; $t['ailleurs'] += $c['dehors']; }
    return $t;
}
function csec_etat(PDO $pdo): array
{
    $cur = csec_current($pdo); $rows = csec_rows($pdo); $inf = $cur !== null ? csec_infos($pdo, $cur) : []; $g = [];
    foreach (csec_compte($pdo) as $k => $c) {
        $g[] = ['k' => $k, 'icon' => CSEC_GROUPS[$k][0], 'name' => i18n_t(CSEC_GROUPS[$k][1]), 'ailleurs' => $cur !== null && isset($rows[$cur][$k]['secours'])] + $c;
    }
    $mot = false; $feuille = false;
    foreach ($rows as $gen => $r) { if (csec_ici($pdo, (string) $gen, '*') === null) { $mot = $mot || isset($r['*']['mot']); $feuille = $feuille || isset($r['*']['feuille']); } }
    $mois = (int) ($inf['rappel'] ?? 0); $vu = strtotime((string) ($inf['verifie'] ?? '')) ?: 0;
    return ['actif' => $cur !== null, 'depuis' => (string) ($inf['mot_le'] ?? ''), 'mot_ici' => $cur !== null && csec_ici($pdo, $cur, 'mot') !== null,
        'feuille' => ['le' => (string) ($inf['feuille_le'] ?? ''), 'imprimee' => (string) ($inf['imprimee'] ?? ''), 'ici' => $cur !== null && csec_ici($pdo, $cur, 'feuille') !== null],
        'rappel' => $mois, 'a_verifier' => $cur !== null && $mois > 0 && $vu > 0 && time() - $vu > $mois * 30 * 86400,
        'groupes' => $g, 'fermes' => ['n' => array_sum(array_column($g, 'ferme')), 'mot' => $mot, 'feuille' => $feuille]];
}
function csec_infos_put(PDO $pdo, array $plus): void
{
    csec_tx($pdo, static function () use ($pdo, $plus): void {
        $cur = csec_current($pdo); if ($cur === null) { throw new LcndaBadInput(i18n_t('Il n’y a pas de mot de passe de secours sur cet ordinateur.')); }
        csec_put($pdo, $cur, '*', 'infos', json_encode($plus + csec_infos($pdo, $cur), JSON_UNESCAPED_UNICODE) ?: '{}');
    });
}
/** les noms de l'arbre : l'écran les refuse dans un mot de passe (c'est ce qu'un voleur essaie en premier) */
function csec_noms(PDO $pdo): array
{
    $out = [];
    foreach (['last_name', 'first_name'] as $c) {
        $st = $pdo->query("SELECT $c AS n, COUNT(*) AS q FROM persons WHERE $c<>'' GROUP BY $c ORDER BY q DESC LIMIT 1500");
        foreach ($st->fetchAll(PDO::FETCH_COLUMN) as $n) { foreach (preg_split('/[^\p{L}]+/u', mb_strtolower((string) $n)) ?: [] as $w) { if (mb_strlen($w) >= 3) { $out[$w] = 1; } } }
        $st->closeCursor();
    }
    return array_slice(array_map('strval', array_keys($out)), 0, 3000);
}

/** le nom de la généalogie ouverte, écrit sur la feuille */
function csec_genealogie(): string
{
    if (!function_exists('genealogies_registry') || !defined('GENEALOGY_ID')) { return ''; }
    $r = genealogies_registry(); if (GENEALOGY_ID === '') { return (string) ($r['main_name'] ?? ''); }
    foreach ($r['list'] ?? [] as $g) { if ((string) ($g['id'] ?? '') === GENEALOGY_ID) { return (string) ($g['name'] ?? ''); } }
    return '';
}

/* ═════════ les demandes ═════════ */

function csec_write(PDO $pdo, array $d): array
{
    $op = (string) ($d['op'] ?? ''); $mot = csec_mot($d['mot'] ?? null); $r = [];
    switch ($op) {
        case 'choisir':
            if ($mot === '') { throw new LcndaBadInput(i18n_t('Écris d’abord ton mot de passe.')); }
            if (csec_trop_facile($mot)) { throw new LcndaBadInput(i18n_t('Il est trop facile à deviner. Ajoute un ou deux mots.')); }
            $r = csec_changer($pdo, $mot, false, is_array($d['groupes'] ?? null) ? array_values(array_intersect(array_keys(CSEC_GROUPS), $d['groupes'])) : null); break;
        case 'groupes': $r = csec_changer($pdo, null, false, array_values(array_intersect(array_keys(CSEC_GROUPS), (array) ($d['groupes'] ?? [])))); break;
        case 'feuille_neuve': $r = csec_changer($pdo, null, true, null); break;
        case 'feuille': // le code, à la demande, pour l'imprimer
            $cur = csec_current($pdo); $code = $cur !== null ? csec_ici($pdo, $cur, 'feuille') : null;
            if ($code === null) { throw new LcndaBadInput(i18n_t('Le code de cette feuille n’est pas sur cet ordinateur : demande une nouvelle feuille.')); }
            return ['code' => $code, 'le' => (string) (csec_infos($pdo, $cur)['feuille_le'] ?? ''), 'nom' => csec_genealogie()];
        case 'feuille_ok': csec_infos_put($pdo, ['imprimee' => !empty($d['non']) ? '' : gmdate('Y-m-d\TH:i:s\Z')]); break;
        case 'rappel': csec_infos_put($pdo, ['rappel' => in_array((int) ($d['mois'] ?? 0), [0, 6, 12], true) ? (int) $d['mois'] : 0, 'verifie' => gmdate('Y-m-d\TH:i:s\Z')]); break;
        case 'verifier':
            $cur = csec_current($pdo); $j = $cur !== null ? json_decode(csec_rows($pdo)[$cur]['*']['mot'] ?? '', true) : null;
            if (!is_array($j)) { throw new LcndaBadInput(i18n_t('Il n’y a pas de mot de passe de secours sur cet ordinateur.')); }
            if (csec_unbox(csec_deriver($mot, $j)['k'], 'lcnda-carnet-mot:' . $cur, (string) ($j['c'] ?? '')) === null) { return ['bon' => false]; }
            csec_infos_put($pdo, ['verifie' => gmdate('Y-m-d\TH:i:s\Z')]); $r = ['bon' => true]; break;
        case 'retirer': csec_retirer($pdo); break;
        case 'ouvrir':
            $code = array_key_exists('code', $d); $s = $code ? csec_code_propre($d['code']) : $mot;
            if ($s === '' && !$code) { throw new LcndaBadInput(i18n_t('Écris d’abord ton mot de passe.')); }
            if ($s === '' || csec_ouvrir($pdo, $s, $code) === 0) { return ['ouvert' => false, 'etat' => csec_etat($pdo)]; }
            $r = ['ouvert' => true]; break;
        default: throw new LcndaBadInput(i18n_t('Demande inconnue.'));
    }
    return $r + ['etat' => csec_etat($pdo)];
}
function csec_dispatch(PDO $pdo, string $action, bool $isWrite, array $payload): never
{
    require_once __DIR__ . '/mes_cles.php';
    if (mes_cles_ro()) { json_response(['error' => i18n_t('Seulement sur l’ordinateur principal.')], 403); }
    if (!function_exists('sodium_crypto_pwhash')) { json_response(['error' => i18n_t('Le chiffrement n’est pas disponible avec ce PHP : rien n’a été gardé.')], 422); }
    try {
        if ($action === 'carnets_secours_write' && $isWrite) { json_response(['ok' => true] + csec_write($pdo, $payload)); }
        if ($action === 'carnets_secours' && !$isWrite) { json_response(($_GET['op'] ?? 'etat') === 'noms' ? ['noms' => csec_noms($pdo)] : csec_etat($pdo)); }
        json_response(['error' => i18n_t('Demande inconnue.')], 400);
    } catch (LcndaBadInput $e) { json_response(['error' => $e->getMessage()], 422); }
    catch (Throwable $e) { json_response(['error' => $e->getMessage()], 500); }
}
