<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * 🏠 Maison, outils v5b (assets/js/heritage-house-v5b.js) — lecture seule, rien n'est écrit ici :
 *   GET api.php?action=maison_v5b&op=census&id=…   → 📋 164 : un recensement (année, lieu, adresse), le nombre de ménages et de
 *                                                     personnes au même domicile, ses membres (nom, place dans le ménage, métier, âge)
 *   GET api.php?action=maison_v5b&op=inventories     → 🛋 163 : les inventaires après décès déjà saisis (défunt, date, lieu) et leurs objets
 *                                                     (pièce, sorte, description, quantité) pour meubler la maison
 * Confidentialité (fail-closed) : une personne vivante, confidentielle ou sans preuve de décès (cl_hidden_people) est « cachée » ;
 * un membre de recensement sans fiche d'un recensement de moins de 100 ans aussi. En consultation (kiosque) ou pour un appareil
 * invité du réseau : le nom d'une personne cachée n'est jamais envoyé (et ses inventaires non plus). Hors consultation, le nom est
 * montré au propriétaire mais marqué « hidden » : la page ne l'inscrit jamais dans la maison.
 */

const MAISON5B_MAX_INV = 300;
const MAISON5B_MAX_ITEMS = 400;
const MAISON5B_MAX_MEMBERS = 120;

function maison5b_kiosk(): bool { return function_exists('kiosk_state') && !empty(kiosk_state()['on']); }

/** les personnes à cacher ; si le contrôle manque ou échoue : toutes (fail-closed) */
function maison5b_hidden(PDO $pdo, array $ids): array
{
    $ids = array_values(array_unique(array_filter(array_map('intval', $ids))));
    if (!$ids) { return []; }
    try {
        if (!function_exists('cl_hidden_people')) { require_once __DIR__ . '/carte_libre.php'; }
        if (!function_exists('cl_hidden_people')) { return array_fill_keys($ids, true); }
        return cl_hidden_people($pdo, $ids);
    } catch (Throwable $e) {
        return array_fill_keys($ids, true);
    }
}

function maison5b_text(mixed $v, int $max): string
{
    $s = is_scalar($v) ? (string) $v : '';
    $s = (string) preg_replace('/[\x00-\x1F\x7F]/u', ' ', $s);
    return mb_substr(trim($s), 0, $max);
}

/** 📋 164 : un recensement et son domicile */
function maison5b_census(PDO $pdo, int $id): array
{
    if ($id <= 0) { throw new LcndaBadInput('Recensement introuvable.'); }
    $s = $pdo->prepare('SELECT c.id, c.year, c.address, c.place_id, COALESCE(pl.name, \'\') AS place FROM census_records c LEFT JOIN places pl ON pl.id=c.place_id WHERE c.id=?');
    $s->execute([$id]);
    $c = $s->fetch(PDO::FETCH_ASSOC);
    if (!$c) { throw new LcndaBadInput('Recensement introuvable.'); }
    $m = $pdo->prepare('SELECT m.person_id, m.display_name, m.age_text, m.occupation, m.household_position, m.is_primary, COALESCE(p.first_name, \'\') AS first_name, COALESCE(p.last_name, \'\') AS last_name
        FROM census_members m LEFT JOIN persons p ON p.id=m.person_id WHERE m.census_id=? ORDER BY m.id LIMIT ' . MAISON5B_MAX_MEMBERS);
    $m->execute([$id]);
    $rows = $m->fetchAll(PDO::FETCH_ASSOC);
    $hidden = maison5b_hidden($pdo, array_map(static fn($r) => (int) $r['person_id'], $rows));
    $year = (int) $c['year']; $recent = $year <= 0 || $year > (int) date_ici('Y') - 100; // sans fiche, un recensement récent peut nommer des vivants
    $kiosk = maison5b_kiosk();
    $members = []; $heads = 0;
    foreach ($rows as $r) {
        $pid = (int) $r['person_id'];
        $name = $pid ? trim($r['first_name'] . ' ' . $r['last_name']) : '';
        if ($name === '') { $name = maison5b_text($r['display_name'], 120); }
        $isHidden = $pid ? !empty($hidden[$pid]) || ($r['first_name'] === '' && $r['last_name'] === '' && $recent) : $recent;
        $pos = maison5b_text($r['household_position'], 80);
        if (preg_match('/chef|m[ée]nage|head/iu', $pos)) { $heads++; }
        $members[] = [
            'pid' => ($isHidden || !$pid) ? 0 : $pid,
            'name' => ($isHidden && $kiosk) ? '' : $name,
            'hidden' => $isHidden,
            'position' => $pos,
            'occupation' => ($isHidden && $kiosk) ? '' : maison5b_text($r['occupation'], 80),
            'age' => ($isHidden && $kiosk) ? '' : maison5b_text($r['age_text'], 20),
        ];
    }
    $same = 1;
    if (trim((string) $c['address']) !== '') { // les autres ménages recensés la même année à la même adresse
        $q = $pdo->prepare('SELECT COUNT(*) FROM census_records WHERE year=? AND TRIM(address)=TRIM(?) AND ((place_id IS NULL AND ? IS NULL) OR place_id=?)');
        $q->execute([$year, (string) $c['address'], $c['place_id'], $c['place_id']]);
        $same = max(1, (int) $q->fetchColumn());
    }
    // en consultation : pas l'adresse d'un recensement de moins de 100 ans (elle situerait des vivants)
    return ['id' => (int) $c['id'], 'year' => $year, 'place' => maison5b_text($c['place'], 120), 'address' => ($kiosk && $recent) ? '' : maison5b_text($c['address'], 160),
        'people' => count($members), 'households' => max(1, $heads, $same), 'same_address' => $same, 'members' => $members, 'kiosk' => $kiosk];
}

/** 🛋 163 : les inventaires après décès et leurs objets */
function maison5b_inventories(PDO $pdo): array
{
    $ok = $pdo->query("SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name IN ('probate_inventories','probate_items')")->fetchColumn();
    if ((int) $ok < 2) { return ['inventories' => []]; }
    $rows = $pdo->query('SELECT i.id, i.person_id, i.date_text, i.year, i.place_text, COALESCE(p.first_name, \'\') AS first_name, COALESCE(p.last_name, \'\') AS last_name
        FROM probate_inventories i LEFT JOIN persons p ON p.id=i.person_id ORDER BY COALESCE(i.year, 9999), i.id LIMIT ' . MAISON5B_MAX_INV)->fetchAll(PDO::FETCH_ASSOC);
    if (!$rows) { return ['inventories' => []]; }
    $hidden = maison5b_hidden($pdo, array_map(static fn($r) => (int) $r['person_id'], $rows));
    $kiosk = maison5b_kiosk();
    $it = $pdo->prepare('SELECT room, category, description, quantity FROM probate_items WHERE inventory_id=? ORDER BY position, id LIMIT ' . MAISON5B_MAX_ITEMS);
    $out = [];
    foreach ($rows as $r) {
        $pid = (int) $r['person_id'];
        $isHidden = !$pid || !empty($hidden[$pid]);
        if ($isHidden && $kiosk) { continue; } // en consultation : rien d'une personne cachée
        $it->execute([(int) $r['id']]);
        $items = array_map(static fn($x) => ['room' => maison5b_text($x['room'], 80), 'category' => maison5b_text($x['category'], 30), 'description' => maison5b_text($x['description'], 300), 'quantity' => maison5b_text($x['quantity'], 30)], $it->fetchAll(PDO::FETCH_ASSOC));
        $out[] = ['id' => (int) $r['id'], 'person' => trim($r['first_name'] . ' ' . $r['last_name']), 'hidden' => $isHidden, 'date' => maison5b_text($r['date_text'], 60),
            'year' => $r['year'] !== null ? (int) $r['year'] : null, 'place' => maison5b_text($r['place_text'], 120), 'items' => $items];
    }
    return ['inventories' => $out, 'kiosk' => $kiosk];
}

function maison_v5b_dispatch(PDO $pdo, array $q): never
{
    try {
        json_response(match ((string) ($q['op'] ?? '')) {
            'census' => maison5b_census($pdo, safe_int($q['id'] ?? 0)),
            'inventories' => maison5b_inventories($pdo),
            default => throw new LcndaBadInput('Demande inconnue.'),
        });
    } catch (LcndaBadInput $e) {
        json_response(['error' => $e->getMessage()], 422);
    } catch (RuntimeException $e) {
        json_response(['error' => $e->getMessage()], 400);
    }
}
