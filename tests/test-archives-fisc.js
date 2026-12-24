/* 🗃 « Les archives qui parlent » : le fisc et le bureau de l’enregistrement (six lectures).
 * Les conclusions sans navigateur ; les revues et les questions sur une base d’essai inventée (serveur à soi, sans navigateur).
 * node tests/test-archives-fisc.js */
'use strict';
const assert = require('assert');
const fs = require('fs');
const E = require('./archives-essai.js');
const K = E.K;
E.charger();

let n = 0, ko = 0;
const t = async (nom, f) => { n++; try { await f(); } catch (e) { ko++; console.log(`✗ ${nom}\n   ${String(e.message).split('\n').slice(0, 4).join('\n   ')}`); } };
const d = cle => K.avoir(cle);
const lire = (cle, v, ctx, r) => { const D = d(cle), c = ctx || (D.exempleCtx ? K.contexte(D.exempleCtx()) : K.contexte({})); return K.lancer(D, v, {...c, R: K.reglages(D, r || {})}); };
const ex = (cle, plus) => ({...d(cle).exemple(), ...plus});
const c = (r, id) => r.conclusions.find(x => x.id === id);
const propre = r => assert.doesNotMatch(JSON.stringify(r), /undefined|NaN|\[object|\{\w+\}/);

(async () => {
    for (const cle of ['declaration', 'encadrer', 'tables', 'comparer', 'avant1791', 'enregistre']) {
        await t(`${cle} : définition complète, exemple et champs vidés sans défaut`, () => assert.deepStrictEqual(E.verifier(d(cle)), []));
    }

    /* 1. la déclaration */
    await t('declaration : un tiers, un tiers, deux sixièmes du même nom : trois enfants, l’un déjà mort', () => {
        const r = lire('declaration', ex('declaration')); propre(r);
        assert.strictEqual(c(r, 'enfants').titre, '3 enfants, et pas 2'); assert.match(c(r, 'enfants').phrase, /c’était un fils/); assert.strictEqual(c(r, 'total').degre, 'sur'); assert.match(r.phrase, /au moins 3 enfants/);
    });
    await t('declaration : une part oubliée : « Il manque », et la branche à relire', () => {
        const v = ex('declaration'); v.her = v.her.slice(0, 3);
        const x = c(lire('declaration', v), 'total'); assert.strictEqual(x.degre, 'att'); assert.match(x.titre, /Il manque 1\/6/); assert.match(x.phrase, /Pierre/);
    });
    await t('declaration : des parts qui dépassent le tout, ou illisibles, sont signalées', () => {
        const v = ex('declaration'); v.her = [{nom: 'Jean Durand', part: '2/3'}, {nom: 'Marie Durand', part: '2/3'}];
        assert.strictEqual(c(lire('declaration', v), 'total').titre, 'Une part est mal lue');
        v.her = [{nom: 'Jean Durand', part: 'un peu'}]; const r = lire('declaration', v); assert.ok(c(r, 'part-1')); assert.ok(c(r, 'aucune')); propre(r);
    });
    await t('declaration : en retard ; le délai réglé change la conclusion', () => {
        const v = ex('declaration', {decl: '28 août 1824'});
        assert.strictEqual(c(lire('declaration', v), 'delai').titre, 'Déclarée en retard'); assert.strictEqual(c(lire('declaration', v, null, {delai: 12}), 'delai').degre, 'sur');
    });
    await t('declaration : déclarée avant la mort, ou avant 1791 : on le dit', () => {
        assert.strictEqual(c(lire('declaration', ex('declaration', {decl: '1 janvier 1824'})), 'delai').degre, 'att');
        assert.ok(c(lire('declaration', ex('declaration', {decl: '3 mai 1780', mort: '1 mai 1780'})), 'avant'));
    });
    await t('declaration : une fiche qui contredit la date de mort', () => {
        const x = K.contexte({personne: {first: 'Léonard', last: 'DURAND', gender: 'male', deces: {y: 1830, date: '1830'}}});
        assert.strictEqual(c(lire('declaration', ex('declaration'), x), 'fiche').degre, 'att');
    });
    await t('declaration : 20 fois le revenu ; « jamais » retire le calcul', () => {
        assert.match(c(lire('declaration', ex('declaration')), 'valeur').titre.replace(/\s/g, ''), /^1400francs/); assert.ok(!c(lire('declaration', ex('declaration'), null, {calc: 'jamais'}), 'valeur'));
    });
    await t('declaration : l’usufruit est compté à part, les parts ne changent pas', () => {
        const r = lire('declaration', ex('declaration', {usuf: 'moitie', conj: 'Jeanne Lacombe'})); assert.match(c(r, 'usufruit').phrase, /Jeanne Lacombe/); assert.strictEqual(c(r, 'total').degre, 'sur');
    });
    await t('declaration : le dessin suit les réglages', () => {
        const D = d('declaration'), x = K.contexte(D.exempleCtx()), dessin = r => D.dessin(K.valeurs(D, ex('declaration'), x), {...x, R: K.reglages(D, r)});
        assert.strictEqual(dessin({}).forme, 'arbre'); assert.strictEqual(dessin({sens: 'couche'}).forme, 'libre'); assert.strictEqual(dessin({dessin: 'liste'}).forme, 'barres'); assert.strictEqual(dessin({dessin: 'deux'}).length, 2); assert.strictEqual(dessin({dessin: 'aucun'}), null);
    });

    /* 2. encadrer */
    await t('encadrer : la lecture sans résultat écarte ses années', () => {
        const r = lire('encadrer', ex('encadrer')); propre(r);
        assert.match(c(r, 'mort').phrase, /4 années écartées/); assert.strictEqual(c(r, 'mort').degre, 'prob'); assert.match(c(r, 'prochain').titre, /1820–1824/); assert.ok(c(r, 'mort').actions.some(a => a.a === 'vu'));
    });
    await t('encadrer : la marge réglée garde les années au bord du volume', () => {
        assert.match(c(lire('encadrer', ex('encadrer'), null, {marge: 1}), 'mort').phrase, /3 années écartées/);
    });
    await t('encadrer : deux années à l’envers, ou avant 1791 : pas de conclusion inventée', () => {
        for (const v of [ex('encadrer', {de: 1830, a: 1820}), ex('encadrer', {de: 1760, a: 1770}), ex('encadrer', {de: ''})]) { const r = lire('encadrer', v); assert.strictEqual(r.conclusions.length, 1); assert.strictEqual(r.phrase, ''); propre(r); }
    });
    await t('encadrer : trouvé : une conclusion sûre et le bloc du fisc à ouvrir', () => {
        const v = ex('encadrer'); v.vols[2].etat = 'trouve'; const r = lire('encadrer', v); assert.strictEqual(c(r, 'trouve').degre, 'sur'); assert.ok(c(r, 'trouve').actions.some(a => a.a === 'moi')); assert.match(r.phrase, /volume 1820–1824/);
    });
    await t('encadrer : tout lu sans rien : pas de décès dans ce bureau', () => {
        const v = ex('encadrer'); v.vols.forEach(x => { x.etat = 'rien'; }); const r = lire('encadrer', v); assert.strictEqual(c(r, 'mort').titre, 'Pas de décès dans ce bureau'); assert.ok(c(r, 'mort').actions.some(a => a.a === 'piste'));
    });
    await t('encadrer : un volume à moitié compte si la lettre du nom est lue, sauf réglage contraire', () => {
        const v = ex('encadrer'); Object.assign(v.vols[2], {etat: 'moitie', lettres: 'A à L'});
        assert.match(c(lire('encadrer', v), 'mort').phrase, /9 années écartées/); assert.match(c(lire('encadrer', v, null, {demi: 'jamais'}), 'mort').phrase, /4 années écartées/);
    });
    await t('encadrer : la frise change avec le réglage', () => {
        const D = d('encadrer'), x = K.contexte(D.exempleCtx()), dessin = r => D.dessin(K.valeurs(D, ex('encadrer'), x), {...x, R: K.reglages(D, r)});
        assert.strictEqual(dessin({}).forme, 'libre'); assert.strictEqual(dessin({vue: 'decennies'}).forme, 'chemin');
    });

    /* 4. les tables */
    await t('tables : le contrat annonce le mariage et remplit l’événement', () => {
        const r = lire('tables', ex('tables')); propre(r); assert.match(c(r, 'mariage-1').phrase, /avril 1812/); assert.ok(c(r, 'contrat-1').actions.some(a => a.a === 'evt' && a.tag === 'MARC')); assert.match(r.phrase, /14 janvier 1812/);
    });
    await t('tables : le délai réglé change la fourchette du mariage', () => assert.match(c(lire('tables', ex('tables'), null, {d_contrat: 12}), 'mariage-1').phrase, /janvier 1813/));
    await t('tables : testament, donation, vente, partage, bail', () => {
        const x = {testament: ['mort-1', {date: '3 mai 1819', n1: 'Lacombe Jeanne'}], donation: ['enfants-1', {date: '2 mai 1819', n1: 'Mazaud Pierre', n2: 'ses trois enfants', nb: 3}], vente: ['terre-1', {date: '11 novembre 1822', n1: 'Mazaud Pierre', n2: 'Durand Léonard'}],
            partage: ['mort-1', {date: '20 février 1825', n1: 'Jean, Marie, Pierre et Anne Mazaud', n2: 'feu Pierre Mazaud'}], bail: ['recensement-1', {date: '25 mars 1831', n1: 'Valombre Louis', n2: 'Mazaud Jean', duree: 9}]};
        for (const [table, [id, l]] of Object.entries(x)) { const r = lire('tables', {table, l: [l]}); propre(r); assert.ok(c(r, id), `${table} : ${r.conclusions.map(y => y.id)}`); assert.match(r.phrase, /\S/); }
    });
    await t('tables : date illisible, date d’avant 1791, date après 1865', () => {
        const l = date => lire('tables', {table: 'vente', l: [{date, n1: 'A B'}]});
        assert.ok(c(l('le jour des rois'), 'date-1')); assert.ok(c(l('3 mai 1780'), 'avant-1')); assert.ok(c(l('3 mai 1870'), 'apres1865')); assert.ok(!c(lire('tables', {table: 'vente', l: [{date: '3 mai 1870', n1: 'A B'}]}, null, {avert_1865: false}), 'apres1865'));
    });
    await t('tables : rien d’écrit, et une table à soi', () => {
        assert.strictEqual(lire('tables', {table: 'contrat', l: []}).phrase, '');
        const r = lire('tables', {table: 't0', l: [{date: '1 mai 1820', n1: 'Durand Jean'}]}, null, {mes_tables: [{nom: 'Tutelles', col1: 'Mineur', sens: 'avant', mois: 12, concl: 'Un parent est mort'}]});
        assert.strictEqual(c(r, 'mien-1').titre, 'Un parent est mort'); assert.match(c(r, 'mien-1').phrase, /mai 1819/); propre(r);
    });
    await t('tables : plusieurs lignes collées sont rangées en colonnes', () => {
        const l = d('tables').outils.coller('Mazaud Pierre ; Lacombe Jeanne ; Mᵉ Valombre ; 14 janvier 1812'); assert.deepStrictEqual(l[0], {date: '14 janvier 1812', n1: 'Mazaud Pierre', n2: 'Lacombe Jeanne', notaire: 'Mᵉ Valombre'});
    });

    /* 6. comparer */
    await t('comparer : qui laisse le plus, qui manque', () => {
        const r = lire('comparer', ex('comparer')); propre(r); assert.match(c(r, 'plus').titre, /Jean MAZAUD/); assert.match(c(r, 'plus').phrase, /3,3 fois/); assert.match(c(r, 'absents').titre, /Anne MAZAUD/); assert.match(r.phrase, /Pas dans la table/);
    });
    await t('comparer : le réglage de l’écart change la conclusion', () => assert.match(c(lire('comparer', ex('comparer'), null, {ecart: 5}), 'plus').phrase, /presque comme/));
    await t('comparer : homonymes, somme oubliée, une seule ligne', () => {
        const r = lire('comparer', {l: [{nom: 'Mazaud Jean', somme: 10}, {nom: 'Mazaud Jean', somme: 20}, {nom: 'Mazaud Anne'}]}); assert.ok(c(r, 'homonymes')); assert.ok(c(r, 'sansomme'));
        assert.strictEqual(lire('comparer', {l: [{nom: 'Mazaud Jean', somme: 10}]}).phrase, '');
    });
    await t('comparer : les enfants morts petits, et les vivants, ne comptent pas', () => {
        const v = {l: [{nom: 'A Un', somme: 10}, {nom: 'B Deux', somme: 20}, {nom: 'C Petit', age: 3, somme: 0}, {nom: 'D Vivant', somme: 99, qui: {id: 7, n: 'D'}}]};
        const x = K.contexte({gens: {7: {id: 7, n: 'x', cachee: true}}}), r = lire('comparer', v, x); assert.ok(c(r, 'petits')); assert.doesNotMatch(JSON.stringify(r), /Vivant|VIVANT/); assert.ok(!c(lire('comparer', v, x, {petits: true}), 'petits'));
    });
    await t('comparer : au village, le rang de l’ancêtre ; absent de la page, on le dit', () => {
        const l = [{nom: 'Durand Léonard', somme: 1400}, {nom: 'Lacombe Jeanne', somme: 120}, {nom: 'Mazaud Pierre', etat: 'neant'}], x = K.contexte({nom: 'Pierre MAZAUD'});
        assert.match(c(lire('comparer', {qui: 'village', l}, x), 'rang').titre, /3e sur 3/); assert.strictEqual(c(lire('comparer', {qui: 'village', l}, K.contexte({nom: 'Anne ROUX'})), 'rang').degre, 'att');
    });
    await t('comparer : le dessin suit les réglages', () => {
        const D = d('comparer'), x = K.contexte({}), dessin = r => D.dessin(K.valeurs(D, ex('comparer'), x), {...x, R: K.reglages(D, r)});
        assert.strictEqual(dessin({}).forme, 'barres'); assert.strictEqual(dessin({forme: 'points'}).forme, 'courbe'); assert.strictEqual(dessin({forme: 'maisons'}).forme, 'libre');
    });

    /* 8. avant 1791 */
    await t('avant1791 : le centième denier payé par un neveu', () => {
        const r = lire('avant1791', ex('avant1791')); propre(r); assert.match(c(r, 'bien').titre.replace(/\s/g, ' '), /1 200 livres/); assert.match(c(r, 'mort').titre, /LACOMBE/); assert.strictEqual(c(r, 'mort').degre, 'prob'); assert.match(r.phrase, /avant le 8 mai 1762/);
    });
    await t('avant1791 : un enfant qui paie est signalé ; un acheteur, c’est une vente', () => {
        assert.strictEqual(c(lire('avant1791', ex('avant1791', {qui: 'enfant'})), 'mort').degre, 'att'); assert.strictEqual(c(lire('avant1791', ex('avant1791', {qui: 'acheteur'})), 'mort').titre, 'Une vente, pas un héritage');
    });
    await t('avant1791 : hors des années du registre, on le dit', () => {
        for (const [an, q] of [[1650, 'controle'], [1695, 'centieme'], [1800, 'controle']]) { const r = lire('avant1791', {an, q}); assert.ok(c(r, 'registre')); assert.strictEqual(r.phrase, ''); propre(r); }
        assert.ok(c(lire('avant1791', {q: 'controle'}), 'an'));
    });
    await t('avant1791 : contrôle et insinuation', () => {
        const r = lire('avant1791', {an: 1750, q: 'controle', acte: 'contrat', nom1: 'Durand Jean', notaire: 'Valombre', date: '3 juin'}); assert.strictEqual(c(r, 'acte').degre, 'sur'); propre(r);
        const s = lire('avant1791', {an: 1750, q: 'insinuation', acte: 'testament', nom1: 'Durand Jean'}); assert.ok(c(s, 'mort')); propre(s);
    });
    await t('avant1791 : le réglage « tribunal » ajoute sa conclusion ; sols et deniers comptés', () => {
        assert.ok(!c(lire('avant1791', ex('avant1791')), 'tribunal')); assert.ok(c(lire('avant1791', ex('avant1791'), null, {tribunal: true}), 'tribunal'));
        assert.match(c(lire('avant1791', ex('avant1791', {sols: 10}), null, {monnaie: 'lsd'}), 'bien').titre.replace(/\s/g, ' '), /1 250 livres/);
    });

    /* 23. enregistré à */
    await t('enregistre : neuf jours après : dans les délais ; douze : autre commune ; vingt : en retard', () => {
        const x = enr => c(lire('enregistre', ex('enregistre', {enr})), 'delai');
        assert.strictEqual(x('12 mai 1824').degre, 'sur'); assert.strictEqual(x('15 mai 1824').degre, 'prob'); assert.strictEqual(x('23 mai 1824').degre, 'att'); assert.strictEqual(x('1 mai 1824').degre, 'att');
        propre(lire('enregistre', ex('enregistre')));
    });
    await t('enregistre : le délai réglé change la conclusion', () => assert.strictEqual(c(lire('enregistre', ex('enregistre', {enr: '23 mai 1824'}), null, {d_ici: 30}), 'delai').degre, 'sur'));
    await t('enregistre : un testament se compte depuis la mort, pas depuis sa signature', () => {
        const v = ex('enregistre', {q: 'testament', act: '1 mai 1810', mort: '2 avril 1824'}); assert.strictEqual(c(lire('enregistre', v), 'delai').degre, 'sur');
        assert.strictEqual(c(lire('enregistre', {...v, mort: '2 janvier 1823'}), 'delai').degre, 'att');
    });
    await t('enregistre : la petite ligne écrite est lue', () => {
        const p = d('enregistre').outils.petite('Enregistré à Villeneuve le 12 mai 1824 fo 32 vo case 4, reçu cinq francs.');
        assert.deepStrictEqual(p, {bur: 'Villeneuve', enr: '12 mai 1824', fol: '32 vo', cas: '4', droit: 'cinq francs'});
        const r = lire('enregistre', {q: 'vente', ligne: 'Enregistré à Villeneuve le 12 mai 1824 fo 32 case 4'}); assert.match(c(r, 'resume').phrase, /folio 32, case 4/); assert.ok(c(r, 'lu'));
    });
    await t('enregistre : le droit comparé au prix ; hors des taux écrits, on le demande', () => {
        const v = ex('enregistre', {act: '3 mai 1810', enr: '12 mai 1810', prix: 1000, droit: '40 francs'}); assert.match(c(lire('enregistre', v), 'droit').phrase, /va avec le prix/);
        assert.match(c(lire('enregistre', {...v, act: '1 mai 1830', enr: '5 mai 1830'}), 'droit').titre, /Taux à écrire/);
    });

    /* la base entière : revues et questions, sur une famille inventée */
    await t('serveur : les six revues et les cinq questions, sans erreur, et sans les vivants', async () => {
        const R = require('./robot-maladroit.js');
        const B = await R.start({base: 'famille', browser: false, seed: `require_once 'lib/successions.php'; successions_schema($pdo);
            $T = fn($g) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$g' LIMIT 1")->fetchColumn();
            $anne = (int) $pdo->query("SELECT id FROM persons WHERE first_name='Anne'")->fetchColumn();
            $pdo->exec("INSERT INTO events(scope,person_id,event_type_id,date_text,year) VALUES('person',$anne,".$T('DEAT').",'1900',1900)");
            $pdo->exec("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES('Louis','VALOMBRE','male','deceased')"); $l = (int) $pdo->lastInsertId();
            $pdo->exec("INSERT INTO events(scope,person_id,event_type_id,date_text,year) VALUES('person',$l,".$T('DEAT').",'1762',1762)");
            save_succession($pdo, ['kind' => 'testament', 'title' => 'Testament', 'date_text' => '3 mai 1830', 'office_text' => 'bureau de Tulle', 'people' => ['main' => 1]]);
            $pdo->exec("INSERT INTO probate_inventories(person_id,date_text,year,currency) VALUES(1,'1861',1861,'franc')"); $i = (int) $pdo->lastInsertId();
            $pdo->exec("INSERT INTO probate_items(inventory_id,value,category) VALUES($i,120,'meubles')");`});
        try {
            const get = async q => { const r = await fetch(`${B.url}api.php?${q}`), x = await r.text(); try { return JSON.parse(x); } catch (_) { throw new Error(`${q} : ${x.slice(0, 300)}`); } };
            const rev = async cle => { const x = await get(`action=apa_revue&cle=${cle}&r=%7B%7D`); assert.strictEqual(x.pret, true, `${cle} ${JSON.stringify(x).slice(0, 200)}`); assert.doesNotMatch(JSON.stringify(x), /\{\w+\}/); return x.lignes; };
            for (const cle of ['declaration', 'encadrer', 'tables', 'comparer', 'avant1791', 'enregistre']) { const l = await rev(cle); assert.ok(l.length, `${cle} : aucune ligne`); const x = l[0], D = d(cle), ctx = K.contexte({nom: x.nom}); propre(K.lancer(D, x.ouvrir.v, ctx)); }
            const q = async (nom, p) => get(`action=apa_question&q=${nom}&p=${encodeURIComponent(JSON.stringify(p))}`);
            assert.strictEqual((await q('declaration_inventaire', {id: 1})).lignes[0].total, 120);
            assert.ok(Array.isArray((await q('encadrer_memes', {de: 1800, a: 1950, id: 1})).lignes));
            assert.strictEqual((await q('comparer_lieux', {noms: ['Tulle', 'Nulle part']})).lieux.length, 1);
            assert.ok(Array.isArray((await q('avant1791_tribunal', {lieu: 'Tulle', id: 0})).lignes));
            assert.strictEqual((await q('enregistre_bureau', {bureau: 'Tulle'})).lignes.length, 1);
            const log = fs.readFileSync(B.logFile, 'utf8').split('\n').filter(x => /PHP (Fatal|Warning|Notice|Deprecated)/.test(x)); assert.deepStrictEqual(log.slice(0, 3), []);
        } finally { await B.stop(); }
    });

    console.log(`${n - ko}/${n} essais passent`); process.exit(ko ? 1 : 0);
})();
