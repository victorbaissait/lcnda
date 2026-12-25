<?php
declare(strict_types=1);

/**
 * ✈️ 🚆 Qui arrive quand ? — le suivi des vols et des trains (maquette validée : docs/design/suivi-vols-trains.html).
 * Dans la Cousinade (🗂 Organisation → « ✈️ 🚆 Qui arrive quand ? »), un carré ✈️ en haut et le widget « ✈️ Vols et trains suivis ».
 *
 * Sources (licences vues le 2026-12-21, d'après les phrases citées ci-dessous ; voir la FAQ) :
 *  ✈️ adsb.lol (réseau de passionnés qui captent les avions) : « The license for the API as well as all data ADSB.lol makes
 *     public is ODbL. » — attribution « Source : adsb.lol (ODbL) » sous la carte et sur la feuille imprimée ; sans clé,
 *     500 demandes par jour (fenêtre fixe de 24 h) puis « 429 » avec « Retry-After » (vus le 2026-12-25) ; une clé se range dans
 *     🔑 Mes clés (service « adsblol », en-tête x-api-key). On demande UN indicatif (ex. AFR347), jamais un nom ; on ne garde
 *     que la position, l'altitude, la vitesse et le cap : ni immatriculation, ni code de l'avion, ni propriétaire.
 *  🚆 SNCF Voyageurs, « Horaires SNCF » (data.gouv.fr / transport.data.gouv.fr, licence affichée : ODbL) : temps réel
 *     GTFS-RT Trip Updates (mis à jour toutes les 2 minutes, trains des 60 prochaines minutes) et horaires théoriques GTFS
 *     (téléchargés à la demande dans le dossier des données, jamais dans l'app). On envoie : rien (le flux entier est lu,
 *     le numéro du train ne sort même pas de l'ordinateur).
 *  Pas d'OpenSky (réservé à l'usage non commercial). Pas de lecture de pages web.
 *
 * Quand : seulement le jour du voyage (ou le lendemain pour une arrivée après minuit), seulement sur POST (page ouverte
 *   ou ↻), avec un cache de 1 à 5 minutes. Un GET ne se connecte jamais à rien : il rend ce qui est déjà su.
 * Invités, consultation, kiosque : GET seulement (le tableau, sans les noms) ; ni ajout, ni ↻, ni connexion.
 *
 *   GET  api.php?action=vols_trains[&cousinade=ID]       → {items, ro, sncf: {installed, size, date}, attribution}
 *   POST api.php?action=vols_trains_write {op: save | delete | restore | refresh | sncf_install | sncf_remove}
 * Table voyages_suivis (créée au premier enregistrement, sans migration numérotée).
 */

require_once __DIR__ . '/mes_cles.php';

const VT_KINDS = ['vol', 'train'];
const VT_ADSB = 'https://api.adsb.lol/v2/callsign/';
const VT_SNCF_RT = 'https://proxy.transport.data.gouv.fr/resource/sncf-gtfs-rt-trip-updates';
const VT_SNCF_GTFS = 'https://eu.ftp.opendatasoft.com/sncf/plandata/Export_OpenData_SNCF_GTFS_NewTripId.zip';
const VT_SNCF_PAGE = 'https://www.sncf-connect.com/';
const VT_ATTR_ADSB = 'Source : adsb.lol (ODbL)';
const VT_ATTR_SNCF = 'Source : SNCF Voyageurs, Horaires SNCF (ODbL), transport.data.gouv.fr';

/** les adresses des sources (en essai seulement : un faux site local, GENEALOGY_TEST=1) */
function vt_source(string $which): string
{
    $env = ['adsb' => 'LCNDA_VT_ADSB', 'rt' => 'LCNDA_VT_SNCF_RT', 'gtfs' => 'LCNDA_VT_SNCF_GTFS'][$which];
    if (getenv('GENEALOGY_TEST') === '1' && ($v = (string) getenv($env)) !== '') { return $v; }
    return ['adsb' => VT_ADSB, 'rt' => VT_SNCF_RT, 'gtfs' => VT_SNCF_GTFS][$which];
}
function vt_ro(): bool { return mes_cles_ro(); }
function vt_dir(string $sub = ''): string { return rtrim((string) (defined('SHARED_DATA_DIR') ? SHARED_DATA_DIR : sys_get_temp_dir()), '/') . '/vols-trains' . ($sub !== '' ? '/' . $sub : ''); }
function vt_now(): int { $t = getenv('GENEALOGY_TEST') === '1' ? (int) getenv('LCNDA_VT_NOW') : 0; return $t > 0 ? $t : time(); }

function vt_ensure(PDO $pdo): void
{
    $pdo->exec("CREATE TABLE IF NOT EXISTS voyages_suivis (id INTEGER PRIMARY KEY AUTOINCREMENT, cousinade_id INTEGER NOT NULL DEFAULT 0, kind TEXT NOT NULL DEFAULT 'vol',
        num TEXT NOT NULL DEFAULT '', day TEXT NOT NULL DEFAULT '', who TEXT NOT NULL DEFAULT '', guest_ids TEXT NOT NULL DEFAULT '[]', people INTEGER NOT NULL DEFAULT 0,
        dep_name TEXT NOT NULL DEFAULT '', arr_name TEXT NOT NULL DEFAULT '', dep_lat REAL, dep_lon REAL, arr_lat REAL, arr_lon REAL, dep_time TEXT NOT NULL DEFAULT '',
        arr_time TEXT NOT NULL DEFAULT '', note TEXT NOT NULL DEFAULT '', status_json TEXT NOT NULL DEFAULT '', arrived_at TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, deleted_at TEXT)");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_voyages_suivis_c ON voyages_suivis(cousinade_id, day)');
}

/* ═════════ petites tables : aéroports (codes IATA) et compagnies (IATA → OACI) ═════════ */

/** quelques aéroports (code IATA → nom, lat, lon) : de quoi placer le départ et l'arrivée sur la carte */
const VT_AIRPORTS = [
    'CDG' => ['Paris-Charles de Gaulle', 49.0097, 2.5479], 'ORY' => ['Paris-Orly', 48.7262, 2.3652], 'BVA' => ['Beauvais', 49.4544, 2.1128], 'LYS' => ['Lyon', 45.7256, 5.0811],
    'MRS' => ['Marseille', 43.4393, 5.2214], 'NCE' => ['Nice', 43.6584, 7.2159], 'TLS' => ['Toulouse', 43.6291, 1.3638], 'BOD' => ['Bordeaux', 44.8283, -0.7156],
    'NTE' => ['Nantes', 47.1532, -1.6107], 'MPL' => ['Montpellier', 43.5762, 3.9630], 'LIL' => ['Lille', 50.5633, 3.0869], 'SXB' => ['Strasbourg', 48.5383, 7.6282],
    'BSL' => ['Bâle-Mulhouse', 47.5896, 7.5299], 'BIQ' => ['Biarritz', 43.4684, -1.5233], 'RNS' => ['Rennes', 48.0695, -1.7348], 'BES' => ['Brest', 48.4479, -4.4185],
    'CFE' => ['Clermont-Ferrand', 45.7867, 3.1692], 'AJA' => ['Ajaccio', 41.9236, 8.8029], 'BIA' => ['Bastia', 42.5527, 9.4837], 'PUF' => ['Pau', 43.3800, -0.4186],
    'LIG' => ['Limoges', 45.8628, 1.1794], 'BVE' => ['Brive', 45.0397, 1.4856], 'PTP' => ['Pointe-à-Pitre', 16.2653, -61.5318], 'FDF' => ['Fort-de-France', 14.5910, -61.0032],
    'RUN' => ['La Réunion', -20.8871, 55.5103], 'CAY' => ['Cayenne', 4.8198, -52.3604], 'NOU' => ['Nouméa', -22.0146, 166.2129], 'PPT' => ['Papeete', -17.5537, -149.6073],
    'GVA' => ['Genève', 46.2381, 6.1090], 'ZRH' => ['Zurich', 47.4647, 8.5492], 'BRU' => ['Bruxelles', 50.9014, 4.4844], 'LUX' => ['Luxembourg', 49.6233, 6.2044],
    'LHR' => ['Londres-Heathrow', 51.4700, -0.4543], 'LGW' => ['Londres-Gatwick', 51.1537, -0.1821], 'DUB' => ['Dublin', 53.4213, -6.2701], 'AMS' => ['Amsterdam', 52.3105, 4.7683],
    'FRA' => ['Francfort', 50.0379, 8.5622], 'MUC' => ['Munich', 48.3538, 11.7861], 'BER' => ['Berlin', 52.3667, 13.5033], 'MAD' => ['Madrid', 40.4983, -3.5676],
    'BCN' => ['Barcelone', 41.2974, 2.0833], 'LIS' => ['Lisbonne', 38.7742, -9.1342], 'OPO' => ['Porto', 41.2481, -8.6814], 'FCO' => ['Rome', 41.8003, 12.2389],
    'MXP' => ['Milan', 45.6306, 8.7281], 'VIE' => ['Vienne', 48.1103, 16.5697], 'WAW' => ['Varsovie', 52.1657, 20.9671], 'CPH' => ['Copenhague', 55.6180, 12.6508],
    'ATH' => ['Athènes', 37.9364, 23.9445], 'IST' => ['Istanbul', 41.2753, 28.7519], 'CMN' => ['Casablanca', 33.3675, -7.5900], 'ALG' => ['Alger', 36.6910, 3.2154],
    'TUN' => ['Tunis', 36.8510, 10.2272], 'DSS' => ['Dakar', 14.6700, -17.0733], 'ABJ' => ['Abidjan', 5.2614, -3.9263], 'YUL' => ['Montréal', 45.4706, -73.7408],
    'YQB' => ['Québec', 46.7911, -71.3933], 'YYZ' => ['Toronto', 43.6777, -79.6248], 'JFK' => ['New York', 40.6413, -73.7781], 'EWR' => ['Newark', 40.6895, -74.1745],
    'LAX' => ['Los Angeles', 33.9416, -118.4085], 'MIA' => ['Miami', 25.7959, -80.2870], 'EZE' => ['Buenos Aires', -34.8222, -58.5358], 'GRU' => ['São Paulo', -23.4356, -46.4731],
    'GIG' => ['Rio de Janeiro', -22.8100, -43.2506], 'SCL' => ['Santiago du Chili', -33.3930, -70.7858], 'MEX' => ['Mexico', 19.4361, -99.0719], 'DXB' => ['Dubaï', 25.2532, 55.3657],
    'DOH' => ['Doha', 25.2731, 51.6081], 'NRT' => ['Tokyo-Narita', 35.7720, 140.3929], 'HND' => ['Tokyo-Haneda', 35.5494, 139.7798], 'PEK' => ['Pékin', 40.0799, 116.6031],
    'HKG' => ['Hong Kong', 22.3080, 113.9185], 'SIN' => ['Singapour', 1.3644, 103.9915], 'BKK' => ['Bangkok', 13.6900, 100.7501], 'SYD' => ['Sydney', -33.9399, 151.1753],
    'JNB' => ['Johannesburg', -26.1392, 28.2460], 'CAI' => ['Le Caire', 30.1219, 31.4056], 'TLV' => ['Tel-Aviv', 32.0055, 34.8854],
];
/** compagnies : code IATA (sur le billet, « AF 347 ») → indicatif OACI capté par les antennes (« AFR347 ») */
const VT_AIRLINES = ['AF' => 'AFR', 'KL' => 'KLM', 'LH' => 'DLH', 'BA' => 'BAW', 'AC' => 'ACA', 'TS' => 'TSC', 'U2' => 'EZY', 'FR' => 'RYR', 'IB' => 'IBE', 'VY' => 'VLG',
    'LX' => 'SWR', 'SN' => 'BEL', 'TO' => 'TVF', 'AT' => 'RAM', 'TU' => 'TAR', 'AH' => 'DAH', 'DL' => 'DAL', 'UA' => 'UAL', 'AA' => 'AAL', 'EK' => 'UAE', 'QR' => 'QTR',
    'TK' => 'THY', 'AZ' => 'ITY', 'SK' => 'SAS', 'OS' => 'AUA', 'TP' => 'TAP', 'LO' => 'LOT', 'EI' => 'EIN', 'W6' => 'WZZ', 'AR' => 'ARG', 'LA' => 'LAN', 'JJ' => 'TAM',
    'BF' => 'FBU', 'SS' => 'CRL', 'XK' => 'CCM', 'HV' => 'TRA', 'V7' => 'VOE', 'WS' => 'WJA', 'TX' => 'FWI', 'UX' => 'AEA', 'A3' => 'AEE', 'SU' => 'AFL', 'ET' => 'ETH',
    'KQ' => 'KQA', 'SV' => 'SVA', 'EY' => 'ETD', 'MS' => 'MSR', 'SQ' => 'SIA', 'CX' => 'CPA', 'JL' => 'JAL', 'NH' => 'ANA', 'QF' => 'QFA', 'NZ' => 'ANZ', 'HF' => 'VRE'];

/** le numéro tapé → l'indicatif capté (« AF 347 » → « AFR347 ») ; '' si illisible */
function vt_callsign(string $num): string
{
    $n = strtoupper((string) preg_replace('/[\s-]+/', '', $num));
    if (preg_match('/^([A-Z]{3})(\d{1,4}[A-Z]?)$/', $n, $m)) { return $m[1] . $m[2]; }
    if (preg_match('/^([A-Z0-9]{2})(\d{1,4}[A-Z]?)$/', $n, $m) && isset(VT_AIRLINES[$m[1]])) { return VT_AIRLINES[$m[1]] . ltrim($m[2], '0'); }
    return '';
}
function vt_train_no(string $num): string { $n = (string) preg_replace('/\D+/', '', $num); return strlen($n) >= 2 && strlen($n) <= 6 ? ltrim($n, '0') : ''; }
function vt_airport(string $text): ?array
{
    if (preg_match('/\b([A-Z]{3})\b/', strtoupper($text), $m) && isset(VT_AIRPORTS[$m[1]])) { [$nm, $la, $lo] = VT_AIRPORTS[$m[1]]; return ['code' => $m[1], 'name' => $nm, 'lat' => $la, 'lon' => $lo]; }
    return null;
}
function vt_km(float $la1, float $lo1, float $la2, float $lo2): float
{
    $r = static fn($d) => $d * M_PI / 180; $a = sin($r($la2 - $la1) / 2) ** 2 + cos($r($la1)) * cos($r($la2)) * sin($r($lo2 - $lo1) / 2) ** 2;
    return 2 * 6371 * asin(min(1, sqrt($a)));
}

/* ═════════ GTFS-RT : lecture du protobuf, sans bibliothèque ═════════ */

/** les champs d'un message protobuf : [[numéro, type, valeur], …] (varint → int ; longueur → texte brut ; fixes → texte brut) */
function vt_pb_fields(string $b): array
{
    $out = []; $i = 0; $n = strlen($b);
    $varint = static function () use ($b, &$i, $n): int {
        $v = 0; $shift = 0;
        while ($i < $n) { $c = ord($b[$i++]); if ($shift < 64) { $v |= ($c & 0x7f) << $shift; } if (!($c & 0x80)) { return $v; } $shift += 7; if ($shift > 70) { break; } }
        throw new RuntimeException('protobuf : nombre illisible');
    };
    while ($i < $n) {
        $key = $varint(); $f = $key >> 3; $t = $key & 7;
        if ($t === 0) { $out[] = [$f, 0, $varint()]; }
        elseif ($t === 2) { $len = $varint(); if ($len < 0 || $i + $len > $n) { throw new RuntimeException('protobuf : longueur illisible'); } $out[] = [$f, 2, substr($b, $i, $len)]; $i += $len; }
        elseif ($t === 1) { if ($i + 8 > $n) { throw new RuntimeException('protobuf : coupé'); } $out[] = [$f, 1, substr($b, $i, 8)]; $i += 8; }
        elseif ($t === 5) { if ($i + 4 > $n) { throw new RuntimeException('protobuf : coupé'); } $out[] = [$f, 5, substr($b, $i, 4)]; $i += 4; }
        else { throw new RuntimeException('protobuf : type inconnu'); }
    }
    return $out;
}
function vt_int32(int $v): int { $v &= 0xffffffff; return $v >= 0x80000000 ? $v - 0x100000000 : $v; }
/** un flux GTFS-RT Trip Updates → [trip_id => {start_date, delay, stops: [{seq, stop_id, arr_delay, arr_time, dep_delay, dep_time}], canceled}] */
function vt_gtfsrt_parse(string $buf): array
{
    $trips = []; $ts = 0;
    foreach (vt_pb_fields($buf) as [$f, $t, $v]) {
        if ($f === 1 && $t === 2) { foreach (vt_pb_fields($v) as [$hf, $ht, $hv]) { if ($hf === 3 && $ht === 0) { $ts = $hv; } } continue; }
        if ($f !== 2 || $t !== 2) { continue; }
        foreach (vt_pb_fields($v) as [$ef, $et, $ev]) {
            if ($ef !== 3 || $et !== 2) { continue; }
            $tu = ['trip_id' => '', 'start_date' => '', 'delay' => null, 'stops' => [], 'canceled' => false];
            foreach (vt_pb_fields($ev) as [$uf, $ut, $uv]) {
                if ($uf === 1 && $ut === 2) { foreach (vt_pb_fields($uv) as [$df, $dt, $dv]) { if ($df === 1 && $dt === 2) { $tu['trip_id'] = mb_substr($dv, 0, 200); } elseif ($df === 3 && $dt === 2) { $tu['start_date'] = substr($dv, 0, 8); } elseif ($df === 4 && $dt === 0) { $tu['canceled'] = $dv === 3; } } }
                elseif ($uf === 5 && $ut === 0) { $tu['delay'] = vt_int32($uv); }
                elseif ($uf === 2 && $ut === 2) {
                    $s = ['seq' => null, 'stop_id' => '', 'arr_delay' => null, 'arr_time' => null, 'dep_delay' => null, 'dep_time' => null, 'skipped' => false];
                    foreach (vt_pb_fields($uv) as [$sf, $st, $sv]) {
                        if ($sf === 1 && $st === 0) { $s['seq'] = $sv; }
                        elseif ($sf === 4 && $st === 2) { $s['stop_id'] = mb_substr($sv, 0, 200); }
                        elseif ($sf === 5 && $st === 0) { $s['skipped'] = $sv === 1; }
                        elseif (($sf === 2 || $sf === 3) && $st === 2) { $p = $sf === 2 ? 'arr' : 'dep'; foreach (vt_pb_fields($sv) as [$xf, $xt, $xv]) { if ($xf === 1 && $xt === 0) { $s[$p . '_delay'] = vt_int32($xv); } elseif ($xf === 2 && $xt === 0) { $s[$p . '_time'] = $xv; } } }
                    }
                    $tu['stops'][] = $s;
                }
            }
            if ($tu['trip_id'] !== '' && count($trips) < 20000) { $trips[$tu['trip_id']] = $tu; }
        }
    }
    return ['ts' => $ts, 'trips' => $trips];
}

/* ═════════ récupérer, avec un cache court ═════════ */

function vt_cache_get(string $name, int $ttl): ?array
{
    $f = vt_dir('cache') . '/' . $name . '.json';
    if (!is_file($f) || filemtime($f) < vt_now() - $ttl) { return null; }
    $j = json_decode((string) @file_get_contents($f), true);
    return is_array($j) ? $j : null;
}
function vt_cache_put(string $name, array $data): void
{
    $d = vt_dir('cache'); if (!is_dir($d)) { @mkdir($d, 0700, true); }
    @file_put_contents($d . '/' . $name . '.json', json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), LOCK_EX);
    @touch($d . '/' . $name . '.json', vt_now());
}
/* ═════════ adsb.lol : rester sous la limite du jour et respecter « Retry-After » ═════════ */

const VT_ADSB_MAX = 490;          // sans clé : on s'arrête avant les 500 (la même adresse Internet peut servir à autre chose)
const VT_ADSB_SPREAD = 6 * 3600;  // l'espacement : ce qui reste du jour est étalé sur 6 heures au plus

function vt_quota_file(): string { return vt_dir() . '/adsb-quota.json'; }
/** le compteur gardé sur l'ordinateur → {window, count, until (pas avant), keyed (la demande refusée avait une clé)} */
function vt_quota_read(string $raw): array
{
    $j = json_decode($raw, true); $j = is_array($j) ? $j : [];
    $w = intdiv(vt_now(), 86400); // « a fixed 24-hour bucket aligned to the Unix epoch »
    return ['window' => $w, 'count' => ($j['window'] ?? null) === $w ? (int) ($j['count'] ?? 0) : 0, 'until' => (int) ($j['until'] ?? 0), 'keyed' => !empty($j['keyed'])];
}
function vt_quota(): array { return vt_quota_read((string) @file_get_contents(vt_quota_file())); }
/** faut-il se retenir ? → {until, why: 'source' | 'day'} ou null */
function vt_adsb_stop(array $q, bool $keyed): ?array
{
    if ($q['until'] > vt_now() && (!$keyed || $q['keyed'])) { return ['until' => $q['until'], 'why' => 'source']; } // une clé ajoutée depuis a sa propre limite
    if (!$keyed && $q['count'] >= VT_ADSB_MAX) { return ['until' => ($q['window'] + 1) * 86400, 'why' => 'day']; }
    return null;
}
/** la phrase à l'écran ('' : rien à dire) */
function vt_adsb_stop_text(?array $stop): string
{
    if (!$stop) { return ''; }
    $h = vt_hm($stop['until']); $tomorrow = date('Y-m-d', $stop['until']) !== date('Y-m-d', vt_now());
    if ($stop['why'] === 'day') { return $tomorrow ? i18n_t('Pour rester sous les 500 demandes par jour d’adsb.lol (sans clé), le suivi des vols s’arrête : il reprend demain à {h}.', ['h' => $h]) : i18n_t('Pour rester sous les 500 demandes par jour d’adsb.lol (sans clé), le suivi des vols s’arrête : il reprend à {h}.', ['h' => $h]); }
    return $tomorrow ? i18n_t('adsb.lol demande de patienter (limite atteinte) : le suivi des vols reprend demain à {h}.', ['h' => $h]) : i18n_t('adsb.lol demande de patienter (limite atteinte) : le suivi des vols reprend à {h}.', ['h' => $h]);
}
/** lire et changer le compteur, un seul à la fois */
function vt_quota_update(callable $change): void
{
    if (!is_dir(vt_dir())) { @mkdir(vt_dir(), 0700, true); }
    $h = @fopen(vt_quota_file(), 'c+');
    if (!$h) { throw new RuntimeException(i18n_t('Écriture impossible dans le dossier des données.')); }
    try {
        flock($h, LOCK_EX);
        $q = $change(vt_quota_read((string) stream_get_contents($h)));
        ftruncate($h, 0); rewind($h); fwrite($h, (string) json_encode($q));
    } finally { fclose($h); }
}
/** le temps à laisser entre deux positions d'un même vol, quand $flights vols sont suivis */
function vt_adsb_gap(int $flights): int
{
    if (mes_cles_get('adsblol') !== '') { return 0; }
    $q = vt_quota(); $left = ($q['window'] + 1) * 86400 - vt_now();
    return min(900, (int) ceil(min($left, VT_ADSB_SPREAD) * max(1, $flights) / max(1, VT_ADSB_MAX - $q['count']))); // 15 min au plus : le plafond fait le reste
}

/** ✈️ la position d'un indicatif chez adsb.lol (rien d'autre n'est gardé) → {found, lat, lon, alt, ground, gs, track, seen} */
function vt_adsb(string $cs, int $ttl): array
{
    $name = 'adsb-' . strtolower($cs);
    if (($c = vt_cache_get($name, $ttl)) !== null) { return $c + ['cached' => true]; }
    $url = vt_source('adsb') . rawurlencode($cs);
    $key = mes_cles_headers('adsblol'); $keyed = $key !== [];
    $stop = null;
    vt_quota_update(static function (array $q) use ($keyed, &$stop): array { $stop = vt_adsb_stop($q, $keyed); if (!$stop) { $q['count']++; } return $q; });
    if ($stop) { throw new RuntimeException(vt_adsb_stop_text($stop)); } // rien ne part
    $res = mes_cles_http($url, [mes_cles_host_of($url)], array_merge(['Accept: application/json'], $key), ['max' => 512 * 1024, 'timeout' => 6, 'connect' => 3]);
    if ($res['code'] === 429) {
        $a = (string) ($res['retry_after'] ?? '');
        $wait = ctype_digit($a) ? (int) $a : (($t = strtotime($a)) !== false ? $t - time() : 300); // des secondes ou une date
        $until = vt_now() + max(1, min(86400, $wait));
        vt_quota_update(static function (array $q) use ($until, $keyed): array { $q['until'] = $until; $q['keyed'] = $keyed; return $q; });
        throw new RuntimeException(vt_adsb_stop_text(['until' => $until, 'why' => 'source']));
    }
    if ($res['code'] !== 200) { throw new RuntimeException(i18n_t('La source des vols a répondu par une erreur ({c}).', ['c' => (string) $res['code']])); }
    $j = json_decode($res['body'], true);
    if (!is_array($j)) { throw new RuntimeException(i18n_t('Réponse illisible de la source.')); }
    $best = null;
    foreach (is_array($j['ac'] ?? null) ? $j['ac'] : [] as $a) {
        if (!is_array($a) || strtoupper(trim((string) ($a['flight'] ?? ''))) !== $cs) { continue; }
        if (!is_numeric($a['lat'] ?? null) || !is_numeric($a['lon'] ?? null)) { continue; }
        $seen = is_numeric($a['seen_pos'] ?? null) ? (float) $a['seen_pos'] : (is_numeric($a['seen'] ?? null) ? (float) $a['seen'] : 0.0);
        if ($best && $seen >= $best['age']) { continue; }
        $alt = $a['alt_baro'] ?? null;
        $best = ['found' => true, 'lat' => round((float) $a['lat'], 4), 'lon' => round((float) $a['lon'], 4), 'ground' => $alt === 'ground',
            'alt' => is_numeric($alt) ? (int) $alt : 0, 'gs' => is_numeric($a['gs'] ?? null) ? (float) $a['gs'] : 0.0, 'track' => is_numeric($a['track'] ?? null) ? (float) $a['track'] : null,
            'age' => $seen, 'seen' => vt_now() - (int) round($seen)];
    }
    $out = $best ?? ['found' => false];
    unset($out['age']);
    vt_cache_put($name, $out);
    return $out + ['cached' => false];
}
/** 🚆 le flux temps réel SNCF, lu une fois par cache pour tous les trains */
function vt_sncf_rt(int $ttl): array
{
    if (($c = vt_cache_get('sncf-rt', $ttl)) !== null) { return $c; }
    $url = vt_source('rt');
    $res = mes_cles_http($url, [mes_cles_host_of($url)], ['Accept: application/x-protobuf'], ['max' => 30 * 1024 * 1024, 'timeout' => 15, 'connect' => 4]);
    if ($res['code'] !== 200) { throw new RuntimeException(i18n_t('Le temps réel SNCF a répondu par une erreur ({c}).', ['c' => (string) $res['code']])); }
    $p = vt_gtfsrt_parse($res['body']);
    vt_cache_put('sncf-rt', $p);
    return $p;
}

/* ═════════ horaires théoriques SNCF (GTFS), téléchargés à la demande ═════════ */

function vt_sncf_zip(): string { return vt_dir('gtfs') . '/sncf.zip'; }
function vt_sncf_info(): array
{
    $f = vt_sncf_zip();
    return is_file($f) ? ['installed' => true, 'size' => (int) filesize($f), 'date' => date('Y-m-d', (int) filemtime($f))] : ['installed' => false, 'size' => 0, 'date' => ''];
}
/** lit un fichier CSV du zip, ligne par ligne : $each(array $row) ; return false pour s'arrêter */
function vt_zip_csv(ZipArchive $z, string $name, callable $each): void
{
    $h = $z->getStream($name);
    if (!$h) { return; }
    $head = fgetcsv($h, 0, ',', '"', '');
    if (!$head) { fclose($h); return; }
    $head = array_map(static fn($x) => trim((string) preg_replace('/^\xEF\xBB\xBF/', '', (string) $x)), $head);
    while (($r = fgetcsv($h, 0, ',', '"', '')) !== false) {
        if (count($r) !== count($head)) { continue; }
        if ($each(array_combine($head, $r)) === false) { break; }
    }
    fclose($h);
}
function vt_gtfs_secs(string $t): ?int { return preg_match('/^(\d{1,2}):(\d{2}):(\d{2})$/', trim($t), $m) ? (int) $m[1] * 3600 + (int) $m[2] * 60 + (int) $m[3] : null; }
/** le train N le jour D : ses arrêts théoriques {trip_id, stops: [{stop_id, name, lat, lon, arr, dep}]} (gardé pour la journée) ; null s'il ne roule pas */
function vt_sncf_trip(string $no, string $day): ?array
{
    $name = 'train-' . $day . '-' . $no;
    if (($c = vt_cache_get($name, 86400)) !== null) { return $c['trip'] ?? null; }
    $zf = vt_sncf_zip();
    if (!is_file($zf) || !class_exists('ZipArchive')) { return null; }
    $z = new ZipArchive();
    if ($z->open($zf) !== true) { return null; }
    $ymd = str_replace('-', '', $day); $dow = strtolower(date('l', strtotime($day . ' 12:00:00')));
    $cands = [];
    vt_zip_csv($z, 'trips.txt', static function ($r) use ($no, &$cands) {
        $short = ltrim(trim((string) ($r['trip_short_name'] ?? '')), '0'); $head = ltrim(trim((string) ($r['trip_headsign'] ?? '')), '0');
        if ($short === $no || $head === $no) { $cands[(string) $r['trip_id']] = (string) ($r['service_id'] ?? ''); }
        return count($cands) < 400;
    });
    $services = array_flip(array_values($cands)); $active = [];
    vt_zip_csv($z, 'calendar.txt', static function ($r) use (&$active, $services, $ymd, $dow) {
        $s = (string) ($r['service_id'] ?? ''); if (!isset($services[$s])) { return true; }
        if (($r[$dow] ?? '0') === '1' && (string) ($r['start_date'] ?? '') <= $ymd && (string) ($r['end_date'] ?? '') >= $ymd) { $active[$s] = true; }
        return true;
    });
    vt_zip_csv($z, 'calendar_dates.txt', static function ($r) use (&$active, $services, $ymd) {
        $s = (string) ($r['service_id'] ?? ''); if (!isset($services[$s]) || (string) ($r['date'] ?? '') !== $ymd) { return true; }
        if ((string) ($r['exception_type'] ?? '') === '1') { $active[$s] = true; } elseif ((string) ($r['exception_type'] ?? '') === '2') { unset($active[$s]); }
        return true;
    });
    $tripId = '';
    foreach ($cands as $tid => $sid) { if (isset($active[$sid])) { $tripId = $tid; break; } }
    if ($tripId === '') { $z->close(); vt_cache_put($name, ['trip' => null]); return null; }
    $st = [];
    vt_zip_csv($z, 'stop_times.txt', static function ($r) use ($tripId, &$st) {
        if ((string) ($r['trip_id'] ?? '') !== $tripId) { return true; }
        $st[] = ['seq' => (int) ($r['stop_sequence'] ?? 0), 'stop_id' => (string) ($r['stop_id'] ?? ''), 'arr' => vt_gtfs_secs((string) ($r['arrival_time'] ?? '')), 'dep' => vt_gtfs_secs((string) ($r['departure_time'] ?? ''))];
        return true;
    });
    usort($st, static fn($a, $b) => $a['seq'] <=> $b['seq']);
    $need = array_flip(array_column($st, 'stop_id')); $stops = [];
    vt_zip_csv($z, 'stops.txt', static function ($r) use ($need, &$stops) {
        $id = (string) ($r['stop_id'] ?? ''); if (isset($need[$id])) { $stops[$id] = ['name' => mb_substr((string) ($r['stop_name'] ?? ''), 0, 120), 'lat' => (float) ($r['stop_lat'] ?? 0), 'lon' => (float) ($r['stop_lon'] ?? 0)]; }
        return true;
    });
    $z->close();
    $trip = ['trip_id' => $tripId, 'stops' => array_map(static fn($s) => $s + ($stops[$s['stop_id']] ?? ['name' => '', 'lat' => 0.0, 'lon' => 0.0]), $st)];
    vt_cache_put($name, ['trip' => $trip]);
    return $trip;
}

/* ═════════ l'état d'un voyage ═════════ */

function vt_hm(int $ts, string $tz = ''): string { $d = new DateTimeImmutable('@' . $ts); if ($tz !== '') { $d = $d->setTimezone(new DateTimeZone($tz)); } else { $d = $d->setTimezone(new DateTimeZone(date_default_timezone_get())); } return $d->format('H:i'); }
function vt_at(string $day, string $hm, string $tz = ''): ?int
{
    if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $day) || !preg_match('/^(\d{1,2}):(\d{2})$/', $hm)) { return null; }
    try { return (new DateTimeImmutable($day . ' ' . $hm . ':00', new DateTimeZone($tz !== '' ? $tz : date_default_timezone_get())))->getTimestamp(); } catch (Throwable) { return null; }
}
/** ✈️ un vol : la position captée et les heures tapées → l'état */
function vt_flight_status(array $it, array $pos, int $now): array
{
    $dep = vt_at($it['day'], (string) $it['dep_time']); $arr = vt_at($it['day'], (string) $it['arr_time']);
    if ($dep !== null && $arr !== null && $arr < $dep) { $arr += 86400; }
    $s = ['kind' => 'vol', 'source' => 'adsb', 'attribution' => VT_ATTR_ADSB, 'planned' => $arr !== null ? vt_hm($arr) : '', 'fetched_at' => $now];
    $hasArr = is_numeric($it['arr_lat']) && is_numeric($it['arr_lon']); $hasDep = is_numeric($it['dep_lat']) && is_numeric($it['dep_lon']);
    if (!empty($pos['found'])) {
        $s['pos'] = ['lat' => $pos['lat'], 'lon' => $pos['lon'], 'seen' => vt_hm((int) $pos['seen'])];
        $toArr = $hasArr ? vt_km((float) $pos['lat'], (float) $pos['lon'], (float) $it['arr_lat'], (float) $it['arr_lon']) : null;
        $toDep = $hasDep ? vt_km((float) $pos['lat'], (float) $pos['lon'], (float) $it['dep_lat'], (float) $it['dep_lon']) : null;
        if (!empty($pos['ground']) || ($pos['alt'] ?? 0) < 300 && ($pos['gs'] ?? 0) < 60) {
            if ($toArr !== null && $toArr < 25) { return $s + ['state' => 'arrived', 'eta' => vt_hm((int) $pos['seen'])]; }
            return $s + ['state' => 'wait', 'note' => 'ground'];
        }
        $s['state'] = 'air';
        if ($toArr !== null && ($pos['gs'] ?? 0) > 80) {
            $eta = $now + (int) round($toArr / ((float) $pos['gs'] * 1.852) * 3600) + 600; // + 10 min : approche et atterrissage
            $s['eta'] = vt_hm($eta);
            if ($arr !== null) { $late = (int) round(($eta - $arr) / 60); $s['delay'] = $late > 5 ? $late : 0; $s['state'] = $late > 5 ? 'late' : 'ontime'; }
        }
        if ($now - (int) $pos['seen'] > 900) { $s['note'] = 'old'; } // dernière position connue (au-dessus de l'océan, pas d'antenne)
        return $s;
    }
    if ($dep !== null && $now < $dep + 1800) { return $s + ['state' => 'wait']; }
    if ($arr !== null && $now > $arr + 1800) { return $s + ['state' => 'arrived', 'note' => 'guess']; }
    return $s + ['state' => 'unknown', 'note' => 'nosignal'];
}
/** 🚆 un train SNCF : horaires théoriques + temps réel → l'état, la position estimée entre deux gares */
function vt_train_status(array $it, ?array $trip, ?array $rt, int $now): array
{
    $tz = 'Europe/Paris';
    $s = ['kind' => 'train', 'source' => 'sncf', 'attribution' => VT_ATTR_SNCF, 'link' => VT_SNCF_PAGE, 'fetched_at' => $now];
    if (!$trip || !$trip['stops']) { return $s + ['state' => 'link', 'note' => $trip === null && !vt_sncf_info()['installed'] ? 'nogtfs' : 'notfound']; }
    $base = vt_at($it['day'], '00:00', $tz) ?? 0;
    $u = $rt['trips'][$trip['trip_id']] ?? null;
    if (!$u && $rt) { // les identifiants du temps réel suivent parfois une autre forme : le numéro du train dans l'identifiant
        $no = vt_train_no((string) $it['num']);
        foreach ($rt['trips'] as $tid => $x) { if (preg_match('/(^|\D)0*' . preg_quote($no, '/') . '(\D|$)/', (string) $tid) && ($x['start_date'] === '' || $x['start_date'] === str_replace('-', '', $it['day']))) { $u = $x; break; } }
    }
    $delayOf = []; $last = 0;
    if ($u) { foreach ($u['stops'] as $x) { if ($x['stop_id'] !== '') { $delayOf[$x['stop_id']] = $x; } } }
    $stops = [];
    foreach ($trip['stops'] as $i => $p) {
        $rx = $delayOf[$p['stop_id']] ?? null;
        $arrT = $p['arr'] !== null ? $base + $p['arr'] : null; $depT = $p['dep'] !== null ? $base + $p['dep'] : null;
        if ($rx) {
            if ($rx['arr_time'] !== null && $arrT !== null) { $last = (int) $rx['arr_time'] - $arrT; } elseif ($rx['arr_delay'] !== null) { $last = (int) $rx['arr_delay']; }
            elseif ($rx['dep_time'] !== null && $depT !== null) { $last = (int) $rx['dep_time'] - $depT; } elseif ($rx['dep_delay'] !== null) { $last = (int) $rx['dep_delay']; }
        } elseif ($u && $u['delay'] !== null && !$stops) { $last = (int) $u['delay']; }
        $stops[] = ['name' => $p['name'], 'lat' => $p['lat'], 'lon' => $p['lon'], 'arr' => $arrT, 'dep' => $depT, 'delay' => $last];
    }
    // la gare d'arrivée : celle tapée (par son nom), sinon le terminus
    $want = mb_strtolower(trim((string) $it['arr_name'])); $endIdx = count($stops) - 1;
    if ($want !== '') { foreach ($stops as $i => $p) { if ($i > 0 && str_contains(mb_strtolower($p['name']), $want)) { $endIdx = $i; break; } } }
    $first = $stops[0]; $end = $stops[$endIdx];
    $endT = ($end['arr'] ?? $end['dep']) + $end['delay']; $startT = ($first['dep'] ?? $first['arr']) + $first['delay'];
    $s += ['planned' => vt_hm((int) ($end['arr'] ?? $end['dep']), $tz), 'eta' => vt_hm((int) $endT, $tz), 'delay' => (int) round($end['delay'] / 60), 'realtime' => (bool) $u,
        'line' => array_map(static fn($p) => [round((float) $p['lat'], 5), round((float) $p['lon'], 5)], array_slice($stops, 0, $endIdx + 1)), 'to' => $end['name'], 'from' => $first['name']];
    if ($u && !empty($u['canceled'])) { return $s + ['state' => 'canceled']; }
    if ($now < $startT) { return $s + ['state' => 'wait']; }
    if ($now >= $endT) { return $s + ['state' => 'arrived']; }
    for ($i = 0; $i < $endIdx; $i++) { // la position : entre la dernière gare passée et la suivante, au prorata du temps
        $a = $stops[$i]; $b = $stops[$i + 1];
        $ta = ($a['dep'] ?? $a['arr']) + $a['delay']; $tb = ($b['arr'] ?? $b['dep']) + $b['delay'];
        if ($now >= $ta && $now <= $tb) { $f = $tb > $ta ? ($now - $ta) / ($tb - $ta) : 1; $s['pos'] = ['lat' => round($a['lat'] + ($b['lat'] - $a['lat']) * $f, 4), 'lon' => round($a['lon'] + ($b['lon'] - $a['lon']) * $f, 4), 'seen' => vt_hm($now, $tz), 'between' => [$a['name'], $b['name']]]; break; }
        if ($now < $ta) { $s['pos'] = ['lat' => $a['lat'], 'lon' => $a['lon'], 'seen' => vt_hm($now, $tz), 'at' => $a['name']]; break; }
    }
    return $s + ['state' => $s['delay'] > 4 ? 'late' : 'ontime'];
}

/* ═════════ lecture (GET) ═════════ */

function vt_row_out(array $r, bool $ro): array
{
    $st = json_decode((string) $r['status_json'], true);
    return ['id' => (int) $r['id'], 'cousinade_id' => (int) $r['cousinade_id'], 'kind' => (string) $r['kind'], 'num' => (string) $r['num'], 'day' => (string) $r['day'],
        'who' => $ro ? '' : (string) $r['who'], 'guest_ids' => $ro ? [] : (json_decode((string) $r['guest_ids'], true) ?: []), 'people' => (int) $r['people'],
        'dep_name' => (string) $r['dep_name'], 'arr_name' => (string) $r['arr_name'], 'dep_lat' => $r['dep_lat'] !== null ? (float) $r['dep_lat'] : null, 'dep_lon' => $r['dep_lon'] !== null ? (float) $r['dep_lon'] : null,
        'arr_lat' => $r['arr_lat'] !== null ? (float) $r['arr_lat'] : null, 'arr_lon' => $r['arr_lon'] !== null ? (float) $r['arr_lon'] : null,
        'dep_time' => (string) $r['dep_time'], 'arr_time' => (string) $r['arr_time'], 'note' => $ro ? '' : (string) $r['note'], 'status' => is_array($st) ? $st : null, 'arrived_at' => (string) $r['arrived_at']];
}
function vt_list(PDO $pdo, array $q): array
{
    $ro = vt_ro();
    $out = ['ro' => $ro, 'items' => [], 'sncf' => vt_sncf_info(), 'today' => date('Y-m-d', vt_now()), 'attribution' => ['adsb' => VT_ATTR_ADSB, 'sncf' => VT_ATTR_SNCF]];
    if (!db_table_exists($pdo, 'voyages_suivis')) { return $out; }
    if (!$ro) { $out['adsb_stop'] = vt_adsb_stop_text(vt_adsb_stop(vt_quota(), mes_cles_get('adsblol', $pdo) !== '')); } // lecture seule : rien n'est écrit
    $c = isset($q['cousinade']) ? safe_int($q['cousinade']) : -1;
    $sql = 'SELECT * FROM voyages_suivis WHERE deleted_at IS NULL' . ($c >= 0 ? ' AND cousinade_id=?' : '') . ' ORDER BY day, arr_time, id LIMIT 500';
    $st = $pdo->prepare($sql); $st->execute($c >= 0 ? [$c] : []);
    $out['items'] = array_map(static fn($r) => vt_row_out($r, $ro), $st->fetchAll(PDO::FETCH_ASSOC)); $st->closeCursor();
    return $out;
}

/* ═════════ écritures (POST) ═════════ */

function vt_clean(mixed $v, int $max): string { return mb_substr(trim((string) preg_replace('/[\x00-\x1f\x7f]+/u', ' ', is_scalar($v) ? (string) $v : '')), 0, $max); }
function vt_save(PDO $pdo, array $d): array
{
    vt_ensure($pdo);
    $kind = in_array($d['kind'] ?? '', VT_KINDS, true) ? (string) $d['kind'] : 'vol';
    $num = strtoupper(vt_clean($d['num'] ?? '', 12));
    if ($kind === 'vol' && vt_callsign($num) === '') { throw new LcndaBadInput(i18n_t('Numéro de vol illisible : la compagnie puis le numéro, ex. AF 347 (ou AFR347).')); }
    if ($kind === 'train' && vt_train_no($num) === '') { throw new LcndaBadInput(i18n_t('Numéro de train illisible : les chiffres du billet, ex. 6611.')); }
    $day = (string) ($d['day'] ?? '');
    if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $day) || !strtotime($day)) { throw new LcndaBadInput(i18n_t('Date du voyage illisible.')); }
    $hm = static fn($v) => preg_match('/^([01]?\d|2[0-3]):[0-5]\d$/', (string) $v) ? (string) $v : '';
    $num0 = static fn($v) => is_numeric($v) && abs((float) $v) <= 180 ? (float) $v : null;
    $dep = vt_clean($d['dep_name'] ?? '', 120); $arr = vt_clean($d['arr_name'] ?? '', 120);
    $dla = $num0($d['dep_lat'] ?? null); $dlo = $num0($d['dep_lon'] ?? null); $ala = $num0($d['arr_lat'] ?? null); $alo = $num0($d['arr_lon'] ?? null);
    if ($kind === 'vol') { if ($dla === null && ($a = vt_airport($dep))) { [$dla, $dlo] = [$a['lat'], $a['lon']]; } if ($ala === null && ($a = vt_airport($arr))) { [$ala, $alo] = [$a['lat'], $a['lon']]; } }
    $guests = array_values(array_slice(array_unique(array_filter(array_map('intval', is_array($d['guest_ids'] ?? null) ? $d['guest_ids'] : []))), 0, 60));
    $row = [safe_int($d['cousinade_id'] ?? 0), $kind, $num, $day, vt_clean($d['who'] ?? '', 160), json_encode($guests), max(0, min(99, safe_int($d['people'] ?? 0))), $dep, $arr, $dla, $dlo, $ala, $alo,
        $hm($d['dep_time'] ?? ''), $hm($d['arr_time'] ?? ''), vt_clean($d['note'] ?? '', 300)];
    $id = safe_int($d['id'] ?? 0);
    if ($id > 0) {
        $st = $pdo->prepare('UPDATE voyages_suivis SET cousinade_id=?, kind=?, num=?, day=?, who=?, guest_ids=?, people=?, dep_name=?, arr_name=?, dep_lat=?, dep_lon=?, arr_lat=?, arr_lon=?, dep_time=?, arr_time=?, note=?,
            status_json=\'\', arrived_at=\'\', updated_at=CURRENT_TIMESTAMP WHERE id=? AND deleted_at IS NULL');
        $st->execute([...$row, $id]);
        if ($st->rowCount() < 1) { throw new LcndaBadInput(i18n_t('Voyage introuvable.')); }
        return ['ok' => true, 'id' => $id, 'created' => false];
    }
    $n = (int) $pdo->query('SELECT COUNT(*) FROM voyages_suivis WHERE deleted_at IS NULL')->fetchColumn();
    if ($n >= 500) { throw new LcndaBadInput(i18n_t('Trop de voyages suivis : retire les anciens.')); }
    $pdo->prepare('INSERT INTO voyages_suivis(cousinade_id, kind, num, day, who, guest_ids, people, dep_name, arr_name, dep_lat, dep_lon, arr_lat, arr_lon, dep_time, arr_time, note) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')->execute($row);
    return ['ok' => true, 'id' => (int) $pdo->lastInsertId(), 'created' => true];
}

/** ↻ : l'état de chaque voyage du jour (seulement le numéro part vers la source) ; « arrived_now » quand on vient d'arriver */
function vt_refresh(PDO $pdo, array $d): array
{
    if (!db_table_exists($pdo, 'voyages_suivis')) { return ['ok' => true, 'items' => [], 'errors' => []]; }
    $ttl = max(60, min(300, safe_int($d['every'] ?? 120) ?: 120));
    $sncfOn = ($d['sncf'] ?? true) !== false;
    $ids = array_values(array_filter(array_map('intval', is_array($d['ids'] ?? null) ? $d['ids'] : [])));
    $now = vt_now(); $today = date('Y-m-d', $now); $yest = date('Y-m-d', $now - 86400);
    $st = $pdo->query("SELECT * FROM voyages_suivis WHERE deleted_at IS NULL AND day IN ('$today', '$yest') ORDER BY id LIMIT 60");
    $rows = $st->fetchAll(PDO::FETCH_ASSOC); $st->closeCursor();
    $flights = count(array_filter($rows, static fn($r) => $r['kind'] === 'vol' && $r['day'] === $today));
    if ($ids) { $rows = array_values(array_filter($rows, static fn($r) => in_array((int) $r['id'], $ids, true))); }
    $out = []; $errors = []; $rt = null; $rtTried = false;
    $upd = $pdo->prepare('UPDATE voyages_suivis SET status_json=?, arrived_at=? WHERE id=?');
    foreach ($rows as $r) {
        if ($r['day'] === $yest && !($r['arr_time'] !== '' && $r['dep_time'] !== '' && $r['arr_time'] < $r['dep_time'])) { continue; } // hier : seulement une arrivée après minuit
        $prev = json_decode((string) $r['status_json'], true);
        try {
            if ($r['kind'] === 'vol') {
                $cs = vt_callsign((string) $r['num']);
                $s = vt_flight_status($r, vt_adsb($cs, max($ttl, vt_adsb_gap($flights))), $now);
            } else {
                $no = vt_train_no((string) $r['num']);
                if (!$sncfOn) { $s = ['kind' => 'train', 'state' => 'link', 'link' => VT_SNCF_PAGE, 'note' => 'off', 'fetched_at' => $now]; }
                else {
                    $trip = vt_sncf_trip($no, (string) $r['day']);
                    if ($trip && !$rtTried) { $rtTried = true; try { $rt = vt_sncf_rt($ttl); } catch (Throwable $e) { $errors[] = ['id' => (int) $r['id'], 'message' => $e->getMessage()]; } }
                    $s = vt_train_status($r, $trip, $rt, $now);
                }
            }
        } catch (Throwable $e) { $errors[] = ['id' => (int) $r['id'], 'message' => $e->getMessage()]; continue; }
        $arrivedNow = ($s['state'] ?? '') === 'arrived' && (($prev['state'] ?? '') !== 'arrived');
        $arrivedAt = $arrivedNow ? (string) ($s['eta'] ?? vt_hm($now)) : (string) $r['arrived_at'];
        $upd->execute([json_encode($s, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), $arrivedAt, (int) $r['id']]);
        $out[] = ['id' => (int) $r['id'], 'status' => $s, 'arrived_now' => $arrivedNow && !empty($prev), 'arrived_at' => $arrivedAt];
    }
    return ['ok' => true, 'items' => $out, 'errors' => $errors, 'adsb_stop' => vt_adsb_stop_text(vt_adsb_stop(vt_quota(), mes_cles_get('adsblol', $pdo) !== ''))];
}

function vt_sncf_install(): array
{
    if (!class_exists('ZipArchive')) { throw new RuntimeException(i18n_t('Il manque l’extension « zip » de PHP.')); }
    $d = vt_dir('gtfs'); if (!is_dir($d)) { @mkdir($d, 0700, true); }
    $tmp = $d . '/sncf.zip.part'; $url = vt_source('gtfs');
    @set_time_limit(300);
    $r = mes_cles_http($url, [mes_cles_host_of($url)], [], ['to' => $tmp, 'max' => 250 * 1024 * 1024, 'timeout' => 240, 'connect' => 6]);
    if ($r['code'] !== 200) { @unlink($tmp); throw new RuntimeException(i18n_t('Téléchargement refusé ({c}).', ['c' => (string) $r['code']])); }
    $z = new ZipArchive();
    if ($z->open($tmp) !== true || $z->locateName('trips.txt') === false || $z->locateName('stop_times.txt') === false) { @unlink($tmp); throw new RuntimeException(i18n_t('Le fichier reçu n’est pas un horaire GTFS.')); }
    $z->close();
    rename($tmp, vt_sncf_zip());
    foreach (glob(vt_dir('cache') . '/train-*.json') ?: [] as $f) { @unlink($f); }
    return ['ok' => true] + vt_sncf_info();
}

function vt_write(PDO $pdo, array $d): array
{
    if (vt_ro()) { throw new RuntimeException(i18n_t('Mode consultation : rien ne peut être modifié.')); }
    $op = (string) ($d['op'] ?? '');
    switch ($op) {
        case 'save': return vt_save($pdo, $d);
        case 'delete': case 'restore':
            vt_ensure($pdo);
            $ids = array_values(array_filter(array_map('intval', is_array($d['ids'] ?? null) ? $d['ids'] : [])));
            if (!$ids) { throw new LcndaBadInput(i18n_t('Voyage introuvable.')); }
            $in = implode(',', array_fill(0, count($ids), '?'));
            $pdo->prepare('UPDATE voyages_suivis SET deleted_at=' . ($op === 'delete' ? 'CURRENT_TIMESTAMP' : 'NULL') . " WHERE id IN ($in)")->execute($ids);
            $pdo->exec("DELETE FROM voyages_suivis WHERE deleted_at IS NOT NULL AND deleted_at < datetime('now', '-1 day')");
            return ['ok' => true, 'ids' => $ids];
        case 'refresh': return vt_refresh($pdo, $d);
        case 'sncf_install': return vt_sncf_install();
        case 'sncf_remove':
            $f = vt_sncf_zip(); $was = is_file($f); if ($was) { @unlink($f); }
            foreach (glob(vt_dir('cache') . '/*.json') ?: [] as $c) { @unlink($c); }
            return ['ok' => true, 'removed' => $was];
        default: throw new LcndaBadInput(i18n_t('Demande inconnue.'));
    }
}

function vols_trains_dispatch(PDO $pdo, string $action, bool $isWrite, array $payload): never
{
    try {
        if ($action === 'vols_trains' && !$isWrite) { json_response(vt_list($pdo, $_GET)); }
        if ($action === 'vols_trains_write' && $isWrite) { json_response(['ok' => true, 'result' => vt_write($pdo, $payload)]); }
        json_response(['error' => i18n_t('Demande inconnue.')], 400);
    } catch (LcndaBadInput $e) { json_response(['error' => $e->getMessage()], 422); }
    catch (Throwable $e) { json_response(['error' => $e->getMessage()], 422); }
}
