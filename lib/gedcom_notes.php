<?php
declare(strict_types=1);

/**
 * 📝 Les notes des autres logiciels, à l'import d'un GEDCOM : rien de perdu, rien d'illisible.
 *  1. gedcom_html_to_text() : beaucoup de logiciels écrivent leurs notes en HTML sans le dire (« <p>Il était <b>maçon</b></p> »,
 *     « n&eacute; ») ; on les remet en texte simple, avec leurs retours à la ligne, leurs listes et l'adresse de leurs liens ;
 *  2. gedcom_mend_cut_lines() : quelques vieux logiciels coupent une longue note à une espace et perdent cette espace
 *     (« une petite » / « 2 CONC auberge » → « une petiteauberge ») ; on la remet quand le fichier montre qu'il est écrit ainsi ;
 *  3. gedcom_loose_notes() : les notes accrochées ailleurs que sur une fiche ou un événement (au nom, à la filiation, à un
 *     dépôt d'archives, à une photo absente, à rien du tout) sont gardées, chacune avec un titre qui dit d'où elle vient.
 * Appelé par import_gedcom_into_db() (lib/gedcom.php). Essai : tests/test-gedcom-notes.js.
 */

/** Balises de mise en forme reconnues : tout autre « <…> » est du texte et reste (« né <1850 ? », « <illisible> »). */
const GEDCOM_HTML_TAGS = 'a|b|i|u|s|p|br|hr|em|strong|div|span|font|center|small|big|strike|del|ins|mark|sup|sub|tt|code|pre|nobr|blockquote|ul|ol|li|dl|dt|dd|table|thead|tbody|tfoot|tr|td|th|caption|h[1-6]|img|html|body|section|article|o:p';
/** Lettres et signes écrits en code : « &eacute; », « &nbsp; », « &#233; ». */
const GEDCOM_HTML_CODES = '/&(?:nbsp|amp|lt|gt|quot|apos|[a-zA-Z]{1,2}(?:acute|grave|circ|uml|cedil|tilde|ring|caron|slash|lig)|laquo|raquo|[lr][sd]quo|[sb]dquo|hellip|[nm]dash|middot|bull|deg|euro|copy|times|ordm|ordf|sect|#\d{2,6}|#[xX][0-9a-fA-F]{2,5});/';

function gedcom_has_html(string $t): bool
{
    if (str_contains($t, '<') && preg_match('#</?(?:' . GEDCOM_HTML_TAGS . ')(?:\s[^<>]*)?/?>#i', $t)) { return true; }
    return str_contains($t, '&') && (bool) preg_match(GEDCOM_HTML_CODES, $t);
}

function gedcom_html_to_text(string $text): string
{
    // deux passages au plus : quelques logiciels écrivent les balises elles-mêmes en code (« &lt;p&gt;Né à…&lt;/p&gt; »)
    for ($turn = 0; $turn < 2 && gedcom_has_html($text); $turn++) {
        $s = $text;
        $do = static function (string $re, string $by) use (&$s): void { $s = preg_replace($re, $by, $s) ?? $s; };
        $do('#<!--.*?-->#s', '');
        $do('#<(style|script|title)\b[^>]*>.*?</\1\s*>#is', '');
        // un lien garde son adresse : « la mairie (https://…) » ; une image, son texte et son adresse
        $s = preg_replace_callback('#<a\b[^>]*?\bhref\s*=\s*(?:"([^"]*)"|\'([^\']*)\'|([^\s>]+))[^>]*>(.*?)</a\s*>#is', static function (array $m): string {
            $url = trim($m[1] . $m[2] . $m[3]); $in = trim(preg_replace('#<[^<>]*>#', '', $m[4]) ?? $m[4]);
            if (!preg_match('#^(?:https?://|mailto:)#i', $url)) { return $m[4]; }
            $bare = preg_replace('#^mailto:#i', '', $url);
            return $in === '' || $in === $url || $in === $bare ? $bare : $m[4] . ' (' . $bare . ')';
        }, $s) ?? $s;
        $s = preg_replace_callback('#<img\b[^>]*>#i', static function (array $m): string {
            $of = static fn(string $k): string => preg_match('#\b' . $k . '\s*=\s*(?:"([^"]*)"|\'([^\']*)\'|([^\s>]+))#i', $m[0], $x) ? trim(($x[1] ?? '') . ($x[2] ?? '') . ($x[3] ?? '')) : '';
            $src = preg_match('#^https?://#i', $of('src')) ? $of('src') : '';
            return trim($of('alt') . ($src !== '' ? ' (' . $src . ')' : ''));
        }, $s) ?? $s;
        $do('#<br\b[^>]*>[ \t]*\n?#i', "\n");
        $do('#<hr\b[^>]*>#i', "\n———\n");
        $do('#</t[dh]\s*>\s*(?=<t[dh]\b)#i', ' · ');                       // les cases d'un tableau, sur une ligne
        $do('#<li\b[^>]*>\s*#i', "\n• ");
        $do('#</(?:p|div|h[1-6]|tr|ul|ol|dl|dt|dd|blockquote|table|section|article)\s*>[ \t]*\n?#i', "\n");
        $do('#(?<=[^\s])<(?:p|div|h[1-6]|table|ul|ol|blockquote)\b[^>]*>#i', "\n"); // un bloc qui s'ouvre au milieu d'une ligne
        $do('#</?(?:' . GEDCOM_HTML_TAGS . ')(?:\s[^<>]*)?/?>#i', '');
        $s = html_entity_decode(str_ireplace('&nbsp;', ' ', $s), ENT_QUOTES | ENT_HTML5, 'UTF-8');
        $do('/[ \t]+$/m', '');
        $do("/\n{3,}/", "\n\n");
        $text = trim($s, "\n\r\t ");
    }
    return $text;
}

/**
 * Remet l'espace perdue quand le logiciel coupe ses longues lignes ENTRE deux mots au lieu de couper DANS un mot.
 * Le fichier entier sert de preuve : une minuscule suivie d'une majuscule, une virgule collée à une lettre n'arrivent presque
 * jamais dans un fichier bien coupé. Sans deux preuves de ce genre, on ne touche à rien.
 * Renvoie le nombre de lignes réparées (les nœuds « CONC » sont corrigés sur place).
 */
function gedcom_mend_cut_lines(array $records, string $producer): int
{
    if ($producer === 'lcnda') { return 0; }
    $texts = ['NOTE' => 1, 'SNOTE' => 1, 'TEXT' => 1, '_NOTE' => 1];
    $joins = []; $kept = 0; $strong = 0; $words = [];
    $walk = static function (array $nodes) use (&$walk, &$joins, &$kept, &$strong, $texts): void {
        foreach ($nodes as $n) {
            if (isset($texts[$n->tag]) && !str_starts_with(ltrim($n->value), '{\\rtf')) {
                $left = $n->value;
                foreach ($n->children as $c) {
                    if ($c->tag === 'CONC' && $left !== '' && $c->value !== '' && (str_contains($left, ' ') || str_contains($c->value, ' '))) {
                        if (ctype_space($left[-1]) || ctype_space($c->value[0])) { $kept++; }
                        elseif (preg_match('/(\S+)$/u', $left, $l) && preg_match('/^(\S+)/u', $c->value, $r) && !preg_match('#://|www\.|@|<[^>]*$|&\w*$|\\\\#', $l[1])) {
                            // preuve : « maçon|Jean », « église,|où » ; « en|1850 », « 1850|il » se réparent aussi, mais ne prouvent rien seuls
                            $cut = mb_substr($l[1], -1) . '|' . mb_substr($r[1], 0, 2);
                            $proof = (bool) preg_match('/\p{Ll}\|\p{Lu}\p{Ll}|[,;:.!?)»]\|[\p{L}(«]/u', $cut);
                            $sure = $proof || preg_match('/\p{L}\|\d|\d\|\p{L}{2}/u', $cut);
                            $strong += (int) $proof;
                            $joins[] = [$c, mb_strtolower(trim($l[1], '.,;:!?()«»"\'’')), mb_strtolower(trim($r[1], '.,;:!?()«»"\'’')), $sure];
                        }
                    }
                    if ($c->tag === 'CONC' || $c->tag === 'CONT') { $left = $c->value; }
                }
            }
            if ($n->children) { $walk($n->children); }
        }
    };
    $walk($records);
    // Family Tree Maker (ancien) et Family Origins sont connus pour ce défaut : une seule preuve suffit
    $known = $producer === 'ftm' || preg_match('/^family ?origins/i', $producer);
    // (dans un gros fichier bien coupé, « 12|ème » ou « Mac|Donald » arrivent par hasard, moins d'une fois sur cent)
    if (!$joins || $strong < ($known ? 1 : max(2, (int) ceil(count($joins) * 0.02)))) { return 0; }
    // les mots du fichier, écrits entiers ailleurs que sur une coupure
    $read = static function (array $nodes) use (&$read, &$words, $texts): void {
        foreach ($nodes as $n) {
            if (isset($texts[$n->tag]) || $n->tag === 'CONT' || $n->tag === 'CONC') {
                $list = preg_split('/[^\p{L}\p{N}]+/u', $n->value, -1, PREG_SPLIT_NO_EMPTY) ?: [];
                if (count($words) < 300000) { foreach (array_slice($list, 1, -1) as $w) { $words[mb_strtolower($w)] = true; } }
            }
            if ($n->children) { $read($n->children); }
        }
    };
    $read($records);
    $glued = 0;
    foreach ($joins as &$j) { $j[4] = !$j[3] && isset($words[$j[1] . $j[2]]); $glued += (int) $j[4]; } unset($j);
    // tout le fichier est écrit ainsi : chaque coupure est une espace ; sinon seulement les coupures dont on est sûr
    $all = $kept === 0 && $glued * 4 <= $strong;
    $n = 0;
    foreach ($joins as [$c, $l, $r, $sure, $one]) {
        if ($one || (!$all && !$sure && !(isset($words[$l]) && isset($words[$r])))) { continue; }
        $c->value = ' ' . $c->value; $n++;
    }
    return $n;
}

/**
 * Les notes que l'import n'accroche à aucune fiche ni à aucun événement. $add(sorte, id, titre, texte) écrit la note ;
 * « gedcom » (sans personne) = une note du fichier entier, à lire dans Listes › Notes.
 */
function gedcom_loose_notes(array $records, array $personMap, callable $noteText, callable $textOf, callable $noteParts, callable $add): void
{
    $cited = [];
    $see = static function (array $nodes) use (&$see, &$cited): void {
        foreach ($nodes as $n) {
            if ($n->tag === 'NOTE' && $n->level > 0 && preg_match('/^\s*@([^@]+)@\s*$/', $n->value, $m)) { $cited[$m[1]] = true; }
            if ($n->children) { $see($n->children); }
        }
    };
    $see($records);
    $notes = static fn(stdClass $n): string => trim(implode("\n\n", array_filter(array_map($noteText, gedimport_children($n, 'NOTE')))));
    foreach ($records as $rec) {
        if ($rec->tag === 'INDI') {
            $pid = $rec->lcPid ?? ($personMap[$rec->xref] ?? null);
            if (!$pid) { continue; }
            $named = false;
            foreach ($rec->children as $c) {
                $title = match ($c->tag) { 'NAME' => $named ? '' : i18n_t('À propos de son nom'), 'FAMC' => i18n_t('À propos de sa filiation'), 'FAMS' => i18n_t('À propos de son couple'), 'REFN' => i18n_t('À propos de son numéro'), default => '' };
                if ($c->tag === 'NAME') { $named = true; }
                if ($title !== '' && ($t = $notes($c)) !== '') { $add('person', (int) $pid, $title, $t); }
                elseif (preg_match('/^_NOTES?$/', $c->tag) && ($t = $noteText($c)) !== '') { $add('person', (int) $pid, '', $t); }
            }
        } elseif ($rec->tag === 'FAM') {
            foreach (gedimport_children($rec, 'CHIL') as $c) { if (($pid = $personMap[trim($c->value, '@ ')] ?? null) && ($t = $notes($c)) !== '') { $add('person', (int) $pid, i18n_t('À propos de sa filiation'), $t); } }
        } elseif ($rec->tag === 'HEAD') {
            if (($t = $notes($rec)) !== '') { $add('gedcom', 0, i18n_t('Note de tout le fichier'), $t); }
        } elseif ($rec->tag === 'REPO') {
            if (($t = $notes($rec)) !== '') { $add('gedcom', 0, trim(i18n_t('Dépôt d’archives') . ' : ' . (($n = gedimport_child($rec, 'NAME')) ? $textOf($n) : ''), ' :'), $t); }
        } elseif (($rec->tag === 'NOTE' || $rec->tag === 'SNOTE') && $rec->xref && !isset($cited[$rec->xref])) {
            [$title, $t] = $noteParts($rec);
            if ($t !== '' || $title !== '') { $add('gedcom', 0, $title !== '' ? $title : i18n_t('Note reliée à personne dans le fichier'), $t); }
        }
    }
}

// ─── 🧹 Les textes déjà dans la base, importés avec leurs balises avant cette version ─────────────────────────────────

/** Où un import a pu écrire un texte : table → colonne. */
const GEDCOM_TEXT_FIELDS = ['notes' => 'body', 'events' => 'description', 'sources' => 'text', 'places' => 'description', 'media' => 'description', 'source_links' => 'note', 'person_relations' => 'note'];

/** Les textes qui montrent des balises : [[table, id, texte], …]. Une fiche verrouillée n'est pas touchée. */
function gedcom_tagged_texts(PDO $pdo, int $max = 20000): array
{
    $out = [];
    foreach (GEDCOM_TEXT_FIELDS as $t => $c) {
        if (!db_table_exists($pdo, $t)) { continue; }
        $free = match ($t) {
            'notes' => " AND NOT (entity_type='person' AND entity_id IN (SELECT id FROM persons WHERE COALESCE(is_locked,0)=1))",
            'events' => ' AND COALESCE(person_id,0) NOT IN (SELECT id FROM persons WHERE COALESCE(is_locked,0)=1)',
            default => '',
        };
        try { $rows = $pdo->query("SELECT id, $c AS x FROM $t WHERE ($c LIKE '%<%>%' OR $c LIKE '%&%;%')$free LIMIT $max"); } catch (Throwable) { continue; }
        while ($r = $rows->fetch(PDO::FETCH_ASSOC)) { if (gedcom_has_html((string) $r['x'])) { $out[] = [$t, (int) $r['id'], (string) $r['x']]; if (count($out) >= $max) { $rows->closeCursor(); return $out; } } }
    }
    return $out;
}

/** Les remet en texte simple. Renvoie ce qu'il faut pour revenir en arrière : [[table, id, avant, après], …]. */
function gedcom_clean_texts(PDO $pdo): array
{
    $done = []; $set = [];
    foreach (gedcom_tagged_texts($pdo) as [$t, $id, $before]) {
        $after = gedcom_html_to_text($before);
        if ($after === $before || ($after === '' && $t === 'notes')) { continue; }
        ($set[$t] ??= $pdo->prepare("UPDATE $t SET " . GEDCOM_TEXT_FIELDS[$t] . '=? WHERE id=?'))->execute([$after, $id]);
        $done[] = [$t, $id, $before, $after];
    }
    return ['done' => $done, 'count' => count($done)];
}

/** ↶ : chaque texte reprend sa forme d'avant, sauf s'il a été changé depuis (il reste alors tel que tu l'as écrit). */
function gedcom_clean_undo(PDO $pdo, array $done): array
{
    $back = 0;
    foreach (array_slice($done, 0, 20000) as $d) {
        if (!is_array($d) || count($d) < 4 || !isset(GEDCOM_TEXT_FIELDS[(string) $d[0]])) { continue; }
        $t = (string) $d[0]; $c = GEDCOM_TEXT_FIELDS[$t];
        $u = $pdo->prepare("UPDATE $t SET $c=? WHERE id=? AND $c=?"); $u->execute([(string) $d[2], (int) $d[1], (string) $d[3]]); $back += $u->rowCount();
    }
    return ['back' => $back, 'left' => count($done) - $back];
}
