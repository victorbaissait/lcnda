#!/usr/bin/env node
/* 🧩 « Des trouvailles » : ce qu'une IA, un cousin, une association ou un forum a trouvé entre dans l'app, ligne par ligne.
 *  1. Le moteur (assets/js/app-trouvailles-core.js) : la consigne, la réponse lue même abîmée ou coupée, un message ordinaire, un tableau ;
 *     comparer à la fiche ; deux IA ; ce qui est coché d'avance (jamais une ligne sans preuve, jamais une personne peut-être vivante).
 *  2. Le serveur (lib/trouvailles.php) : lire n'écrit rien ; ranger, deux fois sans doublon, marquer « vu », écarter, retirer, tout reprendre ;
 *     refus clairs ; rien en consultation ; la marque jamais dans une fiche partagée ; une image prise seulement sur Gallica ou Wikimedia.
 *  3. Le lien (lien-ia.php, electron/lien-ia.js) : éteint au départ ; vrai relais, vrai programme MCP ; le jeton ne voyage pas ; demande
 *     rejouée, vieille, changée, venue d'un site ou vers une autre adresse : refusée ; une fiche se lit seulement si on l'a permis.
 *  4. L'écran, à 1440 px clair et 390 px sombre : coller, vérifier, images, enquête, ajouter, la marque sur la fiche, les cinq vues, tout reprendre.
 *   node tests/test-trouvailles.js          NO_BROWSER=1 : sans l'écran          TRV_SHOTS=<dossier> : garde des images */
'use strict';
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), crypto = require('crypto');
const {spawn, spawnSync} = require('child_process');
const root = path.join(__dirname, '..'), rd = f => fs.readFileSync(path.join(root, f), 'utf8');
const X = require('../assets/js/app-trouvailles-core.js'), R = require('./robot-maladroit.js');
let fails = 0, done = 0;
const t = async (name, fn) => { try { await fn(); done++; console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 7).join('\n  ')); } };
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAFklEQVR4nGP8z8DAwMDAxMDAwMDAAAANHQEDasKb6QAAAABJRU5ErkJggg==', 'base64');
const S0 = X.cleanSettings({}), rowsOf = o => X.parse(typeof o === 'string' ? o : JSON.stringify(o)).rows, list = L => ({format: 'lcnda-trouvailles', version: 1, trouvailles: L});
const TABLES = ['persons', 'events', 'sources', 'source_links', 'notes', 'research_journal', 'investigation_items', 'investigations', 'media', 'media_links', 'families', 'family_children', 'places', 'event_types', 'person_relations'];

async function moteur() {
    await t('la consigne dit la forme attendue, la langue et la phrase en plus ; le résumé ne part que si on le colle', async () => {
        const c = X.consigne(X.cleanSettings({lg: 'anglais', pl: 'Ajoute les témoins.'})); assert.match(c, /lcnda-trouvailles/); assert.match(c, /anglais/); assert.match(c, /Ajoute les témoins\./); assert.match(c, /sans_resultat/); assert.match(c, /pistes/);
        const r = X.resume(X.EXAMPLE_KNOWN); assert.match(r, /Léon MAZAUD/); assert.match(r, /1893/);
    });
    await t('la réponse abîmée se lit : guillemets courbes, virgule en trop, texte autour, deux blocs', async () => {
        const p = X.parse('Voilà :\n```json\n{ “format”: “lcnda-trouvailles”, “ia”: “Mistral”, “trouvailles”: [ {“type”: “naissance”, “date”: “14/03/1893”, “citation”: “Né le "quatorze" mars”, }, {“type”: “décès”, “date”: “1958-10-02”, }, ], }\n```\nBonne journée');
        assert.equal(p.ia, 'Mistral'); assert.deepEqual(p.rows.map(x => [x.type, x.date]), [['naissance', '14 mars 1893'], ['deces', '2 octobre 1958']]);
        const two = X.parse(JSON.stringify(list([{type: 'metier', texte: 'Maçon'}])) + '\n suite :\n' + JSON.stringify({trouvailles: [{type: 'residence', texte: 'Habite Tulle'}]})); assert.equal(two.rows.length, 2);
    });
    await t('la réponse coupée : les lignes entières sont gardées, et l’app le dit', async () => {
        const full = JSON.stringify(X.EXAMPLE, null, 1), p = X.parse(full.slice(0, 1500)); assert.equal(p.cut, true); assert.ok(p.rows.length >= 2 && p.rows.length < X.parse(full).rows.length); assert.equal(X.parse(full).cut, false);
    });
    await t('des clés en anglais, un tableau CSV, une conversation sans la consigne', async () => {
        const [a] = rowsOf('{"findings":[{"type":"birth","who":"Leon MAZAUD","date":"March 14, 1893","place":"Valombre","quote":"born 14 March 1893","source":"AD 99, 3 E 12/4, page 45"}]}'); assert.equal(a.type, 'naissance'); assert.equal(a.date, '14 mars 1893'); assert.equal(a.source.cote, '3 E 12/4');
        const c = X.parse('Date;Événement;Lieu;Cote\n14/03/1893;Naissance;Valombre;3 E 12\n1913;Métier;Tulle;\n'); assert.equal(c.how, 'tableau'); assert.equal(c.rows.length, 2);
        const m = X.parse('Bonjour, notre arrière-grand-père Jean MAZAUD est né le 14 mars 1893 à Valombre. Bises.'); assert.ok(m.rows.some(x => x.type === 'naissance' && x.date === '14 mars 1893' && /Valombre/.test(x.lieu)), JSON.stringify(m.rows).slice(0, 300));
        assert.equal(X.parse('Bonjour à tous, à bientôt.').rows.length, 0);
    });
    await t('un mail, une fiche copiée d’une base, une source écrite sous les faits', async () => {
        const m = X.parse('De : Paul DURAND <paul@example.org>\nEnvoyé : lundi 3 mars 2025 10:15\nObjet : ton arrière-grand-père\n\nLéon MAZAUD est mort le 2 octobre 1958 à Limoges.\nSource : registre des décès de Limoges, acte 45.\nAmitiés, Paul');
        assert.equal(m.from, 'Paul DURAND'); assert.equal(m.date, '2025-03-03'); assert.equal(m.rows.length, 1); assert.equal(m.rows[0].date, '2 octobre 1958'); assert.equal(m.rows[0].source.page, 'acte 45'); assert.ok(X.doubts(m.rows[0], null).some(x => /plus bas/.test(x)), 'la source écrite dessous est dite'); assert.ok(!/@/.test(JSON.stringify(m)), 'aucune adresse gardée'); assert.equal(m.personne.last, 'MAZAUD');
        const c = X.parse('Nom : Mazaud\nPrénoms : Léon, Pierre\nDate de naissance : 14 mars 1893\nLieu de naissance : Valombre\nDate de décès : 9 septembre 1916\nGrade : soldat de 2e classe\nProfession : maçon');
        assert.deepEqual(c.rows.map(r => [r.type, r.date, r.lieu, r.qui].join('|')), ['naissance|14 mars 1893|Valombre|Léon Pierre MAZAUD', 'deces|9 septembre 1916||Léon Pierre MAZAUD', 'militaire|||Léon Pierre MAZAUD', 'metier|||Léon Pierre MAZAUD']); assert.equal(c.personne.last, 'MAZAUD');
        const d = X.parse('[12/03/2025 18:42:10] Paul: Voilà pour Léon MAZAUD\n[12/03/2025 18:42:55] Paul: né le 14 mars 1893 à Valombre\n12/03/2025 18:44 - Lise: Merci !'); assert.deepEqual([d.from, d.date, d.rows.length, d.rows[0].texte], ['Paul', '2025-03-12', 1, 'Né le 14 mars 1893 à Valombre'], 'une discussion exportée : ni l’heure, ni le nom de chacun');
        const n = X.parse('**Naissance :** 14 mars 1893 à Valombre [1].\n**Mariage :** 8 février 1919 [2]\n\nSources\n[1] Archives départementales de la Corrèze, 3 E 45/12, vue 33\n[2] https://archives.example.org/m/4'); assert.deepEqual(n.rows.map(r => [r.type, r.vu, r.source.cote, r.source.adresse, /\[/.test(r.texte)].join('|')), ['naissance|image|3 E 45/12||false', 'mariage|site||https://archives.example.org/m/4|false'], 'les renvois [1] retrouvent leur source');
        const g = X.parse('Nom;Prénom;Naissance;Lieu de naissance;Décès;Lieu de décès;Lien\nMAZAUD;Marcel;1896;Valombre;1918;Verdun;frère\nMAZAUD;Anne;3 mai 1899;Naves;;;sœur'); assert.deepEqual(g.rows.map(r => [r.type, r.qui, r.lien, r.date].join('|')), ['personne|Marcel MAZAUD|frère|1896', 'personne|Anne MAZAUD|sœur|3 mai 1899'], 'un tableau de personnes'); const h = X.askOf({...g.rows[0], source: {titre: 'Livret'}, vu: 'livre'}, X.DEF, null).person; assert.deepEqual([h.birth, h.birth_place, h.death, h.death_place], ['1896', 'Valombre', '1918', 'Verdun']);
        assert.deepEqual(X.parse('Léon MAZAUD was born in 1893 in Valombre.\nI could not find anything in the Léonore database.\nNext steps: check the military register.\nNous avons consulté le recensement de 1906.').rows.map(r => r.k), ['fait', 'rien', 'piste', 'fait']);
        const neuf = {...X.parse('Son frère Marcel MAZAUD est né en 1990.').rows[0]}; assert.equal(X.maybeAlive(neuf), true, 'né il y a moins de 110 ans : peut-être vivant'); assert.equal(X.maybeAlive({...neuf, mort: true}), false, 'sauf si on dit que non'); assert.equal(X.checked(neuf, X.DEF), false);
        assert.equal(X.parse('Pour la suite, regarde bien\nBises, Paul').rows.length, 0, 'deux phrases avec une virgule ne sont pas un tableau');
    });
    await t('le message d’un cousin : chaque phrase va à la bonne personne', async () => {
        const say = (s, ...want) => assert.deepEqual(X.parse(s).rows.map(r => [r.type, r.qui, r.lien, r.date, r.sujet || ''].join('|')), want, s);
        say('Notre arrière-grand-père Jean MAZAUD est né le 14 mars 1893 à Valombre.', 'naissance|Jean MAZAUD||14 mars 1893|'); say('Son frère Marcel est mort en 1918 à Verdun.', 'personne|Marcel|frère|1918|'); say('Marcel MAZAUD, son frère, est né en 1896.', 'personne|Marcel MAZAUD|frère|1896|');
        say('Mon grand-père est né le 14 mars 1893.', 'naissance|||14 mars 1893|mon grand-père'); say('Son père était maçon à Tulle.', 'note||||'); say('Ma tante m’a dit qu’il était maçon à Limoges vers 1925.', 'metier|||vers 1925|');
        say('Jean MAZAUD, fils de Pierre MAZAUD et de Louise VALOMBRE, est né le 14 mars 1893.', 'personne|Pierre MAZAUD|père||Jean MAZAUD', 'personne|Louise VALOMBRE|mère||Jean MAZAUD', 'naissance|Jean MAZAUD||14 mars 1893|'); say('Il a épousé Jeanne DURAND, fille de Paul DURAND, le 8 février 1919.', 'mariage|Jeanne DURAND|conjoint|8 février 1919|');
        say('Mon grand-père Paul MAZAUD est né en 1912. Il a épousé Lise LACOMBE en 1935. Elle est née en 1914 à Naves.', 'naissance|Paul MAZAUD||1912|', 'mariage|Lise LACOMBE|conjoint|1935|Paul MAZAUD', 'naissance|Lise LACOMBE||1914|'); say('Marie LACOMBE est née en 1820 à Naves.', 'naissance|Marie LACOMBE||1820|'); say('Notre cousin Louis DURAND a les photos de 1912.', 'note||||');
        say('Après la mort de Marie en 1910, il se remarie avec Lise DURAND.', 'deces|Marie||1910|', 'mariage|Lise DURAND|conjoint||'); say('Il est né à Tulle et il est mort en 1958.', 'naissance||||', 'deces|||1958|'); say('Ses enfants : Paul, né en 1920, Lise (1923) et André.', 'personne|Paul|enfant|1920|', 'personne|Lise|enfant|1923|', 'personne|André|enfant||');
        say('Henri est parti en Argentine en 1889 avec sa sœur Anne.', 'personne|Anne|sœur||Henri', 'autre|||1889|Henri'); say('Né le 4 avril 1871 à Tulle, de Pierre MAZAUD, maçon, et de Marie VALOMBRE.', 'personne|Pierre MAZAUD|père||', 'personne|Marie VALOMBRE|mère||', 'naissance|||4 avril 1871|'); say('Annonce le décès de son frère Marcel en 1918.', 'personne|Marcel|frère|1918|');
        say('Marié le 8 février 1919 avec Jeanne DURAND, mort en 1958.', 'mariage|Jeanne DURAND|conjoint|8 février 1919|', 'deces|||1958|'); say('Il a épousé Jeanne DURAND, née en 1895 à Tulle, le 8 février 1919.', 'mariage|Jeanne DURAND|conjoint|8 février 1919|', 'naissance|Jeanne DURAND|conjoint|1895|'); say('Je suis la petite-fille de Marcel MAZAUD, né à Naves en 1896 et décédé à Tulle en 1971.', 'naissance|Marcel MAZAUD||1896|', 'deces|Marcel MAZAUD||1971|');
        const F = {name: 'Léon MAZAUD', events: [], links: [{role: 'fratrie', rel: 'frère', id: 7, name: 'Marcel MAZAUD', years: '1896–'}]}, M = X.parse('Son frère Marcel, né en 1896 à Naves, est mort en 1918 à Verdun.').rows[0], two = X.relative(M, F); assert.deepEqual([M.type, M.date, X.sideOf(M, F).lien.id], ['naissance', '1896', 7], 'un frère qui a déjà sa fiche : le fait va chez lui'); assert.deepEqual([two.type, two.date], ['deces', '1918']);
        X.relative(M, {name: 'X Y', events: [], links: []}); assert.equal(M.type, 'personne', 'une autre fiche choisie : la ligne redevient ce qui a été lu'); const N = X.parse('Son frère Marcel est né en 1880.').rows[0]; assert.equal(X.relative(N, F), null); assert.equal(N.type, 'personne', 'une autre naissance : on demande');
        const P = {name: 'Léon Pierre MAZAUD', events: [], links: []}; assert.equal(X.sideOf({k: 'fait', type: 'metier', qui: 'Pierre MAZAUD'}, P).name, 'Pierre MAZAUD', 'le père peut porter le second prénom'); assert.equal(X.sideOf({k: 'fait', type: 'metier', qui: 'Léon MAZAUD'}, P), null);
        const K = {name: 'Léon MAZAUD', events: [], links: [{role: 'enfant', gender: 'male', name: 'Paul MAZAUD', years: '1912–1980', rel: 'fils', id: 7}]}, one = s => { const [r] = X.parse(s).rows; X.facing(r, K); r.cmp = X.compare(r, K); r.tiers = !!X.otherThan(r, K); return r; };
        assert.equal(one('Son fils Paul est né en 1912.').cmp.s, 'pareil', 'reconnu dans sa famille par son prénom et son lien'); assert.equal(X.sideOf(one('Paul MAZAUD était instituteur en 1935.'), K).lien.id, 7); assert.equal(X.sideOf(one('Léon MAZAUD était maçon.'), K), null, 'son propre nom : c’est bien lui');
        const m = one('Paul DURAND a épousé Lise LACOMBE le 3 mai 1912 à Tulle, sources : AD 19, 3 E 12/4.'); assert.equal(m.tiers, true); assert.equal(X.checked(m, S0), false, 'la phrase parle de quelqu’un d’autre : pas coché'); assert.ok(X.doubts(m, K).some(x => /Paul DURAND/.test(x)));
    });
    await t('une réponse d’IA sans la consigne : ses titres, ses parenthèses et ses abréviations se lisent', async () => {
        const L = s => X.parse(s).rows.map(r => [r.type, r.qui, r.date, r.lieu].join('|'));
        assert.deepEqual(L('# Léon MAZAUD (1893–1958)\n\n🧍 **Identité**\n- Nom : MAZAUD\n- Prénoms : Léon\n- Né le : 14 mars 1893\n- À : Valombre\n\n⚔️ **Parcours militaire**\n- Classe : 1913\n- Matricule : 1204\n\n💍 Mariage\n- Date : 8 février 1919\n- Lieu : Limoges\n- Épouse : Jeanne DURAND\n\n⚰️ Décès\n- 2 octobre 1958, Limoges'), ['naissance|Léon MAZAUD|14 mars 1893|Valombre', 'militaire|||', 'mariage|Jeanne DURAND|8 février 1919|Limoges', 'deces||2 octobre 1958|Limoges']);
        assert.deepEqual(L('1893 (14 mars) – Naissance à Valombre\n1919 (8 février) – Mariage avec Jeanne DURAND, Limoges\nv. 1925 – Maçon à Limoges'), ['naissance||14 mars 1893|Valombre', 'mariage|Jeanne DURAND|8 février 1919|Limoges', 'metier||vers 1925|Limoges']);
        assert.deepEqual(L('Naissance\n14 mars 1893 à Valombre\nIl a eu trois frères.\nEn 1920 il part à Paris.\n1921, Paris'), ['naissance||14 mars 1893|Valombre', 'autre||1920|Paris', 'autre||1921|Paris'], 'un titre ne parle que de la ligne juste dessous');
        assert.deepEqual(L('Parents : Pierre MAZAUD, maçon, et Marie LACOMBE'), ['personne|Pierre MAZAUD||', 'personne|Marie LACOMBE||']); assert.ok(X.doubts(X.parse('Parents : Pierre MAZAUD et Marie LACOMBE').rows[0], null).some(x => /qui est le père/.test(x)));
        const [a] = X.parse('**Naissance** — 14 mars 1893, Valombre. Acte n° 12, AD Corrèze, 3 E 45/12, vue 33.').rows; assert.deepEqual([a.type, a.source.cote, a.source.page, a.vu], ['naissance', '3 E 45/12', 'Acte n° 12, vue 33', 'image'], 'la source écrite juste après va avec le fait');
        assert.deepEqual(['matricule 1204', 'acte n° 1893', 'vendu 1500 francs', 'apr. 1893', 'av. 1893', 'Apr. 1893', 'v. 1893'].map(x => X.dateText(X.findDates(x)[0]?.raw || '')), ['', '', '', 'après 1893', 'avant 1893', 'avril 1893', 'vers 1893'], 'un numéro n’est pas une année');
    });
    await t('une adresse qui n’est pas un site ne passe pas ; une date impossible se voit', async () => {
        for (const u of ['javascript:alert(1)', 'data:text/html,x', 'file:///etc/passwd']) assert.equal(rowsOf(list([{type: 'note', texte: 'x', source: {adresse: u}}]))[0].source.adresse, '', u);
        const [r] = rowsOf(list([{type: 'naissance', date: '31 février 1893', texte: 'Né'}])); assert.ok(X.doubts(r, null).length, 'le doute est dit');
    });
    await t('comparer à la fiche : pareil, plus précis, pas pareil, nouveau ; la fiche garde ce qu’elle a tant qu’on n’a pas choisi', async () => {
        const K = X.EXAMPLE_KNOWN, cmp = o => { const [r] = rowsOf(list([{vu: 'image', citation: 'x', source: {titre: 'Acte'}, ...o}])); r.cmp = X.compare(r, K); return r; };
        assert.equal(cmp({type: 'naissance', date: '4 mars 1893', lieu: 'Valombre-le-Haut'}).cmp.s, 'pareil'); assert.equal(cmp({type: 'residence', date: '1920', texte: 'Habite Tulle'}).cmp.s, 'nouveau');
        const e = cmp({type: 'naissance', date: '14 mars 1893'}); assert.equal(e.cmp.s, 'ecart'); assert.equal(X.choice(e, S0), 'both', 'au départ : les deux, chacune avec sa source'); assert.equal(X.choice(e, X.cleanSettings({df: 'mine'})), 'mine'); assert.equal(X.checked(cmp({type: 'naissance', date: '4 mars 1893', lieu: 'Valombre-le-Haut, Corrèze'}), S0), false); assert.equal(X.checked(cmp({type: 'naissance', date: '4 mars 1893'}), S0), false, 'déjà là : pas coché');
        assert.deepEqual([['1893', '14 mars 1893'], ['14 mars 1893', '1893'], ['14 mars 1893', '4 mars 1893'], ['1893-03-14', '14 mars 1893']].map(([a, b]) => X.dateCmp(a, b)), ['coarser', 'finer', 'apart', 'same']);
    });
    await t('coché d’avance : seulement ce qui a une source ; jamais « déduit », jamais une personne peut-être vivante', async () => {
        const st = (o, s = S0) => { const [r] = rowsOf(list([o])); r.cmp = X.compare(r, X.EXAMPLE_KNOWN); return [X.checked(r, s), X.destOf(r, s)]; };
        assert.deepEqual(st({type: 'metier', texte: 'Maçon', vu: 'image', source: {titre: 'Recensement', page: 'p. 3'}}), [true, 'fiche']); assert.deepEqual(st({type: 'metier', texte: 'Maçon', vu: 'deduit'}), [false, 'piste']); assert.deepEqual(st({type: 'metier', texte: 'Maçon'}), [false, 'piste']);
        assert.equal(st({type: 'personne', qui: 'Lise DURAND', lien: 'arrière-petite-fille', date: '1990', vivant: true, vu: 'site', source: {titre: 'Un site'}}, X.cleanSettings({co: 'tout'}))[0], false);
    });
    await t('deux IA : ce qu’elles disent toutes les deux, ce qui se contredit, ce qu’une seule affirme', async () => {
        const a = X.parse(JSON.stringify(list([{type: 'naissance', date: '14 mars 1893'}, {type: 'metier', texte: 'Maçon'}, {type: 'deces', date: '1958'}]))), b = X.parse(JSON.stringify(list([{type: 'naissance', date: '14 mars 1893'}, {type: 'deces', date: '1957'}]))), c = X.cross(a, b, 'Une', 'Deux');
        assert.equal(c.both, 1); assert.ok(c.against >= 1); assert.ok(c.one >= 1); assert.ok(c.rows.some(x => x.avis === 'deux')); assert.ok(c.rows.some(x => x.avis === 'contredit'));
    });
    await t('les images se reconnaissent à leur nom ou à la page de la source', async () => {
        const L = rowsOf(list([{type: 'militaire', texte: 'Incorporé', image: 'matricule-312.jpg', source: {titre: 'Registre', page: 'vue 312'}}, {type: 'note', texte: 'Autre', source: {titre: 'Lettre', page: 'p. 4'}}])), m = X.matchImages(['Matricule-312.JPG', 'vue_312.png', 'chat.png'], L);
        assert.deepEqual(m.map(x => x.rows), [[0], [], []], 'l’image nommée est là : une autre n’en prend pas la place'); assert.deepEqual(X.matchImages(['vue_312.png'], L)[0].rows, [0], 'sinon, la page de la source suffit');
    });
    await t('un texte énorme ou piégé ne bloque pas l’écran', async () => {
        const at = Date.now(); let big = ''; for (let i = 0; i < 20000; i++) big += `Phrase {numéro ${i}} avec une date 14 mars 1893 à Valombre [x] et du texte.\n`; assert.ok(X.parse(big).rows.length > 0); X.parse('{'.repeat(50000)); X.parse('[{"a":'.repeat(20000)); X.parse('a'.repeat(200000) + ' né le 12 mars 1893'); assert.ok(Date.now() - at < 20000, `${Date.now() - at} ms`);
    });
}

/** un navigateur sans écran : la même session, le même jeton anti-CSRF que l'app */
function client(send) {
    let cookie = '', csrf = '';
    const call = async (action, q = {}, body = null) => {
        const r = await send('/api.php?' + new URLSearchParams({action, ...q}), {method: body ? 'POST' : 'GET', headers: {...(cookie ? {cookie} : {}), ...(body ? {'content-type': 'application/json', 'x-csrf-token': csrf} : {})}, body: body ? JSON.stringify(body) : undefined});
        if (r.cookies.length) cookie = r.cookies.map(c => c.split(';')[0]).join('; '); let j; try { j = JSON.parse(r.text); } catch (_) { j = {brut: r.text.slice(0, 300)}; } return {...(j.result && typeof j.result === 'object' ? j.result : {}), ...j, http: r.status};
    };
    return {call, w: (op, o = {}) => call('trv_write', {}, {op, ...o}), start: async () => { csrf = (await call('bootstrap')).csrf; assert.ok(csrf, 'session'); }, csrf: v => { csrf = v; }};
}

async function serveur() {
    const img = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'trv-img-')), 'image.png'); fs.writeFileSync(img, PNG);
    const B = await R.start({base: 'famille', browser: false, env: {LCNDA_TEST_TRV_IMG: img}}), C = client(async (p, o) => { const r = await fetch(B.url.replace(/\/$/, '') + p, o); return {status: r.status, text: await r.text(), cookies: r.headers.getSetCookie?.() || []}; }), {call, w} = C, pid = B.ids.henri;
    const tables = () => B.sql("SELECT name FROM sqlite_master WHERE type='table'").map(x => x[0]), count = () => { const T = new Set(tables()); return Object.fromEntries(TABLES.map(k => [k, T.has(k) ? B.sql('SELECT count(*) FROM ' + k)[0][0] : 0])); };
    try {
        await C.start(); let base, known, rows, first;
        await t('lire n’écrit rien et ne crée aucune table', async () => {
            const n = tables().length; const s = await call('trv_state'); assert.equal(s.http, 200); assert.deepEqual([s.closed, s.lots, s.pending, s.todo], [false, [], 0, 0]);
            for (const [a, q] of [['trv_todo', {}], ['trv_marks', {id: pid}], ['trv_person', {id: pid}], ['trv_share', {id: pid}], ['trv_lien_etat', {}], ['person', {id: pid}]]) assert.equal((await call(a, q)).http, 200, a);
            assert.equal(tables().filter(x => /^trouvailles/.test(x)).length, 0); assert.ok(tables().length - n <= 1, 'aucune table à nous');
        });
        await t('ranger tout l’exemple sur une fiche : faits, sources, frère, pistes, recherches sans résultat, sans rien perdre', async () => {
            base = count(); known = (await call('trv_person', {id: pid})).known; rows = rowsOf(JSON.stringify(X.EXAMPLE).replace(/Léon/g, 'Henri').replace(/1893/g, '1880').replace(/Jeanne DURAND/g, 'Suzanne DURAND'));
            rows.forEach(r => { r.cmp = X.compare(r, known); r.on = X.checked(r, S0); }); assert.ok(rows.filter(r => r.on).length >= 8);
            first = await w('ranger', {lot: {person_id: pid, who: 'ia', who_name: 'Claude', date: '2026-12-23', keep: 'ext'}, rows: rows.map(r => ({row: r, state: 'a_verifier', ask: r.on ? X.askOf(r, S0, known) : null})), journal: true});
            assert.equal(first.http, 200, first.error); assert.deepEqual(first.problems, []); assert.equal(first.filed, rows.filter(r => r.on).length);
            const c = count(); assert.ok(c.events > base.events && c.sources > base.sources && c.source_links > base.source_links && c.research_journal > base.research_journal); assert.deepEqual(B.integrity(), ['ok', []]);
        });
        await t('la marque : sur la fiche, à vérifier, puis « vu », puis remise ; jamais dans une fiche partagée', async () => {
            const m = await call('trv_marks', {id: pid}), s = await call('trv_state'); assert.ok(m.marks.length > 3); assert.equal(s.todo, m.marks.length); assert.ok(m.marks.some(x => x.event_id > 0));
            const d = await call('person', {id: pid}); assert.equal(d.trouvailles.length, m.marks.length); assert.deepEqual((await call('person', {id: pid, share: 1})).trouvailles, []);
            assert.equal((await w('vu', {ids: [m.marks[0].id], on: true})).n, 1); assert.equal((await call('trv_state')).todo, s.todo - 1); await w('vu', {ids: [m.marks[0].id], on: false}); assert.equal((await call('trv_state')).todo, s.todo);
        });
        await t('ranger deux fois la même chose : rien en double', async () => {
            const c = count(), r = await w('ranger', {lot: {person_id: pid, who: 'ia', who_name: 'Claude', date: '2026-12-23', keep: 'ext'}, rows: rows.filter(x => x.on).map(x => ({row: x, state: 'a_verifier', ask: X.askOf(x, S0, known)}))}); assert.equal(r.http, 200, r.error); assert.equal(r.filed, 0); assert.ok(r.already > 0);
            const e = count(); for (const k of ['persons', 'events', 'sources', 'family_children', 'investigation_items']) assert.equal(e[k], c[k], k); await w('annuler', {lot_id: r.lot_id}); await w('retirer', {lot_id: r.lot_id});
        });
        await t('ce que tu as changé toi-même entre-temps n’est pas effacé par la reprise ; le reste revient comme avant', async () => {
            const m = (await call('trv_marks', {id: pid})).marks.find(x => x.event_id > 0 && /résidence/i.test(x.label)); assert.ok(m, 'le fait « résidence »');
            const u = await w('annuler', {lot_id: first.lot_id}); assert.equal(u.http, 200, u.error); assert.ok(u.undone > 5); assert.deepEqual(count(), base); assert.deepEqual(B.integrity(), ['ok', []]);
            const s = await call('trv_state'); assert.equal(s.todo, 0); assert.ok(s.pending > 0, 'les lignes attendent à nouveau');
        });
        await t('garder pour plus tard, écarter, retirer de la liste, remettre : les fiches ne bougent pas', async () => {
            const g = await w('garder', {lot: {person_id: pid, who: 'proche', who_name: 'Une cousine', date: '2026-12-22', keep: 'tout', raw: 'Bonjour, voici ce que je sais.'}, rows: rows.slice(0, 3).map(r => ({row: r, state: 'a_verifier'}))}); assert.equal(g.http, 200, g.error); assert.deepEqual(count(), base);
            const l = await call('trv_lot', {id: g.lot_id, raw: 1}); assert.equal(l.items.length, 3); assert.equal(l.raw, 'Bonjour, voici ce que je sais.'); assert.equal((await call('trv_lot', {id: g.lot_id})).raw, undefined, 'le texte entier seulement sur demande');
            await w('ecarter', {ids: l.items.map(i => i.id), on: true}); assert.equal((await call('trv_lot', {id: g.lot_id})).lot.n.ecarte, 3);
            const n = (await call('trv_state')).lots.length; await w('retirer', {lot_id: g.lot_id}); assert.equal((await call('trv_state')).lots.length, n - 1); await w('remettre', {lot_id: g.lot_id}); assert.equal((await call('trv_state')).lots.length, n);
        });
        await t('les refus sont clairs, et rien n’est écrit à moitié', async () => {
            const c = count(), row = rows[0], bad = async (body, why) => { const r = await call('trv_write', {}, body); assert.ok(r.http >= 400 && r.http < 500, `${why} : ${r.http}`); assert.ok(r.error && r.error.length > 8 && !/SQL|PDO|\.php/.test(r.error), `${why} : ${r.error}`); };
            await bad({op: 'n-importe-quoi'}, 'demande inconnue'); await bad({op: 'ranger', lot: {person_id: 999999, who: 'ia'}, rows: [{row, ask: X.askOf(row, S0, known)}]}, 'fiche disparue'); await bad({op: 'ranger', lot: {person_id: pid, who: 'ia'}, rows: []}, 'aucune ligne'); await bad({op: 'annuler', lot_id: 999999}, 'arrivage disparu');
            assert.ok((await call('trv_lot', {id: 999999})).http >= 400); assert.deepEqual(count(), c);
        });
        await t('une personne vivante ou une fiche confidentielle : le résumé pour une IA ne sort pas', async () => {
            const alive = B.sql("SELECT id FROM persons WHERE living_status='living' LIMIT 1")[0]; assert.ok(alive, 'une personne vivante dans la base d’essai'); const r = await call('trv_share', {id: alive[0]}); assert.equal(r.ok, false); assert.ok(!r.known);
            const ok = await call('trv_share', {id: pid}); assert.equal(ok.ok, true); const names = X.resume(ok.known); for (const [f, l] of B.sql("SELECT first_name,last_name FROM persons WHERE living_status='living'")) assert.ok(!names.includes(`${f} ${l}`), 'aucun vivant dans le résumé');
        });
        await t('« Prendre l’image » : seulement Gallica et Wikimedia, en https, sans port ni compte dans l’adresse', async () => {
            const to = JSON.parse(B.php(`require 'lib/bootstrap.php'; require 'lib/ranger_dest.php'; require 'lib/trouvailles.php'; echo json_encode(array_map('trv_image_address', json_decode(getenv('U'), true)));`, {U: JSON.stringify(['https://gallica.bnf.fr/ark:/12148/btv1b53011234x/f12.item.zoom', 'https://commons.wikimedia.org/wiki/File:Caserne_de_Valombre.jpg', 'https://upload.wikimedia.org/wikipedia/commons/a/a9/Exemple.jpg', 'https://gallica.bnf.fr.example.org/ark:/12148/x1234', 'https://moi@gallica.bnf.fr/ark:/12148/btv1b5301', 'https://gallica.bnf.fr:8443/ark:/12148/btv1b5301', 'https://example.org/?u=gallica.bnf.fr/ark:/12148/btv1b5', 'file:///etc/passwd', 'http://127.0.0.1/a.jpg', 'https://fr.wikipedia.org/wiki/Tulle'])}));
            assert.equal(to[0][0], 'https://gallica.bnf.fr/iiif/ark:/12148/btv1b53011234x/f12/full/full/0/native.jpg'); assert.match(to[1][0], /^https:\/\/commons\.wikimedia\.org\/wiki\/Special:FilePath\/Caserne_de_Valombre\.jpg/); assert.match(to[2][0], /^https:\/\/upload\.wikimedia\.org\//); assert.deepEqual(to.slice(3), Array(7).fill(null));
            const g = await call('trv_image', {}, {url: 'https://gallica.bnf.fr/ark:/12148/btv1b53011234x/f12'}); assert.equal(g.http, 200, g.error); assert.equal(g.type, 'image/png'); assert.equal(g.name, 'gallica-btv1b53011234x-f12.png'); assert.match(g.credit, /BnF/);
            const no = await call('trv_image', {}, {url: 'https://example.org/a.jpg'}); assert.equal(no.http, 422); fs.writeFileSync(img, '<html>non</html>'); assert.equal((await call('trv_image', {}, {url: 'https://gallica.bnf.fr/ark:/12148/btv1b53011234x/f12'})).http, 422, 'une page n’est pas une image'); fs.writeFileSync(img, PNG);
        });
        await t('en consultation : tout est fermé, rien ne s’écrit', async () => {
            const k = await call('kiosk_enter', {}, {password: 'essai1234'}); assert.ok(!k.error, k.error); const s = await call('trv_state'); assert.equal(s.closed, true); assert.deepEqual(s.lots, []);
            for (const a of ['trv_todo', 'trv_marks', 'trv_lot', 'trv_person', 'trv_share', 'trv_lien_etat']) assert.ok((await call(a, {id: pid})).http >= 400, a); assert.ok((await w('garder', {lot: {person_id: pid, who: 'moi'}, rows: [{row: rows[0]}]})).http >= 400); const d = await call('person', {id: pid}); assert.ok(!(d.trouvailles || []).length);
        });
    } finally { await B.stop(); fs.rmSync(path.dirname(img), {recursive: true, force: true}); }
}

async function lien() {
    const {PhpServer, findPhp, devBundledPhp, phpRuntimeArgs} = require('../electron/php-server.js'), php = findPhp([devBundledPhp()]), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'trv-lien-')), dir = path.join(tmp, 'data'), box = path.join(dir, 'trouvailles-lien'); fs.mkdirSync(dir, {recursive: true});
    const seed = spawnSync(php, [...phpRuntimeArgs(php), '-r', "require 'lib/paths.php'; $p = new PDO('sqlite:' . DATA_DIR . '/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT . '/data/schema.sql')); $p = null; require 'lib/bootstrap.php'; db(); echo 'ok';"], {cwd: root, encoding: 'utf8', env: {...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(tmp, 'm'), GENEALOGY_SKIP_REFERENCE: '1'}}); assert.equal(seed.status, 0, seed.stderr);
    const s = new PhpServer({phpPath: php, appRoot: root, dataDir: dir, mediaDir: path.join(tmp, 'm'), sessionDir: path.join(tmp, 's'), logFile: path.join(tmp, 'php.log'), pool: 2}); await s.start(); fs.writeFileSync(path.join(tmp, 'config.json'), JSON.stringify({port: s.port}));
    const C = client(async (p, o) => { const r = await s.request(p, {...o, body: o.body || null, timeout: 60000}); return {status: r.status, text: String(r.body), cookies: [].concat(r.headers['set-cookie'] || [])}; }), {call} = C, link = (op, o = {}) => call('trv_lien_ecrire', {}, {op, ...o});
    const mcp = (env, msgs) => new Promise(res => { const c = spawn(process.execPath, [path.join(root, 'electron/lien-ia.js')], {env: {PATH: process.env.PATH, ...env}}); let o = ''; c.stdout.on('data', d => { o += d; }); c.on('close', () => res(o.trim().split('\n').filter(Boolean).map(x => JSON.parse(x)))); msgs.forEach((m, i) => c.stdin.write(JSON.stringify({jsonrpc: '2.0', id: i + 1, ...m}) + '\n')); c.stdin.end(); });
    const use = (name, args = {}) => ({method: 'tools/call', params: {name, arguments: args}}), said = x => [!x.result.isError, x.result.content[0].text];
    const raw = (p, o = {}) => s.request(p, {withSecret: false, ...o}).then(r => r.status), H = x => crypto.createHash('sha256').update(x).digest('hex'), now = () => Math.floor(Date.now() / 1000), once = () => crypto.randomBytes(16).toString('hex');
    try {
        await C.start(); let token = '', env = {}, pid = 0;
        await t('le lien est éteint au départ : le regarder n’écrit rien, et sans lui la porte est fermée', async () => {
            const e = await call('trv_lien_etat'); assert.equal(e.on, false); assert.equal(fs.existsSync(box), false); for (const m of ['GET', 'POST']) assert.equal(await raw('/lien-ia.php', {method: m, body: m === 'POST' ? '{}' : null, headers: {'content-type': 'application/json'}}), 403, m); assert.equal(await raw('/api.php?action=bootstrap'), 403);
        });
        await t('allumer : un jeton montré une seule fois, jamais écrit dans le fichier, gardé pour la seule personne de l’ordinateur', async () => {
            const r = await link('allumer'); assert.equal(r.http, 200, r.error); token = r.jeton; assert.match(token, /^[a-f0-9]{64}$/); const f = path.join(box, 'reglage.json'); assert.ok(!fs.readFileSync(f, 'utf8').includes(token)); if (process.platform !== 'win32') assert.equal((fs.statSync(f).mode & 0o777).toString(8), '600'); assert.ok(!JSON.stringify(await call('trv_lien_etat')).includes(token)); env = {LCNDA_JETON: token, LCNDA_DOSSIER: box};
        });
        await t('trois outils seulement ; sans fiche ouverte, l’IA ne lit rien', async () => {
            const r = await mcp(env, [{method: 'initialize', params: {protocolVersion: '2025-06-18'}}, {method: 'tools/list'}, use('fiche_ouverte'), {method: 'tools/call', params: {name: 'tout_effacer', arguments: {}}}]); assert.deepEqual(r[1].result.tools.map(x => x.name).sort(), ['avancement', 'deposer_trouvailles', 'fiche_ouverte']); assert.equal(said(r[2])[0], false); assert.ok(r[3].error || r[3].result.isError);
        });
        await t('une fiche ouverte sans permission de lire : l’IA dépose, sans rien savoir de la fiche ; avec la permission, elle la lit', async () => {
            const p = await call('save_person', {}, {first_name: 'Henri', last_name: 'MAZAUD', gender: 'male', living_status: 'deceased'}); pid = p.id; assert.ok(pid, p.error); await link('ouvrir', {person_id: pid, lire: false});
            const [a, b] = await mcp(env, [use('fiche_ouverte'), use('deposer_trouvailles', {ia: 'Claude', date: '2026-12-23', trouvailles: [{type: 'militaire', date: '27 novembre 1913', texte: 'Incorporé au 138e régiment', vu: 'image', source: {titre: 'Registre matricule', cote: '1 R 2145'}}, {type: 'image', texte: 'Une carte', vu: 'site', source: {adresse: 'javascript:alert(1)'}}], sans_resultat: [{ou: 'Base Léonore', cherche: 'MAZAUD Henri'}], pistes: [{texte: 'Lire le journal du régiment'}]})]);
            assert.equal(said(a)[0], false); assert.ok(!/MAZAUD/.test(said(a)[1])); assert.equal(said(b)[0], true, said(b)[1]); const st = await call('trv_state'), l = st.lots[0]; assert.equal(l.via, 'lien'); assert.equal(l.n.a_verifier, 4); assert.equal(l.person.id, pid); const it = await call('trv_lot', {id: l.id}); assert.ok(it.items.every(x => x.state === 'a_verifier' && !/javascript/.test(JSON.stringify(x.row))));
            await link('ouvrir', {person_id: pid, lire: true}); const [c] = await mcp(env, [use('fiche_ouverte')]); assert.equal(said(c)[0], true); assert.match(said(c)[1], /Henri MAZAUD/);
        });
        await t('une demande rejouée, vieille, changée, venue d’un site, ou pour une autre adresse : refusée', async () => {
            const key = H(token), sign = (at, n, body) => `1.${at}.${n}.` + crypto.createHmac('sha256', key).update(`${at}.${n}.${H(body)}`).digest('hex'), bd = '{"quoi":"etat"}', P = (p, h, b = bd, more = {}) => raw(p, {method: 'POST', body: b, headers: {'content-type': 'application/json', 'x-lcnda-lien': h, ...more}}), good = sign(now(), once(), bd);
            assert.equal(await P('/lien-ia.php', good), 200); assert.equal(await P('/lien-ia.php', good), 409, 'rejouée'); assert.equal(await P('/lien-ia.php', sign(now() - 600, once(), bd)), 403, 'vieille'); assert.equal(await P('/lien-ia.php', sign(now(), once(), bd), '{"quoi":"fiche"}'), 403, 'changée'); assert.equal(await P('/lien-ia.php', sign(now(), once(), bd), bd, {origin: `http://127.0.0.1:${s.port}`}), 403, 'une page web'); assert.equal(await P('/api.php?action=bootstrap', sign(now(), once(), bd)), 403, 'le reste de l’app'); assert.equal(await P('/lien-ia.php?x=1', sign(now(), once(), bd)), 403);
            assert.equal(await new Promise(ok => { const q = http.request({host: '127.0.0.1', port: s.backends[0].port, path: '/api.php?action=bootstrap', method: 'POST', headers: {'content-type': 'application/json', 'content-length': bd.length, 'x-lcnda-lien': sign(now(), once(), bd)}}, r => { r.resume(); ok(r.statusCode); }); q.end(bd); }), 403, 'PHP en direct');
            const [x] = await mcp({...env, LCNDA_JETON: 'c'.repeat(64)}, [use('avancement')]); assert.equal(said(x)[0], false, 'mauvais jeton');
        });
        await t('une personne vivante ou une fiche confidentielle ne s’ouvre pas à une IA ; chaque visite est notée', async () => {
            const v = await call('save_person', {}, {first_name: 'Paul', last_name: 'LACOMBE', gender: 'male', living_status: 'living'}), n = await link('ouvrir', {person_id: v.id, lire: true}); assert.equal(n.http, 422); assert.match(n.error, /vivante/); const e = await call('trv_lien_etat'); assert.ok(e.visites.some(x => x.quoi === 'depose' && x.n === 4)); assert.ok(e.visites.some(x => x.quoi === 'lit'));
        });
        await t('un mot de passe mis sur la généalogie coupe le lien, même déjà allumé, et on ne peut plus l’allumer', async () => {
            const deposit = use('deposer_trouvailles', {ia: 'Claude', trouvailles: [{type: 'note', texte: 'x', vu: 'livre', source: {titre: 'y'}}]}); assert.equal((await mcp(env, [use('avancement')]).then(([x]) => said(x)))[0], true); const pw = 'un-mot-de-passe-long-42', on = await call('glock_set', {}, {password: pw, password2: pw, ack: 1}); assert.equal(on.http, 200, on.error);
            for (const x of await mcp(env, [use('fiche_ouverte'), deposit, use('avancement')])) { const [ok, say] = said(x); assert.equal(ok, false, say); assert.match(say, /mot de passe/); assert.ok(!/MAZAUD/.test(say)); } const n = await link('allumer'); assert.equal(n.http, 422); assert.match(n.error, /mot de passe/);
            const off = await call('glock_remove', {}, {old: pw}); assert.equal(off.http, 200, off.error); assert.equal((await mcp(env, [use('avancement')]).then(([x]) => said(x)))[0], true);
        });
        await t('le fichier pour Claude ne contient pas le jeton ; éteindre le rend inutile', async () => {
            const p = await call('trv_lien_paquet'); assert.equal(p.http, 200, p.error); assert.ok(!JSON.stringify(p).includes(token)); assert.equal(p.manifest.server.type, 'node'); assert.equal(p.manifest.user_config && Object.values(p.manifest.user_config).some(x => x.sensitive === true), true); await link('eteindre'); assert.equal((await call('trv_lien_etat')).on, false); const [x] = await mcp(env, [use('avancement')]); assert.equal(said(x)[0], false);
        });
    } finally { await s.stop(); fs.rmSync(tmp, {recursive: true, force: true}); }
}

async function ecran(w, h, dark) {
    const shots = process.env.TRV_SHOTS || ''; if (shots) fs.mkdirSync(shots, {recursive: true});
    const B = await R.start({base: 'famille', w, h, dark, lang: 'fr'}), p = B.page, id = B.ids.henri; p.setDefaultTimeout(25000);
    const fits = async what => { const [a, b] = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]); assert.ok(a <= b, `${what} : ${a} > ${b}`); if (shots) await p.screenshot({path: path.join(shots, `${w}-${what.replace(/\W+/g, '-')}.png`)}); };
    const open = async o => { await p.evaluate(x => window.LCNDA_EXT.rangerTrouve.open('trouvailles', x), o); await p.waitForSelector('.trv [data-trv-bar] button'); await B.quiet(300); }, menu = txt => p.locator('[role="menuitem"]', {hasText: txt}).click(), row = n => `[data-row="${n}"]`;
    const count = () => Object.fromEntries(TABLES.map(k => [k, B.sql('SELECT count(*) FROM ' + k)[0][0]])); const c0 = count();
    const REP = list([{type: 'militaire', date: '12 novembre 1912', texte: 'Incorporé au 138e régiment d’infanterie', vu: 'image', image: 'matricule.png', citation: 'Incorporé au 138e', source: {titre: 'Registre matricule', cote: '1 R 1999', page: 'vue 12'}}, {type: 'metier', texte: 'Sabotier', date: '1910', vu: 'site', source: {titre: 'Recensement de 1911', adresse: 'https://archives.example.org/r/1911'}}, {type: 'personne', qui: 'Zélie MAZAUD', lien: 'sœur', texte: 'Zélie MAZAUD, sa sœur', vu: 'site', source: {titre: 'Recensement de 1901'}}, {type: 'decoration', texte: 'Aurait reçu une médaille', vu: 'deduit'}]); REP.ia = 'Claude'; REP.pistes = [{texte: 'Lire le journal du régiment'}];
    try {
        await t(`${w} px : l’exemple se montre sans rien écrire ; une réponse collée devient des lignes à vérifier`, async () => {
            await open({person: id}); await fits('entree'); await p.click('[data-trv-ex]'); await p.waitForSelector('.trv-row'); assert.ok(await p.locator('.trv-row').count() >= 10); assert.ok(await p.locator('[data-trv-add]').isDisabled()); assert.match(await p.textContent('.trv-id'), /Léon MAZAUD/, 'l’exemple a sa personne'); await fits('exemple');
            await p.click('[data-trv-clear]'); await open({}); await p.fill('[data-trv-text]', 'De : Paul DURAND <paul@example.org>\nObjet : Henri\n\nHenri MAZAUD est mort le 2 octobre 1958 à Limoges.'); await p.click('[data-trv-go]'); await p.waitForSelector(row(0)); await p.waitForFunction(() => /Henri MAZAUD/.test(document.querySelector('[data-trv-ctx]')?.textContent || '')); assert.equal(await p.inputValue('[data-trv-name]'), 'Paul DURAND', 'qui a écrit'); assert.equal(await p.locator('[data-trv-noone]').count(), 0, 'la personne est proposée, jamais choisie toute seule'); await fits('cousin'); await p.click('[data-trv-clear]'); await open({person: id}); const zip = await require('../assets/js/app-tableur-engine.js').makeZip([{name: 'reponse.json', data: JSON.stringify({format: 'lcnda-trouvailles', ia: 'Claude', trouvailles: [{type: 'militaire', date: '1914', texte: 'Mobilisé', vu: 'image', image: 'matricule-77.png', source: {titre: 'Registre matricule', page: 'vue 77'}}]})}, {name: 'images/matricule-77.png', data: new Uint8Array(PNG)}, {name: '__MACOSX/._x.png', data: 'x'}]);
            await p.setInputFiles('[data-trv-file]', {name: 'tout.zip', mimeType: 'application/zip', buffer: Buffer.from(zip.buffer ? new Uint8Array(zip.buffer, zip.byteOffset, zip.byteLength) : await zip.arrayBuffer())}); await p.waitForSelector('.trv-pic'); assert.equal(await p.locator('.trv-row').count(), 1); assert.match(await p.textContent('.trv-pic'), /Va avec 1 fait/); await p.click('[data-trv-clear]'); // un dossier zippé : la réponse et son image
            await open({person: id}); await p.fill('[data-trv-text]', 'Voici :\n```json\n' + JSON.stringify(REP) + '\n```'); await p.click('[data-trv-go]'); await p.waitForSelector(row(4)); assert.deepEqual(await p.$$eval('.trv-row input[data-ron]', L => L.map(x => x.checked)), [true, true, true, false, true]); assert.deepEqual(count(), c0, 'rien n’est écrit'); await fits('lignes');
        });
        await t(`${w} px : l’image se met avec le bon fait ; une enquête neuve reçoit la piste ; tout se range d’un clic`, async () => {
            await p.setInputFiles('[data-trv-pics] input[type=file]', [{name: 'Matricule.png', mimeType: 'image/png', buffer: PNG}]); await p.waitForSelector('.trv-pic'); assert.match(await p.textContent('.trv-pic'), /Va avec 1 fait/); await fits('images'); await p.selectOption('[data-trv-inv]', '-1'); await p.fill('[data-trv-newinv]', 'Le parcours d’Henri');
            await p.click('[data-trv-add]'); await p.waitForSelector('.trv-done'); const c = count(); assert.equal(c.events, c0.events + 2); assert.equal(c.media, c0.media + 1); assert.equal(c.persons, c0.persons + 1); assert.equal(c.investigations, c0.investigations + 1); assert.equal(c.investigation_items, c0.investigation_items + 1); assert.deepEqual(B.integrity(), ['ok', []]); await fits('range');
        });
        await t(`${w} px : sur la fiche, la marque et le bandeau ; « Vu sur l’acte » l’enlève ; « D’où ça vient » montre la source`, async () => {
            await p.click('[data-trv-open]'); await p.waitForSelector('.trv-fiche'); await p.waitForSelector('.event-row [data-trv-mark]'); assert.equal(await p.locator('.event-row [data-trv-mark]').count(), 2); assert.match(await p.textContent('.trv-fiche'), /3 choses à vérifier/); await p.click('[data-tf="liste"]'); await fits('fiche');
            await p.locator('.event-row [data-trv-mark]').first().click(); await menu('D’où ça vient'); await p.waitForSelector('dialog[open] .trv-dlg .trv-ev'); await B.closeAll(); await p.locator('.event-row [data-trv-mark]').first().click(); await menu('Je l’ai vu sur l’acte'); await p.waitForFunction(() => document.querySelectorAll('.event-row [data-trv-mark]').length === 1); assert.match(await p.textContent('.trv-fiche'), /2 choses à vérifier/);
        });
        await t(`${w} px : les cinq vues s’ouvrent sans débordement ; un réglage se garde, « ↺ » le remet`, async () => {
            await open({view: 'wait'}); await p.waitForSelector('.trv-lot'); await fits('a verifier'); await p.click('[data-trv-view="log"]'); await p.waitForSelector('.trv-list'); await fits('arrive'); await p.click('[data-trv-view="auto"]'); await p.waitForSelector('[data-tb="allumer"]'); await fits('sans copier');
            await p.click('[data-trv-view="set"]'); await p.waitForSelector('.trv-radios'); await p.check('input[name="trv-ou"][value="enq"]'); assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-trouvailles')).ou), 'enq'); await p.evaluate(() => { document.querySelector('.trv-adv').open = true; }); await fits('reglages'); await p.click('[data-tb="depart"]'); await p.waitForSelector('input[name="trv-ou"][value="fiche"]:checked');
        });
        await t(`${w} px : tout reprendre rend la base d’avant ; aucune erreur`, async () => {
            await open({view: 'log'}); await p.click('[data-tb="reprendre"]'); await p.waitForSelector('dialog[open] .trv-dlg'); await p.locator('dialog[open] button[type="submit"]').click(); await p.waitForFunction(() => !document.querySelector('[data-tb="reprendre"]')); assert.deepEqual(count(), c0); assert.deepEqual(B.integrity(), ['ok', []]); assert.deepEqual(B.take().filter(x => !/adn_livres/.test(x)), []);
        });
        await t(`${w} px : du code dans un nom, une phrase, une source, une adresse ou un nom de fichier reste du texte, partout où il s’affiche`, async () => {
            const bad = n => `${n}<img src=x data-trvx onerror=window.__trv=1>"' data-trvx='`, js = 'javascript:window.__trv=1'; let shown = 0;
            const safe = async what => { const r = await p.evaluate(() => ({run: window.__trv || 0, el: document.querySelectorAll('[data-trvx], img[src="x"], [onerror], a[href^="javascript" i]').length, n: document.body.innerText.split('<img src=x').length - 1})); assert.deepEqual([r.run, r.el], [0, 0], what); shown += r.n; };
            const L = [{type: 'militaire', date: '12 novembre 1912', lieu: bad('Tulle'), texte: bad('Incorporé'), vu: 'image', image: bad('m') + '.png', citation: bad('Phrase'), source: {titre: bad('Registre'), cote: bad('1 R'), page: bad('vue 1'), adresse: js}, [bad('clé')]: bad('reste')}, {type: 'personne', qui: bad('Zoé') + ' VALOMBRE', lien: 'sœur', texte: bad('Sa sœur'), vu: 'site', source: {titre: bad('Site'), adresse: 'https://exemple.invalid/"><img src=x data-trvx>'}}, {type: 'metier', texte: bad('Maçon'), vu: 'livre', source: {titre: bad('Livre')}}]; const J = {...list(L), ia: bad('IA'), pistes: [{texte: bad('Lire'), ou: js}], sans_resultat: [{ou: bad('Base'), cherche: bad('Henri')}]};
            await p.evaluate(() => { const k = 'genealogie-trouvailles'; localStorage.setItem(k, JSON.stringify({...JSON.parse(localStorage.getItem(k) || '{}'), cv: 'tout'})); }); await open({person: id}); await p.fill('[data-trv-text]', JSON.stringify(J)); await p.click('[data-trv-go]'); await p.waitForSelector(row(4)); await safe('les lignes'); await p.click('[data-trv-fold]'); await B.quiet(200); await safe('« Relire »'); for (const i of [0, 1]) { await p.click(`${row(i)} [data-re]`); await safe('« Corriger »'); }
            await p.setInputFiles('[data-trv-pics] input[type=file]', [{name: bad('m') + '.png', mimeType: 'image/png', buffer: PNG}]); await p.waitForSelector('.trv-pic'); await safe('le nom de l’image'); await p.click('[data-trv-add]'); await p.waitForSelector('.trv-done'); await safe('ce qui est rangé'); await p.click('[data-trv-open]'); await p.waitForSelector('.trv-fiche'); await B.quiet(600); await safe('la fiche'); await p.locator('.event-row [data-trv-mark]').first().click(); await menu('D’où ça vient'); await p.waitForSelector('dialog[open] .trv-dlg .trv-ev'); await safe('« D’où ça vient »'); await B.closeAll();
            await open({view: 'log'}); await p.waitForSelector('.trv-list'); await safe('ce qui est arrivé'); await p.click('[data-tb="texte"]'); await p.waitForSelector('dialog[open]'); await safe('la réponse telle quelle'); await B.closeAll(); assert.ok(shown > 40, `montré ${shown} fois tel quel`); await fits('piege');
            await p.click('[data-tb="reprendre"]'); await p.waitForSelector('dialog[open] .trv-dlg'); await p.locator('dialog[open] button[type="submit"]').click(); await p.waitForFunction(() => !document.querySelector('[data-tb="reprendre"]')); assert.deepEqual(count(), c0); assert.deepEqual(B.take().filter(x => !/adn_livres/.test(x)), []);
        });
    } finally { await B.stop(); }
}

(async () => {
    await t('branchement : les fichiers existent, le groupe à la demande les charge, la clé des réglages est connue des deux côtés', async () => {
        const m = rd('assets/js/app-a-la-demande.js').match(/\n\s*trouvailles: \[([^\]]+)\]/); assert.ok(m); for (const f of ['app-trouvailles-core', 'heritage-trouvailles', 'heritage-trouvailles-b', 'heritage-trouvailles-c']) { assert.ok(m[1].includes(`'${f}.js?v=`), f); assert.ok(fs.existsSync(path.join(root, 'assets/js', f + '.js')), f); }
        for (const f of ['assets/js/app.js', 'api.php']) assert.ok(rd(f).includes("'genealogie-trouvailles'"), f); const pk = JSON.parse(rd('package.json')), res = JSON.stringify(pk.build?.extraResources || pk); for (const f of ['lien-ia.php', 'electron/lien-ia.js']) assert.ok(res.includes(f), `${f} part avec l’app installée`);
    });
    await moteur(); await serveur(); await lien(); if (process.env.NO_BROWSER !== '1') { await ecran(1440, 900, false); await ecran(390, 844, true); }
    console.log(fails ? `\n${fails} échec(s), ${done} ✓` : `\nTout passe (${done} ✓)${process.env.NO_BROWSER === '1' ? ', sans l’écran' : ''}.`); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
