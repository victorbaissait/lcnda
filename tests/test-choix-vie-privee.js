#!/usr/bin/env node
/* Choix 10, 11, 13, 14 et 15 (vie privée) :
 *  10. à l'ouverture d'une fiche, rien ne part vers Internet : un bouton et une case « Chercher tout seul… », éteinte ;
 *  11. les photos d'un album confidentiel : même règle que celles d'un dossier confidentiel ;
 *  13. 📣 Annonce depuis un dossier, une fiche ou un album confidentiel : la photo est décochée ;
 *  14. dans un fichier qui part, pas de nombre de personnes retirées ;
 *  15. un titre tapé qui contient le nom d'une personne vivante : prévenir avant d'enregistrer.
 *   node tests/test-choix-vie-privee.js            (LCNDA_ROOT=<autre copie> : comparer avec une version d'avant) */
'use strict';
const assert = require('assert');
const fs = require('fs');
const http = require('http');
const path = require('path');
const {spawnSync} = require('child_process');
const root = process.env.LCNDA_ROOT || path.join(__dirname, '..');
const R = require(path.join(root, 'tests/robot-maladroit.js'));
let fails = 0;
const only = process.env.LCNDA_ONLY || '';
const t = async (name, fn) => { if (only && !name.startsWith(only)) return; try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.message || e).split('\n').slice(0, 4).join('\n  ').slice(0, 500)); } };

(async () => {
    const out = [];
    const px = http.createServer((q, r) => { r.statusCode = 502; r.end(); });
    px.on('connect', (q, s) => { out.push(q.url); s.end('HTTP/1.1 502 Bad Gateway\r\n\r\n'); });
    await new Promise(ok => px.listen(0, '127.0.0.1', ok));
    const p = 'http://127.0.0.1:' + px.address().port;
    const B = await R.start({base: 'famille', w: 1440, h: 900, env: {https_proxy: p, HTTPS_PROXY: p, http_proxy: p, HTTP_PROXY: p, no_proxy: '127.0.0.1,localhost'}});
    const I = B.ids, page = B.page;
    const get = async q => { const r = await page.evaluate(async x => { const res = await fetch('api.php?' + x); const b = new Uint8Array(await res.arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 30000) s += String.fromCharCode(...b.subarray(i, i + 30000)); return {status: res.status, b: btoa(s)}; }, q); return {status: r.status, buf: Buffer.from(r.b, 'base64')}; };
    const post = async (action, body) => B.raw(action, body);
    const unzip = buf => { if (buf.slice(0, 2).toString() !== 'PK') return buf.toString('latin1'); const f = path.join(B.tmp, 'x-' + Math.random().toString(36).slice(2) + '.zip'); fs.writeFileSync(f, buf);
        const a = spawnSync('unzip', ['-p', f], {encoding: 'latin1', maxBuffer: 1 << 28}).stdout + spawnSync('unzip', ['-l', f], {encoding: 'latin1'}).stdout; fs.unlinkSync(f); return a; };
    try {
        /* ═════ 10. rien ne part à l'ouverture d'une fiche ═════ */
        await t('10. ouvrir des fiches de personnes décédées : rien ne part vers Internet', async () => {
            B.php(`require 'lib/bootstrap.php'; $pdo=db();
              $pdo->exec("INSERT INTO places(id,name,county,country,latitude,longitude) VALUES(900,'Villeneuve','Wisconsin','États-Unis',43.04,-87.9)");
              $pdo->exec("UPDATE events SET place_id=900 WHERE person_id=${I.henri} AND event_type_id=(SELECT id FROM event_types WHERE gedcom_tag='DEAT' LIMIT 1)");`);
            const web = [];
            page.on('request', q => { if (!q.url().startsWith(B.url) && /^https?:/.test(q.url()) && !/tile\.openstreetmap/.test(q.url())) web.push(q.url()); });
            await page.evaluate(() => { window.LCNDA_SHEET_LAZY_OFF = true; });
            for (const k of ['jean', 'henri']) { await B.go('#personnes/' + I[k]); await R.sleep(5000); }
            assert.deepStrictEqual([...new Set(out)], [], 'le serveur n’a rien demandé');
            assert.deepStrictEqual([...new Set(web)].slice(0, 3), [], 'la page n’a rien demandé');
        });
        await t('10. chaque bloc propose son bouton et sa case, éteinte', async () => {
            for (const [b, words] of [['cplus_cemeteries', /cimetières/], ['adn_livres', /Bibliothèque nationale/], ['cplus_newspapers', /journaux/]]) {
                const s = `#workspace [data-pblock="${b}"] .fiche-net`;
                await page.waitForSelector(s, {state: 'attached', timeout: 15000});
                assert.match(await page.textContent(s + ' [data-fiche-net-go]'), words);
                assert.strictEqual(await page.isChecked(s + ' [data-fiche-net-auto]'), false);
            }
        });
        await t('10. le bouton envoie la demande ; la case cochée la refait toute seule', async () => {
            out.length = 0;
            const click = (b, sel) => page.evaluate(x => document.querySelector(x).click(), `#workspace [data-pblock="${b}"] ${sel}`);
            await click('cplus_cemeteries', '[data-fiche-net-go]');
            await R.sleep(2500);
            assert.ok(out.some(u => /overpass/.test(u)), 'OpenStreetMap demandé après le clic : ' + out);
            assert.ok(!out.some(u => /bnf/.test(u)), 'les autres blocs attendent');
            await click('adn_livres', '[data-fiche-net-auto]');
            await R.sleep(2500);
            assert.ok(out.some(u => /data\.bnf\.fr/.test(u)), 'la case cochée cherche');
            assert.strictEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('genealogie-adn-livres')).auto), true);
            out.length = 0; await B.go('#personnes/' + I.jean); await R.sleep(4000);
            assert.deepStrictEqual([...new Set(out)], ['data.bnf.fr:443'], 'seule la BnF, choisie, part toute seule');
            await page.evaluate(() => localStorage.removeItem('genealogie-adn-livres'));
        });
        await t('10. une réponse déjà gardée s’affiche sans rien demander', async () => {
            await page.waitForSelector('#workspace [data-pblock="cplus_cemeteries"] [data-fiche-net-go]', {state: 'attached', timeout: 15000}); // la première demande de ce bloc a eu sa réponse
            B.php(`require 'lib/bootstrap.php'; require 'lib/commune_plus.php';
              $s=db()->query("SELECT latitude a, longitude o FROM places WHERE name='Brive-la-Gaillarde'")->fetch(PDO::FETCH_ASSOC);
              cplus_cache_put('cemeteries:'.round((float)$s['a'],4).','.round((float)$s['o'],4).',5000', ['ok'=>true,'radius'=>5000,'items'=>[['name'=>'Cimetière gardé','kind'=>'cemetery','km'=>1.2,'lat'=>45.1,'lon'=>1.5,'osm'=>'way/1','url'=>'https://www.openstreetmap.org/way/1','route'=>'https://www.openstreetmap.org/']],'place'=>['lat'=>45.1,'lon'=>1.5],'source'=>['label'=>'OSM','url'=>'https://www.openstreetmap.org/','licence'=>'ODbL']]);`);
            out.length = 0; await B.go('#personnes/' + I.henri); await page.waitForFunction(id => Number(window.LCNDA_APP.state.currentPerson?.person?.id) === id && document.querySelector('#workspace > .person-page [data-pblock]'), I.henri); await R.sleep(800); await B.go('#personnes/' + I.jean);
            await page.waitForFunction(() => /Cimetière gardé/.test(document.querySelector('#workspace [data-pblock="cplus_cemeteries"]')?.textContent || ''), null, {timeout: 15000});
            assert.ok(!out.some(u => /overpass/.test(u)));
        });

        await t('10. la fiche refaite derrière une fenêtre encore ouverte (après « Enregistrer ») ne demande rien ; la fenêtre, elle, peut demander', async () => {
            const bnf = '#workspace [data-pblock="adn_livres"] [data-fiche-net-go]';
            await B.go('#personnes/' + I.henri); await R.sleep(800); await B.go('#personnes/' + I.jean); await page.waitForSelector(bnf, {state: 'attached', timeout: 15000});
            await page.evaluate(() => { window.LCNDA_EXT.openDialog({title: 'Essai', body: '<p>Une saisie</p><button type="button" class="button" data-essai>Enregistrer</button>'}); });
            await page.click('dialog[open] [data-essai]'); await R.sleep(300);
            out.length = 0; await page.evaluate(id => window.LCNDA_APP.selectPerson(id), I.jean); await R.sleep(5000);
            assert.ok(await page.evaluate(() => !!document.querySelector('dialog[open] [data-essai]')), 'la fenêtre est restée ouverte');
            assert.deepStrictEqual([...new Set(out)], [], 'rien n’est parti');
            await page.waitForSelector(bnf, {state: 'attached', timeout: 15000});
            await page.click('dialog[open] [data-essai]'); // une recherche lancée dans la fenêtre : la même demande part aussitôt
            await page.evaluate(id => window.LCNDA_APP.api('adn_livres', {person_id: id, op: 'lookup'}).catch(() => {}), I.jean); await R.sleep(1500);
            assert.ok(out.some(u => /data\.bnf\.fr/.test(u)), 'la fenêtre cherche : ' + out);
            await page.keyboard.press('Escape');
        });
        await t('10. un bouton touché sur la fiche, puis des blocs qui arrivent en défilant : rien ne part non plus', async () => {
            await page.evaluate(() => { window.LCNDA_SHEET_LAZY_OFF = false; }); // comme en vrai : les blocs loin de l'écran attendent
            await B.go('#personnes/' + I.jean); await R.sleep(800); out.length = 0; await B.go('#personnes/' + I.henri); // (pour Henri, rien n'est encore gardé)
            await page.waitForFunction(id => Number(window.LCNDA_APP.state.currentPerson?.person?.id) === id && document.querySelectorAll('#workspace > .person-page [data-pblock]').length > 20, I.henri);
            await page.evaluate(() => { const b = Object.assign(document.createElement('button'), {type: 'button', id: 'essai-touche', textContent: 'Ici'}); document.querySelector('#workspace > .person-page').prepend(b); });
            for (let i = 1; i <= 8; i++) {
                await page.evaluate(x => { document.getElementById('essai-touche').click(); const w = document.querySelector('.workspace'); w.scrollTop = w.scrollHeight * x; }, i / 8);
                await R.sleep(700);
            }
            await R.sleep(1500); await page.evaluate(() => { window.LCNDA_SHEET_LAZY_OFF = true; });
            assert.ok(!out.length, 'parti tout seul : ' + [...new Set(out)]);
        });
        await t('10. une fenêtre ouverte aussitôt la fiche ouverte : les blocs n’en profitent pas ; un outil lancé dans la fenêtre cherche, même si un bloc attend la même chose', async () => {
            const tailles = [], voit = q => { if (/action=[a-z_]+_dl_info/.test(q.url())) tailles.push(q.url()); }; page.on('request', voit);
            await B.go('#personnes/' + I.henri); await R.sleep(1500); out.length = 0;
            await page.evaluate(id => {
                window.LCNDA_APP.selectPerson(id);
                const t = setInterval(() => {
                    if (!document.querySelector('#workspace > .person-page [data-pblock]') || document.querySelector('dialog[open]')) return;
                    clearInterval(t); window.LCNDA_EXT.openDialog({title: 'Essai', body: '<p>Une saisie</p><button type="button" class="button" data-essai>Ici</button><div data-hote></div>'});
                }, 5);
            }, I.jean);
            // la fiche que l'on vient de quitter : ses blocs (leur place n'est plus dans la page) ne demandent plus rien
            assert.deepStrictEqual(await page.evaluate(() => ['l10v_pop', 'mr_rivers', 'cc_rues'].map(a => window.LCNDA_FICHE_NET.local(a, document.createElement('div')))), [true, true, true], 'la fiche d’avant');
            await page.waitForSelector('dialog[open] [data-essai]', {timeout: 20000}); await page.click('dialog[open] [data-essai]');
            await page.waitForSelector('#workspace [data-pblock="commune_culture"] [data-fiche-net-go]', {state: 'attached', timeout: 30000}); await R.sleep(5000);
            assert.ok(!out.length, 'parti tout seul : ' + [...new Set(out)]);
            assert.deepStrictEqual(tailles, [], 'la fiche ne demande pas la taille des bases à télécharger'); page.off('request', voit);
            const fini = await page.evaluate(id => {
                const d = window.LCNDA_EXT.dataSources.find(x => x.id === 'cc_rues'), h = document.querySelector('dialog[open] [data-hote]'); // 🧺 Données → « Des rues à son nom »
                return Promise.race([Promise.resolve(d.run({person: {id}}, h)).then(() => h.textContent.trim()), new Promise(r => setTimeout(() => r(''), 25000))]);
            }, I.jean);
            assert.ok(out.some(u => /api-adresse\.data\.gouv\.fr/.test(u)), 'l’outil cherche : ' + out);
            assert.ok(fini.length > 5, 'l’outil répond, il n’attend pas le bouton du bloc');
            assert.ok(!out.some(u => /overpass|bnf|wikipedia|georisques/.test(u)), 'les autres blocs attendent toujours : ' + out);
            await page.keyboard.press('Escape');
        });
        await t('10. « Ce qui le concerne » n’essaie tout seul que ce qui est déjà gardé, et propose « ▸ plus (en ligne…) » ; le clic cherche vraiment', async () => {
            await B.go('#personnes/' + I.henri); await R.sleep(800); out.length = 0; await B.go('#personnes/' + I.jean);
            const bloc = '#workspace [data-pblock="tout_sur"]', plus = `${bloc} [data-ts-online-again]`;
            await page.waitForSelector(bloc + ' .ts-head', {state: 'attached', timeout: 30000}); await page.evaluate(s => document.querySelector(s).scrollIntoView({block: 'center'}), bloc);
            await page.waitForSelector(plus, {state: 'attached', timeout: 120000});
            assert.ok(!out.length, 'parti tout seul : ' + [...new Set(out)]);
            assert.match(await page.textContent(plus), /▸ plus \(en ligne : \d+ sources\)/); // pas « n’ont pas répondu (pas de réseau ?) » : personne ne les a demandées
            await page.click(plus); await R.sleep(6000);
            assert.ok(new Set(out).size >= 3, 'le clic cherche : ' + [...new Set(out)]);
        });

        /* ═════ 11. album confidentiel ═════ */
        const MARK = {1: 'ALBUMCACHE', 4: 'DOSSIERCACHE', 2: 'PHOTOLIBRE'};
        B.php(`require 'lib/bootstrap.php'; require 'lib/albums.php'; $pdo=db(); albums_install($pdo);
          foreach ([1=>'ALBUMCACHE',4=>'DOSSIERCACHE',2=>'PHOTOLIBRE'] as $id=>$w) { $pdo->prepare('UPDATE media SET title=?, media_type=? WHERE id=?')->execute([$w.' image', 'image', $id]); file_put_contents(MEDIA_DIR.'/photo'.$id.'.png', 'PIX'.$w, FILE_APPEND); }
          $pdo->exec("INSERT INTO photo_albums(id,title,is_private) VALUES(1,'Album fermé',1),(2,'Album ouvert',0)");
          $pdo->exec("INSERT INTO photo_album_items(album_id,media_id,position) VALUES(1,1,1),(2,2,1),(2,4,2)");
          $pdo->exec("CREATE TABLE IF NOT EXISTS investigation_conf(investigation_id INTEGER PRIMARY KEY, conf INTEGER NOT NULL DEFAULT 0, lock_hash TEXT NOT NULL DEFAULT '')");
          $pdo->exec("CREATE TABLE IF NOT EXISTS investigation_media(investigation_id INTEGER, media_id INTEGER, note TEXT)");
          $pdo->exec("INSERT OR REPLACE INTO investigation_conf(investigation_id,conf) VALUES(1,1)"); $pdo->exec("INSERT INTO investigation_media(investigation_id,media_id) VALUES(1,4)");`);
        const table = [];
        const sortie = async (name, fn) => {
            await t('11. ' + name + ' : ni album ni dossier confidentiel', async () => {
                const txt = await fn();
                const has = k => txt.includes('PIX' + MARK[k]) || txt.includes(MARK[k] + ' image') || txt.includes(`photo${k}.png`);
                table.push(`${name} · album ${has(1) ? 'PART' : 'retiré'} · dossier ${has(4) ? 'PART' : 'retiré'} · photo libre ${has(2) ? 'part' : 'absente'}`);
                assert.ok(!has(4), 'dossier confidentiel'); assert.ok(!has(1), 'album confidentiel');
            });
        };
        const g = async q => { const r = await get(q); assert.strictEqual(r.status, 200, q + ' ' + r.buf.toString().slice(0, 200)); return unzip(r.buf); };
        await sortie('GEDCOM « Pour partager »', () => g('action=export_gedcom&share=1'));
        await sortie('JSON « Pour partager »', () => g('action=export_json&share=1'));
        await sortie('GEDCOM-X « Pour partager »', () => g('action=export_plus&format=gedcomx&share=1'));
        await sortie('récit (livre de famille)', () => g('action=export_family_book&format=html&share=1'));
        await sortie('📤 zip à partager avec la famille', async () => { await post('family_share_preview', {}); await get('action=family_share_preview'); return g('action=family_share_export&photos=1&docs=1&notes=1'); });
        await sortie('🌐 site web', async () => {
            const site = {settings: {title: 'Famille MAZAUD'}, theme: {}, css: '', js: '', pages: [{id: 'p1', name: 'Accueil', slug: 'index', html: `<h1>Famille</h1><div data-lc-block="person" data-person="${I.henri}"></div><img src="media/photo1.png" alt=""><img src="media/photo4.png" alt=""><img src="media/photo2.png" alt="">`, title: '', desc: ''}]};
            const saved = await post('save_website', {name: 'Essai', data: site}); const j = JSON.parse(saved.text), id = j.result?.id || j.id; assert.ok(id, saved.text.slice(0, 200));
            const r = await get('action=website_export&format=zip&id=' + id); assert.strictEqual(r.status, 200, r.buf.toString().slice(0, 300));
            return spawnSync('unzip', ['-l', (() => { const f = path.join(B.tmp, 'site.zip'); fs.writeFileSync(f, r.buf); return f; })()], {encoding: 'utf8'}).stdout.replace(/photo\d-[a-z0-9]+/g, m => m) + unzip(r.buf).replace(/media\/photo\d\.png/g, '');
        });
        const php = code => B.php(`require 'lib/bootstrap.php'; require 'lib/visibilite.php'; $pdo=db(); ${code}`);
        const flags = code => { const a = JSON.parse(php(`$o=[]; foreach([1,4,2] as $id){ $o[$id]=(bool)(${code}); } echo json_encode($o);`)); return Object.entries(a).filter(([, v]) => !v).map(([k]) => 'PIX' + MARK[k]).join(' '); };
        await sortie('colis, paniers, tableaux (élément envoyé)', async () => flags("vis_item_blocked($pdo,'media',$id)"));
        await sortie('envois (services en ligne, proches)', async () => flags("(function($pdo,$id){ require_once 'lib/envoi_prive.php'; return envoi_media($pdo,$id)!==''; })($pdo,$id)"));
        await sortie('site de la famille (famille.php)', async () => flags("(function($pdo,$id){ require_once 'lib/comptes_famille.php'; return fc_media_ok($pdo,['role'=>'lecture','id'=>0,'person_id'=>0],$id,null)===null && isset(vis_never_media($pdo)[$id]); })($pdo,$id)"));
        await sortie('films, diaporamas en ligne, mise en ligne (vues)', async () => php(`vis_shadow($pdo, true, true); echo implode(' ', array_map(fn($f)=>str_replace('photo','',$f)==='1.png'?'photo1.png':$f, $pdo->query('SELECT filename FROM media')->fetchAll(PDO::FETCH_COLUMN)));`));
        await sortie('invités et mode consultation (fichiers)', async () => {
            const r = await post('kiosk_enter', {password: '1234'}); assert.ok(!r.error && !r.data?.error, JSON.stringify(r).slice(0, 200));
            let txt = '';
            for (const n of [1, 4, 2]) { const f = await get('action=kiosk_state&n=' + n); const m = await page.evaluate(async x => { const q = await fetch('media/photo' + x + '.png', {cache: 'reload'}); return q.status === 200 ? await q.text() : ''; }, n); txt += (m.includes('PIX' + MARK[n]) ? 'PIX' + MARK[n] + ' ' : ''); assert.strictEqual(f.status, 200); }
            txt += (await get('action=person&id=' + I.henri)).buf.toString('utf8').replace(/photo\d\.png/g, m => m);
            await post('kiosk_exit', {password: '1234'});
            return txt;
        });
        await t('11. l’export « tout, pour moi » garde les photos (comme pour un dossier)', async () => {
            const txt = await g('action=export_gedcom');
            assert.ok(txt.includes('ALBUMCACHE') && txt.includes('DOSSIERCACHE'), JSON.stringify([txt.length, txt.includes('ALBUMCACHE'), txt.includes('DOSSIERCACHE'), txt.includes('PHOTOLIBRE'), txt.includes('photo1'), txt.includes('photo4')]));
        });
        if (process.env.LCNDA_TABLE) console.log(table.join('\n'));
    } finally { await B.stop(); px.close(); }
    console.log(fails ? `${fails} essai(s) en échec` : 'Tout passe.');
    process.exit(fails ? 1 : 0);
})().catch(e => { console.error(String(e.stack || e).slice(0, 800)); process.exit(1); });
