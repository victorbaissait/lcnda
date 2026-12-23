<?php
/** Pour tests/test-audit-10.js : ce que l'assistant retire de ses textes. php assistant.php <racine de l'app> '["texte", …]' → JSON */
foreach (['bootstrap', 'text', 'i18n', 'gedcom', 'vivants', 'assistant_ia'] as $f) { if (is_file("{$argv[1]}/lib/$f.php")) { require_once "{$argv[1]}/lib/$f.php"; } }
// une fonction d'api.php, prise telle quelle
if (!function_exists('export_death_cutoff_year') && preg_match('/^function export_death_cutoff_year\\(.*?^\\}/ms', (string) file_get_contents($argv[1] . '/api.php'), $m)) { eval($m[0]); }
$pdo = db();
echo json_encode(array_map(static fn($t) => aia_scrub($pdo, (string) $t), (array) json_decode($argv[2], true)), JSON_UNESCAPED_UNICODE);
