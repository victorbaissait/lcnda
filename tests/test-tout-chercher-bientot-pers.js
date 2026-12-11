'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🔎 Tout chercher — les critères « bientôt » du lot « pers », devenus de vrais critères :   node tests/test-tout-chercher-bientot-pers.js
 *  Parties (dans:cartes, dans:trésors, dans:corbeille, champ:), Lire (lire:fautes, lire:prénoms, lire:anciens-noms, proche:),
 *  Parmi (cousins:, lignée-père:, lignée-mère:, contemporains:, même-lieu:), Quand (mois:, jour:, saison:, calendrier:),
 *  Âges (écart-âge:, durée-mariage:, délai-baptême:, âge-mère:, âge-père:).
 *  Chaque critère : le bon résultat (exactement, sur la petite famille ajoutée), une étiquette ✕ ; le volet : plus de « bientôt » pour eux ;
 *  une lettre scellée ne se lit pas ; un vivant n'est pas montré en consultation (kiosque), où Cartes, Trésors et Corbeille sont cachés ;
 *  390 px sans défilement de côté ; pas d'erreur JS.  Noms inventés (MAZAUD, LACOMBE, DURAND, VALOMBRE).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {findPhp, devBundledPhp, phpRuntimeArgs} = require('../electron/php-server');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const root = path.join(__dirname, '..');

const results = [];
const t = (name, fn) => { try { fn(); results.push(['ok', name]); } catch (e) { results.push(['ÉCHEC', name, e.message]); } };

/** une petite famille sur 4 générations (9101…9111), des cartes, des diagrammes et des trésors (dont un jeté, une lettre scellée) */
function seedMore(tmp) {
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php'; require 'lib/bootstrap.php'; $p = db();
foreach (['diagrams', 'cartes_perso', 'tresors', 'tresors_mes', 'cartes_outils', 'sources_ouvertes_4'] as $f) { if (is_file("lib/$f.php")) { require_once "lib/$f.php"; } }
foreach (['diagrams_ensure', 'cartes_perso_schema', 'tresors_ensure', 'tresor_mes_ensure', 'cartes_outils_schema'] as $fn) { if (function_exists($fn)) { $fn($p); } }
$t = fn($tag) => (int) $p->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' LIMIT 1")->fetchColumn();
$p->exec("INSERT INTO places(id,name,county,country,latitude,longitude) VALUES(910001,'Valombre-le-Haut','Corrèze','France',45.5,1.8),(910002,'Lacombe-sur-Rive','Corrèze','France',45.6,1.7)");
$p->exec("CREATE TABLE IF NOT EXISTS place_former_names (id INTEGER PRIMARY KEY AUTOINCREMENT, place_id INTEGER NOT NULL, name TEXT NOT NULL, year INTEGER NOT NULL DEFAULT 0, origin TEXT NOT NULL DEFAULT '', batch TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
$p->exec("INSERT INTO place_former_names(place_id,name,year) VALUES(910001,'Montagut-la-Vieille',1790)");
$per = $p->prepare("INSERT INTO persons(id,first_name,last_name,gender,living_status) VALUES(?,?,?,?,?)");
// 9101 Antoine VALOMBRE × 9102 Anne DURAND → 9103 Jacques, 9104 Jeanne ; 9103 × 9105 Marie LACOMBE → 9107 Jehan → 9109 Louis
// 9106 Pierre MAZAUD × 9104 Jeanne → 9108 Pierre MAZAUD, 9111 Rose MAZAUD (vivante) ; 9110 Catherine MAZAULT seule
foreach ([[9101,'Antoine','VALOMBRE','male'],[9102,'Anne','DURAND','female'],[9103,'Jacques','VALOMBRE','male'],[9104,'Jeanne','VALOMBRE','female'],[9105,'Marie','LACOMBE','female'],
    [9106,'Pierre','MAZAUD','male'],[9107,'Jehan','VALOMBRE','male'],[9108,'Pierre','MAZAUD','male'],[9109,'Louis','VALOMBRE','male'],[9110,'Catherine','MAZAULT','female']] as $r) { $per->execute([...$r, 'deceased']); }
$per->execute([9111, 'Rose', 'MAZAUD', 'female', 'living']);
$fam = $p->prepare("INSERT INTO families(id,partner1_id,partner2_id) VALUES(?,?,?)");
$fam->execute([9201, 9101, 9102]); $fam->execute([9202, 9103, 9105]); $fam->execute([9203, 9106, 9104]); $fam->execute([9204, 9107, null]);
$ch = $p->prepare("INSERT INTO family_children(family_id,child_id) VALUES(?,?)");
foreach ([[9201, 9103], [9201, 9104], [9202, 9107], [9203, 9108], [9203, 9111], [9204, 9109]] as $c) { $ch->execute($c); }
$ev = $p->prepare("INSERT INTO events(scope,person_id,family_id,event_type_id,date_text,year,sort_date,place_id) VALUES(?,?,?,?,?,?,?,?)");
$B = $t('BIRT'); $C = $t('CHR') ?: $t('BAPM'); $D = $t('DEAT'); $M = $t('MARR');
foreach ([[9101,'3 mars 1700',1700,'1700-03-03'],[9102,'1705',1705,'1705'],[9103,'12 janvier 1730',1730,'1730-01-12'],[9104,'1732',1732,'1732'],[9105,'5 juillet 1735',1735,'1735-07-05'],
    [9106,'1720',1720,'1720'],[9107,'14 février 1760',1760,'1760-02-14'],[9108,'1758',1758,'1758'],[9109,'1790',1790,'1790']] as [$pid, $tx, $y, $sd]) { $ev->execute(['person', $pid, null, $B, $tx, $y, $sd, 910001]); }
$ev->execute(['person', 9107, null, $C, '15 février 1760', 1760, '1760-02-15', 910001]);   // baptisé le lendemain
$ev->execute(['person', 9103, null, $C, '22 janvier 1730', 1730, '1730-01-22', 910001]);   // 10 jours après, un dimanche
foreach ([[9101,1770],[9102,1760],[9103,1795],[9105,1800]] as [$pid, $y]) { $ev->execute(['person', $pid, null, $D, "$y", $y, "$y", 910002]); }
$ev->execute(['family', null, 9201, $M, '7 juin 1727', 1727, '1727-06-07', 910001]);
$ev->execute(['family', null, 9202, $M, '10 décembre 1755', 1755, '1755-12-10', 910002]);
$ev->execute(['family', null, 9203, $M, '20 brumaire an III', 1794, '1794-11-10', 910002]);
$p->exec("UPDATE events SET date_calendar='republican' WHERE date_text LIKE '%brumaire%'");
// 🗺 un diagramme, une carte (et un de chaque jeté) ; ✨ une recette, une lettre scellée jusqu'en 2099
$p->exec("INSERT INTO diagrams(id,name,kind) VALUES(9301,'Moulins VALOMBRE','timeline'),(9302,'Ancien diagramme LACOMBE','tree')");
$p->exec("UPDATE diagrams SET deleted_at=datetime('now') WHERE id=9302");
$p->exec("INSERT INTO custom_maps(id,name,description) VALUES(9401,'Carte des VALOMBRE','les moulins'),(9402,'Carte jetée DURAND','')");
$p->exec("UPDATE custom_maps SET deleted_at=datetime('now') WHERE id=9402");
$p->exec("INSERT INTO tresor_items(id,kind,person_id,title,body) VALUES(9501,'recipe',9101,'La tourte VALOMBRE','farine et beurre'),(9502,'letter',9101,'Lettre scellée','le secret de grand-mère du moulin')");
$p->exec("UPDATE tresor_items SET open_at='2099-01-01' WHERE id=9502");
echo json_encode(['ok' => 1]);`], {cwd: root, encoding: 'utf8', env: {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media')}});
    if (r.status !== 0 || !/"ok":1/.test(r.stdout)) throw new Error(r.stderr || r.stdout);
}

async function run(viewport) {
    const B = await require('./prendre-depuis-seed.js').start({viewport});
    const p = B.page, narrow = viewport.width < 600, tag = `${viewport.width} px`;
    const out = {jsErrs: []};
    p.on('pageerror', e => out.jsErrs.push(e.message));
    const ev = (fn, arg) => p.evaluate(fn, arg);
    const Q = '.tc-page [data-tc-form] [name=q]';
    const overflow = () => ev(() => document.documentElement.scrollWidth - window.innerWidth);
    const openTout = async () => { await ev(() => { const A = window.LCNDA_APP; A.state.researchKind = 'tout'; A.renderSidebar?.(); A.setModule('recherche'); }); await p.waitForSelector('#workspace .tc-page [data-tc-form]', {timeout: 20000}); };
    const done = () => p.waitForFunction(() => { const s = document.querySelector('.tc-page .tc-speed'); return s && !s.classList.contains('is-busy'); }, null, {timeout: 30000});
    const panel = async () => { if (!(await p.$('.tc-page [data-tc-crit]:not([hidden]) [data-tc-tab]'))) await p.click('.tc-page [data-tc-chips] [data-tc-addcrit]'); await p.waitForSelector('.tc-page [data-tc-crit] [data-tc-tab]', {timeout: 5000}); };
    const tab = async k => { await p.click(`.tc-page [data-tc-crit] [data-tc-tab="${k}"]`); await sleep(100); };
    /** la recherche par l'API de la page : {kind: [ids]}, les étiquettes, les sortes laissées de côté */
    const ask = (q, parts) => ev(([q, parts]) => window.LCNDA_APP.api('tout_chercher', {q: q + ' max:500', o: JSON.stringify(parts ? {parts} : {})}).then(r => {
        const by = {}; (r.groups || []).forEach(g => (g.items || []).forEach(it => { (by[it.k] = by[it.k] || []).push(it.id); }));
        Object.values(by).forEach(a => a.sort((x, y) => x - y));
        return {ok: !!r.groups, by, chips: (r.chips || []).map(c => c.k + '=' + c.t), skipped: r.skipped || [], problem: r.problem || '', ms: r.ms,
            txt: (r.groups || []).flatMap(g => (g.items || []).map(i => [i.t, i.s, i.x].join(' '))).join(' | ')};
    }, e => ({err: e.message})), [q, parts]);
    try {
        seedMore(B.tmp);
        await ev(() => { ['genealogie-tout-chercher', 'genealogie-menus'].forEach(k => localStorage.removeItem(k)); });
        await openTout();
        if (!narrow) {
            const PP = ['persons', 'places'];
            const Qs = {
                cousins: ['cousins:"Jehan VALOMBRE"'], lpere: ['lignée-père:"Louis VALOMBRE"'], lmere: ['lignée-mère:"Jeanne VALOMBRE"'], contemp: ['contemporains:"Jacques VALOMBRE"'],
                memelieu: ['même-lieu:"Louis VALOMBRE"'], juin: ['mois:juin'], dimanche: ['jour:dimanche'], hiver: ['saison:hiver'], repub: ['calendrier:républicain'],
                ecart: ['écart-âge:10..'], duree: ['durée-mariage:40..'], bapt: ['délai-baptême:0..3'], mere: ['âge-mère:..30'], pere: ['âge-père:30..'],
                prenom0: ['Jean'], prenom: ['Jean lire:prénoms'], faute0: ['Mazaut'], faute: ['Mazaut lire:fautes'], ancien0: ['Montagut', PP], ancien: ['Montagut lire:anciens-noms', PP],
                champNom: ['Valombre champ:nom', PP], champLieu: ['Valombre champ:lieu', PP], proche: ['Pierre MAZAUD proche:1'], loin: ['Pierre VALOMBRE proche:1'],
                cartes: ['VALOMBRE dans:cartes'], tresors: ['VALOMBRE dans:trésors'], scellee: ['secret dans:trésors'], corbeille: ['LACOMBE dans:corbeille'], corbeille2: ['DURAND dans:corbeille']};
            out.r = {};
            for (const [k, [q, parts]] of Object.entries(Qs)) out.r[k] = await ask(q, parts);
        }
        // le volet : plus de « bientôt » ; cocher « fautes tolérées » écrit lire:fautes
        await panel();
        out.soonLeft = {};
        for (const k of ['main', 'people', 'family']) { await tab(k); out.soonLeft[k] = await ev(() => [...document.querySelectorAll('.tc-page [data-tc-crit] .is-soon')].map(x => x.dataset.tcRow)); }
        await tab('main');
        out.rows = await ev(() => [...document.querySelectorAll('.tc-page [data-tc-crit] [data-tc-row]')].map(x => x.dataset.tcRow));
        await p.fill(Q, 'Catherine Mazaut');   // (Mazaut seul : plus de 100 MAZAUD dans la base d'essai)
        await p.click('.tc-page [data-tc-crit] [data-tc-flag="lire:fautes"]');
        await sleep(200);
        out.barAfter = await p.inputValue(Q);
        await p.click('.tc-page [data-tc-form] button[type=submit]'); await done(); await sleep(300);
        out.chipUi = await ev(() => !!document.querySelector('.tc-page [data-tc-chip="f:lfautes"]'));
        out.uiNames = await ev(() => [...document.querySelectorAll('.tc-page [data-tc-res] .tc-open')].map(b => b.textContent).join(' | '));
        if (process.env.TCP_DEBUG) out.uiDbg = await ev(() => document.querySelector('.tc-page [data-tc-res]')?.textContent.slice(0, 600) + ' ## ' + document.querySelector('.tc-page .tc-speed')?.textContent);
        out.critOverflow = await overflow();
        // une recherche dans les cartes, depuis la barre
        await p.fill(Q, 'VALOMBRE dans:cartes'); await p.click('.tc-page [data-tc-form] button[type=submit]'); await done(); await sleep(300);
        out.uiMaps = await ev(() => [...document.querySelectorAll('.tc-page [data-tc-res] .tc-open')].map(b => b.textContent).join(' | '));
        // 🔒 consultation (kiosque)
        if (!narrow) {
            fs.writeFileSync(path.join(B.tmp, 'consultation.json'), JSON.stringify({hash: 'x', since: '2026-01-01'}));
            out.kCousins = await ask('cousins:"Jehan VALOMBRE"');
            out.kLmere = await ask('lignée-mère:"Jeanne VALOMBRE"');
            out.kParts = await ask('VALOMBRE dans:cartes+trésors+corbeille');
            await ev(() => { const A = window.LCNDA_APP; A.state.kioskMode = true; document.body.classList.add('is-kiosk', 'kiosk-mode'); });
            await openTout(); await panel(); await tab('main');
            out.kRows = await ev(() => [...document.querySelectorAll('.tc-page [data-tc-crit] [data-tc-row]')].map(x => x.dataset.tcRow));
            await ev(() => { const A = window.LCNDA_APP; A.state.kioskMode = false; document.body.classList.remove('is-kiosk', 'kiosk-mode'); });
            fs.unlinkSync(path.join(B.tmp, 'consultation.json'));
        }
        out.overflow = await overflow();
    } finally { await B.stop(); }
    return {out, tag, narrow};
}

(async () => {
    const wide = await run({width: 1440, height: 900});
    const small = await run({width: 390, height: 844});
    const {out: o} = wide;
    const ids = (r, k = 'person') => (r?.by?.[k] || []);
    const fam = (r, k = 'person') => ids(r, k).filter(i => i >= 9101 && i <= 9111);   // la petite famille seulement (la base d'essai a 320 autres fiches)
    const has = (r, id, k = 'person') => ids(r, k).includes(id);
    if (process.env.TCP_DEBUG) console.log('DBG', o.barAfter, '|', o.uiNames, '|', o.uiDbg);
    t('👪 cousins: → le cousin germain (et sa sœur vivante)', () => assert.deepEqual(fam(o.r.cousins), [9108, 9111]));
    t('👪 lignée-père: → de père en fils', () => assert.deepEqual(fam(o.r.lpere), [9101, 9103, 9107, 9109]));
    t('👪 lignée-mère: → de mère en fille (pas le fils)', () => assert.deepEqual(fam(o.r.lmere), [9102, 9104, 9111]));
    t('👪 contemporains: → un événement entre sa naissance (1730) et sa mort (1795)', () => assert.deepEqual(fam(o.r.contemp), [9101, 9102, 9104, 9105, 9106, 9107, 9108, 9109]));
    t('👪 même-lieu: → un événement dans un lieu de sa vie', () => { assert.ok(has(o.r.memelieu, 9101) && has(o.r.memelieu, 9107), JSON.stringify(fam(o.r.memelieu))); assert.ok(!has(o.r.memelieu, 9109) && !has(o.r.memelieu, 9110), JSON.stringify(fam(o.r.memelieu))); });
    t('📅 mois:juin (mariage du 7 juin 1727)', () => assert.deepEqual(fam(o.r.juin), [9101, 9102]));
    t('📅 jour:dimanche (baptême du 22 janvier 1730)', () => assert.deepEqual(fam(o.r.dimanche), [9103]));
    t('📅 saison:hiver', () => assert.deepEqual(fam(o.r.hiver), [9103, 9105, 9107]));
    t('📅 calendrier:républicain (20 brumaire an III)', () => assert.deepEqual(fam(o.r.repub), [9104, 9106]));
    t('🎂 écart-âge:10..', () => assert.deepEqual(fam(o.r.ecart), [9104, 9106]));
    t('🎂 durée-mariage:40.. (1755 → 1795)', () => assert.deepEqual(fam(o.r.duree), [9103, 9105]));
    t('🎂 délai-baptême:0..3', () => assert.deepEqual(fam(o.r.bapt), [9107]));
    t('🎂 âge-mère:..30', () => assert.deepEqual(fam(o.r.mere), [9103, 9104, 9107, 9108]));
    t('🎂 âge-père:30..', () => assert.deepEqual(fam(o.r.pere), [9103, 9104, 9107, 9108, 9109]));
    t('📖 lire:prénoms → Jean trouve Jehan', () => { assert.ok(!has(o.r.prenom0, 9107)); assert.ok(has(o.r.prenom, 9107), JSON.stringify(fam(o.r.prenom))); assert.ok(!fam(o.r.prenom).includes(9109)); });
    t('📖 lire:fautes → Mazaut trouve MAZAUD et MAZAULT', () => { assert.deepEqual(fam(o.r.faute0), []); assert.deepEqual(fam(o.r.faute), [9106, 9108, 9110, 9111]); });
    t('📖 lire:anciens-noms → Montagut-la-Vieille', () => {
        assert.deepEqual(fam(o.r.ancien0), []); assert.deepEqual(ids(o.r.ancien0, 'place'), []);
        assert.deepEqual(ids(o.r.ancien, 'place'), [910001]); assert.ok([9101, 9103, 9107, 9109].every(i => has(o.r.ancien, i)), JSON.stringify(fam(o.r.ancien))); assert.ok(!has(o.r.ancien, 9110));
    });
    t('📖 champ:nom / champ:lieu', () => {
        assert.ok(has(o.r.champNom, 9101) && !ids(o.r.champNom, 'place').includes(910001), JSON.stringify(o.r.champNom.by));
        assert.ok(ids(o.r.champLieu, 'place').includes(910001), JSON.stringify(o.r.champLieu.by));
    });
    t('📖 proche:1 → les deux mots côte à côte', () => { assert.ok(has(o.r.proche, 9106) && has(o.r.proche, 9108), JSON.stringify(fam(o.r.proche))); assert.deepEqual(fam(o.r.loin), []); });
    t('🗺 dans:cartes → le diagramme et la carte (pas les jetés)', () => { assert.deepEqual(ids(o.r.cartes, 'diagram'), [9301]); assert.deepEqual(ids(o.r.cartes, 'cmap'), [9401]); assert.deepEqual(fam(o.r.cartes), []); });
    t('✨ dans:trésors → la recette ; la lettre scellée ne se lit pas', () => { assert.deepEqual(ids(o.r.tresors, 'tresor'), [9501]); assert.deepEqual(ids(o.r.scellee, 'tresor'), []); assert.doesNotMatch(o.r.tresors.txt, /secret/); });
    t('🗑 dans:corbeille → le diagramme jeté, la carte jetée', () => { assert.deepEqual(ids(o.r.corbeille, 'tr_diagram'), [9302]); assert.deepEqual(ids(o.r.corbeille2, 'tr_cmap'), [9402]); });
    t('🏷 une étiquette ✕ par critère', () => { for (const [k, r] of Object.entries(o.r)) { if (/0$|^cartes$|^tresors$|^scellee$|^corbeille2?$/.test(k)) continue; assert.ok(r.chips.some(c => c.startsWith('f:') || c.startsWith('x')), k + ' ' + JSON.stringify(r.chips)); } });
    t('🏷 aucune réponse en erreur, chacune en moins d’une seconde', () => { for (const [k, r] of Object.entries(o.r)) { assert.ok(r.ok && !r.err && !r.problem, k + ' ' + JSON.stringify(r)); assert.ok((r.ms ?? 0) < 1000, `${k} : ${r.ms} ms`); } });
    t('🧩 volet : plus de « bientôt » pour ces critères', () => {
        const mine = ['p-maps', 'p-games', 'p-trash', 'p-field', 'o-fuzzy', 'o-given', 'o-oldnames', 'o-near', 'w-cousins', 'w-line', 'w-line2', 'w-contemp', 'w-same',
            'd-month', 'd-day', 'd-season', 'd-cal', 'a-gap', 'a-len', 'a-bapt', 'a-mother', 'a-father'];
        const left = Object.values(o.soonLeft).flat();
        assert.deepEqual(mine.filter(x => left.includes(x)), []);
        assert.ok(['p-maps', 'o-fuzzy', 'w-cousins', 'd-month'].every(x => o.rows.includes(x)), o.rows.join());
    });
    t('🧩 cocher « fautes tolérées » écrit lire:fautes, étiquette et résultat', () => { assert.match(o.barAfter, /lire:fautes/); assert.ok(o.chipUi); assert.match(o.uiNames, /Catherine MAZAULT/, o.barAfter + ' → ' + o.uiNames); });
    t('🗺 dans:cartes depuis la barre : le diagramme et la carte', () => { assert.match(o.uiMaps, /Moulins VALOMBRE/); assert.match(o.uiMaps, /Carte des VALOMBRE/); });
    t('🔒 consultation : la vivante n’est pas montrée', () => { assert.deepEqual(fam(o.kCousins), [9108]); assert.deepEqual(fam(o.kLmere), [9102, 9104]); });
    t('🔒 consultation : ni cartes, ni trésors, ni corbeille', () => { for (const k of ['diagram', 'cmap', 'tresor', 'tr_diagram', 'tr_cmap']) assert.deepEqual(ids(o.kParts, k), [], k); });
    t('🔒 consultation : leurs lignes cachées dans le volet', () => { assert.ok(!['p-maps', 'p-games', 'p-trash'].some(x => o.kRows.includes(x)), o.kRows.join()); assert.ok(o.kRows.includes('o-fuzzy')); });
    for (const r of [wide, small]) {
        t(`📱 ${r.tag} : pas de défilement de côté`, () => { assert.ok(r.out.overflow <= 1, String(r.out.overflow)); assert.ok(r.out.critOverflow <= 1, String(r.out.critOverflow)); });
        t(`🐞 ${r.tag} : pas d’erreur JavaScript`, () => assert.deepEqual(r.out.jsErrs, []));
    }
    const bad = results.filter(r => r[0] !== 'ok');
    results.forEach(r => console.log(r[0] === 'ok' ? '✅' : '❌', r[1], r[2] || ''));
    console.log(`\n${results.length - bad.length}/${results.length} ✅`);
    process.exit(bad.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
