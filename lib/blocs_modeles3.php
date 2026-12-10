<?php
declare(strict_types=1);

/**
 * 🧩 Pièces des modèles de blocs, 3e série (assets/js/heritage-blocs-modeles-3.js) : ce que le serveur vérifie. Dans une enquête,
 * dans une fiche et dans un bloc fait dans l'Éditeur de blocs (morceau d'un bloc composé ou de « Mes blocs »).
 *  Deux sortes : 🔢 photonum (photo numérotée : une image de la base, des numéros posés sur les visages, chacun une personne, un nom
 *  ou « à identifier ») · 📏 dcalc (âges et durées calculés : un point de départ et des dates ; le calcul se fait dans le navigateur).
 * Appelé par lib/enquetes_plus.php (enqp_custom_one, enqp_custom_fix, enqp_custom_kiosk). Rien n'est lu en ligne, rien de neuf dans la base
 * (tout est rangé dans la fiche ou l'enquête) : pas de migration.
 * En consultation (kiosque, appareil invité) : vivants et fiches confidentielles remplacés (même le nom écrit à la main), photo privée retirée.
 * Essais : tests/test-modeles-blocs-3.js
 */

const BM3_KINDS = ['photonum', 'dcalc'];
const BM3_PART = BM3_KINDS; // 🧩 aussi dans un bloc composé et les modèles de l'Éditeur de blocs

function bm3_s($x, string $k, int $max): string { return trim(enqp_str(is_array($x) ? ($x[$k] ?? '') : '', $max)); }
/** une personne facultative : {id, n} (la base) ou un nom seul */
function bm3_person($v): array { if (!is_array($v)) { return ['id' => 0, 'n' => '']; } return ['id' => max(0, (int) ($v['id'] ?? 0)), 'n' => bm3_s($v, 'n', 120)]; }
/** une place sur la photo, en % (0 à 100) */
function bm3_pct($v): float { return is_numeric($v) ? round(max(0.0, min(100.0, (float) $v)), 2) : 50.0; }

/** un bloc de la série, revu ; $out arrive avec la base commune : on ne garde que nos clés */
function bm3_one(array $c, array &$out, array &$refs): void
{
    $base = array_intersect_key($out, array_flip(['id', 'kind', 'title', 'icon', 'color', 'fold']));
    $o = [];
    switch ($out['kind']) {
        case 'photonum':
            $o['mid'] = enqp3_media($refs, $c['mid'] ?? 0); $o['f'] = ''; $o['src'] = bm3_s($c, 'src', 300);
            $o['dots'] = [];
            foreach (enqp3_list($c['dots'] ?? null, 80) as $x) {
                $o['dots'][] = ['id' => enqp_sid($x['id'] ?? '', 'd'), 'x' => bm3_pct($x['x'] ?? null), 'y' => bm3_pct($x['y'] ?? null), 'p' => bm3_person($x['p'] ?? null), 'who' => bm3_s($x, 'who', 120), 'note' => bm3_s($x, 'note', 300)];
            }
            break;
        case 'dcalc':
            $r = is_array($c['ref'] ?? null) ? $c['ref'] : [];
            $o['ref'] = ['t' => bm3_s($r, 't', 120), 'd' => bm3_s($r, 'd', 80), 'p' => bm3_person($r['p'] ?? null)];
            $o['rows'] = [];
            foreach (enqp3_list($c['rows'] ?? null, 80) as $x) {
                $t = bm3_s($x, 't', 200); $d = bm3_s($x, 'd', 80); if ($t === '' && $d === '') { continue; }
                $o['rows'][] = ['id' => enqp_sid($x['id'] ?? '', 'r'), 't' => $t, 'd' => $d, 'p' => bm3_person($x['p'] ?? null), 'note' => bm3_s($x, 'note', 300)];
            }
            break;
    }
    $out = $base + $o;
}

/** 🖼 la photo : son fichier relu dans la base (jamais celui envoyé) */
function bm3_fix(array &$c, array $rows): void
{
    if (($c['kind'] ?? '') !== 'photonum' || !(int) ($c['mid'] ?? 0)) { return; }
    $r = $rows[(int) $c['mid']] ?? null; $c['f'] = $r ? (string) $r['filename'] : ''; if ($c['f'] === '') { $c['mid'] = 0; }
}
function bm3_mids(array $c): array { return ($c['kind'] ?? '') === 'photonum' ? [(int) ($c['mid'] ?? 0)] : []; }

/** 🔒 en consultation : une personne vivante ou confidentielle devient « Personne vivante » / « Fiche confidentielle » ; la photo privée s'en va */
function bm3_kiosk(array $c, callable $mini, array $priv): array
{
    $kind = (string) ($c['kind'] ?? '');
    if (!in_array($kind, BM3_KINDS, true)) { return $c; }
    $hide = static function (&$p, ?string &$typed = null) use ($mini): void {
        if (!is_array($p) || (int) ($p['id'] ?? 0) <= 0) { return; }
        $m = $mini((int) $p['id']); if ($m && (int) $m['id'] !== 0) { return; }
        $name = $m ? (string) $m['name'] : '?';
        $p = ['id' => 0, 'n' => $name];
        if ($typed !== null) { $typed = ''; } // le nom écrit à la main aussi : rien ne reste d'un vivant
    };
    if ($kind === 'photonum') {
        if (!empty($priv[(int) ($c['mid'] ?? 0)])) { $c['mid'] = 0; $c['f'] = ''; $c['dots'] = []; }
        if (!is_array($c['dots'] ?? null)) { $c['dots'] = []; }
        foreach ($c['dots'] as &$x) { if (is_array($x)) { $w = (string) ($x['who'] ?? ''); $hide($x['p'], $w); $x['who'] = $w; } }
        unset($x);
    }
    if ($kind === 'dcalc') {
        if (is_array($c['ref'] ?? null)) { $hide($c['ref']['p']); }
        if (!is_array($c['rows'] ?? null)) { $c['rows'] = []; }
        foreach ($c['rows'] as &$x) { if (is_array($x)) { $hide($x['p']); } }
        unset($x);
    }
    return $c;
}
