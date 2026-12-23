<?php
/** Pour tests/test-audit-10.js : chaque téléchargement de l'app, entier puis coupé en route. php (faux réseau) coupe.php <racine de l'app> → JSON */
$R = $argv[1]; require $R . '/lib/bootstrap.php';
foreach (['collections', 'commune_culture', 'commune_plus', 'lot9_sons_enfance', 'lot9_monde_coutumes', 'donnees_ouvertes_plus', 'telech_d', 'especes_animales', 'lot10_voir_village', 'telech_a', 'podcasts', 'connexions', 'recueil_iiif', 'carte_donnees'] as $f) { require_once "$R/lib/$f.php"; }
$scene = static fn(int $errno) => file_put_contents(getenv('FAUX_RESEAU') . '/scene.json', json_encode(['mode' => 'ok', 'rules' => [['match' => 'http', 'body' => "nom;prénom\nMAZAUD;Jean\nLACO", 'errno' => $errno, 'type' => 'text/csv']]]));
$get = [
    'commune' => fn() => cplus_http('image.jpg', 'https://upload.wikimedia.org/x.jpg', null, 15000000, 'image/*'),
    'sons' => fn() => l9a_http('x', 'https://api.europeana.eu/thumbnail/v3/400/x', 15000000, 'image/*'),
    'livres' => fn() => dop_http('x', 'https://ws-export.wmcloud.org/?a=1', 15000000, 'application/epub+zip'),
    'encyclopédie' => fn() => td_http('x', 'https://fr.wikipedia.org/api/rest_v1/page/html/x', 'text/html'),
    'espèces' => fn() => esp_http('x', 'https://upload.wikimedia.org/x.jpg', 'image/*'),
    'cartes du village' => fn() => l10v_http('x', 'https://data.geopf.fr/wmts?x=1', null, true),
    'terrain' => fn() => ta_http('x', 'https://data.geopf.fr/wmts?x=1'),
    'thèses' => fn() => l9b_http('x', 'https://www.sudoc.abes.fr/cbs/sru/?x=1', 'application/xml'),
    'podcast' => fn() => pc_http_get('https://exemple.org/a.mp3', 5000000)[0],
    'connexions' => fn() => base64_decode(cx_fetch_url(['url' => 'https://exemple.org/a.csv'])['base64']),
    'recueil' => fn() => iiif_get('https://exemple.org/a.jpg', 5000000),
    'carte' => fn() => cd_get('https://exemple.org/a.csv', 5000000)[0],
];
$out = [];
foreach ($get as $name => $f) {
    foreach ([0, 18, 28, 56] as $errno) { $scene($errno); try { $r = $f(); $out[$name][$errno] = is_string($r) ? strlen($r) : 0; } catch (Throwable $e) { $out[$name][$errno] = $e->getMessage(); } }
}
echo json_encode($out, JSON_UNESCAPED_UNICODE);
