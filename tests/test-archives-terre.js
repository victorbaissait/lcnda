/* 🗃 Les archives qui parlent : les listes, la terre et les copies (idées 10, 13, 15, 16, 17, 24, 25, 26). Sans navigateur. */
'use strict';
const K = require('../assets/js/app-archives-parlent-core.js');
require('../assets/js/app-archives-terre.js');
const {start} = require('./robot-maladroit.js');
let n = 0; const ko = [];
const ok = (nom, x) => { n++; if (!x) ko.push(nom); };

const perso = (o = {}) => ({id: 1, first: 'Pierre', last: 'MAZAUD', gender: 'male', n: 'Pierre MAZAUD', ...o});
function lire(cle, v, {ctx = {}, r = {}} = {}) {
    const d = K.avoir(cle), c = K.contexte({personne: perso(), lieu: {id: 0, n: 'Villeneuve'}, annee: 2026, ...ctx});
    c.R = K.reglages(d, r);
    const vals = K.valeurs(d, v, c), res = K.lancer(d, vals, c);
    const by = id => res.conclusions.find(x => x.id === id);
    const txt = JSON.stringify(res) + JSON.stringify(d.registre(vals, c));
    ok(`${cle} : ni erreur ni trou`, !res.erreur && !/undefined|NaN|\bnull null\b/.test(res.phrase + res.conclusions.map(x => x.titre + x.phrase).join(' ')));
    return {...res, by, txt, d, ctx: c, v: vals, ids: res.conclusions.map(x => x.id)};
}
const ex = cle => { const d = K.avoir(cle); return {d, v: d.exemple(), ctx: d.exempleCtx()}; };
const annees = l => ({annees: l.map(([an, dit, somme]) => ({an, dit, somme}))});

/* 10. les listes */
let r = lire('listes', ex('listes').v);
ok('listes : la veuve encadre la mort', r.by('mort')?.titre === 'Mort entre 1773 et 1774' && r.by('mort').degre === 'prob');
ok('listes : évènement entre les deux années', r.by('mort').actions.some(a => a.tag === 'DEAT' && /1773.*1774/.test(a.date)));
ok('listes : la baisse', r.ids.includes('baisse'));
ok('listes : seuil à 0, plus de baisse', !lire('listes', ex('listes').v, {r: {seuil: 0}}).ids.includes('baisse'));
r = lire('listes', annees([[1771, 'nom'], [1775, 'veuve']]));
ok('listes : trou de 4 ans, moins sûr', r.by('mort').degre === 'voir');
r = lire('listes', annees([[1771, 'nom'], [1772, 'nom']]), {ctx: {personne: perso({deces: {y: 1771}})}});
ok('listes : inscrit après sa mort', r.by('fiche')?.degre === 'att');
ok('listes : femme sur la garde', lire('listes', {liste: 'garde', ...annees([[1840, 'nom']])}, {ctx: {personne: perso({gender: 'female'})}}).by('femme')?.degre === 'att');
ok('listes : vide', lire('listes', {}).ids.join() === 'lire');
ok('listes : cens après 1848', lire('listes', {liste: 'cens', ...annees([[1850, 'nom', 300]])}).by('cens').degre === 'att');

/* 13. les comptes */
r = lire('comptes', ex('comptes').v);
ok('comptes : veuve, héritage, vente', r.by('p2').degre === 'prob' && /héritage/.test(r.by('p3').phrase) && /vente/.test(r.by('p4').phrase));
ok('comptes : total', r.by('total').titre === '4 comptes en 18 ans');
ok('comptes : écart réglé', /1826 et 1831/.test(lire('comptes', ex('comptes').v, {r: {ecart: 5}}).by('p2').phrase));
ok('comptes : un seul', lire('comptes', {comptes: [{nom: 'Mazaud Pierre'}]}).ids.join() === 'lire');
ok('comptes : vide', lire('comptes', {}).phrase === '');
ok('comptes : ordre faux', lire('comptes', {comptes: [{nom: 'A B', an: 1850}, {nom: 'C D', an: 1840}, {nom: 'E F'}]}).by('ordre')?.degre === 'att');
ok('comptes : avant le cadastre', lire('comptes', {comptes: [{nom: 'A B', an: 1700}, {nom: 'C D'}]}).ids.includes('epoque'));
ok('comptes : en remontant', /Mazaud Jean à Durand|de Mazaud Jean/.test(lire('comptes', {sens: 'remonter', comptes: [{nom: 'Durand Louis', an: 1849}, {nom: 'Mazaud Jean'}]}).phrase));
ok('comptes : coupée en deux', lire('comptes', {...ex('comptes').v, coupee: true, apres: 2, branche: [{nom: 'Valombre Jean', an: 1840}]}).ids.includes('coupe'));

/* 15. les voisins */
r = lire('voisins', ex('voisins').v);
ok('voisins : la veuve', r.by('v-n')?.degre === 'sur' && /veuve Lacombe/.test(r.by('v-n').titre));
ok('voisins : les héritiers', r.by('v-e')?.degre === 'prob');
ok('voisins : le chemin est un repère', !r.ids.includes('v-o') && r.ids.includes('repere'));
ok('voisins : repères réglés', lire('voisins', ex('voisins').v, {r: {reperes: 'ruisseau'}}).ids.includes('v-o'));
ok('voisins : sans année', lire('voisins', {n: 'Jean Valombre'}).by('an')?.degre === 'att');
ok('voisins : vide', lire('voisins', {}).ids.join() === 'lire');
r = lire('voisins', {n: 'Jeanne Mazaud', an: 1800}, {ctx: {pere: {id: 7, first: 'Jeanne', last: 'MAZAUD', gender: 'female', n: 'Jeanne MAZAUD', deces: {y: 1790}}}});
ok('voisins : mort avant l’acte', r.by('v-n')?.degre === 'att');
ok('voisins : deux terres qui se touchent', lire('voisins', {n: 'Jean Valombre', an: 1788, a_qui: 'Pierre Mazaud', autres: [{a_qui: 'Jean Valombre', s: 'Pierre Mazaud'}]}).ids.some(i => i.startsWith('touche-')));
ok('voisins : contour', !!K.avoir('voisins').outils.surParcelle({type: 'Polygon', coordinates: [[[2, 46], [2.01, 46], [2.01, 46.01], [2, 46]]]}, {}, 'x') && !K.avoir('voisins').outils.surParcelle(null, {}, 'x'));

/* 16. les hypothèques */
r = lire('hypotheques', ex('hypotheques').v);
ok('hypothèques : demande prête', r.by('demande').degre === 'sur' && r.by('demande').actions.some(a => a.a === 'courrier'));
ok('hypothèques : dette', lire('hypotheques', {...ex('hypotheques').v, q: 'd'}).ids.includes('emprunt'));
ok('hypothèques : sans case', lire('hypotheques', {qui: 'Mazaud Pierre', an: 1868}).ids.includes('table'));
ok('hypothèques : avant 1856', lire('hypotheques', {an: 1830}).by('avant')?.degre === 'att');
ok('hypothèques : réglage coupé', !lire('hypotheques', {an: 1830}, {r: {avant: false}}).ids.includes('avant'));
ok('hypothèques : avant 1799', lire('hypotheques', {an: 1750}).ids.includes('epoque'));
ok('hypothèques : avant sa naissance', lire('hypotheques', {an: 1820}, {ctx: {personne: perso({naissance: {y: 1840}})}}).ids.includes('ne'));
ok('hypothèques : vide', lire('hypotheques', {}).phrase === '');
ok('hypothèques : fiche échappée', !/<b>/.test(r.d.outils.ficheHtml({qui: '<b>x'}, r.ctx).html));

/* 17. les adresses */
const E = ex('adresses');
r = lire('adresses', E.v, {ctx: E.ctx});
ok('adresses : cinq recensements', r.by('recens').titre.startsWith('5 '));
ok('adresses : résidences', r.by('resid').actions.length === 3 && r.by('resid').degre === 'sur');
ok('adresses : suite réglée', lire('adresses', E.v, {ctx: E.ctx, r: {suite: 0}}).by('recens').titre.startsWith('3 '));
ok('adresses : femme', lire('adresses', E.v, {ctx: {personne: perso({gender: 'female'})}}).by('femme')?.degre === 'att');
ok('adresses : vide', lire('adresses', {}).ids.join() === 'rien');
ok('adresses : trop jeune', lire('adresses', E.v, {ctx: {personne: perso({naissance: {y: 1890}})}}).ids.includes('age'));
ok('adresses : après sa mort', lire('adresses', E.v, {ctx: {personne: perso({deces: {y: 1900}})}}).ids.includes('mort'));
ok('adresses : hors époque', lire('adresses', {adresses: [{an: 1800, com: {n: 'Montval'}}]}).ids.includes('epoque'));

/* 24. les copies */
r = lire('copies', ex('copies').v);
ok('copies : quatre restent', r.by('reste').titre.startsWith('4 '));
ok('copies : le vu est noté', r.by('vus').actions[0].a === 'vu');
ok('copies : assez réglé', lire('copies', ex('copies').v, {r: {assez: 1}}).by('reste').titre === 'Assez de copies vues');
ok('copies : tout vu', lire('copies', {q: 'naiss', an: 1842, vu: ['n_double', 'n_table', 'n_dossier', 'n_catho', 'n_deces']}, {ctx: {personne: perso({gender: 'female'})}}).by('reste').degre === 'sur');
ok('copies : sans année', lire('copies', {q: 'vente'}).by('an')?.degre === 'att');
ok('copies : avant tout', lire('copies', {q: 'naiss', an: 1600}).ids.join() === 'aucune');
ok('copies : naissance récente', lire('copies', {an: 1970}).ids.includes('recent'));
ok('copies : absentes', lire('copies', ex('copies').v, {r: {absentes: ['n_table']}}).by('reste').titre.startsWith('3 '));
const X = {towns: () => [], search: o => ({total: 1, rows: [{cote: '3 E 12', title: `Registre ${o.k}`}]})};
ok('copies : les cotes', /3 E 12/.test(r.d.outils.cotes(X, r.v, {...r.ctx, lieu: {n: 'Villeneuve', insee: '99001'}}).lignes[0].p));
ok('copies : sans commune', r.d.outils.cotes(X, r.v, {...r.ctx, lieu: null}).lignes.length === 0);

/* 25. l'Église */
const G = ex('eglise');
r = lire('eglise', G.v, {ctx: G.ctx});
ok('église : la cote de l’Ain', r.by('ou').titre === 'Ain : 111 J 1-1358' && r.by('ou').degre === 'sur');
ok('église : un jour', r.by('dates').phrase === '1 jour entre les deux.');
ok('église : parrains', r.by('parrains').actions[0].tag === 'BAPM');
ok('église : hors liste', /Pas dans la liste/.test(lire('eglise', {dep: 'x', an: 1812}).by('ou').titre));
ok('église : hors années', lire('eglise', {dep: '37', an: 1850}).by('ou').degre === 'att');
ok('église : récent, rien', lire('eglise', {...G.v, an: 1960, bapt: '', ne: ''}).ids.join() === 'recent');
ok('église : réglage cent', lire('eglise', {dep: '30', an: 1950}, {r: {cent: 60}}).ids.includes('ou'));
ok('église : sans année', lire('eglise', {}).by('an')?.degre === 'att');
ok('église : baptisé avant de naître', lire('eglise', {dep: '01', an: 1812, bapt: '1 mai 1812', ne: '11 mai 1812'}).by('dates').degre === 'att');
ok('église : autre prénom', lire('eglise', {...G.v, enfant: 'Jeanne'}, {ctx: G.ctx}).ids.includes('prenoms'));
ok('église : date illisible', !lire('eglise', {dep: '01', an: 1812, bapt: 'zzz', parrain: 'A B'}).conclusions.some(c => (c.actions || []).some(a => a.date === 'zzz')));

/* 26. l'an IV */
const A = ex('an4');
r = lire('an4', A.v, {ctx: A.ctx});
ok('an IV : trois naissances', r.by('naiss').titre === '3 naissances approchées');
ok('an IV : venu à 28 ans', /28 ans/.test(r.by('venu-2').phrase) && r.by('venu-2').actions.some(a => a.a === 'regarde'));
ok('an IV : venue jeune', /parents/.test(r.by('venu-3').phrase));
ok('an IV : mariages coupés', !lire('an4', A.v, {ctx: A.ctx, r: {mariages: false}}).by('venu-2').actions.some(a => a.a === 'regarde'));
ok('an IV : enfant inscrit', lire('an4', {habitants: [{nom: 'A B', age: 5}]}).by('enfants').degre === 'att');
ok('an IV : âge contre la fiche', lire('an4', {habitants: [{nom: 'Mazaud Pierre', age: 47}]}, {ctx: {personne: perso({naissance: {y: 1770}})}}).ids.includes('age-1'));
ok('an IV : arrivée impossible', lire('an4', {habitants: [{nom: 'A B', age: 20, arrive: 1700}]}).by('venu-1').degre === 'att');
ok('an IV : vide', lire('an4', {}).ids.join() === 'lire');
ok('an IV : comparaison', lire('an4', {...A.v, autres: [{nom: 'Mazaud Pierre', an: 1800}]}, {ctx: A.ctx, r: {listes: true}}).ids.includes('liste-1800'));

/* les revues et les questions, sur une petite base à soi */
const PHP = String.raw`require 'lib/bootstrap.php'; foreach (['cadastre','successions','regarde_la','archives_parlent','archives_terre'] as $f) require_once "lib/$f.php";
$pdo = db(); cadastre_schema($pdo); successions_schema($pdo); rla_ensure($pdo);
$tag = function(string $t) use ($pdo) { $s = $pdo->prepare('SELECT id FROM event_types WHERE gedcom_tag = ?'); $s->execute([$t]); $i = $s->fetchColumn(); if (!$i) { $pdo->prepare('INSERT INTO event_types(gedcom_tag,label) VALUES(?,?)')->execute([$t,$t]); $i = $pdo->lastInsertId(); } return (int)$i; };
$pdo->exec("INSERT INTO places(id,name,latitude,longitude,admin4_code) VALUES(901,'Villeneuve',46.0,2.0,'01001'),(902,'Montval',46.03,2.0,'01002'),(903,'Loin',47.5,2.0,'')");
$p = function($id,$f,$l,$g,$by,$dy,$mil=null) use ($pdo,$tag) { $pdo->prepare('INSERT INTO persons(id,first_name,last_name,gender,living_status,military_data) VALUES(?,?,?,?,?,?)')->execute([$id,$f,$l,$g,$dy?'deceased':'unknown',$mil ?? '']);
  foreach ([['BIRT',$by],['DEAT',$dy]] as [$t,$y]) if ($y) $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,year,date_text,place_id) VALUES('person',?,?,?,?,901)")->execute([$id,$tag($t),$y,(string)$y]); };
$p(901,'Pierre','MAZAUD','male',1750,1820); $p(902,'Jean','MAZAUD','male',1812,0); $p(903,'Louis','DURAND','male',1870,1940,json_encode(['localites_successives'=>'1894 Villeneuve'])); $p(904,'Marie','LACOMBE','female',1830,1900);
$pdo->exec("INSERT INTO families(id,partner1_id,partner2_id) VALUES(901,902,904)"); $pdo->exec("INSERT INTO events(scope,family_id,event_type_id,year) VALUES('family',901,".$tag('MARR').",1840)");
$pdo->exec("INSERT INTO cadastre_parcels(id,commune_name,section,numero,lieu_dit) VALUES(901,'Villeneuve','A','12','Le Mas')"); $pdo->exec("INSERT INTO cadastre_parcel_links(parcel_id,kind,target_id) VALUES(901,'person',901)");
$pdo->exec("INSERT INTO succession_acts(id,kind,title,year) VALUES(901,'vente','Vente',1838)"); $pdo->exec("INSERT INTO succession_people(act_id,person_id,zone) VALUES(901,902,'main')"); $pdo->exec("INSERT INTO succession_goods(act_id,kind,label) VALUES(901,'parcel','Le pré')");
$pdo->exec("INSERT INTO regarde_la(person_id,act,state) VALUES(904,'birth','none')");
`;

(async () => {
    const B = await start({base: 'une', browser: false});
    try {
        B.php(PHP);
        const get = async q => (await fetch(`${B.url}api.php?action=${q}`)).json();
        const compte = () => JSON.stringify(B.sql("SELECT (SELECT COUNT(*) FROM persons), (SELECT COUNT(*) FROM events), (SELECT COUNT(*) FROM cadastre_parcels), (SELECT COUNT(*) FROM succession_acts), (SELECT COUNT(*) FROM sqlite_master)"));
        const avant = compte(), o = {};
        for (const k of ['listes', 'comptes', 'voisins', 'hypotheques', 'adresses', 'copies', 'eglise', 'an4']) o[k] = await get(`apa_revue&cle=${k}&r=%7B%7D`);
        const Q = (nom, p) => get(`apa_question&q=${nom}&p=${encodeURIComponent(JSON.stringify(p))}`);
        o.geo = await Q('lieux_geo', {l: [{n: 'villeneuve'}, {id: '902'}, {n: 'x\' OR 1=1'}]});
        o.prox = await Q('communes_voisines', {id: 901, km: 10});
        o.listes4 = await Q('an4_listes', {noms: ['Mazaud Pierre', ['x']]});
        o.rec = await Q('voisins_rec', {noms: ['Jean Valombre'], an: 1788});
        const ecrit = compte() !== avant;
        const ids = k => (o[k].lignes || []).map(l => l.person_id);
        ok('revue listes', ids('listes').includes(902) && !ids('listes').includes(901));
        ok('revue comptes', ids('comptes').join() === '901' && /A 12 Le Mas/.test(o.comptes.lignes[0].phrase));
        ok('revue voisins', ids('voisins').includes(901) && ids('voisins').includes(902));
        ok('revue hypothèques', ids('hypotheques').join() === '902' && o.hypotheques.lignes[0].ouvrir.v.an === 1838);
        ok('revue adresses', ids('adresses').includes(903) && !ids('adresses').includes(904));
        ok('revue copies', ids('copies').join() === '904' && o.copies.lignes[0].ouvrir.v.q === 'naiss');
        ok('revue église', ids('eglise').includes(902) && o.eglise.lignes[0].ouvrir.v.dep === '01');
        ok('revue an IV', ids('an4').includes(901) && !ids('an4').includes(902));
        ok('question positions', o.geo.l[0].lat === 46 && o.geo.l[1].lat === 46.03 && o.geo.l[2].lat === null);
        ok('question voisines', o.prox.lignes.length === 1 && o.prox.lignes[0].n === 'Montval' && o.prox.lignes[0].km === 3);
        ok('question an IV', o.listes4.lignes.some(l => l.person_id === 901));
        ok('question recensements', Array.isArray(o.rec.lignes));
        ok('rien n’est écrit', !ecrit);
    } finally { await B.stop(); }
    console.log(ko.length ? `✗ ${ko.length} sur ${n} :\n - ${ko.join('\n - ')}` : `✓ ${n} essais`);
    process.exit(ko.length ? 1 : 0);
})().catch(e => { console.log('✗', e.message.slice(0, 600)); process.exit(1); });
