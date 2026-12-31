<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * ✨ Mon site web, version avancée — 1re moitié (docs/design/site-web-avance.html, idées 1 à 13 ; interface :
 * assets/js/heritage-site-web-avance.js ; script du site publié : assets/js/site-avance-lcnda.js, le nôtre, sans bibliothèque,
 * marche hors ligne et ouvert d'un double-clic, file://) :
 *   1 🧱 grille et colonnes libres (HTML + CSS ici)            2 🧩 blocs avancés (onglets, accordéons, cartes, compte à rebours,
 *   avant/après, grande citation, chiffres animés, bandeau d'alerte, haut de page)   3 🎨 thèmes tout faits + bouton clair/sombre
 *   4 🗂️ modèles de pages (dans l'éditeur)    5 🧭 fil d'Ariane et page « Plan du site »    6 🌳 arbre interactif (bloc « arbrevif »)
 *   7 📅 frise interactive (« frisevive »)     8 📜 actes image + texte, PDF en pages (« pdf »)   9 👥 mur des descendants (« mur »)
 *  10 🌿 un sous-site par branche (.zip à part)  11 🔍 visionneuse plein écran   12 ⚡ images légères (plusieurs tailles, WebP, AVIF)
 *  13 🔒 verrou étendu aux pages écrites à la main, à leurs photos et médias (le chiffrement du verrou v5a : AES-256-GCM, PBKDF2).
 * RÈGLE : chaque bloc d'ici passe par website_privacy / website_open / website_media_ok (personne vivante, peut-être vivante ou
 * confidentielle : jamais, ni son nom, ni sa photo, ni ses descendants) ; le texte de la page passe ensuite par website_redact.
 * Réglages gardés avec le site : site.avA (website_avA_clean).
 */

const SITE_AVA_KINDS = ['arbrevif', 'frisevive', 'mur', 'chiffresvifs', 'pdf'];
const SITE_AVA_THEMES = ['archives', 'carnet', 'moderne', 'campagne', 'nuit', 'contraste'];
const SITE_AVA_SIZES = [480, 960];   // les tailles en plus de l'image (1600 px au plus : celle de l'export)
const SITE_AVA_BRANCHES_MAX = 12;

/* ═════════ Réglages ═════════ */
function website_avA_clean(mixed $v, array $pages = []): array
{
    $v = is_array($v) ? $v : [];
    $ids = [];
    foreach ($pages as $p) { if (is_array($p) && isset($p['id'])) { $ids[(string) $p['id']] = true; } }
    $okId = static fn($x) => is_string($x) && preg_match('/^[a-z0-9\-]{1,40}$/', $x) && (!$ids || isset($ids[$x]));
    $light = is_array($v['light'] ?? null) ? $v['light'] : [];
    $out = ['theme' => in_array($v['theme'] ?? '', SITE_AVA_THEMES, true) ? (string) $v['theme'] : '', 'toggle' => !empty($v['toggle']),
        'crumbs' => !empty($v['crumbs']), 'plan' => !empty($v['plan']), 'lightbox' => !array_key_exists('lightbox', $v) || !empty($v['lightbox']),
        'light' => ['on' => !empty($light['on']), 'webp' => !array_key_exists('webp', $light) || !empty($light['webp']), 'avif' => !empty($light['avif'])],
        'lockMedia' => !array_key_exists('lockMedia', $v) || !empty($v['lockMedia']), 'parents' => [], 'locked' => [], 'branches' => []];
    foreach (is_array($v['parents'] ?? null) ? array_slice($v['parents'], 0, 200, true) : [] as $k => $p) {
        if ($okId((string) $k) && $okId($p) && (string) $k !== $p) { $out['parents'][(string) $k] = $p; }
    }
    foreach (is_array($v['locked'] ?? null) ? array_slice(array_values($v['locked']), 0, 200) : [] as $p) { if ($okId($p)) { $out['locked'][$p] = true; } }
    $out['locked'] = array_keys($out['locked']);
    $seen = [];
    foreach (is_array($v['branches'] ?? null) ? array_slice(array_values($v['branches']), 0, SITE_AVA_BRANCHES_MAX) : [] as $b) {
        if (!is_array($b)) { continue; }
        $name = mb_substr(trim(safe_text($b['name'] ?? '')), 0, 80); $pid = safe_int($b['person'] ?? 0);
        if ($name === '' || $pid <= 0) { continue; }
        $id = is_string($b['id'] ?? null) && preg_match('/^[a-z0-9\-]{1,40}$/', $b['id']) && !isset($seen[$b['id']]) ? $b['id'] : 'b' . bin2hex(random_bytes(4));
        $seen[$id] = true;
        $out['branches'][] = ['id' => $id, 'name' => $name, 'person' => $pid, 'personName' => mb_substr(trim(safe_text($b['personName'] ?? '')), 0, 120), 'primary' => website_color($b['primary'] ?? '', '#2f4f6f'), 'accent' => website_color($b['accent'] ?? '', '#b98b4e')];
    }
    return $out;
}

/** le contexte de la fabrication en cours (langue, mode, réglages) : posé par website_build */
function website_avA_ctx(?array $set = null): array
{
    static $c = ['lang' => 'fr', 'mode' => 'preview', 'av' => null, 'imgs' => [], 'docs' => []];
    if ($set !== null) { $c = $set + ['lang' => 'fr', 'mode' => 'preview', 'av' => null, 'imgs' => [], 'docs' => []]; }
    return $c;
}
function website_avA_ctx_add(string $k, string $key, mixed $val): void
{
    $c = website_avA_ctx(); $c[$k][$key] = $val; website_avA_ctx($c);
}

/* ═════════ Les textes du site publié, dans les 8 langues de SITE_V5A_LANGS ═════════ */
function website_avA_t(string $lang, string $k): string
{
    static $T = [
        'home' => ['Accueil', 'Home', 'Inicio', 'Startseite', 'Home', 'Início', 'Strona główna', 'Home'],
        'plan' => ['Plan du site', 'Site map', 'Mapa del sitio', 'Seitenübersicht', 'Mappa del sito', 'Mapa do site', 'Mapa strony', 'Sitemap'],
        'crumb' => ['Vous êtes ici', 'You are here', 'Está aquí', 'Sie sind hier', 'Sei qui', 'Está aqui', 'Jesteś tutaj', 'U bent hier'],
        'unpub' => ['non publié', 'not published', 'no publicado', 'nicht veröffentlicht', 'non pubblicato', 'não publicado', 'nieopublikowane', 'niet gepubliceerd'],
        'zin' => ['Agrandir', 'Zoom in', 'Acercar', 'Vergrößern', 'Ingrandisci', 'Aproximar', 'Powiększ', 'Inzoomen'],
        'zout' => ['Réduire', 'Zoom out', 'Alejar', 'Verkleinern', 'Riduci', 'Afastar', 'Pomniejsz', 'Uitzoomen'],
        'reset' => ['Recentrer', 'Recentre', 'Centrar', 'Zentrieren', 'Ricentra', 'Centrar', 'Wyśrodkuj', 'Centreren'],
        'open' => ['Déplier', 'Expand', 'Desplegar', 'Aufklappen', 'Espandi', 'Expandir', 'Rozwiń', 'Uitklappen'],
        'prev' => ['Précédente', 'Previous', 'Anterior', 'Zurück', 'Precedente', 'Anterior', 'Poprzednia', 'Vorige'],
        'next' => ['Suivante', 'Next', 'Siguiente', 'Weiter', 'Successiva', 'Seguinte', 'Następna', 'Volgende'],
        'close' => ['Fermer', 'Close', 'Cerrar', 'Schließen', 'Chiudi', 'Fechar', 'Zamknij', 'Sluiten'],
        'dark' => ['Thème sombre', 'Dark theme', 'Tema oscuro', 'Dunkles Design', 'Tema scuro', 'Tema escuro', 'Motyw ciemny', 'Donker thema'],
        'light' => ['Thème clair', 'Light theme', 'Tema claro', 'Helles Design', 'Tema chiaro', 'Tema claro', 'Motyw jasny', 'Licht thema'],
        'top' => ['Haut de page', 'Back to top', 'Volver arriba', 'Nach oben', 'Torna su', 'Voltar ao topo', 'Na górę', 'Naar boven'],
        'locked' => ['Page protégée par un mot de passe', 'Password-protected page', 'Página protegida con contraseña', 'Passwortgeschützte Seite', 'Pagina protetta da password', 'Página protegida por palavra-passe', 'Strona chroniona hasłem', 'Pagina beveiligd met wachtwoord'],
        'gen' => ['Génération', 'Generation', 'Generación', 'Generation', 'Generazione', 'Geração', 'Pokolenie', 'Generatie'],
        'desc' => ['descendants', 'descendants', 'descendientes', 'Nachkommen', 'discendenti', 'descendentes', 'potomków', 'afstammelingen'],
        'gens' => ['générations', 'generations', 'generaciones', 'Generationen', 'generazioni', 'gerações', 'pokoleń', 'generaties'],
        'names' => ['noms de famille', 'surnames', 'apellidos', 'Familiennamen', 'cognomi', 'apelidos', 'nazwisk', 'achternamen'],
        'people' => ['personnes', 'people', 'personas', 'Personen', 'persone', 'pessoas', 'osób', 'personen'],
        'places' => ['lieux', 'places', 'lugares', 'Orte', 'luoghi', 'lugares', 'miejsc', 'plaatsen'],
        'since' => ['depuis', 'since', 'desde', 'seit', 'dal', 'desde', 'od', 'sinds'],
        'era' => ['L’époque', 'The times', 'La época', 'Die Zeit', 'L’epoca', 'A época', 'Epoka', 'De tijd'],
        'pdf' => ['Télécharger le PDF', 'Download the PDF', 'Descargar el PDF', 'PDF herunterladen', 'Scarica il PDF', 'Descarregar o PDF', 'Pobierz PDF', 'PDF downloaden'],
        'page' => ['Page', 'Page', 'Página', 'Seite', 'Pagina', 'Página', 'Strona', 'Pagina'],
        'days' => ['jours', 'days', 'días', 'Tage', 'giorni', 'dias', 'dni', 'dagen'],
        'hours' => ['heures', 'hours', 'horas', 'Stunden', 'ore', 'horas', 'godzin', 'uur'],
        'min' => ['minutes', 'minutes', 'minutos', 'Minuten', 'minuti', 'minutos', 'minut', 'minuten'],
        'sec' => ['secondes', 'seconds', 'segundos', 'Sekunden', 'secondi', 'segundos', 'sekund', 'seconden'],
        'done' => ['C’est aujourd’hui !', 'It’s today!', '¡Es hoy!', 'Es ist heute!', 'È oggi!', 'É hoje!', 'To dziś!', 'Het is vandaag!'],
        'empty' => ['Rien à montrer ici pour l’instant.', 'Nothing to show here yet.', 'Nada que mostrar aquí por ahora.', 'Hier gibt es noch nichts zu zeigen.', 'Ancora niente da mostrare qui.', 'Ainda nada para mostrar aqui.', 'Na razie nic tu nie ma.', 'Hier is nog niets te zien.'],
        'nolock' => ['Cette page est protégée : elle ne part qu’avec un mot de passe.', 'This page is protected: it is only included with a password.', 'Esta página está protegida: solo se incluye con una contraseña.', 'Diese Seite ist geschützt: Sie wird nur mit einem Passwort mitgeliefert.', 'Questa pagina è protetta: viene inclusa solo con una password.', 'Esta página está protegida: só é incluída com uma palavra-passe.', 'Ta strona jest chroniona: trafia do witryny tylko z hasłem.', 'Deze pagina is beveiligd: ze gaat alleen mee met een wachtwoord.'],
        'nobody' => ['Les personnes vivantes et les fiches confidentielles ne figurent pas sur ce site.', 'Living people and private records are not shown on this site.', 'Las personas vivas y las fichas confidenciales no figuran en este sitio.', 'Lebende Personen und vertrauliche Einträge erscheinen nicht auf dieser Seite.', 'Le persone viventi e le schede riservate non compaiono su questo sito.', 'As pessoas vivas e as fichas confidenciais não figuram neste site.', 'Osoby żyjące i poufne karty nie są pokazane na tej stronie.', 'Levende personen en vertrouwelijke gegevens staan niet op deze site.'],
        'branch' => ['Notre branche', 'Our branch', 'Nuestra rama', 'Unser Zweig', 'Il nostro ramo', 'O nosso ramo', 'Nasza gałąź', 'Onze tak'],
        'tree' => ['Ses ancêtres', 'Ancestors', 'Antepasados', 'Vorfahren', 'Antenati', 'Antepassados', 'Przodkowie', 'Voorouders'],
        'wall' => ['Ses descendants', 'Descendants', 'Descendientes', 'Nachkommen', 'Discendenti', 'Descendentes', 'Potomkowie', 'Afstammelingen'],
        'life' => ['Les vies côte à côte', 'Lives side by side', 'Las vidas lado a lado', 'Leben nebeneinander', 'Le vite fianco a fianco', 'As vidas lado a lado', 'Życia obok siebie', 'Levens naast elkaar'],
    ];
    $i = array_search(substr($lang, 0, 2), SITE_V5A_LANGS, true);
    return $T[$k][$i === false ? 0 : $i] ?? $T[$k][0] ?? $k;
}
/** les textes du script du site (dans <html data-lc-av='…'>) */
function website_avA_js_texts(string $lang): string
{
    $o = [];
    foreach (['zin', 'zout', 'reset', 'open', 'prev', 'next', 'close', 'dark', 'light', 'top', 'days', 'hours', 'min', 'sec', 'done', 'page'] as $k) { $o[$k] = website_avA_t($lang, $k); }
    return (string) json_encode($o, JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT);
}

/* ═════════ 🎨 Thèmes tout faits (le reste du thème — couleurs, polices — est écrit dans site.theme par l'éditeur) ═════════ */
function website_avA_theme_css(string $key): string
{
    return [
        'archives' => "body{background-image:linear-gradient(rgba(120,90,40,.05) 1px,transparent 1px);background-size:100% 1.6em}h1,h2{letter-spacing:.02em;font-variant:small-caps}.section{border-bottom:1px dashed rgba(90,60,20,.35)}.carte,.lc-fiche{border:1px solid rgba(90,60,20,.4);box-shadow:none;background:rgba(255,250,235,.7)}.image img,.galerie img{filter:sepia(.25);border:6px solid #fff;box-shadow:0 1px 6px rgba(0,0,0,.25)}",
        'carnet' => "body{background-image:repeating-linear-gradient(transparent 0 1.55em,rgba(60,90,160,.12) 1.55em 1.6em)}h1,h2,h3{font-style:italic}.carte{transform:rotate(-.4deg);box-shadow:3px 3px 0 rgba(0,0,0,.12)}.image img{border:8px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.2);transform:rotate(.6deg)}",
        'moderne' => "h1,h2,h3{letter-spacing:-.02em;font-weight:800}.carte{box-shadow:none;border:2px solid currentColor;border-radius:0}.bandeau{text-align:left}.bouton{border-radius:0;box-shadow:4px 4px 0 var(--lc-accent)}",
        'campagne' => ".bandeau{background:linear-gradient(160deg,color-mix(in srgb,var(--lc-principale) 18%,var(--lc-fond)),var(--lc-fond))}.carte{border-radius:14px;border:1px solid color-mix(in srgb,var(--lc-principale) 30%,transparent)}.site-pied{background:var(--lc-principale)}",
        'nuit' => "body{background:var(--lc-fond);color:var(--lc-texte)}.carte,.lc-fiche{background:rgba(255,255,255,.06);box-shadow:none;border:1px solid rgba(255,255,255,.15)}.site-pied{background:#0b0c10}.citation{background:rgba(255,255,255,.05)}",
        'contraste' => "body{font-size:max(1.1em,var(--lc-taille))}a{text-decoration:underline;text-underline-offset:.2em}a:focus-visible,button:focus-visible{outline:4px solid var(--lc-accent);outline-offset:2px}.carte,.lc-fiche{border:3px solid var(--lc-texte);box-shadow:none;background:var(--lc-fond)}img{filter:none}",
    ][$key] ?? '';
}

/** CSS du bouton clair/sombre : la palette sombre est tirée des couleurs du site */
function website_avA_dark_css(): string
{
    $d = '--lc-fond:#15171c;--lc-texte:#ecedf0;--lc-principale:color-mix(in srgb,var(--lc-principale-c) 55%,#fff);--lc-accent:color-mix(in srgb,var(--lc-accent-c) 65%,#fff)';
    $more = '.carte,.lc-fiche,.lc-av-carte,.lc-tree-box,.lc-av-n{background:#1f232a;color:#ecedf0}.site-pied{background:#0b0c10}.citation{background:rgba(255,255,255,.05)}img{filter:brightness(.92)}';
    return ':root{--lc-principale-c:var(--lc-principale);--lc-accent-c:var(--lc-accent)}'
        . 'html[data-lc-mode=dark]{color-scheme:dark;' . $d . '}html[data-lc-mode=dark] ' . str_replace('}', '}html[data-lc-mode=dark] ', $more) . "\n"
        . '@media (prefers-color-scheme:dark){html:not([data-lc-mode=light]){color-scheme:dark;' . $d . '}html:not([data-lc-mode=light]) ' . str_replace('}', '}html:not([data-lc-mode=light]) ', $more) . "}\n";
}

/** Styles des blocs avancés (ajoutés à ceux de la généalogie : l'aperçu et le site publié). Rien ne déborde à 390 px. */
function website_avA_blocks_css(): string
{
    return <<<'CSS'
/* ✨ Blocs avancés (LCNDA) */
picture>img,img[srcset]{max-width:100%;height:auto}
.lc-grille{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:24px}.lc-grille>.lc-col{min-width:0}
@media (max-width:640px){.lc-grille.lc-mob-pile{grid-template-columns:minmax(0,1fr)!important}.lc-grille.lc-mob-deux{grid-template-columns:repeat(2,minmax(0,1fr))!important}.lc-grille>.lc-col.lc-cache-mob{display:none}}
.lc-onglets{border:2px solid currentColor;padding:0;min-width:0}.lc-onglets-barre{display:flex;flex-wrap:wrap;gap:0;border-bottom:2px solid currentColor}
.lc-onglets-barre button{font:inherit;padding:.5em .9em;border:0;border-right:2px solid currentColor;background:transparent;color:inherit;cursor:pointer}.lc-onglets-barre button[aria-selected=true]{background:var(--lc-principale,#7a2a2a);color:#fff}
.lc-onglet{padding:1em}.lc-js .lc-onglets .lc-onglet-titre{display:none}
.lc-accordeon details{border:2px solid currentColor;margin:0 0 -2px;padding:0 1em}.lc-accordeon summary{cursor:pointer;font-weight:700;padding:.7em 0}.lc-accordeon details[open] summary{border-bottom:1px solid rgba(127,127,127,.4);margin-bottom:.6em}
.lc-cartes{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,220px),1fr));gap:20px}.lc-av-carte{border:2px solid currentColor;padding:0;overflow:hidden;background:rgba(255,255,255,.6);min-width:0}
.lc-av-carte img{display:block;width:100%;aspect-ratio:4/3;object-fit:cover}.lc-av-carte>div{padding:12px}.lc-av-carte h3{margin:0 0 .3em}
.lc-rebours{display:flex;flex-wrap:wrap;gap:12px;justify-content:center;text-align:center}.lc-rebours>span{border:2px solid currentColor;padding:.5em .8em;min-width:4.5em}.lc-rebours b{display:block;font-size:2em;line-height:1.1}.lc-rebours small{display:block}
.lc-avap{position:relative;max-width:960px;overflow:hidden;--pos:50%}.lc-avap img{display:block;width:100%;height:auto}.lc-avap .lc-avap-apres{position:absolute;inset:0;height:100%;object-fit:cover;clip-path:inset(0 0 0 var(--pos))}
.lc-avap input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:ew-resize;margin:0}.lc-avap::after{content:'';position:absolute;top:0;bottom:0;left:var(--pos);width:3px;background:#fff;box-shadow:0 0 0 1px rgba(0,0,0,.4);pointer-events:none}
.lc-avap-leg{display:flex;justify-content:space-between;font-size:.9em}
.lc-grande-citation{margin:0;padding:1em 0;font-size:clamp(1.3em,4vw,2.2em);line-height:1.3;text-align:center;font-family:var(--lc-police-titres)}.lc-grande-citation cite{display:block;margin-top:.6em;font-size:.5em;font-style:normal}
.lc-chiffres,.lc-av-chiffres{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,140px),1fr));gap:16px;text-align:center}.lc-chiffre b,.lc-av-chiffre b{display:block;font-size:2.4em;color:var(--lc-principale,#7a2a2a);line-height:1.1}
.lc-alerte{display:flex;gap:12px;align-items:flex-start;border:2px solid currentColor;border-left-width:8px;padding:.8em 1em;background:color-mix(in srgb,var(--lc-accent,#c8a45c) 22%,transparent)}.lc-alerte p{margin:0;flex:1}.lc-alerte-x{border:0;background:transparent;font:inherit;font-size:1.3em;cursor:pointer;color:inherit}
.lc-haut{position:fixed;right:16px;bottom:16px;z-index:50;border:2px solid currentColor;background:var(--lc-fond,#fff);color:var(--lc-texte,#222);padding:.5em .8em;text-decoration:none;font-weight:700}.lc-js .lc-haut:not(.is-vu){display:none}
@media print{.lc-av-mode,.lc-haut{display:none!important}}
.lc-av-mode{position:fixed;left:12px;bottom:16px;z-index:60;border:2px solid currentColor;background:var(--lc-fond,#fff);color:var(--lc-texte,#222);font:inherit;padding:.3em .6em;cursor:pointer}
.lc-ariane ol{list-style:none;display:flex;flex-wrap:wrap;gap:.2em .5em;margin:0;padding:.6em 0;font-size:.9em}.lc-ariane li+li::before{content:'›';margin-right:.5em}.lc-ariane [aria-current]{font-weight:700}
.lc-av-pied{text-align:center;font-size:.85em;padding:.6em 16px}.lc-av-mode~.lc-av-pied{padding-bottom:64px}.lc-av-plan ul{padding-left:1.3em}.lc-av-plan li{margin:.2em 0}
.lc-av-arbre-vue{position:relative;overflow:hidden;border:2px solid currentColor;min-height:280px;max-height:80vh;touch-action:none;cursor:grab;background:rgba(127,127,127,.05)}.lc-av-arbre-vue.is-prise{cursor:grabbing}
.lc-av-arbre-plan{transform-origin:0 0;padding:52px 16px 16px;width:max-content}.lc-av-boutons{position:absolute;right:6px;top:6px;z-index:2;display:flex;gap:4px}.lc-av-boutons button{font:inherit;min-width:36px;min-height:36px;border:2px solid currentColor;background:var(--lc-fond,#fff);color:inherit;cursor:pointer}
.lc-av-arbre ul{list-style:none;margin:0;padding:0 0 0 22px;display:flex;flex-direction:column;justify-content:center;border-left:2px solid rgba(127,127,127,.5)}.lc-av-arbre>ul{border:0;padding:0}
.lc-av-arbre li{display:flex;align-items:center;gap:0;padding:4px 0}.lc-av-arbre li>ul{margin-left:0}.lc-av-arbre li.is-ferme>ul{display:none}
.lc-av-n{display:inline-flex;align-items:center;gap:6px;border:2px solid currentColor;border-left-width:6px;background:#fff;padding:4px 8px;margin-right:14px;white-space:nowrap;font-size:.9em}
.lc-av-n.is-m{border-left-color:#3d6fb6}.lc-av-n.is-f{border-left-color:#c2577f}.lc-av-n.is-cache{opacity:.55;font-style:italic}.lc-av-n small{opacity:.8}.lc-av-dep{border:1px solid currentColor;background:transparent;color:inherit;font:inherit;min-width:28px;min-height:28px;cursor:pointer}
.lc-av-frise{border:2px solid currentColor;position:relative;--lc-px:6px}.lc-av-frise-piste{overflow-x:auto;overflow-y:hidden;touch-action:pan-y;cursor:grab;padding:8px 0 12px}
.lc-av-frise-in{width:calc((var(--lc-a1) - var(--lc-a0)) * var(--lc-px) + 24px);position:relative;padding:0 12px}
.lc-av-frise-axe{position:relative;height:1.6em;border-bottom:2px solid currentColor;margin-bottom:6px}.lc-av-frise-axe span{position:absolute;left:calc((var(--a) - var(--lc-a0)) * var(--lc-px));font-size:.75em;transform:translateX(-50%)}
.lc-av-frise ol{list-style:none;margin:0;padding:0}.lc-av-frise li{position:relative;height:2em;margin:2px 0}
.lc-av-barre{position:absolute;left:calc((var(--d) - var(--lc-a0)) * var(--lc-px));width:max(calc((var(--f) - var(--d)) * var(--lc-px)),4px);top:0;bottom:0;background:var(--lc-principale,#7a2a2a);color:#fff;font-size:.8em;white-space:nowrap;overflow:visible;padding:0 6px;display:flex;align-items:center;gap:6px;outline-offset:2px}
.lc-av-barre img{display:none;position:absolute;left:0;top:2.2em;width:96px;height:120px;object-fit:cover;border:2px solid #fff;box-shadow:0 2px 10px rgba(0,0,0,.4);z-index:3}.lc-av-barre:hover img,.lc-av-barre:focus img{display:block}
.lc-av-epoque li{height:1.6em}.lc-av-epoque .lc-av-barre{background:color-mix(in srgb,var(--lc-accent,#c8a45c) 55%,transparent);color:inherit}.lc-av-frise h4{margin:.6em 12px .2em;font-size:.9em}
.lc-acte{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:20px;align-items:start}.lc-acte-image{position:relative;margin:0}.lc-acte-image img{display:block;width:100%;height:auto;cursor:zoom-in}
.lc-acte-surligne{position:absolute;left:0;right:0;background:rgba(255,214,0,.35);outline:2px solid rgba(200,150,0,.9);pointer-events:none;display:none}.lc-acte-texte p{margin:.2em 0;padding:.1em .3em;cursor:default}.lc-acte-texte p.is-vu{background:rgba(255,214,0,.35)}
.lc-acte-source{font-size:.85em;opacity:.85;grid-column:1/-1}@media (max-width:720px){.lc-acte{grid-template-columns:minmax(0,1fr)}}
.lc-av-pdf{margin:0;border:2px solid currentColor;padding:8px}.lc-av-pdf-pages img{display:block;width:100%;height:auto;margin:0 0 8px;background:#fff}.lc-av-pdf-barre{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:8px}.lc-av-pdf-barre button{font:inherit;min-height:36px;min-width:36px;border:2px solid currentColor;background:transparent;color:inherit;cursor:pointer}
.lc-js .lc-av-pdf-pages img:not(.is-vue){display:none}.lc-av-pdf-pages.is-zoom{overflow:auto;max-height:80vh}.lc-av-pdf-pages.is-zoom img{width:200%;max-width:none}
.lc-av-mur-grille{list-style:none;display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,130px),1fr));gap:12px;padding:0;margin:0 0 1em}.lc-av-mur-grille li{border:2px solid currentColor;padding:6px;text-align:center;font-size:.85em;min-width:0;overflow-wrap:anywhere}
.lc-av-mur-grille .lc-av-n{white-space:normal;flex-wrap:wrap;justify-content:center;margin-right:0;max-width:100%;box-sizing:border-box}.lc-av-mur-grille img,.lc-av-ini{display:block;width:100%;aspect-ratio:1;object-fit:cover;margin-bottom:4px}.lc-av-ini{display:flex;align-items:center;justify-content:center;font-size:2em;font-weight:700;background:color-mix(in srgb,var(--lc-principale,#7a2a2a) 18%,transparent)}
.lc-av-eventail svg{width:100%;height:auto;display:block}.lc-av-eventail text{font:10px sans-serif;fill:currentColor}.lc-av-eventail path{stroke:#fff;stroke-width:1}
.lc-lb{position:fixed;inset:0;z-index:2147483000;background:rgba(0,0,0,.92);color:#fff;display:flex;flex-direction:column;touch-action:none}.lc-lb-img{flex:1;display:flex;align-items:center;justify-content:center;overflow:hidden;min-height:0}
.lc-lb-img img{max-width:100%;max-height:100%;object-fit:contain;transition:transform .2s}.lc-lb.is-zoom .lc-lb-img img{transform:scale(2);cursor:move}.lc-lb-leg{padding:8px 16px 14px;font-size:.95em;text-align:center}.lc-lb-leg small{display:block;opacity:.8}
.lc-lb button{position:absolute;font:inherit;font-size:1.3em;background:rgba(0,0,0,.6);color:#fff;border:2px solid #fff;min-width:44px;min-height:44px;cursor:pointer}.lc-lb-x{right:10px;top:10px}.lc-lb-p{left:10px;top:50%}.lc-lb-s{right:10px;top:50%}.lc-lb-n{position:absolute;left:12px;top:16px;font-size:.9em}
.lc-js img[data-lc-lb]{cursor:zoom-in}.lc-verrou form{display:flex;flex-wrap:wrap;gap:8px;align-items:end}.lc-verrou input{padding:8px;border:2px solid currentColor;font:inherit;min-width:0}.lc-verrou button{padding:8px 14px;border:2px solid currentColor;background:transparent;font:inherit;color:inherit;cursor:pointer}.lc-verrou .lc5-err{color:#b00020;font-weight:700}
@media (prefers-reduced-motion:reduce){.lc-lb-img img{transition:none}}
CSS;
}

/** ce que l'éditeur demande une fois (website_render) : le CSS de chaque thème, pour l'aperçu */
function website_avA_render_info(): array
{
    $t = [];
    foreach (SITE_AVA_THEMES as $k) { $t[$k] = website_avA_theme_css($k); }
    return ['themes' => $t, 'dark' => website_avA_dark_css(), 'avif' => function_exists('imageavif') && !empty(gd_info()['AVIF Support']), 'webp' => function_exists('imagewebp')];
}

/** La part du site avancé dans la feuille du site (après les blocs, avant la feuille de la personne) */
function website_avA_css(array $site): string
{
    $av = $site['avA'] ?? null; if (!is_array($av)) { return ''; }
    $c = '';
    if ($av['theme'] !== '') { $c .= "/* 🎨 Thème « {$av['theme']} » (LCNDA) */\n" . website_avA_theme_css($av['theme']) . "\n"; }
    if ($av['toggle']) { $c .= "/* 🌗 clair / sombre (LCNDA) */\n" . website_avA_dark_css(); }
    return $c;
}

/* ═════════ Les blocs de la généalogie en plus ═════════ */
function website_avA_person_link(int $id): string
{
    $st = function_exists('website_v5a_state') ? website_v5a_state() : null;
    if (!$st || empty($st['v']['people']) || ($st['key'] ?? '') !== '' || !isset($st['people']['open'][$id])) { return ''; }
    $p = $st['people']['open'][$id];
    return 'personnes/' . website_slug(trim($p['first_name'] . ' ' . $p['last_name'])) . '-' . $id . '.html';
}
function website_avA_box(PDO $pdo, int $id, string $extra = ''): string
{
    $pv = website_privacy($pdo); $lang = website_avA_ctx()['lang'];
    if (!website_open($pdo, $id)) { return '<span class="lc-av-n is-cache">' . website_e(website_avA_t($lang, 'unpub')) . $extra . '</span>'; }
    $p = $pv['persons'][$id]; $g = match ((string) $p['gender']) { 'male' => 'm', 'female' => 'f', default => 'u' };
    $nm = website_e(website_name($p)); $u = website_avA_person_link($id);
    return '<span class="lc-av-n is-' . $g . '">' . ($u !== '' ? '<a href="' . website_e($u) . '">' . $nm . '</a>' : '<b>' . $nm . '</b>') . ' <small>' . website_e(website_years($p)) . '</small>' . $extra . '</span>';
}
/** les enfants (qui existent) d'une personne, par ses familles ; $with : seulement avec ce conjoint */
function website_avA_children(PDO $pdo, int $pid, int $with = 0): array
{
    $s = $pdo->prepare('SELECT fc.child_id FROM families f JOIN family_children fc ON fc.family_id=f.id WHERE (f.partner1_id=? OR f.partner2_id=?)' . ($with ? ' AND (f.partner1_id=? OR f.partner2_id=?)' : '') . ' ORDER BY f.id, fc.id LIMIT 60');
    $s->execute($with ? [$pid, $pid, $with, $with] : [$pid, $pid]);
    return array_values(array_unique(array_map('intval', $s->fetchAll(PDO::FETCH_COLUMN))));
}
function website_avA_byear(array $p): ?int { $y = $p['birth_year'] ?? $p['bapt_year'] ?? null; return $y ? (int) $y : null; }
function website_avA_dyear(array $p): ?int { $y = $p['death_year'] ?? $p['buri_year'] ?? null; return $y ? (int) $y : null; }

/** Le HTML d'un bloc avancé de la généalogie, ou null si ce n'est pas un des nôtres */
function website_avA_block(PDO $pdo, array $a, callable $img, array $ctx = []): ?string
{
    $kind = (string) ($a['kind'] ?? '');
    if (!in_array($kind, SITE_AVA_KINDS, true)) { return null; }
    $pid = safe_int($a['person'] ?? 0); $pv = website_privacy($pdo); $lang = website_avA_ctx()['lang'];
    if (!empty($pv['failed'])) { return website_hidden_note(); }
    switch ($kind) {
        case 'arbrevif':
            if (!website_open($pdo, $pid)) { return website_hidden_note('Cet arbre'); }
            $gens = max(2, min(8, safe_int($a['gens'] ?? 5) ?: 5)); $openG = max(1, min($gens, safe_int($a['ouvert'] ?? 3) ?: 3));
            $node = static function (int $id, int $g) use (&$node, $pdo, $gens, $openG, $lang): string {
                if (!website_open($pdo, $id)) { return '<li>' . website_avA_box($pdo, $id) . '</li>'; } // caché : ni son nom, ni ses parents
                $kids = '';
                if ($g < $gens) { $par = website_parents($pdo, $id); foreach (['father', 'mother'] as $k) { if ($par[$k]) { $kids .= $node($par[$k], $g + 1); } } }
                $btn = $kids !== '' ? '<button type="button" class="lc-av-dep" aria-expanded="' . ($g < $openG ? 'true' : 'false') . '" aria-label="' . website_e(website_avA_t($lang, 'open')) . '">' . ($g < $openG ? '−' : '+') . '</button>' : '';
                return '<li' . ($kids !== '' && $g >= $openG ? ' class="is-ferme"' : '') . '>' . website_avA_box($pdo, $id, $btn) . ($kids !== '' ? '<ul>' . $kids . '</ul>' : '') . '</li>';
            };
            return '<div class="lc-av-arbre" data-lc-av="arbre"><div class="lc-av-arbre-vue" tabindex="0" aria-label="' . website_e(website_avA_t($lang, 'tree')) . '"><div class="lc-av-arbre-plan"><ul>' . $node($pid, 1) . '</ul></div></div></div>';
        case 'frisevive':
            if (!website_open($pdo, $pid)) { return website_hidden_note('Cette frise'); }
            $scope = in_array($a['scope'] ?? '', ['ancetres', 'descendants', 'famille'], true) ? (string) $a['scope'] : 'ancetres';
            $ids = [$pid => true];
            if ($scope === 'ancetres') { $q = [[$pid, 1]]; while ($q && count($ids) < 60) { [$x, $g] = array_shift($q); if ($g >= 6) { continue; } foreach (website_parents($pdo, $x) as $y) { if ($y && website_open($pdo, $y) && !isset($ids[$y])) { $ids[$y] = true; $q[] = [$y, $g + 1]; } } } }
            elseif ($scope === 'descendants') { $q = [[$pid, 1]]; while ($q && count($ids) < 60) { [$x, $g] = array_shift($q); if ($g >= 5) { continue; } foreach (website_avA_children($pdo, $x) as $y) { if (website_open($pdo, $y) && !isset($ids[$y])) { $ids[$y] = true; $q[] = [$y, $g + 1]; } } } }
            else { foreach (website_parents($pdo, $pid) as $y) { if ($y && website_open($pdo, $y)) { $ids[$y] = true; } } foreach (website_avA_children($pdo, $pid) as $y) { if (website_open($pdo, $y)) { $ids[$y] = true; } } }
            $rows = [];
            foreach (array_keys($ids) as $id) {
                $p = $pv['persons'][$id] ?? null; if (!$p) { continue; }
                $b = website_avA_byear($p); $d = website_avA_dyear($p); if (!$b && !$d) { continue; }
                $b = $b ?: $d - 1; $d = $d ?: min((int) date_ici('Y'), $b + 1);
                $rows[] = ['id' => $id, 'b' => $b, 'd' => max($d, $b), 'p' => $p];
            }
            if (!$rows) { return '<p class="lc-note">' . website_e(website_avA_t($lang, 'empty')) . '</p>'; }
            usort($rows, static fn($x, $y) => $x['b'] <=> $y['b']);
            $a0 = (int) floor((min(array_column($rows, 'b')) - 5) / 10) * 10; $a1 = (int) ceil((max(array_column($rows, 'd')) + 5) / 10) * 10;
            $step = $a1 - $a0 > 300 ? 50 : ($a1 - $a0 > 120 ? 25 : 10);
            $axe = ''; for ($y = $a0; $y <= $a1; $y += $step) { $axe .= '<span style="--a:' . $y . '">' . $y . '</span>'; }
            $vies = '';
            foreach ($rows as $r) {
                $ph = website_portrait($pdo, (int) $r['id'], $img);
                $vies .= '<li><span class="lc-av-barre" tabindex="0" style="--d:' . $r['b'] . ';--f:' . $r['d'] . '"><b>' . website_e(website_name($r['p'])) . '</b> <small>' . website_e(website_years($r['p'])) . '</small>' . $ph . '</span></li>';
            }
            $ep = '';
            if (($a['epoque'] ?? '1') !== '0') {
                if (!function_exists('world_events_bundled') && is_file(__DIR__ . '/monde_autour.php')) { require_once __DIR__ . '/monde_autour.php'; }
                $n = 0;
                foreach (function_exists('world_events_bundled') ? world_events_bundled()['events'] : [] as $e) {
                    $f = (int) ($e['from'] ?? 0); $t = max($f, (int) ($e['to'] ?? $f));
                    if ((int) ($e['level'] ?? 2) !== 1 || $t < $a0 || $f > $a1 || ++$n > 30) { continue; }
                    $ep .= '<li><span class="lc-av-barre" tabindex="0" style="--d:' . max($f, $a0) . ';--f:' . min(max($t, $f + 1), $a1) . '" title="' . website_e((string) ($e['desc'] ?? '')) . '">' . website_e((string) $e['title']) . ' <small>' . $f . ($t > $f ? '–' . $t : '') . '</small></span></li>';
                }
            }
            return '<div class="lc-av-frise" data-lc-av="frise" style="--lc-a0:' . $a0 . ';--lc-a1:' . $a1 . '"><div class="lc-av-frise-piste" tabindex="0"><div class="lc-av-frise-in"><div class="lc-av-frise-axe">' . $axe . '</div>'
                . '<h4>' . website_e(website_avA_t($lang, 'life')) . '</h4><ol class="lc-av-vies">' . $vies . '</ol>' . ($ep !== '' ? '<h4>' . website_e(website_avA_t($lang, 'era')) . '</h4><ol class="lc-av-epoque">' . $ep . '</ol>' : '') . '</div></div></div>';
        case 'mur':
            if (!website_open($pdo, $pid)) { return website_hidden_note('Ce mur'); }
            $with = safe_int($a['person2'] ?? 0); if ($with && !website_open($pdo, $with)) { $with = 0; }
            $gens = max(1, min(6, safe_int($a['gens'] ?? 4) ?: 4));
            $levels = []; $seen = [$pid => true]; $front = [$pid];
            for ($g = 1; $g <= $gens && $front; $g++) {
                $next = [];
                foreach ($front as $x) {
                    foreach (website_avA_children($pdo, $x, $g === 1 ? $with : 0) as $c) {
                        if (isset($seen[$c])) { continue; } $seen[$c] = true;
                        if (!website_open($pdo, $c)) { continue; } // caché : ni lui, ni ses descendants
                        $levels[$g][] = $c; $next[] = $c;
                        if (count($seen) > 400) { break 3; }
                    }
                }
                $front = $next;
            }
            $all = array_merge(...array_values($levels ?: [[]]));
            $names = []; $minY = null;
            foreach ($all as $id) { $p = $pv['persons'][$id]; $names[mb_strtoupper(trim((string) $p['last_name']))] = true; $y = website_avA_byear($p); if ($y) { $minY = $minY === null ? $y : min($minY, $y); } }
            $head = website_e(website_name($pv['persons'][$pid])) . ($with ? ' &amp; ' . website_e(website_name($pv['persons'][$with])) : '');
            $nums = '<div class="lc-av-chiffres">' . '<div class="lc-av-chiffre"><b data-lc-compte="' . count($all) . '">' . count($all) . '</b><span>' . website_e(website_avA_t($lang, 'desc')) . '</span></div>'
                . '<div class="lc-av-chiffre"><b data-lc-compte="' . count($levels) . '">' . count($levels) . '</b><span>' . website_e(website_avA_t($lang, 'gens')) . '</span></div>'
                . '<div class="lc-av-chiffre"><b data-lc-compte="' . count(array_filter(array_keys($names))) . '">' . count(array_filter(array_keys($names))) . '</b><span>' . website_e(website_avA_t($lang, 'names')) . '</span></div>'
                . ($minY ? '<div class="lc-av-chiffre"><b>' . $minY . '</b><span>' . website_e(website_avA_t($lang, 'since')) . '</span></div>' : '') . '</div>';
            if (!$all) { return '<div class="lc-av-mur"><h3>' . $head . '</h3><p class="lc-note">' . website_e(website_avA_t($lang, 'empty')) . '</p></div>'; }
            if (($a['style'] ?? '') === 'eventail') {
                $W = 600; $cx = 300; $cy = 300; $r0 = 60; $rw = (int) floor(230 / max(1, count($levels)));
                $svg = '<svg viewBox="0 0 600 310" role="img" aria-label="' . website_e(strip_tags(html_entity_decode($head))) . '"><circle cx="300" cy="300" r="' . ($r0 - 4) . '" fill="var(--lc-principale,#7a2a2a)"/>';
                foreach ($levels as $g => $ids) {
                    $n = count($ids); $ri = $r0 + ($g - 1) * $rw; $ro = $ri + $rw - 2;
                    foreach ($ids as $i => $id) {
                        $t0 = M_PI + M_PI * $i / $n; $t1 = M_PI + M_PI * ($i + 1) / $n; $tm = ($t0 + $t1) / 2;
                        $pt = static fn($r, $t) => round($cx + $r * cos($t), 1) . ',' . round($cy + $r * sin($t), 1);
                        $col = 'color-mix(in srgb,var(--lc-principale,#7a2a2a) ' . (85 - $g * 12) . '%,#fff)';
                        $p = $pv['persons'][$id];
                        $svg .= '<path d="M' . $pt($ri, $t0) . ' A' . $ri . ',' . $ri . ' 0 0,1 ' . $pt($ri, $t1) . ' L' . $pt($ro, $t1) . ' A' . $ro . ',' . $ro . ' 0 0,0 ' . $pt($ro, $t0) . ' Z" style="fill:' . $col . '"><title>' . website_e(website_name($p) . ' ' . website_years($p)) . '</title></path>';
                        if ($n <= 24) { $deg = round(rad2deg($tm), 1) + 180; $c = explode(',', $pt(($ri + $ro) / 2, $tm)); $svg .= '<text x="' . $c[0] . '" y="' . $c[1] . '" text-anchor="middle" dominant-baseline="middle" transform="rotate(' . ($deg > 90 && $deg < 270 ? $deg - 180 : $deg) . ' ' . $c[0] . ' ' . $c[1] . ')">' . website_e(mb_substr(trim(preg_split('/\s+/u', (string) $p['first_name'])[0] ?? ''), 0, 14)) . '</text>'; }
                    }
                }
                return '<div class="lc-av-mur lc-av-eventail"><h3>' . $head . '</h3>' . $nums . $svg . '</svg></div>';
            }
            $h = '<div class="lc-av-mur"><h3>' . $head . '</h3>' . $nums;
            foreach ($levels as $g => $ids) {
                $h .= '<h4>' . website_e(website_avA_t($lang, 'gen')) . ' ' . $g . '</h4><ul class="lc-av-mur-grille">';
                foreach ($ids as $id) {
                    $p = $pv['persons'][$id]; $ph = website_portrait($pdo, $id, $img);
                    $ini = mb_strtoupper(mb_substr(trim((string) $p['first_name']), 0, 1) . mb_substr(trim((string) $p['last_name']), 0, 1));
                    $h .= '<li>' . ($ph !== '' ? $ph : '<span class="lc-av-ini" aria-hidden="true">' . website_e($ini) . '</span>') . website_avA_box($pdo, $id) . '</li>';
                }
                $h .= '</ul>';
            }
            return $h . '</div>';
        case 'chiffresvifs':
            $ids = array_values(array_filter(array_keys($pv['persons']), static fn($id) => website_open($pdo, (int) $id)));
            $names = []; $minY = null;
            foreach ($ids as $id) { $p = $pv['persons'][$id]; $names[mb_strtoupper(trim((string) $p['last_name']))] = true; $y = website_avA_byear($p); if ($y) { $minY = $minY === null ? $y : min($minY, $y); } }
            $places = 0;
            if ($ids) { try { $places = (int) $pdo->query('SELECT COUNT(DISTINCT e.place_id) FROM events e WHERE e.place_id IS NOT NULL AND e.person_id IN (' . implode(',', array_map('intval', $ids)) . ')' . (website_has_private_events($pdo) ? ' AND COALESCE(e.is_private,0)=0' : ''))->fetchColumn(); } catch (Throwable $_) { $places = 0; } }
            $c = static fn($n, $k) => '<div class="lc-av-chiffre"><b data-lc-compte="' . $n . '">' . $n . '</b><span>' . website_e(website_avA_t($lang, $k)) . '</span></div>';
            return '<div class="lc-av-chiffres">' . $c(count($ids), 'people') . $c(count(array_filter(array_keys($names))), 'names') . $c($places, 'places') . ($minY ? '<div class="lc-av-chiffre"><b>' . $minY . '</b><span>' . website_e(website_avA_t($lang, 'since')) . '</span></div>' : '') . '</div>';
        case 'pdf':
            $mid = safe_int($a['media'] ?? 0); $n = max(0, min(60, safe_int($a['pages'] ?? 0)));
            if (!$mid || !website_media_ok($pdo, $mid)) { return website_hidden_note('Ce document'); }
            $s = $pdo->prepare('SELECT title, filename FROM media WHERE id=?'); $s->execute([$mid]); $m = $s->fetch(PDO::FETCH_ASSOC);
            if (!$m) { return '<p class="lc-note">' . website_e(website_avA_t($lang, 'empty')) . '</p>'; }
            $asset = $ctx['asset'] ?? null; $fz = is_array($ctx['frozen'] ?? null) ? $ctx['frozen'] : []; $pages = '';
            for ($i = 1; $i <= $n; $i++) {
                $d = $fz["pdf:$mid:$i"] ?? null; if (!is_string($d) || !$asset) { continue; }
                $u = $asset($d, 'document'); if ($u === '') { continue; }
                $pages .= '<img src="' . website_e($u) . '" alt="' . website_e(website_avA_t($lang, 'page') . ' ' . $i . ' / ' . $n) . '" loading="lazy"' . ($i === 1 ? ' class="is-vue"' : '') . '>';
            }
            $c = website_avA_ctx(); $link = '';
            if ($c['mode'] === 'export' && ($path = website_media_path((string) $m['filename'])) && strtolower(pathinfo($path, PATHINFO_EXTENSION)) === 'pdf' && filesize($path) <= 40000000) {
                $doc = 'documents/d' . $mid . '.pdf'; website_avA_ctx_add('docs', $doc, $path);
                $link = ' · <a href="' . $doc . '" download>' . website_e(website_avA_t($lang, 'pdf')) . '</a>';
            }
            return '<figure class="lc-av-pdf" data-lc-av="pdf"><div class="lc-av-pdf-pages">' . ($pages !== '' ? $pages : '<p class="lc-note">' . website_e(website_avA_t($lang, 'empty')) . '</p>') . '</div><figcaption>' . website_e((string) ($a['titre'] ?? '') !== '' ? (string) $a['titre'] : (string) $m['title']) . $link . '</figcaption></figure>';
    }
    return null;
}

/* ═════════ ⚡ images : on retient quel média est derrière chaque image du site ═════════ */
function website_avA_wrap_img(callable $img): callable
{
    return static function (string $file) use ($img): string {
        $u = $img($file);
        if ($u !== '' && str_starts_with($u, 'images/')) { website_avA_ctx_add('imgs', $u, ltrim(str_replace('\\', '/', $file), '/')); }
        return $u;
    };
}
function website_avA_cache_dir(): string { return DATA_DIR . '/cache/site-images'; }
function website_avA_cache_key(string $path, int $w, string $fmt): string { return website_avA_cache_dir() . '/' . sha1($path . '|' . (int) @filemtime($path) . '|' . (int) @filesize($path) . '|' . $w . '|' . $fmt) . '.' . $fmt; }
/** une taille d'une image, dans un format (jpg|png|webp|avif) : GD, sinon (AVIF, WebP) ce que le navigateur a préparé (cache) ; null si impossible */
function website_avA_variant(string $path, int $w, string $fmt): ?string
{
    $cached = website_avA_cache_key($path, $w, $fmt);
    if (in_array($fmt, ['avif', 'webp'], true) && is_file($cached)) { return (string) file_get_contents($cached); }
    if ($fmt === 'avif' && (!function_exists('imageavif') || empty(gd_info()['AVIF Support']))) { return null; }
    if ($fmt === 'webp' && !function_exists('imagewebp')) { return null; }
    $info = @getimagesize($path);
    if (!$info || !extension_loaded('gd') || (int) $info[0] * (int) $info[1] > 60000000) { return null; }
    $loader = match ($info[2]) { IMAGETYPE_JPEG => 'imagecreatefromjpeg', IMAGETYPE_PNG => 'imagecreatefrompng', IMAGETYPE_WEBP => 'imagecreatefromwebp', IMAGETYPE_GIF => 'imagecreatefromgif', default => null };
    $im = $loader && function_exists($loader) ? @$loader($path) : null; if (!$im) { return null; }
    $r = min(1, $w / max(1, (int) $info[0], (int) $info[1])); $W = max(1, (int) round($info[0] * $r)); $H = max(1, (int) round($info[1] * $r));
    $out = imagecreatetruecolor($W, $H); imagealphablending($out, false); imagesavealpha($out, true);
    imagefill($out, 0, 0, $fmt === 'jpg' ? imagecolorallocate($out, 255, 255, 255) : imagecolorallocatealpha($out, 0, 0, 0, 127));
    if ($fmt === 'jpg') { imagealphablending($out, true); }
    imagecopyresampled($out, $im, 0, 0, 0, 0, $W, $H, (int) $info[0], (int) $info[1]);
    ob_start();
    $ok = match ($fmt) { 'jpg' => imagejpeg($out, null, 82), 'png' => imagepng($out, null, 8), 'webp' => imagewebp($out, null, 80), 'avif' => @imageavif($out, null, 55), default => false };
    $b = (string) ob_get_clean(); imagedestroy($out); imagedestroy($im);
    return $ok && $b !== '' ? $b : null;
}
/** la légende de la visionneuse : titre, date, lieu (d'un événement non confidentiel), personnes (qui paraissent) */
function website_avA_media_meta(PDO $pdo, string $file): array
{
    $m = website_media_by_file($pdo, $file); if (!$m) { return []; }
    $out = ['titre' => (string) ($m['title'] ?? ''), 'date' => trim((string) ($m['date_text'] ?? '')) !== '' ? display_date((string) $m['date_text']) : ''];
    $who = [];
    foreach (array_keys(website_media_people($pdo)[(int) $m['id']] ?? []) as $pid) { if (website_open($pdo, (int) $pid)) { $who[] = website_name(website_privacy($pdo)['persons'][(int) $pid]); } }
    $out['qui'] = implode(', ', array_slice($who, 0, 12));
    try {
        $s = $pdo->prepare("SELECT pl.name FROM media_links ml JOIN events e ON ml.entity_type='event' AND e.id=ml.entity_id JOIN places pl ON pl.id=e.place_id WHERE ml.media_id=?" . (website_has_private_events($pdo) ? ' AND COALESCE(e.is_private,0)=0' : '') . ' LIMIT 1');
        $s->execute([(int) $m['id']]); $out['lieu'] = (string) ($s->fetchColumn() ?: '');
    } catch (Throwable $_) { $out['lieu'] = ''; }
    return $out;
}

/* ═════════ Ce qui se passe à la fabrication (appelé par website_build) ═════════ */
function website_avA_is_locked(array $site, int $i): bool
{
    return in_array((string) ($site['pages'][$i]['id'] ?? ''), $site['avA']['locked'] ?? [], true);
}
function website_avA_has_locked(array $site): bool { return !empty($site['avA']['locked']); }

/** 🔒 le corps d'une page verrouillée (elle, et chacune de ses traductions) : chiffré avec le mot de passe du verrou, ses photos et médias dedans si demandé ; sans mot de passe, vide */
function website_avA_lock(string $body, string $lang, array $av, string $mode, array &$files, array &$sum): string
{
    $st = function_exists('website_v5a_state') ? website_v5a_state() : null; $key = (string) ($st['key'] ?? '');
    $media = '#((?:\s(?:src|poster|href)\s*=\s*"|url\(\s*["\']?))((?:images|medias|documents)/[^"\')\s]+)#i';
    if ($key === '') {
        if (preg_match_all($media, $body, $mm)) { foreach ($mm[2] as $f) { website_avA_ctx_add('sealed', $f, true); } } // la page part vide : ses photos et ses médias ne partent pas non plus
        $note = 'Pages verrouillées : sans mot de passe, elles partent vides. Fabrique le site avec « 🌳 Site familial complet » et le verrou.';
        if (!in_array($note, $sum['avA']['notes'] ?? [], true)) { $sum['avA']['notes'][] = $note; }
        return '<main class="lc-verrou section"><div class="conteneur"><h1>🔒 ' . website_e(website_avA_t($lang, 'locked')) . '</h1><p>' . website_e(website_avA_t($lang, 'nolock')) . '</p></div></main>';
    }
    if ($av['lockMedia'] && $mode === 'export') { // les photos et médias de la page voyagent dans le texte chiffré (data:), et ne restent pas lisibles à côté
        $body = (string) preg_replace_callback($media, static function ($m) use (&$files) {
            if (!isset($files[$m[2]])) { return $m[0]; }
            $ext = strtolower(pathinfo($m[2], PATHINFO_EXTENSION));
            $mime = ['jpg' => 'image/jpeg', 'jpeg' => 'image/jpeg', 'png' => 'image/png', 'webp' => 'image/webp', 'avif' => 'image/avif', 'gif' => 'image/gif', 'pdf' => 'application/pdf', 'vtt' => 'text/vtt'][$ext] ?? (SITE_AV_EXT[$ext] ?? 'application/octet-stream');
            website_avA_ctx_add('sealed', $m[2], true);
            return $m[1] . 'data:' . $mime . ';base64,' . base64_encode($files[$m[2]]);
        }, (string) preg_replace('#<source\b(?=[^>]*\ssrcset=)[^>]*>|\ssrcset="[^"]*"#i', '', $body)); // les tailles d'une image, pas la <source src> d'une vidéo ou d'un son
    }
    $x = website_v5a_seal($body, $key);
    if ($mode !== 'check' && !isset($files['js/verrou-lcnda.js'])) { $files['js/verrou-lcnda.js'] = 'window.LCNDA_VERROU_CLE=' . json_encode(['s' => base64_encode((string) $st['salt']), 'i' => SITE_V5A_ITER]) . ";\n" . website_v5a_lock_js(); }
    return '<main class="lc-verrou section" data-lc5-v="' . $x['v'] . '" data-lc5-c="' . $x['c'] . '" data-lc5-bad="' . website_e(website_v5a_t($lang, 'bad')) . '" data-lc5-nocrypto="' . website_e(website_v5a_t($lang, 'nocrypto')) . '"><div class="conteneur">'
        . '<h1>🔒 ' . website_e(website_avA_t($lang, 'locked')) . '</h1><form class="lc5-form"><label>' . website_e(website_v5a_t($lang, 'password')) . ' <input type="password" autocomplete="current-password" required></label><button type="submit">' . website_e(website_v5a_t($lang, 'open')) . '</button></form>'
        . '<p class="lc5-err" hidden></p><noscript><p>' . website_e(website_v5a_t($lang, 'noscript')) . '</p></noscript></div></main>';
}
/** le titre et la description d'une page verrouillée restent dans la page (son nom, lui, est au menu) */
function website_avA_hide_meta(array $site): array
{
    foreach ($site['pages'] as $i => $p) { if (website_avA_is_locked($site, $i)) { $site['pages'][$i]['title'] = ''; $site['pages'][$i]['desc'] = ''; } }
    return $site;
}

/** les corps des pages, avant d'en faire des documents : images légères, légendes de la visionneuse, pages verrouillées */
function website_avA_pages(PDO $pdo, array $site, array &$pages, array &$files, array &$sum, string $mode): void
{
    $c = website_avA_ctx(); $lang = $c['lang'];
    foreach ($c['docs'] as $doc => $path) { if ($mode === 'export' && !isset($files[$doc])) { $files[$doc] = (string) file_get_contents($path); } }
    $av = website_avA_of($site); if (!$av) { return; }
    $site['avA'] = $av;
    $sum['avA'] = ['variants' => 0, 'locked' => 0, 'notes' => []];
    if ($mode === 'export') { $files['js/avance-lcnda.js'] = website_avA_runtime_js(); }
    $imgs = $c['imgs']; $made = [];
    foreach ($pages as $i => $body) {
        // 🔍 ⚡ chaque image de la base : sa légende (visionneuse), ses tailles et formats (images légères)
        $body = (string) preg_replace_callback('#<img\b([^>]*?)\ssrc="(images/[^"]+)"([^>]*)>#i', static function ($m) use ($pdo, $av, $imgs, &$files, &$made, &$sum, $mode) {
            $u = $m[2]; $file = $imgs[$u] ?? null; if ($file === null) { return $m[0]; }
            $tag = $m[0];
            if ($av['lightbox'] && !str_contains($tag, 'data-lc-lb')) {
                $meta = website_avA_media_meta($pdo, $file); $add = ' data-lc-lb';
                foreach (['date', 'lieu', 'qui'] as $k) { if (($meta[$k] ?? '') !== '') { $add .= ' data-lc-' . $k . '="' . website_e($meta[$k]) . '"'; } }
                $tag = substr($tag, 0, 4) . $add . substr($tag, 4);
            }
            if (!$av['light']['on'] || $mode !== 'export' || str_contains($tag, 'srcset')) { return $tag; }
            $path = website_media_path($file); if (!$path) { return $tag; }
            $info = @getimagesize($path); $w0 = (int) ($info[0] ?? 0); $h0 = (int) ($info[1] ?? 0); if (!$w0) { return $tag; }
            $base = (string) preg_replace('/\.[a-z0-9]+$/i', '', $u); $ext = strtolower(pathinfo($u, PATHINFO_EXTENSION)); $full = min(SITE_IMG_MAX, max($w0, $h0));
            $sizes = array_values(array_filter(SITE_AVA_SIZES, static fn($s) => $s < $full));
            $set = static function (string $fmt) use ($sizes, $full, $base, $path, $u, $ext, &$files, &$made, &$sum): string {
                $parts = [];
                foreach (array_merge($sizes, [$full]) as $s) {
                    $name = $s === $full && $fmt === $ext ? $u : "{$base}-{$s}.{$fmt}";
                    if (!isset($files[$name]) && !isset($made[$name])) { $b = website_avA_variant($path, $s, $fmt); if ($b === null) { return ''; } $files[$name] = $b; $made[$name] = true; $sum['avA']['variants']++; }
                    $parts[] = $name . ' ' . (int) round($s * min(1, 1)) . 'w';
                }
                return implode(', ', $parts);
            };
            $sz = ' sizes="(max-width: 640px) 100vw, 960px"';
            $src = '';
            if ($av['light']['avif'] && ($s = $set('avif')) !== '') { $src .= '<source type="image/avif" srcset="' . $s . '"' . $sz . '>'; }
            if ($av['light']['webp'] && ($s = $set('webp')) !== '') { $src .= '<source type="image/webp" srcset="' . $s . '"' . $sz . '>'; }
            $fb = $set($ext === 'png' ? 'png' : 'jpg');
            if ($fb !== '') { $tag = substr($tag, 0, 4) . ' srcset="' . $fb . '"' . $sz . ($h0 ? ' width="' . min($w0, SITE_IMG_MAX) . '" height="' . (int) round($h0 * min(1, SITE_IMG_MAX / max($w0, $h0))) . '"' : '') . substr($tag, 4); }
            return $src !== '' ? '<picture>' . $src . $tag . '</picture>' : $tag;
        }, $body);
        // 🔒 une page écrite à la main, verrouillée : chiffrée avec le mot de passe du verrou (ses photos et médias dedans, si demandé)
        if (website_avA_is_locked($site, $i)) {
            $sum['avA']['locked']++;
            $body = website_avA_lock($body, $lang, $av, $mode, $files, $sum);
        }
        $pages[$i] = $body;
    }
    // 🧭 la page « Plan du site »
    if ($av['plan'] && $mode === 'export') {
        $kids = [];
        foreach ($site['pages'] as $i => $p) { if ($i > 0) { $kids[$av['parents'][$p['id']] ?? $site['pages'][0]['id']][] = $i; } }
        $li = static function (int $i, int $depth) use (&$li, $site, $kids): string {
            $p = $site['pages'][$i]; $sub = '';
            if ($depth < 8) { foreach ($kids[$p['id']] ?? [] as $k) { $sub .= $li($k, $depth + 1); } }
            return '<li><a href="' . website_e(website_page_file($p, $i)) . '">' . website_e($p['name']) . '</a>' . (website_avA_is_locked($site, $i) ? ' 🔒' : '') . ($sub !== '' ? '<ul>' . $sub . '</ul>' : '') . '</li>';
        };
        $orph = ''; $reach = [];
        $walk = static function (string $id) use (&$walk, &$reach, $kids, $site): void { foreach ($kids[$id] ?? [] as $k) { if (!isset($reach[$k])) { $reach[$k] = true; $walk($site['pages'][$k]['id']); } } };
        $walk($site['pages'][0]['id']);
        foreach ($site['pages'] as $i => $p) { if ($i > 0 && !isset($reach[$i])) { $orph .= $li($i, 0); } } // une boucle de parents : la page reste au plan
        $st = function_exists('website_v5a_state') ? website_v5a_state() : null; $more = '';
        if ($st && !empty($st['v']['people'])) { $more .= '<li><a href="noms.html">' . website_e(website_v5a_t($lang, 'names')) . '</a></li>'; }
        if ($st && !empty($st['v']['news'])) { $more .= '<li><a href="actualites.html">' . website_e(website_v5a_t($lang, 'news')) . '</a></li>'; }
        if ($st && !empty($st['v']['legal']['on'])) { $more .= '<li><a href="mentions-legales.html">' . website_e(website_v5a_t($lang, 'legal')) . '</a></li>'; }
        $plan = '<main class="section lc-av-plan"><div class="conteneur"><h1>' . website_e(website_avA_t($lang, 'plan')) . '</h1><ul>' . $li(0, 0) . $orph . $more . '</ul></div></main>';
        $s2 = $site; $s2['pages'][] = ['id' => 'lc-plan', 'name' => website_avA_t($lang, 'plan'), 'slug' => 'plan-du-site', 'ext' => 'html', 'html' => '', 'title' => '', 'desc' => ''];
        if (!isset($files['plan-du-site.html'])) { $files['plan-du-site.html'] = website_document($s2, count($s2['pages']) - 1, $plan, null, null, 'export', false, []); }
    }
}

/** après tout (pages de personnes comprises) : les fichiers mis dans une page verrouillée, et que plus rien ne montre en clair, partent */
function website_avA_final(array &$files): void
{
    $sealed = website_avA_ctx()['sealed'] ?? []; if (!$sealed) { return; }
    $text = '';
    foreach ($files as $p => $c) { if (preg_match('/\.(html?|php|css|js|xml)$/i', (string) $p)) { $text .= $c; } }
    foreach (array_keys($sealed) as $p) {
        $base = (string) preg_replace('/(-\d+)?\.[a-z0-9]+$/i', '', $p);
        if (!str_contains($text, $p)) { foreach (array_keys($files) as $f) { if (str_starts_with((string) $f, $base) && preg_match('/^' . preg_quote($base, '/') . '(-\d+)?\.[a-z0-9]+$/i', (string) $f) && !str_contains($text, (string) $f)) { unset($files[$f]); } } }
    }
}

/** les réglages du site avancé ; un site sans réglages mais avec un bloc avancé : les réglages de départ (sans visionneuse) */
function website_avA_of(array $site): ?array
{
    if (is_array($site['avA'] ?? null)) { return $site['avA']; }
    foreach ($site['pages'] ?? [] as $p) {
        if (preg_match('#class\s*=\s*["\'][^"\']*\blc-(onglets|rebours|avap|alerte|haut|acte|grille)\b|data-lc-block\s*=\s*["\']?(arbrevif|frisevive|mur|chiffresvifs|pdf)\b|data-lc-compte#i', (string) ($p['html'] ?? ''))) { return website_avA_clean(['lightbox' => false]); }
    }
    return null;
}

/** le document d'une page : thème, bouton clair/sombre, fil d'Ariane, plan du site, script ; $js === null : fichiers à part */
function website_avA_doc(array $site, int $idx, string $h, ?string $js): string
{
    $av = website_avA_of($site); if (!$av) { return $h; }
    $lang = substr((string) ($site['settings']['lang'] ?? 'fr'), 0, 2); $page = $site['pages'][$idx] ?? null; if (!$page) { return $h; }
    $attrs = ' data-lc-av="' . website_e(website_avA_js_texts($lang)) . '"' . ($av['theme'] !== '' ? ' data-lc-theme="' . $av['theme'] . '"' : '') . ($av['lightbox'] ? ' data-lc-lb' : '');
    $h = (string) preg_replace('#<html\b#', '<html' . $attrs, $h, 1);
    $top = '';
    if ($av['toggle']) { $top .= '<button type="button" class="lc-av-mode" aria-pressed="false" data-sombre="' . website_e(website_avA_t($lang, 'dark')) . '" data-clair="' . website_e(website_avA_t($lang, 'light')) . '">🌙<span class="lc-av-mode-t" hidden>' . website_e(website_avA_t($lang, 'dark')) . '</span></button>'; }
    $crumb = '';
    if ($av['crumbs'] && $idx > 0 && ($page['id'] ?? '') !== 'lc-plan') {
        $chain = []; $byId = []; foreach ($site['pages'] as $i => $p) { $byId[$p['id']] = $i; }
        $cur = $av['parents'][$page['id']] ?? null; $guard = 0;
        while ($cur !== null && isset($byId[$cur]) && $byId[$cur] > 0 && $guard++ < 10) { array_unshift($chain, $byId[$cur]); $cur = $av['parents'][$cur] ?? null; }
        $li = '<li><a href="' . website_e(website_page_file($site['pages'][0], 0)) . '">' . website_e(website_avA_t($lang, 'home')) . '</a></li>';
        foreach (array_unique($chain) as $i) { if ($i !== $idx) { $li .= '<li><a href="' . website_e(website_page_file($site['pages'][$i], $i)) . '">' . website_e($site['pages'][$i]['name']) . '</a></li>'; } }
        $crumb = '<nav class="lc-ariane conteneur" aria-label="' . website_e(website_avA_t($lang, 'crumb')) . '"><ol>' . $li . '<li aria-current="page">' . website_e($page['name']) . '</li></ol></nav>';
    }
    if ($top !== '' || $crumb !== '') {
        $hasHead = preg_match('#<body>\n\s*<header\b.*?</header>#is', $h, $mm, PREG_OFFSET_CAPTURE);
        if ($hasHead) { $at = $mm[0][1] + strlen($mm[0][0]); $h = substr($h, 0, $at) . "\n" . $crumb . substr($h, $at); $h = (string) preg_replace('#<body>\n#', "<body>\n" . $top, $h, 1); }
        else { $h = (string) preg_replace_callback('#<body>\n#', static fn() => "<body>\n" . $top . $crumb . "\n", $h, 1); }
    }
    $foot = $av['plan'] && $js === null && ($page['id'] ?? '') !== 'lc-plan' ? '<p class="lc-av-pied"><a href="plan-du-site.html">' . website_e(website_avA_t($lang, 'plan')) . '</a></p>' . "\n" : '';
    $locked = website_avA_is_locked($site, $idx) && str_contains($h, 'data-lc5-c=');
    $script = ($locked ? ($js === null ? "<script src=\"js/verrou-lcnda.js\" defer></script>\n" : '') : '')
        . ($js === null ? "<script src=\"js/avance-lcnda.js\" defer></script>\n" : '<script>' . website_js_clean(website_avA_runtime_js()) . "</script>\n");
    $pos = strrpos($h, '</body>');
    return $pos === false ? $h : substr($h, 0, $pos) . $foot . $script . substr($h, $pos);
}
function website_avA_runtime_js(): string { return (string) @file_get_contents(APP_ROOT . '/assets/js/site-avance-lcnda.js'); }

/* ═════════ 🌿 un sous-site par branche ═════════ */
function website_avA_branch_site(array $site, array $br): array
{
    $s = $site; $pid = (int) $br['person'];
    $s['settings']['title'] = $br['name']; $s['theme']['primary'] = $br['primary']; $s['theme']['accent'] = $br['accent'];
    foreach ($s['pages'] as &$p) { // un bloc « suit la branche » (data-branche="1") : sa personne devient celle de la branche
        $p['html'] = (string) preg_replace_callback('#<[a-z][a-z0-9]*\b[^>]*\sdata-branche\s*=\s*["\']?1[^>]*>#i', static fn($m) => (string) preg_replace('#\sdata-person\s*=\s*("[^"]*"|\'[^\']*\'|[^\s>]+)#i', ' data-person="' . $pid . '"', $m[0]), (string) $p['html']);
    }
    unset($p);
    $lang = substr((string) ($s['settings']['lang'] ?? 'fr'), 0, 2);
    $first = $s['pages'][0]['html'];
    $head = preg_match('#^\s*(<header\b.*?</header>)#is', $first, $m) ? $m[1] : '';
    $foot = preg_match('#(<footer\b(?:(?!<footer\b).)*?</footer>)\s*$#is', $first, $m) ? $m[1] : '';
    $sec = static fn(string $t, string $blk) => '<section class="section"><div class="conteneur"><h2>' . website_e($t) . '</h2><div class="lc-bloc" ' . $blk . '></div></div></section>';
    $html = $head . "\n" . '<section class="bandeau"><div class="conteneur"><h1>' . website_e($br['name']) . '</h1></div></section>'
        . $sec(website_avA_t($lang, 'tree'), 'data-lc-block="arbrevif" data-person="' . $pid . '" data-gens="6"')
        . $sec(website_avA_t($lang, 'wall'), 'data-lc-block="mur" data-person="' . $pid . '" data-gens="4"')
        . $sec(website_avA_t($lang, 'life'), 'data-lc-block="frisevive" data-person="' . $pid . '" data-scope="ancetres"') . "\n" . $foot;
    $slugs = array_column($s['pages'], 'slug'); $slug = 'notre-branche'; $k = 2; while (in_array($slug, $slugs, true)) { $slug = 'notre-branche-' . $k++; }
    array_splice($s['pages'], 1, 0, [['id' => 'lc-branche', 'name' => website_avA_t($lang, 'branch'), 'slug' => $slug, 'ext' => 'html', 'html' => $html, 'title' => '', 'desc' => '']]);
    if (count($s['pages']) > SITE_PAGES_MAX) { array_pop($s['pages']); }
    $s['avA']['branches'] = [];
    return $s;
}

/* ═════════ POST / GET website_avance ═════════ */
function website_avA_dispatch(PDO $pdo, bool $isWrite, array $q): never
{
    try {
        $op = (string) ($q['op'] ?? '');
        if ($isWrite && function_exists('kiosk_state') && !empty(kiosk_state()['on'])) { json_response(['error' => 'Mode consultation : rien n’est fabriqué.', 'kiosk' => true], 423); }
        if ($isWrite && function_exists('lan_device') && lan_device()) { json_response(['error' => 'Invité du réseau : lecture seulement.'], 403); }
        if (!$isWrite && $op === 'img_need') { // ⚡ les images du site qu'il faudrait encore en AVIF / WebP (PHP ne sait pas les faire) : lecture seule
            [, $site] = website_load($pdo, safe_int($q['id'] ?? 0));
            $fmts = array_values(array_filter(['avif', 'webp'], static fn($f) => website_avA_variant_missing_gd($f)));
            $out = [];
            if ($fmts && isset($site['avA'])) {
                website_avA_ctx(['lang' => 'fr', 'mode' => 'check']);
                website_build($pdo, $site, 'check');
                foreach (array_unique(array_values(website_avA_ctx()['imgs'])) as $file) {
                    $path = website_media_path($file); $info = $path ? @getimagesize($path) : null; if (!$info) { continue; }
                    $full = min(SITE_IMG_MAX, max((int) $info[0], (int) $info[1]));
                    foreach ($fmts as $f) { if ($f === 'avif' && !$site['avA']['light']['avif'] || $f === 'webp' && !$site['avA']['light']['webp']) { continue; }
                        foreach (array_merge(array_filter(SITE_AVA_SIZES, static fn($s) => $s < $full), [$full]) as $w) { if (!is_file(website_avA_cache_key($path, $w, $f))) { $out[] = ['file' => $file, 'w' => $w, 'fmt' => $f]; } } }
                    if (count($out) > 600) { break; }
                }
            }
            json_response(['ok' => true, 'need' => array_slice($out, 0, 600), 'formats' => $fmts]);
        }
        if (!$isWrite) { json_response(['error' => 'Sorte de demande manquante (op).'], 422); }
        if ($op === 'img_put') { // ⚡ une image encodée par le navigateur (canvas) dans un format que PHP ne sait pas faire
            $file = (string) ($q['file'] ?? ''); $w = safe_int($q['w'] ?? 0); $fmt = (string) ($q['fmt'] ?? '');
            $m = website_media_by_file($pdo, $file); $path = $m ? website_media_path((string) $m['filename']) : null;
            if (!$path || !in_array($fmt, ['avif', 'webp'], true) || $w < 16 || $w > SITE_IMG_MAX) { throw new LcndaBadInput('Image ou format inconnu.'); }
            $b = base64_decode((string) ($q['data'] ?? ''), true);
            if (!is_string($b) || strlen($b) < 32 || strlen($b) > 8000000) { throw new LcndaBadInput('Image illisible.'); }
            $okFmt = $fmt === 'avif' ? substr($b, 4, 4) === 'ftyp' && in_array(substr($b, 8, 4), ['avif', 'avis'], true) : substr($b, 0, 4) === 'RIFF' && substr($b, 8, 4) === 'WEBP';
            if (!$okFmt) { throw new LcndaBadInput('Ce n’est pas une image ' . strtoupper($fmt) . '.'); }
            if (!is_dir(website_avA_cache_dir()) && !@mkdir(website_avA_cache_dir(), 0775, true)) { throw new RuntimeException('Le dossier des images légères ne peut pas être créé.'); }
            file_put_contents(website_avA_cache_key($path, $w, $fmt), $b);
            json_response(['ok' => true]);
        }
        if ($op === 'branch') { // 🌿 le sous-site d'une branche, en .zip
            if (function_exists('private_events_shadow') && !private_events_shadow($pdo)) { json_response(['error' => 'Export impossible : les événements confidentiels n’ont pas pu être retirés. Réessaie dans un instant.'], 503); }
            @ini_set('memory_limit', '1024M'); @set_time_limit(600);
            [$row, $site] = website_load($pdo, safe_int($q['id'] ?? 0));
            $br = null; foreach ($site['avA']['branches'] ?? [] as $b) { if ($b['id'] === (string) ($q['branch'] ?? '')) { $br = $b; } }
            if (!$br) { throw new LcndaBadInput('Cette branche n’existe plus dans le site.'); }
            if (!website_open($pdo, (int) $br['person'])) { throw new LcndaBadInput('La personne de départ de cette branche ne peut pas paraître (vivante, peut-être vivante ou confidentielle) : choisis un ancêtre.'); }
            $b = website_build($pdo, website_avA_branch_site($site, $br), ($q['mode'] ?? '') === 'check' ? 'check' : 'export');
            if (($q['mode'] ?? '') === 'check') { json_response(['ok' => true, 'summary' => $b['summary'], 'files' => array_keys($b['files'])]); }
            if (!class_exists('ZipArchive')) { json_response(['error' => 'Export impossible : l’extension PHP zip manque.'], 500); }
            $tmp = tempnam(sys_get_temp_dir(), 'site'); $zip = new ZipArchive();
            if ($zip->open($tmp, ZipArchive::OVERWRITE) !== true) { throw new RuntimeException('Impossible de préparer le fichier.'); }
            foreach ($b['files'] as $path => $bytes) { $zip->addFromString((string) $path, $bytes); }
            require_once __DIR__ . '/export_diag.php'; export_zip_fini($zip, $tmp); // disque plein : c'est dit, un fichier vide ne part pas
            header('Content-Type: application/zip');
            header('Content-Disposition: attachment; filename="' . website_slug(website_redact($pdo, (string) $row['name'])[0]) . '-' . website_slug(website_redact($pdo, (string) $br['name'])[0]) . '-' . date_ici('Y-m-d') . '.zip"');
            header('Content-Length: ' . filesize($tmp)); header('Cache-Control: no-store, private'); header('X-Content-Type-Options: nosniff');
            readfile($tmp); @unlink($tmp);
            exit;
        }
        json_response(['error' => 'Sorte de demande manquante (op).'], 422);
    } catch (LcndaBadInput $e) {
        json_response(['error' => $e->getMessage()], 422);
    } catch (RuntimeException $e) {
        require_once __DIR__ . '/export_diag.php'; export_refuse($e);
    }
}
function website_avA_variant_missing_gd(string $fmt): bool
{
    return $fmt === 'avif' ? !(function_exists('imageavif') && !empty(gd_info()['AVIF Support'])) : !function_exists('imagewebp');
}
