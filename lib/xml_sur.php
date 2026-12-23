<?php
declare(strict_types=1);

/**
 * 🛡 Un fichier XML reçu, contrôlé avant d'être lu (Gramps, GEDCOM-X, KML, Zotero, EndNote, réponses de services).
 * Les lecteurs refusent les déclarations DOCTYPE et ENTITY en les cherchant dans le texte : cela n'a de sens que si le texte
 * se lit octet par octet comme de l'ASCII. Même règle que le lecteur ALTO / PAGE XML (lib/transcription_v4b.php).
 */

/** UTF-8, ASCII, Latin-1, Windows-125x… : oui ; UTF-16, UTF-32, UTF-7 ou un encodage inconnu : non. */
function xml_encoding_plain(string $xml): bool
{
    if (str_starts_with($xml, "\xEF\xBB\xBF")) { $xml = substr($xml, 3); }
    if (str_contains($xml, "\0") || str_starts_with($xml, "\xFE\xFF") || str_starts_with($xml, "\xFF\xFE")) { return false; }
    return !preg_match('/^\s*<\?xml[^>]*?\bencoding\s*=\s*["\']([^"\']*)["\']/i', $xml, $m)
        || (bool) preg_match('/^(utf-?8|(us-)?ascii|iso-?8859-\d{1,2}|latin-?\d|(windows-|cp)125\d|macintosh|koi8-[ru])$/i', trim($m[1]));
}

const XML_ENCODING_REFUSED = 'Ce fichier XML n’est pas enregistré en UTF-8 : il est refusé par prudence. Exporte-le de nouveau en UTF-8.';
