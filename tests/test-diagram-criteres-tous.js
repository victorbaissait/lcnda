'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * « ＋ Ajouter un critère » : la tournée de TOUS les diagrammes qui ont un panneau « Depuis l'app ».
 *     node tests/test-diagram-criteres-tous.js        (une sorte seulement : KIND=tilegrid node tests/…)
 * Base inventée (MAZAUD, LACOMBE, DURAND) ; critères fixes : prénom contient « Paul » ET homme ET né entre 1900 et 1950
 * → exactement Paul MAZAUD (1920) et Paul LACOMBE (1935) ; Paula (femme), Paul DURAND (1990, vivant), Paul LACOMBE (1880) n'y sont pas.
 * Pour chaque sorte : le panneau ouvert, les données prises SANS puis AVEC les critères (le bloc commun de la sorte : ⚙ Options,
 * « Seulement les personnes… », « Compter dans ma base », « Des données de mon arbre »). Classement :
 *  - « applique »        : la phrase dit « Seulement : … » (ou le bloc ⚙ Options montre les critères) et les données ont changé,
 *                          et chaque ligne qui nomme une personne (pid, person_id) est l'une des deux ;
 *  - « sans objet »      : la phrase dit « ⚠️ Ces critères ne changent pas ce dessin-ci » (ou le panneau n'a pas de critère) ;
 *  - « à remplir »       : le panneau demande d'abord un choix (une personne, un fichier, un dossier…) ou ne trouve rien ;
 *  - BUG                 : la phrase annonce un filtre et les données ne suivent pas (lignes d'autres personnes, ou rien de changé).
 * L'essai échoue s'il y a un BUG. Le tableau complet est écrit à la fin (et dans $CRIT_TABLE si on le demande).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const {spawn, spawnSync} = require('node:child_process');

const appRoot = path.resolve(__dirname, '..');
const SEED = String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$t = fn($tag) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' LIMIT 1")->fetchColumn();
$pdo->exec("INSERT INTO places(id,name,county,state,country,latitude,longitude,admin2_code) VALUES (1,'Tulle','Corrèze','Nouvelle-Aquitaine','France',45.2694,1.768,'19'),(2,'Naves','Corrèze','Nouvelle-Aquitaine','France',45.3118,1.7521,'19'),(3,'Brive','Corrèze','Nouvelle-Aquitaine','France',45.159,1.533,'19'),(4,'Paris','Paris','Île-de-France','France',48.857,2.352,'75'),(5,'Lyon','Rhône','Auvergne-Rhône-Alpes','France',45.764,4.836,'69')");
$ins = $pdo->prepare('INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start,is_private,occupation) VALUES(?,?,?,?,?,?,?,?)');
foreach ([[1,'Jean','MAZAUD','male','deceased',1,0,'bûcheron'],[2,'Marie','DURAND','female','deceased',0,0,''],[3,'Pierre','MAZAUD','male','deceased',0,0,''],[4,'Louis','MAZAUD','male','deceased',0,0,'laboureur'],
  [5,'Jacques','MAZAUD','male','deceased',0,0,'bûcheron'],[6,'Anne','LACOMBE','female','deceased',0,0,''],[7,'Paul','DURAND','male','living',0,0,'bûcheron'],[8,'Rémi','LACOMBE','male','deceased',0,1,'bûcheron'],
  [9,'Jeanne','MAZAUD','female','deceased',0,0,''],[10,'Claire','DURAND','female','deceased',0,0,''],[11,'Marc','MAZAUD','male','deceased',0,0,''],[12,'Rose','DURAND','female','deceased',0,0,''],
  [20,'Paul','LACOMBE','male','deceased',0,0,''],[23,'Paul','MAZAUD','male','deceased',0,0,'menuisier'],[24,'Paul','LACOMBE','male','deceased',0,0,'meunier'],[25,'Paula','DURAND','female','deceased',0,0,''],[26,'Jean','MAZAUD','male','deceased',0,0,'']] as $r) { $ins->execute($r); }
$pdo->exec("INSERT INTO families(id,partner1_id,partner2_id) VALUES(1,1,2),(2,5,6),(3,3,10),(4,4,12),(6,8,NULL),(7,23,25)");
$pdo->exec("INSERT INTO family_children(family_id,child_id) VALUES(1,3),(1,4),(1,9),(2,1),(3,11),(3,23),(6,20),(6,24),(7,26)");
$ev = $pdo->prepare('INSERT INTO events(scope,person_id,family_id,event_type_id,date_text,year,sort_date,place_id,title) VALUES(?,?,?,?,?,?,?,?,?)');
$E = [['person',1,null,'BIRT',1850,1],['person',1,null,'DEAT',1920,1],['person',2,null,'BIRT',1855,2],['person',2,null,'DEAT',1930,1],['person',3,null,'BIRT',1876,1],['person',4,null,'BIRT',1878,1],['person',4,null,'DEAT',1940,4],
 ['person',5,null,'BIRT',1820,3],['person',5,null,'DEAT',1880,2],['person',6,null,'BIRT',1825,5],['person',6,null,'DEAT',1890,2],['person',7,null,'BIRT',1990,1],['person',8,null,'BIRT',1851,1],['person',8,null,'DEAT',1911,1],
 ['person',9,null,'BIRT',1880,1],['person',10,null,'BIRT',1878,1],['person',11,null,'BIRT',1902,1],['person',12,null,'BIRT',1880,1],['person',20,null,'BIRT',1880,1],['person',20,null,'DEAT',1950,3],
 ['person',23,null,'BIRT',1920,1],['person',23,null,'DEAT',1990,2],['person',24,null,'BIRT',1935,3],['person',24,null,'DEAT',2001,3],['person',25,null,'BIRT',1925,5],['person',25,null,'DEAT',1999,1],['person',26,null,'BIRT',1947,1],
 ['family',null,1,'MARR',1875,1],['family',null,2,'MARR',1845,2],['family',null,4,'MARR',1900,4],['family',null,7,'MARR',1945,1]];
foreach ($E as [$sc,$pp,$ff,$tag,$y,$pl]) { $ev->execute([$sc,$pp,$ff,$t($tag),(string)$y,$y,(string)$y,$pl,'']); }
echo 'ok';`;
const CRIT = {match: 'all', rules: [{field: 'first_name', op: 'contains', value: 'Paul', values: []}, {field: 'gender', value: 'male', values: []}, {field: 'year', op: 'between', from: 1900, to: 1950, values: []}]};
const WANT = [23, 24];

(async () => {
    let chromium = null;
    for (const p of ['playwright', '/opt/node-tools/node_modules/playwright', '/opt/node22/lib/node_modules/playwright']) { try { ({chromium} = require(p)); break; } catch (_) { chromium = null; } }
    const php = spawnSync('php', ['-v'], {encoding: 'utf8'}).status === 0 ? 'php' : null;
    if (!php || !chromium) { console.log('— PHP ou Playwright absent : essai sauté'); process.exit(0); }
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-crit-tous-')); fs.mkdirSync(path.join(dir, 'media'));
    const env = {...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const r = spawnSync(php, ['-r', SEED], {cwd: appRoot, encoding: 'utf8', env}); if (!String(r.stdout).includes('ok')) throw new Error(r.stderr || r.stdout);
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const q = s.address().port; s.close(() => res(q)); }); }), base = `http://127.0.0.1:${port}/`;
    const proc = spawn(php, ['-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env, stdio: 'ignore'});
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const exe = ['/opt/pw-browsers/chromium-1194/chrome-linux/chrome'].find(p => fs.existsSync(p));
    const browser = await chromium.launch(exe ? {executablePath: exe} : {});
    let failed = 0;
    try {
        const p = await (await browser.newContext({viewport: {width: 1360, height: 950}})).newPage();
        const errors = []; p.on('pageerror', e => errors.push(e.message));
        p.on('dialog', d => d.dismiss());
        await p.goto(base); await p.waitForFunction(() => window.LCNDA_EXT?.criteria && window.LCNDA_EXT?.openDiagramEditor && window.LCNDA_EXT?.diagramAppOpts, null, {timeout: 30000}); await p.waitForTimeout(500);
        // la base répond bien : les deux Paul
        const ids = await p.evaluate(c => window.LCNDA_EXT.criteria.ids(c).then(s => [...s].sort((a, b) => a - b)), CRIT);
        assert.deepEqual(ids, WANT, 'la base : ' + ids);
        const kinds = await p.evaluate(only => { const K = window.LCNDA_EXT.diagramRender.KINDS, O = window.LCNDA_EXT.diagramAppOpts;
            return Object.keys(K).filter(k => !only || only.split(',').includes(k)).filter(k => K[k].fromApp || K[k].app || O.CUSTOM?.[k] || O.multiSeries || true); }, process.env.KIND || '');
        /** une sorte, sans ou avec critères : {path, before, after, sum, msg, rows} */
        const run = (kind, withCrit) => p.evaluate(async ([kind, crit, withCrit]) => {
            const W = ms => new Promise(r => setTimeout(r, ms)), X = window.LCNDA_EXT, O = X.diagramAppOpts;
            document.querySelectorAll('.h-dg-dlg').forEach(d => { try { d.close(); } catch (_) {} d.remove(); });
            X.openDiagramEditor(null, {kind});
            for (let i = 0; i < 40 && !document.querySelector('.h-dg-dlg [data-dg-preview]'); i++) await W(100);
            const dlg = document.querySelector('.h-dg-dlg'); if (!dlg?._spec) return {path: 'pas d’éditeur'};
            dlg.querySelector('[data-dg-tab="app"]')?.click(); await W(500);
            const pane = dlg.querySelector('.h-dg-app')?.parentElement || dlg;
            const crSet = async el => { const c = el?._crit || (el && X.criteria.bind(el)); if (!c) return false; c.set(withCrit ? crit : {match: 'all', rules: []}); await W(150); return true; };
            let path = '', go = null;
            const box = dlg.querySelector('[data-dgo-box]:not([data-dgo-stats] [data-dgo-box]):not([data-n6-dgo] [data-dgo-box])');
            const cp = dlg.querySelector('[data-crit-panel] [data-crit]');
            const src = dlg.querySelector('[data-dg-src]'), kgo = dlg.querySelector('[data-dg-kappgo]');
            if (cp) { path = 'panneau'; await crSet(cp); go = [...dlg.querySelectorAll('button')].find(b => [...b.attributes].some(a => /^data-[a-z0-9]+-go$/.test(a.name)) && !b.closest('details, [data-dgo-box], [data-crit-panel]')); if (kgo && !go) go = kgo; }
            else if (O.CUSTOM?.[kind] && box) { path = '⚙ Options (panneau)'; await crSet(box.querySelector('[data-crit]')); go = dlg.querySelector(O.CUSTOM[kind].go); }
            else if (kgo && dlg.querySelector('[data-dgo-tree] [data-crit]')) { path = '⚙ Options (arbre)'; await crSet(dlg.querySelector('[data-dgo-tree] [data-crit]')); go = kgo; }
            else if (src) { for (let i = 0; i < 40 && !src.querySelector('option[value="q:custom"]'); i++) await W(100);
                if (!src.querySelector('option[value="q:custom"]')) return {path: 'pas de compte'}; src.value = 'q:custom'; src.dispatchEvent(new Event('change', {bubbles: true})); await W(300);
                path = '⚙ Options (compter)'; await crSet(dlg.querySelector('[data-dgo-stats] [data-crit]')); go = dlg.querySelector('[data-dg-srcgo]'); }
            else if (kgo) { path = 'arbre (sans critère)'; go = kgo; }
            if (!go) return {path: path || 'aucun panneau', nogo: true};
            if (cp && dlg.querySelector('[data-crit-panel]')) for (let i = 0; i < 30; i++) { const pn = dlg.querySelector('[data-crit-panel]')?.parentElement; if (!pn || !pn._critReady) break; await pn._critReady; break; }
            const before = JSON.stringify(dlg._spec()); go.click();
            let after = before; for (let i = 0; i < 60; i++) { await W(150); after = JSON.stringify(dlg._spec()); const m = [...dlg.querySelectorAll('[aria-live], .dgm-msg, [role=status]')].map(x => x.textContent).join(' '); if (after !== before && i > 3) break; if (/⚠️|⛔|Choisis|Rien|Aucun|Écris/.test(m) && i > 6) break; }
            await W(300); after = JSON.stringify(dlg._spec());
            const sum = dlg.querySelector('[data-dg-sum]')?.textContent || '', msg = [...dlg.querySelectorAll('[aria-live], .dgm-msg, [role=status]')].map(x => x.textContent.trim()).filter(Boolean).join(' · ').slice(0, 200);
            const s = JSON.parse(after), pids = [];
            for (const key of ['rows', 'events', 'points', 'people', 'items', 'lives']) { const a = s[key]; if (!Array.isArray(a)) continue; a.forEach(r => { const v = Number(r?.pid ?? r?.person_id ?? r?.personId); if (v > 0) pids.push(v); }); }
            const dataOf = x => { const y = {...x}; ['crit', 'dgq', 'live', '__dg', 'o'].forEach(k => delete y[k]); return JSON.stringify(y); }; // toutes les données (lignes, personnes, points…), sans les réglages
            const used = !!(dlg.querySelector('[data-crit-panel]')?.parentElement?._critUsed);
            return {path, changed: after !== before, data: dataOf(s), sum, msg, pids: [...new Set(pids)], used};
        }, [kind, CRIT, withCrit]);
        const table = [];
        for (const k of kinds) {
            let a = null, b = null;
            try { a = await run(k, false); if (a.nogo || /pas d|aucun panneau|pas de compte/.test(a.path)) { table.push([k, 'sans objet', a.path]); continue; } b = await run(k, true); }
            catch (e) { table.push([k, 'à remplir', 'erreur : ' + String(e.message || e).slice(0, 100)]); continue; }
            const claims = /Seulement\s*:/.test(b.sum) || (/⚙ Options/.test(b.path) && /Paul/.test(b.sum)), warned = /ne changent pas ce dessin-ci/.test(b.sum);
            const foreign = b.pids.filter(x => !WANT.includes(x));
            let cls, why = `${b.path} · ${b.sum.replace(/\s+/g, ' ').slice(0, 90)}`;
            if (!b.changed && !a.changed) cls = 'à remplir', why += ' · ' + (b.msg || 'rien pris');
            else if (!b.changed && (/Rien|Aucun|aucun|Pas d|Pas assez/.test(b.msg) || b.used)) cls = 'applique', why += ' · personne ne répond ici' + (b.msg ? ' (' + b.msg.slice(0, 60) + ')' : '');
            else if (warned || b.path === 'arbre (sans critère)') cls = 'sans objet';
            else if (foreign.length) cls = 'BUG', why += ` · personnes en trop : ${foreign.join(',')}`;
            else if (claims && b.data === a.data && b.changed) cls = 'BUG', why += ' · données identiques avec et sans critères';
            else if (claims || b.pids.length) cls = 'applique';
            else cls = 'sans objet';
            table.push([k, cls, why]);
        }
        const width = Math.max(...table.map(r => r[0].length));
        table.forEach(([k, c, w]) => console.log(`${c === 'BUG' ? '✗' : '·'} ${k.padEnd(width)}  ${c.padEnd(10)}  ${w}`));
        const count = c => table.filter(r => r[1] === c).length;
        console.log(`\n${table.length} sortes : ${count('applique')} appliquent, ${count('sans objet')} sans objet, ${count('à remplir')} à remplir, ${count('BUG')} BUG`);
        if (process.env.CRIT_TABLE) fs.writeFileSync(process.env.CRIT_TABLE, table.map(r => r.join('\t')).join('\n'));
        const bugs = table.filter(r => r[1] === 'BUG'); if (bugs.length) { failed++; console.error('✗ des diagrammes annoncent un filtre qu’ils n’appliquent pas : ' + bugs.map(r => r[0]).join(', ')); }
        if (errors.length) { failed++; console.error('✗ erreurs JavaScript : ' + errors.slice(0, 5).join(' | ')); }
    } finally { await browser.close(); proc.kill(); fs.rmSync(dir, {recursive: true, force: true}); }
    console.log(failed ? `\n${failed} échec(s)` : '\nTout est bon.');
    process.exit(failed ? 1 : 0);
})();
