<?php
declare(strict_types=1);

/*
 * 🔁 GEDCOM aller-retour sans rien perdre (maquette docs/design/ce-qui-manque.html, « Garder et transmettre »).
 *
 * Avant : une balise d'un autre logiciel que l'import ne lit pas allait, au mieux, dans une note « Données propres à … »
 * (60 lignes au plus, sans ses sous-balises), et lib/gedcom_rapport.php la listait dans « Ce qui n'a pas été repris ».
 * Maintenant, en plus (la note reste, pour la lire dans l'app) :
 *  - à l'import (import_gedcom_into_db), chaque structure entière qu'il ne lit pas — directement sous une fiche, une famille ou une
 *    source (« 1 _MILT … / 2 _UNIT … ») — et chaque enregistrement inconnu (« 0 @X1@ _PLAC ») est gardé tel quel, avec toutes ses
 *    sous-lignes, dans gedcom_raw_extras (créée par l'import, qui est une écriture). Ce que l'import lit déjà n'y va jamais (pas de
 *    double). Les renvois (« @I12@ ») sont réécrits vers les fiches de la base, pour rester justes à l'export.
 *  - à l'export GEDCOM (5.5.1 et 7), case « Rendre les données propres aux autres logiciels » (cochée ; vendor_raw=0 la décoche),
 *    elles sont réécrites à leur place, et la note « Données propres à … » de la même fiche n'est plus écrite (elle ferait double).
 *    Jamais pour une fiche cachée (vivante, confidentielle, hors de la branche) : les règles d'export ne changent pas ; un renvoi
 *    vers une fiche absente du fichier est retiré (GEDCOM 7 : @VOID@). Pas pour Geneanet ni Ancestry (fichier sans balises « _ »).
 *  - Ce qui est plus profond (sous un événement, un nom) reste signalé dans le rapport d'import, pas gardé.
 * Limites : 4 Mo par structure, 64 Mo par import (au-delà : signalé, comme avant).
 * Essai : tests/test-manques-lieux.js (aller-retour d'un GEDCOM avec des balises _XXX imbriquées).
 */

const GEDRAW_MAX_ONE = 4 * 1024 * 1024;
const GEDRAW_MAX_ALL = 64 * 1024 * 1024;
/** ce qui est lu ailleurs, ou réécrit par l'export lui-même : jamais gardé en double */
const GEDRAW_SKIP = ['CHAN', 'CREA', 'UID', '_UID', 'RIN', 'CONC', 'CONT'];

/** écriture seulement (l'import est une écriture) */
function gedraw_table(PDO $pdo): void
{
    $pdo->exec('CREATE TABLE IF NOT EXISTS gedcom_raw_extras (id INTEGER PRIMARY KEY AUTOINCREMENT,
        person_id INTEGER REFERENCES persons(id) ON DELETE CASCADE, family_id INTEGER REFERENCES families(id) ON DELETE CASCADE,
        source_id INTEGER REFERENCES sources(id) ON DELETE CASCADE, position INTEGER NOT NULL DEFAULT 0, tag TEXT NOT NULL DEFAULT \'\',
        lines TEXT NOT NULL DEFAULT \'\', producer TEXT NOT NULL DEFAULT \'\', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)');
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_gedraw_person ON gedcom_raw_extras(person_id)');
}

/** un nœud et ses enfants → lignes « niveau-relatif [@xref@] TAG valeur » ; les renvois passent par $ptr */
function gedraw_lines(stdClass $node, int $rel, callable $ptr, array &$out): void
{
    $v = (string) $node->value;
    if (preg_match('/^@([^@#\s][^@]*)@$/', trim($v), $m)) { $v = $ptr($m[1]); }
    $rows = explode("\n", $v);
    $out[] = $rel . ($rel === 0 && $node->xref ? ' @' . $node->xref . '@' : '') . ' ' . $node->tag . ($rows[0] !== '' ? ' ' . $rows[0] : '');
    foreach (array_slice($rows, 1) as $r) { $out[] = ($rel + 1) . ' CONT' . ($r !== '' ? ' ' . $r : ''); } // une ligne jointe à l'import (retour à la ligne sans niveau)
    foreach ($node->children as $c) { gedraw_lines($c, $rel + 1, $ptr, $out); }
}

/**
 * Import : garde ce que l'import ne lit pas. $maps = ['I' => personMap, 'F' => familyMap, 'S' => sourceMap, 'M' => mediaMap].
 * Les renvois deviennent « @LCNDA:I12@ » (fiche 12 de la base), « @LCNDA:R3@ » (enregistrement gardé n°3), ou « @LCNDA:?@ ».
 */
function gedraw_collect(PDO $pdo, array $records, array $maps, string $producer, array &$stats): void
{
    if (!function_exists('gedcom_report_classify')) { require_once __DIR__ . '/gedcom_rapport.php'; }
    $todo = []; // [owner col, owner id, position, node]
    $recs = [];
    foreach ($records as $rec) {
        $what = gedcom_report_classify([], $rec, '');
        if ($what === 'record' && $rec->xref) { $recs[] = $rec; continue; }
        $col = match ($rec->tag) { 'INDI' => 'person_id', 'FAM' => 'family_id', 'SOUR' => 'source_id', default => '' };
        $map = match ($rec->tag) { 'INDI' => $maps['I'] ?? [], 'FAM' => $maps['F'] ?? [], 'SOUR' => $maps['S'] ?? [], default => [] };
        if ($col === '' || !$rec->xref || !isset($map[$rec->xref]) || $rec->xref === '' ) { continue; }
        foreach ($rec->children as $pos => $c) {
            if (in_array($c->tag, GEDRAW_SKIP, true)) { continue; }
            // producteur vide : une balise « _XXX » d'un autre logiciel n'est pas comptée comme lue (la note n'en garde qu'un résumé)
            $k = gedcom_report_classify([$rec->tag], $c, '');
            if ($k === 'lost' || $k === 'info') { $todo[] = [$col, (int) ($rec->lcPid ?? $rec->lcFid ?? $map[$rec->xref]), $pos, $c]; } // (identifiant en double dans le fichier : chacun garde les siennes)
        }
    }
    if (!$todo && !$recs) { return; }
    gedraw_table($pdo);
    $ins = $pdo->prepare('INSERT INTO gedcom_raw_extras(person_id, family_id, source_id, position, tag, lines, producer) VALUES(?,?,?,?,?,?,?)');
    $recId = [];
    foreach ($recs as $i => $rec) { $ins->execute([null, null, null, $i, $rec->tag, '', $producer]); $recId[$rec->xref] = (int) $pdo->lastInsertId(); }
    $ptr = static function (string $x) use ($maps, $recId): string {
        foreach (['I', 'F', 'S', 'M'] as $k) { if (isset($maps[$k][$x]) && $maps[$k][$x]) { return '@LCNDA:' . $k . (int) $maps[$k][$x] . '@'; } }
        return isset($recId[$x]) ? '@LCNDA:R' . $recId[$x] . '@' : '@LCNDA:?@';
    };
    $total = 0; $kept = 0; $tooBig = 0;
    $upd = $pdo->prepare('UPDATE gedcom_raw_extras SET lines=? WHERE id=?');
    foreach ($recs as $rec) {
        $out = []; gedraw_lines($rec, 0, $ptr, $out); $txt = implode("\n", $out);
        $out[0] = preg_replace('/^0 @[^@]+@ /', '0 ', $out[0]) ?? $out[0]; $txt = implode("\n", $out); // l'identifiant d'origine : remplacé à l'export
        if (strlen($txt) > GEDRAW_MAX_ONE || $total + strlen($txt) > GEDRAW_MAX_ALL) { $tooBig++; $pdo->prepare('DELETE FROM gedcom_raw_extras WHERE id=?')->execute([$recId[$rec->xref]]); continue; }
        $upd->execute([$txt, $recId[$rec->xref]]); $total += strlen($txt); $kept++;
    }
    foreach ($todo as [$col, $id, $pos, $node]) {
        $out = []; gedraw_lines($node, 0, $ptr, $out); $txt = implode("\n", $out);
        if (strlen($txt) > GEDRAW_MAX_ONE || $total + strlen($txt) > GEDRAW_MAX_ALL) { $tooBig++; continue; }
        $ins->execute([$col === 'person_id' ? $id : null, $col === 'family_id' ? $id : null, $col === 'source_id' ? $id : null, $pos, $node->tag, $txt, $producer]);
        $total += strlen($txt); $kept++;
    }
    $stats['vendor_raw'] = $kept;
    if ($tooBig) { $stats['vendor_raw_too_big'] = $tooBig; }
}

/** Export : tout ce qui est gardé, rangé par propriétaire ; null si rien (lecture seule) */
function gedraw_load(PDO $pdo): ?array
{
    if (!db_table_exists($pdo, 'gedcom_raw_extras')) { return null; }
    $by = ['person' => [], 'family' => [], 'source' => [], 'record' => []];
    $s = $pdo->query('SELECT id, person_id, family_id, source_id, lines FROM gedcom_raw_extras ORDER BY id');
    foreach ($s as $r) {
        if ((string) $r['lines'] === '') { continue; }
        if ($r['person_id'] !== null) { $by['person'][(int) $r['person_id']][] = (string) $r['lines']; }
        elseif ($r['family_id'] !== null) { $by['family'][(int) $r['family_id']][] = (string) $r['lines']; }
        elseif ($r['source_id'] !== null) { $by['source'][(int) $r['source_id']][] = (string) $r['lines']; }
        else { $by['record'][(int) $r['id']] = (string) $r['lines']; }
    }
    $s->closeCursor();
    return array_sum(array_map('count', $by)) ? $by : null;
}

/**
 * Réécrit une structure gardée à partir du niveau $base. $ok(kind, id) : la cible d'un renvoi est-elle dans le fichier ?
 * Un renvoi vers une cible absente : la ligne et ce qu'elle contient sont retirés (GEDCOM 7 : @VOID@). GEDCOM 7 n'a plus de CONC :
 * la suite est recollée à la ligne d'avant. Rend le nombre de lignes écrites.
 */
function gedraw_write($out, int $base, string $lines, callable $ok, string $version, ?string $xref = null): int
{
    $rows = [];
    foreach (explode("\n", $lines) as $raw) {
        if (!preg_match('/^(\d+)(?: (@[^@]+@))? ([A-Za-z0-9_]+)(?: (.*))?$/s', $raw, $m)) { continue; }
        $rows[] = [(int) $m[1], $m[3], $m[4] ?? ''];
    }
    // GEDCOM 7 : une balise de la norme 5.5.1 qu'il n'a plus (AFN, RFN…) n'y serait pas valable : seules les balises « _XXX » sont rendues
    if (!$rows || ($version === '7' && ($rows[0][1][0] ?? '') !== '_')) { return 0; }
    $n = 0; $skipBelow = null; $buf = null;
    $flush = static function () use (&$buf, $out, &$n): void { if ($buf !== null) { fwrite($out, $buf . "\n"); $n++; $buf = null; } };
    foreach ($rows as $i => [$rel, $tag, $val]) {
        if ($skipBelow !== null) { if ($rel > $skipBelow) { continue; } $skipBelow = null; }
        if (preg_match('/^@LCNDA:([A-Z?])(\d*)@$/', $val, $p)) {
            $target = $p[1] === '?' ? null : $ok($p[1], (int) $p[2]);
            if ($target === null) {
                if ($version === '7') { $val = '@VOID@'; }
                else { $skipBelow = $rel; continue; }
            } else { $val = $target; }
        }
        if ($version === '7' && $tag === 'CONC' && $buf !== null) { $buf .= $val; continue; }
        $flush();
        $lvl = $base + $rel;
        $buf = $lvl . ($i === 0 && $xref !== null ? ' ' . $xref : '') . ' ' . $tag . ($val !== '' ? ' ' . $val : '');
    }
    $flush();
    return $n;
}
