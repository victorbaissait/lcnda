'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🔎 Tout chercher — les critères « bientôt » du lot « work », devenus de vrais critères :   node tests/test-tout-chercher-bientot-work.js
 *  Documents (pages:, durée:, avec:doublon-image), Militaire (classe:, régiment:, avec:blessé), Biens (avec:testament, dot:),
 *  ADN (avec:adn, cm:, haplogroupe:), Contexte (liturgie:, avec:même-jour, météo:), Mon travail (état-enquête:, avec:tâche, avec:épinglé,
 *  avec:vu-récemment, importé:, saisi-par:, avec:pistes, avec:acte-manquant, avec:fin-de-ligne), Qualité (avec:incohérence, avec:doublon,
 *  avec:homonyme, avec:à-vérifier, avec:hypothèse, avec:à-relire, rempli:), Résultats (🗺 Carte).
 *  Chaque critère : le bon résultat (exactement), une étiquette ✕, les sortes « laissées de côté » ; le volet : plus de « bientôt » pour eux ;
 *  la consultation (kiosque) : les critères du travail ignorés, leurs lignes cachées ; 390 px sans défilement de côté ; pas d'erreur JS.
 *  Noms inventés (MAZAUD, LACOMBE, DURAND, VALOMBRE).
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

/** des fiches et des données pour chaque critère (par l'app : lib/bootstrap.php) ; renvoie ce que les outils de l'app disent (contrôle, doutes, manques) */
function seedMore(tmp) {
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/bootstrap.php'; $p = db();
foreach (['image_prints_schema', 'successions_schema', 'successoral_schema', 'dna_ensure', 'qnote_ensure', 'cx_schema', 'fc_schema', 'ouc_schema', 'media_pages_ensure'] as $fn) { if (function_exists($fn)) { $fn($p); } }
foreach (['lib/image_prints.php', 'lib/successions.php', 'lib/successoral.php', 'lib/dna.php', 'lib/notes_rapides.php', 'lib/connexions.php', 'lib/comptes_famille.php'] as $f) { require_once $f; }
foreach (['image_prints_schema', 'successions_schema', 'successoral_schema', 'dna_ensure', 'qnote_ensure', 'cx_schema', 'fc_schema', 'ouc_schema', 'media_pages_ensure'] as $fn) { if (function_exists($fn)) { $fn($p); } }
$t = fn($tag) => (int) $p->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' LIMIT 1")->fetchColumn();
$per = $p->prepare("INSERT INTO persons(id,first_name,last_name,gender,living_status) VALUES(?,?,?,?,'deceased')");
$names = [901 => ['Jean','MAZAUD'], 902 => ['Pierre','LACOMBE'], 903 => ['Jacques','DURAND'], 904 => ['Marie','VALOMBRE'], 905 => ['Antoine','MAZAUD'], 906 => ['Louise','LACOMBE'],
    907 => ['Étienne','DURAND'], 908 => ['Rose','VALOMBRE'], 909 => ['Paul','MAZAUD'], 910 => ['Anne','LACOMBE'], 911 => ['Henri','DURAND'], 912 => ['Jeanne','VALOMBRE'],
    913 => ['Michel','MAZAUD'], 914 => ['Catherine','LACOMBE'], 915 => ['Guillaume','DURAND'], 916 => ['Zéphirin','VALOMBRE'], 917 => ['Zéphirin','VALOMBRE'], 918 => ['Ursule','VALOMBRE'], 919 => ['Blaise','VALOMBRE'], 920 => ['Firmin','VALOMBRE']];
foreach ($names as $id => [$fn, $ln]) { $per->execute([$id, $fn, $ln, in_array($id, [904, 906, 908, 910, 912, 914, 918], true) ? 'female' : 'male']); }
// ⚔ fiche matricule et parcours du poilu
$p->prepare('UPDATE persons SET military_data=? WHERE id=901')->execute([json_encode(['classe_mobilisation' => '1912', 'corps_armee_active' => '126e régiment d’infanterie'])]);
$p->exec("INSERT INTO poilu_units(person_id,unit_name) VALUES(902,'92e régiment d’infanterie')");
$p->exec("INSERT INTO poilu_events(person_id,event_date,kind) VALUES(902,'1916-03-02','blesse')");
// 🖼 un document de 3 pages, un son de 5 min, deux images identiques (+ deux dites « pas un doublon »)
$p->exec("INSERT INTO media_pages(media_id,set_id,position) VALUES(10,1,0),(11,1,1),(12,1,2)");
$p->exec("UPDATE media SET duration_seconds=300 WHERE id=20");
$ip = $p->prepare("INSERT INTO image_prints(media_id,filename,sha1) VALUES(?,?,?)");
foreach ([[21,'img021.png','aaa'],[22,'img022.png','aaa'],[23,'img023.png','bbb'],[24,'img024.png','bbb'],[25,'img025.png','ccc']] as $r) { $ip->execute($r); }
$p->exec("INSERT INTO image_not_duplicates(media_a,media_b) VALUES(23,24)");
// 💰 un testament (903 le fait), un contrat de mariage avec une dot de 1 000 francs en 1850 (≈ 5 500 € d'aujourd'hui) pour 904
$p->exec("INSERT INTO succession_acts(id,kind,title,year) VALUES(1,'testament','Testament de Jacques DURAND',1850),(2,'contrat','Contrat de mariage VALOMBRE',1850)");
$p->exec("INSERT INTO succession_people(act_id,person_id,zone) VALUES(1,903,'main'),(1,904,'primary'),(2,904,'primary')");
$p->exec("INSERT INTO succession_goods(act_id,kind,label,value_amount,value_unit) VALUES(2,'money','dot',1000,'franc'),(1,'land','pré',3,'')");
// 🧬 un kit, une correspondance
$p->exec("INSERT INTO dna_kits(id,person_id,label,haplo_y) VALUES(1,905,'Kit Antoine','R1b-L21')");
$p->exec("INSERT INTO dna_matches(kit_id,name,person_id,shared_cm) VALUES(1,'Louise',906,120)");
// 🧩 une enquête en pause avec une tâche ouverte ; une note épinglée ; un import des archives en ligne ; une saisie de la famille ; une hypothèse
$p->exec("INSERT INTO investigations(id,person_id,title,status) VALUES(2,907,'Le moulin VALOMBRE','paused')");
$p->exec("INSERT INTO investigation_items(investigation_id,kind,title,status,reminder_mode,reminder_due_at) VALUES(2,'note','Écrire à la mairie','explored','on','2026-12-01')");
$p->exec("INSERT INTO quick_notes(body,pinned,ctx_person_id) VALUES('à revoir',1,908)");
$p->exec("INSERT INTO so_imports(batch,kind,person_id,summary) VALUES('b1','gallica',910,'Registre matricule de Anne LACOMBE')");
$p->exec("INSERT INTO fc_proposals(account_name,kind,person_id,status) VALUES('Mamie VALOMBRE','field',911,'acceptee'),('Mamie VALOMBRE','field',909,'attente')");
$p->exec("INSERT INTO hypotheses(person_id,title,status) VALUES(915,'Fils de Jacques ?','open'),(914,'Close','rejected')");
// 🌍 le Carême et l'Avent 1850 (Pâques le 31 mars), un 17 octobre 1534 (l'affaire des Placards)
$ev = $p->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year) VALUES('person',?,?,?,?)");
$ev->execute([912, $t('BIRT'), '10 mars 1850', 1850]); $ev->execute([913, $t('BIRT'), '20 décembre 1850', 1850]); $ev->execute([914, $t('DEAT'), '17 octobre 1534', 1534]);
// ✔ fin de ligne (branche fermée, mur de brique)
$p->exec("INSERT INTO closed_branches(person_id,direction,reason) VALUES(919,'ascendance','unknown')");
$p->exec("INSERT INTO brick_walls(person_id,status) VALUES(920,'open')");
// ce que disent les outils de l'app (le contrôle, les doutes, « Que manque-t-il ? »)
$ids = static fn($rows) => array_values(array_unique(array_map('intval', $rows)));
$inc = []; $dup = [];
foreach (controle_state($p)['alerts'] as $a) { foreach ($a['people'] ?? [] as $x) { if (($a['sort'] ?? '') === 'doublons') { $dup[] = $x; } else { $inc[] = $x; } } }
$chk = []; foreach (doutes_rows($p) as $r) { foreach ($r['people'] ?? [] as $x) { $chk[] = $x; } }
$miss = []; foreach (research_gaps_data($p, ['gen' => 10, 'limit' => 20000])['items'] as $it) { if (in_array($it['kind'], ['birth', 'marriage', 'death', 'contract', 'succession', 'military'], true)) { $miss[] = $it['person_id']; } }
echo json_encode(['ok' => 1, 'incoh' => $ids($inc), 'doublon' => $ids($dup), 'averifier' => $ids($chk), 'actemanquant' => $ids($miss)]);`], {cwd: root, encoding: 'utf8', env: {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media')}});
    const m = (r.stdout || '').match(/\{"ok".*\}/);
    if (r.status !== 0 || !m) throw new Error(r.stderr || r.stdout);
    return JSON.parse(m[0]);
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
    const ask = (q, extra = {}) => ev(([q, extra]) => window.LCNDA_APP.api('tout_chercher', {q: q + ' max:500', o: JSON.stringify({parts: ['persons', 'sources', 'documents', 'investigations', 'work', 'succession'], ...extra})}).then(r => {
        const by = {}; (r.groups || []).forEach(g => (g.items || []).forEach(it => { (by[it.k] = by[it.k] || []).push(it.id); }));
        Object.values(by).forEach(a => a.sort((x, y) => x - y));
        return {ok: r.ok !== false, by, chips: (r.chips || []).map(c => c.k + '=' + c.t), skipped: r.skipped || [], problem: r.problem || ''};
    }, e => ({err: e.message})), [q, extra]);
    try {
        const want = seedMore(B.tmp);
        out.want = want;
        await ev(() => { ['genealogie-tout-chercher', 'genealogie-menus'].forEach(k => localStorage.removeItem(k)); localStorage.setItem('genealogie-dashboard-recent-people', JSON.stringify([{id: 909, name: 'Paul MAZAUD', seen_at: Date.now()}])); });
        await openTout();
        if (!narrow) {
            const Qs = {pages: 'pages:3', duree: 'durée:4..6', dupimg: 'avec:doublon-image', classe: 'classe:1912', reg1: 'régiment:126', reg2: 'régiment:"92e"', blesse: 'avec:blessé',
                testament: 'avec:testament', dot: 'dot:5000..6000', dot0: 'dot:..100', adn: 'avec:adn', cm: 'cm:100..150', hg: 'haplogroupe:R1b', hgno: 'haplogroupe:I2',
                careme: 'liturgie:carême', avent: 'liturgie:avent', memejour: 'avec:même-jour', etat: 'état-enquête:en-pause', etatOpen: 'état-enquête:en-cours', tache: 'avec:tâche', epingle: 'avec:épinglé',
                importe: 'importé:gallica', saisi: 'saisi-par:valombre', pistes: 'avec:pistes', miss: 'avec:acte-manquant', end: 'avec:fin-de-ligne', incoh: 'avec:incohérence', doublon: 'avec:doublon',
                homonyme: 'avec:homonyme', check: 'avec:à-vérifier', hyp: 'avec:hypothèse', reread: 'avec:à-relire', full90: 'rempli:>90', full30: 'rempli:..30'};
            out.r = {};
            for (const [k, q] of Object.entries(Qs)) out.r[k] = await ask(q);
            out.r.vu = await ask('avec:vu-récemment', {f: {vuids: [909]}});
            out.r.vuNone = await ask('avec:vu-récemment');
            // 🌦 la météo : le mariage de Jean MAZAUD à Auch le 3 février 1978 (jeu fabriqué) — ce que dit la fenêtre Météo, puis le critère
            out.wx = await ev(() => window.LCNDA_APP.api('meteo_person', {id: 1}).then(r => r, e => ({err: e.message})));
            out.r.meteo = {};
            for (const w of ['pluie', 'neige', 'gel', 'chaleur', 'sec']) out.r.meteo[w] = await ask('météo:' + w);
        }
        // le volet : les lignes de ces cartes ne sont plus « bientôt » ; cocher « blessé » écrit avec:blessé
        await panel();
        out.soonLeft = {};
        for (const k of ['docs', 'mil', 'goods', 'dna', 'ctx', 'work', 'quality', 'expert']) {
            await tab(k);
            out.soonLeft[k] = await ev(() => [...document.querySelectorAll('.tc-page [data-tc-crit] .is-soon')].map(x => x.dataset.tcRow));
        }
        await tab('mil');
        await p.click('.tc-page [data-tc-crit] [data-tc-flag="avec:blessé"]');
        await sleep(200);
        out.barAfter = await p.inputValue(Q);
        await p.click('.tc-page [data-tc-form] button[type=submit]'); await done(); await sleep(300);
        out.chipUi = await ev(() => !!document.querySelector('.tc-page [data-tc-chip="f:blesse"]'));
        out.uiNames = await ev(() => [...document.querySelectorAll('.tc-page [data-tc-res] .tc-open')].map(b => b.textContent).join(' | '));
        await tab('quality');
        out.rangeRow = await ev(() => !!document.querySelector('.tc-page [data-tc-crit] [data-tc-gt="rempli"]'));
        // 🗺 Voir sur une carte
        await ev(() => { const s = document.querySelector('.tc-page [data-tc-viewc="view"]'); });
        out.views = await ev(() => window.LCNDA_EXT.tcVues?.VIEWS.map(v => v[0]));
        await p.fill(Q, 'MAZAUD'); await p.click('.tc-page [data-tc-form] button[type=submit]'); await done();
        await ev(() => { const b = document.querySelector('.tc-page [data-tc-view="map"]'); if (b) b.click(); });
        await p.waitForSelector('.tc-page .tc-map', {timeout: 15000}).catch(() => {});
        await sleep(800);
        out.map = await ev(() => { const m = document.querySelector('.tc-page .tc-map'); return m ? {pts: m.querySelectorAll('[data-tc-countv="lieu"]').length, svg: !!m.querySelector('svg'), txt: m.textContent.slice(0, 200)} : null; });
        out.mapOverflow = await overflow();
        // 🔒 consultation (kiosque) : les critères du travail ne servent pas, et leurs lignes sont cachées
        if (!narrow) {
            fs.writeFileSync(path.join(B.tmp, 'consultation.json'), JSON.stringify({hash: 'x', since: '2026-01-01'}));
            out.kAdn = await ask('avec:adn');
            out.kBless = await ask('avec:blessé');
            await ev(() => { const A = window.LCNDA_APP; A.state.kioskMode = true; document.body.classList.add('is-kiosk', 'kiosk-mode'); });
            await openTout(); await panel(); await tab('work');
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
    const has = (r, id, k = 'person') => ids(r, k).includes(id);
    if (process.env.TCW_DEBUG) console.log(JSON.stringify(o, null, 1).slice(0, 20000));
    t('🖼 pages:3 → le document de 3 pages (sa 1re page)', () => assert.deepEqual(ids(o.r.pages, 'media'), [10]));
    t('🖼 durée:4..6 → le son de 5 min', () => assert.deepEqual(ids(o.r.duree, 'media'), [20]));
    t('🖼 avec:doublon-image → les 2 fichiers identiques (pas la paire « pas un doublon »)', () => assert.deepEqual(ids(o.r.dupimg, 'media'), [21, 22]));
    t('🖼 pages: → les personnes « laissées de côté »', () => assert.ok(o.r.pages.skipped.some(s => /Personnes/.test(s)), JSON.stringify(o.r.pages.skipped)));
    t('⚔ classe:1912', () => assert.deepEqual(ids(o.r.classe), [901]));
    t('⚔ régiment: (fiche matricule, puis parcours du poilu)', () => { assert.deepEqual(ids(o.r.reg1), [901]); assert.deepEqual(ids(o.r.reg2), [902]); });
    t('⚔ avec:blessé', () => assert.deepEqual(ids(o.r.blesse), [902]));
    t('💰 avec:testament → qui l’a fait, et l’acte', () => { assert.deepEqual(ids(o.r.testament), [903]); assert.deepEqual(ids(o.r.testament, 'succ_act'), [1]); });
    t('💰 dot:5000..6000 (1 000 francs de 1850 en euros d’aujourd’hui)', () => { assert.deepEqual(ids(o.r.dot), [904]); assert.deepEqual(ids(o.r.dot, 'succ_act'), [2]); assert.deepEqual(ids(o.r.dot0), []); });
    t('🧬 avec:adn, cm:, haplogroupe:', () => { assert.deepEqual(ids(o.r.adn), [905]); assert.deepEqual(ids(o.r.cm), [906]); assert.deepEqual(ids(o.r.hg), [905]); assert.deepEqual(ids(o.r.hgno), []); });
    t('🌍 liturgie:carême / avent (Pâques 1850 le 31 mars)', () => { assert.ok(has(o.r.careme, 912) && !has(o.r.careme, 913)); assert.ok(has(o.r.avent, 913) && !has(o.r.avent, 912)); });
    t('🌍 avec:même-jour (17 octobre 1534, Wikidata)', () => assert.ok(has(o.r.memejour, 914) && !has(o.r.memejour, 912), JSON.stringify(ids(o.r.memejour))));
    t('🌦 météo: d’accord avec la fenêtre Météo (mariage à Auch, 3 février 1978)', () => {
        const days = (o.wx.events || []).filter(e => e.ok && e.day).map(e => e.day);
        assert.ok(days.length, 'la météo du mariage : ' + JSON.stringify(o.wx).slice(0, 300));
        const cond = {pluie: d => (d.rr ?? 0) >= 1, neige: d => (d.sn ?? 0) > 0, gel: d => d.tn != null && d.tn < 0, chaleur: d => d.tx != null && d.tx >= 30, sec: d => d.rr != null && Number(d.rr) === 0};
        for (const [w, fn] of Object.entries(cond)) assert.equal(has(o.r.meteo[w], 1), days.some(fn), `météo:${w} (${JSON.stringify(days)})`);
        assert.ok(Object.values(o.r.meteo).some(r => has(r, 1)), 'au moins un temps trouvé');
    });
    t('🧩 état-enquête: (personnes et enquêtes)', () => { assert.deepEqual(ids(o.r.etat), [907]); assert.deepEqual(ids(o.r.etat, 'investigation'), [2]); assert.deepEqual(ids(o.r.etatOpen, 'investigation'), [1]); });
    t('🧩 avec:tâche', () => { assert.deepEqual(ids(o.r.tache), [907]); assert.deepEqual(ids(o.r.tache, 'investigation'), [2]); });
    t('🧩 avec:épinglé (note rapide épinglée)', () => assert.deepEqual(ids(o.r.epingle), [908]));
    t('🧩 avec:vu-récemment (les fiches vues, envoyées par la page)', () => { assert.deepEqual(ids(o.r.vu), [909]); assert.deepEqual(ids(o.r.vuNone), []); });
    t('🧩 importé:gallica', () => assert.deepEqual(ids(o.r.importe), [910]));
    t('🧩 saisi-par: (proposition acceptée seulement)', () => assert.deepEqual(ids(o.r.saisi), [911]));
    t('🧩 avec:pistes', () => { assert.ok(has(o.r.pistes, 1)); assert.deepEqual(ids(o.r.pistes, 'investigation'), [1]); });
    t('🧩 avec:acte-manquant = « Que manque-t-il ? »', () => assert.deepEqual(ids(o.r.miss), [...o.want.actemanquant].sort((a, b) => a - b)));
    t('🧩 avec:fin-de-ligne (branche fermée, mur de brique)', () => assert.ok(has(o.r.end, 919) && has(o.r.end, 920), JSON.stringify(ids(o.r.end))));
    t('✔ avec:incohérence / avec:doublon = le Contrôle', () => { assert.deepEqual(ids(o.r.incoh), [...o.want.incoh].sort((a, b) => a - b)); assert.deepEqual(ids(o.r.doublon), [...o.want.doublon].sort((a, b) => a - b)); });
    t('✔ avec:à-vérifier = 📋 Doutes', () => assert.deepEqual(ids(o.r.check), [...o.want.averifier].sort((a, b) => a - b)));
    t('✔ avec:homonyme', () => assert.ok(has(o.r.homonyme, 916) && has(o.r.homonyme, 917) && !has(o.r.homonyme, 918)));
    t('✔ avec:hypothèse (en cours seulement)', () => assert.deepEqual(ids(o.r.hyp), [915]));
    t('✔ avec:à-relire → la transcription lue mais pas relue', () => assert.deepEqual(ids(o.r.reread, 'act'), [2]));
    t('✔ rempli: (le même calcul que la fiche)', () => { assert.ok(has(o.r.full30, 918) && !has(o.r.full90, 918)); assert.ok(ids(o.r.full30).length > 0); });
    t('🏷 une étiquette ✕ par critère', () => { for (const [k, r] of Object.entries(o.r)) { if (k === 'meteo') continue; assert.ok(r.chips.some(c => c.startsWith('f:')), k + ' ' + JSON.stringify(r)); } });
    t('🏷 aucune réponse en erreur', () => { for (const [k, r] of Object.entries(o.r)) { if (k === 'meteo') continue; assert.ok(r.ok && !r.err, k + ' ' + JSON.stringify(r)); } });
    t('🧩 volet : plus de « bientôt » pour ces critères', () => {
        const mine = ['m-pages', 'm-dur', 'm-dup', 'x-class', 'x-reg', 'x-hurt', 'g-dot', 'g-will', 'n-tested', 'n-cm', 'n-hg', 'c-lent', 'c-sameday', 'c-weather', 'k-state', 'k-task', 'k-pin', 'k-seen',
            'k-import', 'k-by', 'k-leads', 'k-missing', 'k-end', 'q-incoh', 'q-dup', 'q-homonym', 'q-check', 'q-hyp', 'q-reread', 'q-filled', 'r-map'];
        const left = Object.values(o.soonLeft).flat();
        assert.deepEqual(mine.filter(x => left.includes(x)), []);
    });
    t('🧩 cocher « blessé » écrit avec:blessé, étiquette et résultat', () => { assert.match(o.barAfter, /avec:blessé/); assert.ok(o.chipUi); assert.match(o.uiNames, /LACOMBE/); });
    t('✔ « Fiche remplie à plus de » : un champ', () => assert.ok(o.rangeRow));
    t('🗺 la vue Carte : des lieux cliquables', () => { assert.ok(o.views.includes('map')); assert.ok(o.map && o.map.svg && o.map.pts > 0, JSON.stringify(o.map)); });
    t('🔒 consultation : avec:adn ignoré, avec:blessé garde son sens', () => { assert.ok(!o.kAdn.chips.some(c => c.startsWith('f:adn'))); assert.ok(o.kBless.chips.some(c => c.startsWith('f:blesse'))); });
    t('🔒 consultation : les lignes du travail cachées', () => { assert.ok(!o.kRows.includes('k-task') && !o.kRows.includes('k-seen')); });
    for (const r of [wide, small]) {
        t(`📱 ${r.tag} : pas de défilement de côté`, () => { assert.ok(r.out.overflow <= 1, String(r.out.overflow)); assert.ok(r.out.mapOverflow <= 1, String(r.out.mapOverflow)); });
        t(`🐞 ${r.tag} : pas d’erreur JavaScript`, () => assert.deepEqual(r.out.jsErrs, []));
    }
    const bad = results.filter(r => r[0] !== 'ok');
    results.forEach(r => console.log(r[0] === 'ok' ? '✅' : '❌', r[1], r[2] || ''));
    console.log(`\n${results.length - bad.length}/${results.length} ✅`);
    process.exit(bad.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
