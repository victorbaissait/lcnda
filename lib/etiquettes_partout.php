<?php
declare(strict_types=1);
/**
 * 🏷 Des étiquettes sur tout (comme le 🧺 panier) : écran assets/js/app-etiquettes-partout.js, Listes → 👥 Étiquettes (app-listes.js).
 *
 * CE QUI EXISTAIT DÉJÀ (rien n'est recopié)
 *  - Les tables labels / label_links (lib/bootstrap.php), set_label_links() et allowed_label_entity_types() (api.php) : une fiche,
 *    un événement, un lieu, un média, une note, une source, une enquête, une vue, une visite d'archives, les blocs du patrimoine
 *    (voyage, armoiries, papiers…), les listes, les revues, les diagrammes, les fiches thématiques.
 *  - Listes → Étiquettes ne montrait que les personnes, les événements, les notes, les sources et les recensements.
 *
 * CE QUI EST AJOUTÉ ICI
 *  - ETQ_TYPES : pour chaque sorte, sa table, son titre, son petit détail, son icône et le nom de son groupe. Les sortes nouvelles
 *    (famille, transcription d'acte, courrier, rappel, Atelier, album, recueil, texte, tableau, classeur, carte, musée, trésor à
 *    moi, enquête photo, mise en page, projet de l'Atelier, dépouillement) rejoignent allowed_label_entity_types().
 *  - etq_attach_more() : Listes → Étiquettes reçoit un groupe par sorte (linked.more), en plus des cinq d'avant.
 *  - GET etq_items (choisir un élément d'une sorte), GET etq_get (un élément et ses étiquettes), POST etq_set (poser / retirer).
 *  - Un élément supprimé : ses étiquettes ne s'affichent plus (jointure sur sa table) ; une écriture etq_set efface les liens
 *    orphelins de sa sorte (jamais une lecture : GET n'écrit rien).
 *
 * CONFIDENTIALITÉ
 *  - Consultation (kiosque) et invités du réseau : les vues de vis_shadow() / private_events_shadow() cachent déjà les éléments
 *    confidentiels ; en plus, ici, vis_item_blocked() pour chaque élément, et une personne vivante ou confidentielle (et ce qui
 *    ne parle que d'elle) n'apparaît pas. L'écriture est refusée par kiosk_guard() (api.php).
 *  - Pour moi : tout reste visible, comme sur les autres écrans.
 */

/** sorte => [table, titre (SQL, alias x), détail (SQL), icône, groupe, condition en plus, colonne « personne » (vivants), sorte de visibilité] */
const ETQ_TYPES = [
    // déjà étiquetables, pas encore montrés sur Listes → Étiquettes
    'place' => ['places', 'x.name', "TRIM(COALESCE(x.county,'') || CASE WHEN COALESCE(x.county,'')<>'' AND COALESCE(x.country,'')<>'' THEN ', ' ELSE '' END || COALESCE(x.country,''))", '📍', 'Lieux', '', '', 'place'],
    'media' => ['media', "COALESCE(NULLIF(x.title,''), x.filename)", "COALESCE(x.date_text,'')", '🖼', 'Photos et documents', '', '', 'media'],
    'investigation' => ['investigations', 'x.title', "COALESCE(x.question,'')", '🔎', 'Enquêtes', '', 'x.person_id', 'investigation'],
    'view' => ['saved_views', 'x.name', "COALESCE(x.module,'')", '👁', 'Vues enregistrées', '', '', ''],
    'archive_visit' => ['archive_visit_plans', 'x.title', "TRIM(COALESCE(x.visit_date,'') || ' ' || COALESCE(x.archive_center,''))", '🏛', 'Visites d’archives', '', '', ''],
    'family_object' => ['family_objects', 'x.title', "COALESCE(x.kind,'')", '🏺', 'Objets de famille', '', '', ''],
    'family_memory' => ['family_memories', 'x.title', "COALESCE(x.kind,'')", '💭', 'Mémoire familiale', '', '', ''],
    'voyage' => ['person_voyages', "COALESCE(NULLIF(x.ship_name,''), NULLIF(x.destination,''), 'Voyage')", "TRIM(COALESCE(p.first_name,'') || ' ' || COALESCE(p.last_name,''))", '🚢', 'Voyages et migrations', '', 'x.person_id', ''],
    'placement' => ['child_placements', "COALESCE(NULLIF(x.institution,''), 'Placement')", "TRIM(COALESCE(p.first_name,'') || ' ' || COALESCE(p.last_name,''))", '🏠', 'Enfants placés', '', 'x.person_id', ''],
    'coat_of_arms' => ['coats_of_arms', 'x.title', "COALESCE(x.motto,'')", '🛡', 'Armoiries', '', '', ''],
    'poilu' => ['persons', "TRIM(COALESCE(x.first_name,'') || ' ' || COALESCE(x.last_name,''))", "'Poilu'", '🎖', 'Poilus', 'x.id IN (SELECT person_id FROM poilu_units UNION SELECT person_id FROM poilu_events)', 'x.id', ''],
    'probate_inventory' => ['probate_inventories', "'Inventaire après décès'", "TRIM(COALESCE(p.first_name,'') || ' ' || COALESCE(p.last_name,'') || ' · ' || COALESCE(x.date_text,''))", '⚖️', 'Inventaires après décès', '', 'x.person_id', ''],
    'family_paper' => ['family_papers', 'x.title', "COALESCE(x.kind,'')", '📜', 'Papiers de famille', '', '', ''],
    'field_trip' => ['field_trips', 'x.title', "COALESCE(x.date_start,'')", '🚗', 'Sorties sur le terrain', '', '', ''],
    'old_map' => ['old_maps', 'x.title', "COALESCE(x.year_text,'')", '🗺', 'Cartes anciennes', '', '', ''],
    'parish' => ['place_parishes', 'x.parish_name', "COALESCE(x.place_text,'')", '⛪', 'Paroisses', '', '', ''],
    'cited_name' => ['cited_names', 'x.name', "TRIM(COALESCE(x.role,'') || ' ' || COALESCE(x.place_text,''))", '🗣', 'Noms cités dans les actes', '', 'x.person_id', ''],
    'help_request' => ['help_requests', "COALESCE(NULLIF(x.question,''), 'Demande d’aide')", "COALESCE(x.target,'')", '🙋', 'Demandes d’aide', '', 'x.person_id', ''],
    'resistance' => ['persons', "TRIM(COALESCE(x.first_name,'') || ' ' || COALESCE(x.last_name,''))", "'Résistance'", '✊', 'Résistance', 'x.id IN (SELECT person_id FROM resistance_profiles)', 'x.id', ''],
    'custom_block_entry' => ['custom_block_entries', "COALESCE((SELECT NULLIF(d.name,'') FROM custom_block_defs d WHERE d.id=x.block_id), 'Bloc')", "TRIM(COALESCE(p.first_name,'') || ' ' || COALESCE(p.last_name,''))", '🧱', 'Mes blocs', '', 'x.person_id', ''],
    'village' => ['village_profiles', 'x.name', "COALESCE(x.church,'')", '🏘', 'Villages', '', '', ''],
    'custom_list' => ['custom_lists', 'x.name', "COALESCE(x.description,'')", '📋', 'Mes listes', '', '', 'list'],
    'custom_list_record' => ['custom_list_records', "COALESCE((SELECT CAST(j.value AS TEXT) FROM json_each(CASE WHEN json_valid(x.data_json) THEN x.data_json ELSE '{}' END) j WHERE j.type IN ('text','integer','real') AND TRIM(CAST(j.value AS TEXT))<>'' LIMIT 1), 'Ligne')", "COALESCE((SELECT l.name FROM custom_lists l WHERE l.id=x.list_id), '')", '📋', 'Lignes de mes listes', '', '', ''],
    'voter' => ['persons', "TRIM(COALESCE(x.first_name,'') || ' ' || COALESCE(x.last_name,''))", "'Cartes d’électeur'", '🗳', 'Cartes d’électeur', 'x.id IN (SELECT person_id FROM voter_cards)', 'x.id', ''],
    'family_booklet' => ['family_booklets', "COALESCE(NULLIF(json_extract(CASE WHEN json_valid(x.data_json) THEN x.data_json ELSE '{}' END, '$.title'),''), 'Livret de famille')", "''", '📕', 'Livrets de famille', '', '', ''],
    'pet' => ['pets', "COALESCE(NULLIF(json_extract(CASE WHEN json_valid(x.data_json) THEN x.data_json ELSE '{}' END, '$.name'),''), 'Animal')", "COALESCE(json_extract(CASE WHEN json_valid(x.data_json) THEN x.data_json ELSE '{}' END, '$.species'),'')", '🐾', 'Animaux', '', '', ''],
    'periodical_periodical' => ['periodicals', 'x.title', "COALESCE(x.publisher,'')", '📰', 'Revues', '', '', ''],
    'periodical_issue' => ['periodical_issues', "COALESCE(NULLIF(x.title,''), 'N° ' || COALESCE(x.number,''))", "COALESCE(x.date_text,'')", '📰', 'Numéros de revues', '', '', ''],
    'periodical_article' => ['periodical_articles', 'x.title', "COALESCE(x.authors,'')", '📰', 'Articles de revues', '', '', ''],
    'press_ad' => ['press_ads', 'x.title', "COALESCE(x.journal,'')", '📣', 'Annonces de presse', '', '', ''],
    'diagram' => ['diagrams', 'x.name', "COALESCE(x.kind,'')", '📈', 'Diagrammes', 'x.deleted_at IS NULL', '', ''],
    'topic_sheet' => ['topic_sheets', 'x.title', "COALESCE(x.subtitle,'')", '📒', 'Fiches thématiques', '', '', ''],
    // nouvelles : on ne pouvait pas encore les étiqueter
    'family' => ['families', "TRIM(COALESCE(p.first_name,'') || ' ' || COALESCE(p.last_name,'') || CASE WHEN p2.id IS NOT NULL THEN ' et ' || COALESCE(p2.first_name,'') || ' ' || COALESCE(p2.last_name,'') ELSE '' END)", "'Couple'", '👪', 'Familles', '', 'x.partner1_id', ''],
    'act' => ['act_transcriptions', "COALESCE(NULLIF(x.title,''), 'Acte à décrire')", "TRIM(COALESCE(x.date_text,'') || ' ' || COALESCE(x.place,''))", '📜', 'Transcriptions d’actes', '', '', ''],
    'courrier' => ['courriers', "COALESCE(NULLIF(x.objet,''), 'Courrier')", "TRIM(COALESCE(x.destinataire,'') || ' ' || COALESCE(x.date_envoi,''))", '✉', 'Courriers', '', '', ''],
    'reminder' => ['standalone_reminders', 'x.title', "COALESCE(x.reminder_due_at,'')", '⏰', 'Rappels', '', '', ''],
    'atelier' => ['atelier_items', "COALESCE(NULLIF(x.title,''), 'Élément de l’Atelier')", "COALESCE(x.type,'')", '📚', 'Éléments de l’Atelier', 'COALESCE(x.trashed,0)=0', '', ''],
    'atelier_project' => ['atelier_projects', 'x.title', "COALESCE(x.subtitle,'')", '📁', 'Projets de l’Atelier', '', '', ''],
    'digest' => ['archive_digest_entries', "TRIM(COALESCE(x.record_type,'') || ' ' || COALESCE(x.city_name,'') || ' ' || COALESCE(x.year_text,''))", "COALESCE(x.archive_reference,'')", '🗂', 'Dépouillements', '', '', ''],
    'album' => ['photo_albums', 'x.title', "COALESCE(x.date_text,'')", '📒', 'Albums', '', '', 'album'],
    'recueil' => ['recueils', 'x.title', "COALESCE(x.reference,'')", '📚', 'Recueils', '', '', ''],
    'textdoc' => ['text_documents', 'x.name', "''", '📝', 'Textes', '', '', ''],
    'board' => ['boards', 'x.title', "''", '🧩', 'Tableaux', '', '', 'board'],
    'workbook' => ['workbooks', 'x.name', "''", '🧾', 'Classeurs (tableur)', '', '', ''],
    'custom_map' => ['custom_maps', 'x.name', "COALESCE(x.description,'')", '🗺', 'Mes cartes', 'x.deleted_at IS NULL', '', ''],
    'museum' => ['museums', 'x.title', "COALESCE(x.subtitle,'')", '🏛', 'Musées', '', '', ''],
    'tresor_mes' => ['tresor_mes', 'x.name', "''", '✨', 'Trésors à moi', '', '', ''],
    'inquiry' => ['photo_inquiries', 'x.title', "COALESCE(x.status,'')", '🔍', 'Enquêtes photo', '', '', 'inquiry'],
    'layout' => ['layout_documents', 'x.name', "''", '📐', 'Mises en page', '', '', ''],
    'person_folder' => ['person_folders', 'x.name', "''", '📁', 'Dossiers de personnes', '', '', ''],
];
/** Les sortes ajoutées par ce fichier (le reste était déjà dans allowed_label_entity_types) */
const ETQ_NEW_TYPES = ['family', 'act', 'courrier', 'reminder', 'atelier', 'atelier_project', 'digest', 'album', 'recueil', 'textdoc', 'board', 'workbook', 'custom_map', 'museum', 'tresor_mes', 'inquiry', 'layout', 'person_folder'];

function etq_extra_types(): array { return ETQ_NEW_TYPES; }

function etq_kiosk(): bool { return function_exists('kiosk_state') && !empty(kiosk_state()['on']); }

function etq_t(string $s): string { return function_exists('i18n_t') ? i18n_t($s) : $s; }

/** La requête d'une sorte : SELECT … FROM table x [personnes] WHERE … (null : table absente, jamais créée par une lecture) */
function etq_select(PDO $pdo, string $type): ?array
{
    $d = ETQ_TYPES[$type] ?? null;
    if (!$d || !db_table_exists($pdo, $d[0])) { return null; }
    [$table, $title, $sub, , , $where, $personCol] = $d;
    $join = '';
    if ($personCol !== '' && $personCol !== 'x.id') { $join = " LEFT JOIN persons p ON p.id=$personCol"; }
    if ($type === 'family') { $join .= ' LEFT JOIN persons p2 ON p2.id=x.partner2_id'; }
    $living = $personCol === '' ? '0' : ($personCol === 'x.id'
        ? "(COALESCE(x.living_status,'')='living' OR COALESCE(x.is_private,0)=1)"
        : "(COALESCE(p.living_status,'')='living' OR COALESCE(p.is_private,0)=1" . ($type === 'family' ? " OR COALESCE(p2.living_status,'')='living' OR COALESCE(p2.is_private,0)=1" : '') . ')');
    $extra = in_array($type, ['custom_block_entry', 'voyage', 'placement', 'probate_inventory', 'help_request', 'cited_name', 'investigation', 'family'], true) ? ', ' . $personCol . ' AS person_id' : '';
    if ($type === 'atelier') { $extra .= ', x.project_id AS project_id'; }
    if ($type === 'view') { $extra .= ', x.module AS module'; }
    if ($type === 'custom_list_record') { $extra .= ', x.list_id AS list_id'; }
    if ($type === 'place') { $extra .= ", x.name AS name, COALESCE(x.county,'') AS county, COALESCE(x.country,'') AS country"; }
    return ["SELECT x.id AS id, $title AS title, $sub AS sub, $living AS hidden_person$extra FROM $table x$join", $where];
}

/** Une ligne montrable ici ? (consultation : ni confidentiel, ni vivant) */
function etq_visible(PDO $pdo, string $type, array $r, bool $kiosk): bool
{
    if (!$kiosk) { return true; }
    if (!empty($r['hidden_person']) || $type === 'person_folder') { return false; } // les étiquettes d'un dossier de personnes : pas pour un invité (comme dans la colonne)
    $vk = ETQ_TYPES[$type][7] ?? '';
    if ($vk !== '' && function_exists('vis_item_blocked') && vis_item_blocked($pdo, $vk, (int) $r['id'])) { return false; }
    if ($type === 'media') { // un média qui montre une personne vivante ou confidentielle (comme pour le panier, lib/paniers.php)
        try { $s = $pdo->prepare("SELECT 1 FROM media_links ml JOIN persons p ON p.id=ml.entity_id WHERE ml.media_id=? AND ml.entity_type='person' AND (COALESCE(p.living_status,'')='living' OR COALESCE(p.is_private,0)=1) LIMIT 1"); $s->execute([(int) $r['id']]); $v = $s->fetchColumn(); $s->closeCursor(); if ($v) { return false; } }
        catch (Throwable $_) { return false; }
    }
    return true;
}

function etq_clean_row(string $type, array $r): array
{
    $out = ['id' => (int) $r['id'], 'title' => mb_substr(trim((string) ($r['title'] ?? '')), 0, 160) ?: etq_t('Sans titre'), 'sub' => mb_substr(trim((string) ($r['sub'] ?? '')), 0, 160)];
    foreach (['person_id', 'project_id', 'list_id'] as $k) { if (!empty($r[$k])) { $out[$k] = (int) $r[$k]; } }
    foreach (['module', 'name', 'county', 'country'] as $k) { if (isset($r[$k]) && $r[$k] !== '') { $out[$k] = (string) $r[$k]; } }
    return $out;
}

/** Listes → Étiquettes : un groupe par sorte (linked.more) ; en consultation, sans vivants ni confidentiel dans les groupes d'avant */
function etq_attach_more(PDO $pdo, array $labels): array
{
    if (!$labels || !db_table_exists($pdo, 'label_links')) { return $labels; }
    $kiosk = etq_kiosk();
    $ids = array_map(static fn($l) => (int) $l['id'], $labels);
    $marks = implode(',', array_fill(0, count($ids), '?'));
    $more = [];
    $types = $pdo->prepare("SELECT DISTINCT entity_type FROM label_links WHERE label_id IN ($marks)");
    $types->execute($ids); $present = $types->fetchAll(PDO::FETCH_COLUMN); $types->closeCursor();
    foreach (array_keys(ETQ_TYPES) as $type) {
        if (!in_array($type, $present, true)) { continue; }
        $q = etq_select($pdo, $type); if (!$q) { continue; }
        [$sql, $where] = $q;
        try {
            $st = $pdo->prepare("SELECT ll.label_id AS label_id, s.* FROM label_links ll JOIN ($sql" . ($where !== '' ? " WHERE $where" : '') . ") s ON s.id=ll.entity_id WHERE ll.entity_type=? AND ll.label_id IN ($marks) ORDER BY s.title COLLATE NOCASE, s.id LIMIT 5000");
            $st->execute(array_merge([$type], $ids));
            $rows = $st->fetchAll(PDO::FETCH_ASSOC); $st->closeCursor();
        } catch (Throwable $e) { error_log('LCNDA étiquettes (' . $type . ') : ' . $e->getMessage()); continue; }
        foreach ($rows as $r) {
            if (!etq_visible($pdo, $type, $r, $kiosk)) { continue; }
            $more[(int) $r['label_id']][$type][] = etq_clean_row($type, $r);
        }
    }
    $hide = $kiosk ? etq_kiosk_hidden_people($pdo) : [];
    foreach ($labels as &$label) {
        $lid = (int) $label['id'];
        $label['linked'] = is_array($label['linked'] ?? null) ? $label['linked'] : [];
        $groups = [];
        foreach ($more[$lid] ?? [] as $type => $items) {
            $d = ETQ_TYPES[$type];
            $groups[] = ['type' => $type, 'icon' => $d[3], 'label' => etq_t($d[4]), 'items' => $items];
        }
        $label['linked']['more'] = $groups;
        if ($kiosk) { // 🔒 consultation, invités : ni vivant, ni fiche confidentielle, ni ce qui ne parle que d'eux
            $label['linked']['persons'] = array_values(array_filter($label['linked']['persons'] ?? [], static fn($p) => !isset($hide[(int) $p['id']])));
            $label['linked']['events'] = array_values(array_filter($label['linked']['events'] ?? [], static fn($e) => empty($e['person_id']) || !isset($hide[(int) $e['person_id']])));
            $label['linked']['notes'] = array_values(array_filter($label['linked']['notes'] ?? [], static fn($n) => empty($n['person_id']) || !isset($hide[(int) $n['person_id']])));
            $label['linked']['sources'] = array_map(static function ($s) use ($hide) { if (!empty($s['person_id']) && isset($hide[(int) $s['person_id']])) { $s['person_id'] = null; $s['person_name'] = ''; } return $s; }, $label['linked']['sources'] ?? []);
            $label['linked']['views'] = [];
            $n = 0; foreach (['persons', 'events', 'notes', 'sources', 'census'] as $k) { $n += count($label['linked'][$k] ?? []); }
            foreach ($groups as $g) { $n += count($g['items']); }
            $label['link_count'] = $n;
        }
    }
    unset($label);
    return $labels;
}

/** Les fiches à ne pas montrer en consultation : vivantes ou confidentielles (id => true) */
function etq_kiosk_hidden_people(PDO $pdo): array
{
    $out = [];
    try { foreach ($pdo->query("SELECT id FROM persons WHERE COALESCE(living_status,'')='living' OR COALESCE(is_private,0)=1")->fetchAll(PDO::FETCH_COLUMN) as $id) { $out[(int) $id] = true; } }
    catch (Throwable $_) {}
    return $out;
}

/** Les sortes (pour « 🏷 Étiqueter un élément… ») */
function etq_type_list(PDO $pdo): array
{
    $out = [];
    foreach (ETQ_TYPES as $type => $d) {
        if (!db_table_exists($pdo, $d[0])) { continue; }
        $out[] = ['type' => $type, 'icon' => $d[3], 'label' => etq_t($d[4]), 'new' => in_array($type, ETQ_NEW_TYPES, true)];
    }
    usort($out, static fn($a, $b) => strcmp(fold_lower((string) $a['label']), fold_lower((string) $b['label'])));
    return $out;
}

/** GET etq_items {type, q} : les éléments d'une sorte, cherchés sur leur titre */
function etq_items(PDO $pdo, string $type, string $q): array
{
    if (!isset(ETQ_TYPES[$type])) { throw new LcndaBadInput(etq_t('Sorte d’élément inconnue.')); }
    $s = etq_select($pdo, $type); if (!$s) { return ['type' => $type, 'items' => []]; }
    [$sql, $where] = $s;
    $params = [];
    $cond = $where !== '' ? [$where] : [];
    $q = trim(mb_substr($q, 0, 80));
    $inner = $sql . ($cond ? ' WHERE ' . implode(' AND ', $cond) : '');
    $outer = "SELECT * FROM ($inner) s";
    if ($q !== '') { $outer .= ' WHERE s.title LIKE ? OR s.sub LIKE ?'; $params = ['%' . $q . '%', '%' . $q . '%']; }
    $outer .= ' ORDER BY s.title COLLATE NOCASE, s.id LIMIT 300';
    try { $st = $pdo->prepare($outer); $st->execute($params); $rows = $st->fetchAll(PDO::FETCH_ASSOC); $st->closeCursor(); }
    catch (Throwable $e) { error_log('LCNDA étiquettes (' . $type . ') : ' . $e->getMessage()); $rows = []; }
    $kiosk = etq_kiosk(); $items = [];
    foreach ($rows as $r) { if (etq_visible($pdo, $type, $r, $kiosk)) { $items[] = etq_clean_row($type, $r); } if (count($items) >= 100) { break; } }
    return ['type' => $type, 'items' => $items];
}

/** Un élément (titre) : null s'il n'existe pas, ou ne se montre pas ici */
function etq_one(PDO $pdo, string $type, int $id): ?array
{
    if ($type === 'person' || $type === 'event' || $type === 'note' || $type === 'source' || $type === 'census') {
        return etq_core_one($pdo, $type, $id);
    }
    $s = etq_select($pdo, $type); if (!$s || !$id) { return null; }
    [$sql, $where] = $s;
    try { $st = $pdo->prepare("SELECT * FROM ($sql WHERE x.id=?" . ($where !== '' ? " AND $where" : '') . ') s'); $st->execute([$id]); $r = $st->fetch(PDO::FETCH_ASSOC); $st->closeCursor(); }
    catch (Throwable $_) { return null; }
    if (!$r || !etq_visible($pdo, $type, $r, etq_kiosk())) { return null; }
    return etq_clean_row($type, $r);
}

/** Les cinq sortes d'avant (fiche, événement, note, source, recensement) : seulement leur titre */
function etq_core_one(PDO $pdo, string $type, int $id): ?array
{
    $kiosk = etq_kiosk();
    $sql = match ($type) {
        'person' => "SELECT id, TRIM(COALESCE(first_name,'') || ' ' || COALESCE(last_name,'')) AS title, '' AS sub, (COALESCE(living_status,'')='living' OR COALESCE(is_private,0)=1) AS hidden_person FROM persons WHERE id=?",
        'event' => "SELECT e.id, COALESCE(t.label,'Événement') AS title, TRIM(COALESCE(p.first_name,'') || ' ' || COALESCE(p.last_name,'')) AS sub, (COALESCE(p.living_status,'')='living' OR COALESCE(p.is_private,0)=1 OR COALESCE(e.is_private,0)=1) AS hidden_person FROM events e LEFT JOIN event_types t ON t.id=e.event_type_id LEFT JOIN persons p ON p.id=e.person_id WHERE e.id=?",
        'note' => "SELECT id, COALESCE(NULLIF(title,''), substr(body,1,80)) AS title, '' AS sub, 0 AS hidden_person FROM notes WHERE id=?",
        'source' => "SELECT id, title, COALESCE(agency,'') AS sub, 0 AS hidden_person FROM sources WHERE id=?",
        'census' => "SELECT id, 'Recensement ' || COALESCE(year,'') AS title, COALESCE(address,'') AS sub, 0 AS hidden_person FROM census_records WHERE id=?",
    };
    try { $st = $pdo->prepare($sql); $st->execute([$id]); $r = $st->fetch(PDO::FETCH_ASSOC); $st->closeCursor(); } catch (Throwable $_) { return null; }
    if (!$r) { return null; }
    if ($kiosk && !empty($r['hidden_person'])) { return null; }
    if ($kiosk && in_array($type, ['note', 'source'], true) && function_exists('vis_item_blocked') && vis_item_blocked($pdo, $type, $id)) { return null; }
    return etq_clean_row($type, $r);
}

function etq_allowed(string $type): bool
{
    return function_exists('allowed_label_entity_types') && in_array($type, allowed_label_entity_types(), true);
}

/** GET etq_get {type, id} : le titre et les étiquettes posées */
function etq_get(PDO $pdo, string $type, int $id): array
{
    if (!etq_allowed($type)) { throw new LcndaBadInput(etq_t('Sorte d’élément inconnue.')); }
    $one = etq_one($pdo, $type, $id);
    if (!$one) { throw new LcndaBadInput(etq_t('Cet élément est introuvable.')); }
    $labels = db_table_exists($pdo, 'label_links') && function_exists('labels_for_entity') ? labels_for_entity($pdo, $type, $id) : [];
    return ['type' => $type, 'id' => $id, 'title' => $one['title'], 'sub' => $one['sub'], 'labels' => $labels, 'group' => isset(ETQ_TYPES[$type]) ? etq_t(ETQ_TYPES[$type][4]) : '', 'icon' => ETQ_TYPES[$type][3] ?? '🏷', 'ro' => etq_kiosk()];
}

/** POST etq_set {type, id, label_ids} : poser / retirer ; les liens orphelins de cette sorte partent au passage (une écriture) */
function etq_set(PDO $pdo, array $d): array
{
    $type = (string) ($d['type'] ?? $d['entity_type'] ?? '');
    $id = (int) ($d['id'] ?? $d['entity_id'] ?? 0);
    if (!etq_allowed($type)) { throw new LcndaBadInput(etq_t('Sorte d’élément inconnue.')); }
    if (!etq_one($pdo, $type, $id)) { throw new LcndaBadInput(etq_t('Cet élément est introuvable.')); }
    $before = labels_for_entity($pdo, $type, $id);
    $r = set_label_links($pdo, ['entity_type' => $type, 'entity_id' => $id, 'label_ids' => is_array($d['label_ids'] ?? null) ? $d['label_ids'] : []]);
    if (isset(ETQ_TYPES[$type]) && ETQ_TYPES[$type][0] !== 'persons' && db_table_exists($pdo, ETQ_TYPES[$type][0])) {
        $t = ETQ_TYPES[$type][0];
        $pdo->prepare("DELETE FROM label_links WHERE entity_type=? AND entity_id NOT IN (SELECT id FROM $t)")->execute([$type]);
    }
    return ['type' => $type, 'id' => $id, 'labels' => $r['labels'] ?? [], 'before' => array_map(static fn($l) => (int) $l['id'], $before)];
}

/** Les actions etq_* (api.php, à côté de vis_dispatch) */
function etq_dispatch(PDO $pdo, string $action, bool $isWrite, array $d): void
{
    if (!str_starts_with($action, 'etq_')) { return; }
    try {
        if (!$isWrite) {
            $out = match ($action) {
                'etq_types' => ['types' => etq_type_list($pdo), 'ro' => etq_kiosk()],
                'etq_items' => etq_items($pdo, (string) ($_GET['type'] ?? ''), (string) ($_GET['q'] ?? '')),
                'etq_get' => etq_get($pdo, (string) ($_GET['type'] ?? ''), (int) ($_GET['id'] ?? 0)),
                default => null,
            };
            if ($out !== null) { json_response($out); }
            return;
        }
        $out = match ($action) { 'etq_set' => etq_set($pdo, $d), default => null };
        if ($out !== null) { json_response(['ok' => true, 'result' => $out] + $out); }
    } catch (LcndaBadInput $e) { json_response(['error' => $e->getMessage()], 422); }
}
