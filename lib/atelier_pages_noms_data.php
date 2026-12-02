<?php
declare(strict_types=1);
/**
 * 👥 Les décisions sur les personnes repérées dans un acte (Atelier de transcription : heritage-atelier-pages-noms.js et
 * heritage-atelier-pages-noms-data.js) : ✎ renommer, ⤵ fusionner, ✂ séparer, 🗑 ignorer, 🎭 rôle. Gardées avec l'acte (data.noms) :
 * quand le texte change et que tout est repéré à nouveau, chaque décision retrouve sa personne (sa place dans le texte, son nom).
 * Appelé par act_transcription_clean_data (lib/transcriptions.php) : tout est borné, rien d'autre ne passe.
 *   noms : [{op: rename|merge|split|ignore|role, at: [{n (le nom, simplifié), s, e (sa place)}], to (le nom ; split : les noms), role}]
 */

const TXPN_OPS = ['rename', 'merge', 'split', 'ignore', 'role'];
const TXPN_ROLES = ['epoux', 'epouse', 'pere', 'mere', 'sujet', 'defunt', 'conjoint', 'temoin', 'parrain', 'marraine', 'declarant', 'parent', 'autre'];

function txpn_str(mixed $v, int $max): string
{
    return is_scalar($v) ? mb_substr(trim((string) preg_replace('/\s+/u', ' ', str_replace("\0", '', (string) $v))), 0, $max) : '';
}

/** les champs en plus de data (noms), nettoyés : 60 décisions au plus, 12 personnes par décision */
function txpn_clean_extra(array $data): array
{
    $out = [];
    foreach (array_slice(is_array($data['noms'] ?? null) ? $data['noms'] : [], -60) as $r) {
        if (!is_array($r) || !in_array($r['op'] ?? '', TXPN_OPS, true)) { continue; }
        $at = [];
        foreach (array_slice(is_array($r['at'] ?? null) ? $r['at'] : [], 0, 12) as $t) {
            if (!is_array($t)) { continue; }
            $s = max(0, min(10000000, safe_int($t['s'] ?? 0))); $e = max($s, min(10000000, safe_int($t['e'] ?? 0)));
            $n = txpn_str($t['n'] ?? '', 160);
            if ($n === '' && $e <= $s) { continue; }
            $at[] = ['n' => $n, 's' => $s, 'e' => $e];
        }
        $op = $r['op'];
        if (!$at || ($op === 'merge' && count($at) < 2)) { continue; }
        $one = ['op' => $op, 'at' => $at];
        if ($op === 'rename' || $op === 'merge') { $one['to'] = txpn_str($r['to'] ?? '', 160); if ($op === 'rename' && $one['to'] === '') { continue; } }
        if ($op === 'split') {
            $to = array_values(array_filter(array_map(static fn($x) => txpn_str($x, 160), array_slice(is_array($r['to'] ?? null) ? $r['to'] : [], 0, 12)), static fn($x) => $x !== ''));
            if (count($to) < 2) { continue; }
            $one['to'] = $to;
        }
        if ($op === 'role') { if (!in_array($r['role'] ?? '', TXPN_ROLES, true)) { continue; } $one['role'] = $r['role']; }
        $out[] = $one;
    }
    return $out ? ['noms' => $out] : [];
}
