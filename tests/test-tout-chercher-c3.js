'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🔎 Tout chercher — les critères du lot « c3 » (65 à 95 de « Tout chercher, encore plus ») :   node tests/test-tout-chercher-c3.js
 *  📍 avec:exode-rural, avec:retour-village, avec:enfants-lieux-différents, département: (ancien nom aux bonnes années), même-adresse:, sans:coordonnees (Lieux)
 *  ⚒ métier-comme:, domaine-métier:, avec:métier-différent-fratrie, métiers:, avec:femme-métier, service:
 *  📜 avec:une-seule-source, avec:lien-image, avec:relevé, avec:date-recensement, avec:autre-arbre, transcrit-par:
 *  🖼 datée-par:, ocr:, avec:voix, avec:trop-petit   👥 génération:, avec:isolé   📅 ajouté:semaine|année
 *  Chaque critère : le bon résultat (exactement), une étiquette ✕, les sortes « laissées de côté » ; le volet : les lignes (seul « Jamais regardé »
 *  reste « bientôt ») ; la consultation (kiosque) : preuves, enquêtes photo, autres arbres ignorés et leurs lignes cachées ; 390 px clair/sombre ; pas d'erreur JS.
 *  Noms inventés (VALOMBRE ; la base d'essai : MAZAUD, LACOMBE, DURAND).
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

/** une image « grande » : la vignette 8×6 dont l'en-tête dit 2 000 × 1 500 (getimagesize ne lit que l'en-tête) */
function bigPng(file) {
    const b = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAgAAAAGCAIAAABxZ0isAAAAEUlEQVR4nGM4saoCK2IYSAkA+7xb4bzwD28AAAAASUVORK5CYII=', 'base64');
    b.writeUInt32BE(2000, 16); b.writeUInt32BE(1500, 20);
    fs.writeFileSync(file, b);
}

/** les familles VALOMBRE et ce qu'il faut pour chaque critère (par l'app : lib/bootstrap.php) */
function seedMore(tmp) {
    bigPng(path.join(tmp, 'media', 'grande.png'));
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/bootstrap.php'; $p = db();
foreach (['lib/enquete_photo.php', 'lib/enquete_photo_video.php'] as $f) { if (is_file($f)) { require_once $f; } }
foreach (['ep_schema', 'epv_schema'] as $fn) { if (function_exists($fn)) { $fn($p); } }
$t = fn($tag) => (int) $p->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' LIMIT 1")->fetchColumn();
$B = $t('BIRT'); $D = $t('DEAT'); $R = $t('RESI'); $C = $t('CENS');
// 📍 les lieux : un village, une ville, Versailles (numéro 78 seulement), un lieu écrit « Seine-et-Oise », un lieu sans coordonnées
$pl = $p->prepare("INSERT INTO places(id,name,county,country,admin2_code,latitude,longitude,population) VALUES(?,?,?,'France',?,?,?,?)");
foreach ([[50,'Villebrune','Corrèze','19',45.4,1.8,800],[51,'Grandville','Haute-Vienne','87',45.8,1.2,50000],[52,'Versailles','','78',48.8,2.1,85000],
    [53,'Montmorency','Seine-et-Oise','',49.0,2.3,21000],[54,'Saint-Lys','Haute-Garonne','',null,null,5000]] as $x) { $pl->execute($x); }
$names = [950=>'Aimé',951=>'Bernard',952=>'Basile',953=>'Célestin',954=>'Delphine',955=>'Désiré',956=>'Denise',957=>'Didier',958=>'Eugène',959=>'Fanny',960=>'Félix',961=>'Flore',
    962=>'Gaston',963=>'Honoré',964=>'Irène',965=>'Jules',966=>'Léonie',967=>'Marcel',968=>'Narcisse',969=>'Octave',970=>'Pauline',971=>'Quentin',972=>'Rosalie',973=>'Sylvain',
    974=>'Thérèse',975=>'Ulysse',976=>'Victor',977=>'Xavier',978=>'Yves',979=>'Zacharie',980=>'Albert',981=>'Benoît',982=>'Camille',983=>'Denis',984=>'Edmond',985=>'Fernand',
    986=>'Gilles',987=>'Hector',988=>'Hilaire',989=>'Isidore',990=>'Jeanne',991=>'Kléber',992=>'Lucien',993=>'Mathieu',994=>'Noël',996=>'Octavie',997=>'Philomène',998=>'Prosper',
    999=>'Rémi',1000=>'Sidonie',1001=>'Théodore',1002=>'Ursule',1003=>'Valentin'];
$women = [954,956,959,961,964,966,970,972,974,982,990,996,997,1000,1002];
$jobs = [968=>'meunier',969=>'meunier',970=>'couturière',971=>'forgeron',972=>'couturière',973=>'meunier',974=>'ménagère',975=>'batelier',976=>'meunier',
    977=>'cultivateur, maçon, sabotier',978=>'garde national',979=>'sapeur-pompier'];
$per = $p->prepare("INSERT INTO persons(id,first_name,last_name,gender,living_status,occupation) VALUES(?,?,'VALOMBRE',?,'deceased',?)");
foreach ($names as $id => $fn) { $per->execute([$id, $fn, in_array($id, $women, true) ? 'female' : 'male', $jobs[$id] ?? null]); }
$p->exec("UPDATE persons SET created_at='2020-01-01 10:00:00' WHERE id=1003");
$p->exec("UPDATE persons SET familysearch_id='LZXX-123' WHERE id=993");
$p->prepare('UPDATE persons SET military_data=? WHERE id=980')->execute([json_encode(['observations' => 'engagé volontaire, rengagé en 1890'])]);
$ev = $p->prepare("INSERT INTO events(scope,person_id,event_type_id,year,place_id,address) VALUES('person',?,?,?,?,?)");
$E = function (int $pid, int $type, ?int $y, ?int $pl, string $addr = '') use ($ev, $p) { $ev->execute([$pid, $type, $y, $pl, $addr]); return (int) $p->lastInsertId(); };
// 🏙 exode rural, retour au village
$E(950, $B, 1850, 50); $E(950, $R, 1880, 51); $E(950, $D, 1900, 50);
$E(951, $B, 1850, 50); $E(951, $D, 1910, 51);
$E(952, $B, 1850, 51); $E(952, $D, 1910, 51);
// 👶 des enfants nés chacun ailleurs (famille 1), deux nés au même lieu (famille 2)
$fam = $p->prepare('INSERT INTO families(id,partner1_id,partner2_id) VALUES(?,?,?)'); $kid = $p->prepare('INSERT INTO family_children(family_id,child_id) VALUES(?,?)');
foreach ([[1,953,954,[955,956,957]],[2,958,959,[960,961]],[3,969,970,[968,971,972,976]],[4,973,974,[969]],[5,1001,1002,[1]]] as [$f, $a, $b, $kids]) { $fam->execute([$f, $a, $b]); foreach ($kids as $k) { $kid->execute([$f, $k]); } }
$E(955, $B, 1880, 50); $E(956, $B, 1882, 51); $E(957, $B, 1885, 54); $E(960, $B, 1890, 50); $E(961, $B, 1892, 50);
// 🗺 Seine-et-Oise : Versailles en 1850 (oui), en 1990 (non : Yvelines) ; Montmorency écrit « Seine-et-Oise » (toujours)
$E(962, $B, 1850, 52); $E(963, $B, 1990, 52); $E(964, $D, 1975, 53);
// 🏠 la même adresse (un événement, un recensement), pas dans le même lieu
$E(965, $R, 1880, 51, '12, rue Haute'); $E(967, $R, 1880, 50, '12 rue Haute');
$p->exec("INSERT INTO census_records(id,year,address,place_id) VALUES(1,1881,'12 rue Haute',51),(2,1856,'',50)");
$p->exec("INSERT INTO census_members(census_id,person_id,display_name,age_text) VALUES(1,966,'Léonie VALOMBRE',''),(2,991,'Kléber VALOMBRE','5 ans')");
// 📜 les sources et les citations
$src = $p->prepare('INSERT INTO sources(id,title,source_type,url) VALUES(?,?,?,?)');
foreach ([[10,'État civil de Villebrune','',''],[11,'Registres de Grandville','',''],[12,'Archives en ligne de Grandville','',''],[13,'Relevé des baptêmes de Villebrune','',''],
    [14,'Naissances de Villebrune','',''],[15,'Souvenirs de la tante Louise','testimony','']] as $x) { $src->execute($x); }
$sl = $p->prepare('INSERT INTO source_links(source_record_id,entity_type,entity_id,citation_json) VALUES(?,?,?,?)');
$L = fn(int $s, string $type, int $id, array $cj = []) => $sl->execute([$s, $type, $id, $cj ? json_encode($cj) : '']);
$L(10, 'person', 981); $L(10, 'event', $E(981, $B, null, null));
$L(10, 'person', 982); $L(11, 'person', 982);
$L(12, 'person', 983, ['view_url' => 'https://archives.example.org/vue/14']); $L(10, 'person', 983);
$L(13, 'person', 984); $L(10, 'person', 984);
$p->exec("INSERT INTO evidence_records(person_id,title,quality) VALUES(985,'Relevé du cercle','indirect'),(986,'Relevé du cercle','indirect')");
$p->exec("INSERT INTO proof_cases(id,subject,person_id,deleted_at) VALUES(1,'naissance',986,'')");
$p->exec("INSERT INTO proof_items(case_id,kind,text,quality,deleted_at) VALUES(1,'source','acte de naissance','original','')");
$L(14, 'person', 987, ['register' => 'Tables décennales', 'years' => '1853-1862']); $L(14, 'person', 988);
// 📅 naissance datée par un recensement seulement (989 : un recensement ; 990 : l'acte est cité ; 991 : un âge dans un recensement)
$E(989, $B, 1851, null); $E(989, $C, 1856, 50);
$L(10, 'event', $E(990, $B, 1851, null)); $E(990, $C, 1856, 50);
$E(991, $B, 1851, null);
// 🌳 d'un autre arbre : un témoignage, un numéro FamilySearch, un lien d'arbre en ligne
$L(15, 'person', 992); $L(10, 'person', 994, ['view_url' => 'https://gw.geneanet.org/cousin?n=valombre']);
// 🖼 les médias (31 : l'image d'un acte lu par l'OCR ; 32-34 : enquêtes photo ; 35-37 : sons et vidéo ; 38 : grande ; 39 : petite)
$md = $p->prepare('INSERT INTO media(id,title,media_type,filename) VALUES(?,?,?,?)');
foreach ([[31,'Registre de Villebrune','image','img031.png'],[32,'Portrait VALOMBRE','image','img032.png'],[33,'Carte de visite','image','img033.png'],[34,'Groupe','image','img034.png'],
    [35,'La voix de Rémi','audio','son.mp3'],[36,'Le mariage filmé','video','film.mp4'],[37,'Chanson','audio','son2.mp3'],[38,'Grande vue','image','grande.png'],[39,'Petite vue','image','img039.png']] as $x) { $md->execute($x); }
$ml = $p->prepare('INSERT INTO media_links(media_id,entity_type,entity_id) VALUES(?,?,?)');
$ml->execute([35, 'person', 999]); $ml->execute([36, 'event', $E(1000, $R, 1950, null)]);
// ✍ les transcriptions : lue par l'IA (30), par l'OCR (31), à la main (32)
$ac = $p->prepare("INSERT INTO act_transcriptions(id,title,kind,media_id,body,data_json,created_at) VALUES(?,?,'naissance',?,?,?,datetime('now'))");
$ac->execute([30, 'Naissance · Octavie VALOMBRE', null, 'Le moulin…', json_encode(['people' => [['name' => 'Octavie VALOMBRE', 'person_id' => 996]]])]);
$ac->execute([31, 'Naissance · registre', 31, 'Le moulin de Villebrune', '{}']);
$ac->execute([32, 'Naissance · copiée', null, 'Copié à la main', '{}']);
$p->exec("INSERT INTO act_transcription_versions(act_id,label,body,source) VALUES(30,'IA','Le moulin de Villebrune','htr:kraken'),(31,'OCR','Le moulin de Villebrune','ocr')");
// 🕵️ enquêtes photo : la mode (probable), le photographe (supposé), une robe réfutée
$p->exec("INSERT INTO photo_inquiries(id,title) VALUES(1,'Portrait'),(2,'Carte de visite'),(3,'Groupe')");
$p->exec("INSERT INTO photo_inquiry_images(inquiry_id,media_id) VALUES(1,32),(2,33),(3,34)");
$p->exec("INSERT INTO photo_inquiry_clues(inquiry_id,kind,text,certainty,date_from,date_to,data_json) VALUES(1,'gens','robe à manches gigot','probable',1830,1840,'{}'),
    (2,'texte','Studio Nadal, Grandville','supposed',1880,NULL,'{\"photographer\":\"Studio Nadal\"}'),(3,'gens','robe à crinoline','refuted',1850,1865,'{}')");
$p->exec("INSERT INTO photo_inquiry_links(inquiry_id,kind,ref_id) VALUES(1,'person',997),(2,'person',998),(3,'person',996)");
echo json_encode(['ok' => 1]);`], {cwd: root, encoding: 'utf8', env: {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media')}});
    const m = (r.stdout || '').match(/\{"ok".*\}/);
    if (r.status !== 0 || !m) throw new Error(r.stderr || r.stdout);
    return JSON.parse(m[0]);
}

async function run(viewport, scheme = 'light') {
    const B = await require('./prendre-depuis-seed.js').start({viewport});
    const p = B.page, narrow = viewport.width < 600, tag = `${viewport.width} px ${scheme === 'dark' ? 'sombre' : 'clair'}`;
    const out = {jsErrs: []};
    p.on('pageerror', e => out.jsErrs.push(e.message));
    await p.emulateMedia({colorScheme: scheme});
    const ev = (fn, arg) => p.evaluate(fn, arg);
    const Q = '.tc-page [data-tc-form] [name=q]';
    const overflow = () => ev(() => document.documentElement.scrollWidth - window.innerWidth);
    const openTout = async () => { await ev(() => { const A = window.LCNDA_APP; A.state.researchKind = 'tout'; A.renderSidebar?.(); A.setModule('recherche'); }); await p.waitForSelector('#workspace .tc-page [data-tc-form]', {timeout: 20000}); };
    const done = () => p.waitForFunction(() => { const s = document.querySelector('.tc-page .tc-speed'); return s && !s.classList.contains('is-busy'); }, null, {timeout: 30000});
    const panel = async () => { if (!(await p.$('.tc-page [data-tc-crit]:not([hidden]) [data-tc-tab]'))) await p.click('.tc-page [data-tc-chips] [data-tc-addcrit]'); await p.waitForSelector('.tc-page [data-tc-crit] [data-tc-tab]', {timeout: 5000}); };
    const tab = async k => { await p.click(`.tc-page [data-tc-crit] [data-tc-tab="${k}"]`); await sleep(100); };
    const ask = (q, extra = {}) => ev(([q, extra]) => window.LCNDA_APP.api('tout_chercher', {q: q + ' max:500', o: JSON.stringify({parts: ['persons', 'sources', 'documents', 'investigations', 'places', 'work'], ...extra})}).then(r => {
        const by = {}; (r.groups || []).forEach(g => (g.items || []).forEach(it => { (by[it.k] = by[it.k] || []).push(it.id); }));
        Object.values(by).forEach(a => a.sort((x, y) => x - y));
        return {ok: r.ok !== false, by, chips: (r.chips || []).map(c => c.k + '=' + c.t), skipped: r.skipped || [], problem: r.problem || ''};
    }, e => ({err: e.message})), [q, extra]);
    try {
        seedMore(B.tmp);
        await ev(() => { ['genealogie-tout-chercher', 'genealogie-menus'].forEach(k => localStorage.removeItem(k)); });
        await openTout();
        if (!narrow) {
            const V = 'VALOMBRE ';
            const Qs = {exode: V + 'avec:exode-rural', retour: V + 'avec:retour-village', enflieux: V + 'avec:enfants-lieux-différents', seo: V + 'département:"Seine-et-Oise"',
                yv: V + 'département:Yvelines', seoL: 'département:"Seine-et-Oise"', yvL: 'département:Yvelines', addr: 'même-adresse:"Jules VALOMBRE"', nocoord: 'sans:coordonnees', pere: V + 'métier-comme:père', mere: V + 'métier-comme:mère',
                gp: V + 'métier-comme:grand-père', fer: V + 'domaine-métier:fer', eau: V + 'domaine-métier:eau', fil: V + 'domaine-métier:fil', foret: V + 'domaine-métier:forêt',
                fratrie: V + 'avec:métier-différent-fratrie', nb3: V + 'métiers:3..', nb2: V + 'métiers:2', femme: V + 'avec:femme-métier', garde: V + 'service:garde-national',
                pompier: V + 'service:pompier', carriere: V + 'service:carrière', onesrc: V + 'avec:une-seule-source', imglink: 'avec:lien-image', releve: 'avec:relevé',
                recens: V + 'avec:date-recensement', tree: 'avec:autre-arbre', byMain: 'transcrit-par:main', byIa: 'transcrit-par:ia', byOcr: 'transcrit-par:ocr', ocr: 'ocr:"MOULIN"',
                mode: 'datée-par:mode', modeSur: 'datée-par:mode-sûr', photog: 'datée-par:photographe', photogSur: 'datée-par:photographe-sûr', voix: 'avec:voix', petit: 'avec:trop-petit',
                gen2: 'génération:2', gen1: 'génération:1', isole: V + 'avec:isolé', semaine: V + 'ajouté:semaine', annee: V + 'ajouté:année'};
            out.r = {};
            for (const [k, q] of Object.entries(Qs)) out.r[k] = await ask(q);
            out.r.all = await ask('VALOMBRE');
        }
        // le volet : les lignes sont là, aucune « bientôt » ; cocher « exode rural » écrit avec:exode-rural
        await panel();
        out.rows = {}; out.soon = {};
        for (const k of ['places', 'jobs', 'mil', 'acts', 'docs', 'people', 'family', 'work']) {
            await tab(k);
            out.rows[k] = await ev(() => [...document.querySelectorAll('.tc-page [data-tc-crit] [data-tc-row]')].map(x => x.dataset.tcRow));
            out.soon[k] = await ev(() => [...document.querySelectorAll('.tc-page [data-tc-crit] .is-soon')].map(x => x.dataset.tcRow));
        }
        out.panelOverflow = await overflow();
        await tab('places');
        await p.click('.tc-page [data-tc-crit] [data-tc-flag="avec:exode-rural"]');
        await sleep(200);
        out.barAfter = await p.inputValue(Q);
        await p.fill(Q, (await p.inputValue(Q)) + ' VALOMBRE');
        await p.click('.tc-page [data-tc-form] button[type=submit]'); await done(); await sleep(300);
        out.chipUi = await ev(() => !!document.querySelector('.tc-page [data-tc-chip="f:exode"]'));
        out.uiNames = await ev(() => [...document.querySelectorAll('.tc-page [data-tc-res] .tc-open')].map(b => b.textContent).join(' | '));
        // 🔒 consultation (kiosque) : les preuves, les enquêtes photo et les autres arbres ne servent pas
        if (!narrow) {
            fs.writeFileSync(path.join(B.tmp, 'consultation.json'), JSON.stringify({hash: 'x', since: '2026-01-01'}));
            out.kRel = await ask('avec:relevé'); out.kTree = await ask('avec:autre-arbre'); out.kDated = await ask('datée-par:mode');
            out.kExode = await ask('VALOMBRE avec:exode-rural'); out.kOcr = await ask('ocr:moulin');
            await ev(() => { const A = window.LCNDA_APP; A.state.kioskMode = true; document.body.classList.add('is-kiosk', 'kiosk-mode'); });
            await openTout(); await panel();
            out.kRows = [];
            for (const k of ['acts', 'docs']) { await tab(k); out.kRows.push(...await ev(() => [...document.querySelectorAll('.tc-page [data-tc-crit] [data-tc-row]')].map(x => x.dataset.tcRow))); }
            await ev(() => { const A = window.LCNDA_APP; A.state.kioskMode = false; document.body.classList.remove('is-kiosk', 'kiosk-mode'); });
            fs.unlinkSync(path.join(B.tmp, 'consultation.json'));
        }
        out.overflow = await overflow();
    } finally { await B.stop(); }
    return {out, tag, narrow};
}

(async () => {
    const wide = await run({width: 1440, height: 900});
    const small = await run({width: 390, height: 844}, 'light');
    const dark = await run({width: 390, height: 844}, 'dark');
    const {out: o} = wide;
    if (process.env.TC3_DEBUG) console.log(JSON.stringify(o, null, 1).slice(0, 30000));
    const ids = (r, k = 'person') => (r?.by?.[k] || []);
    const eq = (k, want, kind = 'person') => assert.deepEqual(ids(o.r[k], kind), want, `${k} (${kind}) : ${JSON.stringify(o.r[k]).slice(0, 400)}`);
    const val = o.r ? ids(o.r.all) : [];
    const fam = [953, 954, 955, 956, 957, 958, 959, 960, 961, 968, 969, 970, 971, 972, 973, 974, 976, 1001, 1002];
    t('📍 avec:exode-rural (village de 800 habitants → ville de 50 000)', () => eq('exode', [950, 951]));
    t('📍 avec:retour-village (né, ailleurs, mort au village)', () => eq('retour', [950]));
    t('📍 avec:enfants-lieux-différents (les deux parents)', () => eq('enflieux', [953, 954]));
    t('📍 département:"Seine-et-Oise" : Versailles avant 1968, Montmorency écrit ainsi ; les lieux', () => { eq('seo', [962, 964]); eq('seoL', [52, 53], 'place'); });
    t('📍 département:Yvelines : Versailles après 1968 seulement', () => { eq('yv', [963]); eq('yvL', [52], 'place'); });
    t('📍 même-adresse: (un événement et un recensement, même lieu ; pas l’autre lieu)', () => eq('addr', [966]));
    t('📍 sans:coordonnees, aussi dans la partie Lieux', () => eq('nocoord', [54], 'place'));
    t('⚒ métier-comme:père / mère / grand-père', () => { eq('pere', [968, 969, 976]); eq('mere', [972]); eq('gp', [968, 976]); });
    t('⚒ domaine-métier: (fer, eau, fil, forêt ; « ménagère » n’est pas un métier)', () => { eq('fer', [971]); eq('eau', [975]); eq('fil', [970, 972]); eq('foret', [977]); });
    t('⚒ avec:métier-différent-fratrie', () => eq('fratrie', [971, 972]));
    t('⚒ métiers:3.. / métiers:2', () => { eq('nb3', [977]); eq('nb2', []); });
    t('⚒ avec:femme-métier (pas « ménagère »)', () => eq('femme', [970, 972]));
    t('🎖 service:garde-national / pompier / carrière (fiche matricule)', () => { eq('garde', [978]); eq('pompier', [979]); eq('carriere', [980]); });
    t('📜 avec:une-seule-source', () => eq('onesrc', [981, 987, 988, 990, 992, 994]));
    t('📜 avec:lien-image (personnes et sources)', () => { eq('imglink', [983, 994]); eq('imglink', [10, 12], 'source'); });
    t('📜 avec:relevé (titre, « Tables décennales », preuve indirecte ; pas si l’original est noté)', () => { eq('releve', [984, 985, 987]); eq('releve', [13, 14], 'source'); });
    t('📜 avec:date-recensement', () => eq('recens', [989, 991]));
    t('📜 avec:autre-arbre (témoignage, FamilySearch, arbre en ligne)', () => { eq('tree', [992, 993, 994]); eq('tree', [15], 'source'); });
    t('✍ transcrit-par:main / ia / ocr', () => { eq('byMain', [1, 2, 32], 'act'); eq('byIa', [30], 'act'); eq('byIa', [996]); eq('byOcr', [31], 'act'); eq('byOcr', [31], 'media'); });
    t('🔤 ocr:"MOULIN" (la lecture OCR seulement, pas celle de l’IA)', () => { eq('ocr', [31], 'act'); eq('ocr', [31], 'media'); });
    t('🕵️ datée-par: (mode probable, photographe supposé, robe réfutée)', () => {
        eq('mode', [32], 'media'); eq('mode', [997]); eq('modeSur', [32], 'media'); eq('photog', [33], 'media'); eq('photog', [998]); eq('photogSur', [], 'media');
    });
    t('🎙 avec:voix (sur la fiche, sur un événement ; pas le son sans personne)', () => { eq('voix', [35, 36], 'media'); assert.deepEqual(ids(o.r.voix).filter(x => x > 900), [999, 1000]); });
    t('🖨 avec:trop-petit (8×6 oui, 2 000×1 500 non)', () => assert.deepEqual(ids(o.r.petit, 'media').filter(x => x > 30), [31, 32, 33, 34, 39]));
    t('👥 génération:2 = les parents de la personne de départ ; génération:1 = elle', () => { eq('gen2', [1001, 1002]); eq('gen1', [1]); });
    t('👥 avec:isolé', () => { assert.ok(val.length > 40); eq('isole', val.filter(x => !fam.includes(x))); });
    t('📅 ajouté:semaine / ajouté:année (pas la fiche de 2020)', () => { eq('semaine', val.filter(x => x !== 1003)); eq('annee', val.filter(x => x !== 1003)); });
    t('🏷 une étiquette ✕ par critère (mot à mot)', () => {
        for (const [k, r] of Object.entries(o.r)) { if (['all', 'gen1', 'gen2', 'semaine', 'annee', 'nocoord'].includes(k)) continue; assert.ok(r.chips.some(c => c.startsWith('f:')), k + ' ' + JSON.stringify(r.chips)); }
        assert.ok(o.r.addr.chips.some(c => /Jules VALOMBRE/.test(c)), JSON.stringify(o.r.addr.chips));
        assert.ok(o.r.fer.chips.some(c => /le fer et les métaux/.test(c)), JSON.stringify(o.r.fer.chips));
        assert.ok(o.r.gen2.chips.some(c => c.startsWith('who=')), JSON.stringify(o.r.gen2.chips));
    });
    t('🏷 aucune réponse en erreur', () => { for (const [k, r] of Object.entries(o.r)) assert.ok(r.ok && !r.err && !r.problem, k + ' ' + JSON.stringify(r).slice(0, 300)); });
    t('🧺 les sortes « laissées de côté » sont dites', () => {
        assert.ok(o.r.exode.skipped.length > 0, JSON.stringify(o.r.exode.skipped));
        assert.ok(o.r.petit.skipped.some(s => /Personnes/.test(s)), JSON.stringify(o.r.petit.skipped));
    });
    t('🧩 volet : toutes les lignes, aucune « bientôt » (« Jamais regardé » est devenu un vrai critère : tests/test-tout-chercher-vues-histoire.js)', () => {
        const want = {places: ['l-exode', 'l-back', 'l-kidsplaces', 'l-nocoord', 'l-dept', 'l-addr'], jobs: ['j-like', 'j-domain', 'j-count', 'j-siblings', 'j-woman'], mil: ['x-service'],
            acts: ['s-onesrc', 's-imglink', 's-releve', 's-census', 's-tree', 's-by'], docs: ['m-dated', 'm-ocr', 'm-voice', 'm-small'], people: ['w-gen'], family: ['f-alone'], work: ['k-neverseen']};
        for (const [k, list] of Object.entries(want)) for (const id of list) assert.ok(o.rows[k].includes(id), `${k} : ${id}`);
        const mine = Object.values(want).flat();
        assert.deepEqual(Object.values(o.soon).flat().filter(x => mine.includes(x)), []);
    });
    t('🧩 cocher « exode rural » écrit avec:exode-rural, étiquette et résultat', () => { assert.match(o.barAfter, /avec:exode-rural/); assert.ok(o.chipUi); assert.match(o.uiNames, /Aimé/); assert.doesNotMatch(o.uiNames, /Basile/); });
    t('🔒 consultation : relevé, autre arbre, datée-par ignorés ; exode et OCR des actes gardent leur sens', () => {
        for (const [r, k] of [[o.kRel, 'f:releve'], [o.kTree, 'f:autrearbre'], [o.kDated, 'f:dateepar']]) assert.ok(!r.chips.some(c => c.startsWith(k)), JSON.stringify(r.chips));
        assert.deepEqual(ids(o.kExode), [950, 951]); assert.deepEqual(ids(o.kOcr, 'act'), [31]);
    });
    t('🔒 consultation : leurs lignes cachées', () => { assert.ok(!o.kRows.includes('s-releve') && !o.kRows.includes('s-tree') && !o.kRows.includes('m-dated'), JSON.stringify(o.kRows)); assert.ok(o.kRows.includes('s-onesrc')); });
    for (const r of [wide, small, dark]) {
        t(`📱 ${r.tag} : pas de défilement de côté`, () => { assert.ok(r.out.overflow <= 1, String(r.out.overflow)); assert.ok(r.out.panelOverflow <= 1, String(r.out.panelOverflow)); });
        t(`🐞 ${r.tag} : pas d’erreur JavaScript`, () => assert.deepEqual(r.out.jsErrs, []));
    }
    const bad = results.filter(r => r[0] !== 'ok');
    results.forEach(r => console.log(r[0] === 'ok' ? '✅' : '❌', r[1], r[2] || ''));
    console.log(`\n${results.length - bad.length}/${results.length} ✅`);
    process.exit(bad.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
