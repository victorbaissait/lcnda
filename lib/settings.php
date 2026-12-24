<?php
declare(strict_types=1);

/**
 * Réglages de l'interface rangés dans la base (table app_settings, structure n°4) : ordre des menus, apparence,
 * tableau de bord, archives enregistrées, liens externes… (clés « genealogie-* » que l'interface garde aussi dans
 * le navigateur). Ils suivent ainsi la sauvegarde complète et un autre ordinateur.
 * index.php les injecte dans la page (window.LCNDA_SETTINGS) ; le début d'assets/js/app.js les applique et renvoie
 * chaque changement par api.php?action=save_settings.
 */

// Propres à cet ordinateur : jamais rangés dans la base (verrou d'une sauvegarde en cours, état de navigation).
// genealogie-artist-keys : jetons personnels (Discogs, TMDb) de cet ordinateur, jamais dans la base (ni dans une sauvegarde).
// genealogie-lot9-cles : les clés Europeana et xeno-canto de « Sons et enfance », pareil (elles passent maintenant dans 🔑 Mes clés, chiffrées : lib/mes_cles.php).
const APP_SETTINGS_LOCAL_ONLY = ['genealogie-person-folders-open', 'genealogie-ranger-trouve', 'genealogie-auto-backup-lock', 'genealogie-baissait-ui-v2', 'genealogie-last-route', 'genealogie-artist-keys', 'genealogie-lot9-cles', 'genealogie-jeux-palmares', 'genealogie-jeux-points', 'genealogie-jeux-plateau-records']; // 🏆 le palmarès des joueurs (heritage-idees36-c2.js), le tableau des points (app-jeu-trad-points.js) et les records des jeux (app-jeu-plateau.js) : sur cet ordinateur seulement

/** Réglages de l'interface : des clés « genealogie-… », valeur texte (JSON) de 2 Mo au plus ; et les réglages de chaque liste
 *  (tri, Liste | Fiches, filtres, colonnes : « lcnda-sort|view|listbar:… », « lcnda-ld:… », la même règle que LIST_KEY dans app.js). */
function app_setting_key_allowed(string $key): bool
{
    if (preg_match('/^lcnda-(sort|view|listbar):[A-Za-z0-9_:.-]{1,120}$|^lcnda-ld:[A-Za-z0-9_.-]{1,80}$/', $key)) { return true; }
    return (bool) preg_match('/^genealogie-[a-z0-9-]{1,80}$/', $key) && !in_array($key, APP_SETTINGS_LOCAL_ONLY, true);
}

function save_app_settings(PDO $pdo, array $data): never
{
    $set = is_array($data['set'] ?? null) ? $data['set'] : [];
    $remove = is_array($data['remove'] ?? null) ? $data['remove'] : [];
    $upsert = $pdo->prepare('INSERT INTO app_settings(key,value,updated_at) VALUES(?,?,CURRENT_TIMESTAMP) ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=CURRENT_TIMESTAMP');
    $delete = $pdo->prepare('DELETE FROM app_settings WHERE key=?');
    $saved = 0;
    $big = [];
    $pdo->beginTransaction();
    foreach ($set as $key => $value) {
        $key = (string) $key;
        if (!app_setting_key_allowed($key) || !is_string($value)) { continue; }
        if (strlen($value) > 2 * 1024 * 1024) { $big[] = $key; continue; } // dit à l’écran : ce réglage reste dans ce navigateur seulement
        if ($key === 'genealogie-fonds-perso' && function_exists('fonds_perso_clean_value')) { $value = fonds_perso_clean_value($value) ?? '[]'; } // 🧩 ✏️ Mes fonds : SVG assaini (lib/fonds_perso.php)
        if ($key === 'genealogie-fonds-onglets' && function_exists('fonds_onglets_clean_value')) { $value = fonds_onglets_clean_value($value) ?? '{}'; } // 📑 Fonds par onglet (lib/fonds_perso.php)
        if ($key === 'genealogie-topbar-infos') { $value = topbar_infos_clean_value($value) ?? '{}'; } // 🕘 infos de la barre du haut : seulement les clés et valeurs connues
        if ($key === 'genealogie-diagrammes-affichage') { $value = diagrammes_affichage_clean_value($value) ?? '{}'; } // 🌗 🖱 diagrammes : thème, export, survol (clés et valeurs connues)
        if ($key === 'genealogie-diagrammes-styles-sortes') { $value = diagrammes_styles_sortes_clean_value($value) ?? '{}'; } // 🎨 diagrammes : le style de départ de chaque sorte
        $upsert->execute([$key, $value]);
        $saved++;
    }
    foreach ($remove as $key) {
        if (is_string($key) && app_setting_key_allowed($key)) { $delete->execute([$key]); $saved++; }
    }
    // 🔑 des clés copiées ici par une ancienne version (avant qu’elles soient « propres à cet ordinateur ») : effacées, à chaque envoi (sans effet si rien)
    $pdo->exec("DELETE FROM app_settings WHERE key IN ('genealogie-artist-keys', 'genealogie-lot9-cles')");
    $pdo->commit();
    json_response(['ok' => true, 'saved' => $saved] + ($big ? ['too_big' => $big] : []));
}

/**
 * 🕘 Les infos de la barre du haut (« genealogie-topbar-infos », assets/js/app-barre-infos.js) : seulement les clés connues,
 * chacune avec une valeur permise (même règle que clean() du fichier JS) ; le reste est jeté. null : ce n’est pas un objet JSON.
 */
function topbar_infos_clean_value(string $value): ?string
{
    $d = json_decode($value, true);
    if (!is_array($d) || ($d !== [] && array_is_list($d))) { return null; }
    $items = ['pers', 'anim', 'heure', 'date', 'gen', 'jour'];
    $enum = ['lay' => ['each', 'two', 'one'], 'h' => ['24', '12'], 'dfmt' => ['short', 'long', 'num', 'nd'], 'size' => ['', 'small', 'big'],
        'place' => ['end', 'start', 'title', 'list'], 'fs' => ['keep', 'time', 'hide'], 'corner' => ['tr', 'tl', 'br', 'bl'], 'click' => ['none', 'clocks', 'agenda']];
    $out = [];
    foreach (['on', 'order'] as $k) {
        if (isset($d[$k]) && is_array($d[$k])) {
            $out[$k] = array_values(array_unique(array_filter($d[$k], static fn($x): bool => is_string($x) && in_array($x, $items, true))));
        }
    }
    foreach ($enum as $k => $ok) {
        if (isset($d[$k]) && (is_string($d[$k]) || is_int($d[$k])) && in_array((string) $d[$k], $ok, true)) { $out[$k] = (string) $d[$k]; }
    }
    foreach (['sec', 'dot', 'box'] as $k) {
        if (isset($d[$k]) && is_bool($d[$k])) { $out[$k] = $d[$k]; }
    }
    if (isset($d['color']) && is_string($d['color']) && preg_match('/^(#[0-9a-fA-F]{6})?$/D', $d['color'])) { $out['color'] = strtolower($d['color']); }
    return json_encode($out ?: new stdClass(), JSON_UNESCAPED_SLASHES) ?: null;
}

/**
 * 🌗 🖱 Les diagrammes (« genealogie-diagrammes-affichage », assets/js/heritage-diagram-theme-survol.js) : le thème (auto, light, dark),
 * l’export (light, screen) et le survol (pct, people, click, vivants : vrai ou faux) ; le reste est jeté (même règle que clean() du fichier JS).
 */
function diagrammes_affichage_clean_value(string $value): ?string
{
    $d = json_decode($value, true);
    if (!is_array($d) || ($d !== [] && array_is_list($d))) { return null; }
    $out = [];
    foreach (['theme' => ['auto', 'light', 'dark'], 'exp' => ['light', 'screen']] as $k => $ok) {
        if (isset($d[$k]) && is_string($d[$k]) && in_array($d[$k], $ok, true)) { $out[$k] = $d[$k]; }
    }
    foreach (['pct', 'people', 'click', 'vivants'] as $k) { // vivants : « Montrer aussi les vivants (seulement chez toi) » (écouté pour le propriétaire seulement : lib/diagram_bulle.php)
        if (isset($d[$k]) && is_bool($d[$k])) { $out[$k] = $d[$k]; }
    }
    return json_encode($out ?: new stdClass(), JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) ?: null;
}

/**
 * 🎨 Le style de départ de chaque sorte de diagramme (« genealogie-diagrammes-styles-sortes ») : seulement les cinq sortes connues
 * (bars, parts, maps, trees, lines) ; chacune le nom court d’un style (« sobre », « mine:Mon style ») ou un style à soi {name, v}
 * dont les valeurs sont des textes courts, des nombres ou des listes de couleurs (le fichier JS les relit avec cleanStyle).
 */
function diagrammes_styles_sortes_clean_value(string $value): ?string
{
    $d = json_decode($value, true);
    if (!is_array($d) || ($d !== [] && array_is_list($d))) { return null; }
    $scalar = static function ($x, int $depth = 0) use (&$scalar) {
        if (is_bool($x) || is_int($x) || is_float($x)) { return $x; }
        if (is_string($x)) { return mb_substr(str_replace(['<', '>'], '', $x), 0, 200); }
        if (is_array($x) && $depth < 4) {
            $o = [];
            foreach (array_slice($x, 0, 60, true) as $k => $v) { $c = $scalar($v, $depth + 1); if ($c !== null && (is_int($k) || preg_match('/^[A-Za-z0-9_]{1,40}$/', (string) $k))) { $o[$k] = $c; } }
            return $o;
        }
        return null;
    };
    $out = [];
    foreach (['bars', 'parts', 'maps', 'trees', 'lines'] as $f) {
        $x = $d[$f] ?? null;
        if (is_string($x) && $x !== '' && mb_strlen($x) <= 80 && !preg_match('/[<>"]/', $x)) { $out[$f] = $x; }
        elseif (is_array($x) && !array_is_list($x) && is_array($x['v'] ?? null)) {
            $out[$f] = ['name' => mb_substr(str_replace(['<', '>'], '', (string) ($x['name'] ?? '')), 0, 60), 'v' => $scalar($x['v']) ?: new stdClass()];
        }
    }
    $json = json_encode($out ?: new stdClass(), JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    return $json !== false && strlen($json) <= 200000 ? $json : null;
}

/** Pour index.php : les réglages de la base, injectés dans la page avant le démarrage de l'interface. */
function app_settings_for_page(): ?array
{
    try {
        $out = [];
        foreach (db()->query('SELECT key, value FROM app_settings') as $row) {
            if (app_setting_key_allowed((string) $row['key'])) { $out[(string) $row['key']] = (string) $row['value']; }
        }
        $sheets = array_filter(array_keys($out), static fn(string $k): bool => (bool) preg_match('/^genealogie-bloc-parcelles-\d+$/', $k));
        if ($sheets && app_settings_viewer_is_guest()) { // 🗺 les noms de cartes écrits pour la fiche d'une personne vivante ou confidentielle : pas pour un invité
            require_once __DIR__ . '/cadastre.php'; $hidden = cadastre_hidden_people(db());
            foreach ($sheets as $k) { if (isset($hidden[(int) substr($k, 26)])) { unset($out[$k]); } }
        }
        if (isset($out['genealogie-media-alt']) && app_settings_viewer_is_guest()) { $out['genealogie-media-alt'] = app_settings_media_alt_for_guest(db(), $out['genealogie-media-alt']); }
        return $out;
    } catch (Throwable) {
        return null;
    }
}

/** ♿ 👀 Consultation (kiosque) ou appareil invité du réseau : la page ne reçoit pas tout ce que voit le propriétaire */
function app_settings_viewer_is_guest(): bool
{
    return (function_exists('kiosk_state') && !empty(kiosk_state()['on'])) || (function_exists('lan_device') && lan_device() !== null);
}

/**
 * ♿ Les descriptions des médias écrites pour les lecteurs d'écran (« genealogie-media-alt », {n° du média: texte}) montrées à un invité :
 * jamais celle d'un média confidentiel ou d'une image masquée (lib/visibilite.php), ni d'un média joint à une fiche confidentielle,
 * à un événement confidentiel, ou (réglage « Masquer les personnes vivantes et confidentielles ») à une personne vivante ou à ses
 * événements. Lecture seule : rien n'est écrit. En cas de doute (erreur), rien ne part.
 */
function app_settings_media_alt_for_guest(PDO $pdo, string $json): string
{
    $map = json_decode($json, true);
    if (!is_array($map) || !$map) { return '{}'; }
    try {
        $hidden = [];
        $has = static fn(string $t): bool => (bool) $pdo->query("SELECT 1 FROM sqlite_master WHERE type IN ('table','view') AND name=" . $pdo->quote($t))->fetchColumn();
        if ($has('element_visibility')) {
            foreach ($pdo->query("SELECT entity_id FROM element_visibility WHERE entity_type='media' AND (confidential=1 OR masked=1)")->fetchAll(PDO::FETCH_COLUMN) as $id) { $hidden[(int) $id] = true; }
        }
        $guestsHide = function_exists('vis_guests_hide') && vis_guests_hide($pdo);
        $personHidden = $guestsHide && function_exists('vis_guest_hidden_sql') ? vis_guest_hidden_sql($pdo, 'p') : 'COALESCE(p.is_private,0)=1';
        $sql = "SELECT ml.media_id FROM media_links ml JOIN persons p ON p.id=ml.entity_id WHERE ml.entity_type='person' AND $personHidden
            UNION SELECT ml.media_id FROM media_links ml JOIN events e ON e.id=ml.entity_id WHERE ml.entity_type='event' AND (COALESCE(e.is_private,0)=1
                OR e.person_id IN (SELECT p.id FROM persons p WHERE $personHidden))";
        foreach ($pdo->query($sql)->fetchAll(PDO::FETCH_COLUMN) as $id) { $hidden[(int) $id] = true; }
        $out = [];
        foreach ($map as $id => $text) { if (!isset($hidden[(int) $id]) && is_string($text)) { $out[(string) (int) $id] = $text; } }
        return $out ? (string) json_encode($out, JSON_UNESCAPED_UNICODE) : '{}';
    } catch (Throwable $_) {
        return '{}';
    }
}
