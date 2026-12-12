<?php
declare(strict_types=1);

/*
 * 🧩 Champs des blocs, lot I (champs-plus-6) — le pendant de assets/js/heritage-champs-plus-i.js. Sans doublon : aucune sorte neuve.
 *   auto       calc en plus (CUSTOM_AUTO_CALCS de lib/heritage_more.php), calculés dans la page avec les lectures qui existaient déjà :
 *              anccompl (🧩 complétude de l'ascendance : GET diagram_plus&what=completeness, lib/diagram_plus.php), descgen (🌱 descendants
 *              par génération, des nombres seulement : GET lineage, lib/research.php), orphans, widow, yearfam, household (d'après la fiche :
 *              enfants, conjoints, unions, famille proche, recensements et domiciles) ;
 *              réglages gens (anccompl, descgen : 2 à 15 générations), year (yearfam, household : 1000 à 2100 ; vide = la 1re date du bloc),
 *              quarters (tree3 : 4 générations, les 8 quartiers)
 *   date       réglages feast (🎉 une fête → la vraie date) et roman (🔢 chiffres romains) ; la mention écrite telle quelle : data._said
 *   time       réglage oldTime (🔔 « 3 heures de relevée », « à l'Angélus ») ; la valeur reste « HH:MM », la tournure : data._said
 *   number     réglage roman (🔢 « XIV » compris à la saisie, montré « XIV (14) »)
 *   media, mediapick  réglage clip (✂ extrait début / fin d'un son ou d'une vidéo) : data._clips = {clé: {s, e}} en secondes
 * Les tout faits (nourrice, captivité, accident du travail, mandat local, coupure de presse, testament) sont des groupes : rien ici.
 * Essais : tests/test-champs-plus-i.js
 */

const CPI_GENS_CALCS = ['anccompl', 'descgen'];
const CPI_YEAR_CALCS = ['yearfam', 'household'];

/* ═════════ réglages (rangés seulement s'ils servent) ═════════ */
champs_plus_settings('auto', static function (array $f): array {
    $calc = (string) ($f['calc'] ?? ''); $out = [];
    if (in_array($calc, CPI_GENS_CALCS, true) && is_numeric($f['gens'] ?? null) && (int) $f['gens'] >= 2) { $out['gens'] = min($calc === 'descgen' ? 10 : 15, (int) $f['gens']); }
    if (in_array($calc, CPI_YEAR_CALCS, true) && is_numeric($f['year'] ?? null) && (int) $f['year'] >= 1000 && (int) $f['year'] <= 2100) { $out['year'] = (int) $f['year']; }
    if ($calc === 'tree3' && !empty($f['quarters'])) { $out['quarters'] = true; }
    return $out;
});
champs_plus_settings('date', static fn(array $f): array => array_filter(['feast' => !empty($f['feast']), 'roman' => !empty($f['roman'])]));
champs_plus_settings('number', static fn(array $f): array => !empty($f['roman']) ? ['roman' => true] : []);
champs_plus_settings('time', static fn(array $f): array => !empty($f['oldTime']) ? ['oldTime' => true] : []);
champs_plus_settings('media', static fn(array $f): array => !empty($f['clip']) ? ['clip' => true] : []);
champs_plus_settings('mediapick', static fn(array $f): array => !empty($f['clip']) ? ['clip' => true] : []);

/**
 * À l'enregistrement d'une ligne de bloc (save_custom_block_entry) : ce qui est écrit tel quel (_said : la fête, les chiffres romains,
 * la tournure ancienne de l'heure) et les extraits des médias (_clips), gardés seulement pour les champs réglés pour ça.
 */
function cpi_entry_keep(array $fields, array $in, array &$clean): void
{
    unset($clean['_said'], $clean['_clips']);
    $said = []; $clips = [];
    $inSaid = is_array($in['_said'] ?? null) ? $in['_said'] : []; $inClips = is_array($in['_clips'] ?? null) ? $in['_clips'] : [];
    foreach ($fields as $f) {
        $k = (string) ($f['key'] ?? ''); $t = (string) ($f['type'] ?? ''); if ($k === '') { continue; }
        if ((($t === 'date' && (!empty($f['feast']) || !empty($f['roman']))) || ($t === 'time' && !empty($f['oldTime']))) && isset($inSaid[$k])) {
            $s = champs_plus_txt($inSaid[$k], 120); if ($s !== '') { $said[$k] = $s; }
        }
        if (in_array($t, ['media', 'mediapick'], true) && !empty($f['clip']) && is_array($inClips[$k] ?? null)) {
            $s = (int) max(0, min(86400, champs_plus_num($inClips[$k]['s'] ?? 0) ?? 0)); $e = (int) max(0, min(86400, champs_plus_num($inClips[$k]['e'] ?? 0) ?? 0));
            if (($s > 0 || $e > 0) && ($e === 0 || $e > $s)) { $clips[$k] = ['s' => $s, 'e' => $e]; }
        }
    }
    if ($said) { $clean['_said'] = $said; }
    if ($clips) { $clean['_clips'] = $clips; }
}
