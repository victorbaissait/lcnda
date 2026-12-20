<?php
declare(strict_types=1);

/**
 * 🛡 Protection contre le code venu d'ailleurs (Content-Security-Policy) de la fenêtre principale (index.php et l'écran
 * du verrou, lib/verrou_page.php ; l'app de bureau charge la même page par le serveur PHP : même en-tête).
 *
 *  - script-src : seulement les fichiers de l'app ('self') et les quelques <script> écrits dans la page, qui portent le
 *    jeton de cette page (nonce, nouveau à chaque ouverture). Aucun script d'une autre adresse (internet), aucun
 *    « onclick=… » écrit dans du HTML (script-src-attr 'none'), ni eval / new Function ;
 *  - 'wasm-unsafe-eval' : les outils en WebAssembly livrés avec l'app (7-Zip, libarchive, HEIC, lecture du texte,
 *    transcription, Graphviz) ; cela n'autorise pas eval pour le JavaScript ;
 *  - worker-src 'self' blob: : les calculs en tâche de fond (fichiers de l'app, ou faits par l'app elle-même) ;
 *  - object-src 'none' (pas de greffon), base-uri 'self', frame-ancestors 'self' (pas d'affichage dans un autre site).
 *  Images, styles, connexions et cadres ne sont pas restreints ici : les fonds de carte viennent de serveurs de tuiles officiels.
 *  Une page dessinée dans un cadre srcdoc ou une fenêtre about:blank hérite de cette règle : l'app y met le jeton
 *  (assets/js/app-csp.js, LCNDA_CSP.withNonce) ; ce qui a besoin d'eval (Vega-Lite) tourne dans sa propre page (diagramme-moteur.php).
 */

/** le jeton de la page (le même pendant toute la requête) */
function csp_nonce(): string
{
    static $n = null;
    if ($n === null) { $n = rtrim(strtr(base64_encode(random_bytes(18)), '+/', '-_'), '='); }
    return $n;
}

/** la règle de la fenêtre principale */
function csp_main_policy(): string
{
    return "script-src 'self' 'nonce-" . csp_nonce() . "' 'wasm-unsafe-eval'; script-src-attr 'none'; object-src 'none'; base-uri 'self'; worker-src 'self' blob:; frame-ancestors 'self'";
}

/** l'attribut à mettre sur chaque <script> écrit dans la page */
function csp_nonce_attr(): string
{
    return ' nonce="' . csp_nonce() . '"';
}
