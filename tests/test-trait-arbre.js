'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🖌 Design de l'arbre : le trait autour d'une personne peut prendre tous les traits des Cadres (maquette docs/design/trait-personne-arbre.html).
 *     node tests/test-trait-arbre.js        (TTA_SHOTS=dossier pour garder des captures)
 * 1. un design d'avant (sans border.trait) reste dessiné exactement pareil ; une valeur piégée est jetée ;
 * 2. Cases → « Le trait autour d'une personne » → « 🖌 Plus de traits… » ouvre le choix « Style du trait » des Cadres
 *    (Lignes, Motifs, Ornements, Mes traits, ✏️ Créer mon trait ; sans les classiques) ; un clic choisit, l'aperçu suit,
 *    la pastille dit le nom et la famille, « ↶ Annuler » (message) remet le trait d'avant ; Plein l'enlève ;
 * 3. « Mes traits » (un trait à moi) : choisi, dessiné ; « ✏️ Créer mon trait » ouvre l'éditeur qui existe déjà ;
 * 4. le vrai arbre : les cases ont le trait (border-image, de la couleur choisie) ; l'image PNG sait le dessiner ;
 * 5. trait à moi supprimé : un trait simple le remplace (aperçu et arbre), l'éditeur le dit ;
 * 6. ⤓ Envoyer en fichier emporte le trait à moi ; ⤒ Ouvrir un fichier l'ajoute à « Mes traits » ;
 * 7. 390 px sombre : rien ne déborde ; aucune erreur JavaScript, aucun dialogue du navigateur.
 * Familles fictives MAZAUD, LACOMBE, DURAND, VALOMBRE.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const {spawn, spawnSync} = require('node:child_process');
const {findPhp, devBundledPhp, phpRuntimeArgs} = require('../electron/php-server');

const appRoot = path.resolve(__dirname, '..');
const SHOTS = process.env.TTA_SHOTS || '';
let failed = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };

(async () => {
    const phpPath = findPhp([devBundledPhp()]);
    let pw = null;
    for (const m of ['playwright', '/opt/node22/lib/node_modules/playwright']) { try { pw = require(m); break; } catch (_) {} }
    if (!pw || !phpPath) { console.log('— Playwright ou PHP absent : essai sauté'); process.exit(0); }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-tta-'));
    const dir = path.join(tmp, 'a'); fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    const env = {...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1'};
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql'));
$ins = $p->prepare('INSERT INTO persons(first_name,last_name,gender) VALUES(?,?,?)');
$men = ['Pierre', 'Louis', 'Jean', 'Antoine']; $women = ['Marie', 'Rose', 'Anne', 'Odile']; $names = ['MAZAUD', 'LACOMBE', 'DURAND', 'VALOMBRE'];
for ($s = 1; $s <= 7; $s++) { $m = $s % 2 === 0; $ins->execute([$s === 1 ? 'Jeanne' : ($m ? $men[$s % 4] : $women[$s % 4]), $names[intdiv($s, 2) % 4], $s === 1 || !$m ? 'female' : 'male']); }
$fam = $p->prepare('INSERT INTO families(partner1_id,partner2_id) VALUES(?,?)');
$kid = $p->prepare('INSERT INTO family_children(family_id,child_id,position) VALUES(?,?,?)');
for ($s = 1; $s <= 3; $s++) { $fam->execute([2 * $s, 2 * $s + 1]); $kid->execute([(int) $p->lastInsertId(), $s, 0]); }
echo 'ok';`], {cwd: appRoot, encoding: 'utf8', env});
    if (r.status !== 0 || !/ok$/.test(r.stdout)) { console.error(r.stderr || r.stdout); process.exit(1); }
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pt = s.address().port; s.close(() => res(pt)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const browser = await pw.chromium.launch();
    const errors = [];
    const watch = p => { p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errors.push(m.text()); }); p.on('dialog', d => { if (d.type() === 'beforeunload') { d.accept(); return; } errors.push('dialogue : ' + d.message()); d.dismiss(); }); };
    const ready = async p => { await p.goto(base, {timeout: 120000}); await p.waitForFunction(() => window.LCNDA_APP?.undoLocalChange && window.LCNDA_EXT?.treeDesign && window.LCNDA_EXT?.cadres?.pickTrait && window.LCNDA_EXT?.cadresTraits && window.LCNDA_UI?.colorField, null, {timeout: 60000}); await p.waitForTimeout(300); };
    const open = async (p, tab = 'boxes') => { await p.evaluate(tab => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); window.LCNDA_EXT.treeDesign.openEditor({tab, name: 'Jeanne MAZAUD'}); }, tab); await p.waitForSelector('.td-editor[open] .td-preview .td-pv-canvas'); await p.waitForTimeout(150); };
    const setDesign = (p, fn) => p.evaluate(src => { const T = window.LCNDA_EXT.treeDesign, d = T.current(); (0, eval)(src)(d); localStorage.setItem('genealogie-tree-design', JSON.stringify(T.clean(d))); }, String(fn));
    const stored = p => p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-tree-design') || 'null'));
    const pvStyles = p => p.$$eval('.td-editor .td-preview .td-card', cs => cs.map(c => c.getAttribute('style') || ''));
    const graph = async p => {
        await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
        await p.evaluate(async () => { const A = window.LCNDA_APP; Object.assign(A.state, {graphTab: 'types', currentPersonId: 1, graphMode: 'ancestors', graphDepth: 3, graphZoom: 1}); if (A.state.module === 'graphiques') await window.LCNDA_PARTS.renderGraph(); else await A.setModule('graphiques'); });
        await p.waitForSelector('#workspace .tree[data-gp-kind] .tree-card', {timeout: 30000}); await p.waitForTimeout(400);
    };
    const treeLook = p => p.$$eval('#workspace .tree[data-gp-kind] .tree-card', cs => cs.map(c => ({cls: c.className, style: c.getAttribute('style') || '', bi: getComputedStyle(c).borderImageSource, bs: getComputedStyle(c).borderTopStyle})));
    const shot = async (p, name) => { if (!SHOTS) return; fs.mkdirSync(SHOTS, {recursive: true}); await p.screenshot({path: path.join(SHOTS, name + '.png')}); };
    const noError = () => assert.deepEqual(errors.splice(0), [], 'aucune erreur JavaScript');
    const undoToast = async (p, re) => {
        await p.waitForFunction(r => [...document.querySelectorAll('.ui-toast')].some(x => new RegExp(r).test(x.textContent) && x.querySelector('button')), re, {timeout: 10000});
        await p.evaluate(r => [...document.querySelectorAll('.ui-toast')].reverse().find(x => new RegExp(r).test(x.textContent) && x.querySelector('button')).querySelector('button').click(), re);
        await p.waitForTimeout(300);
    };
    const morePick = async (p, grp, key) => {
        await p.click('.td-editor [data-td-trait="more"]'); await p.waitForSelector('.cadre-pick');
        if (grp) { const on = await p.$eval(`.cadre-pick [data-cadre-grp="${grp}"]`, b => b.getAttribute('aria-expanded')); if (on !== 'true') await p.click(`.cadre-pick [data-cadre-grp="${grp}"]`); }
        if (key) { await p.click(`.cadre-pick [data-cadre-set][data-v="${key}"]`); await p.waitForSelector('.cadre-pick', {state: 'detached'}); await p.waitForTimeout(150); }
    };
    try {
        const ctx = await browser.newContext({viewport: {width: 1360, height: 950}, acceptDownloads: true});
        const p = await ctx.newPage(); watch(p); await ready(p);

        await t('1. un design d’avant reste pareil ; une valeur piégée est jetée', async () => {
            const o = await p.evaluate(() => {
                const T = window.LCNDA_EXT.treeDesign, old = {v: 2, border: {width: 3, style: 'dashed', color: '#5b3f26'}};
                const d = T.clean(old), html = T.previewHtml(d, 600);
                return {trait: d.border.trait, style: d.border.style, bi: /border-image/.test(html), dashed: /3px dashed #5b3f26/.test(html),
                    bad: [T.clean({border: {trait: 'ivy" onload="x'}}).border.trait, T.clean({border: {trait: 'url(x)'}}).border.trait, T.clean({border: {trait: 12}}).border.trait],
                    good: [T.clean({border: {trait: 'ivy'}}).border.trait, T.clean({border: {trait: 'perso:abc1'}}).border.trait]};
            });
            assert.equal(o.trait, ''); assert.equal(o.style, 'dashed'); assert.equal(o.bi, false, 'pas de border-image'); assert.ok(o.dashed, 'les tirets d’avant');
            assert.deepEqual(o.bad, ['', '', '']); assert.deepEqual(o.good, ['ivy', 'perso:abc1']);
            const g = await p.evaluate(() => window.LCNDA_EXT.treeDesign.previewHtml({border: {trait: 'nexistepas', style: 'dotted', width: 2}}, 600));
            assert.ok(!/border-image/.test(g) && /2px dotted/.test(g), 'trait inconnu : le style simple');
            noError();
        });

        await t('2. « 🖌 Plus de traits… » : le choix des Cadres, l’aperçu suit, la pastille, ↶ Annuler, Plein l’enlève', async () => {
            await setDesign(p, d => { d.border.width = 4; d.border.style = 'solid'; d.border.color = '#8a4b3a'; d.border.trait = ''; });
            await open(p, 'boxes');
            const row = await p.$eval('.td-editor .td-trait-row', r => ({btns: [...r.querySelectorAll('.td-seg button')].map(b => b.textContent.trim()), chip: !!r.querySelector('.td-trait-chip')}));
            assert.deepEqual(row.btns, ['Plein', 'Tirets', 'Pointillé', 'Double', 'Aucun', '🖌 Plus de traits…']); assert.equal(row.chip, false);
            await morePick(p, 'n', '');
            const pick = await p.$eval('.cadre-pick', el => ({grps: [...el.querySelectorAll('[data-cadre-grp]')].map(b => b.dataset.cadreGrp), classic: !!el.querySelector('[data-cadre-set][data-v="solid"], [data-cadre-set][data-v=""]'), make: !!el.querySelector('[data-cadre-trait="new"]'), n: el.querySelectorAll('[data-cadre-set]').length, title: el.querySelector('.cadre-pop-head b').textContent}));
            assert.deepEqual(pick.grps, ['l', 'm', 'n', 'mine']); assert.equal(pick.classic, false, 'pas les classiques (déjà dans la ligne)');
            assert.ok(pick.make, '✏️ Créer mon trait'); assert.ok(pick.n >= 40, 'tous les traits dessinés (' + pick.n + ')'); assert.match(pick.title, /trait autour/);
            await shot(p, 'choix');
            await p.click('.cadre-pick [data-cadre-set][data-v="ivy"]'); await p.waitForSelector('.cadre-pick', {state: 'detached'}); await p.waitForTimeout(150);
            assert.equal((await stored(p)).border.trait, 'ivy');
            const st = await pvStyles(p);
            assert.ok(st.length >= 7 && st.every(s => /border-image:url\('data:image\/svg\+xml/.test(s) && /%238a4b3a/.test(s)), 'les cases de l’aperçu ont le trait, de la couleur choisie');
            assert.ok(st.every(s => /border:4px solid/.test(s)), 'l’épaisseur choisie');
            const chip = await p.$eval('.td-editor .td-trait-chip', c => c.textContent.replace(/\s+/g, ' ').trim());
            assert.match(chip, /Lierre.*Ornements/);
            assert.equal(await p.$eval('.td-editor [data-td-trait="more"]', b => b.getAttribute('aria-pressed')), 'true');
            assert.equal(await p.$eval('.td-editor .td-trait-row [data-v="solid"]', b => b.getAttribute('aria-pressed')), 'false');
            assert.ok(await p.$('.td-editor .td-help >> text=/traits dessinés prennent la couleur/'), 'l’aide sur la couleur');
            await shot(p, 'choisi');
            await undoToast(p, 'Lierre');
            assert.equal((await stored(p)).border.trait, '', '↶ Annuler remet le trait d’avant');
            assert.ok((await pvStyles(p)).every(s => !/border-image/.test(s)));
            await morePick(p, 'm', 'pearls');
            assert.equal((await stored(p)).border.trait, 'pearls');
            await p.click('.td-editor .td-trait-row [data-seg="border.style"][data-v="dotted"]'); await p.waitForTimeout(150);
            const s2 = await stored(p); assert.equal(s2.border.trait, ''); assert.equal(s2.border.style, 'dotted');
            assert.ok((await pvStyles(p)).every(s => !/border-image/.test(s) && /4px dotted/.test(s)), 'Pointillé : comme avant');
            // « Aucun » puis un trait : il redevient visible (plein dessous)
            await p.click('.td-editor .td-trait-row [data-seg="border.style"][data-v="none"]'); await p.waitForTimeout(100);
            await morePick(p, 'l', 'zigzag');
            const s3 = await stored(p); assert.equal(s3.border.trait, 'zigzag'); assert.equal(s3.border.style, 'solid');
            // Échap ferme le choix sans rien changer
            await p.click('.td-editor [data-td-trait="chip"]'); await p.waitForSelector('.cadre-pick');
            await p.keyboard.press('Escape'); await p.waitForSelector('.cadre-pick', {state: 'detached'});
            assert.equal((await stored(p)).border.trait, 'zigzag');
            assert.ok(await p.$('.td-editor[open]'), 'Échap ne ferme que le choix');
            noError();
        });

        await t('3. « Mes traits » : un trait à moi choisi et dessiné ; ✏️ Créer mon trait ouvre l’éditeur qui existe', async () => {
            await p.evaluate(() => { const C = window.LCNDA_EXT.cadres; C.traits.write([{id: 'mazaud1', nom: 'Mon trait MAZAUD', svg: C.traits.tile('hearts'), tranche: 12}]); });
            await morePick(p, 'mine', '');
            assert.match(await p.$eval('.cadre-pick [data-cadre-grpbox="mine"]', b => b.textContent), /Mon trait MAZAUD/);
            await p.click('.cadre-pick [data-cadre-trait="new"]');
            await p.waitForSelector('.cadre-tr-dlg[open]', {timeout: 10000});
            await p.evaluate(() => window.LCNDA_EXT.cadresTraits.close()); await p.waitForTimeout(200);
            assert.ok(await p.$('.cadre-pick'), 'le choix reste ouvert après l’éditeur');
            await p.click('.cadre-pick [data-cadre-set][data-v="perso:mazaud1"]'); await p.waitForSelector('.cadre-pick', {state: 'detached'}); await p.waitForTimeout(150);
            assert.equal((await stored(p)).border.trait, 'perso:mazaud1');
            assert.match(await p.$eval('.td-editor .td-trait-chip', c => c.textContent), /Mon trait MAZAUD.*Mes traits/);
            assert.ok((await pvStyles(p)).every(s => /border-image:url\('data:image\/svg\+xml/.test(s) && /%238a4b3a/.test(s)), 'mon trait, de la couleur choisie');
            noError();
        });

        await t('4. le vrai arbre : le trait sur chaque case ; l’image PNG sait dessiner ce trait', async () => {
            await setDesign(p, d => { d.border.trait = 'crenel'; d.border.width = 8; });
            await graph(p);
            const look = await treeLook(p);
            assert.ok(look.length >= 7, 'des cases (' + look.length + ')');
            const ppl = look.filter(c => /td-card/.test(c.cls)); assert.ok(ppl.length >= 7, 'des cases de personnes : ' + JSON.stringify(look.map(c => c.cls)));
            assert.ok(ppl.every(c => /^url\("data:image\/svg\+xml/.test(c.bi) && /%238a4b3a/.test(c.style)), 'border-image sur chaque case : ' + JSON.stringify(ppl.map(c => [c.bi.slice(0, 30), c.style.slice(0, 200)])));
            await shot(p, 'arbre');
            // la copie pour l'impression ou l'image garde le style ; un dessin SVG (comme graphCanvas) avec un border-image data: se dessine
            const px = await p.evaluate(async () => {
                const card = document.querySelector('#workspace .tree[data-gp-kind] .tree-card');
                const html = `<div xmlns="http://www.w3.org/1999/xhtml" style="width:120px;height:60px;box-sizing:border-box;${card.getAttribute('style').replace(/width:[^;]+;/, '')};width:120px;background:#fff"></div>`;
                const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="140" height="80"><foreignObject width="100%" height="100%">${html}</foreignObject></svg>`;
                const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); // (une adresse blob: salit le canevas dans ce navigateur d'essai, avec ou sans trait)
                const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
                const c = document.createElement('canvas'); c.width = 140; c.height = 80; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 140, 80); g.drawImage(img, 0, 0);
                const d = g.getImageData(0, 0, 140, 80).data; let col = 0; for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - 0x8a) < 40 && Math.abs(d[i + 1] - 0x4b) < 40 && Math.abs(d[i + 2] - 0x3a) < 40) col++;
                return col;
            });
            assert.ok(px > 20, 'des points de la couleur du trait dans l’image (' + px + ')');
            noError();
        });

        await t('5. trait à moi supprimé : un trait simple le remplace, l’éditeur le dit', async () => {
            await setDesign(p, d => { d.border.trait = 'perso:mazaud1'; d.border.style = 'solid'; d.border.width = 4; });
            await p.evaluate(() => window.LCNDA_EXT.cadres.traits.write([]));
            await graph(p);
            const look = await treeLook(p);
            const ppl = look.filter(c => /td-card/.test(c.cls)); assert.ok(ppl.length >= 7);
            assert.ok(ppl.every(c => c.bi === 'none' && c.bs === 'solid'), 'un trait plein : ' + JSON.stringify(ppl.map(c => [c.bi.slice(0, 30), c.bs])));
            await open(p, 'boxes');
            assert.ok((await pvStyles(p)).every(s => !/border-image/.test(s) && /4px solid/.test(s)));
            assert.match(await p.$eval('.td-editor .td-trait-row', r => r.textContent), /n’existe plus/);
            assert.equal(await p.$eval('.td-editor .td-trait-row [data-v="solid"]', b => b.getAttribute('aria-pressed')), 'true', 'Plein montré choisi');
            noError();
        });

        await t('6. ⤓ le fichier emporte mon trait ; ⤒ l’ouvrir l’ajoute à « Mes traits »', async () => {
            await p.evaluate(() => { const C = window.LCNDA_EXT.cadres; C.traits.write([{id: 'lacombe2', nom: 'Trait LACOMBE', svg: C.traits.tile('stars'), tranche: 12}]); });
            await setDesign(p, d => { d.border.trait = 'perso:lacombe2'; d.name = 'Arbre VALOMBRE'; });
            await open(p, 'boxes');
            const [dl] = await Promise.all([p.waitForEvent('download'), p.click('.td-editor [data-td-export]')]);
            const file = path.join(tmp, 'design.lcnda-arbre.json'); await dl.saveAs(file);
            const j = JSON.parse(fs.readFileSync(file, 'utf8'));
            assert.equal(j.design.border.trait, 'perso:lacombe2'); assert.equal(j.traits?.length, 1); assert.equal(j.traits[0].nom, 'Trait LACOMBE');
            await p.evaluate(() => window.LCNDA_EXT.cadres.traits.write([]));
            await p.click('.td-editor [data-td-import]'); await p.waitForSelector('dialog.k-import[open]');
            await p.setInputFiles('dialog.k-import input[type=file]', file); await p.waitForSelector('dialog.k-import [data-k-go]:not([hidden])');
            await p.click('dialog.k-import [data-k-go]'); await p.waitForSelector('dialog.k-import', {state: 'detached'}); await p.waitForTimeout(300);
            const after = await p.evaluate(() => window.LCNDA_EXT.cadres.traits.read().map(x => x.id + ':' + x.nom));
            assert.deepEqual(after, ['lacombe2:Trait LACOMBE']);
            assert.equal((await stored(p)).border.trait, 'perso:lacombe2');
            assert.ok((await pvStyles(p)).every(s => /border-image:url/.test(s)), 'dessiné de nouveau');
            noError();
        });
        await ctx.close();

        await t('7. 390 px sombre : la ligne et le choix ne débordent pas', async () => {
            const c2 = await browser.newContext({viewport: {width: 390, height: 800}, colorScheme: 'dark'});
            const q = await c2.newPage(); watch(q); await ready(q);
            await q.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
            await setDesign(q, d => { d.border.trait = 'laurel'; d.border.width = 3; });
            await open(q, 'boxes');
            await q.$eval('.td-editor .td-trait-row', r => r.scrollIntoView({block: 'center'}));
            const over = () => q.evaluate(() => { const W = document.documentElement.clientWidth; return {sw: document.documentElement.scrollWidth, bad: [...document.querySelectorAll('.td-trait-row, .td-trait-row *, .cadre-pick, .cadre-pick *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && !e.closest('[hidden]') && (r.right > W + 1 || r.left < -1); }).slice(0, 4).map(e => e.className || e.tagName)}; });
            let o = await over(); assert.deepEqual(o.bad, [], 'la ligne ne déborde pas'); assert.ok(o.sw <= 390);
            await shot(q, 'w390-ligne');
            await q.click('.td-editor [data-td-trait="more"]'); await q.waitForSelector('.cadre-pick');
            assert.ok(await q.$eval('.cadre-pick', e => e.classList.contains('is-sheet')), 'en feuille en bas');
            o = await over(); assert.deepEqual(o.bad, [], 'le choix ne déborde pas'); assert.ok(o.sw <= 390);
            await shot(q, 'w390-choix');
            await q.click('.cadre-pick [data-cadre-close]'); await q.waitForSelector('.cadre-pick', {state: 'detached'});
            await c2.close();
            noError();
        });
    } finally {
        await browser.close(); proc.kill(); fs.rmSync(tmp, {recursive: true, force: true});
    }
    process.exit(failed ? 1 : 0);
})();
