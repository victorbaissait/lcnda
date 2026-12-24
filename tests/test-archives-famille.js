/* 🗃 « Les archives qui parlent » : la famille et la justice (idées 11, 12, 14, 21, 22, 27). Sans navigateur : node tests/test-archives-famille.js */
'use strict';
const assert = require('assert');
const E = require('./archives-essai.js'), K = E.K;
require('../assets/js/app-archives-famille.js');

let n = 0, mal = 0; const vu = {};
function t(cle, nom, f) { n++; vu[cle] = (vu[cle] || 0) + 1; try { f(); } catch (e) { mal++; console.log(`✗ ${cle} : ${nom}\n   ${String(e.message).split('\n').slice(0, 6).join('\n   ')}`); } }
const def = k => K.avoir(k);
/** lit une lecture : ses valeurs (l'exemple par défaut, remplacées), ses réglages, sa fiche */
function lire(k, v = {}, o = {}) {
    const d = def(k), R = K.reglages(d, o.r || {}), ctx = o.ctx !== undefined ? K.contexte({...o.ctx, R}) : K.contexteExemple(d, {R});
    const r = K.lancer(d, o.seul ? v : {...d.exemple(), ...v}, ctx); assert.strictEqual(r.erreur, '');
    r.c = id => r.conclusions.find(x => x.id === id); r.ids = r.conclusions.map(x => x.id); r.ctx = ctx; return r;
}
const acts = (r, id, a) => (r.c(id)?.actions || []).filter(x => x.a === a);
const moi = (first, last, gender, y = 0) => ({personne: {id: 5, first, last, gender, naissance: {y}}});

for (const k of ['motif', 'conseil', 'dispense', 'mariage', 'temoins', 'secours']) t(k, 'la définition est complète', () => assert.deepStrictEqual(E.verifier(def(k)), []));

/* 11 */
t('motif', 'fils de veuve : naissance et père mort, sûrs', () => { const r = lire('motif'); assert.strictEqual(r.c('naissance').titre, 'Né en 1812'); assert.strictEqual(r.c('pere').degre, 'sur'); assert.strictEqual(acts(r, 'pere', 'evt')[0].date, 'avant 1834'); });
t('motif', 'contradiction : le père meurt après le tirage', () => { const r = lire('motif', {}, {ctx: {...moi('Pierre', 'DURAND', 'male', 1812), pere: {id: 6, deces: {y: 1850}}}}); assert.strictEqual(r.c('pere').degre, 'att'); assert.strictEqual(acts(r, 'pere', 'evt').length, 0); });
t('motif', 'vide : il manque la classe', () => { const r = lire('motif', {classe: ''}); assert.deepStrictEqual(r.ids, ['classe']); assert.strictEqual(r.phrase, ''); });
t('motif', 'une femme, une classe hors période', () => { assert.deepStrictEqual(lire('motif', {}, {ctx: moi('Anne', 'DURAND', 'female')}).ids, ['sexe']); assert.deepStrictEqual(lire('motif', {classe: 1920}).ids, ['classe']); });
t('motif', 'remplacé après 1872', () => assert.strictEqual(lire('motif', {motif: 'rempl', classe: 1880}).c('rempl').degre, 'att'));
t('motif', 'la marge change les années du frère', () => { assert.match(lire('motif', {motif: 'serv'}).c('frere').phrase, /entre 1804 et 1812/); assert.match(lire('motif', {motif: 'serv'}, {r: {marge: 3}}).c('frere').phrase, /entre 1809 et 1812/); });
t('motif', 'motif de santé gardé pour soi', () => { const r = lire('motif', {motif: 'vieux'}); assert.ok(r.c('prive')); assert.doesNotMatch(r.phrase, /aveugle/); assert.match(lire('motif', {motif: 'vieux'}, {r: {sante: 'montre'}}).phrase, /aveugle/); });
t('motif', 'deux frères au même tirage, aîné de sept enfants (lois de 1832 et 1889)', () => {
    assert.match(lire('motif', {motif: 'deux'}).phrase, /un de ses frères est dans la même liste/);
    assert.strictEqual(lire('motif', {motif: 'sept'}).c('sept').degre, 'att'); // (1832 : ce motif n'existe pas encore)
    const r = lire('motif', {motif: 'sept', classe: 1892}); assert.strictEqual(r.c('sept').degre, 'sur'); assert.match(r.phrase, /au moins sept enfants/);
});
t('motif', 'père dans sa 70e année : 69 ans passés', () => assert.match(lire('motif', {motif: 'vieux'}).c('pere').titre, /1764/));
t('motif', 'un motif à soi et sa conclusion', () => { const r = lire('motif', {motif: 'x0'}, {r: {motifs: [{m: 'soutien de famille', c: 'Il nourrit les siens.'}]}}); assert.strictEqual(r.c('perso').phrase, 'Il nourrit les siens.'); assert.match(r.phrase, /soutien de famille/); });
t('motif', 'sa fiche dit une autre naissance', () => assert.strictEqual(lire('motif', {}, {ctx: moi('Pierre', 'DURAND', 'male', 1790)}).c('age').degre, 'att'));

/* 12 */
t('conseil', 'mère tutrice : père mort avant', () => { const r = lire('conseil'); assert.strictEqual(r.c('tuteur').degre, 'sur'); assert.match(r.c('tuteur').phrase, /avant 1826/); assert.match(r.phrase, /Mazaud Jean \(oncle\)/); });
t('conseil', 'oncle du même nom, ou mari d’une tante', () => { const r = lire('conseil'); assert.match(r.c('m-1').titre, /frère du père/); assert.match(r.c('m-2').titre, /mari d’une sœur du père/); assert.strictEqual(r.c('m-4').degre, 'sur'); });
t('conseil', 'vide', () => { const r = lire('conseil', {six: []}); assert.deepStrictEqual(r.ids, ['membres']); });
t('conseil', 'sans année, année hors période', () => { assert.strictEqual(lire('conseil', {an: ''}).c('an').degre, 'att'); assert.strictEqual(lire('conseil', {an: 1700}).c('an').degre, 'att'); });
t('conseil', 'plus de trois d’un côté, et l’exception des frères', () => { const m = lien => Array.from({length: 4}, (_, i) => ({nom: `Mazaud ${'ABCD'[i]}x`, cote: 'pere', lien})); assert.ok(lire('conseil', {six: m('oncle')}).c('trop-pere')); assert.ok(!lire('conseil', {six: m('frere')}).c('trop-pere')); });
t('conseil', 'réglage : la distance', () => { assert.match(lire('conseil').c('amis').phrase, /20 kilomètres/); assert.match(lire('conseil', {}, {r: {distance: 30}}).c('amis').phrase, /30 kilomètres/); });
t('conseil', 'réglages : scellés, liens à soi, cercle', () => { assert.ok(!lire('conseil', {}, {r: {scelles: false}}).c('scelles')); const r = lire('conseil', {six: [{nom: 'Durand Paul', cote: 'mere', lien: 'x0'}]}, {r: {liens: [{l: 'parrain', c: 'Il a tenu l’enfant.'}]}}); assert.match(r.c('m-1').titre, /parrain/); const c = K.contexteExemple(def('conseil'), {R: K.reglages(def('conseil'), {dessin: 'cercle'})}); assert.strictEqual(def('conseil').dessin(def('conseil').exemple(), c).forme, 'libre'); assert.ok(K.dessinSvg(def('conseil').dessin(def('conseil').exemple(), c), {w: 300}).svg.includes('Mazaud')); });
t('conseil', 'majeur : plus de conseil', () => assert.strictEqual(lire('conseil', {}, {ctx: {personne: {id: 5, naissance: {y: 1790}}}}).c('age').degre, 'att'));
t('conseil', 'la fiche propose l’année et le tuteur', () => { const c = K.contexte({...moi('Marie', 'MAZAUD', 'female', 1815), pere: {id: 1, last: 'MAZAUD', deces: {y: 1826}}, mere: {id: 2, last: 'LACOMBE'}}); assert.deepStrictEqual(def('conseil').remplir(c), {an: 1826, tut: 'mere', nom_p: 'MAZAUD', nom_m: 'LACOMBE'}); });

/* 14 */
t('dispense', 'quatrième degré : trois cases, les MAZAUD d’abord', () => { const r = lire('dispense'); assert.strictEqual(r.c('cases').titre, '3 cases à trouver'); assert.match(r.c('cases').phrase, /MAZAUD/); assert.match(r.c('couple').phrase, /4e degré pour l’Église, 8e pour la loi/); });
t('dispense', 'branches complètes', () => assert.strictEqual(lire('dispense', {deg: '2-2', g: 1, d: 1}).c('cases').degre, 'sur'));
t('dispense', 'degrés inégaux', () => assert.match(lire('dispense', {deg: '3-2'}).c('couple').titre, /pas la même longueur/));
t('dispense', 'bans : aucune parenté', () => { const r = lire('dispense', {sorte: 'bans'}); assert.deepStrictEqual(r.ids, ['bans']); assert.strictEqual(def('dispense').dessin({...def('dispense').exemple(), sorte: 'bans'}, r.ctx), null); });
t('dispense', 'alliance', () => assert.ok(lire('dispense', {sorte: 'alliance'}).c('alliance')));
t('dispense', 'vide, sans fiche', () => { const r = lire('dispense', {}, {seul: true, ctx: {}}); assert.ok(r.c('couple') && r.c('cases')); assert.doesNotMatch(r.phrase, /en \?/); });
t('dispense', 'réglage : compter comme la loi', () => assert.match(lire('dispense', {}, {r: {compte: 'loi'}}).c('couple').phrase, /^8e degré pour la loi/));
t('dispense', 'deux parentés, deux dessins ; BB/15 de 1789 à 1862', () => { const r = lire('dispense', {deg2: '2-2', an: 1810}); assert.ok(r.c('deux') && r.c('bb15')); assert.strictEqual(def('dispense').dessin({...def('dispense').exemple(), deg2: '2-2'}, r.ctx).length, 2); assert.ok(!lire('dispense').c('bb15')); });

/* 21 */
t('mariage', 'les pièces disent la naissance, le père, le domicile', () => { const r = lire('mariage'); assert.strictEqual(r.c('naissance').titre, 'Né à La Vergne, le 3 mai 1802'); assert.strictEqual(acts(r, 'pere', 'evt')[0].date, '9 mars 1819'); assert.match(r.phrase, /Jean LACOMBE est né à La Vergne le 3 mai 1802/); });
t('mariage', 'notoriété', () => { const r = lire('mariage', {noto: true, nais: false}); assert.match(r.c('naissance').titre, /acte de naissance n’a pas pu être fourni/); assert.ok(r.c('raison')); });
t('mariage', 'dossier vide', () => { const r = lire('mariage', {nais: false, cons: false, dec: false, pub: false}); assert.deepStrictEqual(r.ids, ['vide', 'ou']); assert.strictEqual(r.phrase, ''); });
t('mariage', 'date illisible, âge impossible', () => { assert.ok(lire('mariage', {jour: 'zzz'}).c('jour')); assert.ok(lire('mariage', {mar: 1810}).c('age')); });
t('mariage', 'contradiction avec la fiche', () => assert.strictEqual(lire('mariage', {}, {ctx: moi('Jean', 'LACOMBE', 'male', 1790)}).c('fiche').degre, 'att'));
t('mariage', 'réglage : l’année de départ', () => { assert.ok(!lire('mariage').c('periode')); assert.ok(lire('mariage', {}, {r: {depuis: 1850}}).c('periode')); });
t('mariage', 'réglages : pièce à soi, sans demande', () => { const r = lire('mariage', {x0: true}, {r: {pieces: [{p: 'Certificat militaire', c: 'libéré'}], demande: false}}); assert.ok(r.c('plus-x0')); assert.strictEqual(acts(r, 'ou', 'courrier').length, 0); assert.strictEqual(acts(lire('mariage'), 'ou', 'courrier').length, 1); });
t('mariage', 'au féminin', () => assert.match(lire('mariage', {}, {ctx: moi('Anne', 'DURAND', 'female')}).c('naissance').titre, /^Née à/));

/* 22 */
t('temoins', 'oncle maternel, frère, beau-frère, amis', () => { const r = lire('temoins'); assert.match(r.c('t-1').titre, /née LACOMBE/); assert.strictEqual(r.c('t-2').degre, 'sur'); assert.match(r.c('t-3').titre, /sœur de l’épouse/); assert.match(r.phrase, /Au mariage de Jean MAZAUD et Anne DURAND/); });
t('temoins', 'même nom et « ni parent » : à vérifier', () => assert.ok(lire('temoins').c('memes')));
t('temoins', 'oncle paternel : frère du père ou mari d’une tante', () => { assert.match(lire('temoins', {tem: [{nom: 'Louis MAZAUD', lien: 'op'}]}).c('t-1').titre, /frère du père/); assert.match(lire('temoins', {tem: [{nom: 'Louis DURAND', lien: 'op'}]}).c('t-1').titre, /mari d’une tante/); });
t('temoins', 'vide', () => assert.deepStrictEqual(lire('temoins', {tem: []}).ids, ['vide']));
t('temoins', 'avant 1804, cinq témoins, doublon', () => { assert.ok(lire('temoins', {an: 1780}).c('an')); const r = lire('temoins', {tem: Array.from({length: 5}, () => ({nom: 'Paul DURAND', lien: 'am'}))}); assert.ok(r.c('nombre') && r.c('t-2')); });
t('temoins', 'réglages : Bretagne, mot à soi, sans dessin', () => { assert.match(lire('temoins', {tem: [{nom: 'Paul DURAND', lien: 'ob'}]}).c('t-1').titre, /Bretagne/); assert.ok(!def('temoins').champs({}, {R: {bretagne: false}})[3].cols[1].choix.some(c => c[0] === 'ob')); assert.match(lire('temoins', {tem: [{nom: 'Paul DURAND', lien: 'x0'}]}, {r: {mots: [{m: 'parrain'}]}}).c('t-1').titre, /parrain/); const r = lire('temoins', {}, {r: {dessin: false}}); assert.strictEqual(def('temoins').dessin(def('temoins').exemple(), r.ctx), null); });
t('temoins', 'personne n’est parent', () => assert.match(lire('temoins', {tem: [{nom: 'Paul Valombre', lien: 'am'}]}).phrase, /aucun témoin ne se dit parent/));

/* 27 */
t('secours', '120 livres au père : deux fils, moins de 60 ans', () => { const r = lire('secours'); assert.match(r.c('jeune').titre, /2 fils/); assert.strictEqual(r.c('jeune').degre, 'sur'); assert.match(r.phrase, /120 livres/); });
t('secours', '300 livres : deux lectures, ou une seule', () => { const r = lire('secours', {som: 300}); assert.ok(r.c('deux') && r.c('agee') && r.c('jeune')); assert.strictEqual(r.c('jeune').degre, 'prob'); assert.ok(!lire('secours', {som: 300}, {r: {deux: false}}).c('deux')); });
t('secours', 'veuve : 100 livres par fils', () => { assert.ok(lire('secours', {q: 'mere', som: 200}).c('agee')); const r = lire('secours', {q: 'mere', som: 60}); assert.ok(r.c('somme') && !r.c('jeune')); });
t('secours', 'épouse, grand-père, orphelins', () => { assert.match(lire('secours', {q: 'femme', som: 300}).c('epouse').titre, /2 enfants/); assert.ok(lire('secours', {q: 'gp', som: 60}).c('gp')); assert.match(lire('secours', {q: 'orph', som: 200}).c('orph').titre, /2 orphelins/); });
t('secours', 'somme vide ou impossible', () => { assert.deepStrictEqual(lire('secours', {som: ''}).ids, ['somme']); assert.ok(lire('secours', {som: 70}).c('somme')); });
t('secours', 'par trimestre', () => assert.match(lire('secours', {som: 30, periode: 'trim'}).phrase, /120 livres par an/));
t('secours', 'réglage : la somme de la loi', () => assert.match(lire('secours', {}, {r: {s_jeune: 40}}).c('jeune').titre, /3 fils/));
t('secours', 'contradiction : trop jeune pour avoir un fils soldat', () => assert.strictEqual(lire('secours', {}, {ctx: moi('Pierre', 'MAZAUD', 'male', 1770)}).c('age2').degre, 'att'));

t('temoins', 'réglage : la phrase aux noms seulement', () => assert.match(lire('temoins', {}, {r: {phrase: 'noms'}}).phrase, /des parents sont témoins : Pierre LACOMBE, Léonard/));
t('secours', 'réglage : commune payée au trimestre', () => assert.match(lire('secours', {som: 30}, {r: {periode: 'trim'}}).phrase, /120 livres par an/));

/* le serveur : les revues et les questions, sur une petite famille inventée ; rien n'est écrit */
const SEED = `$T = fn($t) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$t' ORDER BY id LIMIT 1")->fetchColumn();
$P = function ($f, $l, $g, $b = 0, $d = 0) use ($pdo, $T) { $pdo->prepare('INSERT INTO persons(first_name,last_name,gender,living_status) VALUES(?,?,?,?)')->execute([$f, $l, $g, 'deceased']); $id = (int) $pdo->lastInsertId();
  foreach ([['BIRT', $b], ['DEAT', $d]] as [$tag, $y]) { if ($y) { $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year) VALUES('person',?,?,?,?)")->execute([$id, $T($tag), (string) $y, $y]); } } return $id; };
$F = function ($a, $b, $kids, $y = 0, $txt = '') use ($pdo, $T) { $pdo->prepare('INSERT INTO families(partner1_id,partner2_id) VALUES(?,?)')->execute([$a, $b]); $f = (int) $pdo->lastInsertId(); foreach ($kids as $k) { $pdo->prepare('INSERT INTO family_children(family_id,child_id) VALUES(?,?)')->execute([$f, $k]); }
  if (!$y) { return 0; } $pdo->prepare("INSERT INTO events(scope,family_id,event_type_id,date_text,year,description) VALUES('family',?,?,?,?,?)")->execute([$f, $T('MARR'), (string) $y, $y, $txt]); return (int) $pdo->lastInsertId(); };
$gp = $P('Antoine', 'VALOMBRE', 'male', 1735, 1800); $gm = $P('Rose', 'VALOMBRE', 'female', 1740, 1805);
$a = $P('Paul', 'VALOMBRE', 'male', 1762, 1815); $b = $P('Luc', 'VALOMBRE', 'male', 1765, 1830); $F($gp, $gm, [$a, $b]);
$c = $P('Jean', 'VALOMBRE', 'male', 1812); $d = $P('Marie', 'VALOMBRE', 'female', 1815); $F($a, $P('Anne', 'LACOMBE', 'female', 1770, 1850), [$c]); $F($b, $P('Jeanne', 'DURAND', 'female'), [$d]);
$m = $F($c, $d, [], 1834, 'dispense du second degré de consanguinité');
$pdo->prepare('INSERT INTO event_witnesses(event_id,person_id,note) VALUES(?,?,?)')->execute([$m, $b, 'témoin, oncle paternel']);
$s = $P('Louis', 'MAZAUD', 'male', 1772); $F($P('Pierre', 'MAZAUD', 'male', 1740, 1810), $P('Jeanne', 'MAZAUD', 'female', 1745, 1812), [$s]);`;
(async () => {
    const R = require('./robot-maladroit.js'), B = await R.start({base: 'vide', browser: false, seed: SEED});
    const get = async q => (await fetch(`${B.url}api.php?${q}`)).json(), rev = k => get(`action=apa_revue&cle=${k}&r=%7B%7D`), ask = (q, p) => get(`action=apa_question&q=${q}&p=${encodeURIComponent(JSON.stringify(p))}`);
    try {
        const avant = JSON.stringify(B.sql('SELECT (SELECT COUNT(*) FROM persons), (SELECT COUNT(*) FROM events), (SELECT COUNT(*) FROM sqlite_master)'));
        const r = {}; for (const k of ['motif', 'conseil', 'dispense', 'mariage', 'temoins', 'secours']) r[k] = await rev(k);
        const nom = (k, x) => r[k].lignes.find(l => l.nom === x);
        t('motif', 'revue : fils dont le père est mort avant le tirage', () => assert.match(nom('motif', 'Jean VALOMBRE').phrase, /Classe 1832/));
        t('conseil', 'revue : orphelin avant 21 ans', () => assert.match(nom('conseil', 'Jean VALOMBRE').phrase, /^Âge à la mort de Paul.* : 3\. Cherche le conseil/));
        t('dispense', 'revue : la dispense et l’ancêtre commun', () => { const l = nom('dispense', 'Jean VALOMBRE'); assert.strictEqual(l.degre, 'prob'); assert.strictEqual(l.ouvrir.v.deg, '2-2'); assert.ok(l.ouvrir.avec > 0); });
        t('mariage', 'revue : les époux sans jour de naissance', () => assert.ok(r.mariage.lignes.length >= 2));
        t('temoins', 'revue : le témoin et son lien', () => assert.deepStrictEqual(r.temoins.lignes[0].ouvrir.v.tem, [{nom: 'Luc VALOMBRE', lien: 'op', cote: 'epoux'}]));
        t('secours', 'revue : l’âge de servir en 1794', () => assert.match(nom('secours', 'Louis MAZAUD').phrase, /22 ans en 1794/));
        const six = await ask('six_noms', {noms: ['Valombre Luc', 'Personne Inconnue']}), br = await ask('branches', {h: 'Jean VALOMBRE', f: 'VALOMBRE Marie', a: 2, b: 2}), te = await ask('temoins_ailleurs', {noms: ['Luc Valombre']}), su = await ask('suite', {id: 0});
        t('conseil', 'question : les noms dans la base', () => assert.deepStrictEqual(six.lignes.map(x => x.nom), ['Luc VALOMBRE']));
        t('dispense', 'question : le couple commun', () => { assert.strictEqual(br.commun.length, 2); assert.deepStrictEqual([br.commun[0].a, br.commun[0].b], [2, 2]); });
        t('temoins', 'question : les actes d’un témoin', () => assert.strictEqual(te.lignes[0].n, 1));
        t('conseil', 'question : personne inconnue, rien', () => assert.deepStrictEqual(su.remariages, []));
        t('motif', 'lecture seule : rien n’a changé', () => assert.strictEqual(JSON.stringify(B.sql('SELECT (SELECT COUNT(*) FROM persons), (SELECT COUNT(*) FROM events), (SELECT COUNT(*) FROM sqlite_master)')), avant));
    } finally { await B.stop(); }
    console.log(`${mal ? '✗' : '✓'} ${n - mal}/${n} vérifications (${Object.entries(vu).map(([k, x]) => `${k} ${x}`).join(', ')})`);
    process.exit(mal ? 1 : 0);
})().catch(e => { console.error(e.message || e); process.exit(1); });
