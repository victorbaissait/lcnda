# Ajouter une langue à « Poser une question »

Une langue = un fichier `lib/question_langues/<code>.php` qui rend un tableau. Rien d'autre à changer : le moteur
(`lib/question_i18n.php`) lit tous les fichiers du dossier. Sans Internet et sans IA.

Le principe : la question est récrite en français (tournures, puis mots seuls), et le moteur français répond. Le mieux est
d'ouvrir `qi_rules('nl')`, `qi_words('nl')` et les tables `QI_*` de `lib/question_i18n.php` : mêmes colonnes de droite (le français),
autre langue à gauche.

Tout se compare **sans accents ni majuscules** (`qi_fold`) : « född » s'écrit `fodd`, « ženy » `zeny`, « đ » `d`, « ø » `o`, « æ » `ae`,
« å » `a`. Les lettres cyrilliques restent telles quelles, en minuscules. Vérifie avec
`php -r 'require "lib/paths.php"; require "lib/bootstrap.php"; echo qi_fold("född");'`.

| Clé | Ce que c'est |
| --- | --- |
| `name` | le nom de la langue en français : `'suédois'` (clé de traduction) |
| `near` | codes des langues voisines qu'on ne peut pas toujours distinguer : `['nb', 'da']` (la réponse dit « danois / norvégien ») |
| `markers` | des mots qui ne servent (presque) que dans cette langue, séparés par des espaces : ils font reconnaître la langue. Jamais un nom, un lieu, ni un mot français, anglais, espagnol, allemand, italien, portugais, polonais ou néerlandais courant |
| `rules` | `static fn(string $Y, string $N, string $months): array => [[motif, français], …]` : les tournures, les plus longues d'abord ; `$Y` = une année, `$N` = un nombre (déjà entre parenthèses) |
| `century` | `static fn(string $rom, string $ord): array => [motif, …]` : « 18th century », « XVIII wieku » ; `$rom` = chiffres romains ou nombre (déjà entre parenthèses), `$ord` = `\|onzième\|…` |
| `words` | `[français => 'formes séparées par des espaces']` : les mots seuls ; `''` = mots à laisser tomber ; `'⟨IN⟩'` = « dans, à, en » |
| `occ`, `occ_end`, `occ_plural` | les métiers : `['boulanger' => 'bagare\|bagar', …]` (mêmes clés que `QI_OCC`), les fins de mot possibles `'(?:s\|en)?'`, et le motif qui reconnaît un pluriel `'/(ar\|or)$/'` |
| `numbers`, `ordinals` | `['tva' => 2, …]`, `['adertonde' => 18, …]` |
| `months`, `month_names` | les 12 mois pour lire (`'januari februari …'`, variantes avec `\|`), et pour écrire (avec accents, au cas qui suit le jour) |
| `date` | une date complète : `'{d}. {m} {y}'` |
| `century_label`, `century_ord` | « {n}. århundrade », « {rom}. století », « {c}-luvulla » ; `{n}` = 18, `{rom}` = XVIII, `{c}` = 1700 (le début du siècle) |
| `detect` | motif (regex) → points : des tournures qui ne sont qu'à cette langue, quand aucun de ses mots ne suffit (« mama lui Jean Durand » : roumain) |
| `kin_many` | mot de parenté français au pluriel → le mot de la langue au pluriel, sans nombre devant (hongrois « unokák », alors qu'on dit « 3 unoka ») |
| `month_in_y` | 12 tournures séparées par « \| », avec `{y}` : « en mai 1950 » quand la fin du mot change après l'année (hongrois « {y} májusában ») |
| `age` | `['pre' => ['fore\|under' => 'avant', 'efter\|over' => 'après', 'vid\|med' => 'à'], 'word' => '(?:ar\|ars alder)', 'of' => '']` |
| `participles` | si le participe peut finir la phrase : `['aux' => 'ar var har', 'part' => 'fodd dod gift']` |
| `article` | l'article devant une famille (« les Duponts »), ou rien |
| `name_ends` | les fins qu'un nom propre peut prendre (`['s', 'ek', 'u']`), pour retrouver la forme de la base |
| `name_forms` | `static fn(string $f): array => […]` : d'autres formes de base possibles (radical changé), sans accents |
| `prepare` | `static fn(string $q, callable $isName): string => …` : remettre l'ordre des mots (« Petrus Mazauds barn » → « barn av Petrus Mazaud ») ; `$isName($mot)` dit si le mot est un nom ou un lieu de la base, même décliné |
| `exonyms` | `['Bretagne' => 'bretaniya …']` : les lieux dans la langue, sans accents, toutes les formes utiles |
| `polish` | `static fn(string $phrase): string` : la dernière main sur chaque phrase de la réponse (réponse, « J'ai compris », faits, lignes), quand l'app est dans cette langue : « 7 person(er) » → « 7 personer ») ; facultatif |

Un essai : `tests/donnees/question-langues/<code>.json` puis `QL_LANGS=<code> QL_NO_BROWSER=1 node tests/test-question-langues.js`.
