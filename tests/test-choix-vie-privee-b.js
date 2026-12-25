#!/usr/bin/env node
/* Choix 13, 14 et 15 (vie privée), la suite de test-choix-vie-privee.js :
 *  13. 📣 Annonce depuis un dossier, une fiche ou un album confidentiel : la photo est décochée, avec la raison ;
 *  14. dans un fichier qui part, pas de nombre de personnes retirées ;
 *  15. un titre tapé qui nomme une personne vivante ou confidentielle : une fenêtre prévient avant d'enregistrer. */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const root = process.env.LCNDA_ROOT || path.join(__dirname, '..');
const R = require(path.join(root, 'tests/robot-maladroit.js'));
let fails = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.message || e).slice(0, 300)); } };

(async () => {
    await t('14. résumé d’un envoi : aucun nombre de personnes retirées', async () => {
        const E = require(path.join(root, 'assets/js/app-archives-engine.js'));
        const s = E.summaryText({title: 'Envoi', entries: [{path: 'a.txt', size: 3}], purpose: 'share', left: 7});
        assert.match(s, /Sans les personnes vivantes ni les fiches confidentielles\./);
        assert.doesNotMatch(s, /\b7\b/);
    });
    await t('14. LISEZMOI du projet QGIS : aucun nombre', async () => {
        const src = fs.readFileSync(path.join(root, 'assets/js/heritage-carte-sorties-qgis.js'), 'utf8');
        const i = src.indexOf('PERSONNES VIVANTES OU CONFIDENTIELLES');
        assert.ok(i > 0);
        assert.doesNotMatch(src.slice(i, i + 300), /\{n\}|hidden|removed/);
        assert.match(src.slice(i, i + 300), /Sans les personnes vivantes ni les fiches confidentielles\./);
    });

    const B = await R.start({base: 'famille', w: 390, h: 844});
    const page = B.page;
    try {
        const seed = JSON.parse(B.php(`require 'lib/bootstrap.php'; require 'lib/annonces.php'; $pdo=db(); ann_ensure($pdo);
          $run=function($sql,$a=[]) use($pdo){$pdo->prepare($sql)->execute($a); return (int)$pdo->lastInsertId();};
          $per=function($f,$l,$living,$priv) use($run){return $run("INSERT INTO persons(first_name,last_name,gender,living_status,is_private) VALUES(?,?,'female',?,?)",[$f,$l,$living,$priv]);};
          $secret=$per('Berthe','VALOMBRE','deceased',1); $open=$per('Rose','VALOMBRE','deceased',0); $alive=$per('Hélène','MAZAUD','living',0);
          $media=function($n) use($run){return $run("INSERT INTO media(title,media_type,filename,thumbnail) VALUES(?,'image',?,?)",[$n,"$n.jpg","$n.jpg"]);};
          $inv=function($pid,$m) use($run){$i=$run("INSERT INTO investigations(person_id,title,question,known_facts) VALUES(?,'Recherche','Qui ?','')",[$pid]); $run("INSERT INTO investigation_media(investigation_id,media_id,verdict) VALUES(?,?,'interesting')",[$i,$m]); return $i;};
          $run("INSERT INTO photo_albums(title,is_private) VALUES('Album fermé',1)"); $al=(int)$pdo->lastInsertId(); $ma=$media('album'); $run("INSERT INTO photo_album_items(album_id,media_id,position) VALUES(?,?,1)",[$al,$ma]);
          echo json_encode(['fiche'=>$inv($secret,$media('fiche')),'album'=>$inv($open,$ma),'libre'=>$inv($open,$media('libre'))]);`));
        const photo = async inv => (await B.raw('annonce', {}).catch(() => null), page.evaluate(async i => (await window.LCNDA_APP.api('annonce', {op: 'prefill', scope: 'inv', ref: i})).prefill.photos[0], inv));
        for (const [k, why] of [['fiche', 'fiche'], ['album', 'album']]) {
            await t(`13. annonce depuis : ${k} confidentiel → photo décochée`, async () => { const p = await photo(seed[k]); assert.strictEqual(p.on, false); assert.strictEqual(p.why, why); });
        }
        await t('13. ailleurs, rien ne change : photo cochée', async () => { const p = await photo(seed.libre); assert.notStrictEqual(p.on, false); assert.ok(!p.why); });

        await t('15. les noms sont reconnus : sans accents, dans les deux sens ; un nom de famille seul ne compte pas', async () => {
            const names = async txt => page.evaluate(async x => (await window.LCNDA_APP.api('noms_dans_titre', {t: x})).names, txt);
            assert.strictEqual((await names('La fête de HELENE mazaud')).length, 1);
            assert.strictEqual((await names('MAZAUD, Hélène, à Montval')).length, 1);
            assert.strictEqual((await names('Berthe Valombre')).length, 1);
            assert.deepStrictEqual(await names('La famille MAZAUD à La Vergne'), []);
            assert.deepStrictEqual(await names('Rose VALOMBRE'), []);
        });
        const D = 'dialog.titre-garde[open]';
        const start = (title, svg = '') => page.evaluate(([a, s]) => { window.__r = null; window.LCNDA_EXT.titreGarde([a], s).then(v => { window.__r = v; }); }, [title, svg]);
        const result = async () => { await page.waitForFunction(() => window.__r !== null, null, {timeout: 8000}); return page.evaluate(() => window.__r); };
        await t('15. fenêtre avec le nom et les trois choix ; « Annuler » arrête', async () => {
            await start('Les 80 ans de Hélène MAZAUD');
            await page.waitForSelector(D, {timeout: 8000});
            const txt = await page.textContent(D);
            assert.match(txt, /Hélène MAZAUD/); assert.match(txt, /Corriger le titre/); assert.match(txt, /Continuer quand même/); assert.match(txt, /Annuler/);
            assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= 390 + 1));
            await page.screenshot({path: (process.env.LCNDA_SHOT || B.tmp) + '/titre-390.png'});
            await page.evaluate(s => document.querySelector(s + ' .modal-actions [data-h-close]').click(), D);
            assert.strictEqual(await result(), false);
        });
        await t('15. « Continuer quand même » : on continue, et plus de question pour ce titre', async () => {
            await start('Les 80 ans de Hélène MAZAUD');
            await page.waitForSelector(D, {timeout: 8000});
            await page.evaluate(x => document.querySelector(x + ' [type=submit]').click(), D);
            assert.strictEqual(await result(), true);
            await start('Les 80 ans de Hélène MAZAUD');
            assert.strictEqual(await result(), true);
            assert.strictEqual(await page.$(D), null);
        });
        await t('15. « ✎ Corriger le titre » : le champ du titre est choisi ; un nom écrit dans le dessin compte aussi', async () => {
            await page.evaluate(() => { const i = document.createElement('input'); i.type = 'text'; i.id = 'essai-titre'; i.value = 'Pour Berthe VALOMBRE'; document.body.prepend(i); });
            await start('', '<svg xmlns="http://www.w3.org/2000/svg"><text><tspan>Pour Berthe</tspan><tspan>VALOMBRE</tspan></text></svg>');
            await page.waitForSelector(D, {timeout: 8000});
            await page.evaluate(x => document.querySelector(x + ' [data-titre-fix]').click(), D);
            assert.strictEqual(await result(), false);
            await page.waitForFunction(() => document.activeElement?.id === 'essai-titre', null, {timeout: 4000});
        });
        await t('15. les vrais exports : carte et diagramme au titre nommant une personne vivante ; « Annuler » n’enregistre rien', async () => {
            let downloads = 0; page.on('download', () => { downloads++; });
            await page.evaluate(() => { window.LCNDA_APP.setModule('diagrammes'); });
            await page.waitForFunction(() => window.LCNDA_EXT?.diagramsInternals && window.LCNDA_EXT?.carteLibre?.exporters?.svg, null, {timeout: 30000});
            for (const [what, run] of [['diagramme', () => { window.__done = window.LCNDA_EXT.diagramsInternals.exportAs('svg', 'Fête de Hélène MAZAUD', {kind: 'bar', o: {title: 'Fête de Hélène MAZAUD'}, data: {series: []}}); }],
                ['carte', () => { const C = window.LCNDA_EXT.carteLibre; window.__done = C.exporters.svg.run(C.newSpec({bbox: [1, 45, 2, 46], title: 'Chez Berthe VALOMBRE'}), {}); }]]) {
                await page.evaluate(run);
                await page.waitForSelector(D, {timeout: 20000});
                await page.evaluate(s => document.querySelector(s + ' .modal-actions [data-h-close]').click(), D);
                await page.evaluate(() => Promise.resolve(window.__done).catch(() => null));
                await R.sleep(500);
                assert.strictEqual(downloads, 0, what);
            }
        });
    } catch (e) { fails++; console.log('✗ ' + String(e.message).slice(0, 300)); }
    await B.stop();
    console.log(fails ? `${fails} en échec` : 'tout passe');
    process.exit(fails ? 1 : 0);
})();
