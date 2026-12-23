<?php
declare(strict_types=1);

/**
 * 🔐 L'écran « … est verrouillée » (index.php, quand la séance n'a pas ouvert cette généalogie protégée par un mot de passe).
 * Rien de la base n'est lu ni écrit dans la page : seulement le nom de la généalogie (rangé hors de la base, genealogies.json),
 * le jeton CSRF de la séance et les textes de l'app. Le reste (essai, autre généalogie) : assets/js/app-verrou-ecran.js.
 */
require_once __DIR__ . '/i18n.php';
require_once __DIR__ . '/csp.php'; // 🛡 la même protection que la fenêtre principale (scripts de l'app et ceux qui portent le jeton de la page)
header('Cache-Control: no-store, private');
header('X-Frame-Options: SAMEORIGIN');
header('Content-Security-Policy: ' . csp_main_policy() . "; form-action 'self'");
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: no-referrer');
header('X-LCNDA-Glock: 1');
$glockName = glock_genealogy_name();
$e = static fn(string $s): string => htmlspecialchars($s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
$v = static fn(string $f): string => (string) (@filemtime(dirname(__DIR__) . '/' . $f) ?: 1); // le navigateur garde un an ce qui porte « ?v= » : la date du fichier, jamais un numéro écrit à la main (oublié, l'écran restait à l'ancienne version)
$lang = i18n_page_lang();
?>
<!doctype html>
<html lang="<?= $e($lang) ?>">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <meta name="color-scheme" content="light dark">
    <meta name="robots" content="noindex">
    <title><?= $e(i18n_t('🔐 Généalogie verrouillée')) ?></title>
    <link rel="stylesheet" href="assets/css/verrou.css?v=<?= $v('assets/css/verrou.css') ?>">
    <?php /* 🔐 Avant tout le reste : ce que le navigateur garde de la généalogie verrouillée est retiré (pas seulement quand la page
     * a pu se vider elle-même : onglet fermé, app relancée, écriture tardive d'une réponse arrivée pendant le rechargement).
     *  - les clés « genealogie-* » copiées de la base (réglages, structure n°4 : la base les rend à l'ouverture), ex. le nom du
     *    Sosa n°1 (genealogie-sosa-root-name) ; gardées : l'apparence (cet écran est sombre ou clair) et les clés propres à cet
     *    ordinateur sans rien de la base (photo du fond, jetons personnels, verrou de sauvegarde) ;
     *  - l'état de l'écran (dernière page, recherche tapée…), les réglages pas encore envoyés ; sessionStorage en entier.
     * Pas d'app.js ici : removeItem ne prévient pas la base (rien n'y est effacé). Les autres onglets de l'app sont prévenus
     * (« lcnda-glock-ping », app-verrou.js) : ils redemandent l'état et se verrouillent aussitôt. */ ?>
    <script<?= csp_nonce_attr() ?>>
    (function () {
        var KEEP = {'genealogie-design': 1, 'genealogie-bg-photo': 1, 'genealogie-artist-keys': 1, 'genealogie-lot9-cles': 1, 'genealogie-auto-backup-lock': 1}; // 🔑 genealogie-lot9-cles : clés de cet ordinateur (comme genealogie-artist-keys), jusqu’à leur passage dans 🔑 Mes clés
        var SCREEN = {'genealogie-last-route': 1, 'genealogie-baissait-ui-v2': 1, 'genealogie-settings-unsent': 1};
        try {
            var s = window.localStorage, keys = [], i;
            for (i = 0; i < s.length; i++) keys.push(s.key(i));
            for (i = 0; i < keys.length; i++) { var k = String(keys[i] || ''); if (!KEEP[k] && (SCREEN[k] || /^genealogie-[a-z0-9-]{1,80}$/.test(k) || /^lcnda-(sort|view|listbar|ld):/.test(k))) { try { s.removeItem(k); } catch (_) {} } }
            try { s.setItem('lcnda-glock-ping', String(Date.now())); s.removeItem('lcnda-glock-ping'); } catch (_) {}
        } catch (_) {}
        try { window.sessionStorage.clear(); } catch (_) {}
    })();</script>
    <script<?= csp_nonce_attr() ?>>try { var d = JSON.parse(localStorage.getItem('genealogie-design') || 'null'); if ((d && d.preset === 'dark') || (!d && matchMedia('(prefers-color-scheme: dark)').matches)) document.documentElement.dataset.theme = 'dark'; } catch (_) {}</script>
</head>
<body class="gl-body">
<main class="gl-screen" id="glock-screen" data-glock-screen>
    <section class="gl-card" aria-labelledby="gl-title">
        <div class="gl-ico" aria-hidden="true">🔐</div>
        <h1 id="gl-title" class="gl-title"><?= str_replace('§NAME§', '<span data-i18n-off>' . $e($glockName) . '</span>', $e(i18n_t('« {name} » est verrouillée', ['name' => '§NAME§']))) ?></h1>
        <p class="gl-lead"><?= $e(i18n_t('Elle est protégée par un mot de passe.')) ?></p>
        <form class="gl-form" data-glock-form autocomplete="off" novalidate>
            <label class="gl-label" for="glock-pw"><?= $e(i18n_t('Mot de passe')) ?></label>
            <input id="glock-pw" name="password" type="password" class="gl-input" autocomplete="current-password" maxlength="1024" required autofocus spellcheck="false" autocapitalize="off">
            <button type="submit" class="gl-button" data-glock-open><?= $e(i18n_t('Ouvrir')) ?></button>
            <p class="gl-msg" data-glock-msg role="status" aria-live="polite"></p>
        </form>
        <?php $glockGuest = function_exists('lan_device') ? lan_device() : null; ?>
        <?php if ($glockGuest): /* 🖧 appareil invité : il ne change pas de généalogie (réservé à l'ordinateur principal) */ ?>
        <p class="gl-lead">🖧 <?= str_replace('§NAME§', '<span data-i18n-off>' . $e((string) $glockGuest['name']) . '</span>', $e(i18n_t('Appareil invité « {name} » : lecture seule.', ['name' => '§NAME§']))) ?></p>
        <?php endif; ?>
        <p class="gl-links">
            <?php if (!$glockGuest): ?>
            <button type="button" class="gl-link" data-glock-others>⇄ <?= $e(i18n_t('Ouvrir une autre généalogie')) ?></button>
            <span aria-hidden="true">·</span>
            <?php endif; ?>
            <button type="button" class="gl-link" data-glock-forgot aria-expanded="false"><?= $e(i18n_t('Mot de passe oublié ?')) ?></button>
        </p>
        <div class="gl-others" data-glock-list hidden></div>
        <div class="gl-forgot" data-glock-forgot-text hidden>
            <p><?= $e(i18n_t('Sans ce mot de passe, cette généalogie ne peut plus être ouverte dans l’app : il n’existe pas de porte dérobée, et personne ne peut le retrouver pour toi.')) ?></p>
            <p><?= $e(i18n_t('Attention : le verrou n’empêche pas de lire le fichier si quelqu’un le copie (il n’est pas chiffré). Pour ça, chiffre le disque de ton ordinateur (FileVault sur Mac, BitLocker sous Windows).')) ?></p>
        </div>
    </section>
</main>
<script<?= csp_nonce_attr() ?>>window.LCNDA_GENEALOGY = <?= json_encode(glock_key()) ?>; window.INSTALL_CSRF = <?= json_encode(csrf_token()) ?>; window.LCNDA_GLOCK_SCREEN = true;</script>
<?= i18n_page_script(csp_nonce()) ?>
<script src="assets/js/app-i18n.js?v=<?= $v('assets/js/app-i18n.js') ?>"></script>
<script src="assets/js/app-verrou-ecran.js?v=<?= $v('assets/js/app-verrou-ecran.js') ?>"></script>
</body>
</html>
