<?php
declare(strict_types=1);

/**
 * 💬 La famille commente (maquette validée docs/design/famille-commente.html) : ce que le site familial (lib/comptes_famille.php,
 * famille.php) gagne en plus des propositions.
 *   1. 💬 commentaires entre proches, en fil ; 2. ❤️ réactions (qui a réagi ; jamais de nombre public, jamais de classement) ;
 *   3. 📜 commenter aussi les récits, les documents et les transcriptions (avec le passage visé) ; 4. 📦 commentaires par fichier (la
 *   copie « 📤 Partager avec la famille ») ; 5. 🗞️ « Quoi de neuf ? » depuis la dernière visite ; 6. 📌 le tableau de la famille.
 * Écrans : assets/js/app-famille-commente.js (les proches), assets/js/famille-commente.js (l'ordinateur principal).
 *
 * Règles, vérifiées ici (jamais seulement dans la page) :
 *  - un invité n'écrit que par famille.php (FC_GUEST_ACTIONS, CSRF, séance, droits) ; au plus FC_RATE_HOUR envois par heure et
 *    FC_MAX_PENDING en attente ; un compte 👁 lit mais n'écrit pas ; rien ne s'écrit si l'ordinateur est en mode consultation ;
 *  - rien ne paraît sans l'accord du propriétaire ; accord automatique seulement pour un compte « de confiance » (non au départ),
 *    et jamais pour un texte qui nomme une personne vivante ou confidentielle ;
 *  - à CHAQUE lecture, avec les droits du lecteur : la page commentée doit être visible pour lui, et le texte ne doit nommer aucune
 *    personne qu'il ne voit pas en entier (premier prénom + nom ; pour les très proches de la page, le prénom seul suffit). Sinon le
 *    message n'existe pas pour lui — réponses, réactions, titres et « Quoi de neuf ? » compris ;
 *  - l'auteur n'est montré aux autres que par son prénom ; tout texte est gardé et rendu comme du texte (jamais du HTML) ;
 *  - un fichier rapporté est relu strictement (forme, taille, repères HMAC de la copie, pas de code de page web), montré, puis accepté ou
 *    refusé un par un ; un commentaire sur un récit ou un souvenir changé ou retiré depuis est gardé avec le passage d'origine, et signalé ;
 *  - une lecture n'écrit rien : les tables ne se créent que dans un envoi (POST) ; rien de tout cela ne part dans un GEDCOM, le site
 *    public, le paquet « Publier » ou la copie partagée.
 */

const FCM_KINDS = ['fiche', 'media', 'transcription', 'recit', 'souvenir'];
const FCM_REACTIONS = ['touche' => '❤️ Ça me touche', 'souviens' => '💭 Je me souviens', 'savais' => '💡 Je ne savais pas'];
const FCM_STATUS = ['attente', 'publie', 'refuse', 'retire', 'supprime'];
const FCM_TEXT_MAX = 2000;
const FCM_QUOTE_MAX = 300;
const FCM_NOTICE_MAX = 280;
const FCM_FORMAT = 'lcnda-commentaires';
const FCM_FILE_BYTES = 600 * 1024;
const FCM_FILE_ITEMS = 2000;
const FCM_VISIT_GAP = 1800;            // au-delà de 30 min sans venir : une nouvelle visite
const FCM_FIRST_DAYS = 30;             // première visite : ce qui a changé depuis 30 jours
const FCM_OWNER_NAME = 'La personne qui tient l’arbre';
const FCM_NOT_FOUND = 'Page introuvable.';

/* ═════════════════ structure (dans un envoi seulement) ═════════════════ */

function fcm_schema(PDO $pdo): void
{
    $pdo->exec("CREATE TABLE IF NOT EXISTS fcm_posts (id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL DEFAULT 'commentaire', target_kind TEXT NOT NULL DEFAULT '', target_id INTEGER NOT NULL DEFAULT 0,
        parent_id INTEGER NOT NULL DEFAULT 0, account_id INTEGER NOT NULL DEFAULT 0, author TEXT NOT NULL DEFAULT '', origin TEXT NOT NULL DEFAULT 'maison', device_name TEXT NOT NULL DEFAULT '',
        body TEXT NOT NULL DEFAULT '', quote TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'attente', prev_status TEXT NOT NULL DEFAULT '', auto INTEGER NOT NULL DEFAULT 0, pinned INTEGER NOT NULL DEFAULT 0,
        created_ts INTEGER NOT NULL DEFAULT 0, pub_ts INTEGER NOT NULL DEFAULT 0, decided_ts INTEGER NOT NULL DEFAULT 0, decision_note TEXT NOT NULL DEFAULT '', import_no INTEGER NOT NULL DEFAULT 0, uid TEXT NOT NULL DEFAULT '')");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_fcm_posts_target ON fcm_posts(target_kind, target_id, status)');
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_fcm_posts_status ON fcm_posts(status, created_ts)');
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_fcm_posts_account ON fcm_posts(account_id, created_ts)');
    $pdo->exec('CREATE TABLE IF NOT EXISTS fcm_accounts (account_id INTEGER PRIMARY KEY, trusted INTEGER NOT NULL DEFAULT 0, since_ts INTEGER NOT NULL DEFAULT 0, last_ts INTEGER NOT NULL DEFAULT 0)');
    $pdo->exec("CREATE TABLE IF NOT EXISTS fcm_copies (id INTEGER PRIMARY KEY AUTOINCREMENT, token TEXT NOT NULL, secret TEXT NOT NULL, title TEXT NOT NULL DEFAULT '', created_ts INTEGER NOT NULL DEFAULT 0)");
}
function fcm_ready(PDO $pdo): bool { return fc_has_table($pdo, 'fcm_posts'); }
function fcm_on(PDO $pdo, string $what): bool { return fc_settings($pdo)[$what] === 'oui'; }

function fcm_account_row(PDO $pdo, int $id): array
{
    $d = ['trusted' => 0, 'since_ts' => 0, 'last_ts' => 0];
    if ($id <= 0 || !fc_has_table($pdo, 'fcm_accounts')) { return $d; }
    $s = $pdo->prepare('SELECT trusted, since_ts, last_ts FROM fcm_accounts WHERE account_id=?'); $s->execute([$id]);
    $r = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    return $r ? array_map('intval', $r) : $d;
}
function fcm_pending_count(PDO $pdo): int
{
    return fcm_ready($pdo) ? (int) $pdo->query("SELECT count(*) FROM fcm_posts WHERE status='attente'")->fetchColumn() : 0;
}
/** ce que la page des proches sait des fonctions ouvertes */
function fcm_state(PDO $pdo, array $a): array
{
    $s = fc_settings($pdo);
    return ['comments' => $s['commentaires'] === 'oui', 'reactions' => $s['reactions'] === 'oui', 'board' => $s['annonces'] === 'oui', 'write' => fc_can($a, 'proposer') && !fcm_kiosk(),
        'trusted' => fcm_account_row($pdo, (int) $a['id'])['trusted'] === 1, 'choices' => array_map('i18n_t', FCM_REACTIONS)];
}
function fcm_kiosk(): bool { require_once __DIR__ . '/partages_famille.php'; return pf_main_kiosk(); }

/* ═════════════════ les droits d'un lecteur ═════════════════ */

/** Ce qu'un compte voit, calculé une fois par demande : les fiches qu'il ne voit pas en entier, et leurs noms. */
final class FcmReader
{
    public readonly ?array $scope;
    /** @var array<int,string> id => 'first' | 'living' | 'none' (absent : vue en entier) */
    public readonly array $less;
    private array $names;
    private array $near = [];
    private array $targets = [];

    /** $hidden : les personnes cachées de 📤 la copie partagée, qui compte aussi les décès récents (death_cutoff_year), pas fc_hidden() ; elles s'ajoutent */
    public function __construct(public readonly PDO $pdo, public readonly array $a, ?array $hidden = null)
    {
        require_once __DIR__ . '/donnees_plus.php';
        $less = [];
        $this->scope = fc_scope_ids($pdo, $a);
        if (($a['role'] ?? '') !== 'gerer') {
            $hidden = ($hidden ?? []) + fc_hidden($pdo);
            foreach ($pdo->query('SELECT id FROM main.persons')->fetchAll(PDO::FETCH_COLUMN) as $id) {
                $m = fc_mode_of($a, (int) $id, $this->scope, $hidden[(int) $id] ?? '');
                if ($m !== 'full') { $less[(int) $id] = $m; }
            }
        }
        $this->less = $less;
        $this->names = $less ? dplus_names_of($pdo, array_keys($less)) : [];
    }
    public function all(): bool { return ($this->a['role'] ?? '') === 'gerer'; }
    public function full(int $pid): bool { return !isset($this->less[$pid]) && fc_mode($this->pdo, $this->a, $pid, $this->scope, true) === 'full'; }

    /** ce texte nomme-t-il quelqu'un que ce compte ne voit pas ? $near : les fiches de la page (leurs proches cachés comptent par le seul prénom) */
    public function names(string $txt, array $near = []): bool
    {
        if (!$this->less || $txt === '') { return false; }
        if (dplus_names_hit($txt, $this->names)) { return true; }
        $f = dplus_fold($txt);
        foreach ($this->nearFirsts($near) as $w) { if (str_contains($f, ' ' . $w . ' ')) { return true; } }
        return false;
    }
    /** les prénoms des très proches cachés de ces fiches (parents, conjoints, enfants, frères et sœurs), sauf s'ils sont aussi ceux d'un proche visible */
    private function nearFirsts(array $ids): array
    {
        $out = [];
        foreach (array_slice(array_unique(array_map('intval', $ids)), 0, 40) as $pid) {
            if (!isset($this->near[$pid])) {
                $fam = $this->pdo->prepare('SELECT f.id, f.partner1_id, f.partner2_id FROM main.families f WHERE f.partner1_id=:p OR f.partner2_id=:p OR f.id IN (SELECT family_id FROM main.family_children WHERE child_id=:p)');
                $fam->execute([':p' => $pid]);
                $kids = $this->pdo->prepare('SELECT child_id FROM main.family_children WHERE family_id=?');
                $rel = [$pid => true];
                foreach ($fam->fetchAll(PDO::FETCH_ASSOC) as $r) {
                    $rel[(int) $r['partner1_id']] = true; $rel[(int) $r['partner2_id']] = true;
                    $kids->execute([(int) $r['id']]); foreach ($kids->fetchAll(PDO::FETCH_COLUMN) as $c) { $rel[(int) $c] = true; }
                }
                unset($rel[0]);
                $hid = []; $seen = [];
                $n = $this->pdo->prepare('SELECT first_name FROM main.persons WHERE id=?');
                foreach (array_keys($rel) as $id) {
                    $m = $this->less[$id] ?? 'full';
                    if ($m === 'first') { continue; } // « prénom seulement » : ce prénom lui est montré
                    $n->execute([$id]);
                    $w = explode(' ', trim(dplus_fold(fc_first((string) $n->fetchColumn()))))[0];
                    if (mb_strlen($w) < 2) { continue; }
                    if ($m === 'full') { $seen[$w] = true; } else { $hid[$w] = true; }
                }
                $this->near[$pid] = array_map('strval', array_keys(array_diff_key($hid, $seen)));
            }
            array_push($out, ...$this->near[$pid]);
        }
        return array_values(array_unique($out));
    }
    /** un titre : tel quel, ou un mot neutre s'il nomme quelqu'un que ce compte ne voit pas */
    public function title(string $t, string $neutral, array $near = []): string
    {
        $t = trim($t);
        return $t === '' || $this->names($t, $near) ? $neutral : $t;
    }
    /** un long texte (récit, transcription) : phrase par phrase, un passage qui nomme quelqu'un de caché est retiré */
    public function passages(string $txt, array $near = []): string
    {
        $txt = trim(str_replace(["\r\n", "\r"], "\n", $txt));
        if (!$this->names($txt, $near)) { return $txt; }
        $p = preg_split('/(\n+|(?<=[.!?…])\s+)/u', $txt, -1, PREG_SPLIT_DELIM_CAPTURE) ?: [$txt];
        $bad = [];
        for ($i = 0; $i < count($p); $i += 2) {
            if ($this->names($p[$i], $near)) { $bad[$i] = true; }
            // « … d'Hélène ⏎ MAZAUD » : un nom coupé entre deux lignes
            elseif ($i >= 2 && !isset($bad[$i - 2]) && $this->names($p[$i - 2] . ' ' . $p[$i], $near)) { $bad[$i - 2] = $bad[$i] = true; }
        }
        $mark = '[' . i18n_t('passage retiré') . ']';
        foreach ($bad as $i => $_) { $p[$i] = $mark; }
        $out = implode('', $p);
        // un nom éparpillé sur plus de deux lignes : rien n'est montré plutôt que d'en laisser deviner un
        return $this->names(str_replace($mark, ' ', $out), $near) ? $mark : $out;
    }
    /** la page commentée vue par ce compte, ou null (la même chose que si elle n'existait pas) */
    public function target(string $kind, int $id): ?array
    {
        $k = $kind . ':' . $id;
        if (!array_key_exists($k, $this->targets)) { $this->targets[$k] = fcm_target($this, $kind, $id); }
        return $this->targets[$k];
    }
}

function fcm_plain(string $html): string
{
    $t = (string) preg_replace('#<(br|/p|/div|/li|/h\d)\b[^>]*>#i', "\n", $html);
    return trim((string) preg_replace("/\n{3,}/", "\n\n", str_replace("\r", '', html_entity_decode(strip_tags($t), ENT_QUOTES | ENT_HTML5, 'UTF-8'))));
}
/** les récits, souvenirs et transcriptions : aux comptes qui voient les notes (au départ), à tous, ou à personne (réglage) */
function fcm_texts_ok(PDO $pdo, array $a): bool
{
    if (($a['role'] ?? '') === 'gerer') { return true; }
    return match (fc_settings($pdo)['textes']) { 'tous' => true, 'non' => false, default => (int) ($a['can_notes'] ?? 0) === 1 };
}
/** photo ou document ? la même règle que partout (picker_media_sort_sql) */
function fcm_is_doc(PDO $pdo, int $mid): bool
{
    static $sql = null;
    if ($sql === null) { require_once __DIR__ . '/picker.php'; if (function_exists('picker_register')) { picker_register($pdo); } $sql = 'SELECT ' . picker_media_sort_sql($pdo) . ' FROM main.media m WHERE m.id=?'; }
    $s = $pdo->prepare($sql); $s->execute([$mid]);
    return (string) $s->fetchColumn() === 'document';
}
/** le texte d'un acte : la case du document, sinon ses actes de l'Atelier de transcription */
function fcm_media_text(PDO $pdo, int $mid): string
{
    $s = $pdo->prepare('SELECT transcription FROM main.media WHERE id=?'); $s->execute([$mid]);
    $t = fcm_plain((string) $s->fetchColumn());
    if ($t === '' && fc_has_table($pdo, 'act_transcriptions')) {
        $s = $pdo->prepare('SELECT body FROM main.act_transcriptions WHERE media_id=? ORDER BY id'); $s->execute([$mid]);
        $t = trim(implode("\n\n", array_filter(array_map(static fn($b) => fcm_plain((string) $b), $s->fetchAll(PDO::FETCH_COLUMN)))));
    }
    return mb_substr($t, 0, 60000);
}

function fcm_target(FcmReader $r, string $kind, int $id): ?array
{
    if ($id <= 0 || !in_array($kind, FCM_KINDS, true)) { return null; }
    $pdo = $r->pdo; $a = $r->a;
    if ($kind === 'fiche') { return $r->full($id) ? ['kind' => $kind, 'id' => $id, 'icon' => '👤', 'title' => fc_label($pdo, $id, true), 'people' => [$id], 'text' => ''] : null; }
    if ($kind === 'media' || $kind === 'transcription') {
        $m = fc_media_ok($pdo, $a, $id, $r->scope);
        if (!$m) { return null; }
        $who = array_values(array_filter(fc_media_people($pdo, $id), static fn($p) => $p > 0));
        $doc = fcm_is_doc($pdo, $id);
        $title = $r->title((string) $m['title'], i18n_t($doc ? 'Document' : 'Photo'), $who);
        if ($kind === 'media') { return ['kind' => $kind, 'id' => $id, 'icon' => $doc ? '📄' : '🖼', 'title' => $title, 'people' => $who, 'text' => '', 'doc' => $doc, 'media' => $id]; }
        if (!fcm_texts_ok($pdo, $a)) { return null; }
        $t = fcm_media_text($pdo, $id);
        return $t === '' ? null : ['kind' => $kind, 'id' => $id, 'icon' => '📜', 'title' => i18n_t('Transcription : {t}', ['t' => $title]), 'people' => $who, 'text' => $r->passages($t, $who), 'media' => $id];
    }
    if (!fcm_texts_ok($pdo, $a)) { return null; }
    if ($kind === 'recit') {
        if (!$r->full($id) || !fc_has_table($pdo, 'person_biographies')) { return null; }
        $s = $pdo->prepare('SELECT text FROM main.person_biographies WHERE person_id=?'); $s->execute([$id]);
        $t = fcm_plain((string) $s->fetchColumn());
        if (!$r->all() && function_exists('bio_strip_private')) { $t = bio_strip_private($t); } // les phrases tirées d'un événement 🔒
        return $t === '' ? null : ['kind' => $kind, 'id' => $id, 'icon' => '📖', 'title' => i18n_t('Le récit de {n}', ['n' => fc_label($pdo, $id, true)]), 'people' => [$id], 'text' => $r->passages($t, [$id])];
    }
    // un souvenir : seulement si toutes les personnes qui y sont reliées sont visibles
    if (!fc_has_table($pdo, 'family_memories') || !fc_has_table($pdo, 'family_memory_people')) { return null; }
    $s = $pdo->prepare('SELECT title, content FROM main.family_memories WHERE id=?'); $s->execute([$id]); $m = $s->fetch(PDO::FETCH_ASSOC);
    if (!$m) { return null; }
    $s = $pdo->prepare('SELECT DISTINCT person_id FROM main.family_memory_people WHERE memory_id=?'); $s->execute([$id]);
    $who = array_map('intval', $s->fetchAll(PDO::FETCH_COLUMN));
    if (!$who) { return null; }
    foreach ($who as $p) { if (!$r->full($p)) { return null; } }
    return ['kind' => $kind, 'id' => $id, 'icon' => '🕯', 'title' => $r->title(fcm_plain((string) $m['title']), i18n_t('Un souvenir'), $who), 'people' => $who, 'text' => $r->passages(fcm_plain((string) $m['content']), $who)];
}

/** Les récits, souvenirs, documents et transcriptions autour d'une fiche (déjà visible) : la liste sous la fiche. */
function fcm_person_pages(PDO $pdo, array $a, int $pid, array $photos): array
{
    $r = new FcmReader($pdo, $a);
    $out = [];
    $add = static function (?array $t) use (&$out): void { if ($t) { $out[] = ['kind' => $t['kind'], 'id' => $t['id'], 'icon' => $t['icon'], 'title' => $t['title']]; } };
    $add($r->target('recit', $pid));
    if (fc_has_table($pdo, 'family_memory_people')) {
        $s = $pdo->prepare('SELECT DISTINCT memory_id FROM main.family_memory_people WHERE person_id=? ORDER BY memory_id LIMIT 60'); $s->execute([$pid]);
        foreach ($s->fetchAll(PDO::FETCH_COLUMN) as $id) { $add($r->target('souvenir', (int) $id)); }
    }
    $titles = [];
    foreach ($photos as $p) {
        $t = $r->target('media', (int) $p['id']); if (!$t) { continue; }
        $titles[(int) $p['id']] = $t['title'];
        if ($t['doc']) { $add($t); }
        $add($r->target('transcription', (int) $p['id']));
    }
    return ['pages' => $out, 'titles' => $titles];
}

/* ═════════════════ lire un fil ═════════════════ */

function fcm_author(array $p, int $me): string
{
    if ((string) $p['origin'] === 'moi') { return i18n_t(FCM_OWNER_NAME); }
    if ($me > 0 && (int) $p['account_id'] === $me) { return i18n_t('toi'); }
    $f = fc_first((string) $p['author']);
    return $f !== '' ? $f : i18n_t('un proche');
}
/** ce message paraît-il pour ce lecteur ? (la page, puis le texte, puis le message auquel il répond) */
function fcm_shown(FcmReader $r, array $p, array $byId = []): bool
{
    $me = (int) ($r->a['id'] ?? 0);
    $own = $me > 0 && (int) $p['account_id'] === $me;
    if ($p['status'] !== 'publie' && !($own && $p['status'] === 'attente')) { return false; }
    $near = [];
    if ((string) $p['target_kind'] !== '') { $t = $r->target((string) $p['target_kind'], (int) $p['target_id']); if (!$t) { return false; } $near = $t['people']; }
    if (!$own && $r->names($p['kind'] === 'reaction' ? '' : $p['body'] . ' · ' . $p['quote'], $near)) { return false; }
    if ((int) $p['parent_id'] > 0) {
        $q = $byId[(int) $p['parent_id']] ?? fcm_post($r->pdo, (int) $p['parent_id']);
        if (!$q || (int) $q['parent_id'] > 0 || !fcm_shown($r, $q)) { return false; }
    }
    return true;
}
function fcm_post(PDO $pdo, int $id): ?array
{
    if ($id <= 0 || !fcm_ready($pdo)) { return null; }
    $s = $pdo->prepare('SELECT * FROM fcm_posts WHERE id=?'); $s->execute([$id]);
    $r = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    return $r ?: null;
}
function fcm_out(FcmReader $r, array $p): array
{
    $me = (int) ($r->a['id'] ?? 0);
    return ['id' => (int) $p['id'], 'who' => fcm_author($p, $me), 'mine' => $me > 0 && (int) $p['account_id'] === $me, 'text' => (string) $p['body'], 'quote' => (string) $p['quote'], 'at' => (int) $p['created_ts'], 'pending' => $p['status'] === 'attente'];
}
function fcm_thread(FcmReader $r, string $kind, int $id): array
{
    $t = $r->target($kind, $id);
    if (!$t) { throw new FcRefuse(FCM_NOT_FOUND, 404); }
    $on = ['c' => fcm_on($r->pdo, 'commentaires'), 'r' => fcm_on($r->pdo, 'reactions')];
    $items = []; $reacts = []; $mine = '';
    if (fcm_ready($r->pdo)) {
        $s = $r->pdo->prepare("SELECT * FROM fcm_posts WHERE target_kind=? AND target_id=? AND status IN ('publie','attente') ORDER BY created_ts, id LIMIT 1000"); $s->execute([$kind, $id]);
        $by = []; foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $p) { $by[(int) $p['id']] = $p; }
        foreach ($by as $pid => $p) {
            if (!fcm_shown($r, $p, $by)) { continue; }
            if ($p['kind'] === 'reaction') {
                if (!$on['r'] || !isset(FCM_REACTIONS[$p['body']])) { continue; }
                $o = fcm_out($r, $p);
                if ($o['mine']) { $mine = (string) $p['body']; }
                $reacts[] = ['react' => (string) $p['body'], 'who' => $o['who'], 'mine' => $o['mine'], 'pending' => $o['pending']];
            } elseif ($p['kind'] === 'commentaire' && $on['c']) {
                $par = (int) $p['parent_id'];
                if ($par === 0) { $items[$pid] = fcm_out($r, $p) + ['replies' => []]; } elseif (isset($items[$par])) { $items[$par]['replies'][] = fcm_out($r, $p); }
            }
        }
    }
    return ['page' => ['kind' => $kind, 'id' => $id, 'icon' => $t['icon'], 'title' => $t['title'], 'quote' => $t['text'] !== ''], 'comments' => array_values($items), 'reactions' => $reacts, 'mine' => $mine];
}
/** la page entière d'un récit, d'un souvenir, d'une photo, d'un document ou d'une transcription */
function fcm_page(FcmReader $r, string $kind, int $id): array
{
    $t = $r->target($kind, $id);
    if (!$t || $kind === 'fiche') { throw new FcRefuse(FCM_NOT_FOUND, 404); }
    return ['page' => ['kind' => $kind, 'id' => $id, 'icon' => $t['icon'], 'title' => $t['title'], 'text' => $t['text'], 'media' => (int) ($t['media'] ?? 0),
        'transcription' => $kind === 'media' && $r->target('transcription', $id) !== null, 'people' => array_values(array_filter(array_map(static fn($p) => fc_rel($r->pdo, $r->a, $p, $r->scope), array_slice($t['people'], 0, 30))))]];
}
/** 📌 le tableau : épinglées d'abord, puis les plus récentes */
function fcm_board(FcmReader $r, int $max = 60): array
{
    if (!fcm_on($r->pdo, 'annonces') || !fcm_ready($r->pdo)) { return []; }
    $out = [];
    foreach ($r->pdo->query("SELECT * FROM fcm_posts WHERE kind='annonce' AND status IN ('publie','attente') ORDER BY pinned DESC, created_ts DESC, id DESC LIMIT 300")->fetchAll(PDO::FETCH_ASSOC) as $p) {
        if (!fcm_shown($r, $p)) { continue; }
        $t = (string) $p['target_kind'] !== '' ? $r->target((string) $p['target_kind'], (int) $p['target_id']) : null;
        $out[] = fcm_out($r, $p) + ['pinned' => (int) $p['pinned'] === 1, 'ts' => (int) $p['pub_ts'], 'page' => $t ? ['kind' => $t['kind'], 'id' => $t['id'], 'icon' => $t['icon'], 'title' => $t['title'], 'media' => $t['kind'] === 'media' ? $t['id'] : 0] : null];
        if (count($out) >= $max) { break; }
    }
    return $out;
}

/* ═════════════════ 🗞️ Quoi de neuf ? ═════════════════ */

/** depuis quand : la visite d'avant (rien n'est écrit ici ; l'envoi « visite » note la venue) */
function fcm_since(PDO $pdo, array $a): array
{
    $v = fcm_account_row($pdo, (int) $a['id']); $now = fc_now();
    if ($v['last_ts'] === 0) { return [$now - FCM_FIRST_DAYS * 86400, true]; }
    if ($now - $v['last_ts'] > FCM_VISIT_GAP) { return [$v['last_ts'], false]; }
    return $v['since_ts'] > 0 ? [$v['since_ts'], false] : [$now - FCM_FIRST_DAYS * 86400, true];
}
function fcm_visit(PDO $pdo, array $a): array
{
    if (fcm_kiosk()) { return ['ok' => true]; }
    fcm_schema($pdo);
    $v = fcm_account_row($pdo, (int) $a['id']); $now = fc_now();
    $since = $v['last_ts'] === 0 ? 0 : ($now - $v['last_ts'] > FCM_VISIT_GAP ? $v['last_ts'] : $v['since_ts']);
    $pdo->prepare('INSERT INTO fcm_accounts(account_id, since_ts, last_ts) VALUES(?,?,?) ON CONFLICT(account_id) DO UPDATE SET since_ts=excluded.since_ts, last_ts=excluded.last_ts')->execute([(int) $a['id'], $since, $now]);
    return ['ok' => true];
}

/** ce qui a changé depuis $since, seulement ce que ce lecteur a le droit de voir */
function fcm_news(FcmReader $r, int $since, bool $own = true): array
{
    $pdo = $r->pdo; $me = (int) ($r->a['id'] ?? 0); $from = gmdate('Y-m-d H:i:s', $since); $S = [];
    $put = static function (string $k, array $x) use (&$S): bool { if (count($S[$k] ?? []) >= 40) { return false; } $S[$k][] = $x; return true; };
    $ref = static fn(array $t): array => ['kind' => $t['kind'], 'id' => $t['id'], 'icon' => $t['icon'], 'title' => $t['title'], 'media' => $t['kind'] === 'media' ? $t['id'] : 0];
    if (fcm_ready($pdo)) {
        $q = $pdo->prepare("SELECT * FROM fcm_posts WHERE kind='commentaire' AND status='publie' AND pub_ts>? ORDER BY pub_ts DESC, id DESC LIMIT 400"); $q->execute([$since]);
        if (fcm_on($pdo, 'commentaires')) {
            foreach ($q->fetchAll(PDO::FETCH_ASSOC) as $p) {
                if ($me > 0 && (int) $p['account_id'] === $me) { continue; }
                if (!fcm_shown($r, $p)) { continue; }
                $par = (int) $p['parent_id'] ? fcm_post($pdo, (int) $p['parent_id']) : null;
                $mine = $own && $me > 0 && $par && (int) $par['account_id'] === $me;
                $put($mine ? 'reponses' : 'commentaires', ['text' => mb_substr((string) $p['body'], 0, 200), 'who' => fcm_author($p, $me), 'page' => $ref($r->target((string) $p['target_kind'], (int) $p['target_id'])), 'at' => (int) $p['pub_ts']]);
            }
        }
        foreach (fcm_board($r) as $b) { if ($b['ts'] > $since && !$b['pending'] && !$b['mine']) { $put('annonces', ['text' => $b['text'], 'who' => $b['who'], 'page' => $b['page'], 'at' => $b['ts']]); } }
    }
    $q = $pdo->prepare('SELECT id FROM media WHERE created_at>? ORDER BY id DESC LIMIT 2000'); $q->execute([$from]);
    foreach ($q->fetchAll(PDO::FETCH_COLUMN) as $id) { if (($t = $r->target('media', (int) $id)) && !$put($t['doc'] ? 'documents' : 'photos', ['page' => $ref($t)])) { break; } }
    $q = $pdo->prepare('SELECT id FROM persons WHERE created_at>? ORDER BY id DESC LIMIT 2000'); $q->execute([$from]);
    foreach ($q->fetchAll(PDO::FETCH_COLUMN) as $id) { if (($t = $r->target('fiche', (int) $id)) && !$put('personnes', ['page' => $ref($t), 'years' => fc_years($pdo, (int) $id)])) { break; } }
    if (fcm_texts_ok($pdo, $r->a)) {
        foreach ([['person_biographies', 'person_id', 'recit', 'recits'], ['family_memories', 'id', 'souvenir', 'recits'], ['act_transcriptions', 'media_id', 'transcription', 'documents']] as [$tab, $col, $kind, $key]) {
            if (!fc_has_table($pdo, $tab)) { continue; }
            $q = $pdo->prepare("SELECT DISTINCT $col FROM main.$tab WHERE updated_at>? AND $col IS NOT NULL ORDER BY $col DESC LIMIT 500"); $q->execute([$from]);
            foreach ($q->fetchAll(PDO::FETCH_COLUMN) as $id) { if ($t = $r->target($kind, (int) $id)) { $put($key, ['page' => $ref($t)]); } }
        }
    }
    $n = array_map('count', $S);
    return ['since' => $since, 'sections' => (object) $S, 'counts' => (object) $n, 'total' => array_sum($n)];
}
/** famille.php GET nouveautes : ce qui est neuf, et où en sont mes propres messages */
function fcm_guest_news(FcmReader $r): array
{
    $pdo = $r->pdo; $a = $r->a;
    $days = is_numeric($_GET['jours'] ?? null) ? (int) $_GET['jours'] : 0;
    [$since, $first] = $days > 0 ? [fc_now() - min(366, $days) * 86400, false] : fcm_since($pdo, $a);
    $out = fcm_news($r, $since) + ['first' => $first, 'days' => $days, 'mine' => [], 'baskets' => 0];
    if (fcm_ready($pdo)) {
        $s = $pdo->prepare("SELECT * FROM fcm_posts WHERE account_id=? AND kind<>'reaction' AND status<>'retire' ORDER BY created_ts DESC, id DESC LIMIT 60"); $s->execute([(int) $a['id']]);
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $p) {
            $t = (string) $p['target_kind'] !== '' ? $r->target((string) $p['target_kind'], (int) $p['target_id']) : null;
            $out['mine'][] = ['id' => (int) $p['id'], 'kind' => (string) $p['kind'], 'text' => (string) $p['body'], 'status' => $p['status'] === 'supprime' ? 'refuse' : (string) $p['status'], 'note' => (string) $p['decision_note'], 'at' => (int) $p['created_ts'],
                'page' => $t ? ['kind' => $t['kind'], 'id' => $t['id'], 'icon' => $t['icon'], 'title' => $t['title']] : null];
        }
    }
    require_once __DIR__ . '/partages_famille.php'; // 📥 les paniers reçus pas encore ouverts : seulement leur nombre
    if (pf_has_table($pdo, 'cx_shares') && in_array('read_ts', array_column($pdo->query('PRAGMA table_info(cx_shares)')->fetchAll(PDO::FETCH_ASSOC), 'name'), true)) {
        $s = $pdo->prepare('SELECT count(*) FROM cx_shares WHERE account_id=? AND dismissed_ts=0 AND read_ts=0'); $s->execute([(int) $a['id']]); $out['baskets'] = (int) $s->fetchColumn();
    }
    return $out;
}

/* ═════════════════ famille.php : la porte des proches ═════════════════ */

function fcm_guest_read(PDO $pdo, array $a, string $action): array
{
    $r = new FcmReader($pdo, $a);
    $kind = is_string($_GET['kind'] ?? null) ? (string) $_GET['kind'] : ''; $id = (int) (is_numeric($_GET['id'] ?? null) ? $_GET['id'] : 0);
    return match ($action) {
        'fil' => fcm_thread($r, $kind, $id),
        'page' => fcm_page($r, $kind, $id),
        'nouveautes' => fcm_guest_news($r),
        default => ['items' => fcm_board($r)],
    };
}

function fcm_guest_write(PDO $pdo, array $a, array $dev, string $action, array $p): array
{
    if ($action === 'visite') { return fcm_visit($pdo, $a); }
    if (!fc_can($a, 'proposer')) { throw new FcRefuse('Ce compte peut seulement regarder.', 403); }
    if (fcm_kiosk()) { throw new FcRefuse('L’ordinateur est en mode consultation : rien ne peut être changé.', 423); }
    fcm_schema($pdo);
    begin_fc_tx($pdo);
    try {
        $out = match ($action) {
            'commenter' => fcm_guest_comment($pdo, $a, $dev, $p),
            'reagir' => fcm_guest_react($pdo, $a, $dev, $p),
            'annoncer' => fcm_guest_notice($pdo, $a, $dev, $p),
            'message_retirer' => fcm_guest_withdraw($pdo, $a, $p),
            default => throw new FcRefuse('Refusé.', 403),
        };
        $pdo->commit();
        return ['ok' => true] + $out;
    } catch (Throwable $e) { if ($pdo->inTransaction()) { $pdo->rollBack(); } throw $e; }
}
/** au plus FC_RATE_HOUR envois par heure et FC_MAX_PENDING en attente, par compte (dans la transaction : deux envois en même temps ne passent pas à côté) */
function fcm_limits(PDO $pdo, array $a): void
{
    $s = $pdo->prepare('SELECT count(*) FROM fcm_posts WHERE account_id=? AND created_ts>?'); $s->execute([(int) $a['id'], fc_now() - 3600]);
    if ((int) $s->fetchColumn() >= FC_RATE_HOUR) { header('Retry-After: 900'); throw new FcRefuse('Beaucoup de messages d’un coup : attends un peu, puis continue.', 429); }
    $s = $pdo->prepare("SELECT count(*) FROM fcm_posts WHERE account_id=? AND status='attente'"); $s->execute([(int) $a['id']]);
    if ((int) $s->fetchColumn() >= FC_MAX_PENDING) { throw new FcRefuse('Beaucoup de messages attendent déjà : la personne qui tient l’arbre doit d’abord les regarder.', 429); }
}
/** nomme-t-il une personne vivante ou confidentielle ? (jamais d'accord automatique ; prévenu sur l'écran du propriétaire) */
function fcm_names_hidden(PDO $pdo, string $txt): bool
{
    require_once __DIR__ . '/donnees_plus.php';
    static $idx = null;
    if ($idx === null) { $idx = dplus_hidden_names($pdo); }
    return $txt !== '' && dplus_names_hit($txt, $idx);
}
function fcm_insert(PDO $pdo, array $v): int
{
    $v += ['created_ts' => fc_now()];
    $pdo->prepare('INSERT INTO fcm_posts(' . implode(',', array_keys($v)) . ') VALUES(' . implode(',', array_fill(0, count($v), '?')) . ')')->execute(array_values($v));
    return (int) $pdo->lastInsertId();
}
/** les colonnes communes d'un envoi : l'auteur, l'appareil, et « en attente » (ou publié tout de suite pour un compte de confiance) */
function fcm_stamp(PDO $pdo, array $a, array $dev, string $txt): array
{
    $auto = fcm_account_row($pdo, (int) $a['id'])['trusted'] === 1 && !fcm_names_hidden($pdo, $txt);
    return ['account_id' => (int) $a['id'], 'author' => mb_substr((string) $a['name'], 0, 80), 'device_name' => mb_substr((string) ($dev['name'] ?? ''), 0, 40),
        'status' => $auto ? 'publie' : 'attente', 'auto' => $auto ? 1 : 0, 'pub_ts' => $auto ? fc_now() : 0];
}
function fcm_target_in(FcmReader $r, array $p): array
{
    $t = $r->target(is_string($p['kind'] ?? null) ? $p['kind'] : '', (int) (is_numeric($p['id'] ?? null) ? $p['id'] : 0));
    if (!$t) { throw new FcRefuse(FCM_NOT_FOUND, 404); }
    return $t;
}
function fcm_guest_comment(PDO $pdo, array $a, array $dev, array $p): array
{
    if (!fcm_on($pdo, 'commentaires')) { throw new FcRefuse('Les commentaires sont fermés.', 403); }
    fcm_limits($pdo, $a);
    $r = new FcmReader($pdo, $a);
    $t = fcm_target_in($r, $p);
    if (mb_strlen(is_string($p['text'] ?? null) ? $p['text'] : '') > FCM_TEXT_MAX * 2) { throw new FcRefuse('Ce message est trop long.'); }
    $txt = fc_text($p['text'] ?? '', FCM_TEXT_MAX);
    if ($txt === '') { throw new FcRefuse('Écris ton commentaire.'); }
    $par = (int) (is_numeric($p['parent'] ?? null) ? $p['parent'] : 0);
    if ($par) {
        $q = fcm_post($pdo, $par);
        if (!$q || $q['kind'] !== 'commentaire' || $q['target_kind'] !== $t['kind'] || (int) $q['target_id'] !== $t['id'] || !fcm_shown($r, $q)) { throw new FcRefuse(FCM_NOT_FOUND, 404); }
        if ((int) $q['parent_id']) { $par = (int) $q['parent_id']; } // un seul niveau de réponses
    }
    // le passage visé doit être un morceau du texte que ce compte voit
    $quote = fc_line($p['quote'] ?? '', FCM_QUOTE_MAX);
    if ($quote !== '' && !str_contains(mb_strtolower(fc_line($t['text'], 100000)), mb_strtolower($quote))) { throw new FcRefuse('Ce passage n’est pas dans le texte : copie-le tel quel.'); }
    $st = fcm_stamp($pdo, $a, $dev, $txt . ' · ' . $quote);
    $id = fcm_insert($pdo, ['kind' => 'commentaire', 'target_kind' => $t['kind'], 'target_id' => $t['id'], 'parent_id' => $par, 'body' => $txt, 'quote' => $quote] + $st);
    fc_journal_add($pdo, $a, 'commentaire', (int) ($t['people'][0] ?? 0), $t['title'], '« ' . mb_substr($txt, 0, 120) . ' »');
    return ['id' => $id, 'pending' => $st['status'] === 'attente'];
}
/** une réaction par compte et par page ; la même une 2e fois (ou vide) la retire */
function fcm_guest_react(PDO $pdo, array $a, array $dev, array $p): array
{
    if (!fcm_on($pdo, 'reactions')) { throw new FcRefuse('Les réactions sont fermées.', 403); }
    $t = fcm_target_in(new FcmReader($pdo, $a), $p);
    $w = is_string($p['react'] ?? null) ? $p['react'] : '';
    if ($w !== '' && !isset(FCM_REACTIONS[$w])) { throw new FcRefuse('Réaction inconnue.'); }
    $s = $pdo->prepare("SELECT id FROM fcm_posts WHERE kind='reaction' AND account_id=? AND target_kind=? AND target_id=? ORDER BY id LIMIT 1"); $s->execute([(int) $a['id'], $t['kind'], $t['id']]);
    $old = (int) $s->fetchColumn(); $s->closeCursor();
    if ($w === '') { if ($old) { $pdo->prepare("UPDATE fcm_posts SET status='retire' WHERE id=?")->execute([$old]); } return ['react' => '', 'pending' => false]; }
    $st = fcm_stamp($pdo, $a, $dev, '');
    if ($old) { $pdo->prepare('UPDATE fcm_posts SET body=?, status=?, auto=?, pub_ts=?, decided_ts=0 WHERE id=?')->execute([$w, $st['status'], $st['auto'], $st['pub_ts'], $old]); }
    else { fcm_limits($pdo, $a); fcm_insert($pdo, ['kind' => 'reaction', 'target_kind' => $t['kind'], 'target_id' => $t['id'], 'body' => $w] + $st); }
    return ['react' => $w, 'pending' => $st['status'] === 'attente'];
}
function fcm_guest_notice(PDO $pdo, array $a, array $dev, array $p): array
{
    if (!fcm_on($pdo, 'annonces')) { throw new FcRefuse('Le tableau de la famille est fermé.', 403); }
    fcm_limits($pdo, $a);
    $raw = is_string($p['text'] ?? null) ? trim($p['text']) : '';
    if (mb_strlen($raw) > FCM_NOTICE_MAX) { throw new FcRefuse(i18n_t('Une annonce fait {n} lettres au plus.', ['n' => FCM_NOTICE_MAX])); }
    $txt = fc_text($raw, FCM_NOTICE_MAX);
    if ($txt === '') { throw new FcRefuse('Écris ton annonce.'); }
    $t = !empty($p['kind']) ? fcm_target_in(new FcmReader($pdo, $a), $p) : null;
    $st = fcm_stamp($pdo, $a, $dev, $txt);
    $id = fcm_insert($pdo, ['kind' => 'annonce', 'target_kind' => $t['kind'] ?? '', 'target_id' => $t['id'] ?? 0, 'body' => $txt] + $st);
    fc_journal_add($pdo, $a, 'annonce', 0, '', '« ' . mb_substr($txt, 0, 120) . ' »');
    return ['id' => $id, 'pending' => $st['status'] === 'attente'];
}
/** retirer son propre message (↶ pendant 10 min) */
function fcm_guest_withdraw(PDO $pdo, array $a, array $p): array
{
    $q = fcm_post($pdo, (int) (is_numeric($p['id'] ?? null) ? $p['id'] : 0));
    if (!$q || (int) $q['account_id'] !== (int) $a['id'] || $q['kind'] === 'reaction') { throw new FcRefuse('Introuvable.', 404); }
    if (empty($p['undo'])) {
        if (!in_array($q['status'], ['attente', 'publie'], true)) { throw new FcRefuse('Introuvable.', 404); }
        $pdo->prepare("UPDATE fcm_posts SET prev_status=status, status='retire', decided_ts=? WHERE id=?")->execute([fc_now(), (int) $q['id']]);
    } else {
        if ($q['status'] !== 'retire' || !in_array($q['prev_status'], ['attente', 'publie'], true) || (int) $q['decided_ts'] < fc_now() - FC_UNDO_GUEST_S) { throw new FcRefuse('Trop tard pour le remettre : écris-le de nouveau.', 409); }
        $pdo->prepare("UPDATE fcm_posts SET status=prev_status, prev_status='', decided_ts=0 WHERE id=?")->execute([(int) $q['id']]);
    }
    return ['id' => (int) $q['id']];
}

/* ═════════════════ l'ordinateur principal (api.php, fc_owner_dispatch) ═════════════════ */

const FCM_OWNER = ['id' => 0, 'role' => 'gerer', 'scope_kind' => 'tout', 'scope_person' => 0, 'living' => 'visibles', 'can_notes' => 1];

/** le nom d'une page pour le propriétaire (il voit tout) ; person : la fiche à ouvrir */
function fcm_owner_page(PDO $pdo, FcmReader $r, string $kind, int $id): ?array
{
    if ($kind === '') { return null; }
    $t = $r->target($kind, $id);
    if ($t) { return ['kind' => $kind, 'id' => $id, 'icon' => $t['icon'], 'title' => $t['title'], 'person' => (int) ($t['people'][0] ?? 0), 'media' => (int) ($t['media'] ?? 0)]; }
    if ($kind === 'recit' && $r->full($id)) { return ['kind' => $kind, 'id' => $id, 'icon' => '📖', 'title' => i18n_t('Le récit de {n}', ['n' => fc_label($pdo, $id, true)]), 'person' => $id, 'media' => 0, 'gone' => true]; } // récit effacé depuis : la fiche reste à ouvrir
    return ['kind' => $kind, 'id' => $id, 'icon' => '•', 'title' => i18n_t('Cette page n’existe plus, ou n’est plus montrée'), 'person' => 0, 'media' => 0, 'gone' => true];
}
/** le passage cité n'est-il plus dans le texte d'aujourd'hui ? Majuscules, accents, ponctuation et retours à la ligne ne comptent pas, ni ce que la copie avait retiré (« [nom retiré] », phrases 🔒) */
function fcm_quote_changed(FcmReader $r, string $kind, int $id, string $quote): bool
{
    if ($quote === '' || !in_array($kind, ['recit', 'souvenir', 'transcription'], true)) { return false; }
    $t = $r->target($kind, $id);
    if (!$t) { return true; }
    $parts = preg_split('/\[[^\[\]\n]{3,60}\]/u', $quote) ?: [$quote]; $last = count($parts) - 1;
    foreach (array_unique([$t['text'], bio_strip_private($t['text'])]) as $text) {
        $hay = dplus_fold($text); $at = 0; $ok = true;
        foreach ($parts as $i => $p) {
            $w = trim(dplus_fold($p));
            if ($i === $last && (str_ends_with($quote, '…') || mb_strlen($quote) >= FCM_QUOTE_MAX)) { $w = trim((string) preg_replace('/\S+$/u', '', $w)); } // passage coupé : son dernier mot peut l'être aussi
            if ($w === '') { continue; }
            $k = strpos($hay, $w, $at);
            if ($k === false) { $ok = false; break; }
            $at = $k + strlen($w);
        }
        if ($ok) { return false; }
    }
    return true;
}
function fcm_owner_state(PDO $pdo): array
{
    $r = new FcmReader($pdo, FCM_OWNER);
    $ready = fcm_ready($pdo);
    $out = ['settings' => array_intersect_key(fc_settings($pdo), array_flip(['commentaires', 'reactions', 'annonces', 'textes'])), 'reactions' => array_map('i18n_t', FCM_REACTIONS), 'pending' => fcm_pending_count($pdo), 'items' => [], 'accounts' => [], 'max_notice' => FCM_NOTICE_MAX];
    foreach (fc_has_table($pdo, 'fc_accounts') ? $pdo->query('SELECT id, name, role FROM fc_accounts WHERE removed_ts=0 ORDER BY name COLLATE NOCASE')->fetchAll(PDO::FETCH_ASSOC) : [] as $a) {
        $out['accounts'][] = ['id' => (int) $a['id'], 'name' => (string) $a['name'], 'role' => (string) $a['role'], 'trusted' => fcm_account_row($pdo, (int) $a['id'])['trusted'] === 1];
    }
    if (!$ready) { return $out; }
    $rows = $pdo->query("SELECT * FROM fcm_posts WHERE status='attente' ORDER BY created_ts, id LIMIT 500")->fetchAll(PDO::FETCH_ASSOC);
    array_push($rows, ...$pdo->query("SELECT * FROM fcm_posts WHERE status='publie' ORDER BY pinned DESC, pub_ts DESC, id DESC LIMIT 400")->fetchAll(PDO::FETCH_ASSOC));
    foreach ($rows as $p) {
        $par = (int) $p['parent_id'] ? fcm_post($pdo, (int) $p['parent_id']) : null;
        $out['items'][] = ['id' => (int) $p['id'], 'kind' => (string) $p['kind'], 'account' => (int) $p['account_id'], 'author' => $p['origin'] === 'moi' ? i18n_t('Toi') : (string) $p['author'], 'origin' => (string) $p['origin'], 'device' => (string) $p['device_name'],
            'text' => (string) $p['body'], 'quote' => (string) $p['quote'], 'quote_changed' => fcm_quote_changed($r, (string) $p['target_kind'], (int) $p['target_id'], (string) $p['quote']), 'at' => (int) $p['created_ts'], 'status' => (string) $p['status'], 'auto' => (int) $p['auto'] === 1, 'pinned' => (int) $p['pinned'] === 1, 'parent' => (int) $p['parent_id'],
            'reply_to' => $par ? mb_substr((string) $par['body'], 0, 120) : '', 'page' => fcm_owner_page($pdo, $r, (string) $p['target_kind'], (int) $p['target_id']),
            'names_hidden' => $p['kind'] !== 'reaction' && fcm_names_hidden($pdo, $p['body'] . ' · ' . $p['quote'])];
    }
    return $out;
}
/** 🗞️ la feuille « Quoi de neuf » d'un compte : exactement ce qu'il verrait (rien n'est envoyé) */
function fcm_owner_sheet(PDO $pdo, array $q): array
{
    $a = fc_has_table($pdo, 'fc_accounts') ? fc_account($pdo, (int) (is_numeric($q['account'] ?? null) ? $q['account'] : 0)) : null;
    if (!$a) { throw new LcndaBadInput('Choisis d’abord pour qui est la feuille.'); }
    require_once __DIR__ . '/visibilite.php';
    if (($a['role'] !== 'gerer' && function_exists('private_events_shadow') && !private_events_shadow($pdo)) || !vis_shadow($pdo, true, true)) { throw new RuntimeException('Les éléments confidentiels n’ont pas pu être retirés : rien n’a été préparé.'); }
    $days = is_numeric($q['days'] ?? null) ? max(0, min(3660, (int) $q['days'])) : 30;
    $v = fcm_account_row($pdo, (int) $a['id']);
    $since = $days > 0 ? fc_now() - $days * 86400 : ($v['last_ts'] ?: fc_now() - FCM_FIRST_DAYS * 86400);
    $n = fcm_news(new FcmReader($pdo, $a), $since);
    $f = $pdo->prepare('SELECT filename FROM media WHERE id=?'); // la vignette de la feuille (ordinateur principal seulement)
    foreach ($n['sections']->photos ?? [] as $i => $x) { $f->execute([(int) $x['page']['id']]); $n['sections']->photos[$i]['file'] = (string) $f->fetchColumn(); }
    return $n + ['account' => (string) $a['name'], 'title' => function_exists('glock_genealogy_name') ? glock_genealogy_name() : ''];
}

function fcm_snapshot(PDO $pdo, array $ids): array
{
    $out = [];
    foreach ($ids as $i) { if ($p = fcm_post($pdo, $i)) { $out[] = ['id' => $i, 'status' => $p['status'], 'pub_ts' => (int) $p['pub_ts'], 'pinned' => (int) $p['pinned'], 'note' => (string) $p['decision_note']]; } }
    return $out;
}
function fcm_ids(array $d): array
{
    $l = is_array($d['ids'] ?? null) ? $d['ids'] : [$d['id'] ?? 0];
    $l = array_values(array_unique(array_filter(array_map(static fn($x) => is_numeric($x) ? (int) $x : 0, $l), static fn($x) => $x > 0)));
    if (!$l) { throw new LcndaBadInput('Introuvable.'); }
    return array_slice($l, 0, 500);
}
/** fc_write {op: 'fcm_…'} (dans la transaction de fc_owner_dispatch) ; rend de quoi faire ↶ */
function fcm_owner_write(PDO $pdo, string $op, array $d): array
{
    fcm_schema($pdo);
    $now = fc_now();
    switch ($op) {
        case 'fcm_accept': case 'fcm_refuse': case 'fcm_delete':
            $ids = fcm_ids($d); $before = fcm_snapshot($pdo, $ids);
            $to = ['fcm_accept' => 'publie', 'fcm_refuse' => 'refuse', 'fcm_delete' => 'supprime'][$op]; $n = 0;
            $u = $pdo->prepare('UPDATE fcm_posts SET status=?, decided_ts=?, pub_ts=CASE WHEN ?=\'publie\' THEN ? ELSE pub_ts END, decision_note=? WHERE id=? AND status ' . ($op === 'fcm_delete' ? "IN ('attente','publie','refuse')" : "='attente'"));
            foreach ($before as $b) {
                $u->execute([$to, $now, $to, $now, fc_text($d['note'] ?? '', 500), $b['id']]);
                if ($u->rowCount()) { $n++; $p = fcm_post($pdo, $b['id']); if ($p['kind'] !== 'reaction') { fc_journal_add($pdo, null, ['publie' => 'com_ok', 'refuse' => 'com_non', 'supprime' => 'com_sup'][$to], 0, (string) $p['author'], '« ' . mb_substr((string) $p['body'], 0, 120) . ' »', 0, ''); } }
            }
            if (!$n) { throw new LcndaBadInput('Ce message a déjà été traité.'); }
            return ['n' => $n, 'before' => $before];
        case 'fcm_restore': // ↶ : remet exactement l'état d'avant (statuts connus seulement)
            $u = $pdo->prepare('UPDATE fcm_posts SET status=?, pub_ts=?, pinned=?, decision_note=?, decided_ts=0 WHERE id=?'); $n = 0;
            foreach (array_slice(is_array($d['before'] ?? null) ? $d['before'] : [], 0, 500) as $b) {
                if (!is_array($b) || !in_array($b['status'] ?? '', FCM_STATUS, true) || !is_numeric($b['id'] ?? null)) { continue; }
                $u->execute([$b['status'], max(0, min($now, (int) ($b['pub_ts'] ?? 0))), empty($b['pinned']) ? 0 : 1, fc_text($b['note'] ?? '', 500), (int) $b['id']]); $n += $u->rowCount();
            }
            return ['n' => $n];
        case 'fcm_pin':
            $ids = fcm_ids($d); $p = fcm_post($pdo, $ids[0]);
            if (!$p || $p['kind'] !== 'annonce' || $p['status'] !== 'publie') { throw new LcndaBadInput('Introuvable.'); }
            $before = fcm_snapshot($pdo, [$ids[0]]);
            $pdo->prepare('UPDATE fcm_posts SET pinned=? WHERE id=?')->execute([empty($d['pinned']) ? 0 : 1, $ids[0]]);
            return ['before' => $before];
        case 'fcm_say': // une réponse dans un fil, ou une annonce au tableau
            $par = (int) (is_numeric($d['parent'] ?? null) ? $d['parent'] : 0); $v = ['kind' => 'annonce', 'pinned' => empty($d['pinned']) ? 0 : 1];
            if ($par) {
                $q = fcm_post($pdo, $par);
                if (!$q || $q['kind'] !== 'commentaire' || $q['status'] !== 'publie') { throw new LcndaBadInput('Accepte d’abord ce commentaire, puis réponds.'); }
                $v = ['kind' => 'commentaire', 'target_kind' => $q['target_kind'], 'target_id' => (int) $q['target_id'], 'parent_id' => (int) $q['parent_id'] ?: $par];
            } elseif (is_string($d['kind'] ?? null) && $d['kind'] !== '') {
                $t = (new FcmReader($pdo, FCM_OWNER))->target($d['kind'], (int) (is_numeric($d['id'] ?? null) ? $d['id'] : 0));
                if (!$t) { throw new LcndaBadInput(FCM_NOT_FOUND); }
                $v += ['target_kind' => $t['kind'], 'target_id' => $t['id']];
            }
            $max = $par ? FCM_TEXT_MAX : FCM_NOTICE_MAX;
            $txt = fc_text($d['text'] ?? '', $max);
            if ($txt === '') { throw new LcndaBadInput('Écris ton message.'); }
            if (mb_strlen(trim((string) $d['text'])) > $max) { throw new LcndaBadInput(i18n_t('Un message fait {n} lettres au plus ici.', ['n' => $max])); }
            $id = fcm_insert($pdo, $v + ['body' => $txt, 'origin' => 'moi', 'status' => 'publie', 'pub_ts' => $now]);
            return ['id' => $id, 'names_hidden' => fcm_names_hidden($pdo, $txt)];
        case 'fcm_trust':
            $a = fc_account($pdo, (int) (is_numeric($d['account'] ?? null) ? $d['account'] : 0));
            if (!$a) { throw new LcndaBadInput('Introuvable.'); }
            if (!fc_can($a, 'proposer')) { throw new LcndaBadInput('Un compte 👁 lit seulement : il n’écrit pas de commentaire.'); }
            $was = fcm_account_row($pdo, (int) $a['id'])['trusted'];
            $pdo->prepare('INSERT INTO fcm_accounts(account_id, trusted) VALUES(?,?) ON CONFLICT(account_id) DO UPDATE SET trusted=excluded.trusted')->execute([(int) $a['id'], empty($d['trusted']) ? 0 : 1]);
            fc_journal_add($pdo, null, 'compte', 0, (string) $a['name'], empty($d['trusted']) ? 'accord à chaque message' : 'accord automatique', 0, '');
            return ['was' => $was];
        case 'fcm_copy_new': return fcm_copy_new($pdo, $d);
        case 'fcm_import_analyze': return fcm_import_read($pdo, $d);
        case 'fcm_import': return fcm_import($pdo, $d);
        case 'fcm_import_undo':
            $no = (int) (is_numeric($d['no'] ?? null) ? $d['no'] : 0);
            if ($no <= 0) { throw new LcndaBadInput('Rien à annuler.'); }
            $s = $pdo->prepare("DELETE FROM fcm_posts WHERE import_no=? AND origin='fichier'"); $s->execute([$no]);
            return ['removed' => $s->rowCount()];
        default: throw new LcndaBadInput('Opération inconnue.');
    }
}

/* ═════════════════ 📦 les commentaires par fichier ═════════════════ */

/** le repère d'une page dans la copie : une empreinte (HMAC) avec un secret gardé sur l'ordinateur ; aucun numéro ne part */
function fcm_key(string $secret, string $kind, int $id): string { return substr(hash_hmac('sha256', 'c|' . $kind . '|' . $id, $secret), 0, 16); }

function fcm_copy_new(PDO $pdo, array $d): array
{
    $token = bin2hex(random_bytes(10));
    $pdo->prepare('INSERT INTO fcm_copies(token, secret, title, created_ts) VALUES(?,?,?,?)')->execute([$token, bin2hex(random_bytes(24)), fc_line($d['title'] ?? '', 160), fc_now()]);
    return ['token' => $token];
}
function fcm_copy(PDO $pdo, string $token): ?array
{
    if (!preg_match('/^[a-f0-9]{20}$/', $token) || !fc_has_table($pdo, 'fcm_copies')) { return null; }
    $s = $pdo->prepare('SELECT * FROM fcm_copies WHERE token=?'); $s->execute([$token]);
    $r = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    return $r ?: null;
}
/** tous les numéros déjà donnés dans une table, effacés compris (au plus 300 000) : un commentaire sur un souvenir supprimé depuis n'est pas perdu */
function fcm_ids_ever(PDO $pdo, string $table): array
{
    if (!fc_has_table($pdo, $table)) { return []; }
    $s = $pdo->prepare('SELECT seq FROM main.sqlite_sequence WHERE name=?'); $s->execute([$table]);
    $max = max((int) $s->fetchColumn(), (int) $pdo->query("SELECT COALESCE(MAX(id),0) FROM main.$table")->fetchColumn());
    return $max > 0 ? range(1, min(300000, $max)) : [];
}
/** du code de page web (script, image, cadre, onclick=…) : la copie ne laisse écrire que du texte, ce fichier a donc été fabriqué. « <i> » ou « <3 » restent du texte, jamais interprétés. */
function fcm_has_code(string $s): bool
{
    return (bool) preg_match('~<\s*/?\s*(?:script|style|iframe|frame|object|embed|applet|link|meta|base|form|input|button|svg|math|img|image|video|audio|source|template|html|body)\b|<\s*a\s+[a-z-]+\s*=|<[^>]*\son[a-z]+\s*=|(?:java|vb)script\s*:|data\s*:\s*text/html~iu', $s);
}
/** Relit strictement le fichier renvoyé (rien n'est écrit) : sa forme, sa taille, sa copie, et chaque page visée. */
function fcm_import_read(PDO $pdo, array $d): array
{
    $raw = is_string($d['file'] ?? null) ? $d['file'] : '';
    if ($raw === '' || strlen($raw) > FCM_FILE_BYTES) { throw new LcndaBadInput('Ce fichier est vide ou trop gros pour un fichier de commentaires.'); }
    $j = json_decode($raw, true, 6);
    if (!is_array($j) || ($j['format'] ?? '') !== FCM_FORMAT || ($j['v'] ?? 0) !== 1 || !is_array($j['items'] ?? null) || !array_is_list($j['items'])) { throw new LcndaBadInput('Ce n’est pas un fichier de commentaires.'); }
    if (count($j['items']) > FCM_FILE_ITEMS) { throw new LcndaBadInput('Ce fichier contient trop de commentaires.'); }
    $c = fcm_copy($pdo, is_string($j['token'] ?? null) ? $j['token'] : '');
    if (!$c) { throw new LcndaBadInput('Ces commentaires ne viennent pas d’une copie faite avec cette généalogie.'); }
    $keys = [];
    foreach ($pdo->query('SELECT id FROM persons')->fetchAll(PDO::FETCH_COLUMN) as $id) { $keys[fcm_key($c['secret'], 'fiche', (int) $id)] = ['fiche', (int) $id]; }
    foreach ($pdo->query('SELECT id FROM media')->fetchAll(PDO::FETCH_COLUMN) as $id) { foreach (['media', 'transcription'] as $k) { $keys[fcm_key($c['secret'], $k, (int) $id)] = [$k, (int) $id]; } }
    foreach (['recit' => 'persons', 'souvenir' => 'family_memories'] as $k => $table) { foreach (fcm_ids_ever($pdo, $table) as $id) { $keys[fcm_key($c['secret'], $k, $id)] = [$k, $id]; } } // même effacés depuis : le commentaire est gardé
    $from = fc_line($j['from'] ?? '', 80);
    if (fcm_has_code($from)) { throw new LcndaBadInput('Ce n’est pas un fichier de commentaires.'); }
    $at = is_string($j['date'] ?? null) && preg_match('/^(\d{4})-(\d\d)-(\d\d)$/', $j['date'], $m) && checkdate((int) $m[2], (int) $m[3], (int) $m[1]) ? min(fc_now(), max((int) $c['created_ts'], gmmktime(12, 0, 0, (int) $m[2], (int) $m[3], (int) $m[1]))) : fc_now();
    $r = new FcmReader($pdo, FCM_OWNER);
    $has = $pdo->prepare('SELECT 1 FROM fcm_posts WHERE uid=?');
    $items = []; $unknown = 0; $already = 0; $bad = 0; $code = 0;
    foreach ($j['items'] as $x) {
        $k = is_array($x) && is_string($x['r'] ?? null) ? $x['r'] : '';
        $txt = is_array($x) ? fc_text($x['c'] ?? '', FCM_TEXT_MAX) : ''; $re = is_array($x) && is_string($x['e'] ?? null) ? $x['e'] : '';
        if (!preg_match('/^[a-f0-9]{16}$/', $k) || ($re !== '' && !isset(FCM_REACTIONS[$re])) || ($txt === '') === ($re === '')) { $bad++; continue; }
        if (isset($x['q']) && !is_string($x['q'])) { $bad++; continue; }
        if (!isset($keys[$k])) { $unknown++; continue; }
        [$kind, $id] = $keys[$k];
        $quote = $re === '' && in_array($kind, ['recit', 'souvenir', 'transcription'], true) ? fc_line($x['q'] ?? '', FCM_QUOTE_MAX) : ''; // le passage commenté
        if (fcm_has_code($txt) || fcm_has_code($quote)) { $code++; continue; }
        $uid = hash('sha256', implode('|', array_merge([$c['token'], mb_strtolower($from), $k, $re, $txt], $quote !== '' ? [$quote] : [])));
        $has->execute([$uid]); $dup = (bool) $has->fetchColumn(); $has->closeCursor();
        if ($dup || isset($items[$uid])) { $already++; continue; }
        $items[$uid] = ['uid' => $uid, 'kind' => $re !== '' ? 'reaction' : 'commentaire', 'text' => $re !== '' ? $re : $txt, 'quote' => $quote, 'quote_changed' => fcm_quote_changed($r, $kind, $id, $quote), 'page' => fcm_owner_page($pdo, $r, $kind, $id), 'names_hidden' => fcm_names_hidden($pdo, $quote === '' ? $txt : $txt . ' · ' . $quote)];
    }
    return ['from' => $from, 'at' => $at, 'title' => (string) $c['title'], 'items' => array_values($items), 'unknown' => $unknown, 'already' => $already, 'bad' => $bad, 'code' => $code];
}
function fcm_import(PDO $pdo, array $d): array
{
    $f = fcm_import_read($pdo, $d);
    $ch = is_array($d['choices'] ?? null) ? $d['choices'] : [];
    $no = (int) $pdo->query('SELECT COALESCE(MAX(import_no),0)+1 FROM fcm_posts')->fetchColumn();
    $n = ['accept' => 0, 'refuse' => 0, 'later' => 0];
    foreach ($f['items'] as $x) {
        $c = in_array($ch[$x['uid']] ?? '', ['accept', 'refuse'], true) ? $ch[$x['uid']] : 'later'; $n[$c]++;
        fcm_insert($pdo, ['kind' => $x['kind'], 'target_kind' => $x['page']['kind'], 'target_id' => $x['page']['id'], 'body' => $x['text'], 'quote' => $x['quote'], 'author' => $f['from'], 'origin' => 'fichier', 'import_no' => $no, 'uid' => $x['uid'],
            'status' => ['accept' => 'publie', 'refuse' => 'refuse', 'later' => 'attente'][$c], 'created_ts' => $f['at'], 'pub_ts' => $c === 'accept' ? fc_now() : 0, 'decided_ts' => $c === 'later' ? 0 : fc_now()]);
    }
    fc_journal_add($pdo, null, 'com_fichier', 0, $f['from'], count($f['items']) . ' · ' . $f['title'], 0, '');
    return ['no' => $no, 'counts' => $n, 'from' => $f['from']];
}
