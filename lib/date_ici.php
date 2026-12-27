<?php
declare(strict_types=1);
/* « Aujourd'hui » à l'heure de l'ordinateur.
 *
 * Le serveur compte en temps universel : c'est ce qu'il faut pour les heures enregistrées (created_at, CURRENT_TIMESTAMP,
 * que l'écran remet à l'heure locale) et pour additionner des jours sans se tromper au changement d'heure.
 * Mais « aujourd'hui », « cette année », « dans 5 jours », ou une heure écrite pour être lue, se disent à l'heure de la
 * personne. Sans cela « aujourd'hui » reste hier jusqu'à 1 h du matin en France (2 h l'été) et devient demain dès 19 h au Québec.
 *
 *   date_ici('Y-m-d')                          le jour d'ici
 *   date_ici('Y-m-d', strtotime('+7 days'))    dans 7 jours, d'ici
 *   jour_ici()                                 le même jour, prêt pour ->modify('+1 day')
 *   date('Y-m-d', strtotime($jour . ' +3 days'))   reste tel quel : on part d'un jour écrit, pas de l'horloge
 *
 * Le fuseau vient d'Electron (LCNDA_FUSEAU, electron/php-server.js) ; sans lui, celui de PHP. Essai : tests/test-jour-ici.js
 */
function fuseau_ici(): DateTimeZone
{
    static $zone = null;
    if ($zone === null) {
        foreach ([(string) getenv('LCNDA_FUSEAU'), date_default_timezone_get(), 'UTC'] as $nom) {
            if ($nom === '') { continue; }
            try { $zone = new DateTimeZone($nom); break; } catch (Throwable $_) { /* nom inconnu de ce PHP : le suivant */ }
        }
    }
    return $zone;
}

function date_ici(string $format, ?int $quand = null): string
{
    static $vus = [], $seconde = 0; // une liste de 50 000 personnes demande 50 000 fois « cette année »
    $maintenant = time();
    if ($quand === null) {
        if ($seconde !== $maintenant) { $vus = []; $seconde = $maintenant; }
        if (isset($vus[$format])) { return $vus[$format]; }
    }
    $texte = (new DateTimeImmutable('@' . ($quand ?? $maintenant)))->setTimezone(fuseau_ici())->format($format);
    if ($quand === null) { $vus[$format] = $texte; }
    return $texte;
}

/**
 * Une heure enregistrée (« 2026-12-26 22:43:10 », temps universel) écrite pour être lue : la même à l'heure de l'ordinateur.
 * Un jour seul, ou une heure tapée à la main (sans secondes), reste comme il est écrit. À l'écran : LCNDA_I18N.heureIci / jourIci.
 */
function heure_note(?string $note, int $long = 16): string
{
    $note = (string) $note;
    if (preg_match('/^\d{4}-\d\d-\d\d[ T]\d\d:\d\d:\d\d/', $note)) {
        $quand = strtotime(preg_match('/(Z|[+-]\d\d:?\d\d)$/', $note) ? $note : $note . ' UTC');
        if ($quand !== false) { $note = date_ici('Y-m-d H:i:s', $quand); }
    }
    return substr($note, 0, $long);
}

function jour_note(?string $note): string
{
    return heure_note($note, 10);
}

/** Le jour d'ici, à minuit (à la place de new DateTimeImmutable('today')) : on peut lui ajouter des jours. */
function jour_ici(): DateTimeImmutable
{
    return new DateTimeImmutable(date_ici('Y-m-d'));
}
