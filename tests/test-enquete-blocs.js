#!/usr/bin/env node
/* 🧱 Les blocs en plus de la page d'une enquête (assets/js/heritage-enquete-perso.js, lib/enquete_blocs.php : op blocks) :
 *  - les 20 blocs de la bibliothèque (Sur la personne, Pour chercher, Pour s'organiser, Pour conclure) s'ajoutent et s'affichent ;
 *  - 🌳 une case vide de l'arbre → une piste (↶) ; les blocs à remplir (courriers, questions, liens, post-it, pour et contre) gardés, ↶ ;
 *  - 🔎 jamais de recherche toute prête pour une personne vivante, ni en consultation ;
 *  - 🗂 sections : créer, y mettre un bloc, plier, rechargement, retirer (les blocs reviennent), ↶ ;
 *  - 📒 « Comme dans les fiches » : chaque sorte s'ajoute (fenêtre ✎ des Fiches), se voit, se garde, ↶ ;
 *  - 📷 enquête photo : attacher, voir, ouvrir, détacher, ↶, lien vu des deux côtés, gardé au rechargement ;
 *  - le rapport avec les blocs et la section ; 390 px et sombre sans débordement ; pas d'erreur JS.
 * Noms fictifs (MAZAUD, LACOMBE, DURAND).   node tests/test-enquete-blocs.js   (ENQ_ONLY=regex pour n'en lancer qu'une partie) */
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const net = require('net');
const {spawn, spawnSync} = require('child_process');
let chromium; try { ({chromium} = require('playwright')); } catch (_) { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); }
const root = path.join(__dirname, '..');
const {findPhp, phpRuntimeArgs, devBundledPhp} = require('../electron/php-server.js');
let fails = 0;
const t = async (name, fn) => { if (process.env.ENQ_ONLY && !new RegExp(process.env.ENQ_ONLY).test(name)) return; try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const MORE = ['tree', 'lifeline', 'known_db', 'context', 'homonyms', 'dna', 'where', 'searches', 'map', 'needs', 'deadlines', 'letters', 'family_q', 'links', 'postit', 'time', 'gallery', 'proscons', 'transcripts', 'sources'];

(async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-enqb-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
    fs.writeFileSync(path.join(tmp, 'media', 'noce.png'), png);
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db(); ${code}`], {cwd: root, encoding: 'utf8', env}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout.trim(); };
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$per = function ($f, $l, $g, $ls = 'deceased') use ($pdo) { $pdo->prepare("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES(?,?,?,?)")->execute([$f, $l, $g, $ls]); return (int) $pdo->lastInsertId(); };
$ids = ['pierre' => $per('Pierre', 'MAZAUD', 'male'), 'jean' => $per('Jean', 'MAZAUD', 'male'), 'homo' => $per('Pierre', 'MAZAUD', 'male'), 'marie' => $per('Marie', 'LACOMBE', 'female', 'living'), 'paul' => $per('Paul', 'DURAND', 'male')];
$pdo->exec("INSERT INTO places(name,country,latitude,longitude) VALUES('Tulle','France',45.267,1.771)"); $tulle = (int) $pdo->lastInsertId();
$t = fn($tag) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' AND scope='person' LIMIT 1")->fetchColumn();
$ev = function ($pid, $tag, $y, $place = null, $desc = '') use ($pdo, $t) { $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year,place_id,description) VALUES('person',?,?,?,?,?,?)")->execute([$pid, $t($tag), (string) $y, $y, $place, $desc]); return (int) $pdo->lastInsertId(); };
$ev($ids['pierre'], 'BIRT', 1850, $tulle); $ev($ids['pierre'], 'OCCU', 1872, null, 'sabotier'); $ev($ids['pierre'], 'DEAT', 1910, $tulle);
$ev($ids['homo'], 'BIRT', 1856, $tulle); $ev($ids['jean'], 'BIRT', 1820, $tulle); $ev($ids['marie'], 'BIRT', 1990, $tulle);
$pdo->prepare('INSERT INTO families(partner1_id) VALUES(?)')->execute([$ids['jean']]); $fam = (int) $pdo->lastInsertId();
$pdo->prepare('INSERT INTO family_children(family_id,child_id) VALUES(?,?)')->execute([$fam, $ids['pierre']]);
$pdo->exec("INSERT INTO sources(title,text) VALUES('Registre paroissial de Tulle','')"); $src = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO source_links(entity_type,entity_id,source_record_id,quality) VALUES('person',?,?,'3')")->execute([$ids['pierre'], $src]);
$pdo->prepare("INSERT INTO investigations(person_id,title,question,status) VALUES(?,?,?,'open')")->execute([$ids['pierre'], 'Les parents de Pierre MAZAUD', 'Qui est sa mère ?']); $inv = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO investigations(person_id,title,status) VALUES(?,?,'open')")->execute([$ids['marie'], 'Marie LACOMBE aujourd’hui']); $inv2 = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO investigation_items(investigation_id,kind,title,status) VALUES(?,?,?,?)")->execute([$inv, 'lead', 'Acte de naissance de Pierre', 'to_explore']);
$pdo->prepare("INSERT INTO media(title,filename,media_type) VALUES('Photo de noce','noce.png','image')")->execute(); $mid = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO investigation_media(investigation_id,media_id,verdict,reason) VALUES(?,?,'interesting','')")->execute([$inv, $mid]);
dna_ensure($pdo); $pdo->prepare("INSERT INTO dna_kits(person_id,label,company) VALUES(?,'Kit de Pierre','Test')")->execute([$ids['pierre']]); $kit = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO dna_matches(kit_id,name,person_id,shared_cm,relationship) VALUES(?,?,?,45,'cousin')")->execute([$kit, 'Paul DURAND', $ids['paul']]);
act_transcriptions_ensure($pdo); $pdo->prepare("INSERT INTO act_transcriptions(title,kind,date_text,place,data_json) VALUES('Naissance de Pierre','naissance','1850','Tulle',?)")->execute([json_encode(['people' => [['name' => 'Pierre MAZAUD', 'role' => 'enfant', 'person_id' => $ids['pierre']]]])]);
require 'lib/enquetes_plus.php'; require_once 'lib/enquete_blocs.php'; enqp_upsert($pdo, $inv, ['seconds' => 3600]); enqb_time_log($pdo, $inv, date('Y-m-d H:i:s', time() - 7200), 3600);
echo json_encode($ids + ['inv' => $inv, 'inv2' => $inv2, 'media' => $mid, 'source' => $src]);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/pierre/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const ID = JSON.parse(seed.stdout.trim().split('\n').pop());
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pt = s.address().port; s.close(() => res(pt)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch();
    const errs = [];
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 900}});
        const p = await ctx.newPage();
        p.on('pageerror', e => errs.push(e.message));
        p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) console.log('  [console] ' + m.text().slice(0, 300)); });
        const boot = async () => { await p.goto(base); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_PARTS?.renderInvestigations && window.LCNDA_EXT?.enqPerso && window.LCNDA_EXT?.fichesBlocks, null, {timeout: 30000}); };
        await boot();
        const api = (x, q = {}) => p.evaluate(([y, z]) => window.LCNDA_APP.api(y, z).catch(e => ({error: e.message})), [x, q]);
        const post = (a, b) => p.evaluate(async ([x, y]) => { try { const r = await window.LCNDA_APP.api(x, {}, {method: 'POST', body: y}); return r.result ?? r; } catch (e) { return {error: e.message}; } }, [a, b]);
        const perso = async id => (await api('enquetes_plus', {op: 'detail', id})).extras.perso;
        const openInv = async (id, again = true) => { if (again) { await openInv(id, false).catch(async () => { await sleep(1500); }); if (await p.$('.investigation-detail [data-enq-grid]')) return; } await p.evaluate(i => { const A = window.LCNDA_APP; A.state.enquetesTab = 'enquetes'; A.state.currentInvestigationId = i; A.state.investigationFolderId = 0; A.setModule('enquetes'); }, id); await p.waitForSelector('.investigation-detail [data-enq-grid]', {timeout: 20000}); await sleep(300); };
        const organise = async () => { if (!(await p.$('.investigation-detail.enq-editing'))) { await p.click('.investigation-detail .enq-org-btn'); await p.waitForSelector('.investigation-detail.enq-editing'); } };
        const done = async () => { if (await p.$('.investigation-detail.enq-editing')) { await p.click('.investigation-detail .enq-org-btn'); await p.waitForSelector('.investigation-detail:not(.enq-editing) [data-enq-grid]'); } };
        const act = async sel => { await p.evaluate(() => { const g = document.querySelector('[data-enq-grid]'); if (g) g.dataset.stale = '1'; }); if (typeof sel === 'function') await sel(); else await p.click(sel); await p.waitForSelector('.investigation-detail [data-enq-grid]:not([data-stale])', {timeout: 15000}); await sleep(200); };
        const LBL = {bup: /^Plus haut$/, bdown: /^Plus bas$/, bmove: /Mettre dans la section/, bfold: /^(Plier|Déplier)$/, bhide: /^(Cacher ce bloc|Cacher cette section|Retirer ce cadre)$/, cedit: /^Titre et icône$/, gedit: /^Titre et icône$/, gadd: /Ajouter un bloc dans/, gframe: /^Cadre autour/, gcadre: /Cadre de tous les blocs de cette section/, gdel: /^Retirer la section/,
            buttons: /^Boutons du haut$/, look: /^Apparence$/, statuses: /^États des pistes$/, fieldsel: /^Champs des pistes$/, 'print-blocks': /^Blocs du rapport$/, asdefault: /^Par défaut/, savemodel: /^Enregistrer comme modèle$/, reset: /^Comme au départ$/};
        /** en rangeant, l'en-tête n'a plus que ⠿, la largeur, 🖌 et ⋯ : ces boutons ouvrent le menu de l'app (K14) ; on y choisit par le libellé */
        const appMenu = () => p.waitForFunction(() => [...document.querySelectorAll('.ui-actmenu')].some(m => m.getBoundingClientRect().width));
        const pickApp = re => p.evaluate(r => { const m = [...document.querySelectorAll('.ui-actmenu')].filter(x => x.getBoundingClientRect().width).pop(); const b = [...m.querySelectorAll('.ui-actmenu-i')].find(x => new RegExp(r).test((x.querySelector('b')?.textContent || '').trim())); if (!b) throw new Error('menu : ' + r + ' / ' + m.textContent); b.click(); }, re.source);
        const labelOf = sel => { const m = sel.match(/data-enq-([a-z-]+)(?:="?([^"\]]*))?/); if (m[1] === 'bw') return new RegExp('^' + {12: '1', 6: '1/2', 4: '1/3', 3: '1/4', 8: '2/3', 9: '3/4'}[m[2].split(':')[1]].replace('/', '\\/') + '$'); return LBL[m[1]]; };
        const tool = async (key, sel, save = true) => { const m = /data-enq-bw=/.test(sel) ? 'wmenu' : 'bmenu'; await p.click(`[data-enq-${m}="${key}"]`); await appMenu(); const re = labelOf(sel); if (save) await act(() => pickApp(re)); else await pickApp(re); };
        const orgMore = async sel => { await p.click('.enq-orgbar [data-enq-orgmore]'); await appMenu(); await pickApp(labelOf(sel)); };
        const toastUndo = async re => { await p.waitForFunction(r => [...document.querySelectorAll('.ui-toast')].some(x => new RegExp(r).test(x.textContent) && x.querySelector('button')), re, {timeout: 10000});
            await act(() => p.evaluate(r => [...document.querySelectorAll('.ui-toast')].reverse().find(x => new RegExp(r).test(x.textContent) && x.querySelector('button')).querySelector('button').click(), re)); await sleep(500); };
        const closeDialogs = () => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close())).then(() => sleep(200));
        const loaded = k => p.waitForFunction(k => { const el = document.querySelector(`[data-enq-xb="${k}"]`); return el && !el.querySelector('.enq-xb-wait'); }, k, {timeout: 20000});
        const xb = k => p.$eval(`[data-enq-xb="${k}"]`, el => el.textContent);
        const library = async () => { await organise(); await p.click('.enq-orgbar [data-enq-add]'); await p.waitForSelector('dialog.enq-lib[open]'); };

        /* ═════════ serveur ═════════ */
        await t('serveur : op blocks (arbre, frise avec trou, base, homonymes, ADN, carte, besoins, temps, transcriptions, sources) ; vivant → pas de recherche en ligne', async () => {
            const r = await api('enquetes_plus', {op: 'blocks', id: ID.inv, keys: 'tree,lifeline,known_db,homonyms,dna,context,map,needs,time,transcripts,sources,letters'});
            assert.ok(!r.error, r.error);
            assert.strictEqual(r.person.online_ok, true);
            assert.strictEqual(r.tree.gens[1][0].id, ID.jean); assert.strictEqual(r.tree.gens[1][1], null, 'mère inconnue');
            assert.ok(r.lifeline.gaps.some(g => g.from === 1872 && g.to === 1910), JSON.stringify(r.lifeline.gaps));
            assert.ok(r.known_db.jobs.some(j => /sabotier/.test(j))); assert.strictEqual(r.known_db.source_count, 1);
            assert.ok(r.homonyms.list.some(x => x.id === ID.homo)); assert.ok(!r.homonyms.list.some(x => x.id === ID.pierre));
            assert.strictEqual(r.dna.list[0].name, 'Paul DURAND');
            assert.ok(r.map.points.some(x => x.name === 'Tulle'));
            assert.ok(r.needs.list.some(n => n.what === 'birth'), JSON.stringify(r.needs));
            assert.ok(r.time.weeks.length >= 1 && r.time.weeks[0].seconds >= 3600);
            assert.ok(r.transcripts.list.some(x => x.title === 'Naissance de Pierre'));
            assert.strictEqual(r.sources.list[0].quality, '3');
            const v = await api('enquetes_plus', {op: 'blocks', id: ID.inv2, keys: 'tree'});
            assert.strictEqual(v.person.living, true); assert.strictEqual(v.person.online_ok, false);
        });

        /* ═════════ les 20 blocs depuis la bibliothèque ═════════ */
        await t('📚 bibliothèque : quatre rubriques + « Comme dans les fiches » ; les 20 blocs s’ajoutent un à un et s’affichent', async () => {
            await openInv(ID.inv); await library();
            const secs = await p.$$eval('dialog.enq-lib [data-enq-lib-sec]', l => l.map(x => x.dataset.enqLibSec));
            assert.deepStrictEqual(secs, ['person', 'search', 'organize', 'conclude', 'epoque', 'share', 'fiches'], 'les quatre de toujours d’abord, puis (blocs communs, lots 5 et 6) « Le lieu et l’époque », « Raconter et mettre en page »');
            const h3 = await p.$$eval('dialog.enq-lib h3', l => l.map(x => x.textContent));
            assert.ok(['Sur la personne', 'Pour chercher', 'Pour s’organiser', 'Pour conclure', 'Tes propres cadres'].every(x => h3.includes(x)), h3.join('|'));
            await closeDialogs();
            // blocs-enquetes-2 : chaque paire en double n’a plus qu’une carte (la sorte gardée) ; le bloc d’avant n’est plus proposé,
            // mais une enquête qui l’a déjà le montre toujours : on le remet sur la page comme le ferait une enquête d’avant.
            const MERGED = {tree: 'ptree', context: 'epoque', dna: 'dnam', where: 'where2', deadlines: 'sched', letters: 'mail', time: 'chrono', gallery: 'gallery'};
            for (const k of MORE) {
                await library();
                if (MERGED[k]) {
                    assert.ok(!(await p.$(`dialog.enq-lib [data-enq-lib-show="${k}"]`)), `${k} : fusionné, plus de carte à part`);
                    assert.ok(await p.$(`dialog.enq-lib [data-enq-lib-xkind="${MERGED[k]}"]`), `${k} → une seule carte « ${MERGED[k]} »`);
                    await closeDialogs(); continue;
                }
                await act(`dialog.enq-lib [data-enq-lib-show="${k}"]`);
                assert.ok(await p.$eval(`[data-enq-blk="${k}"]`, b => !b.hidden), k);
                await loaded(k);
            }
            await done();
            const pm = await perso(ID.inv);
            await post('enquetes_plus', {op: 'perso_save', investigation_id: ID.inv, perso: {...pm, layout: {...pm.layout, hidden: (pm.layout.hidden || []).filter(k => !MERGED[k])}}});
            await openInv(ID.inv);
            for (const k of Object.keys(MERGED)) { assert.ok(await p.$eval(`[data-enq-blk="${k}"]`, b => !b.hidden), `${k} : le bloc d’avant se dessine toujours`); await loaded(k); }
            const pp = await perso(ID.inv); assert.ok(MORE.every(k => !pp.layout.hidden.includes(k)));
            await done();
            assert.match(await xb('tree'), /Jean MAZAUD/); assert.ok(await p.$('[data-enq-xb="tree"] [data-enq-tree-find="m"][data-title*="Trouver la mère de Pierre MAZAUD"]'), 'case vide : la mère');
            assert.match(await xb('lifeline'), /Aucun acte entre 1872 et 1910/);
            assert.match(await xb('known_db'), /sabotier/);
            assert.ok(await p.$(`[data-enq-xb="homonyms"] [data-enq-pp="${ID.homo}"]`), 'homonyme et lien vers sa fiche');
            assert.match(await xb('dna'), /Paul DURAND/); assert.match(await xb('dna'), /45 cM/);
            assert.ok(await p.$('[data-enq-xb="map"] .enq-map img.enq-map-tile'), 'tuiles hors ligne');
            assert.match(await xb('needs'), /naissance/i);
            assert.match(await xb('time'), /1 h/);
            assert.match(await xb('transcripts'), /Naissance de Pierre/);
            assert.match(await xb('sources'), /Registre paroissial de Tulle/);
            assert.ok(await p.$('[data-enq-xb="gallery"] [data-enq-gal="0"] img'));
            assert.ok((await p.$$('[data-enq-xb="searches"] [data-enq-searches] a')).length >= 2, 'des recherches toutes prêtes');
            assert.ok(await p.$$eval('[data-enq-xb="searches"] a', l => l.every(a => /^https?:/.test(a.href) && a.target === '_blank')));
            // déjà sur la page : la carte est grisée dans la bibliothèque
            await library(); assert.ok(await p.$('dialog.enq-lib [data-enq-lib-there="lifeline"][disabled]')); assert.ok(!(await p.$('dialog.enq-lib [data-enq-lib-there="tree"], dialog.enq-lib [data-enq-lib-show="tree"]')), '🌳 fusionné avec « Petit arbre » : pas de carte (blocs-enquetes-2)'); await closeDialogs(); await done();
            // la galerie ouvre la visionneuse
            await p.click('[data-enq-gal="0"]'); await sleep(600); assert.ok(await p.evaluate(() => !!document.querySelector('.lightbox, dialog.lightbox, [class*=lightbox]')), 'visionneuse'); await p.keyboard.press('Escape'); await sleep(300); await closeDialogs();
        });

        await t('🌳 une case vide de l’arbre → la piste « Trouver la mère de… » ; ↶ la retire', async () => {
            await openInv(ID.inv); await loaded('tree');
            const n0 = (await api('investigation', {id: ID.inv})).items.length;
            await act('[data-enq-tree-find="m"]');
            const items = (await api('investigation', {id: ID.inv})).items;
            assert.strictEqual(items.length, n0 + 1); assert.ok(items.some(i => /Trouver la mère de Pierre MAZAUD/.test(i.title)));
            await toastUndo('Trouver la mère');
            assert.strictEqual((await api('investigation', {id: ID.inv})).items.length, n0);
        });

        await t('✍️ blocs à remplir : courriers, questions, liens (sans utm_), post-it, pour et contre — gardés et ↶', async () => {
            await openInv(ID.inv);
            // 📬
            await p.fill('[data-enq-bx-add="letters"] [name=who]', 'Mairie de Tulle'); await p.fill('[data-enq-bx-add="letters"] [name=subject]', 'Copie de l’acte'); await p.fill('[data-enq-bx-add="letters"] [name=due]', '2020-01-15');
            await act('[data-enq-bx-add="letters"] [type=submit]');
            assert.match(await xb('letters'), /Mairie de Tulle/);
            assert.ok(await p.$('[data-enq-xb="deadlines"] li.is-late'), 'la réponse attendue en retard : en rouge');
            await toastUndo('Courrier ajouté'); assert.ok(!(await perso(ID.inv)).bx?.letters?.length, '↶');
            await p.fill('[data-enq-bx-add="letters"] [name=who]', 'Mairie de Tulle'); await act('[data-enq-bx-add="letters"] [type=submit]');
            const lid = (await perso(ID.inv)).bx.letters[0].id;
            await act(() => p.selectOption(`[data-enq-lt-state="${lid}"]`, 'answered'));
            assert.strictEqual((await perso(ID.inv)).bx.letters[0].state, 'answered');
            // 💬
            await p.fill('[data-enq-bx-add="family_q"] [name=t]', 'Où habitait la grand-mère ?'); await p.fill('[data-enq-bx-add="family_q"] [name=who]', 'Tante Lucie');
            await act('[data-enq-bx-add="family_q"] [type=submit]');
            assert.match(await xb('family_q'), /Tante Lucie/);
            const qid = (await perso(ID.inv)).bx.family_q[0].id;
            await p.check(`[data-enq-fq-done="${qid}"]`); await sleep(700);
            assert.strictEqual((await perso(ID.inv)).bx.family_q[0].done, true);
            // 🔗
            await p.fill('[data-enq-bx-add="links"] [name=url]', 'javascript:alert(1)'); await p.click('[data-enq-bx-add="links"] [type=submit]'); await sleep(300);
            assert.ok(!(await perso(ID.inv)).bx.links, 'pas d’adresse javascript:');
            await p.fill('[data-enq-bx-add="links"] [name=title]', 'Le registre'); await p.fill('[data-enq-bx-add="links"] [name=url]', 'https://example.org/registre?utm_source=x&id=4');
            await act('[data-enq-bx-add="links"] [type=submit]');
            assert.strictEqual((await perso(ID.inv)).bx.links[0].url, 'https://example.org/registre?id=4');
            assert.ok(await p.$('[data-enq-xb="links"] a[href="https://example.org/registre?id=4"]'));
            await toastUndo('Lien ajouté'); assert.ok(!(await perso(ID.inv)).bx.links?.length);
            // 📌
            await p.click('[data-enq-blk="postit"] [data-enq-postit-edit]'); await p.fill('[data-enq-xb="postit"] textarea', 'Appeler les archives lundi'); await act('[data-enq-xb="postit"] [data-ed-ok]');
            await act('[data-enq-pcolor="pink"]');
            assert.ok(await p.$('[data-enq-xb="postit"] .enq-postit[data-c="pink"]')); assert.match(await xb('postit'), /Appeler les archives/);
            await toastUndo('Couleur'); assert.ok(await p.$('[data-enq-xb="postit"] .enq-postit[data-c="yellow"]'), '↶ la couleur d’avant');
            // ⚖️
            await p.fill('[data-enq-bx-add="proscons"] [name=h]', 'Jean MAZAUD est son père'); await act('[data-enq-bx-add="proscons"] [type=submit]');
            const hid = (await perso(ID.inv)).bx.proscons[0].id;
            await p.fill(`[data-enq-pc-add="${hid}"] [name=t]`, 'Acte de naissance : père Jean'); await act(`[data-enq-pc-add="${hid}"] [type=submit]`);
            await p.fill(`[data-enq-pc-add="${hid}"] [name=t]`, 'Recensement 1856 : un autre Jean'); await p.selectOption(`[data-enq-pc-add="${hid}"] [name=side]`, 'against'); await p.selectOption(`[data-enq-pc-add="${hid}"] [name=ev]`, 'indirect'); await act(`[data-enq-pc-add="${hid}"] [type=submit]`);
            assert.match(await xb('proscons'), /Solidité de la preuve/);
            await act(() => p.selectOption(`[data-enq-pc-cert="${hid}"]`, 'probable'));
            const h = (await perso(ID.inv)).bx.proscons[0]; assert.strictEqual(h.cert, 'probable'); assert.strictEqual(h.items.length, 2);
            await toastUndo('Hypothèse'); assert.strictEqual((await perso(ID.inv)).bx.proscons[0].cert, 'tocheck');
        });

        await t('🔎 recherches toutes prêtes : rien pour une personne vivante, rien en consultation', async () => {
            await post('enquetes_plus', {op: 'perso_save', investigation_id: ID.inv2, perso: {layout: {order: ['searches', 'question'], hidden: [], widths: {}, folded: []}}});
            await openInv(ID.inv2); await loaded('searches');
            assert.strictEqual((await p.$$('[data-enq-xb="searches"] a')).length, 0);
            assert.match(await xb('searches'), /vivante/);
            await p.evaluate(() => document.body.classList.add('is-kiosk'));
            await openInv(ID.inv); await loaded('searches');
            assert.strictEqual((await p.$$('[data-enq-xb="searches"] a')).length, 0, 'consultation : pas de lien avec un nom');
            for (const sel of ['[data-enq-bx-add]', '[data-enq-tree-find]', '[data-enq-pcolor]', '[data-enq-bx-del]', '[data-enq-gnew]']) assert.strictEqual(await p.$(`.investigation-detail ${sel}`), null, sel);
            await p.evaluate(() => { document.body.classList.remove('is-kiosk'); window.LCNDA_APP.renderSidebar(); });
        });

        /* ═════════ 🗂 sections ═════════ */
        await t('🗂 section : créer, y mettre un bloc, plier, rechargement, retirer (les blocs reviennent), ↶', async () => {
            await openInv(ID.inv); await organise();
            await p.click('.enq-orgbar [data-enq-gnew]'); await p.waitForSelector('dialog.enq-grp-dlg[open]');
            await p.fill('dialog.enq-grp-dlg [name=title]', 'Aux archives'); await p.fill('dialog.enq-grp-dlg [name=eyebrow]', 'RECHERCHES');
            await act('dialog.enq-grp-dlg [data-ok]');
            const gid = (await perso(ID.inv)).groups[0].id;
            assert.ok(await p.$(`[data-enq-grid] > [data-enq-blk="${gid}"].enq-group`));
            const inMenu = () => [...document.querySelectorAll('button')].find(b => b.offsetParent && /Aux archives/.test(b.textContent) && !b.closest('[data-enq-grid]') && !b.closest('dialog'));
            await tool('letters', '[data-enq-bmove="letters"]', false); await p.waitForFunction(inMenu);
            await act(() => p.evaluate(f => eval(f)().click(), `(${inMenu})`));
            assert.ok(await p.$(`[data-enq-blk="${gid}"] > .enq-gbody > [data-enq-blk="letters"]`), 'le bloc est dans la section');
            // ＋ de la section : un bloc directement dedans
            await act(async () => { await p.click(`[data-enq-gadd="${gid}"]`); await p.waitForSelector('dialog.enq-lib[open]'); await p.click('dialog.enq-lib [data-enq-lib-show="links"]'); });
            assert.ok(await p.$(`[data-enq-blk="${gid}"] > .enq-gbody > [data-enq-blk="links"]`));
            await tool(gid, `[data-enq-bfold="${gid}"]`);
            assert.ok(await p.$eval(`[data-enq-blk="${gid}"]`, b => b.classList.contains('is-folded')));
            assert.ok(!(await p.isVisible(`[data-enq-blk="${gid}"] [data-enq-blk="letters"]`)), 'pliée : ses blocs ne se voient plus');
            await done(); await boot(); await openInv(ID.inv);
            assert.ok(await p.$(`[data-enq-blk="${gid}"].is-folded > .enq-gbody > [data-enq-blk="letters"]`), 'gardé au rechargement');
            // le rapport : le titre de la section, puis ses blocs
            const html = await p.evaluate(async i => (await window.LCNDA_PARTS.enqReportHtml(i)).html, ID.inv);
            assert.ok(html.includes('Aux archives'), 'la section s’imprime');
            const at = html.indexOf('Aux archives'), lt = html.indexOf('Courriers');
            assert.ok(lt > at, 'ses blocs suivent'); assert.match(html, /Petit arbre/); assert.match(html, /Jean MAZAUD/);
            await act(`[data-enq-bfold="${gid}"]`);
            await organise(); await tool(gid, `[data-enq-gdel="${gid}"]`);
            const pp = await perso(ID.inv);
            assert.ok(!pp.groups.length); assert.ok(!pp.layout.parent.letters);
            assert.ok(await p.$('[data-enq-grid] > [data-enq-blk="letters"]'), 'les blocs reviennent sur la page');
            await toastUndo('retirée');
            assert.ok(await p.$(`[data-enq-blk="${gid}"] > .enq-gbody > [data-enq-blk="letters"]`), '↶ la section et ses blocs');
            await done();
        });

        /* ═════════ 📒 comme dans les fiches ═════════ */
        const FTYPES = ['people', 'dates', 'quote', 'divider', 'screen', 'diagram', 'widget', 'photomap', 'auto', 'basket', 'data'];
        for (const type of FTYPES) {
            await t(`📒 comme dans les fiches : « ${type} » s’ajoute (fenêtre ✎ des Fiches), se voit, se garde, ↶`, async () => {
                await openInv(ID.inv); await library();
                await p.click(`dialog.enq-lib [data-enq-lib-fb="${type}"]`);
                await p.waitForSelector('dialog.h-modal[open] form', {timeout: 10000});
                const n0 = ((await perso(ID.inv)).fb || []).length;
                await p.fill('dialog.h-modal[open] [name=title]', `Bloc ${type} MAZAUD`).catch(() => {});
                if (type === 'quote') await p.fill('dialog.h-modal[open] [name=text]', 'Il était sabotier à Tulle.');
                if (type === 'dates') await p.fill('dialog.h-modal[open] .h-fi-row [data-k=date]', '1850');
                if (type === 'auto') await p.fill('dialog.h-modal[open] [name=occupation]', 'sabotier');
                if (type === 'data') { await p.waitForSelector('dialog.h-modal[open] [data-ld-pick]', {timeout: 10000}); await p.click('dialog.h-modal[open] [data-ld-pick]'); await sleep(400); }
                await act('dialog.h-modal[open] [type=submit]');
                const fb = (await perso(ID.inv)).fb; assert.strictEqual(fb.length, n0 + 1, JSON.stringify(fb.map(x => x.type)));
                const b = fb[fb.length - 1]; assert.strictEqual(b.type, type);
                assert.ok(await p.$(`[data-enq-blk="${b.id}"]`), 'le bloc est sur la page');
                if (type === 'quote') assert.match(await p.$eval(`[data-enq-blk="${b.id}"]`, x => x.textContent), /sabotier à Tulle/);
                if (type === 'auto') { await p.waitForFunction(i => !document.querySelector(`[data-enq-fb="${i}"] .enq-xb-wait`), b.id, {timeout: 15000}); assert.match(await p.$eval(`[data-enq-blk="${b.id}"]`, x => x.textContent), /Pierre/); }
                const html = await p.evaluate(async i => (await window.LCNDA_PARTS.enqReportHtml(i)).html, ID.inv);
                const h3 = (await p.$eval(`[data-enq-blk="${b.id}"] h3`, x => x.textContent)).replace(/^\S+\s/, '').trim();
                assert.ok(html.includes(h3.replace(/’/g, '’')) || html.includes(h3.replace(/&/g, '&amp;')), 'imprimé : ' + h3);
                await toastUndo('ajouté');
                assert.strictEqual(((await perso(ID.inv)).fb || []).length, n0, '↶');
                await act(async () => { await p.click('[data-enq-add]').catch(() => {}); await closeDialogs(); await p.evaluate(() => window.LCNDA_APP.setModule('enquetes')); });
            });
        }
        await t('📒 fusionnés : « Texte » donne un cadre texte, « Liens » le bloc 🔗 Liens utiles', async () => {
            await openInv(ID.inv); await library();
            const n0 = ((await perso(ID.inv)).custom || []).length;
            await act('dialog.enq-lib [data-enq-lib-preset-text]');
            assert.strictEqual((await perso(ID.inv)).custom.length, n0 + 1);
            await library(); assert.ok(await p.$('dialog.enq-lib [data-enq-lib-sec="fiches"] [data-enq-lib-there="links"]'), 'Liens : déjà sur la page'); await closeDialogs(); await done();
        });

        /* ═════════ 📷 enquête photo ═════════ */
        await t('📷 enquête photo : attacher, voir, ouvrir, détacher, ↶ ; le lien se voit des deux côtés et reste au rechargement', async () => {
            const c = await post('ep_write', {op: 'create', media_ids: [ID.media], title: 'Photo de noce MAZAUD'}); assert.ok(c.id, JSON.stringify(c));
            await post('ep_write', {op: 'clue_save', inquiry_id: c.id, kind: 'date', text: 'Robe à manches gigot : vers 1895', certainty: 'probable'});
            await openInv(ID.inv); await library(); await act('dialog.enq-lib [data-enq-lib-fb="photo"]');
            const fid = (await perso(ID.inv)).fb.find(x => x.type === 'photo').id;
            await p.click(`[data-enq-ep-attach="${fid}"]`); await p.waitForSelector(`dialog.enq-ep-dlg[open] [data-enq-ep-pick="${c.id}"]`);
            await act(`dialog.enq-ep-dlg [data-enq-ep-pick="${c.id}"]`);
            await p.waitForFunction(i => /Photo de noce MAZAUD/.test(document.querySelector(`[data-enq-fb="${i}"]`)?.textContent || ''), fid, {timeout: 15000});
            assert.match(await p.$eval(`[data-enq-fb="${fid}"]`, x => x.textContent), /manches gigot/);
            const links = (await api('ep', {op: 'get', id: c.id})).inquiry.links;
            assert.ok(links.some(l => l.kind === 'investigation' && l.ref_id === ID.inv), 'vu du côté de l’enquête photo');
            await done(); await boot(); await openInv(ID.inv);
            await p.waitForFunction(i => /Photo de noce MAZAUD/.test(document.querySelector(`[data-enq-fb="${i}"]`)?.textContent || ''), fid, {timeout: 15000});
            await p.click(`[data-enq-fb="${fid}"] .enq-ep-acts [data-enq-ep-open]`); await p.waitForSelector('dialog.ep-dlg[open]', {timeout: 15000});
            const side = await p.evaluate(() => window.LCNDA_EXT.enquetePhoto.current?.linksHtml?.() || '');
            assert.match(side, /Liée à l’enquête « Les parents de Pierre MAZAUD »/); assert.match(side, /data-ep-attach-inv/, '« Attacher à une enquête… »');
            await closeDialogs(); await openInv(ID.inv);
            await p.waitForSelector(`[data-enq-ep-detach="${fid}"]`, {timeout: 15000});
            await act(`[data-enq-ep-detach="${fid}"]`);
            assert.ok(!(await api('ep', {op: 'get', id: c.id})).inquiry.links.some(l => l.kind === 'investigation'), 'détachée');
            await toastUndo('détachée');
            assert.ok((await api('ep', {op: 'get', id: c.id})).inquiry.links.some(l => l.kind === 'investigation' && l.ref_id === ID.inv), '↶ rattachée');
            assert.strictEqual(Number((await perso(ID.inv)).fb.find(x => x.id === fid).inquiry), c.id);
            const html = await p.evaluate(async i => (await window.LCNDA_PARTS.enqReportHtml(i)).html, ID.inv);
            assert.match(html, /manches gigot/, 'le résumé s’imprime');
            await p.evaluate(() => document.body.classList.add('is-kiosk')); await openInv(ID.inv);
            await p.waitForFunction(i => /Photo de noce/.test(document.querySelector(`[data-enq-fb="${i}"]`)?.textContent || ''), fid, {timeout: 15000});
            assert.strictEqual(await p.$(`[data-enq-ep-detach]`), null, 'consultation : lecture seule');
            await p.evaluate(() => { document.body.classList.remove('is-kiosk'); window.LCNDA_APP.renderSidebar(); });
        });

        /* ═════════ 🧩 page rangée : Diagrammes / Tableaux à part, en-tête rangé, sections dans les sections ═════════ */
        await t('📊 Diagrammes et 🧩 Tableaux : des blocs à part de « Pièces » (ranger, cadre, section) ; une section dans une section ; le cadre des blocs d’une section', async () => {
            await closeDialogs(); await openInv(ID.inv);
            await p.waitForSelector('[data-enq-blk="diagrams"] [data-dg-host][data-dg-filled] [data-dg-hostadd]', {timeout: 15000});
            await p.waitForSelector('[data-enq-blk="boards"] [data-board-host][data-bd-filled] .h-bd-host', {timeout: 15000});
            assert.strictEqual(await p.$('[data-enq-blk="pieces"] .h-dg-host, [data-enq-blk="pieces"] .h-bd-host'), null, 'plus rien dans « Pièces »');
            assert.strictEqual(await p.$$eval('.investigation-detail .h-dg-host', l => l.length), 1, 'un seul bloc de diagrammes');
            assert.strictEqual(await p.$$eval('.investigation-detail .h-bd-host', l => l.length), 1, 'un seul bloc de tableaux');
            await organise();
            // l'en-tête rangé : ⠿, la largeur, 🖌, ⋯ (rien d'autre)
            const hd = await p.$eval('[data-enq-blk="diagrams"] .enq-blk-edit', el => [...el.children].map(c => c.dataset.enqWmenu ? 'w' : c.dataset.enqCadre ? 'c' : c.dataset.enqBmenu ? 'm' : c.classList.contains('enq-grip') ? 'g' : '?'));
            assert.deepStrictEqual(hd, ['g', 'w', 'c', 'm']);
            assert.match(await p.textContent('[data-enq-wmenu="diagrams"]'), /^1 ▾$/);
            // le menu de largeur au clavier : Entrée l'ouvre, ↓ descend, Échap le ferme et rend la main au bouton
            const focusedLabel = () => p.evaluate(() => (document.activeElement?.closest('.ui-actmenu') ? document.activeElement.querySelector('b')?.textContent : null));
            await p.focus('[data-enq-wmenu="diagrams"]'); await p.keyboard.press('Enter'); await appMenu();
            assert.strictEqual(await focusedLabel(), '1', 'le menu de l’app, la première largeur sous le doigt');
            await p.keyboard.press('ArrowDown'); assert.strictEqual(await focusedLabel(), '1/2');
            await p.keyboard.press('Escape'); await sleep(200); assert.ok(!(await p.evaluate(() => [...document.querySelectorAll('.ui-actmenu')].some(m => m.getBoundingClientRect().width))), 'Échap ferme le menu');
            await p.focus('[data-enq-wmenu="diagrams"]');
            await act(async () => { await p.keyboard.press('Enter'); await appMenu(); await p.keyboard.press('ArrowDown'); await p.keyboard.press('Enter'); });
            assert.strictEqual((await perso(ID.inv)).layout.widths.diagrams, '6', 'largeur choisie au clavier');
            // ⋯ : plus haut (avant « Pièces »)
            const ord = async () => (await perso(ID.inv)).layout.order;
            await tool('diagrams', '[data-enq-bup="diagrams"]');
            let o = await ord(); assert.ok(o.indexOf('diagrams') < o.indexOf('pieces'), 'Diagrammes au-dessus de Pièces');
            await tool('diagrams', '[data-enq-bdown="diagrams"]');
            o = await ord(); assert.ok(o.indexOf('diagrams') > o.indexOf('pieces'));
            // 🖌 son propre cadre
            const num = async (k, v) => { await p.fill(`.cadre-pop [data-cadre-num="${k}"]`, String(v)); await p.$eval(`.cadre-pop [data-cadre-num="${k}"]`, el => el.dispatchEvent(new Event('change', {bubbles: true}))); };
            const closeCad = () => act(async () => { await p.click('.cadre-pop .cadre-foot [data-cadre-close]'); await p.waitForSelector('.cadre-pop', {state: 'detached'}); });
            await p.click('[data-enq-cadre="diagrams"]'); await p.waitForSelector('.cadre-pop'); await num('bw', 3); await closeCad();
            assert.strictEqual((await perso(ID.inv)).cadres.diagrams.bw, 3);
            // deux sections ; la seconde dans la première (un niveau)
            const newSec = async title => { await p.click('.enq-orgbar [data-enq-gnew]'); await p.waitForSelector('dialog.enq-grp-dlg[open]'); await p.fill('dialog.enq-grp-dlg [name=title]', title); await act('dialog.enq-grp-dlg [data-ok]'); return (await perso(ID.inv)).groups.find(g => g.title === title).id; };
            const g1 = await newSec('Résultats MAZAUD'), g2 = await newSec('Images LACOMBE');
            const pickIn = async (key, title) => { await tool(key, `[data-enq-bmove="${key}"]`, false); const f = t => [...document.querySelectorAll('.ui-actmenu button, [role=menu] button')].find(b => b.offsetParent && b.textContent.includes(t) && !b.closest('.enq-pop')); await p.waitForFunction(f, title); await act(() => p.evaluate(([fs, t]) => eval(fs)(t).click(), [`(${f})`, title])); };
            await pickIn('diagrams', 'Résultats MAZAUD');
            assert.ok(await p.$(`[data-enq-blk="${g1}"] > .enq-gbody > [data-enq-blk="diagrams"]`), 'Diagrammes dans la section');
            await pickIn('boards', 'Images LACOMBE');
            await pickIn(g2, 'Résultats MAZAUD');
            assert.ok(await p.$(`[data-enq-blk="${g1}"] > .enq-gbody > [data-enq-blk="${g2}"] > .enq-gbody > [data-enq-blk="boards"]`), 'une section dans une section, avec son bloc');
            // une section qui en contient une ne peut pas aller dans une autre (un seul niveau)
            await p.click(`[data-enq-bmenu="${g1}"]`); await appMenu(); assert.ok(!/Mettre dans la section/.test(await p.evaluate(() => [...document.querySelectorAll('.ui-actmenu')].filter(m => m.getBoundingClientRect().width).pop().textContent))); await p.keyboard.press('Escape'); await sleep(200);
            // 🖌 le cadre de tous les blocs de la section : sous le cadre propre de chaque bloc
            await tool(g1, `[data-enq-gcadre="${g1}"]`, false); await p.waitForSelector('.cadre-pop'); await num('bw', 6); await closeCad();
            assert.strictEqual((await perso(ID.inv)).cadres['in:' + g1].bw, 6);
            const bw = k => p.$eval(`[data-enq-blk="${k}"]`, el => getComputedStyle(el).borderTopWidth);
            assert.strictEqual(await bw('diagrams'), '3px', 'le sien gagne'); assert.strictEqual(await bw('boards'), '6px', 'celui de la section (dans la sous-section)');
            await toastUndo('Cadre des blocs'); assert.ok(!(await perso(ID.inv)).cadres['in:' + g1], '↶');
            // rechargement : tout est gardé
            await done(); await boot(); await openInv(ID.inv);
            assert.ok(await p.$(`[data-enq-blk="${g1}"] > .enq-gbody > [data-enq-blk="${g2}"] > .enq-gbody > [data-enq-blk="boards"] [data-board-host]`));
            assert.strictEqual(await bw('diagrams'), '3px');
            // l'impression : la section, sa sous-section, puis leurs blocs
            const html = await p.evaluate(async i => (await window.LCNDA_PARTS.enqReportHtml(i)).html, ID.inv);
            assert.ok(html.indexOf('Résultats MAZAUD') < html.indexOf('Images LACOMBE'));
            if (process.env.ENQ_SHOTS) {
                for (const [w, dark] of [[1440, false], [390, false], [390, true]]) {
                    await p.setViewportSize({width: w, height: 900}); await p.evaluate(d => { document.documentElement.dataset.theme = d ? 'dark' : 'light'; }, dark);
                    await openInv(ID.inv); await organise(); await sleep(1500); await p.evaluate(() => window.scrollTo(0, 0));
                    await p.screenshot({path: `${process.env.ENQ_SHOTS}/apres-${w}${dark ? '-sombre' : ''}.png`, fullPage: true});
                    await p.click('[data-enq-bmenu="journal"]'); await appMenu(); await sleep(200);
                    await p.screenshot({path: `${process.env.ENQ_SHOTS}/apres-${w}${dark ? '-sombre' : ''}-menu.png`}); await p.keyboard.press('Escape'); await done();
                }
                await p.evaluate(() => { document.documentElement.dataset.theme = 'light'; }); await p.setViewportSize({width: 1440, height: 900});
            }
            // remettre comme avant pour la suite (les blocs hors des sections)
            await organise(); await tool(g1, `[data-enq-gdel="${g1}"]`); await tool(g2, `[data-enq-gdel="${g2}"]`); await done();
            assert.ok(await p.$('[data-enq-grid] > [data-enq-blk="diagrams"]'));
        });
        await t('🧳 une page enregistrée avant : Diagrammes et Tableaux apparaissent juste après « Pièces », même largeur', async () => {
            await post('enquetes_plus', {op: 'perso_save', investigation_id: ID.inv2, perso: {layout: {order: ['question', 'pieces', 'known', 'journal'], hidden: [], widths: {pieces: '6'}, folded: []}}});
            await openInv(ID.inv2);
            const b = await p.$$eval('.investigation-detail [data-enq-grid] > .enq-blk', l => l.filter(x => !x.hidden).map(x => x.dataset.enqBlk));
            assert.deepStrictEqual(b.slice(0, 5), ['question', 'pieces', 'diagrams', 'boards', 'known'], JSON.stringify(b));
            assert.ok(await p.$eval('[data-enq-blk="diagrams"]', x => x.classList.contains('enq-w-6')));
            assert.ok(await p.$eval('[data-enq-blk="boards"]', x => x.classList.contains('enq-w-6')));
            await post('enquetes_plus', {op: 'perso_save', investigation_id: ID.inv2, perso: {layout: {order: ['pieces'], hidden: ['pieces'], widths: {}, folded: []}}});
            await openInv(ID.inv2);
            assert.ok(await p.$eval('[data-enq-blk="diagrams"]', x => x.hidden), 'caché comme son ancien bloc');
        });
        await t('⋯ menu : cacher (↶), plier, mettre dans une section ; le ⋯ de la barre « Organiser » ; à 390 px le menu tient dans l’écran', async () => {
            await openInv(ID.inv); await organise();
            await tool('documents', '[data-enq-bhide="documents"]');
            assert.ok((await perso(ID.inv)).layout.hidden.includes('documents'));
            await toastUndo('caché'); assert.ok(!((await perso(ID.inv)).layout?.hidden || []).includes('documents'));
            await tool('known', '[data-enq-bfold="known"]'); assert.ok((await perso(ID.inv)).layout.folded.includes('known'));
            await tool('known', '[data-enq-bfold="known"]'); assert.ok(!(await perso(ID.inv)).layout.folded.includes('known'));
            await p.click('.enq-orgbar [data-enq-orgmore]'); await appMenu();
            const more = await p.evaluate(() => [...[...document.querySelectorAll('.ui-actmenu')].filter(m => m.getBoundingClientRect().width).pop().querySelectorAll('.ui-actmenu-i b')].map(b => b.textContent));
            assert.deepStrictEqual(more, ['Boutons du haut', 'Apparence', 'États des pistes', 'Champs des pistes', 'Blocs du rapport', 'Par défaut pour les nouvelles', 'Enregistrer comme modèle', 'Masquer les blocs que je n’ai pas ajoutés', 'Revenir à la disposition de départ', 'Comme au départ', 'Cadre…']); // « Cadre… » : ajouté à tous les ⋯ par heritage-cadres-pages.js ; 🙈 et ↺ disposition : ajoutés le 10-12 (371509d, test-enquete-blocs-caches)
            await p.keyboard.press('Escape');
            for (const dark of [false, true]) {
                await p.setViewportSize({width: 390, height: 860}); await p.evaluate(d => { document.documentElement.dataset.theme = d ? 'dark' : 'light'; }, dark);
                await openInv(ID.inv); await organise();
                for (const k of ['question', 'documents', 'journal']) {
                    await p.click(`[data-enq-bmenu="${k}"]`); await appMenu(); await sleep(150);
                    const r = await p.evaluate(() => { const b = [...document.querySelectorAll('.ui-actmenu')].filter(m => m.getBoundingClientRect().width).pop().getBoundingClientRect(); return [b.left, b.right, innerWidth]; });
                    assert.ok(r[0] >= 0 && r[1] <= r[2] + 1, `${k} ${JSON.stringify(r)}`);
                    await p.keyboard.press('Escape');
                }
                await p.click('.enq-orgbar [data-enq-orgmore]'); await appMenu(); await sleep(150);
                const r = await p.evaluate(() => { const b = [...document.querySelectorAll('.ui-actmenu')].filter(m => m.getBoundingClientRect().width).pop().getBoundingClientRect(); return [b.left, b.right, innerWidth]; }); assert.ok(r[0] >= 0 && r[1] <= r[2] + 1, 'Plus ' + JSON.stringify(r));
                await p.keyboard.press('Escape'); await done();
            }
            await p.evaluate(() => { document.documentElement.dataset.theme = 'light'; }); await p.setViewportSize({width: 1440, height: 900});
        });

        /* ═════════ 🏷 cotes : fiche, reconnue partout, 🧺 📎, liste « 🏷 Cotes » ═════════ */
        await t('🏷 cotes : 🧺 et 📎 dans le menu ; fiche d’une cote inconnue → en vert avec son nom, toutes écritures ; ↶ ; consultation ; 390 px sombre', async () => {
            await closeDialogs();
            await post('enquetes_plus', {op: 'set_text', investigation_id: ID.inv, field: 'question', value: 'Qui est sa mère ? Voir GR 1 K 205, aussi noté gr1k205, et 3 E 123.'});
            const items = (await api('investigation', {id: ID.inv})).items; const iid = items[0].id;
            await post('enquetes_plus', {op: 'item_fields', investigation_id: ID.inv, item_id: iid, fields: {cote: 'GR1K205'}, keep_st: 1});
            await openInv(ID.inv);
            const chip = '[data-enq-sum="question"] .enq-cote[data-enq-cote="GR 1 K 205"]';
            await p.waitForSelector(chip); assert.ok(!(await p.$eval(chip, b => b.classList.contains('is-found'))), 'pas encore dans la base');
            const menuTexts = () => p.evaluate(() => { const m = [...document.querySelectorAll('.ui-actmenu')].filter(x => x.getBoundingClientRect().width).pop(); return m ? m.textContent : ''; });
            const pickMenu = re => p.evaluate(r => { const m = [...document.querySelectorAll('.ui-actmenu')].filter(x => x.getBoundingClientRect().width).pop(); [...m.querySelectorAll('button')].find(b => new RegExp(r).test(b.textContent)).click(); }, re);
            await p.click(chip); await p.waitForFunction(() => [...document.querySelectorAll('.ui-actmenu')].some(m => m.getBoundingClientRect().width));
            let txt = await menuTexts();
            assert.match(txt, /pas encore dans ta base/i); assert.match(txt, /🧺/); assert.match(txt, /Mettre dans un panier/); assert.match(txt, /📎/); assert.match(txt, /Insérer \/ joindre/); assert.match(txt, /Fiche de la cote/); assert.match(txt, /En faire une piste/);
            await pickMenu('Fiche de la cote'); await p.waitForSelector('dialog.enq-cote-dlg[open]');
            assert.strictEqual(await p.inputValue('dialog.enq-cote-dlg [name=cote]'), 'GR 1 K 205');
            await p.fill('dialog.enq-cote-dlg [name=title]', 'Registre matricule MAZAUD');
            await p.fill('dialog.enq-cote-dlg [name=url]', 'https://example.org/matricules?id=14&utm_source=x');
            await p.fill('dialog.enq-cote-dlg [name=dates]', '1867–1921'); await p.selectOption('dialog.enq-cote-dlg [name=state]', 'ordered'); await p.selectOption('dialog.enq-cote-dlg [name=doc_type]', 'militaire');
            await act('dialog.enq-cote-dlg [data-ok]');
            const rec = (await api('enquetes_plus', {op: 'cote_get', cote: 'gr 1 k 205'})).record;
            assert.ok(rec && rec.title === 'Registre matricule MAZAUD'); assert.strictEqual(rec.url, 'https://example.org/matricules?id=14'); assert.strictEqual(rec.state, 'ordered');
            await p.waitForFunction(c => document.querySelector(c)?.classList.contains('is-found'), chip, {timeout: 10000});
            assert.strictEqual(await p.$eval(chip, b => b.dataset.name), 'Registre matricule MAZAUD', 'son nom à côté');
            await p.waitForFunction(() => document.querySelector('[data-enq-sum="question"] .enq-cote[data-enq-cote="gr1k205"]')?.classList.contains('is-found'), null, {timeout: 10000});
            assert.ok(await p.$eval(`.investigation-item[data-enq-piste="${iid}"] .enq-cote[data-enq-cote="GR1K205"]`, b => b.classList.contains('is-found')), 'le champ « cote » de la piste aussi');
            await p.click(chip); await p.waitForFunction(() => [...document.querySelectorAll('.ui-actmenu')].some(m => m.getBoundingClientRect().width));
            txt = await menuTexts();
            assert.match(txt, /Registre matricule MAZAUD/); assert.match(txt, /Ouvrir la fiche de la cote/); assert.match(txt, /Ouvrir son lien/); assert.match(txt, /🧺/); assert.match(txt, /📎/);
            await p.keyboard.press('Escape'); await sleep(200);
            await toastUndo('ajoutée à ta base');
            assert.strictEqual((await api('enquetes_plus', {op: 'cote_get', cote: 'GR 1 K 205'})).record, null, '↶ plus de fiche');
            await p.waitForFunction(c => !document.querySelector(c)?.classList.contains('is-found'), chip, {timeout: 10000});
            // de nouveau, pour la suite
            await post('enquetes_plus', {op: 'cote_save', cote: 'GR 1 K 205', title: 'Registre matricule MAZAUD', url: 'https://example.org/matricules?id=14'});
            // consultation : la fiche se lit, ni 🧺 ni 📎 ni ✎
            await p.evaluate(() => document.body.classList.add('is-kiosk')); await openInv(ID.inv);
            await p.waitForFunction(c => document.querySelector(c)?.classList.contains('is-found'), chip, {timeout: 10000});
            await p.click(chip); await p.waitForFunction(() => [...document.querySelectorAll('.ui-actmenu')].some(m => m.getBoundingClientRect().width));
            txt = await menuTexts(); assert.ok(!/🧺|📎|piste/.test(txt), txt);
            await pickMenu('Ouvrir la fiche'); await p.waitForSelector('dialog.enq-cote-dlg[open]');
            assert.strictEqual(await p.$('dialog.enq-cote-dlg [data-ok]'), null); assert.ok(await p.$eval('dialog.enq-cote-dlg fieldset', f => f.disabled));
            await closeDialogs(); await p.evaluate(() => { document.body.classList.remove('is-kiosk'); window.LCNDA_APP.renderSidebar(); });
            // 390 px, sombre : la fiche tient dans l'écran
            await p.setViewportSize({width: 390, height: 844}); await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
            await openInv(ID.inv); await p.waitForFunction(c => document.querySelector(c)?.classList.contains('is-found'), chip, {timeout: 10000});
            assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 2));
            await p.click(chip); await p.waitForFunction(() => [...document.querySelectorAll('.ui-actmenu')].some(m => m.getBoundingClientRect().width));
            await pickMenu('Ouvrir la fiche'); await p.waitForSelector('dialog.enq-cote-dlg[open]'); await sleep(300);
            const over = await p.evaluate(() => [...document.querySelectorAll('dialog.enq-cote-dlg *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > innerWidth + 1; }).slice(0, 3).map(e => e.className || e.tagName));
            assert.deepStrictEqual(over, []);
            const c = await p.$eval('dialog.enq-cote-dlg', d => [getComputedStyle(d).color, getComputedStyle(d).backgroundColor]); assert.notStrictEqual(c[0], c[1]);
            await closeDialogs(); await p.evaluate(() => { document.documentElement.dataset.theme = 'light'; }); await p.setViewportSize({width: 1440, height: 900});
        });
        await t('🏷 liste « Cotes » : fiches, sources, recueils et cotes des textes ; « sans fiche » ; clic → la fiche ; fusionner deux écritures + ↶', async () => {
            php(`if (function_exists('archive_services_schema')) archive_services_schema($pdo); $pdo->exec("INSERT INTO sources(title,text,archive_cote) VALUES('Recensement de Tulle 1866','','6 M 456')"); try { $pdo->exec("INSERT INTO recueils(title,reference) VALUES('Registre de LACOMBE','4 E 77')"); } catch (Throwable $e) {}`);
            await post('enquetes_plus', {op: 'set_text', investigation_id: ID.inv, field: 'documents', value: 'Le notaire : 3 E 124 (sans doute la même que 3 E 123)'});
            await p.evaluate(() => { const A = window.LCNDA_APP; A.state.listType = 'cotes'; A.setModule('listes'); });
            await p.waitForSelector('[data-ct-page] .ct-table', {timeout: 15000});
            const rows = () => p.$$eval('[data-ct-row]', l => l.map(r => r.dataset.ctRow));
            let r = await rows();
            for (const k of ['gr1k205', '6m456', '4e77', '3e123', '3e124']) assert.ok(r.includes(k), k + ' ' + JSON.stringify(r));
            assert.match(await p.textContent('[data-ct-row="3e123"]'), /non renseignée/);
            assert.match(await p.textContent('[data-ct-row="gr1k205"]'), /Registre matricule MAZAUD/);
            assert.match(await p.textContent('[data-ct-row="gr1k205"]'), /🕵️ 1/, 'utilisée dans une enquête');
            await p.evaluate(() => document.querySelector('[data-ct-bar] > *').setFilter('nofiche', ['1']));
            await sleep(300); r = await rows(); assert.ok(!r.includes('gr1k205') && r.includes('3e123'), 'sans fiche ' + JSON.stringify(r));
            await p.evaluate(() => document.querySelector('[data-ct-bar] > *').setFilter('nofiche', []));
            await sleep(300);
            await p.click('[data-ct-row="gr1k205"] td:nth-child(2)'); await p.waitForSelector('dialog.enq-cote-dlg[open]');
            assert.strictEqual(await p.inputValue('dialog.enq-cote-dlg [name=title]'), 'Registre matricule MAZAUD'); await closeDialogs();
            // ⇄ 3 E 124 est la même cote que 3 E 123
            await p.click('[data-ct-more="3e124"]'); await p.waitForFunction(() => [...document.querySelectorAll('.ui-actmenu')].some(m => m.getBoundingClientRect().width));
            await p.evaluate(() => { const m = [...document.querySelectorAll('.ui-actmenu')].filter(x => x.getBoundingClientRect().width).pop(); [...m.querySelectorAll('button')].find(b => /Fusionner/.test(b.textContent)).click(); });
            await p.waitForFunction(() => [...document.querySelectorAll('.ui-actmenu button')].some(b => b.getBoundingClientRect().width && /3 E 123/.test(b.textContent)));
            await p.evaluate(() => { const b = [...document.querySelectorAll('.ui-actmenu button')].filter(x => x.getBoundingClientRect().width).find(x => /3 E 123/.test(x.textContent)); b.click(); });
            await p.waitForFunction(() => !document.querySelector('[data-ct-row="3e124"]') && document.querySelector('[data-ct-row="3e123"]'), null, {timeout: 10000});
            const rec = (await api('enquetes_plus', {op: 'cote_get', cote: '3E124'})).record;
            assert.ok(rec && rec.key === '3e123' && rec.aliases.includes('3e124'), JSON.stringify(rec));
            await p.waitForFunction(() => [...document.querySelectorAll('.ui-toast')].some(x => /même cote/.test(x.textContent) && x.querySelector('button')));
            await p.evaluate(() => [...document.querySelectorAll('.ui-toast')].reverse().find(x => /même cote/.test(x.textContent)).querySelector('button').click());
            await p.waitForFunction(() => document.querySelector('[data-ct-row="3e124"]'), null, {timeout: 10000});
            assert.strictEqual((await api('enquetes_plus', {op: 'cote_get', cote: '3 E 123'})).record, null, '↶ plus de fiche faite pour la fusion');
            // la source qui porte cette cote (écrite autrement) : reliée toute seule à la fiche
            const sv = await post('enquetes_plus', {op: 'cote_save', cote: '6M456', title: 'Recensement'});
            assert.ok(sv.record.source_id && /Recensement de Tulle/.test(sv.record.source), JSON.stringify(sv.record));
            await post('enquetes_plus', {op: 'cote_restore', id: sv.id, before: null});
            // 390 px sombre
            await p.setViewportSize({width: 390, height: 844}); await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
            await p.evaluate(() => { const A = window.LCNDA_APP; A.setModule('listes'); }); await p.waitForSelector('[data-ct-page] .ct-table');
            assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 2), 'pas de défilement horizontal');
            await p.evaluate(() => { document.documentElement.dataset.theme = 'light'; }); await p.setViewportSize({width: 1440, height: 900});
        });

        await t('🏷 partout : la fiche d’une source (sa cote, reconnue ou non ; « 🏷 Cote… » dans ⋯) et une transcription (cotes connues de son texte)', async () => {
            await closeDialogs();
            const ids = JSON.parse(php(`$pdo->exec("INSERT INTO sources(title,text,archive_cote) VALUES('Matricules de Tulle','','gr1k205')"); $a = (int) $pdo->lastInsertId();
                $pdo->exec("INSERT INTO sources(title,text,archive_cote) VALUES('Papiers DURAND','','Z 99 Q 7')"); $b = (int) $pdo->lastInsertId();
                act_transcriptions_ensure($pdo); $pdo->exec("INSERT INTO act_transcriptions(title,kind,body,source) VALUES('Conseil de révision LACOMBE','militaire','Voir le registre GR 1 K 205, folio 3, et le 3 E 999 du notaire.','')"); $c = (int) $pdo->lastInsertId();
                echo json_encode([$a, $b, $c]);`));
            const openSrc = async id => { if (await p.$('.lp-source [data-lp-back]')) { await p.click('.lp-source [data-lp-back]'); await sleep(400); } await p.evaluate(() => { const A = window.LCNDA_APP; A.state.listType = 'sources_list'; A.setModule('listes'); }); await p.waitForSelector(`[data-lp-src-open="${id}"]`, {timeout: 15000}); await p.click(`[data-lp-src-open="${id}"]`); await p.waitForSelector('.lp-source [name="archive_cote"]'); };
            // une source dont la cote a sa fiche (écrite autrement) : la puce verte avec le nom de la fiche
            await openSrc(ids[0]);
            await p.waitForSelector('.lp-source .lc-cote-field .enq-cote.is-found', {timeout: 10000});
            assert.strictEqual(await p.$eval('.lp-source .lc-cote-field .enq-cote', b => b.dataset.name), 'Registre matricule MAZAUD');
            await p.click('.lp-source .lc-cote-field .enq-cote'); await appMenu();
            let txt = await p.evaluate(() => [...document.querySelectorAll('.ui-actmenu')].filter(m => m.getBoundingClientRect().width).pop().textContent);
            assert.match(txt, /Registre matricule MAZAUD/); assert.match(txt, /🧺/); assert.match(txt, /📎/); await p.keyboard.press('Escape'); await sleep(200);
            // une source dont la cote n'a pas de fiche : reconnue par sa source ; « Fiche de la cote… » pour en faire une ; « 🏷 Cote… » dans le ⋯
            await openSrc(ids[1]);
            await p.waitForSelector('.lp-source .lc-cote-field .enq-cote[data-enq-cote="Z 99 Q 7"]', {timeout: 10000});
            await p.waitForFunction(() => document.querySelector('.lp-source .lc-cote-field .enq-cote')?.dataset.name === 'Papiers DURAND', null, {timeout: 10000});
            await p.click('.lp-source .lc-cote-field .enq-cote'); await appMenu();
            txt = await p.evaluate(() => [...document.querySelectorAll('.ui-actmenu')].filter(m => m.getBoundingClientRect().width).pop().textContent);
            assert.match(txt, /Fiche de la cote…/); assert.match(txt, /Ouvrir la source « Papiers DURAND »/); await p.keyboard.press('Escape'); await sleep(200);
            await p.waitForSelector('.lp-source [data-lc-cote-open]', {state: 'attached', timeout: 10000});
            if (await p.isVisible('.lp-source [data-lc-cote-open]')) await p.click('.lp-source [data-lc-cote-open]'); else { await p.click('.lp-source details.ui-ph-more > summary'); await appMenu(); await pickApp(/Cote…/); }
            await p.waitForSelector('dialog.enq-cote-dlg[open]'); assert.strictEqual(await p.inputValue('dialog.enq-cote-dlg [name=cote]'), 'Z 99 Q 7');
            await p.fill('dialog.enq-cote-dlg [name=title]', 'Papiers de la famille DURAND'); await p.click('dialog.enq-cote-dlg [data-ok]');
            await p.waitForFunction(() => document.querySelector('.lp-source .lc-cote-field .enq-cote')?.dataset.name === 'Papiers de la famille DURAND', null, {timeout: 10000});
            assert.strictEqual((await api('enquetes_plus', {op: 'cote_get', cote: 'z99q7'})).record.source_id, ids[1], 'la fiche est reliée à la source');
            // une transcription : la bande des cotes connues (pas « 3 E 999 », inconnue, dans un texte libre)
            await p.evaluate(id => window.LCNDA_EXT.openActTranscriber({id, onSaved: () => {}, onClose: () => {}}), ids[2]);
            await p.waitForSelector('dialog.h-tx-dlg[open] .lc-cote-strip .enq-cote.is-found', {timeout: 15000});
            const strip = await p.$$eval('dialog.h-tx-dlg[open] .lc-cote-strip .enq-cote', l => l.map(b => [b.dataset.enqCote, b.dataset.name]));
            assert.deepStrictEqual(strip, [['GR 1 K 205', 'Registre matricule MAZAUD']]);
            await closeDialogs();
        });

        /* ═════════ 🖌 cadres (heritage-cadres.js) ═════════ */
        await t('🖌 cadres : un bloc et une section (« Cadre autour : oui »), gardés au rechargement, ↶, imprimés ; une valeur piégée refusée', async () => {
            await closeDialogs(); await openInv(ID.inv); await organise();
            const num = async (k, v) => { await p.fill(`.cadre-pop [data-cadre-num="${k}"]`, String(v)); await p.$eval(`.cadre-pop [data-cadre-num="${k}"]`, el => el.dispatchEvent(new Event('change', {bubbles: true}))); };
            const closePop = () => act(async () => { await p.click('.cadre-pop .cadre-foot [data-cadre-close]'); await p.waitForSelector('.cadre-pop', {state: 'detached'}); });
            // un bloc
            await p.click('[data-enq-cadre="question"]'); await p.waitForSelector('.cadre-pop');
            await num('bw', 5); await p.click('.cadre-pop [data-cadre-set="bc"][data-v="rouge"]'); await num('br', 12);
            await closePop();
            assert.deepStrictEqual((await perso(ID.inv)).cadres.question, {bw: 5, bc: 'rouge', br: 12});
            const q = await p.$eval('[data-enq-blk="question"] .enq-sum', el => [el.className, getComputedStyle(el).borderTopWidth, getComputedStyle(el).borderTopLeftRadius]);
            assert.match(q[0], /has-cadre-bw/); assert.strictEqual(q[1], '5px'); assert.strictEqual(q[2], '12px');
            // une section : « Cadre autour : oui », puis son 🖌
            let pp = await perso(ID.inv); let gid = pp.groups?.[0]?.id;
            if (!gid) { await p.click('.enq-orgbar [data-enq-gnew]'); await p.waitForSelector('dialog.enq-grp-dlg[open]'); await p.fill('dialog.enq-grp-dlg [name=title]', 'Aux archives'); await act('dialog.enq-grp-dlg [data-ok]'); gid = (await perso(ID.inv)).groups[0].id; }
            await tool(gid, `[data-enq-gframe="${gid}"]`);
            assert.ok(await p.$(`[data-enq-blk="${gid}"].cadre-box > .enq-blk-head.cadre-head`), 'section encadrée');
            await p.click(`[data-enq-cadre="${gid}"]`); await p.waitForSelector('.cadre-pop');
            await num('bw', 4); await p.click('.cadre-pop [data-cadre-set="bc"][data-v="vert"]');
            await closePop();
            assert.deepStrictEqual((await perso(ID.inv)).cadres[gid], {bw: 4, bc: 'vert'});
            assert.strictEqual(await p.$eval(`[data-enq-blk="${gid}"]`, el => getComputedStyle(el).borderTopWidth), '4px');
            // rechargement
            await done(); await boot(); await openInv(ID.inv);
            assert.strictEqual(await p.$eval('[data-enq-blk="question"] .enq-sum', el => getComputedStyle(el).borderTopWidth), '5px', 'gardé');
            assert.ok(await p.$(`[data-enq-blk="${gid}"].cadre-box.has-cadre-bw`));
            // ↶ (le dernier : la section)
            await organise(); await p.click(`[data-enq-cadre="${gid}"]`); await p.waitForSelector('.cadre-pop'); await num('bw', 7); await closePop();
            assert.strictEqual((await perso(ID.inv)).cadres[gid].bw, 7);
            await toastUndo('Cadre de');
            assert.strictEqual((await perso(ID.inv)).cadres[gid].bw, 4, '↶ le cadre d’avant');
            // l'impression : en CSS simple
            const html = await p.evaluate(async i => (await window.LCNDA_PARTS.enqReportHtml(i)).html, ID.inv);
            assert.match(html, /class="enq-rpt-cadre" style="border:5px solid #d0182f;border-radius:12px/);
            // consultation : le cadre sans les outils
            await done(); await p.evaluate(() => document.body.classList.add('is-kiosk')); await openInv(ID.inv);
            assert.strictEqual(await p.$eval('[data-enq-blk="question"] .enq-sum', el => getComputedStyle(el).borderTopWidth), '5px');
            assert.strictEqual(await p.$('.investigation-detail [data-enq-cadre], .investigation-detail [data-enq-cadreall], .investigation-detail [data-enq-gframe]'), null);
            await p.evaluate(() => { document.body.classList.remove('is-kiosk'); window.LCNDA_APP.renderSidebar(); });
            // une valeur piégée : refusée par le serveur
            pp = await perso(ID.inv);
            const evil = {...pp, cadres: {...pp.cadres, question: {bw: 99, bc: 'red;background:url(https://example.org/x)', br: '5px', bs: 'solid', shadow: 'yes'}, 'x"><img src=x>': {bw: 2}, links: {bw: '3;color:red', bc: 'expression(alert(1))'}}};
            const r = await post('enquetes_plus', {op: 'perso_save', investigation_id: ID.inv, perso: evil});
            assert.deepStrictEqual(r.perso.cadres.question, {bs: 'solid'}); assert.ok(!r.perso.cadres.links); assert.ok(!Object.keys(r.perso.cadres).some(k => /["<>]/.test(k)));
            assert.ok(!JSON.stringify(r.perso.cadres).includes('url('));
            await post('enquetes_plus', {op: 'perso_save', investigation_id: ID.inv, perso: pp});
        });

        /* ═════════ 🟦 un seul cadre, le même pour tous les blocs ═════════ */
        await t('🟦 un seul cadre pour toutes les familles de blocs (trait, coins carrés, ombre, marge, en-tête pleine largeur) ; compacte / aérée ; « Sans cadre » sur demande ; 390 px clair et sombre', async () => {
            const pp0 = await perso(ID.inv);
            try {
            // le cadre propre d'un bloc (🖌, sur demande) est mis de côté : on regarde le cadre commun
            await post('enquetes_plus', {op: 'perso_save', investigation_id: ID.inv, perso: {...pp0, cadres: {}, look: {...(pp0.look || {}), density: '', frame: ''}, custom: [...(pp0.custom || []), {id: 'c_cadretab', kind: 'table', title: 'Tableau', icon: '📋', cols: [{id: 'k1', n: 'Nom', t: 'text'}], rows: []}, {id: 'c_cadrekb', kind: 'kanban', title: 'Kanban', icon: '🧷', cols: [{id: 'k1', n: 'À faire'}], cards: []}]}});
            const measure = () => p.evaluate(() => {
                const grid = document.querySelector('.investigation-detail [data-enq-grid]');
                const blocks = [...grid.querySelectorAll('.enq-blk:not(.enq-group)')].filter(b => !b.hidden && b.getBoundingClientRect().width && !b.classList.contains('is-divider') && !b.querySelector(':scope > .enq-xb > .h-fi-divider, .enq-fb.is-divider'));
                return blocks.filter(b => !b.classList.contains('is-divider')).map(b => {
                    const own = [b, ...b.querySelectorAll('.enq-frame')].filter(x => x.classList.contains('enq-frame') && x.closest('.enq-blk') === b), f = own[0];
                    if (!f) return {key: b.dataset.enqBlk, n: 0};
                    const s = getComputedStyle(f), h = f.querySelector(':scope > .enq-blk-head'), fr = f.getBoundingClientRect(), hr = h?.getBoundingClientRect();
                    return {key: b.dataset.enqBlk, n: own.length, bw: s.borderTopWidth, bs: s.borderTopStyle, bc: s.borderTopColor, r: s.borderTopLeftRadius, sh: s.boxShadow, pl: s.paddingLeft, pr: s.paddingRight,
                        head: !!h, full: hr ? Math.abs(hr.width - (fr.width - parseFloat(s.borderLeftWidth) - parseFloat(s.borderRightWidth))) <= 2 : false, nested: [...f.querySelectorAll('.cadre-box, .investigation-summary.card, .card')].filter(x => x.closest('.enq-blk') === b && getComputedStyle(x).borderTopStyle !== 'none' && parseFloat(getComputedStyle(x).borderTopWidth) >= 2 && getComputedStyle(x).boxShadow !== 'none').length};
                });
            });
            await openInv(ID.inv); await sleep(600);
            let m = await measure();
            assert.ok(m.length >= 8, `des blocs de toutes les familles : ${m.length}`);
            for (const k of ['question', 'conclusion', 'c_cadretab', 'c_cadrekb', 'documents', 'journal']) assert.ok(m.some(x => x.key === k), `${k} est sur la page`);
            const bad = m.filter(x => x.n !== 1 || !x.head || !x.full || x.r !== '0px' || x.sh === 'none' || parseFloat(x.bw) < 1 || x.bs === 'none' || x.nested);
            assert.deepStrictEqual(bad, [], 'un cadre par bloc, le même');
            const one = (list, f) => new Set(list.filter(x => !/cadre/.test(x.key)).map(f)).size;
            assert.strictEqual(one(m, x => x.pl), 1, 'même marge partout : ' + JSON.stringify([...new Set(m.map(x => x.pl))]));
            assert.strictEqual(one(m, x => x.sh), 1, 'la même ombre partout');
            assert.strictEqual(one(m, x => x.bw + x.bc), 1, 'le même trait partout');
            const base = parseFloat(m[0].pl);
            for (const [density, cmp] of [['compact', (a, b) => a < b], ['airy', (a, b) => a > b]]) {
                await post('enquetes_plus', {op: 'perso_save', investigation_id: ID.inv, perso: {...(await perso(ID.inv)), look: {...((await perso(ID.inv)).look || {}), density}}});
                await openInv(ID.inv); await sleep(500); m = await measure();
                assert.strictEqual(new Set(m.map(x => x.pl)).size, 1, `${density} : la même marge partout`); assert.ok(cmp(parseFloat(m[0].pl), base), `${density} : ${m[0].pl} / ${base}px`);
                assert.deepStrictEqual(m.filter(x => x.n !== 1 || x.sh === 'none'), [], `${density} : le cadre reste`);
            }
            await post('enquetes_plus', {op: 'perso_save', investigation_id: ID.inv, perso: {...(await perso(ID.inv)), look: {...((await perso(ID.inv)).look || {}), density: '', frame: 'none'}}});
            await openInv(ID.inv); await sleep(500); m = await measure();
            assert.ok(m.every(x => x.sh === 'none'), '« Sans cadre » : pas d’ombre'); assert.ok(m.every(x => /rgba\(0, 0, 0, 0\)|transparent/.test(x.bc)), '« Sans cadre » : trait invisible');
            await post('enquetes_plus', {op: 'perso_save', investigation_id: ID.inv, perso: {...(await perso(ID.inv)), look: {...((await perso(ID.inv)).look || {}), frame: ''}}});
            for (const dark of [false, true]) {
                await p.setViewportSize({width: 390, height: 860});
                await p.evaluate(d => { document.documentElement.dataset.theme = d ? 'dark' : 'light'; }, dark);
                await openInv(ID.inv); await sleep(600); m = await measure();
                assert.deepStrictEqual(m.filter(x => x.n !== 1 || !x.full || x.sh === 'none'), [], `390 px ${dark ? 'sombre' : 'clair'} : le même cadre`);
                assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 2), 'pas de défilement horizontal');
            }
            } finally {
                await post('enquetes_plus', {op: 'perso_save', investigation_id: ID.inv, perso: pp0});
                await p.evaluate(() => { document.documentElement.dataset.theme = 'light'; }); await p.setViewportSize({width: 1440, height: 900});
            }
        });

        /* ═════════ ⭐ défaut, 390 px, sombre ═════════ */
        await t('⭐ par défaut : une nouvelle enquête garde les blocs en plus (sans leur contenu)', async () => {
            await closeDialogs(); await openInv(ID.inv); await organise(); await orgMore('[data-enq-asdefault]'); await sleep(500); await done();
            const d = await p.evaluate(k => JSON.parse(localStorage.getItem(k) || '{}'), 'genealogie-enquete-perso');
            assert.ok(!d.layout.hidden.includes('tree')); assert.ok(!d.bx, 'pas le contenu');
            assert.strictEqual(d.cadres?.question?.bw, 5, 'les cadres aussi');
            assert.ok(d.fb.every(b => b.type !== 'photo' || !b.inquiry));
            await p.evaluate(k => localStorage.removeItem(k), 'genealogie-enquete-perso');
        });
        await t('390 px et mode sombre : rien ne déborde, pas d’erreur', async () => {
            for (const [w, dark] of [[390, false], [390, true], [1440, true]]) {
                await p.setViewportSize({width: w, height: 860});
                await p.evaluate(d => { document.documentElement.dataset.theme = d ? 'dark' : 'light'; }, dark);
                await openInv(ID.inv); await organise(); await loaded('map'); await loaded('tree'); await sleep(400);
                const over = await p.evaluate(() => [...document.querySelectorAll('#workspace .investigation-detail *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > window.innerWidth + 2 && !e.closest('.data-table-wrap,svg,.ui-actmenu,.enq-map,iframe,details:not([open]) > :not(summary)'); }).slice(0, 5).map(e => e.className + ' ' + Math.round(e.getBoundingClientRect().right)));
                if (process.env.ENQ_SHOT) await p.screenshot({path: `${process.env.ENQ_SHOT}/b-${w}-${dark ? 'd' : 'l'}.png`, fullPage: true});
                assert.deepStrictEqual(over, [], `${w}px ${dark ? 'sombre' : 'clair'}`);
                assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 2), 'pas de défilement horizontal');
                if (dark) { const c = await p.$eval('.enq-blk.enq-more', x => [getComputedStyle(x).color, getComputedStyle(x).backgroundColor]); assert.notStrictEqual(c[0], c[1]); assert.notStrictEqual(c[1], 'rgb(255, 255, 255)'); }
                await done();
            }
            await p.evaluate(() => { document.documentElement.dataset.theme = 'light'; }); await p.setViewportSize({width: 1440, height: 900});
        });
        assert.deepStrictEqual(errs, [], 'erreurs JS : ' + errs.join(' | '));
    } catch (e) { fails++; console.log('✗ ' + (e.stack || e)); }
    finally { await browser.close(); proc.kill(); fs.rmSync(tmp, {recursive: true, force: true}); }
    console.log(fails ? `${fails} échec(s)` : 'tout est bon'); process.exit(fails ? 1 : 0);
})();
