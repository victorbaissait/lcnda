'use strict';
/**
 * 📝 Les notes des autres logiciels, à l'import d'un GEDCOM :   node tests/test-gedcom-notes.js
 * Fichiers inventés (MAZAUD, LACOMBE, DURAND). Lecture (lib/gedcom_notes.php), puis l'écran Listes › Notes et le menu Fichier.
 *  1. une note en HTML qui ne le dit pas arrive en texte simple : retours, listes, tableaux, adresse des liens ; « <25 ans » reste ;
 *  2. un fichier qui coupe ses lignes entre deux mots retrouve ses espaces ; un fichier bien coupé n'est pas touché ;
 *  3. aucune note perdue : au nom, à la filiation, au couple, au dépôt d'archives, à une photo absente, reliée à personne ;
 *  4. un texte écrit dans LCNDA avec des balises revient tel quel ;
 *  5. écran : l'avis 🧹 de Listes › Notes nettoie les textes importés avant, « ↶ Annuler » les remet, à 390 px aussi ;
 *  6. export puis import : les notes du fichier entier reviennent (5.5.1 et 7), jamais dans un fichier à partager ;
 *  7. menu Fichier, ⌘K et « Chercher un réglage… » : « gedcom », « exporter » mènent à la bonne page ; « Branches » dit où réunir deux arbres.
 */
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
let passed = 0, failed = 0;
async function step(name, fn) { try { await fn(); passed++; console.log('  ✓ ' + name); } catch (e) { failed++; console.log('  ✗ ' + name + '\n      ' + String(e.message || e).slice(0, 700)); } }

const head = (soft, v = '5.5.1') => `0 HEAD\n1 SOUR ${soft}\n1 GEDC\n2 VERS ${v}\n1 CHAR UTF-8\n`;
const HTML = head('AutreLogiciel') + `0 @I1@ INDI
1 NAME Paul /DURAND/
1 NOTE <p>N&eacute; &agrave; <b>Montval</b> &lt;1850 ?&gt;.</p><p>Voir <a href="https://exemple.fr/acte?a=1&amp;b=2">son acte</a>.</p><ul><li>maçon</li><li>puis fermier</li></ul>
1 NOTE Il avait <25 ans et <illisible> dans l'acte ; R&D ; a < b > c.
1 NOTE &lt;p&gt;Texte deux fois en code&lt;/p&gt;
1 NOTE <table><tr><td>1836</td><td>Montval</td></tr><tr><td>1841</td><td>Valombre</td></tr></table>
1 OCCU Maçon
2 NOTE Chez <i>Lacombe</i><br>jusqu'en 1870
0 TRLR
`;
const COUPE = head('VieuxLogiciel', '5.5') + `0 @I1@ INDI
1 NAME Rose /LACOMBE/
1 NOTE Elle tenait une petite
2 CONC auberge au bord de la route,
2 CONC où passaient les rouliers de
2 CONC Montval. Mariée en
2 CONC 1850 avec un forgeron. Voir http://www.exemple.fr/pa
2 CONC ge.html pour la suite.
0 TRLR
`;
const BIEN = head('BonLogiciel') + `0 @I1@ INDI
1 NAME Rose /LACOMBE/
1 NOTE Elle tenait une petite aube
2 CONC rge au bord de la route, où pass
2 CONC aient les rouliers de Mont
2 CONC val. Mariée en 18
2 CONC 50 avec un forgeron à Montval.
0 TRLR
`;
const PARTOUT = head('AutreLogiciel').replace('0 HEAD\n', '0 HEAD\n1 NOTE Le fichier entier\n') + `0 @I1@ INDI
1 NAME Étienne /MAZAUD/
2 NOTE Nom lu Mazeau
1 REFN 12
2 NOTE Ancien numéro 7
1 _NOTE Note d'un autre logiciel
1 FAMC @F1@
2 NOTE Enfant trouvé
1 OBJE @M1@
0 @I2@ INDI
1 NAME Jean /MAZAUD/
1 FAMS @F1@
2 NOTE Premier couple
0 @F1@ FAM
1 HUSB @I2@
1 CHIL @I1@
0 @N1@ NOTE Une note que personne ne cite
1 CONT sur deux lignes
0 @R1@ REPO
1 NAME Mairie de Montval
1 NOTE Ouverte le lundi
0 @S1@ SOUR
1 TITL Registre de Montval
1 REPO @R1@
2 NOTE Au grenier
0 @M1@ OBJE
1 FILE portrait.jpg
2 TITL Portrait
1 NOTE Devant la forge
0 TRLR
`;
const R = require('./robot-maladroit.js');

(async () => {
    const B = await R.start({base: 'vide', w: 1440, h: 900});
    const lire = code => { const out = B.php(`require_once 'lib/bootstrap.php'; $pdo = db(); require_once APP_ROOT . '/lib/imports.php'; require_once APP_ROOT . '/tests/api_functions.php'; if (!class_exists('GedNode') && preg_match('/^class GedNode .*?^}/ms', file_get_contents(APP_ROOT . '/api.php'), $m)) { eval($m[0]); } ` + code); return JSON.parse(out.slice(out.indexOf('§') + 1)); };
    const importe = ged => { const f = path.join(B.dir || require('node:os').tmpdir(), 'essai-notes.ged'); fs.writeFileSync(f, ged);
        return lire(`$n0 = (int) $pdo->query('SELECT COALESCE(max(id),0) FROM notes')->fetchColumn(); $e0 = (int) $pdo->query('SELECT COALESCE(max(id),0) FROM events')->fetchColumn(); $pdo->beginTransaction(); $s = import_gedcom_into_db($pdo, ${JSON.stringify(f)}); $pdo->commit(); echo '§', json_encode(['w' => $s['warnings'], 'ign' => array_column($s['report']['ignored'], 'path'), 'n' => $pdo->query("SELECT entity_type, title, body FROM notes WHERE id>$n0 ORDER BY id")->fetchAll(PDO::FETCH_NUM), 'e' => $pdo->query("SELECT description FROM events WHERE id>$e0 AND description<>'' ORDER BY id")->fetchAll(PDO::FETCH_COLUMN), 's' => $pdo->query("SELECT text FROM sources WHERE text<>''")->fetchAll(PDO::FETCH_COLUMN)], JSON_UNESCAPED_UNICODE);`); };
    try {
        await step('une note en HTML qui ne le dit pas arrive en texte simple', () => {
            const r = importe(HTML), b = r.n.map(x => x[2]);
            assert.equal(b[0], 'Né à Montval <1850 ?>.\nVoir son acte (https://exemple.fr/acte?a=1&b=2).\n\n• maçon\n• puis fermier');
            assert.equal(b[1], "Il avait <25 ans et <illisible> dans l'acte ; R&D ; a < b > c.", 'ce qui n’est pas une balise reste');
            assert.equal(b[2], 'Texte deux fois en code'); assert.equal(b[3], '1836 · Montval\n1841 · Valombre');
            assert.deepEqual(r.e, ["Chez Lacombe\njusqu'en 1870"]); assert.equal(r.w.length, 1); assert.match(r.w[0], /^4 /);
        });
        await step('les lignes coupées entre deux mots retrouvent leur espace', () => {
            const r = importe(COUPE);
            assert.equal(r.n[0][2], 'Elle tenait une petite auberge au bord de la route, où passaient les rouliers de Montval. Mariée en 1850 avec un forgeron. Voir http://www.exemple.fr/page.html pour la suite.');
            assert.match(r.w.join(' '), /^4 /);
        });
        await step('un fichier bien coupé n’est pas touché', () => {
            const r = importe(BIEN);
            assert.equal(r.n[0][2], 'Elle tenait une petite auberge au bord de la route, où passaient les rouliers de Montval. Mariée en 1850 avec un forgeron à Montval.'); assert.deepEqual(r.w, []);
        });
        await step('aucune note perdue, où qu’elle soit accrochée', () => {
            const r = importe(PARTOUT), of = t => r.n.filter(x => x[2].includes(t)).map(x => x[0] + ' | ' + x[1]);
            assert.deepEqual(of('Nom lu Mazeau'), ['person | À propos de son nom']); assert.deepEqual(of('Enfant trouvé'), ['person | À propos de sa filiation']);
            assert.deepEqual(of('Premier couple'), ['person | À propos de son couple']); assert.deepEqual(of('Ancien numéro 7'), ['person | À propos de son numéro']);
            assert.deepEqual(of('Note d\'un autre logiciel'), ['person | ']); assert.deepEqual(of('Le fichier entier'), ['gedcom | Note de tout le fichier']);
            assert.deepEqual(of('Une note que personne ne cite\nsur deux lignes'), ['gedcom | Note reliée à personne dans le fichier']);
            assert.deepEqual(of('Ouverte le lundi'), ['gedcom | Dépôt d’archives : Mairie de Montval']); assert.deepEqual(of('Portrait : Devant la forge'), ['person | Photos et documents à retrouver']);
            assert.ok(r.s.some(t => t.includes('Au grenier')), 'la note du dépôt cité va avec sa source');
            assert.deepEqual(r.ign.filter(p => /NOTE/.test(p)), [], 'le rapport ne dit plus qu’elles sont perdues');
        });
        await step('export puis import : les notes du fichier entier reviennent, jamais dans un fichier à partager', async () => {
            const G = q => fetch(B.url + 'api.php?action=export_gedcom&' + q).then(x => x.text());
            for (const v of ['5.5.1', '7']) {
                const r = importe(await G('share=0&gedcom_version=' + v)), of = t => [...new Set(r.n.filter(x => x[2].includes(t)).map(x => x[0] + ' | ' + x[1]))];
                assert.deepEqual(of('Le fichier entier'), ['gedcom | Note de tout le fichier'], v); assert.deepEqual(of('Une note que personne ne cite\nsur deux lignes'), ['gedcom | Note reliée à personne dans le fichier'], v);
                assert.deepEqual(of('Ouverte le lundi'), ['gedcom | Dépôt d’archives : Mairie de Montval'], v); assert.deepEqual(of('Nom lu Mazeau'), ['person | À propos de son nom'], v);
            }
            for (const q of ['share=1', 'share=0&include_notes=0']) assert.ok(!/Le fichier entier|personne ne cite|Ouverte le lundi/.test(await G(q)), q);
        });
        await step('un texte de LCNDA avec des balises revient tel quel', () => {
            const r = importe(head('LCNDA') + '0 @I1@ INDI\n1 NAME Anne /LACOMBE/\n1 NOTE Dans la page, j’ai mis <b>gras</b> et &eacute;.\n0 TRLR\n');
            assert.equal(r.n[0][2], 'Dans la page, j’ai mis <b>gras</b> et &eacute;.');
        });
        const p = B.page;
        const notes = async () => { await p.evaluate(() => { window.LCNDA_APP.state.listType = 'notes_list'; window.LCNDA_APP.setModule('listes'); }); await p.locator('.lp-page[data-lp="notes"] .lp-notes').waitFor({timeout: 30000}); };
        const vieux = () => lire(`$pid = (int) $pdo->query("SELECT id FROM persons ORDER BY id LIMIT 1")->fetchColumn(); $pdo->prepare("INSERT INTO notes(entity_type,entity_id,title,body) VALUES('person',?,'','<p>Une <b>vieille</b> note</p>')")->execute([$pid]); $pdo->exec("UPDATE sources SET text='N&eacute;gatif' WHERE id=(SELECT min(id) FROM sources)"); echo '§1';`);
        const reste = () => lire(`echo '§', json_encode([(int) $pdo->query("SELECT count(*) FROM notes WHERE body LIKE '%<b>vieille</b>%'")->fetchColumn(), (int) $pdo->query("SELECT count(*) FROM sources WHERE text='N&eacute;gatif'")->fetchColumn(), (int) $pdo->query("SELECT count(*) FROM notes WHERE body='Une vieille note'")->fetchColumn()]);`);
        await step('Listes › Notes : l’avis nettoie les textes importés avant, et « ↶ Annuler » les remet', async () => {
            vieux(); await notes();
            const tag = p.locator('.lp-tags'); await tag.waitFor({timeout: 15000}); assert.match(await tag.innerText(), /3 textes/); // les deux d’avant, et celui de LCNDA
            await tag.locator('[data-lp-tags]').click(); await tag.waitFor({state: 'detached', timeout: 15000}); assert.deepEqual(reste(), [0, 0, 1]);
            await p.locator('.toast.undo:not(.is-leaving) .ui-toast-btn').first().click(); await p.locator('.lp-tags').waitFor({timeout: 15000}); assert.deepEqual(reste(), [1, 1, 0]);
        });
        await step('les notes du fichier entier se lisent dans la liste, l’avis tient à 390 px', async () => {
            assert.match(await p.locator('.lp-notes').innerText(), /Fichier importé/);
            if (process.env.VUES) await p.screenshot({path: process.env.VUES + '/notes-1440.png'});
            await p.setViewportSize({width: 390, height: 780}); await B.quiet(300, 5000);
            if (process.env.VUES) await p.screenshot({path: process.env.VUES + '/notes-390.png'});
            const o = await p.evaluate(() => ({w: document.documentElement.scrollWidth, r: document.querySelector('.lp-tags').getBoundingClientRect().right})); assert.ok(o.w <= 391 && o.r <= 391, JSON.stringify(o));
            await p.setViewportSize({width: 1440, height: 900});
        });
        await step('menu Fichier : importer, fusionner, exporter', () => {
            const m = fs.readFileSync(path.join(__dirname, '..', 'electron', 'main.js'), 'utf8'), a = fs.readFileSync(path.join(__dirname, '..', 'assets', 'js', 'app.js'), 'utf8');
            for (const [t, c] of [['Importer un arbre', 'import'], ['Fusionner un arbre', 'fusion'], ['Exporter en GEDCOM', 'export']]) { assert.ok(m.includes(`mot('${t}'), click: () => sendToPage('reglages:${c}')`), t); assert.ok(fs.readFileSync(path.join(__dirname, '..', 'electron', 'mots.js'), 'utf8').includes(`'${t}'`), t); }
            assert.ok(a.includes('/^reglages:(import|fusion|export)$/.test(command)'));
        });
        await step('⌘K : « gedcom » et « exporter » donnent tout de suite l’export', async () => {
            for (const mot of ['gedcom', 'exporter']) { await p.keyboard.press('Control+K'); await p.locator('#quick-search input').first().fill(mot);
                await p.locator('#quick-search li[data-qs-index]', {hasText: 'Exporter en GEDCOM'}).first().waitFor({timeout: 15000}); assert.equal(await p.locator('#quick-search [data-jv-confirm]').count(), 0, mot);
                await p.keyboard.press('Escape'); await p.locator('#quick-search').waitFor({state: 'detached', timeout: 8000}); }
        });
        await step('Réglages : « gedcom » trouve l’import, l’export et la fusion ; « Branches » mène à « Fusionner un arbre »', async () => {
            await p.evaluate(() => window.LCNDA_APP.openReglage('branches', '')); await p.locator('#branch-form').waitFor({timeout: 15000});
            const ecart = await p.evaluate(() => { const n = document.querySelector('[data-branch-merge]'); return n.nextElementSibling.getBoundingClientRect().top - n.getBoundingClientRect().bottom; }); assert.ok(ecart >= 14, 'message collé au formulaire : ' + ecart);
            const vus = async mot => { await p.locator('input[placeholder="Chercher un réglage…"]').first().fill(mot); await p.waitForTimeout(250); return p.evaluate(() => [...document.querySelectorAll('[data-side-value]')].filter(b => b.getClientRects().length).map(b => b.dataset.sideValue)); };
            for (const k of ['import', 'export', 'fusion']) assert.ok((await vus('gedcom')).includes(k), k); assert.ok((await vus('exporter')).includes('export')); await vus('');
            // la personne se choisit par son nom ; la branche enregistrée la montre
            const f = p.locator('#branch-form'); await f.locator('[name=name]').fill('Branche MAZAUD'); await f.locator('.pk-input').first().fill('Étienne'); await f.locator('.pk-item.pk-row').first().click();
            if (process.env.VUES) await p.screenshot({path: process.env.VUES + '/branches-1440.png'});
            await f.locator('button[type=submit]').click(); await p.locator('.branch-card', {hasText: 'Branche MAZAUD'}).waitFor({timeout: 15000}); assert.match(await p.locator('.branch-card').first().innerText(), /Racine : Étienne/i);
            await p.locator('[data-edit-branch]').first().click(); assert.ok(Number(await p.locator('#branch-form [name=root_person_id]').inputValue()) > 0, 'modifier : la personne est reprise');
            await p.locator('#branch-form button[type=reset]').click(); assert.equal(await p.locator('#branch-form [name=root_person_id]').inputValue(), '', 'vider : plus de personne');
            await p.setViewportSize({width: 390, height: 780}); await B.quiet(300, 5000); if (process.env.VUES) await p.screenshot({path: process.env.VUES + '/branches-390.png'});
            assert.ok(await p.evaluate(() => document.documentElement.scrollWidth) <= 391); await p.setViewportSize({width: 1440, height: 900});
            await p.locator('[data-branch-fusion]').click(); await p.waitForFunction(() => window.LCNDA_APP.state.maintenanceTab === 'fusion', null, {timeout: 15000});
        });
        await step('page de l’export : le titre se voit sous la barre de recherche, les cases sont alignées', async () => {
            await p.evaluate(() => window.LCNDA_APP.openReglage('export', 'gedcom-export-form')); await p.locator('#gedcom-export-form').waitFor({timeout: 15000}); await B.quiet(700, 6000); await p.waitForTimeout(900);
            const m = await p.evaluate(() => { const f = document.querySelector('#gedcom-export-form'), t = f.closest('.maintenance-panel').querySelector('h3').getBoundingClientRect(), b = document.querySelector('#workspace .ui-l6')?.getBoundingClientRect().bottom || 0;
                const c = [...f.querySelectorAll('.export-choix .checkbox-group')].filter(x => !x.hidden).map(x => x.getBoundingClientRect()); return {titre: t.top, barre: b, bas: t.bottom, h: innerHeight, colonnes: new Set(c.map(r => Math.round(r.left))).size, rangees: new Set(c.map(r => Math.round(r.top))).size, n: c.length, bouton: f.querySelector('[type=submit]').getBoundingClientRect().bottom}; });
            assert.ok(m.titre >= m.barre && m.bas < m.h && m.bouton <= m.h, 'titre et bouton visibles : ' + JSON.stringify(m)); assert.equal(m.n, 6); assert.equal(m.colonnes, 2, JSON.stringify(m)); assert.equal(m.rangees, 3, JSON.stringify(m));
        });
    } finally { await B.stop(); }
    console.log(`\n${passed} réussis, ${failed} ratés`); process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
