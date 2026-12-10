<?php
declare(strict_types=1);

/**
 * 📒 Blocs des Fiches, 3e série (assets/js/heritage-blocs-fiches-3.js) : ce que le serveur vérifie. Aussi dans une enquête et dans un
 * bloc composé (Éditeur de blocs).
 *  Six sortes nouvelles : 🪶 oldword (mot d'époque) · 🕰 dayl (la vie d'un jour, heure par heure) · 🎵 song (chanson ou poème)
 *  · 📃 plainsrc (source à lire : l'extrait, l'image de l'acte, en clair) · 🔭 further (questions pour aller plus loin)
 *  · 🙏 credits (remerciements et crédits).
 *  Et ce qui s'ajoute à des blocs qui existaient déjà (bf3_extra) : 🥖 cost (prix et salaires à soi, chacun avec sa source)
 *  · 🎏 banner (format « couverture ») · 🎞 tour (en galerie) · 🗂 toc (seulement les intertitres) · 🍲 recipe (un savoir-faire).
 * Appelé par lib/enquetes_plus.php (enqp_custom_one, enqp_custom_fix, enqp_custom_kiosk). Rien n'est lu en ligne, rien de neuf dans la base
 * (tout est rangé dans la fiche ou l'enquête) : pas de migration.
 * En consultation (kiosque, appareil invité) : vivants et fiches confidentielles remplacés, image privée retirée.
 * Essais : tests/test-blocs-fiches-3.js
 */

const BF3_KINDS = ['oldword', 'dayl', 'song', 'plainsrc', 'further', 'credits'];
const BF3_PART = BF3_KINDS; // 🧩 toutes aussi dans un bloc composé et les modèles de l'Éditeur de blocs

function bf3_s($x, string $k, int $max): string { return trim(enqp_str(is_array($x) ? ($x[$k] ?? '') : '', $max)); }
function bf3_pick($v, array $ok, string $def): string { $v = is_scalar($v) ? (string) $v : ''; return in_array($v, $ok, true) ? $v : $def; }
function bf3_year($v): int { $y = (int) $v; return $y >= 100 && $y <= 2100 ? $y : 0; }
function bf3_hhmm($v): string { $v = is_scalar($v) ? (string) $v : ''; return preg_match('~^([01]\d|2[0-3]):[0-5]\d$~', $v) ? $v : ''; }
/** une personne facultative : {id, n} (la base) ou un nom seul */
function bf3_person($v): array { if (!is_array($v)) { return ['id' => 0, 'n' => '']; } return ['id' => max(0, (int) ($v['id'] ?? 0)), 'n' => bf3_s($v, 'n', 120)]; }

/** un bloc de la série, revu ; $out arrive avec la base commune : on ne garde que nos clés */
function bf3_one(array $c, array &$out, array &$refs): void
{
    $base = array_intersect_key($out, array_flip(['id', 'kind', 'title', 'icon', 'color', 'fold']));
    $o = [];
    $rows = static function (string $k, int $max, callable $one) use ($c): array { $r = []; foreach (enqp3_list($c[$k] ?? null, $max) as $x) { $y = $one($x); if ($y) { $r[] = ['id' => enqp_sid($x['id'] ?? '', 'r')] + $y; } } return $r; };
    switch ($out['kind']) {
        case 'oldword':
            foreach (['w' => 80, 'nat' => 120, 'now' => 120, 'exs' => 200, 'era' => 200, 'src' => 300] as $k => $m) { $o[$k] = bf3_s($c, $k, $m); }
            $o['d'] = bf3_s($c, 'd', 2000); $o['ex'] = bf3_s($c, 'ex', 2000); $o['url'] = enqp_url($c['url'] ?? '');
            break;
        case 'song':
            $o['sk'] = bf3_pick($c['sk'] ?? '', ['song', 'poem'], 'song'); $o['tx'] = bf3_s($c, 'tx', 8000); $o['tr'] = bf3_s($c, 'tr', 8000);
            foreach (['au' => 160, 'y' => 60, 'who' => 160, 'src' => 300] as $k => $m) { $o[$k] = bf3_s($c, $k, $m); }
            $o['url'] = enqp_url($c['url'] ?? '');
            break;
        case 'plainsrc':
            $o['ex'] = bf3_s($c, 'ex', 8000); $o['plain'] = bf3_s($c, 'plain', 8000); $o['ref'] = bf3_s($c, 'ref', 200); $o['d'] = bf3_s($c, 'd', 60);
            $o['url'] = enqp_url($c['url'] ?? ''); $o['mid'] = enqp3_media($refs, $c['mid'] ?? 0); $o['f'] = '';
            break;
        case 'dayl':
            $o['who'] = bf3_s($c, 'who', 200); $o['pl'] = max(0, (int) ($c['pl'] ?? 0)); $o['pn'] = $o['pl'] ? bf3_s($c, 'pn', 120) : ''; $o['y'] = bf3_year($c['y'] ?? 0);
            $o['rows'] = $rows('rows', 48, static fn($x) => ($t = bf3_s($x, 't', 200)) === '' ? null : ['h' => bf3_hhmm($x['h'] ?? ''), 't' => $t, 'note' => bf3_s($x, 'note', 600)]);
            break;
        case 'further':
            $o['rows'] = $rows('rows', 60, static fn($x) => ($q = bf3_s($x, 'q', 600)) === '' ? null : ['q' => $q, 'who' => bf3_pick($x['who'] ?? '', ['fam', 'res'], 'fam'), 'p' => bf3_person($x['p'] ?? null), 'note' => bf3_s($x, 'note', 300)]);
            break;
        case 'credits':
            $o['rows'] = $rows('rows', 120, static function ($x) {
                $p = bf3_person($x['p'] ?? null); $n = bf3_s($x, 'n', 200); if ($n === '') { $n = $p['n']; } if ($n === '') { return null; }
                return ['k' => bf3_pick($x['k'] ?? '', ['thx', 'img', 'txt'], 'thx'), 'n' => $n, 'p' => $p, 'what' => bf3_s($x, 'what', 300), 'lic' => bf3_s($x, 'lic', 120), 'url' => enqp_url($x['url'] ?? '')];
            });
            break;
    }
    $out = $base + $o;
}

/** 🔧 ce qui s'ajoute à des sortes qui existaient déjà (appelé après leur propre vérification) */
function bf3_extra(array $c, array &$out): void
{
    switch ($out['kind'] ?? '') {
        case 'cost': // 🧾 prix et salaires à soi : quoi, combien, l'année, et toujours une source
            $out['own'] = [];
            foreach (enqp3_list($c['own'] ?? null, 40) as $x) {
                $t = bf3_s($x, 't', 200); $v = bf3_s($x, 'v', 60); $src = bf3_s($x, 'src', 200); $url = enqp_url($x['url'] ?? '');
                if ($t === '' || $v === '' || ($src === '' && $url === '')) { continue; }
                $out['own'][] = ['id' => enqp_sid($x['id'] ?? '', 'r'), 'k' => bf3_pick($x['k'] ?? '', ['price', 'wage'], 'price'), 't' => $t, 'v' => $v, 'y' => bf3_year($x['y'] ?? 0), 'src' => $src, 'url' => $url];
            }
            break;
        case 'banner': $out['size'] = bf3_pick($c['size'] ?? '', ['band', 'cover'], 'band'); break; // 📕 couverture
        case 'tour': $out['lay'] = bf3_pick($c['lay'] ?? '', ['list', 'grid'], 'list'); break; // ▦ en galerie
        case 'toc': $out['only'] = !empty($c['only']); break; // 🔖 seulement les intertitres
        case 'recipe': $out['sf'] = !empty($c['sf']); break; // 🧰 un savoir-faire
    }
}

/** 🖼 l'image de l'acte : son fichier relu dans la base (jamais celui envoyé) */
function bf3_fix(array &$c, array $rows): void
{
    if (($c['kind'] ?? '') !== 'plainsrc' || !(int) ($c['mid'] ?? 0)) { return; }
    $r = $rows[(int) $c['mid']] ?? null; $c['f'] = $r ? (string) $r['filename'] : ''; if ($c['f'] === '') { $c['mid'] = 0; }
}
function bf3_mids(array $c): array { return ($c['kind'] ?? '') === 'plainsrc' ? [(int) ($c['mid'] ?? 0)] : []; }

/** 🔒 en consultation : une personne vivante ou confidentielle devient « Personne vivante » / « Fiche confidentielle » ; l'image privée s'en va */
function bf3_kiosk(array $c, callable $mini, array $priv): array
{
    $kind = (string) ($c['kind'] ?? '');
    if ($kind === 'plainsrc' && !empty($priv[(int) ($c['mid'] ?? 0)])) { $c['mid'] = 0; $c['f'] = ''; }
    if (in_array($kind, ['further', 'credits'], true) && is_array($c['rows'] ?? null)) {
        foreach ($c['rows'] as &$r) {
            if (!is_array($r) || !is_array($r['p'] ?? null) || (int) ($r['p']['id'] ?? 0) <= 0) { continue; }
            $m = $mini((int) $r['p']['id']); $hidden = !$m || (int) $m['id'] === 0; if (!$hidden) { continue; }
            $name = $m ? (string) $m['name'] : '?';
            if ($kind === 'credits') { $r['n'] = $name; } // le nom écrit à la main aussi : rien ne reste d'un vivant
            $r['p'] = ['id' => 0, 'n' => $name];
        }
        unset($r);
    }
    return $c;
}
