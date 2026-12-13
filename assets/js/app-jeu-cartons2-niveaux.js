/* LCNDA — 📦 Pousse-cartons des archives, partie 2 « Salles spéciales » : les 400 niveaux (le moteur : app-jeu-cartons2-moteur.js).
 * Des niveaux ORIGINAUX, faits par un générateur (et non recopiés d'une collection) : une salle tirée au hasard (murs, piliers,
 * séparations), les cases spéciales du chapitre, les cartons et les emplacements ; le résolveur (le moins de poussées) les vérifie,
 * de petites mutations montent la difficulté, et l'on garde un niveau seulement si son mécanisme sert vraiment (sans lui :
 * impossible, ou une autre solution). Doublons écartés (rotations et miroirs compris, partie 1 comprise).
 * 20 chapitres de 20 niveaux : 1 à 13 un mécanisme chacun (3 d'apprentissage, puis 17 de plus en plus durs), 14 à 17 deux
 * mécanismes, 18 à 20 trois ou plus. Rangés par difficulté mesurée (poussées, changements de carton, états explorés).
 * Chaque niveau : [identifiant (ne change jamais : records « p2:<id> »), 'décor', 'objets', 'solution', difficulté, {pushes, pulls, dark}]
 *   (le format des deux couches et des pas : en tête de app-jeu-cartons2-moteur.js ; solution abrégée : « 3r » = « rrr »).
 * Doit être chargé après le moteur ; marche aussi dans Node : require('./app-jeu-cartons2-niveaux.js').
 */
(function (root) {
    'use strict';
    const C = root.LCNDA_CARTONS2 || (typeof require === 'function' ? require('./app-jeu-cartons2-moteur.js') : null);
    if (!C || C.LEVELS) { if (typeof module !== 'undefined' && module.exports) module.exports = C; return; }
    /* les chapitres : {n, icon, name, mech} */
    const CHAPTERS = [
        {n: 1, icon: '🕳️', name: 'Les trappes du plancher', mech: ['trappe']},
        {n: 2, icon: '🧴', name: 'Le parquet ciré', mech: ['cire']},
        {n: 3, icon: '➡️', name: 'Les sens uniques', mech: ['sens']},
        {n: 4, icon: '🏷️', name: 'Les cartons cotés', mech: ['cotes']},
        {n: 5, icon: '🗄️', name: 'Le grand carton', mech: ['grand']},
        {n: 6, icon: '🪨', name: 'Le carton lourd', mech: ['lourd']},
        {n: 7, icon: '🛒', name: 'Le chariot', mech: ['chariot']},
        {n: 8, icon: '🔑', name: 'Les clés et les portes', mech: ['cle']},
        {n: 9, icon: '⚖️', name: 'Les dalles à bascule', mech: ['dalle']},
        {n: 10, icon: '🛗', name: 'Le monte-charge', mech: ['monte']},
        {n: 11, icon: '🔦', name: 'La salle sans lumière', mech: ['noir']},
        {n: 12, icon: '⏱️', name: 'Les poussées comptées', mech: ['compte']},
        {n: 13, icon: '👥', name: 'Les deux archivistes', mech: ['deux']},
        {n: 14, icon: '🔀', name: 'Trappes et parquet ciré', mech: ['trappe', 'cire']},
        {n: 15, icon: '🔀', name: 'Clés et monte-charge', mech: ['cle', 'monte']},
        {n: 16, icon: '🔀', name: 'Sens uniques et cartons cotés', mech: ['sens', 'cotes']},
        {n: 17, icon: '🔀', name: 'Dalles et deux archivistes', mech: ['dalle', 'deux']},
        {n: 18, icon: '🏆', name: 'Grand mélange : chariot, carton lourd et trappes', mech: ['chariot', 'lourd', 'trappe']},
        {n: 19, icon: '🏆', name: 'Grand mélange : sens uniques, clés et poussées comptées', mech: ['sens', 'cle', 'compte']},
        {n: 20, icon: '🏆', name: 'Grand mélange : grand carton, dalles, deux archivistes, sans lumière', mech: ['grand', 'dalle', 'deux', 'noir']},
    ];
    const RAW = [
        // ── 1 · Les trappes du plancher
        ['p2-c01-01', '######|#O   #|#  . #|######', '|  $@|  $', '2ldr', 7.2], // 2 cartons · 2 poussées
        ['p2-c01-02', '######|#    ##|#     #|#. O  #|#######', '| @||  $ $', 'd4rd3l', 8.6], // 2 cartons · 2 poussées
        ['p2-c01-03', '#######|#     #|#     #|#.   O#|#######', '|   @|    $$', 'rdur2d3l', 15.6], // 2 cartons · 5 poussées
        ['p2-c01-04', '  ######|### #  #|# # #  #|#   # .#|#      #|### O  #|  ######', '||||   $|     $@', 'lu2lu2ld4rdru', 17.2], // 2 cartons · 7 poussées
        ['p2-c01-05', '######|#    ###|# .    #|#      #|##  .O #| #######', '||    $$| @  $', '3rl2ur2dld3rulru2ldul', 30.8], // 3 cartons · 9 poussées
        ['p2-c01-06', ' ########|##   O .#|#       #|### O   #|  # ##  #|  # # . #|  #######', '|  @   $|   $ $|       $', 'drur2d2ruru2ldldrur2dr2u', 30.9], // 4 cartons · 9 poussées
        ['p2-c01-07', '#######|#   #.###|#.      #|#  #    #|#O# O   #|##   ####| #####', '||  $| $  $  @|     $', 'd2l2u2lu2ld4r2dluru3l2rd3ruldlu', 32.4], // 4 cartons · 11 poussées
        ['p2-c01-08', '#########|# .     #|#  O .  #|#   # O #|# # #   #|##      #| #####  #|     ####', '||    $  $|  $|     $|    @', 'ru2r2u6ldru5r2d2lu2d2l3urul', 35.3], // 4 cartons · 8 poussées
        ['p2-c01-09', '  ######|  #    #|  #   O#|### .  #|#     ##|#   .O#|#######', '|     @|   $|     $||  $ $', '2ldrdrd2ldru3ld2rur2uldrdld2lu2ru2r2dlu2ldr', 43.4], // 4 cartons · 12 poussées
        ['p2-c01-10', '  #######|###  #  #|# # ## ##|#.   #  #|##     ##|#O.  O  #|#  .#   #|#########', '|    $|      @|      $|  $  $|   $', '2d2lu2ldrd2urdld2rd2ruldluru2ldluru2l', 45.8], // 5 cartons · 16 poussées
        ['p2-c01-11', '#########|# #     #|#  # O# #|##     ##|#       #|#   O  ##|#. #.   #|#########', '|    $||    $|  $$| @', '2rurudld2luru2rdluldrdluldu4r3ul2dldrur2drdl', 48.8], // 4 cartons · 17 poussées
        ['p2-c01-12', '##########|#     ## #|#        #|#      # #|##.O     #|# ..#    #|#O#  ##  #|#        #|##########', '||    $|  $|  $| @    $|| $', '2r2d4r3u2ldr3u3lu2l2drdul2ur2dur5d4r2uru4luld', 55.3], // 5 cartons · 14 poussées
        ['p2-c01-13', ' ########|## #.   ##|#  .###  #|#   #    #|#  O     #|#    O#  #|#     #  #|# ##   . #|##########', '|      $||     @|     $|| $ $$', '4dlulu2ld3rd3r6u2l2r3d2l2du2ldl3ulur4d2rd2r', 56.7], // 5 cartons · 18 poussées
        ['p2-c01-14', '#########|#   #   #|#      ##|#    O #|# ## . ##|# .O    #|####  # #|   ######', '||   $$ $||     $||       @', 'ul3u3d2l2u2l2urdr3d2r3u3lu2ldrdrl2urdr2d2u2ldrurdu2r3d5l2u3rd2u2r3d3l', 57.2], // 4 cartons · 17 poussées
        ['p2-c01-15', '##########|#   . #  #|#O ## # ##|#  ##    #|#    #   #|#        #|#O   .  ##|#########', '|     @||      $||   $ $|   $', '2dr2dlr2ul2u3l5drudrlul4u3r2dr2d3ldl4u3d2ru2ldl4u2r', 58.3], // 4 cartons · 17 poussées
        ['p2-c01-16', ' ##########|##. ## # .#|# O#      #|#     O   #|#        ##|### .    ##|  # #  #  #|  #########', '|      @|      $|   $ $|   $|       $', '3dlu2lru4rdrudl2d2lu2ldlulud2ruldl2u2d4rdl', 60.4], // 5 cartons · 16 poussées
        ['p2-c01-17', '##########|#O      .#|####   ###|#.   #. #|#    #  #|#  #   ###|#        #|#  #O   ##|#########', '|  $ @||    $||     $|    $|     $', '3d2l2d2r2l3u2ru2r5d2lurdr5ulu2rld2l3drd3ldl3u2d5r2u', 64.4], // 5 cartons · 22 poussées
        ['p2-c01-18', ' #########| #O #    #|## ## .  #|#    #   #|#    #   #|#      # #|###  #  ##|  #. OO  #|  ########', '||||  $ $   $|    $   @|   $', 'u2ld3l2urdld2rl2dl2ur2u3l2d2r2l2urdldr2u2r3dldr4u2ldrur3dld3r4u2d2lul2d', 72.1], // 5 cartons · 26 poussées
        ['p2-c01-19', '#######|# #   #|#    ####|#       #|#.#  O .#|###    ##|#O  #  .#|#########', '||  $|   $$|   @$|   $', 'urdld2rl4ul2d2lu2rdr2dluru2luldu2rur2dld3rd2ul3dr2u3l2urdld3r', 73.5], // 5 cartons · 24 poussées
        ['p2-c01-20', '######|#  # ####|#    O  ##|#.       #|#  #  #  #|# #   # ##|#  #    #|#  . O. #|#########', '|||  $$  $| $||  @| $', 'd2ru3r3ulr3d2l2ul2u3l2drurur2du3l2urdldru2r2dr2dld2lul2ur2u2r4d4u2ldrur3d2u2ldl2drd3r2uld3u2ldl2drd3ru2r3u2l4d3lul2ur2u2r4drdl', 73.6], // 5 cartons · 26 poussées
        // ── 2 · Le parquet ciré
        ['p2-c02-01', '  ######|###~   #|# .~   #|#  ~   #|########', '||     $|    @', '2ru2l', 5.2], // 1 carton · 2 poussées
        ['p2-c02-02', '#######|#   ~ ##|#   ~  #|#~   . #|########', '|     @|   $', '3ldru2rd', 7.6], // 1 carton · 2 poussées
        ['p2-c02-03', '########|#  ~~ .#|#     ~#|#      #|########', '||   $|   @', 'ulu3r', 9.6], // 1 carton · 3 poussées
        ['p2-c02-04', '  #####|  #   #|###  ##|#~   ##|#~ # ~##|# .~ ~ #|########', '|    @||   $', '4d2l2urur2drdl', 9.6], // 1 carton · 4 poussées
        ['p2-c02-05', '########|# #  ~ ##|#    ~ ~#|#      ##|##   ~~ #|#    .# #|#########', '||   $|    @', '2uldld2rurd', 12.2], // 1 carton · 4 poussées
        ['p2-c02-06', '########|#~   # #|#    ~~#|##    ~#|#~~ ~# #|###   .#|  ######', '|    @||  $', '3d2lur2u2ld2rur3dld2r', 15], // 1 carton · 7 poussées
        ['p2-c02-07', '########|#   .~ #|#. ##~##|#~    ~#|#   ~~##|#   # #|#######', '|||  $@|  $', 'dl2ulu2rl4dlu', 23], // 2 cartons · 6 poussées
        ['p2-c02-08', '##########|# # #~ # #|#  ~#~   #|##  ~  .##|#.~  ####|##     #| #######', '| @|      $||    $', 'drd5ruld3l2drulu3r2uldrd2ld2l2urdrdl', 23.7], // 2 cartons · 9 poussées
        ['p2-c02-09', ' #####| # # ###|##~  # #|# ~#   #|#     .#|#~~~~ ##|#    . #|########', '|||     $@|  $', 'l2d4lu4r3l2u2r3dldr', 25.2], // 2 cartons · 8 poussées
        ['p2-c02-10', '#######|# . ~ #|#   #####|##  ~   #|#   ~~~##|## ## .~#| #      #| ########', '|||   $|  @|     $', 'urdl2d3rur2u3ldl2u2d3rurd', 28], // 2 cartons · 8 poussées
        ['p2-c02-11', '#######|#.~ ~ #|#.    ##|## ~  ~#| ##~  ~#|  #~  ##|  #####', '||   @ $|     $', '2d3ruldlul2u2rd3ldrd3ruldl2uru2l', 30.3], // 2 cartons · 11 poussées
        ['p2-c02-12', '#########|#.#  #~ ##|# .  ~   #|#~#~~#   #|#~    # ##|##   ~~~ #|#    #####|######', '||||    $  $|| @', 'ru2rud3r2ulu4lr2d2l2u5rd2ru5l', 31.8], // 2 cartons · 11 poussées
        ['p2-c02-13', '#######|# #~. ###|#   ~   #|#.   #  #|#  ~    #|### ## ~#|  #~ ####|  ####', '||  $@||  $', 'd2lurdld4rl2u2rdr2dl2uru2lu2ldl2d2r2ud2l', 34.2], // 2 cartons · 12 poussées
        ['p2-c02-14', '#########|# . ~   ##|# ~#    ~#|#####    #|   ##    #|   #~~~ .#|   #  .###|   #####', '| @ $|     $ $', '4r4dldr3u3rulul3dld2r4u4l', 42.6], // 3 cartons · 15 poussées
        ['p2-c02-15', '########|#  #  .####|#   ~  ##~#|#  ~   ~  #|#~ ## .~ ~#|# #~  ## ##|##  #    .#| ##~#  ####|  ######', '|||     $   @|      $||     $', '4l2rdr2d2ldl5u2dru2r2d2u2lu2lurd2ld2rurdl3d3r', 45.1], // 3 cartons · 14 poussées
        ['p2-c02-16', '##########|#~   .  ~#|#..  ~~ ~#|#     #  #|#~# ~ # ~#|#  ##~   #|####### ~#|      ####', '||   $|||      $$@', 'dl3ur2u2ld4ldrd2rdrl4u3rdl2dr2dl3urul3d2l3u2l', 45.6], // 3 cartons · 14 poussées
        ['p2-c02-17', '  #######| ##... ~##| # ### ~ #| ####~ ~ #|##~  ~   #|#      ###|#~   ~~#|########', '|||||  $ $ $|   @', 'rud2r4uru3l2r4d3lurd2r3uru2lr5d5lu2rdrulurd2r3urul', 46.4], // 3 cartons · 22 poussées
        ['p2-c02-18', '  ########|  # #..# ##|###       #|#~    ~ ~##|#~    #~###|###       #|  #  #~ ~ #|  ###.  ###|    #####', '||       $|     @||      $ $', '2drl2u3ruldludl2drdrud2ruld2lul3u3rdl2drdluldrdl2ul3u', 47.3], // 3 cartons · 12 poussées
        ['p2-c02-19', ' #########| # . .   #|####~ ~#~#|#   #  # #|#    #.~ #|##  #~  ##| #    ~  #| ##  ~~ ##|  #######', '|      $||     @||  $|    $', 'rd2r3u4ldrdr4d3lu2r3lur2u2ldrur2dld3rdr4u4drul2u2r3u2l5drul4u2r3dl', 48.9], // 3 cartons · 20 poussées
        ['p2-c02-20', ' ########|##  ~~  #|# ##    ##|#.# ~    #|#.~ #~   #|#~   ~  ##|#~## ~   #|#.   ~ # #|##########', '|   @|    $ $||       $', 'rdu2r3du2rdld5lurururdrdrd4lr2d3l3u2rdl2r2d3l2u3rd2rd4l', 62.7], // 3 cartons · 23 poussées
        // ── 3 · Les sens uniques
        ['p2-c03-01', '#######|#     #|#     #|#.  < #|#######', '|| @|   $', '4rd3l', 5.2], // 1 carton · 2 poussées
        ['p2-c03-02', ' #####|##   ###|# >  . #|#      #|########', '||   $|      @', '5lu3r', 5.2], // 1 carton · 2 poussées
        ['p2-c03-03', '########|#.     #|#    > #|###    #|  ######', '|   @|    $', '2dru2ru4l', 9.2], // 1 carton · 4 poussées
        ['p2-c03-04', '########|#      #|#v     #|#  ##^##|##     #|# .<   #|########', '||     @||   $', '3l2d2rd2ru3l2r2u3l2d', 12.6], // 1 carton · 6 poussées
        ['p2-c03-05', '########|#>  ## #|#      #|## > . #|#      #|#     ##|#######', '|  @|     $', '2d4ru3lul2d2r2d3lu3rdru', 15.9], // 1 carton · 9 poussées
        ['p2-c03-06', '#########|#       #|#      <#|###^#v  #|##.     #|#    .  #|#########', '||    $|       @||      $', '2dlu3l2u2rur2drd4l', 23.4], // 2 cartons · 9 poussées
        ['p2-c03-07', '#####|#^# #####|#   > # #|#.   ##v#|##>  #  #|#       #|###.    #|  #######', '||       @||    $|    $', '4d4lu2r2l2urdl2d2ruldl2uru2lr3d4ru3luld', 30.3], // 2 cartons · 12 poussées
        ['p2-c03-08', '#######|#.    ###|#       #|#  ##  v#|#.^#    #|#^##   ##|########', '||  $|      $||      @', 'ul2urdu4lul2du6r2dldl2uru4ldlu', 30.6], // 2 cartons · 12 poussées
        ['p2-c03-09', '#########|#.  .## #|#v#  << #|#       #|#       #|#^  #   #|#########', '|||    $|     $|     @', 'ulud2rul2ru3lu3l2d2ruru2lr3dr2u', 31], // 2 cartons · 9 poussées
        ['p2-c03-10', '######|# <  #|# #  ###|#      #|#   . v##|#^##  >.#|#########', '||   $| @  $', 'd4ru2lr2ul2d2u2l2drd2rurdldr2ululdldru2r2dr', 34.6], // 2 cartons · 12 poussées
        ['p2-c03-11', ' ######| #.   ###|##v>    #|#       #|#  # v. #|## # ####| #####', '||     $|   $| @', 'u4rl2urd2r2dluru2lu3l2d2rudr2u2lrd2rd', 34.9], // 2 cartons · 12 poussées
        ['p2-c03-12', ' ########|## .    ##|#        #|#####   ##|  #^. vv##|  ##     #|####   ^ #|# ##v  .##|#########', '|     $|     $|       @|     $', '2l2dldrurdldr2ul2ur2ul3d3uldrdr2dldlu', 41.2], // 3 cartons · 12 poussées
        ['p2-c03-13', '#########|#   # ^ ##|#^    . v#|#   .   <#|#  .# ####|# # v  #|##  #  #| #######', '|||  $$ $| @', 'rul2u2rdrdlu3rdlu2l2d2lurdru2l2ur2du3r2ld2ldr', 41.8], // 3 cartons · 11 poussées
        ['p2-c03-14', '   #######|####^  # #|#        #|# #<  v ##|#   #  .#|# # #   ##|#.   <   #|##########', '||    $ @||     $', '3dludrd3l2u2l2u4rur4dululurur3dr2dlud4lr2u2l2u3rdrdr', 47.6], // 2 cartons · 19 poussées
        ['p2-c03-15', '##########|#.    ^^ #|#        #|# .    ^ #|#  v     #|#v   #####|#.    #|#######', '|||  $ @|       $|    $', '2lul2dr2d2r4uru3ld6r2d3lu2l2druru2lu2l3d', 48], // 3 cartons · 17 poussées
        ['p2-c03-16', ' #######|##  .# ##|#   v#  #|#       #|## ^    #|#v#    v#|# ##  v##|#.     .#|#########', '|||   @|    $||    $|     $', '2r2dlurul2dl3ulur2dr2d2r2d2l3u3d2l2r2ul2u2rd2r2uldrdlul3dld2r', 49], // 3 cartons · 21 poussées
        ['p2-c03-17', '##########|#  <<    #|#       ##|#     ####|##>  #   #|# .  . ###|# v     >#|#      .>#|##########', '||   $|    $||||   @$', '3r2u2lululu2r2d2uru2rd4l3dr3uru3ldldrur2drdl', 49], // 3 cartons · 18 poussées
        ['p2-c03-18', ' ##########|## #      #|# >#. #  ##|#v##    ##|#  . .  ###|#  # >  > #|#   #>    #|#  >   # ##|##########', '|    @|       $||||      $$', '3r2dld4l3d4r3ud3rd2lulul3u2r4d2u2ldlud2l3d4r2uruld3rd2l3u3ld2l3d4rur2u3l3r2dlurul', 55.9], // 3 cartons · 20 poussées
        ['p2-c03-19', ' #########|## #   < #|#     #  #|#^   #   #|# .# .#  #|#        #|#>  >.  ##|#########', '||  $|  $| @     $', '2ur2d2urdldld3rurd2ld2ru3r2uldrd2lr3uru4l3du2l3d3ru2ldlu5rdl', 57], // 3 cartons · 20 poussées
        ['p2-c03-20', '###########|#    < ## #|#^ < . .. #|#     #># #|# ^    #  #|### #     #|#      ^ ##|###.    ##|  #######', '|||   $|    $|     $  $|    @', 'r2ul2u2ldr3d3ul2u2rd5r3d3lulud2luru3r3l2drulu2rl2dr2dl3u', 67.7], // 4 cartons · 21 poussées
        // ── 4 · Les cartons cotés
        ['p2-c04-01', '######|#    ##|#  b  #|# a   #|#######', '|| @B|    A', 'ru2rdrd2l', 11], // 2 cartons · 3 poussées
        ['p2-c04-02', '#####|# b ##|#    #|#a   #|######', '|   @|  B|   A', 'drd2lu', 11.3], // 2 cartons · 3 poussées
        ['p2-c04-03', '######|#    ##|#  a  #|#b    #|#######', '|    @|  B A', 'ldluldrd3rul', 12.6], // 2 cartons · 3 poussées
        ['p2-c04-04', '#######|#     ###|#   #a  #|#      ##|#b    ##|#  #  #|#######', '|||    B|  A@', '2ru2lu2l2d3ru2luldrd2rdr2u', 29.3], // 2 cartons · 9 poussées
        ['p2-c04-05', ' #######|##  ## #|# b    #|##     #|#      #|##   a #| #######', '|   @|     A||    B', '4drururu2lr2dlu2l2ur3dld2r2uru2l', 33.8], // 2 cartons · 11 poussées
        ['p2-c04-06', ' #######|##   # #|#      #|#      #|## # # #|#  b  a#|########', '|| @|     B|  A', '5rdluld2r2d4lud4r2u2ld2u3ld3ru2r3d2l2urur2d', 36.7], // 2 cartons · 11 poussées
        ['p2-c04-07', '#########|# #    b#|#a.     #|#####   #|   #    #|   ##  c#|    #####', '||    @$A||      BC', 'u3r3du2l2drur3u2ldu2rd5l5r2dl2ulur3dluru3l', 47.2], // 4 cartons · 15 poussées
        ['p2-c04-08', ' ########|##     c#|#  a  # #|#  # b  #|#       #|##      #| ########', '|||    B|     CA|       @', 'ludl3uld2u2rl3d2ru2l2d2lururul3dru', 50], // 3 cartons · 13 poussées
        ['p2-c04-09', '#########|# ##    #|#ca    ##|####    #|#       #|# ## b ##|########', '||     AB||   @C', 'rdrul3u2r2dldlu3rdluldur2uld3l2r2druru3l', 50], // 3 cartons · 16 poussées
        ['p2-c04-10', ' #########| # #   # #|##   #   #|#d      ##|#   a    #|#     # ##|##  c   #| ##b   ##|  ######', '||||   D|    BA|     C|    @', 'ul2ur2d3u2ld5r2d2lu2dlru2r2u2l', 51.3], // 4 cartons · 9 poussées
        ['p2-c04-11', ' #######| # #   #| #c    #|###    #|#   b a#|#      #|###    #|  ######', '||||  C B@|   A', 'uldr2d2l2udr3lu2rdr2uru2ldrd2rdld2lulu3r2dlu', 53.2], // 3 cartons · 16 poussées
        ['p2-c04-12', ' #########|## #     #|#  a     #|####    c#| #   ##  #| ##   b  #|  ###    #|    ######', '||       C|||    A B|      @', 'lurdr2urulr2u2ldrurd3ldldld3rdr3u2d3l2u2r2u2rdl2d2u3ld3rdrdl', 57.7], // 3 cartons · 20 poussées
        ['p2-c04-13', '#######|# #   ###|#c b    #|#       ##|### #  a #|  #    ###|  #    #|  ######', '||  A|     B@||      C', 'l3dr3ulu2ld2lu3rl3d2r2ul2urdldrd2r2uldu4l2rdrdrd3l2u', 61.2], // 3 cartons · 18 poussées
        ['p2-c04-14', '   #######|####  #  #|# ##   c #|#        #|##   ## a#| ##  #####|  # b#|  ####', '||    C|   B|    @|   A', '2lu4rululdrdld2lu3rl3dl2ur2u4r2dluru3ldrulul4d3u4r2dluruld3ld2lu5rurd3lur', 67.9], // 3 cartons · 29 poussées
        ['p2-c04-15', '########|#c b   ##|#  #    #|#  # # ##|#     d ##|#a # #   #|#    #   #|##########', '||    D| CA|     B|      @', 'u2l2d2l3udl2u4d3r2ul3r3u2ld2r2d2l2d2lul2urd4r2u2ld2u2ldl2d4rl2d2lulu2r2l2urdl3d3r4urul3d2luld', 73.6], // 4 cartons · 22 poussées
        ['p2-c04-16', '##########|#  # c   #|# ##     #|#   a ####|#      #|#  #  b###|# ##   d #|##########', '||     C B|     A|     D|| @', '2u3rd2ru2lu2ldrur2u2rdl2drdl2u2ldrurdr2d2lururdldr2ululdur2uldu4rd2lul3d2lurdr2u2dr2d2l2udr', 79.1], // 4 cartons · 26 poussées
        ['p2-c04-17', '##########|#        #|# #    # #|#    #  ##|##  # c  #|#    # ###|# a      #|#  #d b  #|##########', '||     D|   C|||     @ A|     B', 'r4u2ldlr2ul4d4u2l2drl2u2r2du3r5d2ru2l4u2ld2l2d2r2d2r2l2u2ldrurdu2l2urd2u3r4d3l3r4u2ldl2d2l2dru3rdr2ud2rdlu3lululd', 82.1], // 4 cartons · 28 poussées
        ['p2-c04-18', ' #######| # ca  ###|###   b# #|#  #  #  #|#  #  #  #|#        #|#    #   #|##########', '||    C|    A  @||      B', '2d3lur3u2ldrur3dlu2d2r2ld2lurdr2ud2rd2ru4lur3u2ldrur3dlu2d2r2ld2lurdr2ud2rd2ru4lur3u2ld2r2dl2urul5d2lurdr4u', 92], // 3 cartons · 41 poussées
        ['p2-c04-19', '  #######|###  # b##|# a   c  #|#   #    #|### # #  #|###    ###|#    d##|#######', '||   @D|  C    A||    B', '4d2r4u3rdlu2l4d2l4u3rurdr2dlul2urdrdlu4l4d2r3u3d2l4u3rurd6ldru3r4d2l3u3d2ruldlu2r3u2l5r2dlulul3d3ururdrdlu4ld2lu5rurd2l3d2l2u2d2r3u2l5r2dlul2urdrdlu4ld2lu5rurdr2dl2u4l3d2r2uru3l5r2dlurul', 122.5], // 4 cartons · 53 poussées
        ['p2-c04-20', '###########|# #b .    #|# #  d#   #|#   #  #  #|#a        #|##  #### c#| #### #   #|      #####', '| @|    D||   CB  $|        A', '2d2r2u4rdr2dr2dl3ur2u4l3d2rlul2u4r2dldur2ul2drdlr2dl4ulu2l3d2rlul2u2l2dl2dru3rul2u2l2d2u2r3d2l2ururd2l3dlur3u4rd2ru4l2rdrdr2dl2ur2u4ld2l2d4r4l2u2ru4r2dldur2uldu3ld2l2d2lurd7r2uldrd7l7r2dl2ur3u4ld2ldld6r5l2u2ru2rdrdrd5l4r3u3ld2lurdldl2dr3u2d2ru', 137.3], // 5 cartons · 61 poussées
        // ── 5 · Le grand carton
        ['p2-c05-01', ' #####|##.  #|# .  #|######', '|   {|   }@', 'l', 3], // 1 carton · 1 poussée
        ['p2-c05-02', ' ####|## .#|#  .#|#####', '|  {| @}', 'r', 3], // 1 carton · 1 poussée
        ['p2-c05-03', ' ######|## .  #|#  . ##|######', '|  {| @}', 'r', 3], // 1 carton · 1 poussée
        ['p2-c05-04', ' #######| #     #|##..   #|#   #  #|##   ###|#     #|#######', '||    []|||   @', '4u3rd2l', 8], // 1 carton · 2 poussées
        ['p2-c05-05', '####|#  ####|#   # #|#  .  #|#  .###|## # #| #####', '||  {@|  }', '2d2l3urdldr', 8.3], // 1 carton · 2 poussées
        ['p2-c05-06', '########|# ## # #|#      #|#      #|# # .  #|##  .  #| #######', '|||     {|   @ }', '2u2rdrdl', 8.6], // 1 carton · 2 poussées
        ['p2-c05-07', '  #####| ##   ##|##  #  #|#   .. #|#      #|#   ####|#####', '|||      @|    []', 'dlu3l2drulur', 9.3], // 1 carton · 3 poussées
        ['p2-c05-08', '#########|#    .  #|#      ##|#    .  #|#    .  #|#########', '|    @||  ${|   }', 'd3l2dr2ud2ru3lu3r', 24.6], // 2 cartons · 7 poussées
        ['p2-c05-09', ' #######| #   # ##|###     #|#  .. .##|#       #|# #  ####|######', '||     $||  @[]', 'u3rdlu2ruld2l2urdld2rdldlu2lur', 25.7], // 2 cartons · 7 poussées
        ['p2-c05-10', '#########|#    .  #|### #.  #|#    .  #|#       #|#  #    #|#########', '| @||    {|    }$', '4r2dr2dl2ur2u3l2d2ru2rdl2dlu', 26.3], // 2 cartons · 7 poussées
        ['p2-c05-11', '  #######| ##     ##|##   #   #|#  #     #|#..  .   #|# #. #   #|# #  #  ##|#      ##|########', '|       @||      $|   []||   $', 'dldld2ldr2dlud3r2urul', 26.7], // 3 cartons · 5 poussées
        ['p2-c05-12', ' #######|##     ###|#  #     #|#  ..  ###|##  #  ###| #  #   .#| #########', '||    []||  $|  @', 'uru3r2u4ldld4r3l2u2rd2r2dul2d2r', 33.5], // 2 cartons · 11 poussées
        ['p2-c05-13', '#########|#    .  #|#    . ##|#  # #  #|#       #|#       #|#   .   #|#########', '|  @|  $||   {|   }', '4drdr3u2d3ld2r2ul2u2r', 36.1], // 2 cartons · 11 poussées
        ['p2-c05-14', '########|#      #|#     ##|#     .###|##       #| ##    . #|  ## .. ##|   #  #  #|   #######', '||  $|    []|||       $|       @', 'ul2u3lurur3d4u3ldld4r', 37.7], // 3 cartons · 10 poussées
        ['p2-c05-15', '  #######|###.    #|# #.#   #|#  .  # #|#    #  #|# #     #|####   .#|   ######', '||      $|  {| @}|    $', '2rd3rurd4u2l2dl2dlud3rur2ulr3d3l2ururu2l', 38.4], // 3 cartons · 12 poussées
        ['p2-c05-16', '########|#   #  ###|#    # # #|#    #   #|#    # ..#|#        #|# ##.    #|# #     .#|##########', '|||||     $  $|     @[]', 'lu2ru2r2d2u2ldldr2u2rdluldl2d2r2ud2l', 43.4], // 3 cartons · 11 poussées
        ['p2-c05-17', '   #######|####   ..#|#.#    # #|#        #|#  # #  ##|#  #     #|# #    . #|# # #  ###|##     #| #######', '||    @|    []|      $|     $', '2r3dldr2lu2r3u3ldr2u4r2dldl2u2lu2r4d2lud2r2u4ldlu', 50.6], // 3 cartons · 15 poussées
        ['p2-c05-18', '#########|#   #.# #|#       ##|# #      #|#    ##  #|#    #.  #|#.   # ###|#. #####|####', '||| @ $| {| }|   $', 'u3r3d2ldlu3rdlu2l2dr2urur2u3l3du2ru2drulu3rur2drdl2u3ld3l2u3rdru', 54.4], // 3 cartons · 20 poussées
        ['p2-c05-19', '  ########|###      #|# # ##   #|#    ##  #|#..     .#|#.       #|##  ## # #| #########', '|||       $|      {|   @$ }', 'u2rd2ldlur4u3rdrdr2d4lu3r3lu3l2drdr2ud2lu2rd2ru2r3u4l2d2u3rdr3d5l3ru2l', 55.7], // 3 cartons · 18 poussées
        ['p2-c05-20', '  ######|  #  # ##|###     ##|# #    . #|#       ###|# #### #. #|#   #  . ##|#      . #|##########', '||    $|    $|      {|      }||        @', 'u2l2u3lurl2urdrdu2l2d2l3d4rur2urul4d3lu2l2u4r2l2urdldr3l3d4rur2ur2u2ldr4d3lu2l2u4rur2du3l3urdld2rurdld4l3d4ru2rdrud5lu2l2u2ru3r2du5l3d5r', 75.3], // 3 cartons · 25 poussées
        // ── 6 · Le carton lourd
        ['p2-c06-01', '######|#    #|# .  #|######', '||   H@', 'l', 3], // 1 carton · 1 poussée
        ['p2-c06-02', '#######|#     #|#     #|#  . ##|######', '||    @|  H', '3ldr', 3], // 1 carton · 1 poussée
        ['p2-c06-03', '#######|#     #|#  .  #|#     #|#######', '|| @  H', 'u4rdl', 3], // 1 carton · 1 poussée
        ['p2-c06-04', '####|#  #|#  ###|##.# ###|#      #|#### ###|   ###', '|  @|  H', 'd', 3], // 1 carton · 1 poussée
        ['p2-c06-05', ' #####|##   ##|#     #|# .   #|####  #| #   ##| #####', '||  @H', 'rurdrd2l', 9.6], // 1 carton · 4 poussées
        ['p2-c06-06', '  ######|  #    ##|### #.  #|#       #|#       #|# #  # ##|########', '||||  H  @', 'u4ldru2r2dlulu2rdru', 12.2], // 1 carton · 5 poussées
        ['p2-c06-07', '#######|#.    #|#     #|# .#  #|#     #|#     #|#######', '|   $||    H||  @', 'u2ruru2lru2ld', 20], // 2 cartons · 6 poussées
        ['p2-c06-08', '#######|#     ###|#      .#|#    .  #|##      #| ###    #|   ######', '|||  $   H@', 'ld4lulu5r', 23.6], // 2 cartons · 7 poussées
        ['p2-c06-09', '    #####|#####   #|#       #|#     # #|####  . #|   # .# #|   ######', '||     H@||    $', 'uld2r2d2ldlu3r2u2ldu2ldrdrl2ur2d', 30.1], // 2 cartons · 7 poussées
        ['p2-c06-10', ' ########|##    # #|# .   # #|#       #|##    # #|# # ### #|#.      #|#########', '|   @|     $||    H', '2rdldl3d4r3u3lul3d2u2rdlu3r3d5lr3urul', 32.7], // 2 cartons · 12 poussées
        ['p2-c06-11', ' #######|##  #. #|# #    #|#      #|# .   ##|# #  ##|##    #| ######', '|||     H||   $@', 'urudl2dl2ulurdru2r2uldrdld2l2urdru2d2l', 38.4], // 2 cartons · 12 poussées
        ['p2-c06-12', ' #####|## # ###|#.     #|#  .#  ##|##      #| # .    #| ########', '||   $|     H|   @  $', 'd4ru3l2r2uldu3ldrdldr3u2rdrd2lr2u2ldl2dru2rdl', 39.9], // 3 cartons · 12 poussées
        ['p2-c06-13', ' ########|## #   .#|#    #  #|#    #. #|#       #|##   #  #| ########', '||  $|  H @', 'd3lurlu2rdrd2r3u2ldldld3r2l2urdldr3u2r2dr2dlur3u3l3d2rdr3u', 45.8], // 2 cartons · 16 poussées
        ['p2-c06-14', '  ######|###  # ##|#.    # #|# #  ## #|#     . #|#       #|#    .  #|#########', '||| @|     $|  H   $', '2d2rd4rululdu3ldl2u3d3rulu2r', 46.5], // 3 cartons · 13 poussées
        ['p2-c06-15', '##########|# ##  #  #|#     #  #|###      #|#...    ##|##      #| ## ##  #|  #######', '||       $@|       H||   $', 'd3luldldld3ruldlu4r2dluru5l2ru4r2uldrd3luldrd2lr2uld', 57.5], // 3 cartons · 23 poussées
        ['p2-c06-16', '#########|#   .#  ##|#  .     #|#   #   ##|# . #   #|###   ###| #    #| ######', '||   H|      $|      $@', 'lulu2l3d2rururu3l2r2dlu2d2l3ud2lururdl2drd2r2uru3lul2du3r3d2l2u', 62.2], // 3 cartons · 18 poussées
        ['p2-c06-17', '##########|#   ..   #|#  # . ###|#       #|#   #   ##|#        #|# ##     #|#    ##  #|##########', '|||       @|       H|     $|      $', 'l2drd2l4urul2d2rdl2d2ruldl2ud5l2d3rud3l2u3rdr3ud2rululr2dlu3l2u2r2l2d2ru', 63], // 3 cartons · 21 poussées
        ['p2-c06-18', '### #####|# ###   ###|###       #|#         #|#    #    #|##  ## #  #|#    .   ##|##.## .  #| #########', '||     $$||  H|| @', 'rur2u2ldrdrulu3rldl2d3r2ur3u2ldr3d2u2lul3d3u2ru2r2drdluld2r3d3lu2luld3rd2rul2r2u2l2d', 67.2], // 3 cartons · 24 poussées
        ['p2-c06-19', ' ##########|##     #  #|#         #|#  #      #|#     ## .#|#    # #  #|#####. .  #|    ## #  #|     ######', '||     $||  $H| @', 'r2udrdr2u2r2uldu2ld2rld4rurd4ld3lulu3rurdld3rur3drd3l2r3u3lu2rd2r2ul4drdl', 70.8], // 3 cartons · 33 poussées
        ['p2-c06-20', '##########|# .      #|#    .  ##|#  #  # ##|#       .#|#  ###   #|#   ## ###|# # ####|#####', '|||       H|  $  $|        @', 'u4l2u3rdu2l2drd2ru2lr2u5ldl2dr3ulurd2r2dlr2u3r2d2l2u3ldl2dr2ulu5rur2du2l2d2l4r2u5ldl2dr2ulu3rul', 71.2], // 3 cartons · 29 poussées
        // ── 7 · Le chariot
        ['p2-c07-01', '#######|#     #|#    .#|#     #|#######', '|     $||  @', 'u3rD', 4.2, {pulls: 2}], // 1 carton · 1 poussée (dont 1 tirage)
        ['p2-c07-02', '######|#  . #|#    #|#    #|######', '||   @|   $', 'Ul2dru', 8.9, {pulls: 2}], // 1 carton · 2 poussées (dont 1 tirage)
        ['p2-c07-03', '#######|#.    ##|#      #|########', '|     $|    @', 'uLd2ru3l', 9.2, {pulls: 2}], // 1 carton · 4 poussées (dont 1 tirage)
        ['p2-c07-04', '########|#      #|#      #|#     .#|##     #| #######', '|   $| @', 'u4rdr2D', 16.3, {pulls: 3}], // 1 carton · 5 poussées (dont 2 tirages)
        ['p2-c07-05', '########|#      #|#     ##|#      #|##    .#| #######', '|  $||   @', '2u2RdlDlurur2dldr', 19.5, {pulls: 4}], // 1 carton · 7 poussées (dont 3 tirages)
        ['p2-c07-06', ' ######|##    ##|#    . #|#  .  ##|##     ##|#       #|## #    #| ########', '|   @|  $||||    $', 'dRuldr3dUldrdr3u', 28.8, {pulls: 2}], // 2 cartons · 7 poussées (dont 2 tirages)
        ['p2-c07-07', '#######|#   . #|##   .#|#    ##|# # ##|###  #|  ####', '|   @||  $$', 'dUldU2r2dluRd2lu2r2lur', 31.2, {pulls: 3}], // 2 cartons · 7 poussées (dont 3 tirages)
        ['p2-c07-08', '#####|#   ###|#   # ##|#      #|#   #  #|# #.   #|##.  # #| #######', '||  $| $|||    @', 'ul2ulRd2lurl2ur2dur3drdl3u2ldrurd', 32.7, {pulls: 1}], // 2 cartons · 10 poussées (dont 1 tirage)
        ['p2-c07-09', '#####|# . ##|#  # ###|# .#   #|#      #|#  #   #|#      #|########', '||| @||     $|     $', 'd5rdlUr2dluru3l2r2dlurul2d2l4u4d2r2ulr2d2l2u', 39.2, {pulls: 1}], // 2 cartons · 13 poussées (dont 1 tirage)
        ['p2-c07-10', ' ######| #    ##| #     #| # #   #| ##    #|###   ##|#.  .  #|########', '|     $||    $ @', 'ul2DlDrur2uldl2drd3lr2uru2rdlul2d', 40.4, {pulls: 3}], // 2 cartons · 12 poussées (dont 3 tirages)
        ['p2-c07-11', '#######|#.   .##|#      #|#   ## #|#  #   #|#     ##|#      #|########', '|||||    $|   $  @', 'lu3ldL4u3dr2Ul2dr2ulurdrulu2r', 43.3, {pulls: 3}], // 2 cartons · 16 poussées (dont 3 tirages)
        ['p2-c07-12', '##########|#        #|#      ..#|#     ####|#   ##   #|##       #| ##      #|  ########', '| @|| $|||   $', 'drdR2dUlu2drd2ruldl2ululu6r5l2drulu4r', 48, {pulls: 2}], // 2 cartons · 18 poussées (dont 2 tirages)
        ['p2-c07-13', '  ########| ##  .   #|##     ###|#     # ##|## #    .#|#  #     #|##     . #| #########', '||   $  $|       @|     $', 'dlRd2lu2r2l2uLuldldrur3d2urud3l3d4r', 48.9, {pulls: 2}], // 3 cartons · 13 poussées (dont 2 tirages)
        ['p2-c07-14', '##########|#        #|#. #     #|#.   #   #|#        #|#        #|# #  #  ##|##   .# #| ########', '||||  @   $||      $|    $', '3rLd2rU4ldl2u2d2r2dr3u3rd3ldl2uru2l', 52.5, {pulls: 2}], // 3 cartons · 16 poussées (dont 2 tirages)
        ['p2-c07-15', ' #######| #     #|###   ####|#        #|#   ## ###|###      #|  #     ##|  #...   #|  ########', '||    $|   $$@', '2u2l5drdRu2ldr2u2r2u2lr2uldl4d4u2rdlul3drdRuld', 53.8, {pulls: 2}], // 3 cartons · 18 poussées (dont 2 tirages)
        ['p2-c07-16', '  #######|###   # #|# #     #|#..  # .#|#  # ## #|###     #|  #     #|  #######', '|    $|| @ $|       $', '2ru2ruld2rdr2d3l2uluDr2d3rU2u2lu2ldu2rdld2l2r2uldrdlr3d3r2u', 59.1, {pulls: 2}], // 3 cartons · 15 poussées (dont 2 tirages)
        ['p2-c07-17', ' #########|##     # #|# .      #|# #  #   #|#        #|#  .   # #|#.   # # #|##########', '|    $|||      $ $|        @', 'u6lr2urDd2rurLu2l3rdrd4luldur2u2ldl3du2rurul', 60.6, {pulls: 2}], // 3 cartons · 18 poussées (dont 2 tirages)
        ['p2-c07-18', '  ######| ##    ##| #      #| ##. .  #| ##.  ###|##      #|#  ##  ##|## #    #| ########', '|||||    $|     $|     @ $', '3u2ldrurdr2dL2udrUl2drulul3u2rd2luldr2drudLurdr2dl2ul3u2rd2l2dru', 65.1, {pulls: 3}], // 3 cartons · 21 poussées (dont 3 tirages)
        ['p2-c07-19', '  ########|###      #|#        #|#    ##  #|##  #  # #|#   .    #|# ##     #|#   . # .#|##########', '|   $||   $|   $    @', '2u4ldld2uDdld5r4l2ur2ul3dld2rl3ul2drdrd2r2uldrdld4l2ur3u5rdr3du4ldu4r3u4ldldldr', 69.6, {pulls: 1}], // 3 cartons · 22 poussées (dont 1 tirage)
        ['p2-c07-20', '  ######|  # #  ####|###     # #|# # #     #|#         #|#   ##    #|# . .#  # #|##.  #   ##| #########', '||      $$|      @|     $', 'd2lru2rDrululdrd2lur2uld2l3dl2d2ruldlur4u3r2d2l2r2uldrdl2u2l4drdl5u2r2dlr2u2l3du2l2d2r2uld', 73.1, {pulls: 1}], // 3 cartons · 25 poussées (dont 1 tirage)
        // ── 8 · Les clés et les portes
        ['p2-c08-01', '#######|#.#   #|# #   #|# 1   #|#######', '|| $  1|     @', 'uld3lu', 4.2], // 1 carton · 1 poussée
        ['p2-c08-02', '######|#  # ###|#  1  .#|########', '|  1| @$', 'urld4r', 9.2], // 1 carton · 4 poussées
        ['p2-c08-03', '########|#  #   #|#  #   #|#  1  .#|########', '|     @|  $   1', 'drd5l2urdld4r', 11], // 1 carton · 5 poussées
        ['p2-c08-04', '  ###|  #.####|###1#  #|# #    #|#     ##|#      #|########', '|||| 1  $|    @', 'lu2ld3ruruldl2u', 12], // 1 carton · 4 poussées
        ['p2-c08-05', '### ######|# ###  # #|#  # #  ##|#  # #   #|# .  #1# #|# ##     #|#####  . #|    ######', '| @||  $||      $|     1', '3d3rdrd2rur2u2l2dldru2lu3l2urd', 14.4], // 2 cartons · 3 poussées
        ['p2-c08-06', '  #######|###    .#|#       #|#      .#|# ##1####|# #     #|#### #  #|   ######', '||    $|      $||    @|    1', 'd4ud2ru3lu3r', 21.8], // 2 cartons · 5 poussées
        ['p2-c08-07', '########|#   #  #|#   1  #|# # #  #|## .#  #| ##.####|  ###', '|  @1|  $|     $', 'r2ldrur3d2u3r2dluru3lu2ldrur2d', 23.3], // 2 cartons · 11 poussées
        ['p2-c08-08', '  ######|  #.   #|###    #|# #    #|# # #  #|#.1    #|########', '||     $| @   $| 1', '2d4ruruludlul2d2u3ru2l2dr2d3l', 30.7], // 2 cartons · 9 poussées
        ['p2-c08-09', '#########|#   . # #|# 2#    #|#  #    #|### 1####|#       #|#  .  # #|#########', '||    1|  2 @ $||   $', 'u3dlur2u3rd2lul2dl2dr4u4d3lurd2r2uld', 31.2], // 2 cartons · 11 poussées
        ['p2-c08-10', '### ####|# ###  ###|#      # #|#1##   . #|#  #    .#|#      ###|##   # #| #######', '|| 1   $|    $|     @', 'ur2uld4l4rdr2d2l2ud3rld4lul2u4rurdldr', 32.9], // 2 cartons · 10 poussées
        ['p2-c08-11', '#########|#   .   #|#    #  #|##   #2##|#    #1#|#      #|# # # .#|########', '|| 2  1||  $|   $| @', '2ur2ul3rd2ldrld2r2u2drl2ul2u3r4d2l3u', 34.3], // 2 cartons · 9 poussées
        ['p2-c08-12', '  ########|###.1    #|#.  #    #|#   #   ##|#    #   #|#   #    #|##   #  .#| #########', '|     $|   1  $|| $||    @', 'l5u2r2l4d2l2ururu2r2d2r2uldu2lr2drur3dldr', 37.5], // 3 cartons · 12 poussées
        ['p2-c08-13', '#######|#  ## ###|#  ## #.#|#  ##   #|#   1   #|#   #   #|#   # #.#|#########', '|     @|  $  $|||      1', '2dr2du3ld2lu5rur2du5lul2ur2dld5rdr2u', 38.5], // 2 cartons · 21 poussées
        ['p2-c08-14', ' ### ####|## # # .##|#  ###   #|#    1   #|#    # .##|# #  # # #|##########', '|      1|      $|      @|  $', 'r2ulr2d6ld2ru4r2uldrd4l2drulu3rdr2ud3ld3lu5rurd', 38.9], // 2 cartons · 19 poussées
        ['p2-c08-15', '  ########|  # ##.  #| ##  #   #| #  ##   #|## #.1   #|# ## #   #|##   #  .#|#   ######|#####', '||       $|       $|      $||   1|   @', 'ur2u3rl3u2rdldlud2r2du3l', 39.3], // 3 cartons · 10 poussées
        ['p2-c08-16', '##########|#  . .#  #|##       #|# ##     #|#        #|#    #1#.#|###     ##|  #######', '|    $|    @|    $|   $||      1', 'r2dl2d2r4ululdr2dld2lu5rurd2u4ldrdr2d2lulu2rl2d2r3uruldlu', 39.4], // 3 cartons · 14 poussées
        ['p2-c08-17', '########|#  ##  #|#  #   #|#. 1   ##|#  #    #|#  ##   #|#  #. . #|#########', '||    @|    $|  $  $|      1', 'rdr2d2ul2d2u3ldlu3dr2ulu4rur2dr2d2l2urd2u4l2uld', 50.9], // 3 cartons · 18 poussées
        ['p2-c08-18', '#########|#    #  #|#..   # ##|#   ##   #|##   1   #|# #  ##  #|# 2. ##  #|##########', '|   1|  $||    @  $|    $|       2', 'l3u3d3ru2r3dlur2uld4l2ul2dr2drulu3ru2rd4ldl2ud5r2dluru4ldlul3u2rdl3d', 53], // 3 cartons · 22 poussées
        ['p2-c08-19', '##########|#   ##   ##|# #   #   #|#  #      #|# ##    # #|#. 1    # #|#  ##  ####|##  ## ## #| #    .2. #| ##########', '|      1||     $$$||     2|||     @', 'r3ulu2rur2u2l2r2dld3l2ur2dldrur3d3uru2lul2drd3l3d5rl5u2r2uldrd2ld2l2ur2dldrur3d', 57.1], // 3 cartons · 25 poussées
        ['p2-c08-20', '  ########|###    . #|#        #|# .. # ###|##1##    #|#  2     #|## #   ###| #######', '|     $  2|        1||       $|    $@', 'ur2u2ru3ldld2l2d3rdr3u2d2ruldlud4l3u3ru2rd4ldl2d3ruru2d4l2uru2ru2rd2lr3d4l2ur2u3rd2luld3r3d4l2ulur3d3rur2u2ldlr2uld', 60.8], // 3 cartons · 23 poussées
        // ── 9 · Les dalles à bascule
        ['p2-c09-01', '######|# #  #|# =  #|#_# .#|######', '| @| $  $', 'd2rurd', 7.2], // 2 cartons · 2 poussées
        ['p2-c09-02', ' ######| #  _ #|###=###|#.    #|#######', '|  @$||  $', 'r2dl', 8], // 2 cartons · 2 poussées
        ['p2-c09-03', '######|#_#  #|# =  #|# # .#|######', '|| $ $| @', 'u2rurd', 9], // 2 cartons · 3 poussées
        ['p2-c09-04', ' #####|##   ##|#   _ #|#=### #|#   ###|#   . #|#######', '||   $ @|||  $', 'lu2ldr2l3d2r', 11], // 2 cartons · 3 poussées
        ['p2-c09-05', '  ######|###  # #|#    = #|#    # #|#   .#_#|########', '||   $  @|      $', 'du2lul2dldr', 12.9], // 2 cartons · 4 poussées
        ['p2-c09-06', ' ####|## _####|#   ## ##|#   =   #|#   #   #|#   #  .#|#########', '|||  $|      $|  @', '2ulurdrud2rdrurd', 15.6], // 2 cartons · 5 poussées
        ['p2-c09-07', '########|#   #  #|#    # ##|#_  #   #|# . #   #|#.  =   #|#   ### #|##### ###', '||    @|   $| $    $', '2l3dlud4r2urdrd4lul2ul2d2r2dlu', 33.3], // 3 cartons · 9 poussées
        ['p2-c09-08', '########|# = #  #|# #    #|#  #   #|# #   ##|#. . _ #|########', '||    $| @|    $|   $', '2d3r3l4u2rdrlu2l4d4r2uldrd3lruru2r2uldrdlul2drdl', 35], // 3 cartons · 13 poussées
        ['p2-c09-09', '########|# .=   ##|#  #    #|# _     #|#      .#|#    # ##|########', '|     $@| $    $', 'duld2rd4lruru2lr3d3lu5rurd', 38.6], // 3 cartons · 14 poussées
        ['p2-c09-10', '#########|# .   # #|# _   # #|#     = #|#.  #   #|##  #####| # ##| ###', '|||  $  $ $|     @', 'ud2rud2lul2urdldldlu3rd2ru5luld', 40.5], // 3 cartons · 12 poussées
        ['p2-c09-11', '#########|#     # #|#      .#|#       #|#  #_   #|#  = .# #|#########', '| @|| $$|  $', '2d2rurdr2d4lud4r2u3ldld3r2ulu3r', 41.8], // 3 cartons · 14 poussées
        ['p2-c09-12', '##########|#.    #  #|#    =   #|#.   #_. #|##       #|#      # #|#   # ####|#######', '||   $|  $ $|       $|      @', 'u2luludld4ru2rd2ld2lurdru2lulu3rlu3l3d5rur2uld', 55.3], // 4 cartons · 13 poussées
        ['p2-c09-13', '##########|#   ##  .#|##  #    #|##    ## #|#   # =  #|#..   # ##|#  # _ ##|########', '||  $    $|    $|  $||    @', 'ul2uldrdl2ur2ul2dr2d2r2ulru2r2l3d2l2ul2ur2d2r2d3lud3r2u2ldld2rl3ul2du3r2du3r2u', 57.6], // 4 cartons · 17 poussées
        ['p2-c09-14', ' #########|##     = #|#     #  #|#.    #  #|### _  # #|##  ### .#|#   #    #|#   .   ##|#########', '||        $|     $|        @||   $|   $', '2dld4l3u2rulu2ldrurd2u4r3d3u4l2drdlul2dldld2r3uru2l', 57.7], // 4 cartons · 20 poussées
        ['p2-c09-15', '##########|# # .    #|#    #   #|#  ### ###|#  #     #|#  _   #=#|##   .  .#| #########', '||   $  $ @||      $|    $', 'u4ld2l4d3rulu2r2u4d2r2ulr2d6lu2r2l3uru3r4d3u2ru3lr3d2l2d3rl2uld', 59.8], // 4 cartons · 17 poussées
        ['p2-c09-16', '##########|#    .   #|#.. #    #|#     _  #|#        #|##  ## # #| ###   = #|  #    ###|  ######', '| @     $|||       $|      $|      $', '4rd3ru2l2d2rd4lu2l2drulu3rd3r2d2lud2r2u5ldl2urul2d5ru4ldlu', 62], // 4 cartons · 24 poussées
        ['p2-c09-17', '  ########|  #  #...#| ### #   #|##   =   #|#    #   #|#    ##  #|##   ###_#| #   # ###| #####', '||        $|       @|  $$||   $', '2ur4d2u4l2dludldrdr2u3luru5rdr2ud6l2drulu4rdr2ud4l2drulu3rdruruldlu', 65.1], // 4 cartons · 30 poussées
        ['p2-c09-18', '#######|#     #####|# #     _ #|#. #  #   #|#       ###|#  ##=# #|#  #    #|## .   .#| ########', '|     $||     @| $   $||  $', 'ldr3luld3r2u3r5d5l2u2d2ru3r4u2l2drl2ulu3l3d3r2l2dludrd2ru3r3u4d5l3u2r2u3r2l4drd2lur2u2ru2ru4l2d3lul2u3r2d2u3l2drd4rl2u2r4d2u5ldlu', 69], // 4 cartons · 30 poussées
        ['p2-c09-19', '  #######| ##  .  #|## #  # #|#  =   _#|#  #    #|#  #    #|##      #|#   #.. #|#########', '|      @|    $$|    $||    $', 'l3dr2d2lu2rdr2u2d5l3u2r2d2ur2ul3du2l3d3rurd2u2ld2u2l3d2rurd2u2ruldl2u', 73.2], // 4 cartons · 25 poussées
        ['p2-c09-20', '##########|#  ## #  #|#       .#|#   # _..#|#####=## #|###   . ##|#        #|##    # ##| ## #    #|  ########', '|     $ @|    $|     $||||    $$', 'd4ld2lu5rd2r2uldrdlu2l3dldru2r3d2l5uru3l5rdlu2l3d2rdlr2d2l2ulurd2ldru3r2d2lul2ur3u2ld2lu6rurd3l3dl2dr4uru3ld2lu6r', 96.1], // 5 cartons · 49 poussées
        // ── 10 · Le monte-charge
        ['p2-c10-01', '#######|#  #. #|#  #  #|#T # T#|#######', '||  @ $', 'dlu', 3], // 1 carton · 1 poussée
        ['p2-c10-02', ' ######|##   T#|#.    #|##T   #| ######', '||     $|     @', 'u3l', 5.2], // 1 carton · 2 poussées
        ['p2-c10-03', ' #######|## T   #|#    T #|###  . #|  ######', '|  @  $', 'ru2ldldr', 8.6], // 1 carton · 4 poussées
        ['p2-c10-04', ' ####|##  #|#   ##|#    ##|##  #T#|#  T .#|#######', '|  @|  $', 'dldrur2d', 9.6], // 1 carton · 4 poussées
        ['p2-c10-05', '  #####|  # T #|### ###|#     #|#T    #|#    .#|#######', '||| @$', 'rdl3dld2r', 12.4], // 1 carton · 5 poussées
        ['p2-c10-06', '########|# T    #|##     #|# .  T #|#      #|#      #|########', '|     $|||| @', '2ur2uru3ldrdu2r2d3ldlu', 14.6], // 1 carton · 7 poussées
        ['p2-c10-07', '  #######|### #   #|#.   #  #|#   #   #|# T ## T#|#  .#####|#####', '|      @|       $| $', 'rdl2drd2l2u2rdl2urdldru2l2dr', 14.6], // 2 cartons · 4 poussées
        ['p2-c10-08', '  ####|###  ####|#.#   # #|#    # T#|#.   #  #|#  T##  #|#########', '|||  $   @|  $', 'druldl2urd2r2uldrd2l', 16.8], // 2 cartons · 7 poussées
        ['p2-c10-09', '   #####|   #   #|##### T#|#.     #|#    T##|#  #   #|#.   ###|######', '||||  $ $|| @', '3ur2d2u3r2urdlu2d2l2rurul2d3l', 25.5], // 2 cartons · 7 poussées
        ['p2-c10-10', '#######|#   . #|#.T   ##|##     #|#   T  #|#### # #|   #  ##|   ####', '|||    $$@', 'dlul2urdu4ld2rulu3l2u2r2dlu2r2drurdrdl', 30], // 2 cartons · 10 poussées
        ['p2-c10-11', '   ######|#### #  #|# #T .  #|#    T ##|#       #|#    ## #|# .   # #|#########', '|||   $|     @|    $', 'lul3drul3ur2d3ld2l2ur2duru', 30], // 2 cartons · 8 poussées
        ['p2-c10-12', '#######|#   T #|#     #|#T   .#|#.  # #|#     #|#######', '|   $||  $|   @', 'lururururdld2rldl', 31], // 2 cartons · 8 poussées
        ['p2-c10-13', ' ########| # ##  .#| #      #|##  #   #|#T  #  T#|#   #.  #|##  #   #| ########', '||    @||  $$', 'rd2rd2r2udl2u4r2durudldl2d2rul', 35.1], // 2 cartons · 10 poussées
        ['p2-c10-14', '### #####|# ###  T#|#. ##   #|#T ###  #|## ##.  #| ####   #|    #   #|    # . #|    #####', '||      $|      @|      $||       $', '2dl2d2rud2l2urd3ur2urdl2drdl2dr4u', 36.3], // 3 cartons · 11 poussées
        ['p2-c10-15', '  ########| ## #    #|##  # #  #|#    .## #|#     #  #|#    ### #|#  T  ##T#|# .  .####|#######', '|||   $|     @  $|  $', '3ld2urd2r3u2rdr3d4u3l3d2lur2d3l2d3r2u2ld', 37.8], // 3 cartons · 8 poussées
        ['p2-c10-16', '#########|#   #   ###|##        #|#    ##  .#|#T##     .#|# ## T    #|#  ##  . ##|##########', '|  @|       $|   $|||      $', '2dr2ldr2u2lulu2ru2r2d2u2ldrurd3l2d4rdrul2uldr2d2lu2r', 44.9], // 3 cartons · 15 poussées
        ['p2-c10-17', '########|#      ##|# .T    #|#.    T.#|##      #|#     # #|####   ##|   #####', '||||   $ $ @|     $', '2lu3l2drudrdru2lul3u2r2d2l2d2rul2uld2ldlurur2d4ldlu4ru2ldrurd4lu', 49.3], // 3 cartons · 15 poussées
        ['p2-c10-18', '  #######|###  #. #|# # T  ##|# #  # .#|#T      #|#    .  #|##   ####| #####', '||| @|  $|  $$', '4dlur2ul2urd2rdru3lul3dldru3rdru4ld2lul2du4rdr3u2d3ldr', 53], // 3 cartons · 20 poussées
        ['p2-c10-19', ' ### ######| # ###  # #|##    T   #|#     #   #|# T       #|#  #  .## #|# ## #.  .#|# ## #  # #|##      ###| ########', '||       $|        $|    $| @', 'rur2drd2lr2u2r3d3u3lu4rd2u2rdrl2urdrdu2ldr', 55], // 3 cartons · 14 poussées
        ['p2-c10-20', ' ##########|##        #|# # #     #|# .       #|# . .##   #|#   ##  T #|#  #T   ###|###    ##|  ######', '|||    $ $|||      $|   @', 'rul2d2l2rurdl3u3ldlru2rd2l2u2l2d2u2r2dldld2l2urd2rur2u2l2dldr2l2drur2u5r2druluru5l', 56], // 3 cartons · 19 poussées
        // ── 11 · La salle sans lumière
        ['p2-c11-01', '########|#      #|#  .   #|########', '||    $ @', '2l', 4.2, {dark: 2}], // 1 carton · 1 poussée
        ['p2-c11-02', '######|# .  ##|#     #|#     #|#######', '||  $@', 'dlu', 4.2, {dark: 2}], // 1 carton · 1 poussée
        ['p2-c11-03', ' ######|##    #|#     #|#    .#|#######', '||    $|    @', 'lururd', 7.6, {dark: 2}], // 1 carton · 2 poussées
        ['p2-c11-04', '########|#  #   #|#      #|#    # #|#  ###.#|#### ###', '||  $   @', '2ld3lu4rur2d', 12.6, {dark: 2}], // 1 carton · 6 poussées
        ['p2-c11-05', '########|#     .#|# # #  #|#   #  #|# #    #|###    #|  ######', '||||    $@', 'd2lu2rdr3u', 12.8, {dark: 2}], // 1 carton · 5 poussées
        ['p2-c11-06', ' #######|##     #|#. #   #|#      #|#      #|###  ###|  ####', '||     $|     @', 'rululdrd3ldlu', 13.4, {dark: 2}], // 1 carton · 6 poussées
        ['p2-c11-07', '##########|#       .#|#       ##|#    ## ##|# ##  ##.#|#  #     #|# #      #|##########', '|||  @$||        $', 'rur2dr2dl4ulu4rd3l4d4ru', 24.6, {dark: 2}], // 2 cartons · 12 poussées
        ['p2-c11-08', ' ########|## #.   #|# ###   #|#  ##   #|#       #|#      .#|#########', '||||    $  @|     $', '3ld2r4lu2rdr3urul', 26.6, {dark: 2}], // 2 cartons · 9 poussées
        ['p2-c11-09', '#########|#      .#|#     . #|#       #|#   #   #|#  #    #|#########', '|||       @|  $   $', '2dl3ulur2d5l2dr2ulu4r', 27.7, {dark: 2}], // 2 cartons · 10 poussées
        ['p2-c11-10', '########|# #    #|#      #|#    # #|## # # #|#     ##|# .. ##|######', '|   @|   $ $', 'drdlul3dldr4uru3rd2luldrdlul3d', 28.3, {dark: 2}], // 2 cartons · 13 poussées
        ['p2-c11-11', '#######|# .   #|#     ##|#.#    #|#      #|# #  ###|######', '||   @||  $ $', '3dr3uruld3l2drl2u2rdr2dl2uru2luld3rul', 29.2, {dark: 2}], // 2 cartons · 11 poussées
        ['p2-c11-12', '##########|#.       #|# #   # ##|#      # #|###      #|#  #  #  #|#  #  # ##|##.      #| #########', '||     $|||     $|       @', '2u2l2d3ul2urdl2d2ru2ldl2uru2lr3d4r3d4l', 33.1, {dark: 1}], // 2 cartons · 12 poussées
        ['p2-c11-13', '########|#    # #|##   # #|##     ###|#   .    #|# . #   .#|#     ####|#  #   #|########', '||  $||       $@||    $', 'ld2ld2l5ul2d4rdld2ru4ld2lu2rd2l2dru', 42.9, {dark: 1}], // 3 cartons · 11 poussées
        ['p2-c11-14', '#########|#   ##  #|##      #|#   #.  #|#    #  #|#  #    #|#    ##.#|#########', '||  $|||  $    @', '3ld2l2ulurd2rd2r3u3luld3rdr2d2lulud2luru4rur4d3lululu3rd2r2uldrdl', 45.2, {dark: 1}], // 2 cartons · 20 poussées
        ['p2-c11-15', '##########|#   #    #|#       .#|# #    # #|##       ##|#    #    #|#.  .     #|###    #  #|  #########', '||       @||    $$||       $', 'ld2l2du3rdr2u3dl2u3ldl2d2ru3l2u4rdrd2l', 45.8, {dark: 2}], // 3 cartons · 13 poussées
        ['p2-c11-16', '#########|#      .#|#   # . #|##      ##|##   #   #|#    . # #|##     # #| #########', '||  $  $|      @||  $', 'lud2l2u3r5ldrur3dr2d2l3u2d2r2ul2u2ldrurdld3ru2r2dlu', 49, {dark: 2}], // 3 cartons · 18 poussées
        ['p2-c11-17', '#########|#. #    #|#       ##|#  #  #  #|#    ## .#|#        #|#       .#|##########', '|||    $@|  $|  $', 'ul3du2lr2d2r4l4u3d6rdru3ld2r', 52.8, {dark: 1}], // 3 cartons · 18 poussées
        ['p2-c11-18', '##########|#  .     #|#   #.   #|## #  #  #|###     ##|#    #   #|#       .#|##########', '||||    $$|   $|     @', 'r2ur2u2ldld2rdr3uru4lr3d2ldld2rud3r3lulu3rdr2uru2l', 57.6, {dark: 2}], // 3 cartons · 24 poussées
        ['p2-c11-19', '##### ####|# # ###  ##|# # #   # #|#     # #.#|#         #|#   #     #|#  #     .#|####     .#|   #  #   #|   ########', '||||  $$$||       @', '2u2lu4l2d2ru5rdru6ld2lu5r4lurd2r2u2r4dld2r3u5lurd3r2u2l3dr2d2lu4r', 60.7, {dark: 1}], // 3 cartons · 26 poussées
        ['p2-c11-20', '#######|#     #|#     #####|#       # #|#   ## #  #|#        ##|#  # .   .#|#     #.  #|###########', '||   $$|  $||||    @', '2ulu2l2ur2dld4r2l2ul2ur3dld2rl4urdrdlul2du3r2d2u3ldl3d2r2urd3r3ld3l2u2rl2u3r2d2u3l2d2rdrlu2l2u3r2drdl', 75.5, {dark: 1}], // 3 cartons · 28 poussées
        // ── 12 · Les poussées comptées
        ['p2-c12-01', '  ######|###    #|#     .#|########', '|     @|     $', 'ldr', 4.2, {pushes: 4}], // 1 carton · 1 poussée
        ['p2-c12-02', '######|# .  ##|#     #|##    #| ######', '||  $|  @', 'u', 4.2, {pushes: 4}], // 1 carton · 1 poussée
        ['p2-c12-03', '  ######|###    #|#      #|#  .   #|########', '||   $|      @', '2u3ld', 5, {pushes: 4}], // 1 carton · 1 poussée
        ['p2-c12-04', '### ###|# ### #|#     ###|#       #|#.      #|##    ###| ######', '||    @|     $', 'rdrd4l', 13.2, {pushes: 7}], // 1 carton · 5 poussées
        ['p2-c12-05', ' ####|##  ####|#   ##.#|#  #   #|#      #|##  #  #| #######', '||||   $@', 'ldlul2urdld4rdr2u', 16.4, {pushes: 11}], // 1 carton · 9 poussées
        ['p2-c12-06', '#######|#   # ##|# #    #|#   #  #|#  . # #|# #.   #|########', '||     $||  $|    @', '2r3u2lrdr2d2lulu2ldrurdu2l2u2r2d', 17.8, {pushes: 8}], // 2 cartons · 6 poussées
        ['p2-c12-07', '#########|#  .    #|#   ##  #|# #  #  #|# #.#   #|# #     #|#### #  #|   ######', '||   $  @||      $', 'u3l2d2u3r2dr2dl3uru3l', 22.6, {pushes: 10}], // 2 cartons · 8 poussées
        ['p2-c12-08', '########|# #    #|#      #|#.#    #|#      #|# .    #|########', '|    @||   $|     $', 'dl2du3rd4ldlu3rdl', 26.5, {pushes: 10}], // 2 cartons · 8 poussées
        ['p2-c12-09', ' #######| #  #. #|###   ##|#      #|#      #|#   #  #|#.     #|########', '|   @||    $||   $', '2drdldu2r2u4d3l', 27.4, {pushes: 7}], // 2 cartons · 6 poussées
        ['p2-c12-10', '   ####|####  ####|#      # #|#  .     #|### ##   #|  #.   ###|  #### #|     ###', '||  $   @|      $', 'ld4lu2r3d3ruru3lr2uldl2d2u2rdl', 30.1, {pushes: 10}], // 2 cartons · 9 poussées
        ['p2-c12-11', '#########|#   ##  #|##      #|#       #|#       #|###  .#.#|  #######', '|   @|  $  $', 'l2dld3r2u2rur3du2ld', 30.4, {pushes: 12}], // 2 cartons · 11 poussées
        ['p2-c12-12', ' #######|##    .###|# # # ## #|#     ####|# #    ###|#        #|#  # ##  #|#.      ##|#########', '|||   $||   $|        @', 'u5lr2d2lul3u3rdr2u3d3lr4u2r2d4l3d', 34.1, {pushes: 10}], // 2 cartons · 9 poussées
        ['p2-c12-13', '  #########|  # .   #.#| ##   # # #|## #      #|#  # ##   #|#     #   #|###  . ####|  ######', '|      $||     $|    $||    @', '3u4rdr2ud4l2ul4dldr3u3r2u2l', 38.2, {pushes: 16}], // 3 cartons · 15 poussées
        ['p2-c12-14', ' #######| # ##  #| ##    ##|##      #|#   #  ##|#.    ##|#.  # #|#######', '|||    $ $@', 'luldluldl2d3rurulu2l2d2u2rdluld2r2d3luldururdu2r2d3l', 41.3, {pushes: 16}], // 2 cartons · 15 poussées
        ['p2-c12-15', '########|#. .#  ##|#   #   #|#      ##|#  ##   #|#####   #|    #   #|    #####', '|||     @$|     $', 'ur2dr2dlulud2rulu4ldl2ud5r2dluru3lu2l2drulurdru', 41.4, {pushes: 18}], // 2 cartons · 18 poussées
        ['p2-c12-16', '##########|#. .   # #|#        #|#      . #|#  ##    #|#        #|###    # #|  ########', '|| @||      $|    $ $', '3d3rdr4u2dr3u4l4drd3r3uru3ldlud2r2d2ru', 49.8, {pushes: 18}], // 3 cartons · 18 poussées
        ['p2-c12-17', '   #######|####     #|# #    #.#|#        #|# #      #|##      .#|#        #|##   .#  #| #########', '|| @||   $$|    $', 'd2r3durud3ru4lu4rdrudl2d5ld2r', 49.8, {pushes: 15}], // 3 cartons · 15 poussées
        ['p2-c12-18', '  ########|###    # #|# . .    #|# #      #|#        #|#  #     #|#        #|##      ##|# .      #|##########', '|     @||      $|   $   $', '3drur2drd5lr3u3ru2lu2ld2l2d2rl3du2r2ur2u2l2dru', 57.5, {pushes: 17}], // 3 cartons · 17 poussées
        ['p2-c12-19', '##########|#.       #|#  . #   #|#  #   # #|#       ##|#  # #  #|#  #    ##|#  #   . #|##########', '|||     $| @  $|    $', '4rl3u2r5dldru2lud2r3uldl2u2dlru2r2u4l2dl2dr2ulur', 58, {pushes: 18}], // 3 cartons · 18 poussées
        ['p2-c12-20', ' ######|## ## ##|#   #  ###|##     ..#|#        #|#     ##.#|#    #   #|####   ###| #     #| #######', '||||        @|  $ $||     $', '2d2ldlru2r2u5l2dlulu5r3l2dr2ulurd2ru2r3d2l2d2l3uru2rurd3ld2luru3r3l2drulu2r', 58.5, {pushes: 22}], // 3 cartons · 22 poussées
        // ── 13 · Les deux archivistes
        ['p2-c13-01', '  ######|### .  #|#      #|########', '|   @ $|      &', 'xul', 12.3], // 1 carton · 1 poussée
        ['p2-c13-02', '#######|#     #|#.    #|##    #| ######', '||   @$&', 'ux3l', 17], // 1 carton · 3 poussées
        ['p2-c13-03', ' #######|##     #|#    . #|#    ###|######', '|   @|  $|   &', 'x2lu3r', 17.4], // 1 carton · 3 poussées
        ['p2-c13-04', '########|# .#   #|##    ##|#      #|## # ###| #####', '||   @ $||    &', 'd3rx3urdl2dxlrxuru2ldlu', 25.8], // 1 carton · 6 poussées
        ['p2-c13-05', '####|#  ##|# # ####|#   ## ##|#       #|### # .##|  ######', '|||  $@|    &', 'ux3lurd4ruxdld3rxd', 25.9], // 1 carton · 6 poussées
        ['p2-c13-06', '#######|# # #.#|#   # ##|#      #|#   # ##|##  ###| ####', '||  $&|     @', 'xux4lurd3rdxdld2rx2u', 26.7], // 1 carton · 6 poussées
        ['p2-c13-07', '#########|#  .    #|###   ###|#   #   #|#     # #|#    #  #|#   .   #|#########', '||    &|      $||   @|  $', '4u3rxl4d3rur2ulr3d3l2ur2ux2ldl3d2ld2r', 33.6], // 2 cartons · 7 poussées
        ['p2-c13-08', '######|# ## #|###  ####|# #  ## #|# .  #  #|#.      #|#########', '||   @| & $|    $', 'x2d4rxr2d3ux3lu2r2uldrdl', 33.7], // 2 cartons · 6 poussées
        ['p2-c13-09', '##### ####|#   ###  #|#     #  #|##     # #| #  . #  #| ##  .   #| #    # ##| ##  .# #|  #######', '|        &|    @||   $|       $|     $', '3drd3u3ldrx4d2l', 34.8], // 3 cartons · 4 poussées
        ['p2-c13-10', '########|#    # ##|#      .#|##  # # #|#  #  # #|#    #  #|# #.    #|#########', '|||  $    $||       &|      @', '2l2ur2u3l2dld2rl3u3r2dldx2u3d3l', 36.2], // 2 cartons · 7 poussées
        ['p2-c13-11', '##########|# #  ##  #|#  #     #|#     #  #|##    # .#|#    ## ##|# ## ##. #|##########', '||      &$|   $ @', 'xruxd3lu2rdrulu2rx4d4ur2d', 43.2], // 2 cartons · 12 poussées
        ['p2-c13-12', ' #########|##     # #|#.      .#|#     ## #|# #    # #|# #   .  #|#  #     #|# #   # ##|#########', '|      @||   $|        $| $|| &', 'x4u3rur2dldrd2rur2u', 44.5], // 3 cartons · 10 poussées
        ['p2-c13-13', '#########|#   # ..#|#    #  #|#       #|# ###  ##|### ##  #|     ####', '||   $|  $|      @|       &', '3ulxl2u2lulu2l2d4rdr2urxr2d2lululdld4rdr2u', 44.7], // 2 cartons · 15 poussées
        ['p2-c13-14', '#########|# #    .#|#      .#|###     #|#    # ##|##  # ##| #     #| #######', '|    @|   $|     $| &', 'd2r2dx2ru2r2u2ldlxu2ldlux2rdrur2lu2r', 49.4], // 2 cartons · 10 poussées
        ['p2-c13-15', '   ######|   # .. #|####    #|# #  # ##|#      #|###    ##|  #  #  #|  #######', '||    $|    &|   $  @', 'xldlxd2ldlux3rdr3ulul2dld2rdru2l2u3ruld2l2d2r2u', 50.2], // 2 cartons · 16 poussées
        ['p2-c13-16', '   ######|   #    #|#### ## ##|#. .     #|## ## ####|# #   ###|###.    #|  #######', '|    &||    $|     $|    $|       @', 'x3r2d3lx2l2u2d2lurd2rx2l2r2u3r2d2l2dlx2lr3ul', 51], // 3 cartons · 10 poussées
        ['p2-c13-17', '#########|# ##    #|#    ####|#    ## #|#       #|#   #   #|# .   . #|#########', '||  $|    $  @|       &', 'x4l2uruxd4l2urd3lu2rlxdl4d2r2u2luldururdl3d2r2ulul2du2l2d4r2u3ld', 51.9], // 2 cartons · 15 poussées
        ['p2-c13-18', '#######|#     #|### .##|#    #|#  #.###|#    # #|###   .#|#   ####|#####', '||   $|  @$|||   $| &', 'x2rur4uxrlx2d3uldr2dxruxu2d2u2l2drdrudr', 56.4], // 3 cartons · 12 poussées
        ['p2-c13-19', '   ######|#### #  #|# #   #.#|# #    .#|#.      #|#### # ##|   #  ##|   ####', '|||    $$| &$||     @', 'l2urx2r2uruxlurdxdrdrdru2lu2ld3r2ld2l', 57.6], // 3 cartons · 13 poussées
        ['p2-c13-20', '#########|#  #  # #|##..    #|#  .# # #|###   # #|#  ##   #|#       #|#########', '||    &|     $|    $|     @$', 'x2lux2u3d2r4u4ld2lxdr2drxru5r4d2l3u3d2ruldl2ud2r3u4l4r3d2l2u2d2r3u3l', 61.9], // 3 cartons · 18 poussées
        // ── 14 · Trappes et parquet ciré
        ['p2-c14-01', '  ######|### #~ ##|#    ~  #|# .  ~ O#|#    ~  #|#########', '||   @  $|      $', 'd3rl2urdrd4l', 13.9], // 2 cartons · 5 poussées
        ['p2-c14-02', '######|#  ~ ##|#  ~  #|##  O.#| ######', '| @|  $ $', '3rdu3ldru2rdldr', 14.3], // 2 cartons · 4 poussées
        ['p2-c14-03', '  #####|### ~ ###|#   ~   #|#    O .#|#~~     #|#########', '||  $|  @   $', 'lu2ru2r2dr', 18.3], // 2 cartons · 4 poussées
        ['p2-c14-04', '######|#. O #|# ~~ ##|##    #|#~  # #|##  . #| ######', '|  $||   @|   $|   $', 'l2dr4ul', 18.3], // 3 cartons · 4 poussées
        ['p2-c14-05', '#########|#   #  .#|#   #   #|#~~  ~O~#|#  ~##  #|# #~   .#|#########', '||   $||      $| @  $', 'u2rd3r2u4l2urdld4rdr2u', 26.9], // 3 cartons · 10 poussées
        ['p2-c14-06', '#######|#   # ###|##      #|# ~    ##|#.O  #  #|##~~~~~##| #######', '||     $| @|    $', '2r2drud2r3u3luld3rdluldrd2l', 28.3], // 2 cartons · 9 poussées
        ['p2-c14-07', '########|#  #~  #|#   ~  #|#  #~ ##|#O  ~ ##|#.#.~  #|########', '|  @| $$||  $', 'l2durdld2rd2r2ul2u2rdluld2lul3d4rdl', 37.2], // 3 cartons · 15 poussées
        ['p2-c14-08', '##########|# ~ ~~ . #|#~  ~# ~ #|### # O  #|####     #|#~#~~  O.#|#   #~  .#|##########', '| @|  $     $||       $|      $|      $', '7r3duld2ldrld2r3u', 39.9], // 5 cartons · 10 poussées
        ['p2-c14-09', '#########|#  # .. #|#       #|# #  O ~#|#   ~ #~#|# ~~~ O##|########', '|       @|   $$| $|   $', '3ldldr2d2lur2l2u4rdrud2l2dr3u', 44.7], // 4 cartons · 14 poussées
        ['p2-c14-10', '  ########|###. #~ ~#|#  ~     #|# .   #  #|#    OO ~#|#  ~~~~~##|#  ~##   #|##########', '|    @|      $|       $|       $||  $', 'd2ru2rd3l3r2dluru2lr3d3l2ul2urdl3d3rur2u2ld2l2urdrdldlu', 45.2], // 4 cartons · 15 poussées
        ['p2-c14-11', '   ########|####  ~ ~ #|# .   ~   #|#~~## ~   #|#~ # #   ##|#~  O   ###|#~##  #  O#|#~   O # ~#|#      .  #|###########', '|         @||         $|||    $   $|  $|     $', 'dl2dl2dr2d4l3u3l2d2r2l2u6rdr2d4l2ud3l2u5rldl2d4r2ul3uru5l2rdr2dldld2ld4r', 46.4], // 5 cartons · 22 poussées
        ['p2-c14-12', '   ######|   # ~  ##|   ##~ .~#|   #   OO#|####  # ~#|# # ~~  ##|# .    . #|##########', '|      @||      $|    $$|      $|      $', 'dldr2l2drudrld2lur2uru2r3d2l2url2d2r2u', 46.5], // 5 cartons · 10 poussées
        ['p2-c14-13', '########|#   O~ ##|### ~  ~#|## .  ~ #|# # # ~##|# ..  ~ #|#    O~ #|#########', '||     $$|     $|     $| $  @', '2r2ulu2dululd2rdrd3l2r2u2ldu4ru2lru3ld', 50.2], // 5 cartons · 13 poussées
        ['p2-c14-14', ' ##### ###| # ~ ### #|##   . ###|#     ####|# ~~~ ~# #|#~  ~  ..#|## ###   #|#     OO~#|##########', '||   $|||  $$|      $@|  $', 'ul2d4l2u5rlu5lururdur2d2ld4r', 51.4], // 5 cartons · 14 poussées
        ['p2-c14-15', ' #######|##O  O #|#.  #  ##|#~~     #|# ~ #  ##|# ~  ~#~#|#.~ #~# #|#  . ~  #|#########', '|   $|  $$ $|     $|||   @', 'u2rurulud2l2r2u2lduldu3r2d2lul2dlu4drl2u2rdl', 51.8], // 5 cartons · 12 poussées
        ['p2-c14-16', '   #######|   #  # ~##|##### O   #|#~   . # ~#|#.~  O   ~#|# ~#   ~ ~#|#~### #~ ~#|##~# ~#O ~#| #    ~####| #######', '|||  $   @|      $|    $   $|        $', 'd3rdlr2dl2uru3l2r2dluru2lu2ld3lurd2ru2rd4lu2r', 52.2], // 5 cartons · 16 poussées
        ['p2-c14-17', '#########|#O   ~~~#|#  ~   ~#|# O  ####|### ~~~ #|#    ~..#|# ## ~  #|#########', '|    $|||   $|   $$|       @', '2u3l2urul3dr2dlulr2ulur3dl2ur2u2ldrur3dld3ru2l3u2rdlul3dldr', 52.4], // 4 cartons · 18 poussées
        ['p2-c14-18', '  #########|###~  .   #|#~ # .#   #|#~ #  #  O#|#~~~  #.O##|#~~~  ##  #|##~   ~   #| #    ~   #| ##########', '|||        $|||   $   $$$|   @', '2ulu2rdr3ulur6d3r4u3dld2l4u3d3r3ul2u2rdlul2d', 53.5], // 5 cartons · 18 poussées
        ['p2-c14-19', '##########|#  .  #  #|#     ~ O#|# # # ~  #|#~~   ~  #|#..  ~~ ##|#  O ####|######', '|     $|    $| @     $|     $ $', '2d5ru3l2r2ulrd2rl2drurulu2l2drd3l3u2l2d', 53.8], // 5 cartons · 15 poussées
        ['p2-c14-20', '##########|# ~~ # ~~#|#  O    .#|#~~ ~#~  #|#~    ##.#|#~  ~    #|#~  # O# #|#   ####.#|#####  ###', '|      $| @||    $|  $    $|   $', '4dr3ulur3d2r2ulu4r3l3d3r5l2dr2ulur2u3rd2r3d3ul2ur2du4ldl2dr2ulu4r', 61.5], // 5 cartons · 21 poussées
        // ── 15 · Clés et monte-charge
        ['p2-c15-01', ' ########|## #  T ####|#. 1    #  #|#  #    #T #|#  #    #  #|############', '||  $      @|          1', 'rdld3l', 4.2], // 1 carton · 1 poussée
        ['p2-c15-02', '###########|#. # T # T##|#  1   #   #|#  #   #   #|############', '||  $|        @ 1', '2ru2lurd4ldlu', 6], // 1 carton · 2 poussées
        ['p2-c15-03', '############|# .  1  #T #|#    #  #  #|##   #T #  #| ###########', '|      $|          1|          @', 'uluru4l', 9.6], // 1 carton · 4 poussées
        ['p2-c15-04', '    ########| #### #    #|##  1  # ###|# # #   .  #|#   #  #   #|# T ## #.T #|############', '||||     @1 $$', 'r2u3l3dludru2ldrululd2rdlu2r2u2rd2r', 23.9], // 2 cartons · 5 poussées
        ['p2-c15-05', '    ######|#####. . #|# T #   ####|#   #   #  #|#   1   #T #|## ###  #  #| ### #######', '|      $|||  $       @|         1', 'dlrul2d5rdrul2urul3dr2u', 24.3], // 2 cartons · 9 poussées
        ['p2-c15-06', '  #########|### # .#  #|#   1  #  #|#  ##T  .T#|#   #  #  #|#  ##  ####|########', '|| @|  $     $||  1', '3dr2ulu4rdluru2dl2uld', 25.6], // 2 cartons · 8 poussées
        ['p2-c15-07', '##########|#   # .# ##|#  ##  #  #|#T # # #T #|#  1  .#  #|#  #   # ##|##########', '||         @|         1|  $ $', 'dul2dru3rdr3u2d5lur2dlurduldr2uld4r', 26.4], // 2 cartons · 11 poussées
        ['p2-c15-08', ' ###########| #T#   #   #|## #.  # # #|#. 1   #   #|#  #  ##  T#|#  #   ### #|## #   # ###| #######', '||        1||  $     @|     $', '2ud2r2dl2drulu3rdrurul2dl2d2ruldl2uru3l', 27.5], // 2 cartons · 12 poussées
        ['p2-c15-09', '   #### ###|   #  ###.#|####  #   #|#     #   #|#  #  #  T#|#T 1  #   #|## #  #  .#| ##########', '|||  1 $|    @|        $', 'r2uld2l2rdrd2lr2u2ldl2d2l2urdldrur2u3r2d2luldl2ulurdru', 28.4], // 2 cartons · 11 poussées
        ['p2-c15-10', '   ########|#### #  # ##|#    #  #  #|#    1     #|## . # T#  #|#    # .#T##|###########', '|||         $|   @$|    1', 'drulu3r2drur2ul2du5luld', 29.4], // 2 cartons · 11 poussées
        ['p2-c15-11', '############|#  1T #. . #|#  #  #    #|## ## #  #.#|#  ####    #|#### # T   #|#  # ##    #|####  ######', '|        $|        $$|| @1', 'r3u2r2ul2ur2dldrd2r3u2l2drdru2lulu', 33], // 3 cartons · 9 poussées
        ['p2-c15-12', '  ##########| ## # .    #|##  # #    #|# # #  #  T#|#   1  #  .#|#   # T#   #|##  #    ###| #########', '|          @|         1||         $|     $', 'dlrdlud3rur3uru3ldr2d2ru3ld2lu4rurd', 34.9], // 2 cartons · 15 poussées
        ['p2-c15-13', '    #######| ####  #  ##|##. 1   #  #|#   # .#   #|#   #  #   #|# T #  # T #|##  #  #####| #######', '|     @|      1|||   $ $', 'dr4dl2ur2u3l2d2ldruldr3ulu3rur3dluru3l2r4dr2u', 35.1], // 2 cartons · 17 poussées
        ['p2-c15-14', '####   #####|#  #####T  #|#. #   #   #|#  1   #   #|#  # . #   #|#  #     # #|#  # T # 2 #|############', '|          @|        1||        2|  $     $', 'd2l2d2r2d2l4u3d3ldrul2uru3ldlu3dr2ulu3rurd', 35.2], // 2 cartons · 17 poussées
        ['p2-c15-15', '#######|# #  .#|#2#   #####|# 1T  #.  #|# #   # T #|###   ##  #|  #  .#   #|  #########', '||| @| 1  $|   $$|        2', 'du2ru2ld2r3d2l2urdr3u3d2ldr4uldr2ul', 36.9], // 3 cartons · 9 poussées
        ['p2-c15-16', '########|#T1   .#|# #    #|# #    ####|# # # .#  #|# ##  ##.T#|###    #2##|  ##   ###|   #####', '|     $| @    2|     $||     $  1', 'uld2rd3ru4lr2d2r2dur2u2dldl2dr3ur2u2ldrurd', 40.4], // 3 cartons · 13 poussées
        ['p2-c15-17', '  #######|  #   # ####|###     #  #|#  #    # T#|#T #   ##  #|#. 1. ### ##|#  #   ## #|###########', '|||         @|  $      1|  $', 'd2urd3rdr2ud4lul2drurdlurd3rdrul3u2rdlul2du2rdld3l3r2uld', 42], // 2 cartons · 18 poussées
        ['p2-c15-18', ' ###########| # #   #   #|## #   #T  #|#  #   # # #|# .1  T#   #|#. ##  ##  #|#  ##  #####|########', '|  1|||  $ $|| @', '3ur2u3d2ru2r2d2r3u2ldlu4l2drulu3r2u2rdluld2r2d2r3u2ldlu3luld3r2u2rdluldrd2l', 44.1], // 2 cartons · 18 poussées
        ['p2-c15-19', '###########|#   #   .T#|##  #  #  #|##  1 .#  #|#   #T #  #|#   #  ## #|###########', '||     $|     1   $||     @', 'r2ulr2uldrd3luldr2d2lurdrulu3rdlur2ulur3dl3dr2uluru3luldr2d2lurdrulu3r2u2r', 44.2], // 2 cartons · 25 poussées
        ['p2-c15-20', '###########|# #  2 #  #|#    ### ##|# # T###  #|# #.   # T#|#.1   ##  #|###      ##|  #.   ###|  ######', '|| 1 $|   $| @   2||     $', '2u3d4rd3rurul3d2l3url3d3r2dluru2lrd3rd2lu4rur2ul2d', 46.5], // 3 cartons · 13 poussées
        // ── 16 · Sens uniques et cartons cotés
        ['p2-c16-01', ' ######|##    #|# a < #|##  b##| #####', '||   A @|   B', 'u3l2drl2u3rd2l', 8], // 2 cartons · 2 poussées
        ['p2-c16-02', '######|#   b##|# a   #|#   > #|#     #|#######', '||   @B|   A', 'l2d3r2u2lu2l2drulu2rdl2dru2ru2l', 18.7], // 2 cartons · 7 poussées
        ['p2-c16-03', '#########|#      a#|#^   b  #|#       #|#   #   #|#########', '|     @|   B|  A', '3ld2rdldl2udl2u5r', 25.8], // 2 cartons · 9 poussées
        ['p2-c16-04', '#########|#       #|##v   #^#|#    a  #|#  #   b#|# #   ###|#######', '|       @|   B A', '2ldu2ldr2d2ruldlur2u3l2d2rl2urdrdu2ldrd2r', 39.2], // 2 cartons · 11 poussées
        ['p2-c16-05', '#######|#<  < ###|#c    <b#|# #  #  #|#       #|#      a#|#########', '||   C|    B||  @ A', '2ru2ruru3ldu2lr2d3rdr2ud3ld2r', 39.8], // 3 cartons · 11 poussées
        ['p2-c16-06', '########|#  a   #|#   <v###|#  >    #|##  b   #| #   ####| #####', '|      @||    A B', 'l3d2ruld4l3u3r2drd2ld2l2u2r2d2lurdru2l3u3r2drd3ldl3ud2rd2l2uru2r2dld2l2ulur2d4rdl', 45.4], // 2 cartons · 18 poussées
        ['p2-c16-07', '######|#bd a####|# ^# ## ##|#    ##  ##|#  #  # # #|#   cv# # #|#    ^## v#|#  >     ##|##########', '|   A| B  @|  D|||  C', '3d3ld2rululur2ur2l2dr2dl3u3d3r2ulr2d2l2u4d2rulul3u', 45.6], // 4 cartons · 13 poussées
        ['p2-c16-08', '#########|# c  #> #|#   #  ^#|#   a   #|#^  ##b #|#   ## ^#|#       #|#########', '||   B||  A    @|  C', 'u5l2urdld3rurd3l3d2lur2ulur4dr2u2d4r3u4ldlul2u2rdu2l2drudr', 51], // 3 cartons · 16 poussées
        ['p2-c16-09', '#######|# ##  ###|# ^#^   #|#ca<  #b#|#  >    #|#    #  #|###    ##|  ######', '|     @|      C||  B|      A', '3d2r2ulr2d2lul2ur2d4ldrd2r2uru2r2d2lu3l2d2ruru3ld4r2l2d2ruru2lr2d2l2uru2l', 52.1], // 3 cartons · 20 poussées
        ['p2-c16-10', '#########|#     # ##|##  ^    #|#   b    #|#>  v#  <#|#  #  #  #|#    ac  #|##########', '||      C|     B|  @|  A', 'dld2rl3u2r2drd2r4uld2l2urdu2ldl2dru3rur3drdl4u2lu2ldldrdl2d2r', 54.1], // 3 cartons · 17 poussées
        ['p2-c16-11', '#########|#   >  a#|##    < #|#     v #|#     b##|# #  # #|#c<   ##|#######', '|||   CB|     A|      @', 'ul2u2l3d2ururd2l2dr2udrl2dl4urdru2lu3rl3dl2d2l', 54.2], // 3 cartons · 15 poussées
        ['p2-c16-12', '##########|#  a^  ^ #|#       ##|#v #    ^#|#  #c    #|#    # b #|# ## # # #|##########', '|     @|  C  B|    A', '2du2lu2ld3r2l3d2r2ud2rurd2ulul2du2lrd2rdl2u2lu2l3dr2ulur', 55.9], // 3 cartons · 16 poussées
        ['p2-c16-13', ' ######|## >  #|#     ###|## ^    #| #    b #|####c  <#|# #  > a#|#########', '||   CA||     @|     B', '3uldr2d3l2u2rd2urd3l2d3rl2urdr2d2u2l2drld2ru2l2urdl2d2rul', 57.4], // 3 cartons · 15 poussées
        ['p2-c16-14', '########|# c a< ##|#>      #|###^b   #|  #     #|  ##  ###|   ####', '||   BC||     A|    @', 'ur2uru2l2d2u2ld2rdr2dl3ud2ruld2rdlu2l2dr2ur2u2l2d2uldrd2ruldludr2dlu', 58.3], // 3 cartons · 19 poussées
        ['p2-c16-15', '  #####|  # > #|###   ####|#va    # ##|#  c    b #|# > ###< ##|#    d< ##|#########', '||    CD||  A   B@', 'lu2ld3rlu3l2u2r2d2lur2dl2d2l2urld2rurul3rd2lul2d4u2r2drdlu2ld2l2d3rl3u2rdl', 59.1], // 4 cartons · 20 poussées
        ['p2-c16-16', '##########|#v #c    #|# ##    ^#|# db  #  #|#      a #|# v   #  #|#    ##v #|###<   ###|  ######', '||    B CA|     D|||  @', 'r2u4rur2ul2d2u2l2d2u2rdlrdr2dlu3ldluruld5r3ul2d2u3ldu2rdldlu', 62.6], // 4 cartons · 14 poussées
        ['p2-c16-17', '##########|# a  b   #|# ##    ##|# ###    #|#     # ##|#   # v> #|#   #^   #|#<  c    #|##########', '||||   A|  B|        @|      C', 'd3l6u4l4dru2r2l2dru2d3rl5ulu3l3d3rl3d2r4ur2u3l3r2dlu2d2l3d3ru2rd3l', 64.1], // 3 cartons · 23 poussées
        ['p2-c16-18', '  #######| ## >   #| #     ##|###b#  ##|#     > #|#  a  c #|# <     #|#########', '||   @ A|     C||     B', '4d3ru2ldlurul3u3rdl2d2l2urlu2r2du2l4d3ruldlul3u2r2d2rd3lr3u2l2drl2u2r2dldrd4l2urdru2rdl', 64.9], // 3 cartons · 22 poussées
        ['p2-c16-19', ' ######|##    ##|#    . #|# av b #|#    v##|####  #|   ####', '||   B|    $A|  @', '3u2rdluldr2drud3l2urdldr3u3rd2luld4rdl2dl2urulu2ldl2d2r2l2urdldr3u2rdluld2rdr2dl2ur2u2ldr3l2d2r2l2u3rdr2dl2ud3l2uru3rdu2ldr', 66.7], // 3 cartons · 24 poussées
        ['p2-c16-20', '   ########|####      #|#b   #  ###|#    >c# ^#|# a  ##   #|#         #|###  << < #|# d  #  # #|###########', '||      C||   DA  @|     B', 'd3lululd2r2dl2u2ldrur2drdl3ul2u2r3d2u2ldluru2ru2rdu2l4d3rd3ldl2urul', 67.1], // 4 cartons · 22 poussées
        // ── 17 · Dalles et deux archivistes
        ['p2-c17-01', '######|# .# ##|#  #  #|#_ =  #|#######', '| @| $$ &', 'dxd2lu', 13], // 2 cartons · 2 poussées
        ['p2-c17-02', '#######|#. #_ ##|#  =   #|#  #   #|########', '|     &| $   @', 'luxd3ldlu', 13.2], // 1 carton · 1 poussée
        ['p2-c17-03', ' #######|##  =  #|#_  #  #|#   # .#|### ####|  ###', '|  &@|      $', 'd2lx4rd', 13.7], // 1 carton · 1 poussée
        ['p2-c17-04', ' ########|##  #   #|#   ##  #|#  .  #=##|#  _ .   #|##      .#| ##   # ##|  #######', '|| $    &| @|      $$|     $', 'd2rxr2d2lrdru2lu3l2d2rurul3dru', 44.8], // 4 cartons · 7 poussées
        ['p2-c17-05', '######|#    ####|#=##### ##|# _   . .#|#.       #|##  #    #| #########', '|  &|| $ $|    $   @|        $', 'u5l2dxl2d6r4ld2rdru', 44.9], // 4 cartons · 11 poussées
        ['p2-c17-06', '#########|#  =    #|####  # #|# #_  ###|#. #    #|#  .  # #|# .     #|#########', '| &     @|     $||| $$|       $', '3l2dlx3r3d2rxr2ur2duxluldr2d4lurd3r2uldrd2l', 45.2], // 4 cartons · 9 poussées
        ['p2-c17-07', '########|#      ####|# #  ##.  #|##      ..#| ###  ### #|   #=###  #|   #  ## _#|   ########', '||        $|     $@|    $||     &', '3ruldr3dxl3u4r5l2urdld4r', 45.6], // 3 cartons · 12 poussées
        ['p2-c17-08', '########|#.  ## #|#    = #|#    # #|#    # #|# #  # #|#._  # #|########', '||  $ $|  @|||      &', 'dl2drx4u2ld2lud2rulul2drdlul2d', 45.7], // 2 cartons · 9 poussées
        ['p2-c17-09', ' #########|## ##. # #|#  .# _  #|##  #   .#|#   = #  #|#####   ##|   #     #|   #######', '|| &$|  $    $|     @', 'd2r2uruld2ld4lxrdrd2rux3rx2urdld2r2d2l3u', 48.9], // 3 cartons · 13 poussées
        ['p2-c17-10', '###  #####|# ####  _#|#   #    #|#   =.#  #|##  #    #| ## ##   #|  ## # . #|   ## .###|    ####', '||     $ $&|   $||       $|        @', 'xulx5ux2dr2dlr2ul2dul2d2ulu2lu2ld3r', 49.4], // 4 cartons · 11 poussées
        ['p2-c17-11', '#########|#    #  #|# # ##  ##|#    =  .#|##   ### #|#.   #   #|##_  #  ##| ########', '|  &||  $    $|||       @', 'xl2drl2u2r2dl3dxur2u4l2d2l2urdu4r3l2d2l', 49.8], // 2 cartons · 14 poussées
        ['p2-c17-12', '##########|#  # # #.#|##   = ..#|#    #   #|###  #   #|  ####_ ##|     # ##|     ###', '|      &|   $|  $@    $|      $', 'x2dr2dl2u2dxl2ru2r2d2r2ud2lur3ld2lu4r', 50.2], // 4 cartons · 11 poussées
        ['p2-c17-13', '#########|#    =. #|# #  #  ##|##  _##  ##|#    #  . #|#    #.   #|#   ##  # #|###########', '||       $||   $   $||  @      &', 'x2ululdlx2urdrul3u4r2dr2dlr2ul2u4lxr3u3ldl2dr2udx2r', 50.6], // 3 cartons · 11 poussées
        ['p2-c17-14', '#####|#   ######|#  _# ## #|#   #    #|##  =    #|## ####  #|#   # #  #|#.  #   .#|## ##  . #| #########', '| @|||     $|| $$     &||      $', 'd2rx2u4lxdl2dxl3uxur2u2ldrurduxl3d5rur3dld2ldrur3u5l2drdl', 51.4], // 4 cartons · 17 poussées
        ['p2-c17-15', '#########|# # #   #|#   #.  #|#  _#  .#|#   =   #|### ##  #|  # ##  #|  #######', '||||   &  $|      $@', 'xuxu4l4r2dl2u2lxuxluxldld5rurul3dru', 51.5], // 2 cartons · 14 poussées
        ['p2-c17-16', ' ##########| #   #    #|##   #_#  #|#    =    #|#    ####.#|#. #.# #  #|#  ### ####|####', '|        @|         $|    $ $|   &', '2ldx2urd2rxuxux3r2d5ldululdrdluld', 54.1], // 3 cartons · 13 poussées
        ['p2-c17-17', '#######|#   #.#|# _ # ###|#   = . #|#   # # #|# # # ###|#######', '||   &|   $ $ @', 'xl2drulux4l2rdxurd2l2dru2rl2uldx2ud2ld2lu4r', 55.5], // 2 cartons · 15 poussées
        ['p2-c17-18', ' #########|## #  #  #|#  #  =  #|#  . .#  #|#    ##_ #|#  #   ###|##### ##|    ###', '||  &    $|    $   @', '2uldr2dlx2d2rur2uld3ruxudxrd3ld2l2r2uldrdld3l2urd2r3l2drulur', 55.5], // 2 cartons · 16 poussées
        ['p2-c17-19', '  ######|###    ###|#  #=##  #|#    . # #|## .    .#|#   ## ###|##  # _#| #######', '|      &||   $$|  $ $| @', '2ru3r2dx2l2dl2dx2u2lu2lxud2lxd2uxr2u2rd3r5l2dru', 63.6], // 4 cartons · 14 poussées
        ['p2-c17-20', '#########|#  # #  #|#  =    #|#  #    #|## #.  ##|#  # .##|#_ #   ##|#  #    #|#########', '|    $||  $|  @|  $  &', 'dldx3u3luxur2u2dldxld4r2lxdxl3dldxr4ulu3rd3r2uldrdld2l2ur2du2r2uldrd2luld', 65], // 3 cartons · 22 poussées
        // ── 18 · Grand mélange : chariot, carton lourd et trappes
        ['p2-c18-01', '########|#      #|#  O . #|#    ###|######', '|  $|    H|    @', '2luDlu3r', 12.2, {pulls: 2}], // 2 cartons · 3 poussées (dont 1 tirage)
        ['p2-c18-02', ' #######|## O   #|#      #|#   .  #|###  ###|  ####', '||  $@|  H', 'Rdlu2ld2r', 12.3, {pulls: 2}], // 2 cartons · 4 poussées (dont 1 tirage)
        ['p2-c18-03', '#######|#     ###|# .     #|###   O #|  #######', '|   @ $|      H', 'd2rDl2urdld3ru4l', 16.4, {pulls: 2}], // 2 cartons · 7 poussées (dont 1 tirage)
        ['p2-c18-04', '#########|# #     #|#..   # #|#O  ### #|# #   O##|#.    ##|#     #|#######', '|   $|    H||   @ $|  $$', '2uDdr2dluldl3u2rduDrdld2l4u2rd2u2rd2ld2l3d2ruldl3u2rdrd2l', 60.4, {pulls: 3}], // 5 cartons · 18 poussées (dont 2 tirages)
        ['p2-c18-05', '#########|#   #  .#|#     #.#|# #  ## #|#      O#|##  #   #| #  # O##| #######', '|||   $|  H  $|  @|   $', 'r2ud3r2l2ulu2l3drdrudUl2drulu4rdr3u2d3l2ul2d2l2urur2du2l2d5rdr2u', 61.5, {pulls: 2}], // 4 cartons · 26 poussées (dont 1 tirage)
        ['p2-c18-06', ' #####|## # ###|# O    #|##.#   #|#  #   #|##.   ##| # .O  #| #######', '||   @ $|    $|    $|  H $', '2r3dlruRuluL4d2lud2r3u2ru3lrd2rdluldr2d3l2u2d3r2uldl2rdl', 62.4, {pulls: 2}], // 5 cartons · 17 poussées (dont 2 tirages)
        ['p2-c18-07', '##########|# ##     #|#     ## #|#     #  #|#   .  O.#|##  #   ##|# .O #   #|##   #  ##| ########', '||   $ H| $      H|||       $|       @', '3u2lu3lRr2ur2dldrd2ru2lu2ld2l2ur3d3u2rdrdl3ur2dld3r2lu3ldr', 63.2, {pulls: 1}], // 5 cartons · 20 poussées (dont 1 tirage)
        ['p2-c18-08', '###########|#  O##  # #|#       # #|##        #|# ##      #|#  ##    ##|#O  .  #  #|##. O     #| ## #  #  #|  #########', '||      H|         $| H|  $    @|  $', '2ur2Ld2ru2lr2ul2dul4d2lR2rd4lu2rd2r2uldrd3lu2ru2rulul2drdl', 63.5, {pulls: 3}], // 5 cartons · 22 poussées (dont 3 tirages)
        ['p2-c18-09', '##########|# #.   #.#|#  O   # #|####.    #|#        #|# # ##   #|####  O ##| # ##    #| #########', '|| $   $|     H$|   @||       H', 'r3u2r2du4l3Rrdr2dlulu2rdr2ud4lud2rululd', 64.5, {pulls: 3}], // 5 cartons · 16 poussées (dont 3 tirages)
        ['p2-c18-10', '#########|#  #    ##|#        #|#  ####  #|# .   # O#|##      ##|###  #   #|# . O.   #|##########', '||  @||   $$|    H  $|       $', '3d2rDlulu2r2d2uL3d3r2ululrdr2d2ruld3lulul3u5r4drd5l4r2uldrdl2ulu2l', 68.6, {pulls: 2}], // 5 cartons · 20 poussées (dont 2 tirages)
        ['p2-c18-11', '  #######|  #     #|###  .# #|#  ## .###|#  ##    #|##  #  O##|#     O #|#.      #|#########', '|     $|       @|||  $| $|   $  H', 'u2ld2lurdrD3d3ldrulRd2lu4rdlu2lDlu3rd2l3ru2rd3lu2r2uldr2d2lurdr3u', 70.5, {pulls: 3}], // 5 cartons · 25 poussées (dont 3 tirages)
        ['p2-c18-12', '#########|# # #.. ###|#         #|#.#### O  #|#  # # #  #|#O     ## #|#  #    # #|#### #    #|   ########', '|||| $      @|   $  H|       $|      $', '2u7l3d3rd2r3u2d4l2rd2rU4lul2u4ru2rdl3d4ldl2ud5r3u2r2dr3d3l5urul5dLur3u2r2dr3d3l5u', 72.2, {pulls: 2}], // 5 cartons · 26 poussées (dont 2 tirages)
        ['p2-c18-13', '########|# .##O #|#  #   #|#     O#|##     #|#  . #.#|# #  # #|########', '|      $|      @| $ $|  H|   $', 'ldlRuldld2ru3l2R3dlul2u4rdu5l2urdld2rl2dru2r2uldldl2ud3rdluld', 73.4, {pulls: 3}], // 5 cartons · 23 poussées (dont 3 tirages)
        ['p2-c18-14', '##########|#   #.  .#|#  .    O#|#    # ###|##     # #|# O#   # #|#  #     #|#   #  ###|########', '||||  $|     H  $|  $ $|     @', 'ur2u2ldUu2l2dl2dr4ulu4rl2d2r2ulu2rdl4d2lud2r2uldldrdrul2ur2u2ldldr2d2r3u2d2lurdru2l2uru2rd3l2d2r2urul', 76.2, {pulls: 1}], // 5 cartons · 29 poussées (dont 1 tirage)
        ['p2-c18-15', '##########|# #      #|#       .#|#   ##   #|# #   .###|# #   O .#|#   O    #|##########', '|     H|   $H|||   @   $|       $', '3u3r3lDlu3r2l3d2rdrL2uru2r2u2l4dU3ul3rd3lr2dl2dr3u2drl2ur2u2ld2rdld3l2u2rur2d', 79, {pulls: 3}], // 5 cartons · 27 poussées (dont 3 tirages)
        ['p2-c18-16', '###########|# # ##    #|# # #  #  #|#  O     ##|#   .  # ##|#  # .##  #|###      ##|# ## . O #|##########', '|        $@||  H  H| $||    $', '2lr2d2luDdl3dl3u2ldl2ud5ru2r2u2ldldld3lurd2rururu2r2d2ldlr2ul4d3uld2lu2rdr2dlurur2ul2d', 79.9, {pulls: 1}], // 5 cartons · 24 poussées (dont 1 tirage)
        ['p2-c18-17', '#######|# .   ###|#   # . #|#   ##.##|#       #|##  ## ##|##O  # ##|#    O  #|#########', '|   H|| $|   $@H||   $', 'l2d3ul2d2uR3dld4r3u2l2r2ulu2l3d2uldld4r3l2drulur3d3r4u4d2lul2u2r2l3u2rdrlu2l6d3r3u3l3u2rdrL', 80.3, {pulls: 2}], // 5 cartons · 25 poussées (dont 2 tirages)
        ['p2-c18-18', '########|#.  ## ##|#  .    #|#.O ##  #|#  #   O#|#       #|#  ## # #|#########', '||       @|      $$|    $|  H   $', '3d3lruRudR2u5l4rdr2dl2uru4lul2dlu4dr3uru3r3d4ldlur2ulur3dlu', 80.5, {pulls: 2}], // 5 cartons · 28 poussées (dont 2 tirages)
        ['p2-c18-19', ' ##########| # #   .  #|##  ##  . ##|#   O #O#  #|#  ## #.   #|#   #      #|#    #     #|## #  ##   #| ##   ## # #|  ##########', '|||  $|          $| @      $|       HH', '2u4r2d3rurduLd2ru2ldlud3r2dl2u2dlurur2ulu2l3dldr4u2rdr2d2lr2dlul3u3d2ruru2lr2d2l2u2rdlur3u3ldru2r3d2l2u2dr2dlu', 80.5, {pulls: 1}], // 5 cartons · 25 poussées (dont 1 tirage)
        ['p2-c18-20', '######|#.   ###|## #   ###|# .    O ##|# ## ##   #|# .     ###|#   #   ###|# O ##    #|###########', '|||      H||     H$@|  $   $', 'dlDr2u3l2u3l2drdul2u3r2dl4r2dluRu2ldrdr4u3l2u2l2dl3d2ru3rdr2uru3l2r2d3l3u3dld2l3ur2urL2dl3d2rur2ulr2u2l', 82.3, {pulls: 3}], // 5 cartons · 31 poussées (dont 3 tirages)
        // ── 19 · Grand mélange : sens uniques, clés et poussées comptées
        ['p2-c19-01', '########|# < .1 #|#    # #|#    # #|#    # #|########', '|      @|  $   1', 'du5ld2rdru', 9.3, {pushes: 6}], // 1 carton · 3 poussées
        ['p2-c19-02', '#########|#   #   #|#   1   #|#  ^#   #|#.  #####|#####', '|       1|       @|  $', 'ud6l2drudr2ulul2d', 10.6, {pushes: 7}], // 1 carton · 4 poussées
        ['p2-c19-03', '#########|#   #   #|##v #   #|#   1   #|# . #   #|#########', '| @|   1|      $', '2r2d2ru2rd4l2ul2d', 11.6, {pushes: 8}], // 1 carton · 5 poussées
        ['p2-c19-04', ' #######| #     ##|##   #  ##|#v# >1  v#|#   ##   #|# # ##  ##|###^ #.. #|  ########', '|   1|      $||| @    $', 'u2r3u3rdr2dldur2ulu2ldld3rur3d', 21, {pushes: 8}], // 2 cartons · 6 poussées
        ['p2-c19-05', ' #######|##> #  #|#^# #  ###|#        #|#1#^     #|#v## .  ##|#     .  #|##########', '||||    $  $|       1|       @', 'ul2u2l2d2u4rd2luldu4l3d4r', 27.4, {pushes: 9}], // 2 cartons · 7 poussées
        ['p2-c19-06', '#########|#   ## <#|#    1. #|#    ## #|#   ^####|# ^  ###|##.  # #| #######', '|      @|    $  1|||    $', 'dr3ldl3dr3u2l2ur4drdl4u2r', 29.3, {pushes: 13}], // 2 cartons · 11 poussées
        ['p2-c19-07', '  ######|  #. #v##|### v#  #|#^#  ##2#|#    1  #|# v  #  #|#   .#  #|#########', '||||      $@|      $|      21', '2dlr2u3lul2dul2dr2u4r2dluru3ldl3u', 29.6, {pushes: 15}], // 2 cartons · 13 poussées
        ['p2-c19-08', '#########|#. < 1  #|#  # # ##|#  v    #|# ^  #  #|#    . ##|########', '||  1|    $|      $|     @', '3l3udl2d2rur2u3d2ruru2lr2u4l2dl2d5r4u2l3dldr', 31.2, {pushes: 13}], // 2 cartons · 11 poussées
        ['p2-c19-09', '#######|#v <  ##|#      #|##v  #1#|#    ..#|# #  ###|######', '||    1$|| @ $', '2r2urdl2dru2r2u2ldu2r2d2l3u2ldrdrd2r2ululd2l2d3r2l2urdldr', 35.7, {pushes: 14}], // 2 cartons · 13 poussées
        ['p2-c19-10', ' #######|##  ##.##|#>      #|#       #|#  ^    #|## . 1 <#| ########', '||  $|   $ @|    1', 'dl2ululd2r3dl2ur2d2lulu2rlu2r2d2urdru3d2l', 38.1, {pushes: 12}], // 2 cartons · 11 poussées
        ['p2-c19-11', ' #########|## 12 .> #|#  # v ^ #|#   <    #|#    v # #|#.#      #|###     ##| #  # . #| ########', '|     $|        1|       $|      2|    $  @', 'l4u2r2d6lul2d2rd2rlulul2u3r2dr3d', 42.2, {pushes: 14}], // 3 cartons · 13 poussées
        ['p2-c19-12', '  ########|  #    v #|###     ##|#    >  ##|# 2#     #|##1#   > #| # .  >. #| #########', '|   1|     $|      $|      @||    2', 'dldl5ul3r2dulul4d2u3rd2lr2u2l2du2l3d3r2uldrdl2r', 42.8, {pushes: 15}], // 2 cartons · 14 poussées
        ['p2-c19-13', '  ########|###     ^#|#     #  #|##  <   ^#|#..  ###1#|# ^   #  #|#      .##|#########', '||   $$|     $||| 1  @', '3l6rur3uld4l3d4rur3ulu4l4du2l2d5rlulul2uldrdl2uru2rdluld2rd2luld', 43.4, {pushes: 18}], // 3 cartons · 17 poussées
        ['p2-c19-14', '  ###|  # ###|###<. #####|# 1  < <  #|#        .#|###    ##2#|  ##^     #|   #. <   #|   ########', '|||    1|     2$ @||       $|        $', 'u4ldrdru2drl2u2ru4ld2lurdrud5r3d4lu3rdr2u', 44.9, {pushes: 15}], // 3 cartons · 14 poussées
        ['p2-c19-15', ' #########|##  >    #|#   .#   #|#  < #   #|#    1   #|##   #.v^#|##v  #####|# .# # #|########', '||      $$|  $     1||   @', 'ur2ulu5r2d2ul2drd4l2u2l3durdr2ud2rur2ul3d2ld2ld', 45.4, {pushes: 16}], // 3 cartons · 16 poussées
        ['p2-c19-16', '   #######|  ## ##  #|  #      #|  #2##.  #|###  1 <.#|#    #   #|#^ . <  ##|#   ###^ #|##### ####', '||   2  @|       $||      $$|| 1', '3l3r3d3u2rdlr2dld3l2ul2u4rdrd2lu2r2dldl2u2d2l2ul2u4rur2d', 48.9, {pushes: 13}], // 3 cartons · 13 poussées
        ['p2-c19-17', '###  #####|# ## # < #|#  ###   #|#v 2   .###|#v## # .  #|#  #.#   ^#|# .< 1    #|#    #   ##|#  # #   #|##########', '|| @|      $||  1     $|    $  $2', '3dr2d2ru2rd2r2u2dlul2ur2ul2du4lul5d3ru3r2uldrd3l5r2ul2d5l', 54.6, {pushes: 13}], // 4 cartons · 13 poussées
        ['p2-c19-18', ' ##########| # #>#    #|##  ^#    #|# # <     #|#>   #1# ##|#  ... #  #|#  >    ###|#    .    #|# ##>    ##|##########', '|      @||        $||      $|      $1|  $', '2d3l2dr2d3rul3u3dldlurulu2l2dld2rlu2ru2r2ur2ul4dl2d2ru2lur3u3rd2lul3dl2d2ruldlur3u3ldl3d2ru', 67, {pushes: 24}], // 4 cartons · 24 poussées
        ['p2-c19-19', '  #########|  # # 2   #| ###^ ##  #|##     1  #|#    > # ##|# #v  . .##|# ##     .#|# ##^ <   #|###########', '|        @|        1|    $   $||    $2', '2d2l2dlr2u2ld2lu4r3d2l2u2rul2u3r4d2l2url2d2lulu3rl2u3r3d3u3l2dr3drd2ruldlul3ul2u3r4dldr3lul2u3r2l2u3r3d', 69.4, {pushes: 24}], // 3 cartons · 24 poussées
        ['p2-c19-20', ' #########|##>#  . <##|# <1. #   #|#  #      #|#  >      #|##v. # ## #| #     ####| #. ####| ####', '|||      $|    $   $|    1 $|  @', 'rur2u3d2rud2l3ur2u2r2dlrd2lul2du2r2d2l3u5rd4luldu3r2u3ldu3r2d2lulurd4l2dr3dru3r2u2ldu2r2d3lr2ur2u4l2dr2d2r3u', 74.1, {pushes: 24}], // 4 cartons · 24 poussées
        // ── 20 · Grand mélange : grand carton, dalles, deux archivistes, sans lumière
        ['p2-c20-01', '#########|#  ..#  #|# .  #  #|#    =  #|# _# #  #|#########', '||   []  &|  @$|    $', 'dxd3lx3uxudlu2l2dru', 24.5, {dark: 2}], // 3 cartons · 3 poussées
        ['p2-c20-02', '########|#  =...##|#  #_   #|#  #    #|#  #   ##|########', '|  &|     []|  $|      @', '2u2lxdl2dr2ulu2r', 29.8, {dark: 2}], // 2 cartons · 5 poussées
        ['p2-c20-03', ' #####|##   ###|# _  # #|#    # #|#  ..=.#|########', '||   @  &|   []|  $', 'lx2d2lu3ld4rxur2d', 31.6, {dark: 2}], // 2 cartons · 7 poussées
        ['p2-c20-04', '########|# . =  #|##. #.##|#   #  #|## _#  #|#   #  #|#   ####|#####', '|     @|   {|   } $|||  &', 'x2urudx2d2u2l2r2dr2dl2u', 33.3, {dark: 2}], // 2 cartons · 5 poussées
        ['p2-c20-05', '#######|#    .#|#.  # #|#._ = #|#  ## #|#######', '||  ${|   } $| @   &', 'urxulxu2dxl2rud3l', 34.4, {dark: 2}], // 3 cartons · 5 poussées
        ['p2-c20-06', ' #######|## ..= #|#    # #|##   # #|# _  # #|### .# #|  ######', '||  []$|   @||      &', 'dlx4u2lduld2lxudxrdrur2d', 37.4, {dark: 2}], // 2 cartons · 7 poussées
        ['p2-c20-07', '#######|#  #  #|#  #_.#|#  = .#|#  #  #|## #.##| ##  #|  ####', '||| &$ {|    }||    @', '2uxdru2ruxu3l2urdld2rx2d', 37.5, {dark: 2}], // 2 cartons · 8 poussées
        ['p2-c20-08', '#########|#   #   #|#  #   .##|#     _  #|#####=####|#     .##|# #   . #|#       #|#########', '|     &||     @||    {$|    }', 'rx4dr2dl4ulu2rl5d2lu2r', 37.8, {dark: 2}], // 2 cartons · 9 poussées
        ['p2-c20-09', '#########|#    #  #|#  #_## #|#  ..=  #|#  . #  #|#    # ##|# .#  ##|#######', '|   @| ${|  }   $|       &|   $', 'r4dluldurur2u2ldu2r4d3lur3u2rdxu2l', 39.7, {dark: 2}], // 4 cartons · 6 poussées
        ['p2-c20-10', '#######|# = . ###|### ..# #|  #_    #|  #    ##|  #   ##|  #####', '|||    &[]|   $|    @', 'xurd2rxlud2rul3u2lxld3l2u3dxr3dru', 42.1, {dark: 2}], // 2 cartons · 8 poussées
        ['p2-c20-11', ' #####| # # #| #   ####|##_  . .#|# #    .#|#=#     #|#   #   #|### ### #|  ### ###', '||   @|| & { $|   }|     $', 'dlx2dx2ux2ru2rul2u2ldrurdld3r2dru', 43.7, {dark: 1}], // 3 cartons · 8 poussées
        ['p2-c20-12', '   #####|   #_  ##|####    #|#  = .. #|#  ###  #|## #.   #| ########', '||     []|    $  @| &', 'ulu2lxu4r2lxd2r2dxru3r3d2l', 45.3, {dark: 2}], // 2 cartons · 9 poussées
        ['p2-c20-13', ' ########|## =  # #|# ##  #.#|#..     #|#      _#|#   # # #|#########', '|  &|    []|   $||       @', 'u5lu4rdrx2rdxu4l', 45.5, {dark: 1}], // 2 cartons · 9 poussées
        ['p2-c20-14', ' #######|##..   #|#  .  _#|###    #|  #=#  #|  #  # #|  ######', '|||   []$$|     @|   &', 'rux2udx2luxu2r2ul', 46.1, {dark: 2}], // 3 cartons · 7 poussées
        ['p2-c20-15', ' #######| #   # #|###_#####|#   # # #|#   ### #|#. .  = #|# # # ###|#..   #|#######', '|  &||  @|   $|  $ $||   []', 'xrdxr2dl3r2d2lu', 46.2, {dark: 2}], // 4 cartons · 8 poussées
        ['p2-c20-16', '##########|#   ##   #|#    #   #|#    #  ##|#   .= ..#|###  #   #|  ## #.# #|   ### _ #|     #####', '|        $|  $ &|       $||       []||        @', 'lx2d4rxl5urdl2dxlux2d2r2u2dlxl2du2l2ulul2dld2r', 47, {dark: 2}], // 4 cartons · 9 poussées
        ['p2-c20-17', '   ####|####. ##|#.##.  ##|#  =.   #|#  # _ ##|#####   #|   #   ##|   #####', '||     $| $    {|  &   }||    @', 'r2uxurxd2rxr2urdrdrxl3u2ld2ldlu3ru2rdlr3dl3urul', 47.8, {dark: 2}], // 3 cartons · 9 poussées
        ['p2-c20-18', '##########|#   .#   #|#    # # #|#..  = _ #|##   ## ##|#    ##  #|##########', '||  $[]|    @|| $     &', 'x2ux3l2urdld4rxrxr4l2urdx2u2l2d2l2r2uxrdl3rux2r2d2lrxd2ldl2ulur', 52, {dark: 1}], // 3 cartons · 16 poussées
        ['p2-c20-19', '#########|#       #|#._    .#|#.      #|##  #   #|# ####=##|### #   #|    #####', '|  &|     {|  $@ }', 'ulx4r4dxld2ru2r2ldr2u3r3d2lul2u2rdu2ld2ruxuru5l', 55.2, {dark: 2}], // 2 cartons · 14 poussées
        ['p2-c20-20', '#########|# ##    #|#.##  ###|#  #  . #|#  = .. #|####_ # #|  #  ####|  ####', '||    @$| $& {|    }', 'dxd2r2dx2rdlul2urdldrx2udxd2lxur3uldr2d2ruldlu2dlx2r4lud3r3ur2d', 57.8, {dark: 1}], // 3 cartons · 15 poussées
    ];
    const byN = new Map(CHAPTERS.map(c => [c.n, c]));
    C.CHAPTERS = CHAPTERS;
    C.LEVELS = RAW.map(([id, t, o, sol, d, x = {}]) => { const ch = Number(id.slice(4, 6)); return {id, ch, rank: Number(id.slice(7, 9)), mech: byN.get(ch).mech, t, o, sol, d, pushes: x.pushes || 0, pulls: x.pulls || 0, dark: x.dark || 0}; });
    /* correspondance avec les identifiants numériques de la partie 1 (0 à 559, records « n{id} ») : la partie 2 prend 560 à 959,
     * dans l'ordre des chapitres, si l'écran veut une seule liste. Les records de la partie 2 restent « p2:<id> » (C.recordKey). */
    C.NUM_BASE = 560;
    C.LEVELS.forEach((l, k) => { l.num = C.NUM_BASE + k; });
    C.byId = new Map(C.LEVELS.map(l => [l.id, l]));
    C.byNum = new Map(C.LEVELS.map(l => [l.num, l]));
    C.numOf = id => C.byId.get(id)?.num ?? -1;
    C.idOfNum = n => C.byNum.get(Number(n))?.id || '';
    C.recordKey = id => `p2:${id}`;
    if (typeof module !== 'undefined' && module.exports) module.exports = C;
})(typeof window !== 'undefined' ? window : globalThis);
