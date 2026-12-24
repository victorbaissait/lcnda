#!/usr/bin/env node
/* 🧾 « La mort vue par le fisc » (assets/js/heritage-blocs-fisc.js ; serveur : lib/fisc_deces.php ; maquette validée : docs/design/la-mort-vue-par-le-fisc.html).
 *  1. Le cœur, sans navigateur : les phrases des trois cas (néant, déclaration, pas dans la table), au masculin, au féminin et quand on ne sait pas ;
 *     les pistes fermées et ouvertes ; l'origine de la faute ; les numéros des pièces ; « P9 » dans un texte ; un dépouillement devenu une ligne.
 *  2. Le serveur, sans navigateur : le bloc gardé dans l'enquête ; la même règle « fermée » en PHP et en JavaScript ; les numéros qui ne changent
 *     plus ; « pas dans la table » noté dans les recherches sans résultat ; « néant » : la succession n'est plus proposée ; une mauvaise lecture sert à
 *     chercher, jamais à nommer (GEDCOM, nom de la fiche) ; la fiche, vers une enquête, et retour ; la consultation ; une lecture n'écrit rien.
 *  3. Un court passage dans le navigateur : le bloc rempli par sa fenêtre, une piste rouverte puis ↶, la fiche, le rapport, 390 px sombre.
 *  Noms inventés : MAZAUD, LACOMBE, DURAND, VALOMBRE.
 *     node tests/test-fisc-deces.js      (NO_BROWSER=1 : sans le navigateur · FISC_ONLY=mots : seulement ces essais · FISC_PHOTOS=dossier : les captures) */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const R = require('./robot-maladroit.js');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
let fails = 0;
const only = process.env.FISC_ONLY ? new RegExp(process.env.FISC_ONLY, 'i') : null;
const t = async (name, fn) => { if (only && !only.test(name)) return; try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 9).join('\n  ')); } };

/* une date comme l'app la lit (UI.readDate, app-ui.js) : ici, seulement « 20 septembre 1824 », « septembre 1824 » et « 1824 » */
const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
globalThis.LCNDA_UI = {readDate: raw => {
    const m = String(raw).trim().match(/^(?:(\d{1,2}) )?(?:([a-zéû]+) )?(\d{4})$/i); if (!m) return {ok: false, text: '?'};
    const mo = m[2] ? MONTHS.indexOf(m[2].toLowerCase()) + 1 : 0; if (m[2] && !mo) return {ok: false, text: '?'};
    return {ok: true, label: String(raw).trim(), y: Number(m[3]), k: Number(m[3]) * 10000 + mo * 100 + Number(m[1] || 0)};
}};
const C = require('../assets/js/heritage-blocs-fisc.js');
const HIM = {id: 5, first: 'François', given: 'François', last: 'MAZAUD', n: 'François MAZAUD', gender: 'male', dt: '14 août 1824', dy: 1824, sp: [{id: 6, n: 'Catherine LACOMBE', gender: 'female', dy: 1851}], vars: []};
const HER = {...HIM, first: 'Marie', given: 'Marie', last: 'DURAND', n: 'Marie DURAND', gender: 'female', sp: []};
const line = o => C.norm({st: 'neant', bureau: 'Villeneuve', cote: '3 Q 145', img: '27', lu: 'Mazand', ...o});

(async () => {
    /* ═════════ 1. le cœur ═════════ */
    await t('cœur : après 1825, chaque case ouvre sa piste ; « mort avant » proposé ; âge → naissance approchée', () => {
        const who = {id: 9, first: 'Marie', last: 'VALOMBRE', n: 'Marie VALOMBRE', gender: 'female', dt: '4 mars 1831', dy: 1831, by: 0, sp: [{id: 8, n: 'Antoine DURAND', gender: 'male', dy: 0}], kids: [1, 2, 3, 4, 5].map(i => ({id: 20 + i, by: 1810, dy: 0}))};
        const c = C.norm({st: 'neant', veuf: 'veuve de Durand Antoine', her: 'ses 3 enfants', test: 'testé le 2 juin 1829', scel: '6 mars', tut: 'Lacombe Jean', age: '58 ans', xv: [{n: 'Domestique', p: 'Le rôle du village', v: 'Anne'}]});
        const l = C.cases(c, who, C.model(c, {}));
        assert.deepStrictEqual(l.map(x => x.k), ['veuf', 'her', 'test', 'scel', 'tut', 'age', 'x']);
        assert.strictEqual(l[0].t, 'Son mari est mort avant elle'); assert.strictEqual(l[0].evt.date, 'avant mars 1831'); assert.strictEqual(l[0].d, 'Antoine DURAND : décès avant mars 1831.'); assert.strictEqual(l[0].evt.person_id, 8);
        assert.match(l[1].d, /en montre 5 : 2 décès à chercher avant 1831/); assert.match(l[4].d, /après 1810/); assert.strictEqual(l[5].evt.date, 'vers 1773');
        assert.ok(C.opened(c, who).some(x => x.t.startsWith('Des scellés')), 'les cases deviennent des pistes');
        assert.match(C.cases(c, {...who, sp: [{...who.sp[0], dy: 1829}]}, C.model(c, {}))[0].d, /décès en 1829 dans ta fiche/); assert.match(C.cases(c, {...who, sp: [{...who.sp[0], dy: 1840}]}, C.model(c, {}))[0].d, /L’une des deux se trompe/);
        const m = C.model(c, {b: {_: {order: ['age', 'veuf'], off: ['her']}}}); assert.deepStrictEqual(C.cases(c, who, m).map(x => x.k).slice(0, 3), ['age', 'veuf', 'test']);
        assert.deepStrictEqual(C.cases(C.norm({st: 'abs', veuf: 'veuve de X'}), who), []);
    });
    await t('cœur : « néant » ne veut pas dire pauvre : les indices, leur poids, la phrase prudente', () => {
        const who = {...HIM, n: 'Pierre MAZAUD', sp: []}, base = {st: 'neant', bureau: 'Villeneuve', cert: '1824'};
        const no = C.poor(C.norm(base), who, C.indSettings({})); assert.strictEqual(no.t, 'Rien ne dit le contraire'); assert.match(no.phrase, /aucun autre acte ne montre un bien/);
        const oui = C.poor(C.norm({...base, ind: {don: '1819', test: '1'}}), who, C.indSettings({})); assert.strictEqual(oui.n, 2); assert.match(oui.t, /pas forcément « pauvre »/); assert.deepStrictEqual(oui.reopen, ['test']); assert.match(oui.list[0].d, /5 ans avant le décès/);
        assert.match(oui.phrase, /les biens avaient été donnés en 1819, il y a un testament/);
        assert.strictEqual(C.poor(C.norm({...base, ind: {don: '1819'}}), who, C.indSettings({poids: {don: 0}})).t, 'Rien ne dit le contraire');
        assert.match(C.poor(C.norm({...base, ind: {u_a: '1'}}), who, C.indSettings({mot: 'sans bien ici', own: [{id: 'u_a', n: 'Une rente', w: 2}]})).t, /sans bien ici/);
        assert.strictEqual(C.poor(C.norm({st: 'decl'}), who), null);
    });
    await t('cœur : la référence suit les cases et l’époque (table des décès avant 1825, successions et absences ensuite)', () => {
        assert.strictEqual(C.ref(line(), HIM), 'Archives départementales, 3 Q 145, bureau de Villeneuve, table des décès, image 27');
        assert.match(C.ref(line({img: 'page 12', arch: 'Archives de Tulle'}), {...HIM, dy: 1861, dt: '4 janvier 1861'}), /^Archives de Tulle, 3 Q 145, bureau de Villeneuve, table des successions et absences, page 12$/);
        assert.match(C.ref(line({tab: 'répertoire général'}), HIM), /répertoire général/);
        assert.match(C.ref(line({bureau: 'Aubusson'}), HIM), /bureau d[’']Aubusson/, '« de » s’élide');
    });
    await t('cœur : « néant » : ce qui est écrit, ce qu’on en conclut, et jamais « il n’avait rien »', () => {
        const c = line({cert: '20 septembre 1824', par: 'le maire'});
        assert.match(C.dit(c, HIM), /certificat d’indigence donné par le maire le 20 septembre 1824, puis « néant »\./);
        assert.match(C.dit(line({cert: 'vers 1824'}), HIM), /certificat d’indigence \(vers 1824\), puis « néant »/); assert.match(C.dit(line(), HIM), /il écrit « néant » : rien à réclamer/);
        assert.match(C.concl(c, HIM), /^Il ne laissait rien à déclarer dans ce bureau\. Succession, inventaire et testament : sans doute rien à chercher, sauf preuve d’un bien ailleurs\.$/);
        assert.match(C.concl(c, HER), /^Elle ne laissait rien/); assert.match(C.concl(c, {...HER, gender: 'unknown'}), /^Il n’y avait rien à déclarer/);
        assert.match(C.concl(line({fer: 'non'}), HIM), /Un bien ailleurs, un inventaire ou un testament restent possibles\./);
        assert.strictEqual(C.dit(line({dit: 'Mon texte'}), HIM), 'Mon texte'); assert.strictEqual(C.concl(line({concl: 'Ma conclusion'}), HIM), 'Ma conclusion');
        const all = JSON.stringify([C.autoDit(c, HIM), C.autoConcl(c, HIM), C.closable(c, HIM), C.opened(c, HIM)]);
        assert.doesNotMatch(all, /n’avait rien|aucun testament|pas de testament|undefined|NaN|\{\w+\}/);
    });
    await t('cœur : une déclaration : date, numéro, valeur ; les dettes avant 1901 seulement', () => {
        const c = line({st: 'decl', ddecl: '3 juin 1825', num: '127', val: '640 francs'});
        assert.match(C.dit(c, HIM), /une déclaration de succession : le 3 juin 1825, n° 127, pour 640 francs\. Avant 1901, les dettes n’étaient pas retirées/);
        assert.doesNotMatch(C.dit(line({st: 'decl', ddecl: '1922', val: '640 francs'}), {...HIM, dy: 1921, dt: '1921'}), /1901/);
        assert.match(C.concl(c, HIM), /au n° 127, donne les héritiers et les biens/);
        const o = C.opened(c, HIM); assert.deepStrictEqual(o.map(x => x.t), ['Le registre des déclarations', 'Inventaire après décès', 'Testament', 'Ses biens']);
        assert.match(o[0].d, /^Au n° 127, le 3 juin 1825 : les héritiers/); assert.deepStrictEqual(C.counts(c, HIM), {off: 0, ask: 0, todo: 4});
        // la ligne nomme le testament : la piste « s’il y en a un » s’efface devant lui ; une déclaration d’avant la mort se signale, sauf si la date de la mort est approchée
        const names = (x, who) => C.opened(line({...c, ...x}), who).map(l => l.t), late = {...HIM, dy: 1861, dt: '4 mars 1861'};
        assert.deepStrictEqual(names({test: 'testé le 2 juin 1849'}, HIM), ['Le registre des déclarations', 'Inventaire après décès', 'Ses biens', 'Un testament : testé le 2 juin 1849']);
        assert.strictEqual(names({ddecl: '3 juin 1851'}, late)[0], 'Déclarée avant la mort ?'); assert.strictEqual(names({ddecl: '3 février 1861'}, late)[0], 'Déclarée avant la mort ?');
        for (const [d, w] of [['3 juin 1861', late], ['1861', late], ['3 juin 1851', {...late, dt: 'vers 1861'}], ['3 juin 1851', {...late, dt: 'avant 1861'}], ['3 juin 1851', {...late, dt: ''}], ['', late]]) assert.strictEqual(names({ddecl: d}, w)[0], 'Le registre des déclarations', `${d} / ${w.dt}`);
    });
    await t('cœur : pas dans la table : ce n’est pas une preuve ; quatre endroits où chercher ensuite', () => {
        const c = line({st: 'abs', yrs: '1824-1826'});
        assert.match(C.dit(c, HIM), /n’est pas dans cette table/); assert.match(C.concl(c, HIM), /^Ce n’est pas la preuve qu’il ne laissait rien/); assert.match(C.concl(c, HER), /qu’elle ne laissait rien/);
        assert.deepStrictEqual(C.opened(c, HIM).map(x => x.t), ['Les années d’après', 'Une autre écriture du nom', 'Le bureau d’à côté', 'L’autre table']);
        assert.strictEqual(C.opened(c, {...HIM, dy: 1861})[3].t, 'Le bureau de ses terres'); assert.deepStrictEqual(C.counts(c, HIM), {off: 0, ask: 0, todo: 4});
    });
    const states = c => ['succ', 'inv', 'test'].map(k => C.stateOf(c, k));
    await t('cœur : les trois pistes fermées, leur raison, leur « sauf si » ; Rouvrir, Fermer, Me le proposer, Ne jamais fermer', () => {
        const c = line(); assert.deepStrictEqual(C.closed(c), ['succ', 'inv', 'test']); assert.deepStrictEqual(C.counts(c, HIM), {off: 3, ask: 0, todo: 4});
        const k = C.closable(c, HIM); assert.deepStrictEqual(k.map(x => x.t), ['Déclaration de succession', 'Inventaire après décès', 'Testament']);
        k.forEach(x => { assert.ok(x.why.length > 20, x.k); assert.match(x.but, /^Sauf s’il/, x.k); }); C.closable(c, HER).forEach(x => assert.match(x.but, /^Sauf si elle/, x.k));
        assert.deepStrictEqual(C.closed(line({re: {inv: 1}})), ['succ', 'test']); assert.strictEqual(C.stateOf(line({re: {inv: 1}}), 'inv'), 'todo');
        assert.deepStrictEqual(states(line({fer: 'prop'})), ['ask', 'ask', 'ask']); assert.deepStrictEqual(states(line({fer: 'prop', re: {succ: 2, inv: 1}})), ['off', 'todo', 'ask']);
        assert.deepStrictEqual(states(line({fer: 'non', re: {succ: 2}})), ['todo', 'todo', 'todo']); assert.deepStrictEqual(states(line({cl: {test: false}})), ['off', 'off', 'todo']);
        assert.strictEqual(C.word(line()), 'sans doute rien à chercher'); assert.strictEqual(C.word(line({mot: 'inutile'})), 'inutile');
    });
    await t('cœur : ce que « néant » ouvre : les secours, la famille (le bon recensement), la tutelle, l’autre époux', () => {
        const o = C.opened(line(), HIM); assert.deepStrictEqual(o.map(x => x.t), ['Les secours aux pauvres', 'Sa veuve et ses enfants', 'La tutelle des enfants', 'Sa femme, au même bureau']);
        assert.match(o[1].d, /recensement de 1836, ou plus tôt/); assert.match(o[3].d, /^Catherine LACOMBE est morte en 1851 : cherche aussi sa ligne\. À partir de 1825/);
        assert.match(C.opened(line(), {...HIM, dy: 1868})[1].d, /recensement de 1872/); assert.match(C.opened(line(), {...HIM, dy: 1911})[1].d, /recensement de 1921/);
        assert.deepStrictEqual(C.opened(line(), HER).map(x => x.t).slice(1), ['Son veuf et ses enfants', 'La tutelle des enfants', 'Son mari, au même bureau']);
        assert.strictEqual(C.opened(line(), {...HIM, sp: [{id: 6, n: 'Catherine LACOMBE', gender: 'female', dy: 1820}]})[1].t, 'Ses enfants');
    });
    await t('cœur : d’où vient la faute : la première étape fausse, celles qu’on n’a pas vues, l’index', () => {
        const f = o => C.fault(line(o), HIM);
        assert.match(f({lu: 'Mazaud'}).dit, /^Aucune faute/); assert.match(f({lu: ''}).dit, /^Écris ce que tu lis/);
        const a = f({acte: 'Mazaud', index: 'Mazand'}); assert.strictEqual(a.f, 2); assert.match(a.dit, /déjà dans la table du bureau, en 1824\. Elle a pu naître juste avant : la liste envoyée au bureau n’a pas été vue\. L’index d’aujourd’hui n’a rien inventé/);
        assert.match(f({index: 'Mazand'}).dit, /Elle a pu naître avant : 2 étapes n’ont pas été vues/); assert.match(f({index: 'Mazard'}).dit, /encore changé le nom : « Mazard »/);
        const i = f({lu: 'Mazaud', acte: 'Mazaud', index: 'Mazand'}); assert.strictEqual(i.f, 3); assert.match(i.dit, /n’est que dans l’index en ligne\. Les papiers d’époque que tu as lus sont justes\./);
        assert.match(f({acte: 'Mazand'}).dit, /déjà dans l’acte de décès, le 14 août 1824/); assert.strictEqual(C.steps(line(), HIM)[1].d, 'octobre 1824', 'la liste du trimestre part en octobre');
        assert.strictEqual(C.etat('Mazaud François', HIM), 'ok'); assert.strictEqual(C.famOf('François Mazand', HIM), 'Mazand'); assert.strictEqual(C.etat('MAZAÜD', HIM), 'ok'); assert.strictEqual(C.etat('Lacombe', {...HIM, last: 'MAZAUD dit LACOMBE'}), 'ok');
        assert.deepStrictEqual(C.badWords(line({index: 'MAZAND', acte: 'Mazard'}), HIM), [{k: 'lu', w: 'Mazand'}, {k: 'acte', w: 'Mazard'}]); assert.strictEqual(C.noteOf('lu', line(), HIM), 'table des décès, 1824');
    });
    await t('cœur : P9, Pièce 9, n° 9 ; « P9 » dans un texte devient un lien, seulement si la pièce existe et si l’enquête s’en sert', () => {
        assert.deepStrictEqual(['P', 'L', 'N'].map(k => C.numLabel(k, 9)), ['P9', 'Pièce 9', 'n° 9']); assert.strictEqual(C.numLabel('P', 0), '');
        const P = {st: 'P', fix: 1, on: 1, list: [{k: 'm:4', n: 1}, {k: 'c:c_a', n: 9}], nums: {'m:7': 12}};
        assert.strictEqual(C.nextNum(P), 13, 'un numéro déjà donné ne sert pas deux fois'); assert.strictEqual(C.nextNum({...P, fix: 0}), 3); assert.strictEqual(C.nextNum({}), 1);
        const found = s => C.pieceRefs(s, P).map(m => m.s); assert.deepStrictEqual(found('Voir P9, la pièce 1 et la pièce n° 9.'), ['P9', 'pièce 1', 'pièce n° 9']);
        assert.deepStrictEqual(found('P8, AP9, 3P9, P95, 1 P 9/2, page 9, P9.5'), []);
        assert.strictEqual(C.textHtml('<b>P9</b>', P), '&lt;b&gt;<button type="button" class="enq-piece" data-enq-piece="9" title="Voir la pièce">P9</button>&lt;/b&gt;');
        assert.strictEqual(C.textHtml('Voir P9', P, true), 'Voir <a class="enq-piece" href="#piece-9">P9</a>'); assert.strictEqual(C.textHtml('Voir P9', {...P, on: 0}), 'Voir P9');
        assert.strictEqual(C.mediaNum(P, 4), 'P1'); assert.strictEqual(C.mediaNum({...P, on: 0}, 4), ''); assert.strictEqual(C.ink('#ffee00'), '#111111'); assert.strictEqual(C.ink('#055dff'), '#ffffff');
    });
    await t('cœur : un dépouillement « Succession » devient une ligne ; une base vide ne casse rien', () => {
        const c = C.fromRow({id: 3, archive_service: 'Archives départementales de la Corrèze', archive_reference: '3 Q 145', page_number: '27', act_number: '12', found: 'Certificat d’indigence, néant', year_text: '1824', media: [{id: 8, filename: 'a.jpg', media_type: 'image'}]});
        assert.deepStrictEqual([c.st, c.cote, c.img, c.num, c.mid, c.dig], ['neant', '3 Q 145', '27', '', 8, 3]);
        assert.strictEqual(C.fromRow({found: 'Déclaré le 3 juin 1825 : 640 francs', act_number: '127'}).num, '127'); assert.strictEqual(C.fromRow({found: 'Rien trouvé'}).st, 'abs'); assert.strictEqual(C.fromRow({}).st, '');
        for (const st of ['', 'neant', 'decl', 'abs']) for (const w of [null, {}, {gender: 'x'}]) { const x = C.norm({st}); for (const f of ['ref', 'dit', 'concl', 'closable', 'opened', 'counts', 'fault', 'badWords']) assert.doesNotMatch(JSON.stringify(C[f](x, w)), /undefined|NaN|\{\w+\}/, `${st} ${f}`); }
    });

    /* ═════════ 2. le serveur ═════════ */
    const SEED = String.raw`
$T = fn($tag) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' ORDER BY id LIMIT 1")->fetchColumn();
$P = function ($id, $f, $l, $g, $d, $y, $st = 'deceased', $priv = 0) use ($pdo, $T) { $pdo->prepare("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_private) VALUES(?,?,?,?,?,?)")->execute([$id, $f, $l, $g, $st, $priv]); if ($y) { $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year) VALUES('person',?,?,?,?)")->execute([$id, $T('DEAT'), $d, $y]); } };
$P(501, 'François', 'MAZAUD', 'male', '14 août 1824', 1824); $P(502, 'Catherine', 'LACOMBE', 'female', '1851', 1851); $P(503, 'Étienne', 'VALOMBRE', 'male', '3 mai 1860', 1860, 'deceased', 1); $P(504, 'Zoé', 'DURAND', 'female', '', 0, 'living');
$pdo->exec("INSERT INTO families(partner1_id,partner2_id) VALUES(501,502)");
$I = $pdo->prepare("INSERT INTO investigations(id,person_id,title,status,question) VALUES(?,?,?,'open','')");
$I->execute([61, 501, 'Que laissait François ?']); $I->execute([62, 501, 'Sans fisc']); $I->execute([63, 503, 'La mort d’Étienne']);
$m = $pdo->query('SELECT id FROM media ORDER BY id LIMIT 4')->fetchAll(PDO::FETCH_COLUMN); foreach ([61, 62] as $i) { foreach (array_slice($m, 0, 3) as $x) { $pdo->prepare('INSERT INTO investigation_media(investigation_id, media_id) VALUES(?,?)')->execute([$i, $x]); } }`;
    const B = await R.start({base: 'famille', browser: false, seed: SEED});
    try {
        const home = await fetch(B.url), cookie = String(home.headers.get('set-cookie') || '').split(';')[0], csrf = JSON.parse((await home.text()).match(/window\.INSTALL_CSRF = ("[^"]*")/)[1]);
        const http = async (method, action, q, body) => {
            const r = await fetch(`${B.url}api.php?${new URLSearchParams({action, ...q})}`, {method, headers: {Cookie: cookie, 'Content-Type': 'application/json', 'X-CSRF-Token': csrf}, ...(body ? {body: JSON.stringify({...body, csrf})} : {})});
            const text = await r.text(); let j; try { j = JSON.parse(text); } catch (_) { throw new Error(`${action} : ${r.status} ${text.slice(0, 200)}`); } if (!r.ok || j.error) throw new Error(j.error || `HTTP ${r.status}`); return j.result ?? j;
        };
        const get = (action, q = {}) => http('GET', action, q), post = (action, body) => http('POST', action, {}, body), eq = (op, body) => post('enquetes_plus', {op, ...body}), detail = id => get('enquetes_plus', {op: 'detail', id}), person = id => get('person', {id});
        const perso = async id => (await detail(id)).extras?.perso || {}, custom = async id => (await perso(id)).custom || [], fisc = async (id = 61) => (await custom(id)).find(c => c.kind === 'fisc');
        const save = async (id, mut) => { const p = JSON.parse(JSON.stringify(await perso(id))); p.custom ||= []; mut(p); await eq('perso_save', {investigation_id: id, perso: p}); };
        const block = o => ({id: 'c_ligne', kind: 'fisc', title: 'La mort vue par le fisc', icon: '🧾', ...C.blank(), ...o}), nums = async id => Object.fromEntries((await detail(id)).pieces.list.map(x => [x.k, x.n]));
        const kiosk = on => { const f = path.join(B.data, 'kiosk.json'); if (!kiosk.f) kiosk.f = B.php(`require 'lib/paths.php'; require 'lib/bootstrap.php'; echo function_exists('kiosk_path') ? kiosk_path() : '';`).trim() || f; if (on) fs.writeFileSync(kiosk.f, JSON.stringify({hash: 'essai', since: '2026-12-05'})); else fs.rmSync(kiosk.f, {force: true}); };
        const media = B.sql('SELECT media_id FROM investigation_media WHERE investigation_id=61 ORDER BY id').map(r => Number(r[0]));

        await t('serveur : le bloc est gardé tel quel (nettoyé) ; la pièce reçoit le numéro d’après ; 🗑 « Ce que j’ai écarté » est posé une fois', async () => {
            await save(61, p => { p.custom.push(block({st: 'neant', bureau: 'Villeneuve', cote: '3 Q 145', img: '27', lu: 'Mazand', cert: '20 septembre 1824', par: 'le maire', mid: media[0], fer: 'n’importe quoi', coul: 'rouge', ou: 'deux'})); });
            const c = await fisc(); assert.deepStrictEqual([c.st, c.bureau, c.cote, c.lu, c.fer, c.coul, c.ou, c.mid], ['neant', 'Villeneuve', '3 Q 145', 'Mazand', 'seul', '', 'deux', media[0]]); assert.ok(c.f, 'l’image de la ligne');
            const list = await custom(61); assert.deepStrictEqual(list.map(x => x.kind), ['fisc', 'discard']); assert.match(list[1].title, /Ce que j’ai écarté et pourquoi/);
            await save(61, p => { p.custom = p.custom.filter(x => x.kind !== 'discard'); }); assert.deepStrictEqual((await custom(61)).map(x => x.kind), ['fisc'], 'retiré à la main : il ne revient pas');
            const d = await detail(61); assert.strictEqual(d.pieces.on, 1); assert.deepStrictEqual(await nums(61), {[`m:${media[0]}`]: 1, [`m:${media[1]}`]: 2, [`m:${media[2]}`]: 3, 'c:c_ligne': 4});
        });
        await t('serveur : « fermée » veut dire la même chose en PHP et en JavaScript, dans tous les cas', () => {
            const cases = []; for (const st of ['', 'neant', 'decl', 'abs']) for (const fer of ['seul', 'prop', 'non']) for (const re of [{}, {succ: 1}, {inv: 2}, {succ: 2, inv: 1, test: 2}]) for (const cl of [{succ: true, inv: true, test: true}, {succ: false, inv: true, test: false}]) cases.push({st, fer, re, cl});
            const out = JSON.parse(B.php(`require 'lib/paths.php'; require 'lib/bootstrap.php'; require_once 'lib/enquetes_plus.php'; echo json_encode(array_map('fd_closed', json_decode(base64_decode('${Buffer.from(JSON.stringify(cases)).toString('base64')}'), true)));`));
            cases.forEach((c, i) => assert.deepStrictEqual(out[i], C.closed(C.norm(c)), JSON.stringify(c)));
        });
        await t('serveur : un numéro donné ne change plus quand une image est retirée ; ou 1, 2, 3 sans trou ; une enquête sans ligne du fisc n’est pas touchée', async () => {
            const link = (i, m) => Number(B.sql(`SELECT id FROM investigation_media WHERE investigation_id=${i} AND media_id=${m}`)[0][0]);
            await post('unlink_investigation_media', {id: link(61, media[1]), link_id: link(61, media[1])}); assert.deepStrictEqual(await nums(61), {[`m:${media[0]}`]: 1, [`m:${media[2]}`]: 3, 'c:c_ligne': 4});
            await save(61, p => { p.pieces = {...p.pieces, fix: 0}; }); assert.deepStrictEqual(await nums(61), {[`m:${media[0]}`]: 1, [`m:${media[2]}`]: 2, 'c:c_ligne': 3});
            await save(61, p => { p.pieces = {st: 'L', fix: 1, nums: {...p.pieces.nums, 'c:c_ligne': 9}}; }); assert.deepStrictEqual(await nums(61), {[`m:${media[0]}`]: 1, [`m:${media[2]}`]: 2, 'c:c_ligne': 9}); assert.strictEqual((await detail(61)).pieces.st, 'L');
            await post('unlink_investigation_media', {id: link(62, media[1]), link_id: link(62, media[1])}); assert.strictEqual((await detail(62)).pieces.on, 0); assert.strictEqual((await perso(62)).pieces, undefined);
            await eq('fisc_freeze', {investigation_id: 62}); assert.strictEqual((await perso(62)).pieces, undefined);
        });
        await t('serveur : « néant » : la succession n’est plus proposée (manques, plan de recherche) ; rouverte, elle revient ; une déclaration passe en tête', async () => {
            const gap = () => B.php(`require 'lib/paths.php'; require 'lib/bootstrap.php'; require_once 'lib/enquetes_plus.php'; require_once 'lib/research_gaps.php'; echo json_encode(array_column(array_filter(research_gaps_data(db(), ['person' => 501])['items'], fn($i) => $i['kind'] === 'succession'), 'person_id'));`);
            const has = s => JSON.parse(s).map(Number).includes(501), plan = () => JSON.parse(B.php(`require 'lib/paths.php'; require 'lib/bootstrap.php'; require_once 'lib/enquetes_plus.php'; require_once 'lib/enquete_blocs.php'; echo json_encode(enq7_plan(db(), 501)['fisc']);`));
            assert.ok(!has(gap()), 'plus proposée'); assert.deepStrictEqual(await plan(), {st: 'neant', closed: ['succ', 'inv', 'test']});
            await save(61, p => { p.custom.find(c => c.kind === 'fisc').re = {succ: 1}; }); assert.ok(has(gap()), 'rouverte : proposée de nouveau'); assert.deepStrictEqual((await plan()).closed, ['inv', 'test']);
            await save(61, p => { Object.assign(p.custom.find(c => c.kind === 'fisc'), {re: {}, st: 'decl', num: '127'}); }); assert.deepStrictEqual(await plan(), {st: 'decl', closed: []}); assert.ok(has(gap()));
            await save(61, p => { p.custom.find(c => c.kind === 'fisc').st = 'neant'; });
        });
        await t('serveur : « pas dans la table » : une recherche sans résultat, une seule, qui suit la ligne ; elle s’en va avec elle, sauf si on y a écrit', async () => {
            const neg = () => B.sql("SELECT repository, cote, year_from, year_to, note FROM investigation_negatives WHERE investigation_id=61");
            await save(61, p => { Object.assign(p.custom.find(c => c.kind === 'fisc'), {st: 'abs', yrs: '1824-1826'}); });
            assert.deepStrictEqual(neg(), [['Archives départementales, bureau de Villeneuve', '3 Q 145', 1824, 1826, 'Table des décès : François MAZAUD n’y est pas.']]); assert.ok(!('c:c_ligne' in await nums(61)), 'pas de pièce, pas de numéro');
            await save(61, p => { p.custom.find(c => c.kind === 'fisc').yrs = '1824-1828'; }); assert.strictEqual(neg()[0][3], 1828); assert.strictEqual(neg().length, 1);
            await save(61, p => { p.custom.find(c => c.kind === 'fisc').st = 'neant'; }); assert.deepStrictEqual(neg(), []); assert.ok((await nums(61))['c:c_ligne'] > 0);
            await save(61, p => { p.custom.find(c => c.kind === 'fisc').st = 'abs'; }); B.php(`$p = new PDO('sqlite:'.getenv('GENEALOGY_DATA_DIR').'/genealogy.sqlite'); $p->exec("UPDATE investigation_negatives SET note='Relu deux fois' WHERE investigation_id=61");`);
            await save(61, p => { p.custom.find(c => c.kind === 'fisc').st = 'neant'; }); assert.strictEqual(neg()[0][4], 'Relu deux fois', 'ce que l’utilisateur a écrit reste');
            B.php(`$p = new PDO('sqlite:'.getenv('GENEALOGY_DATA_DIR').'/genealogy.sqlite'); $p->exec("DELETE FROM investigation_negatives WHERE investigation_id=61");`);
        });
        await t('serveur : une mauvaise lecture sert à chercher, jamais à nommer (recherche, fiche, GEDCOM)', async () => {
            const v = await post('add_variant', {person_id: 501, type: 'misread', last_name: 'Mazand', source_note: 'table des décès, 1824'});
            await assert.rejects(() => post('set_primary_variant', {id: v.id}), /mauvaise lecture n’est pas un vrai nom/);
            const r = await get('people', {q: 'Mazand'}).catch(() => get('research', {q: 'Mazand', category: 'all'})); assert.match(JSON.stringify(r), /François/, 'la recherche essaie cette écriture');
            assert.strictEqual((await person(501)).person.last_name, 'MAZAUD');
            for (const v of ['5.5.1', '7']) { const ged = await (await fetch(`${B.url}api.php?action=export_gedcom&gedcom_version=${v}`, {headers: {Cookie: cookie}})).text(); assert.match(ged, /^0 HEAD/, v); assert.match(ged, /MAZAUD/, v); assert.doesNotMatch(ged, /Mazand/i, `GEDCOM ${v}`); }
        });
        await t('serveur : la fiche montre la ligne de l’enquête (« aux deux endroits »), et garde la sienne ; changée d’un côté, elle change des deux ; ↶', async () => {
            let f = (await person(501)).fisc; assert.strictEqual(f.who.last, 'MAZAUD'); assert.deepStrictEqual(f.list.map(x => [x.src, x.inv, x.on, x.c.st]), [['inv', 61, 1, 'neant']]); assert.ok(f.list[0].n > 0); assert.deepStrictEqual((await person(502)).fisc, []);
            const r = await eq('fisc_block', {investigation_id: 61, block: 'c_ligne', data: {...f.list[0].c, cote: '3 Q 146'}}); assert.strictEqual((await fisc()).cote, '3 Q 146'); assert.strictEqual(r.before.cote, '3 Q 145');
            await eq('fisc_block', {investigation_id: 61, block: 'c_ligne', data: r.before, bin: r.bin}); assert.strictEqual((await fisc()).cote, '3 Q 145');
            const s = await eq('fisc_save', {person_id: 502, data: {...C.blank(), st: 'decl', num: '12', ou: 'enq', title: 'La ligne de Catherine'}}); f = (await person(502)).fisc; assert.deepStrictEqual(f.list.map(x => [x.src, x.on, x.c.ou, x.c.num, x.c.title]), [['row', 1, 'fiche', '12', 'La ligne de Catherine']]);
            const g = await eq('fisc_delete', {id: s.id}); assert.deepStrictEqual((await person(502)).fisc, []); await eq('fisc_restore', {row: g.row}); assert.strictEqual((await person(502)).fisc.list[0].id, s.id);
            await assert.rejects(() => eq('fisc_save', {person_id: 502, data: C.blank()}), /Dis ce qu’il y a au bout de la ligne/); await assert.rejects(() => eq('fisc_save', {person_id: 99999, data: {...C.blank(), st: 'neant'}}), /introuvable/);
            // vers une enquête neuve, puis ↶
            const a = await eq('fisc_add', {investigation_id: 0, title: 'Que laissait Catherine ?', question: 'Que laissait Catherine à sa mort ?', person_id: 502, row: s.id}); assert.strictEqual(a.created, 1);
            assert.deepStrictEqual((await person(502)).fisc.list.map(x => [x.src, x.c.ou, x.on]), [['inv', 'deux', 1]]); await eq('fisc_drop', {investigation_id: a.investigation_id, block: a.block, created: a.created, row: a.row, bin: a.bin});
            assert.deepStrictEqual((await person(502)).fisc.list.map(x => [x.src, x.id]), [['row', s.id]]); assert.strictEqual(Number(B.sql(`SELECT count(*) FROM investigations WHERE id=${a.investigation_id}`)[0][0]), 0, 'l’enquête faite exprès est repartie');
        });
        await t('serveur : une copie de l’enquête et un modèle ne recopient ni les numéros, ni la ligne', async () => {
            const m = JSON.parse(B.php(`require 'lib/paths.php'; require 'lib/bootstrap.php'; require_once 'lib/enquetes_plus.php'; $p = enqp_perso(db(), 61); echo json_encode(enqm_perso_clean(db(), $p));`)), c = (m.custom || []).find(x => x.kind === 'fisc');
            assert.ok(c); assert.deepStrictEqual([c.st, c.lu, c.cote, c.mid], ['', '', '', 0]); assert.doesNotMatch(JSON.stringify(m), /Mazand|3 Q 145/);
        });
        await t('consultation : rien d’une fiche vivante ou confidentielle ; aucune écriture possible', async () => {
            await save(63, p => { p.custom.push(block({id: 'c_prive', st: 'neant', lu: 'Valombe', cote: '3 Q 777'})); }); await save(61, p => { p.custom.push(block({id: 'c_autre', st: 'neant', lu: 'Valombe', cote: '3 Q 888', p: {id: 503, n: 'Étienne VALOMBRE'}})); });
            kiosk(true);
            try {
                const d = JSON.stringify(await detail(61)); assert.match(d, /Mazand/); assert.doesNotMatch(d, /3 Q 888|Valombe|VALOMBRE/); assert.doesNotMatch(JSON.stringify(await detail(63).catch(e => String(e))), /3 Q 777|Valombe/);
                assert.deepStrictEqual((await get('enquetes_plus', {op: 'fisc', pid: 503}).catch(() => ({who: {hid: 1}}))).who, {id: 0, hid: 1}); assert.deepStrictEqual((await get('enquetes_plus', {op: 'fisc', pid: 504}).catch(() => ({who: {hid: 1, id: 0}}))).who.hid, 1);
                assert.strictEqual((await get('enquetes_plus', {op: 'fisc', pid: 501})).who.vars[0].s, undefined, 'la note d’une variante ne sort pas');
                for (const [op, b] of [['fisc_save', {person_id: 501, data: {...C.blank(), st: 'neant'}}], ['fisc_block', {investigation_id: 61, block: 'c_ligne', data: {}}], ['fisc_freeze', {investigation_id: 61}], ['fisc_add', {investigation_id: 61, person_id: 501, data: {st: 'neant'}}]]) await assert.rejects(() => eq(op, b), /consultation|protég|lecture/i, op);
            } finally { kiosk(false); }
            await save(61, p => { p.custom = p.custom.filter(c => c.id !== 'c_autre'); });
        });
        await t('une lecture n’écrit rien : ni table, ni numéro, ni recherche', async () => {
            const dump = () => B.php(`$p = new PDO('sqlite:'.getenv('GENEALOGY_DATA_DIR').'/genealogy.sqlite'); echo md5(json_encode([$p->query('SELECT * FROM investigation_extras')->fetchAll(), $p->query('SELECT * FROM investigation_negatives')->fetchAll(), $p->query("SELECT name FROM sqlite_master ORDER BY name")->fetchAll(), $p->query('SELECT * FROM name_variants')->fetchAll()]));`);
            await detail(61); await person(501); const a = dump(); await detail(61); await detail(62); await person(501); await person(502); await get('enquetes_plus', {op: 'fisc', pid: 501}); await get('enquetes_plus', {op: 'fisc', iid: 61}); assert.strictEqual(dump(), a);
        });
        await t('les fichiers sont branchés : la page charge le style et le script avant la page à la carte ; la FAQ répond aux quatre questions', () => {
            const html = read('index.php'), at = s => { const i = html.indexOf(s); assert.ok(i > 0, s); return i; };
            at('assets/css/blocs-fisc.css'); assert.ok(at('assets/js/heritage-blocs-communs.js') < at('assets/js/heritage-blocs-fisc.js') && at('assets/js/heritage-blocs-fisc.js') < at('assets/js/heritage-enquete-perso.js'));
            const faq = read('assets/js/heritage-more.js'); for (const q of ['Une table des décès du fisc, c’est quoi ? Où la trouver ?', 'Que veulent dire « certificat d’indigence » et « néant » ?', 'Pourquoi l’app a-t-elle fermé des pistes ? Comment les rouvrir ?', 'Un index écrit mal son nom : comment garder cette écriture ?']) assert.ok(faq.includes(q), q);
        });
    } finally { await B.stop(); }
    if (process.env.NO_BROWSER === '1') { console.log(fails ? `\n${fails} échec(s)` : '\nTout est bon (sans navigateur).'); process.exit(fails ? 1 : 0); }

    /* ═════════ 3. l'écran ═════════ */
    const PHOTOS = process.env.FISC_PHOTOS || ''; if (PHOTOS) fs.mkdirSync(PHOTOS, {recursive: true});
    const sleep = ms => new Promise(r => setTimeout(r, ms)), until = async (fn, msg, n = 160) => { for (let i = 0; i < n; i++) { if (await fn()) return; await sleep(150); } throw new Error('attendu : ' + msg); };
    const W = await R.start({base: 'famille', w: 1440, h: 900, context: {deviceScaleFactor: PHOTOS ? 2 : 1}, seed: SEED + String.raw`
$pdo->exec("INSERT INTO archive_digest_entries(id,archive_service,archive_reference,year_text,record_type,status,searched,found,page_number) VALUES(41,'Archives départementales de la Corrèze','3 Q 146','1851','succession','done','Catherine LACOMBE','Certificat d’indigence, néant','62')");
$pdo->exec("INSERT INTO archive_digest_sought(archive_digest_id,person_id) VALUES(41,502)");`});
    const p = W.page; p.setDefaultTimeout(45000);
    await W.ctx.addInitScript(() => { window.LCNDA_SHEET_LAZY_OFF = true; }); await p.evaluate(() => { window.LCNDA_SHEET_LAZY_OFF = true; }); // la fiche entière tout de suite (app-fiche-lazy.js), sans attendre le défilement
    try {
        // une page de registre inventée, à la place de photo1.png : de quoi découper une ligne
        const png = await p.evaluate(() => {
            const c = document.createElement('canvas'); c.width = 900; c.height = 1200; const x = c.getContext('2d'); x.fillStyle = '#efe4cb'; x.fillRect(0, 0, 900, 1200); x.strokeStyle = '#8c7a5a'; x.lineWidth = 2; [60, 330, 520, 850].forEach(v => { x.beginPath(); x.moveTo(v, 40); x.lineTo(v, 1160); x.stroke(); });
            const rows = [['Lacombe, Marie', '2 août 1824', 'Déclaration du 9 septembre, n° 118'], ['Durand, Léonard', '11 août 1824', 'Néant'], ['Mazand, François', '14 août 1824', 'Certificat d’indigence du 20 septembre'], ['Valombre, Jean', '27 août 1824', 'Déclaration du 3 octobre, n° 131']];
            x.fillStyle = '#3b2a18'; x.font = 'italic 25px Georgia, serif'; rows.forEach((r, i) => { const y = 160 + i * 150; x.beginPath(); x.moveTo(60, y + 70); x.lineTo(850, y + 70); x.stroke(); x.fillText(r[0], 74, y, 250); x.fillText(r[1], 344, y, 170); x.fillText(r[2], 534, y, 310); if (i === 2) x.fillText('donné par le maire. Néant.', 534, y + 38, 310); });
            return c.toDataURL('image/png').split(',')[1];
        });
        fs.writeFileSync(path.join(W.data, 'media', 'photo1.png'), Buffer.from(png, 'base64'));
        const get = (op, q = {}) => p.evaluate(([o, x]) => window.LCNDA_APP.api('enquetes_plus', {op: o, ...x}).then(r => r.result ?? r), [op, q]);
        const send = (op, b = {}) => p.evaluate(([o, x]) => window.LCNDA_APP.api('enquetes_plus', {}, {method: 'POST', body: {op: o, ...x}}).then(r => r.result ?? r), [op, b]);
        const mine = async (id = 61) => ((await get('detail', {id})).extras?.perso?.custom || []).find(c => c.kind === 'fisc') || null;
        /** la capture ; d'un morceau plus haut que l'écran : la fenêtre s'agrandit le temps de la photo (l'app défile dans #workspace) */
        const shot = async (name, sel = '') => { if (!PHOTOS) return; const v = p.viewportSize(); if (sel) { await p.setViewportSize({width: v.width, height: 2400}); await p.locator(sel).first().scrollIntoViewIfNeeded(); } await sleep(600); await (sel ? p.locator(sel).first() : p).screenshot({path: path.join(PHOTOS, `${name}.png`)}); if (sel) await p.setViewportSize(v); };
        const open = async id => { await W.closeAll(); await p.evaluate(i => { const A = window.LCNDA_APP; A.state.enquetesTab = 'enquetes'; A.state.currentInvestigationId = i; A.state.investigationFolderId = 0; A.setModule('enquetes'); }, id); await p.waitForSelector('.investigation-detail [data-enq-grid]', {timeout: 60000}); await W.quiet(300, 20000); };
        const sheet = async id => { await W.closeAll(); await p.evaluate(i => window.LCNDA_APP.openPersonById(i), id); await p.waitForFunction(i => Number(window.LCNDA_APP.state.currentPerson?.person?.id) === i && document.querySelector('#workspace .person-page [data-pblock]'), id); await W.quiet(300, 20000); };
        /** ce bloc de la fiche, à l'écran : sur téléphone, sa section est repliée au départ (app-sections.js) */
        const bring = async (key, sel) => { await p.evaluate(k => window.LCNDA_SECTIONS?.revealBlock?.(k), key); await p.waitForSelector(sel); };
        const undo = async re => { await until(() => p.evaluate(r => { const x = [...document.querySelectorAll('.ui-toast')].reverse().find(y => new RegExp(r).test(y.textContent) && y.querySelector('button')); if (!x) return false; x.querySelector('button').click(); return true; }, re), `« ↶ Annuler » de « ${re} »`); await W.quiet(300, 15000); };
        const text = sel => p.evaluate(q => (document.querySelector(q)?.innerText || '').replace(/\s+/g, ' ').trim(), sel), DLG = 'dialog.fisc-dlg[open]';
        let KEY = '', BLK = '';
        const fill = o => p.evaluate(([d, x]) => { for (const [k, v] of Object.entries(x)) { const el = document.querySelector(`${d} [name="${k}"]`); el.value = v; el.dispatchEvent(new Event('input', {bubbles: true})); } }, [DLG, o]);
        const pick = (name, v) => p.evaluate(([d, n, x]) => { const el = document.querySelector(`${d} [name="${n}"][value="${x}"]`); if (el.type === 'checkbox' ? true : !el.checked) el.click(); }, [DLG, name, v]);
        const save = async () => { await p.click(`${DLG} [data-ok]`); await p.waitForSelector(DLG, {state: 'detached', timeout: 60000}).catch(() => p.waitForFunction(d => !document.querySelector(d), DLG, {timeout: 60000})); await W.quiet(300, 20000); };
        /** rien ne sort du cadre : ni la page, ni un texte d'une carte, ni un bouton */
        const fits = sel => p.evaluate(q => { const out = []; const W0 = document.documentElement.clientWidth; if (document.documentElement.scrollWidth > W0 + 1) out.push(`page ${document.documentElement.scrollWidth} > ${W0}`);
            for (const box of document.querySelectorAll(q)) { const b = box.getBoundingClientRect(); for (const e of box.querySelectorAll('*')) { if (e.closest('svg') || !e.getClientRects().length) continue; const r = e.getBoundingClientRect(); if (r.width && (r.right > Math.min(b.right, W0) + 1.5 || r.left < b.left - 1.5)) out.push(`${e.tagName}.${String(e.className).slice(0, 40)} ${Math.round(r.left)}→${Math.round(r.right)} hors de ${Math.round(b.left)}→${Math.round(b.right)}`); } } return out.slice(0, 5); }, sel);

        await t('écran : le bloc vient de « ＋ Ajouter un bloc » (Pour chercher) et se remplit par une seule fenêtre à quatre onglets, avec l’aperçu ; ↶', async () => {
            await open(61); await p.click('.investigation-detail .enq-org-btn'); await p.waitForSelector('.investigation-detail.enq-editing'); await p.click('.enq-orgbar [data-enq-add]'); await p.waitForSelector('dialog.enq-lib[open] [data-blk-lib-q]');
            const found = async q => { await p.fill('dialog.enq-lib[open] [data-blk-lib-q]', q); await sleep(200); return p.evaluate(() => [...document.querySelectorAll('dialog.enq-lib[open] [data-blk-lib-card]:not([hidden])')].map(c => [c.dataset.enqLibXkind || '', c.closest('[data-blk-lib-grp]')?.dataset.blkLibGrp || ''])); };
            assert.ok((await found('table des deces')).some(x => x[0] === 'fisc'), 'trouvé par « table des décès »'); assert.deepStrictEqual((await found('fisc')).find(x => x[0] === 'fisc'), ['fisc', 'search']); await shot('01-bibliotheque', 'dialog.enq-lib[open]');
            await p.click('dialog.enq-lib[open] [data-enq-lib-xkind="fisc"]'); await until(mine, 'le bloc ajouté'); KEY = (await mine()).id; BLK = `#workspace [data-enq-blk="${KEY}"]`; await W.closeAll(); await p.click('.investigation-detail .enq-org-btn'); await p.waitForSelector(`${BLK} .empty-line`);
            assert.match(await text(BLK), /Recopie la ligne de la table des décès/); await p.click(`${BLK} [data-fd-tab="ligne"]`); await p.waitForSelector(DLG);
            assert.deepStrictEqual(await p.evaluate(d => [...document.querySelectorAll(`${d} [data-fd-go]`)].map(b => b.dataset.fdGo), DLG), ['ligne', 'faute', 'piece', 'regl']); assert.match(await text(`${DLG} [data-fd-see]`), /Dis ce qu’il y a au bout de la ligne/);
            await p.click(`${DLG} [data-ok]`); await sleep(300); assert.ok(await p.$(DLG), 'sans la fin de la ligne, rien n’est enregistré');
            await pick('fd-st', 'neant'); await fill({bureau: 'Villeneuve', cote: '3 Q 145', img: '27', lu: 'Mazand', cert: '20 septembre 1824', par: 'le maire'});
            assert.match(await text(`${DLG} [data-fd-see]`), /P4.*certificat d’indigence donné par le maire le 20 septembre 1824, puis « néant »\..*Archives départementales, 3 Q 145, bureau de Villeneuve, table des décès, image 27.*Écrit « Mazand » : mauvaise lecture\..*3 pistes fermées, 4 pistes ouvertes/);
            await p.click(`${DLG} [data-fd-img]`); await p.waitForSelector('dialog.mpk-dialog[open] [data-mpk-grid] > *'); await until(() => p.evaluate(() => { const c = [...document.querySelectorAll('dialog.mpk-dialog[open] [data-mpk-grid] *')].find(e => /Portrait d’Henri/.test(e.getAttribute('aria-label') || e.title || e.textContent) && e.closest('[role="option"],button')); if (!c) return false; c.closest('[role="option"],button').click(); return true; }), 'l’image dans la liste');
            await p.click('dialog.mpk-dialog[open] [data-mp="ok"]'); await p.waitForSelector(`${DLG} [data-fd-see] .fisc-line img`);
            await p.click(`${DLG} [data-fd-crop]`); await p.waitForSelector('dialog.enq-k-rect-dlg[open]'); await p.evaluate(() => { const f = document.querySelector('dialog.enq-k-rect-dlg[open] form'); for (const [k, v] of Object.entries({x: 5, y: 33.5, w: 91, h: 10.5})) { f.elements[k].value = v; f.elements[k].dispatchEvent(new Event('input', {bubbles: true})); } }); await p.click('dialog.enq-k-rect-dlg[open] [data-ok]'); await p.waitForSelector(`${DLG} [data-fd-see] svg.enq-k-crop`);
            await shot('02-fenetre-ligne'); await save();
            const c = await mine(); assert.deepStrictEqual([c.st, c.bureau, c.cote, c.img, c.lu, c.par, c.mid], ['neant', 'Villeneuve', '3 Q 145', '27', 'Mazand', 'le maire', 1]); assert.strictEqual(c.crop.length, 4);
            await until(async () => (await text(`${BLK} .enq-blk-head h3 .fisc-num`)) === 'P4', 'le numéro P4 dans l’en-tête'); assert.strictEqual(await p.evaluate(b => document.querySelectorAll(`${b} .fisc-num`).length, BLK), 1); assert.ok(await p.$(`${BLK} .fisc-line svg.enq-k-crop`));
            await undo('enregistré'); assert.strictEqual((await mine()).st, ''); await p.waitForSelector(`${BLK} .empty-line`); await undo('Annulé'); await until(async () => (await mine()).st === 'neant', '↷ Rétablir la remet'); await until(async () => (await text(`${BLK} .enq-blk-head h3 .fisc-num`)) === 'P4', 'et son numéro');
        });
        await t('écran : ce que ça ferme, ce que ça ouvre : ↩ Rouvrir puis ↶ ; « Dans mes pistes » ; 🗑 le bloc « Ce que j’ai écarté » les reprend', async () => {
            await p.click(`${BLK} details.fisc-det > summary`); await p.waitForSelector(`${BLK} .fisc-two`); assert.strictEqual(await p.evaluate(b => document.querySelectorAll(`${b} .fisc-lead.is-off`).length, BLK), 3); assert.match(await text(BLK), /« Néant » veut dire : rien de déclaré ni de taxé dans ce bureau\. Un testament ou un contrat chez un notaire peut exister quand même\./);
            assert.deepStrictEqual(await fits(BLK), []); await shot('03-bloc', BLK);
            await p.click(`${BLK} [data-fd-re="inv"]`); await until(async () => (await mine()).re?.inv === 1, 'rouverte'); await until(() => p.evaluate(b => document.querySelectorAll(`${b} .fisc-lead.is-off`).length === 2 && document.querySelector(`${b} details.fisc-det`).open, BLK), 'la page suit, les pistes restent ouvertes');
            await undo('de nouveau à faire'); assert.ok(!(await mine()).re?.inv); await until(() => p.evaluate(b => document.querySelectorAll(`${b} .fisc-lead.is-off`).length === 3, BLK), 'refermée par ↶');
            await p.click(`${BLK} [data-fd-add="0"]`); await until(() => p.evaluate(b => /dans tes pistes/.test(document.querySelector(b).textContent), BLK), 'dans mes pistes'); assert.ok(W.sql("SELECT title, notes FROM investigation_items WHERE investigation_id=61").some(r => r[0] === 'Les secours aux pauvres' && /Bureau de bienfaisance/.test(r[1])));
            const bin = await p.evaluate(() => [...document.querySelectorAll('#workspace [data-enq-blk]')].find(b => /Ce que j’ai écarté et pourquoi/.test(b.querySelector('h3')?.textContent || ''))?.innerText || ''); assert.match(bin, /Déclaration de succession[\s\S]*Inventaire après décès[\s\S]*Testament/); assert.match(bin, /P4/);
        });
        await t('écran : « Mazand » rangé dans ses variantes, puis ↶ ; d’où vient la faute : l’étape où elle commence ; l’écriture sert à chercher', async () => {
            const vars = () => W.sql("SELECT last_name, type, source_note FROM name_variants WHERE person_id=501"); await p.click(`${BLK} [data-fd-var]`); await until(() => vars().length === 1, 'la variante'); assert.deepStrictEqual(vars(), [['Mazand', 'misread', 'table des décès, 1824']]);
            await undo('rangé dans ses variantes'); await until(() => vars().length === 0, '↶ la variante s’en va'); await p.click(`${BLK} [data-fd-tab="faute"]`); await p.waitForSelector(`${DLG} [data-fd-pane="faute"]:not([hidden])`); await fill({index: 'Mazand'});
            assert.deepStrictEqual(await p.evaluate(d => [...document.querySelectorAll(`${d} .fisc-chain > li`)].map(li => [li.dataset.fdStep, li.classList.contains('is-first'), li.querySelector('.fisc-r').textContent]), DLG), [['acte', false, '? pas vu'], ['liste', false, '? pas vu'], ['lu', true, '✗ faute'], ['index', false, '✗ faute']]);
            assert.match(await text(`${DLG} [data-fd-dit]`), /déjà dans la table du bureau.*n’a rien inventé : il a recopié/); await p.click(`${DLG} [data-fd-rg]`); await until(async () => /Mazand mauvaise lecture/i.test(await text(`${DLG} [data-fd-vars]`)), 'rangée dans la fenêtre'); assert.match(await text(`${DLG} [data-fd-chips]`), /MAZAUD.*Mazand/); await shot('04-fenetre-faute'); await save();
            await until(() => vars().length === 1, 'enregistrée avec la ligne'); assert.strictEqual(vars()[0][1], 'misread'); assert.strictEqual((await mine()).index, 'Mazand'); await until(async () => /rangé dans ses variantes de nom/.test(await text(BLK)), 'le bloc le dit');
        });
        await t('écran : la pièce, son texte tout seul (ou réécrit) ; « P4 » dans la conclusion est un lien ; le rapport : la pièce, la liste, des liens qui restent dans la page', async () => {
            await p.click(`${BLK} [data-fd-tab="piece"]`); await p.waitForSelector(`${DLG} [data-fd-pane="piece"]:not([hidden])`); assert.match(await p.inputValue(`${DLG} [name="concl"]`), /^Il ne laissait rien à déclarer dans ce bureau\./); await shot('05-fenetre-piece');
            await fill({concl: 'Rien à déclarer à Villeneuve.'}); assert.ok(await p.isVisible(`${DLG} [data-fd-auto="concl"]`)); await p.click(`${DLG} [data-fd-auto="concl"]`); assert.match(await p.inputValue(`${DLG} [name="concl"]`), /^Il ne laissait rien/);
            await p.click(`${DLG} [data-fd-go="regl"]`); await pick('fd-ou', 'deux'); await p.evaluate(d => { document.querySelector(`${d} [data-fd-adv]`).open = true; }, DLG); await shot('06-fenetre-reglages'); await save(); assert.strictEqual((await mine()).ou, 'deux');
            await send('save_conclusion', {investigation_id: 61, conclusion: 'Voir P4 : rien à déclarer. P99 n’existe pas.', proof: ''}); await open(61); await p.waitForSelector('.enq-conclusion-text .enq-piece'); assert.strictEqual(await p.evaluate(() => document.querySelectorAll('.enq-conclusion-text .enq-piece').length), 1);
            await p.click('.enq-conclusion-text .enq-piece'); await p.waitForSelector(`${BLK}.enq-flash`, {timeout: 20000}); assert.ok(await p.$$eval('#workspace .investigation-detail .fisc-num.is-mini', l => l.map(x => x.textContent)).then(l => ['P1', 'P2', 'P3'].every(x => l.includes(x))), 'les images ont leur numéro');
            const r = (await p.evaluate(i => window.LCNDA_PARTS.enqReportHtml(i), 61)).html; assert.match(r, /id="piece-4"/); assert.match(r, /<a class="enq-piece" href="#piece-4">P4<\/a> : rien à déclarer/); assert.match(r, /Liste des pièces[\s\S]*P1[\s\S]*P2[\s\S]*P3[\s\S]*P4/); assert.doesNotMatch(r, /<base/); assert.match(r, /Ce qu’elle dit\.[\s\S]*Le nom\.[\s\S]*Ce qu’on en conclut\./); assert.match(r, /id="piece-1"/);
            if (PHOTOS) { const q = await W.ctx.newPage(); await q.setViewportSize({width: 900, height: 1200}); await q.setContent(r, {waitUntil: 'load'}); await q.screenshot({path: path.join(PHOTOS, '07-rapport.png'), fullPage: true}); await q.close(); }
        });
        await t('fiche : la même ligne « aux deux endroits », sa variante dans l’Identité ; « ＋ Bloc » en écrit une autre ; un dépouillement « Succession » devient une pièce', async () => {
            await sheet(501); await bring('fisc', '[data-fd-one]'); assert.match(await text('[data-fd-one]'), /P4.*De l’enquête « Que laissait François \? ».*3 pistes fermées/); await until(() => p.evaluate(() => /Mazand/.test([...document.querySelectorAll('.identity-variant-item')].map(x => x.innerText).join(' ')) && /mauvaise lecture/.test([...document.querySelectorAll('.identity-variant-item')].map(x => x.innerText).join(' '))), 'la variante dans l’Identité');
            await p.evaluate(() => { document.querySelector('[data-fd-one] details.fisc-det').open = true; }); await sleep(200); assert.deepStrictEqual(await fits('[data-fd-one]'), []); await shot('08-fiche', '[data-pblock="fisc"]');
            await p.click('[data-fd-one] [data-fd-re="test"]'); await until(async () => (await mine()).re?.test === 1, 'rouverte depuis la fiche, dans l’enquête aussi'); await undo('de nouveau à faire'); assert.ok(!(await mine()).re?.test);
            await sheet(502); assert.ok(!(await p.$('[data-fd-one]'))); await p.evaluate(() => window.LCNDA_EXT.fiscDeces.openAdd({id: 502})); await p.waitForSelector(DLG); await pick('fd-st', 'decl'); await fill({cote: '3 Q 146', ddecl: '3 juin 1851', num: '127', val: '640 francs'}); await save(); await bring('fisc', '[data-fd-one]'); assert.match(await text('[data-fd-one]'), /déclaration de succession : le 3 juin 1851, n° 127, pour 640 francs.*Aucune piste fermée, 4 pistes ouvertes/); await undo('enregistré'); await until(async () => !(await p.$('[data-fd-one]')), '↶ la ligne s’en va de la fiche');
            await W.closeAll(); await p.evaluate(() => { const A = window.LCNDA_APP; A.state.researchKind = 'archive_digest'; A.setModule('recherche'); }); await p.waitForSelector('[data-archive-digest-id="41"] [data-fd-digest]', {timeout: 60000}); await p.click('[data-archive-digest-id="41"] [data-fd-digest]'); await p.waitForSelector('dialog.fisc-place[open] select[name="fd-inv"]:not([disabled])');
            assert.deepStrictEqual(await p.evaluate(() => { const f = document.querySelector('dialog.fisc-place[open] form'); return [f.elements['fd-end'].value, f.elements['fd-inv'].value, f.elements['fd-title'].value]; }), ['neant', '0', 'Que laissait Catherine LACOMBE ?']); await shot('09-depouillement', 'dialog.fisc-place[open]'); await p.click('dialog.fisc-place[open] [data-ok]'); await p.waitForSelector('.investigation-detail [data-enq-blk] .fisc-num', {timeout: 60000});
            const id = Number(W.sql("SELECT id FROM investigations WHERE title='Que laissait Catherine LACOMBE ?'")[0][0]), c = await mine(id); assert.deepStrictEqual([c.st, c.cote, c.img], ['neant', '3 Q 146', '62']); await undo('ajouté à l’enquête'); await until(() => !W.sql(`SELECT id FROM investigations WHERE id=${id}`).length, '↶ l’enquête neuve repart');
        });
        await t('chercher : « Où chercher ? » et « Rechercher en ligne » essaient aussi l’écriture fautive ; son nom ne change pas', async () => {
            await W.closeAll(); await p.evaluate(() => { window.LCNDA_EXT.ouChercher.openPerson(501); }); await p.waitForSelector('[data-ouc-last]');
            const o = await p.evaluate(() => { const s = document.querySelector('[data-ouc-last]'); return [...s.options].map(x => x.textContent); }); assert.match(o.join(' | '), /MAZAUD.*Mazand/); await shot('10-ou-chercher'); const before = await p.evaluate(() => [...document.querySelectorAll('a[href^="http"]')].filter(a => /mazaud/i.test(a.href)).length); assert.ok(before > 0, 'des liens avec son nom');
            await p.selectOption('[data-ouc-last]', {index: o.findIndex(x => /Mazand/.test(x))}); await until(() => p.evaluate(() => [...document.querySelectorAll('a[href^="http"]')].some(a => /mazand/i.test(a.href))), 'les liens essaient Mazand'); assert.strictEqual(W.sql('SELECT last_name FROM persons WHERE id=501')[0][0], 'MAZAUD');
            // la fiche, « Rechercher en ligne » : le même choix, et les adresses des sites suivent
            await sheet(501); const site = () => p.evaluate(() => [...document.querySelectorAll('#workspace [data-web-search] [data-ws-site]')].map(a => a.href).filter(h => /^http/.test(h)).map(h => (/mazand/i.test(h) ? 'Mazand' : /mazaud/i.test(h) ? 'Mazaud' : '')).filter(Boolean)); await until(async () => (await site()).length > 3, 'les sites de la fiche');
            assert.deepStrictEqual([...new Set(await site())], ['Mazaud']); await p.evaluate(() => { const s = document.querySelector('#workspace [data-web-search] [data-ws-last]'); s.selectedIndex = [...s.options].findIndex(x => /Mazand/.test(x.textContent)); s.dispatchEvent(new Event('change', {bubbles: true})); }); assert.deepStrictEqual([...new Set(await site())], ['Mazand']);
        });
        await t('390 px, sombre : le bloc, la fenêtre et ses quatre onglets, la fiche : rien ne sort du cadre', async () => {
            await p.addInitScript(() => { let v; Object.defineProperty(window, 'LCNDA_SETTINGS', {configurable: true, get: () => v, set: x => { try { if (x && typeof x === 'object') x['genealogie-design'] = JSON.stringify({...JSON.parse(x['genealogie-design'] || '{}'), preset: 'dark'}); } catch (_) {} v = x; }}); try { localStorage.setItem('genealogie-design', JSON.stringify({...JSON.parse(localStorage.getItem('genealogie-design') || '{}'), preset: 'dark'})); } catch (_) {} });
            await p.setViewportSize({width: 390, height: 844}); await p.goto(W.url, {waitUntil: 'commit'}); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_APP.state.hasRendered, null, {timeout: 180000}); assert.strictEqual(await p.evaluate(() => document.documentElement.dataset.theme), 'dark');
            await open(61); await p.waitForSelector(`${BLK} details.fisc-det`); await p.evaluate(b => { document.querySelector(`${b} details.fisc-det`).open = true; document.querySelector(b).scrollIntoView({block: 'start'}); }, BLK); await sleep(300); assert.deepStrictEqual(await fits(BLK), [], 'le bloc'); await shot('11-telephone-bloc', BLK);
            await p.click(`${BLK} [data-fd-tab="ligne"]`); await p.waitForSelector(DLG); for (const [i, k] of ['ligne', 'faute', 'piece', 'regl'].entries()) { await p.evaluate(([d, x]) => document.querySelector(`${d} [data-fd-go="${x}"]`).click(), [DLG, k]); if (k === 'regl') await p.evaluate(d => { document.querySelector(`${d} [data-fd-adv]`).open = true; }, DLG); await sleep(250); assert.deepStrictEqual(await fits(DLG), [], k); await shot(`12-telephone-${i + 1}-${k}`); }
            await W.closeAll(); await sheet(501); await bring('fisc', '[data-fd-one]'); await p.evaluate(() => { document.querySelector('[data-fd-one] details.fisc-det').open = true; }); await sleep(300); assert.deepStrictEqual(await fits('[data-fd-one]'), [], 'la fiche'); await shot('13-telephone-fiche', '[data-pblock="fisc"]');
        });
        await t('consultation : tout se lit, rien ne se change ; aucune erreur dans la page', async () => {
            const f = W.php("require 'lib/paths.php'; require 'lib/bootstrap.php'; echo kiosk_path();").trim(); fs.writeFileSync(f, JSON.stringify({hash: 'essai', since: '2026-12-05'})); W.take();
            try { await p.setViewportSize({width: 1440, height: 900}); await p.goto(W.url, {waitUntil: 'commit'}); await p.waitForFunction(() => document.body?.classList.contains('is-kiosk') && window.LCNDA_APP?.state?.hasRendered, null, {timeout: 180000}); await open(61); await p.waitForSelector(`${BLK} details.fisc-det`); await p.evaluate(b => { document.querySelector(`${b} details.fisc-det`).open = true; }, BLK); await sleep(300);
                assert.match(await text(BLK), /P4.*3 pistes fermées/); assert.strictEqual(await p.evaluate(b => document.querySelectorAll(`${b} [data-fd-tab], ${b} [data-fd-re], ${b} [data-fd-fe], ${b} [data-fd-add], ${b} [data-fd-var]`).length, BLK), 0); await sheet(501); await bring('fisc', '[data-fd-one]'); assert.strictEqual(await p.evaluate(() => document.querySelectorAll('[data-fd-one] [data-fd-tab], [data-fd-one] [data-fd-re], [data-fd-new]').length), 0);
            } finally { fs.rmSync(f, {force: true}); }
            assert.deepStrictEqual(W.take().filter(e => !/HTTP 40[13]/.test(e)), []);
        });
        await t('aucune erreur de script pendant tout le parcours', () => { assert.deepStrictEqual(W.errs.filter(e => /^(JS|console|fenêtre)/.test(e)), []); });
    } finally { await W.stop(); }
    console.log(fails ? `\n${fails} échec(s)` : '\nTout est bon.'); process.exit(fails ? 1 : 0);
})();
