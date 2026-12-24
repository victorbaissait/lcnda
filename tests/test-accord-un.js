#!/usr/bin/env node
'use strict';
/* 🇫🇷 L'accord en français quand un nombre vaut 1 (« 1 carte tient », pas « 1 carte tiennent »), et les « (s) » (« 3 photos », pas
   « 3 photo(s) ») : dans le navigateur (frAgree, assets/js/app-i18n.js) et côté serveur (lib/i18n_accord.php).
   node tests/test-accord-un.js  (sans navigateur, quelques secondes) */
const fs = require('fs'), path = require('path'), os = require('os'), assert = require('node:assert/strict'), {spawnSync} = require('child_process');
const {findPhp, devBundledPhp, phpRuntimeArgs} = require('../electron/php-server');
const appRoot = path.join(__dirname, '..'), php = findPhp([devBundledPhp()]) || 'php';
const I = require('../assets/js/app-i18n.js'), T = I.t;
const D = JSON.parse(fs.readFileSync(path.join(appRoot, 'assets/i18n/en.json'), 'utf8')), KEYS = [...new Set(Object.keys(D.dict || D).map(k => k.replace(/^[a-zà-ÿ0-9-]+\|/, '')))];
let ok = 0, ko = 0; const t = async (n, f) => { try { await f(); ok++; console.log('✓', n); } catch (e) { ko++; console.log('✗', n, '\n   ', String(e && e.message || e).slice(0, 1500)); } };
(async () => {
    await t('le nom, ses adjectifs et son verbe', () => {
        for (const [s, v, w] of [
            ['{n} cartes tiennent sur la feuille ({c} × {r}).', {n: 1, c: 2, r: 3}, '1 carte tient sur la feuille (2 × 3).'],
            ['{n} cartes tiennent sur la feuille ({c} × {r}).', {n: 4, c: 2, r: 3}, '4 cartes tiennent sur la feuille (2 × 3).'],
            ['{n} doublons fondus', {n: 1}, '1 doublon fondu'],
            ['{a} sur {b} ont une source', {a: 1, b: 12}, '1 sur 12 a une source'],
            ['{n} photos sont prêtes et ont été rangées dans l’album', {n: 1}, '1 photo est prête et a été rangée dans l’album'],
            ['{n} sources en ligne n’ont pas répondu', {n: 1}, '1 source en ligne n’a pas répondu'],
            ['{n} fiches ne sont pas encore rangées', {n: 1}, '1 fiche n’est pas encore rangée'],
            ['{n} de ta famille ont vécu ici', {n: 1}, '1 de ta famille a vécu ici'],
            ['{n} personnes de l’arbre sont nées à {p}.', {n: 1, p: 'Tulle'}, '1 personne de l’arbre est née à Tulle.'],
            ['{n} bébés sur 1 000 mouraient avant 1 an', {n: 1}, '1 bébé sur 1 000 mourait avant 1 an'],
            ['{n} jeux finissent bientôt', {n: 1}, '1 jeu finit bientôt'],
            ['{n} animaux, dont {m} chevaux', {n: 1, m: 1}, '1 animal, dont 1 cheval'],
            ['{n} mots et formules des registres', {n: 1}, '1 mot ou formule des registres'],
            ['{n} autres médias', {n: 1}, '1 autre média'], ['{n} nouveaux actes', {n: 1}, '1 nouvel acte'], ['{n} nouveaux métiers', {n: 1}, '1 nouveau métier'],
            ['{n} sont prêts', {n: 1}, '1 est prêt'], ['{p} fiches sur {t} regardées', {p: 1, t: 12}, '1 fiche sur 12 regardée'], ['{p} présents sur {i} invités', {p: 1, i: 12}, '1 présent sur 12 invités'],
            ['{n} mois', {n: 1}, '1 mois'], ['{n} décès', {n: 1}, '1 décès'], ['{n} dans le panier', {n: 1}, '1 dans le panier'], ['{n} fois plus', {n: 1}, '1 fois plus'],
            ['{n} ans', {n: 1.5}, '1,5 an'], ['{list} seront changées', {list: '1 photo'}, '1 photo sera changée'],
            ['{n} milliards d’humains', {n: 1.4}, '1,4 milliard d’humains'], ['{n} millions d’habitants', {n: 1}, '1 million d’habitants'], ['{n} générations d’ancêtres', {n: 1}, '1 génération d’ancêtres'], ['{n} groupes d’amis sont prêts', {n: 1}, '1 groupe d’amis est prêt']
        ]) assert.equal(T(s, v), w);
    });
    await t('« les {n} … » : le nombre s’en va quand il vaut 1', () => {
        for (const [s, v, w] of [
            ['Les {n} fiches sont prêtes', {n: 1}, 'La fiche est prête'], ['Supprimer les {n} images', {n: 1}, 'Supprimer l’image'], ['Voir les {n} actes', {n: 1}, 'Voir l’acte'],
            ['Ses {n} photos passent « à ranger ».', {n: 1}, 'Sa photo passe « à ranger ».'], ['Vérifier ces {n} liens', {n: 1}, 'Vérifier ce lien'], ['Les {n} fiches sont prêtes', {n: 2}, 'Les 2 fiches sont prêtes'],
            ['Les {n} graphiques et widgets sont gardés', {n: 1}, 'Les 1 graphiques et widgets sont gardés'], ['les {n} jours', {n: 1}, 'les 1 jours'], ['Les {n} km', {n: 1.5}, 'Les 1,5 km']
        ]) assert.equal(T(s, v), w);
    });
    await t('ce qui n’est pas le sujet garde son pluriel', () => {
        for (const [s, v, w] of [
            ['{a} photos et {b} vidéos sont prêtes', {a: 3, b: 1}, '3 photos et 1 vidéo sont prêtes'], ['{a} photos, {b} vidéos et {c} sons sont prêts', {a: 1, b: 1, c: 1}, '1 photo, 1 vidéo et 1 son sont prêts'],
            ['{n} lieux à moins de {r} km d’ici sont connus', {n: 3, r: 1}, '3 lieux à moins de 1 km d’ici sont connus'], ['Les pages {n} sont prêtes', {n: 1}, 'Les pages 1 sont prêtes'],
            ['{n} fiches trouvées, sont-elles à toi ?', {n: 1}, '1 fiche trouvée, sont-elles à toi ?'], ['Jean et {n} autres sont là', {n: 1}, 'Jean et 1 autre sont là']
        ]) assert.equal(T(s, v), w);
    });
    await t('« (s) » : le vrai mot, au singulier ou au pluriel', () => {
        for (const [s, v, w] of [
            ['{n} photo(s) rangée(s)', {n: 3}, '3 photos rangées'], ['{n} photo(s) rangée(s)', {n: 1}, '1 photo rangée'], ['{n} photo(s) rangée(s)', {n: 0}, '0 photo rangée'], ['{n} photo(s) rangée(s)', {n: '1 234'}, '1 234 photos rangées'],
            ['{n} animal(aux) dans la base.', {n: 4}, '4 animaux dans la base.'], ['{n} lieu(x), {m} image(s)', {n: 2, m: 1}, '2 lieux, 1 image'], ['{n} fiche(s) ont été gardée(s)', {n: 1}, '1 fiche a été gardée'],
            ['{a} enfant(s) sur {b} mort(s) avant 5 ans', {a: 2, b: 4}, '2 enfants sur 4 morts avant 5 ans'], ['{a} enfant(s) sur {b} mort(s) avant 5 ans', {a: 1, b: 4}, '1 enfant sur 4 mort avant 5 ans'], ['{n} ancêtre(s) sur {g} génération(s)', {n: 1, g: 4}, '1 ancêtre sur 4 générations'],
            ['{k} événement(s) sans année : non compté(s).', {k: 1}, '1 événement sans année : non compté.'], ['{k} événement(s) sans année : non compté(s).', {k: 5}, '5 événements sans année : non comptés.'],
            ['{n} nouvel(s) épisode(s)', {n: 3}, '3 nouveaux épisodes'], ['{n} nouvel(s) épisode(s)', {n: 1}, '1 nouvel épisode'], ['{n} œil(s) rouge(s) corrigé(s)', {n: 2}, '2 yeux rouges corrigés'],
            ['{n} reconnue(s) ici depuis 1982', {n: '<b>3 catastrophes naturelles</b>'}, '<b>3 catastrophes naturelles</b> reconnues ici depuis 1982'], ['{n} reconnue(s) ici depuis 1982', {n: '<b>1 catastrophe naturelle</b>'}, '<b>1 catastrophe naturelle</b> reconnue ici depuis 1982'], ['{n} photos rangées', {n: '<b>1</b>'}, '<b>1</b> photo rangée'],
            ['{name} est né(e) à {place}', {name: 'Zoé', place: 'Tulle'}, 'Zoé est né(e) à Tulle'], ['{n} photo(s)', {}, '{n} photo(s)']
        ]) assert.equal(T(s, v), w);
    });
    await t('« leur », « ils » : la fin de la phrase suit aussi', () => {
        for (const [s, w] of [['{n} animaux ont reçu leur fiche complète.', '1 animal a reçu sa fiche complète.'], ['{n} éléments n’ont pas de date (ils manquent sur la frise).', '1 élément n’a pas de date (il manque sur la frise).'], ['{n} zones ont leur mot.', '1 zone a son mot.']]) { assert.ok(KEYS.includes(s), `texte de l’app : ${s}`); assert.equal(T(s, {n: 1}), w); }
        const F = I.frMots.fin, used = new Set(); for (const k of KEYS) for (const m of k.matchAll(/\{([a-z_][a-z0-9_]*)\}/gi)) { const o = I.frAgree(k, {[m[1]]: 1}); if (o !== k) F.forEach((f, i) => { if (o.includes(f[1]) && !k.includes(f[1])) used.add(i); }); }
        assert.deepEqual(F.filter((f, i) => !used.has(i)).map(f => f[0]), [], 'une retouche qui ne sert plus à aucun texte de l’app');
    });
    await t('aucun texte de l’app ne laisse « 1 … » devant un verbe au pluriel', () => {
        const V = /^[^{,;:.!?(«·—]*?(?:^|[ ’])(sont|ont|seront|étaient|avaient|peuvent|restent|manquent|tiennent|viennent|doivent|auront|vivent|gardent|existent|passent|montrent)(?![\p{L}’'-])/u, bad = [];
        for (const k of KEYS) for (const m of k.matchAll(/(^|[^\p{L}\d.,’'/_-])\{(?!name|who|os|td)([a-z_][a-z0-9_]*)\}(?= \p{L})/giu)) {
            const head = k.slice(0, m.index + m[1].length); if (/(?:^|[ («])(?:et|ou|de|à|sur|dans|en|par|pour|avec|après|avant|entre|plus de|moins de|les|des|ces|aux) $/i.test(head) || /\}[^.:;!?]*, $/.test(head) || /[^\s]s $/.test(head)) continue;
            const o = I.frAgree(k, {[m[2]]: 1}), i = o.indexOf(`{${m[2]}}`); if (i < 0) continue; const x = V.exec(o.slice(i + m[2].length + 2)); if (!x) continue;
            if (/ (les|des|ces|ses|leurs|deux|mes|tes) [^,;:.]*$| (dont|que|où|qui|quand|si) /.test(x[0].slice(0, x[0].length - x[1].length)) || /^ (décès|départ)/.test(x[0]) ) continue; // le sujet du verbe est un autre mot
            bad.push(o.slice(0, 140));
        }
        assert.deepEqual([...new Set(bad)], []);
    });
    await t('lib/i18n_accord_mots.php est à jour (node scripts/i18n-accord-php.js)', () => { const B = require('../scripts/i18n-accord-php.js'); assert.ok(B.build() === fs.readFileSync(B.FILE, 'utf8')); });
    await t('le serveur dit pareil que le navigateur, sur tous les textes de l’app', () => {
        const cas = []; for (const k of KEYS) { const names = [...new Set([...k.matchAll(/\{([a-z_][a-z0-9_]*)\}/gi)].map(m => m[1]))]; if (!names.length) continue; for (const n of names) cas.push([k, {[n]: 1}]); if (names.length > 1) cas.push([k, Object.fromEntries(names.map(n => [n, 1]))]); if (/\((s|x|es|aux)\)/.test(k)) { cas.push([k, Object.fromEntries(names.map(n => [n, 3]))]); cas.push([k, Object.fromEntries(names.map(n => [n, 0]))]); } }
        cas.push(['{list} seront changées', {list: '1 photo'}], ['Les {n} km', {n: 1.5}], ['{n} ans', {n: '1,5'}], ['{n} personnes', {n: '1'}], ['{n} personnes', {n: '1 234'}], ['{n} photo(s)', {n: '12'}]);
        const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-accord-')), 'cas.json'); fs.writeFileSync(f, JSON.stringify(cas));
        const r = spawnSync(php, [...phpRuntimeArgs(php), '-r', `require 'lib/i18n.php'; $o = []; foreach (json_decode(file_get_contents(getenv('CAS')), true) as [$s, $v]) { $o[] = i18n_fr_agree($s, $v); } echo json_encode($o, JSON_UNESCAPED_UNICODE);`], {cwd: appRoot, env: {...process.env, CAS: f}, encoding: 'utf8', maxBuffer: 1 << 28});
        assert.equal(r.status, 0, String(r.error || r.stderr || r.stdout).slice(0, 500)); const o = JSON.parse(r.stdout); assert.equal(o.length, cas.length);
        const bad = cas.map(([s, v], i) => [I.frAgree(s, v), o[i], JSON.stringify(v)]).filter(x => x[0] !== x[1]); console.log(`   ${cas.length} cas comparés`); assert.deepEqual(bad.slice(0, 12), [], `${bad.length} différences`);
    });
    await t('« de Anne » se dit « d’Anne », « avant que Émile » se dit « avant qu’Émile » : au navigateur comme au serveur', () => {
        const L = [['la fiche de {nm}', {nm: 'Anne DURAND'}, 'la fiche d’Anne DURAND'], ['la fiche de {nm}', {nm: 'Jean'}, 'la fiche de Jean'], ['Près de {p}, des gares', {p: '<b>Uzerche</b>'}, 'Près d’<b>Uzerche</b>, des gares'],
            ['Mari de <b>{nm}</b>', {nm: 'Élise'}, 'Mari d’<b>Élise</b>'], ['avant que {nm} arrive', {nm: 'Émile'}, 'avant qu’Émile arrive'], ['enfant de {nm}', {nm: 'Yves'}, 'enfant d’Yves'], ['enfant de {nm}', {nm: 'Yann'}, 'enfant de Yann'],
            ['enfant de {nm}', {nm: 'Hélène'}, 'enfant d’Hélène'], ['près de {p}', {p: 'Honfleur'}, 'près de Honfleur'], ['habitants de {p}', {p: 'Hyères'}, 'habitants d’Hyères'], ['Rue de {p}', {p: 'Le Havre'}, 'Rue de Le Havre'],
            ['de {n} ans', {n: 11}, 'de 11 ans'], ['de {x} enfants', {x: 'onze'}, 'de onze enfants'], ['l’histoire de {t}', {t: '« Anne »'}, 'l’histoire de « Anne »'], ['Copie de {nm}', {}, 'Copie de {nm}'],
            ['fiches de {nm} et de {b}', {nm: 'Paul', b: 'Andrée'}, 'fiches de Paul et d’Andrée'], ['{n} photos de {nm}', {n: 1, nm: 'Ève'}, '1 photo d’Ève'],
            // un nom de lieu : « au Mans », « des Andelys » ; jamais un nom de famille (« Le Goff »)
            ['né à {place}', {place: 'Le Mans, Sarthe'}, 'né au Mans, Sarthe'], ['Mairie de {commune}', {commune: 'Les Andelys'}, 'Mairie des Andelys'], ['À {place}, en 1850', {place: '<b>Le Havre</b>'}, 'Au <b>Havre</b>, en 1850'], ['archives de {place}', {place: 'La Rochelle'}, 'archives de La Rochelle'],
            ['né à {place}', {place: 'Lempdes'}, 'né à Lempdes'], ['né à {ville}', {ville: 'Les Sables-d’Olonne'}, 'né aux Sables-d’Olonne'], ['à {place}', {place: 'le même endroit'}, 'à le même endroit'], ['Fiche de {nm}', {nm: 'Le Goff'}, 'Fiche de Le Goff'], ['de {place}', {place: 'Uzerche'}, 'd’Uzerche']];
        for (const [s, v, w] of L) assert.equal(T(s, v), w);
        const r = spawnSync(php, [...phpRuntimeArgs(php), '-r', `define('APP_ROOT', getcwd()); require 'lib/i18n.php'; echo json_encode(array_map(fn($x) => i18n_t($x[0], (array)$x[1]), json_decode(getenv('CAS'), true)), JSON_UNESCAPED_UNICODE);`], {cwd: appRoot, env: {...process.env, CAS: JSON.stringify(L.map(x => [x[0], x[1]]))}, encoding: 'utf8'});
        assert.equal(r.status, 0, String(r.error || r.stderr || r.stdout).slice(0, 400)); assert.deepEqual(JSON.parse(r.stdout), L.map(x => x[2]));
    });
    await t('un nom écrit sans t() : LCNDA_I18N.de et i18n_fr_de disent pareil (« d’Anne », « de Jean », « d’<b>Uzerche</b> ») ; plus de « de ${nom} » écrit à la main', () => {
        const L = {'Anne DURAND': 'd’Anne DURAND', 'Jean': 'de Jean', '<b>Uzerche</b>': 'd’<b>Uzerche</b>', 'Hélène': 'd’Hélène', 'Yves': 'd’Yves', 'Yann': 'de Yann', 'Onzain': 'd’Onzain', 'onze personnes': 'de onze personnes', '1850': 'de 1850', '« Anne »': 'de « Anne »', 'Haguenau': 'de Haguenau', '': 'de '};
        for (const [x, w] of Object.entries(L)) assert.equal(I.de(x), w);
        const r = spawnSync(php, [...phpRuntimeArgs(php), '-r', `define('APP_ROOT', getcwd()); require 'lib/i18n.php'; echo json_encode(array_map(fn($x) => i18n_fr_de((string) $x), json_decode(getenv('CAS'), true)), JSON_UNESCAPED_UNICODE);`], {cwd: appRoot, env: {...process.env, CAS: JSON.stringify(Object.keys(L))}, encoding: 'utf8'});
        assert.equal(r.status, 0, String(r.error || r.stderr || r.stdout).slice(0, 400)); assert.deepEqual(JSON.parse(r.stdout), Object.values(L));
        const dir = path.join(appRoot, 'assets/js'), bad = []; // (le nom d’une personne ou d’un lieu, reconnu à sa variable)
        for (const f of fs.readdirSync(dir).filter(x => x.endsWith('.js'))) for (const m of fs.readFileSync(path.join(dir, f), 'utf8').matchAll(/[ >(]de \$\{(?:esc\(|escapeHtml\()?(?:[a-z.]*\.)?(?:p\.name|person_name|root_name|ancestor_name|personName\(|fullName\(|place\.title)/g)) bad.push(f + ' : ' + m[0]);
        assert.deepEqual(bad, [], 'écrire deNom(nom), pas « de ${nom} »');
    });
    await t('dans une autre langue, une phrase déjà élidée (« la fiche d’Anne ») est reconnue ; un nom propre n’est pas découpé', () => {
        const J = require('../assets/js/app-i18n.js'); J.provide('en', D.dict || D); J.setLang('en');
        try {
            const L = KEYS.filter(x => /^\p{Lu}[^{}:·]* de \{name\}$/u.test(x) && String((D.dict || D)[x] || '').includes('{name}')); assert.ok(L.length >= 5, 'des phrases « … de {name} » traduites');
            for (const k of L) { const h = k.slice(0, -'de {name}'.length); assert.equal(J.translateText(h + 'd’Anne DURAND'), J.t(k, {name: 'Anne DURAND'}), k); assert.equal(J.translateText(h + 'de Jean DURAND'), J.t(k, {name: 'Jean DURAND'}), k); }
            for (const nom of ['Quimper', 'Toutain', 'Parthenay']) assert.ok(!J.translateText(nom) || J.translateText(nom) === nom, nom);
        } finally { J.setLang('fr'); }
    });
    await t('dans une autre langue, la phrase la plus précise gagne (« Tout cocher (7) » n’est pas « Tout » + « cocher »)', () => {
        const J = require('../assets/js/app-i18n.js'); J.provide('en', D.dict || D); J.setLang('en');
        try {
            for (const [s, k, v] of [['Tout cocher (7)', 'Tout cocher ({n})', {n: 7}], ['Elle aura 7 ans', 'Elle aura {n} ans', {n: 7}], ['Retirer Tulle du trajet', 'Retirer {place} du trajet', {place: 'Tulle'}], ['Mort(e) à 7 ans', 'Mort(e) à {n} ans', {n: 7}]]) assert.equal(J.translateText(s), J.t(k, v), s);
            assert.equal(J.t('{n} points', {n: 7}), '7 points', 'les points d’un jeu'); assert.equal(J.t('{n} points', {n: 7, ctx: 'broderie'}), '7 stitches', 'les points de broderie');
        } finally { J.setLang('fr'); }
    });
    await t('un texte déjà composé par le serveur (historique, journal d’un dossier)', () => {
        const L = [['Fichier de Hélène DURAND fusionné : 3 ajout(s), 2 doublon(s) écarté(s)', 'Fichier de Hélène DURAND fusionné : 3 ajouts, 2 doublons écartés'], ['Courriers en série : premier contact à 1 héritier(s) (n° 12)', 'Courriers en série : premier contact à 1 héritier (n° 12)'],
            ['Nettoyage : 1 famille(s) vide(s) supprimée(s)', 'Nettoyage : 1 famille vide supprimée'], ['Étiquette « 3 boîte(s) » posée sur 2 élément(s)', 'Étiquette « 3 boîte(s) » posée sur 2 éléments'], ['1 234 photo(s) ajoutée(s)', '1 234 photos ajoutées'], ['Note de Jean (s)', 'Note de Jean (s)'], ['Acte n° 12 lu', 'Acte n° 12 lu']];
        const r = spawnSync(php, [...phpRuntimeArgs(php), '-r', `require 'lib/i18n.php'; foreach (json_decode(getenv('CAS'), true) as $s) { echo i18n_fr_s($s), "\\n"; }`], {cwd: appRoot, env: {...process.env, CAS: JSON.stringify(L.map(x => x[0]))}, encoding: 'utf8'});
        assert.equal(r.status, 0, String(r.error || r.stderr || r.stdout).slice(0, 400)); assert.deepEqual(r.stdout.trimEnd().split('\n'), L.map(x => x[1]));
    });
    await t('dans une autre langue, « 3 photos ajoutées » est reconnu comme « {n} photo(s) ajoutée(s) »', () => {
        const J = require('../assets/js/app-i18n.js'); J.provide('en', D.dict || D); J.setLang('en');
        try { const k = '{n} photo(s) ajoutée(s)', a = J.t(k, {n: 3}); assert.notEqual(a, '3 photos ajoutées'); assert.equal(J.translateText('3 photo(s) ajoutée(s)'), a); assert.equal(J.translateText('3 photos ajoutées'), a); } finally { J.setLang('fr'); }
    });
    await t('rapide : un texte sans « 1 » ne coûte presque rien', () => { const L = KEYS.filter(k => k.includes('{n}')).slice(0, 2000); let a = Date.now(); for (let i = 0; i < 20; i++) for (const k of L) I.frAgree(k, {n: 7}); const five = Date.now() - a; a = Date.now(); for (const k of L) I.frAgree(k, {n: 1}); const one = Date.now() - a; console.log(`   40 000 textes à 7 : ${five} ms · 2 000 textes à 1 : ${one} ms`); assert.ok(five < 1500 && one < 1500); });
    console.log(`\n${ok} vérifications réussies${ko ? `, ${ko} échouées` : ''}`); process.exit(ko ? 1 : 0);
})();
