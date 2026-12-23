'use strict';
/**
 * 👁 Diagrammes : « Montrer aussi les vivants (seulement chez toi) » (⚙️ Réglages avancés des 🖱 Chiffres au survol)
 *     flock …/browser.lock node tests/test-diagram-vivants-option.js
 * Base d’essai : tests/prendre-depuis-seed.js (noms inventés MAZAUD, LACOMBE, DURAND) ; la fiche 2 devient Zoé VALOMBRE (vivante),
 * la fiche 4 Notaire VALOMBRE (confidentielle).
 *  1. serveur : le réglage est nettoyé (vivants : vrai ou faux seulement) ;
 *     au départ, diagram_bulle et diagram_people masquent la vivante et la confidentielle (diagram_people les ôte et les compte) ;
 *     ?vivants=1 pour le propriétaire : la vivante nommée, la confidentielle toujours masquée ; ?for=edit : tout, comme avant ;
 *     en consultation (kiosque), pour un appareil invité du réseau, ou avec un en-tête d’appareil forgé : toujours masquées, même
 *     avec ?vivants=1 ou ?for=edit ; un GET n’écrit rien dans la base ;
 *  2. navigateur (propriétaire) : la case dans Réglages → Écrans → 📊 Diagrammes et dans ⚙️ Personnaliser (non cochée au départ, ✓ / ✗) ;
 *     la liste d’une barre (data-dfa-pids), le survol, « un clic ouvre la liste complète » et la 💬 bulle suivent le réglage ;
 *     la confidentielle n’est jamais nommée ; la page web exportée ne contient aucun nom, réglage allumé ;
 *  3. navigateur en consultation : la case est éteinte et grisée, rien n’est nommé même si le réglage est allumé.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const GATE = 'porte-essai-diagrammes-vivants';
process.env.GENEALOGY_GATE_SECRET = GATE; // (avant start() : le serveur de la base d’essai la reçoit)
const {start, sleep} = require('./prendre-depuis-seed.js');
const {findPhp, devBundledPhp, phpRuntimeArgs} = require('../electron/php-server');

const root = path.join(__dirname, '..');
let failed = 0, passed = 0;
const t = async (name, fn) => { try { await fn(); passed++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const LIVING = /Zoé|VALOMBRE/, PRIVATE = /Notaire/, SECRET = /Zoé|VALOMBRE|Notaire/;
const KEY = 'genealogie-diagrammes-affichage';
const COLS = {kind: 'columns', o: {title: 'Naissances'}, series: [{name: 'Naissances'}], rows: [{label: '1780', s0: 4, ids: '2,1,3,4'}, {label: '1790', s0: 2, ids: '5,7'}]};
const LAN = {'x-carnet-gate': GATE, 'x-carnet-device': '0123456789abcdef', 'x-carnet-device-name': 'Tablette'};

(async () => {
    const php = findPhp([devBundledPhp()]) || 'php';
    /* ═════ 0. Le nettoyage du réglage ═════ */
    await t('serveur : « vivants » gardé seulement s’il vaut vrai ou faux (même règle dans le fichier JS)', async () => {
        const r = spawnSync(php, [...phpRuntimeArgs(php), '-r', String.raw`require 'lib/settings.php';
echo json_encode([diagrammes_affichage_clean_value('{"vivants":true,"people":"x","z":1}'), diagrammes_affichage_clean_value('{"vivants":"1"}'), diagrammes_affichage_clean_value('{"vivants":false}')]);`],
        {cwd: root, encoding: 'utf8', env: {...process.env, GENEALOGY_SKIP_REFERENCE: '1'}});
        assert.equal(r.status, 0, r.stderr || r.stdout);
        const [a, b, c] = JSON.parse(r.stdout.trim().split('\n').pop()).map(x => JSON.parse(x));
        assert.deepEqual(a, {vivants: true}); assert.deepEqual(b, {}); assert.deepEqual(c, {vivants: false});
        const js = fs.readFileSync(path.join(root, 'assets/js/heritage-diagram-theme-survol.js'), 'utf8');
        assert.match(js, /\['pct', 'people', 'click', 'vivants'\]/, 'clean() du fichier JS'); assert.match(js, /vivants: false\}/, 'non au départ');
    });

    const B = await start({viewport: {width: 1280, height: 900}});
    const {page: p, errs} = B;
    p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|tile\.openstreetmap/.test(m.text())) errs.push('console : ' + m.text()); });
    const env = {...process.env, GENEALOGY_DATA_DIR: B.tmp, GENEALOGY_MEDIA_DIR: path.join(B.tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1'};
    const phpRun = code => { const r = spawnSync(php, [...phpRuntimeArgs(php), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db(); ${code}`], {cwd: root, encoding: 'utf8', env}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout.trim().split('\n').pop(); };
    let kioskFile = '', kioskHash = '';
    const kioskOn = on => { if (on) fs.writeFileSync(kioskFile, JSON.stringify({hash: kioskHash, since: '2026-12-20'})); else fs.rmSync(kioskFile, {force: true}); };
    try {
        phpRun(String.raw`$pdo->exec("UPDATE persons SET first_name='Zoé', last_name='VALOMBRE', living_status='living' WHERE id=2");
$pdo->exec("UPDATE persons SET first_name='Notaire', last_name='VALOMBRE', is_private=1, living_status='deceased' WHERE id=4");
$pdo->exec("UPDATE persons SET living_status='deceased', is_private=0 WHERE id IN (1,3,5,7)"); echo 'ok';`);
        kioskFile = phpRun('echo kiosk_path();'); kioskHash = phpRun(`echo password_hash('bon-mot-de-passe', PASSWORD_DEFAULT);`);
        let cookie = ''; await fetch(B.base).then(r => { cookie = (r.headers.get('set-cookie') || '').split(';')[0]; return r.text(); });
        const get = async (q, headers = {}) => { const r = await fetch(B.base + 'api.php?' + new URLSearchParams(q), {headers: {cookie, ...headers}}); const body = await r.text(); let j = null; try { j = JSON.parse(body); } catch (_) {} return {status: r.status, body, j}; };
        const bulle = async (extra = {}, h = {}) => get({action: 'diagram_bulle', ids: '1,2,3,4', ...extra}, h);
        const people = async (extra = {}, h = {}) => get({action: 'diagram_people', ids: '1,2,3,4', ...extra}, h);
        const snap = () => phpRun(`echo md5((string) $pdo->query("SELECT group_concat(key || '=' || value, '|') FROM (SELECT key, value FROM app_settings ORDER BY key)")->fetchColumn()) . ':' . $pdo->query('SELECT COUNT(*) FROM persons')->fetchColumn();`);
        const before = snap();

        /* ═════ 1. Serveur ═════ */
        await t('serveur, propriétaire, au départ : vivante et confidentielle masquées (bulle) ; ôtées et comptées (liste des personnes)', async () => {
            const b = await bulle(); assert.equal(b.status, 200, b.body);
            assert.deepEqual(b.j.people.map(x => [x.ask, x.hidden]), [[1, ''], [2, 'living'], [3, ''], [4, 'private']]);
            assert.doesNotMatch(b.body, SECRET);
            const pp = await people(); assert.equal(pp.status, 200, pp.body);
            assert.deepEqual(pp.j.people.map(x => x.id), [1, 3]); assert.deepEqual(pp.j.masked, {living: 1, private: 1});
            assert.doesNotMatch(pp.body, SECRET);
        });
        await t('serveur, propriétaire, ?vivants=1 : la vivante nommée avec ses dates ; la confidentielle toujours masquée', async () => {
            const b = await bulle({vivants: '1'}); const zoe = b.j.people.find(x => x.ask === 2), sec = b.j.people.find(x => x.ask === 4);
            assert.equal(zoe.name, 'Zoé VALOMBRE'); assert.equal(zoe.id, 2); assert.equal(zoe.hidden, ''); assert.ok(zoe.birth, 'ses dates');
            assert.equal(sec.hidden, 'private'); assert.doesNotMatch(b.body, PRIVATE);
            const pp = await people({vivants: '1'}); assert.deepEqual(pp.j.people.map(x => x.id), [1, 2, 3]); assert.deepEqual(pp.j.masked, {living: 0, private: 1});
            assert.doesNotMatch(pp.body, PRIVATE);
            const odd = await bulle({vivants: 'oui'}); assert.doesNotMatch(odd.body, LIVING, 'seulement « 1 »');
        });
        await t('serveur, propriétaire, ?for=edit (panier, frise « Sa descendance », choix d’une personne) : tout, comme avant', async () => {
            const pp = await people({for: 'edit'}); assert.deepEqual(pp.j.people.map(x => x.id), [1, 2, 3, 4]); assert.deepEqual(pp.j.masked, {living: 0, private: 0});
        });
        for (const [who, headers, wrap] of [
            ['consultation (kiosque)', {}, async fn => { kioskOn(true); try { await fn(); } finally { kioskOn(false); } }],
            ['appareil invité du réseau', LAN, async fn => fn()],
            ['en-tête d’appareil forgé (sans la porte)', {'x-carnet-device': '0123456789abcdef'}, async fn => fn()],
        ]) {
            await t(`serveur, ${who} : toujours masquées, même avec ?vivants=1 ou ?for=edit`, async () => wrap(async () => {
                for (const extra of [{}, {vivants: '1'}, {for: 'edit'}, {vivants: '1', for: 'edit'}]) {
                    const b = await bulle(extra, headers), pp = await people(extra, headers);
                    assert.doesNotMatch(b.body, SECRET, `${who} bulle ${JSON.stringify(extra)}`); assert.doesNotMatch(pp.body, SECRET, `${who} liste ${JSON.stringify(extra)}`);
                    if (!/forgé/.test(who)) { assert.equal(b.status, 200, `${who} : la bulle se lit (${b.body.slice(0, 120)})`); assert.equal(pp.status, 200, `${who} : la liste se lit`); }
                    if (b.status === 200) assert.deepEqual(b.j.people.filter(x => x.hidden).map(x => x.ask), [2, 4]);
                    if (pp.status === 200) { assert.deepEqual(pp.j.people.map(x => x.id), [1, 3]); assert.deepEqual(pp.j.masked, {living: 1, private: 1}); }
                }
            }));
        }
        await t('serveur : un GET n’écrit rien dans la base (réglages, fiches)', async () => { assert.equal(snap(), before); });

        /* ═════ 2. Navigateur, propriétaire ═════ */
        await p.waitForFunction(() => window.LCNDA_EXT?.openDiagramEditor && window.LCNDA_EXT?.diagramTheme && window.LCNDA_EXT?.diagramPeopleDialog, null, {timeout: 30000});
        await p.waitForLoadState('networkidle').catch(() => {}); await sleep(1200);
        await p.evaluate(k => localStorage.removeItem(k), KEY);
        const closeAll = () => p.evaluate(() => { window.LCNDA_EXT.diagramBulle?.close?.(); document.querySelectorAll('dialog[open]').forEach(d => { try { d.close(); } catch (_) {} }); document.querySelectorAll('dialog.h-dg-dlg, dialog.dts-list-dlg, dialog.dfa-people').forEach(d => d.remove()); });
        const openSpec = async spec => { await closeAll(); await p.evaluate(s => window.LCNDA_EXT.openDiagramEditor(null, {spec: s, name: 'Essai'}), spec); await p.waitForSelector('dialog.h-dg-dlg[open] [data-dg-preview] svg'); await sleep(300); };
        const listText = async () => {
            await closeAll(); await p.evaluate(() => window.LCNDA_EXT.diagramPeopleDialog([1, 2, 3, 4], 'Essai'));
            await p.waitForFunction(() => { const l = document.querySelector('dialog.dfa-people[open] [data-dfa-list]'); return l && !l.querySelector('.ui-spinner, [class*="spinn"]') && /\S/.test(l.textContent); }, null, {timeout: 10000});
            const txt = await p.$eval('dialog.dfa-people[open]', d => d.textContent.replace(/\s+/g, ' ')); await closeAll(); return txt;
        };
        const prev = 'dialog.h-dg-dlg[open] [data-dg-preview] svg[role="img"]';
        const markBar = () => p.evaluate(s => { const svg = document.querySelector(s); const el = [...svg.querySelectorAll('[data-dfa-pids]')].find(r => r.getAttribute('data-dfa-pids') === '2,1,3,4');
            if (!el) return false; el.setAttribute('data-dvo-bar', '1'); el.scrollIntoView({block: 'center'}); const r = el.getBoundingClientRect(); return {x: r.left + r.width / 2, y: r.top + r.height / 2}; }, prev);
        const tipText = async () => {
            await openSpec(COLS); const at = await markBar(); assert.ok(at, 'la colonne 1780');
            await p.mouse.move(at.x - 3, at.y); await p.mouse.move(at.x, at.y); await p.waitForSelector('#dts-tip:not([hidden])');
            await p.waitForFunction(() => !/…/.test(document.querySelector('#dts-tip [data-dts-people]')?.textContent || '…'), null, {timeout: 10000});
            const txt = await p.$eval('#dts-tip', e => e.textContent.replace(/\s+/g, ' ')); await p.mouse.move(5, 5); await sleep(100); return txt;
        };
        const bulleText = async () => {
            await openSpec(COLS); await p.waitForFunction(() => window.LCNDA_EXT.diagramBulle, null, {timeout: 15000});
            assert.ok(await markBar(), 'la colonne 1780');
            await p.evaluate(() => { const el = document.querySelector('[data-dvo-bar]'); window.LCNDA_EXT.diagramBulle.open(el, el.closest('.h-bl-host')); });
            await p.waitForSelector('.h-bl[data-bl-pop] [data-bl-list]', {timeout: 10000});
            const txt = await p.$eval('.h-bl[data-bl-pop]', e => e.textContent.replace(/\s+/g, ' ')); await closeAll(); return txt;
        };

        await t('Réglages → Écrans → 📊 Diagrammes : la case « Montrer aussi les vivants (seulement chez toi) », non cochée au départ, ✓ / ✗', async () => {
            await closeAll(); await B.go('maintenance', {maintenanceTab: 'design_diagrams'}); await p.waitForSelector('#workspace [data-dts-sv="vivants"]', {state: 'attached'});
            await p.evaluate(() => document.querySelectorAll('#workspace details.dts-adv').forEach(d => { d.open = true; }));
            const st = await p.$eval('#workspace [data-dts-sv="vivants"]', e => ({c: e.checked, d: e.disabled, txt: e.closest('label').textContent}));
            assert.equal(st.c, false, 'non au départ'); assert.equal(st.d, false);
            for (const s of ['Montrer aussi les vivants (seulement chez toi)', '✓', 'on voit toute la famille', '✗', 'à ne pas montrer à l’écran devant d’autres']) assert.ok(st.txt.includes(s), s);
            assert.deepEqual(await p.evaluate(() => window.LCNDA_EXT.diagramLiving()), {});
            assert.ok((await p.$eval('#workspace [data-dts-svbox]', e => e.textContent)).includes('Les fiches confidentielles restent toujours masquées'));
        });
        await t('propriétaire, au départ : liste d’une barre, survol, 💬 bulle — ni la vivante ni la confidentielle', async () => {
            const l = await listText(); assert.match(l, /MAZAUD|LACOMBE|DURAND/); assert.doesNotMatch(l, SECRET); assert.match(l, /2 personnes vivantes ou confidentielles, non nommées/, l);
            const tip = await tipText(); assert.doesNotMatch(tip, SECRET, tip);
            const bl = await bulleText(); assert.doesNotMatch(bl, SECRET, bl); assert.match(bl, /Personne vivante/);
        });
        await t('cocher la case : gardée dans le réglage, cochée aussi dans ⚙️ Personnaliser → 🖱 Chiffres au survol', async () => {
            await closeAll(); await B.go('maintenance', {maintenanceTab: 'design_diagrams'}); await p.waitForSelector('#workspace [data-dts-sv="vivants"]', {state: 'attached'});
            await p.evaluate(() => document.querySelectorAll('#workspace details.dts-adv').forEach(d => { d.open = true; }));
            await p.check('#workspace [data-dts-sv="vivants"]');
            assert.deepEqual(await p.evaluate(k => JSON.parse(localStorage.getItem(k)), KEY), {vivants: true});
            assert.deepEqual(await p.evaluate(() => window.LCNDA_EXT.diagramLiving()), {vivants: '1'});
            await openSpec(COLS); await p.click('.h-dg-dlg [data-dg-tab="perso"]');
            await p.evaluate(() => document.querySelectorAll('.h-dg-dlg details').forEach(d => { d.open = true; }));
            await p.waitForSelector('.h-dg-dlg [data-dts-sv="vivants"]', {state: 'attached', timeout: 10000});
            assert.equal(await p.$eval('.h-dg-dlg [data-dts-sv="vivants"]', e => e.checked), true);
            await closeAll();
        });
        await t('propriétaire, réglage allumé : la vivante nommée (liste, survol, liste complète, 💬 bulle) ; la confidentielle jamais', async () => {
            const l = await listText(); assert.match(l, /Zoé VALOMBRE/, l); assert.doesNotMatch(l, PRIVATE); assert.match(l, /1 personne vivante ou confidentielle, non nommée(?!s)|1 personne/, l);
            const tip = await tipText(); assert.match(tip, /Zoé VALOMBRE/, tip); assert.doesNotMatch(tip, PRIVATE);
            const bl = await bulleText(); assert.match(bl, /Zoé VALOMBRE/, bl); assert.doesNotMatch(bl, PRIVATE);
            await p.evaluate(k => localStorage.setItem(k, JSON.stringify({vivants: true, click: true})), KEY);
            await openSpec(COLS); const at = await markBar(); await p.mouse.click(at.x, at.y);
            await p.waitForSelector('dialog.dts-list-dlg[open] [data-dts-open]', {timeout: 10000});
            const full = await p.$eval('dialog.dts-list-dlg[open]', e => e.textContent); assert.match(full, /Zoé VALOMBRE/); assert.doesNotMatch(full, PRIVATE);
            await p.evaluate(() => document.querySelectorAll('dialog.dts-list-dlg').forEach(d => d.remove())); await closeAll();
            await p.evaluate(k => localStorage.setItem(k, JSON.stringify({vivants: true})), KEY);
        });
        await t('⤓ Exporter → 🌐 Page web (.html), réglage allumé : aucun nom, aucun numéro de fiche', async () => {
            await openSpec(COLS); await p.click('.h-dg-dlg [data-dg-expdlg]'); await p.waitForSelector('dialog.ui-export[open] .ui-export-fmt[data-fmt="page"]');
            await p.click('dialog.ui-export[open] .ui-export-fmt[data-fmt="page"]');
            const [dl] = await Promise.all([p.waitForEvent('download'), p.click('dialog.ui-export[open] [data-ui-go]')]);
            const file = path.join(B.tmp, 'page-vivants.html'); await dl.saveAs(file); await dl.delete().catch(() => {});
            const html = fs.readFileSync(file, 'utf8');
            assert.match(html, /<svg/); assert.doesNotMatch(html, /MAZAUD|LACOMBE|DURAND|VALOMBRE|Zoé|Notaire/); assert.doesNotMatch(html, /\bdata-(dfa|bl)-/);
            await closeAll();
        });

        /* ═════ 3. Navigateur, consultation ═════ */
        await t('consultation : la case éteinte et grisée ; rien n’est nommé même si le réglage est allumé ; l’écran n’envoie pas ?vivants=1', async () => {
            kioskOn(true);
            const ctx = await B.browser.newContext({viewport: {width: 1280, height: 900}}), q = await ctx.newPage(), sent = [];
            try {
                q.on('request', r => { if (/action=diagram_(people|bulle)/.test(r.url())) sent.push(r.url()); });
                await q.addInitScript(k => { try { localStorage.setItem(k, JSON.stringify({vivants: true, click: true})); } catch (_) {} }, KEY);
                await q.goto(B.base);
                await q.waitForFunction(() => window.LCNDA_EXT?.diagramTheme && window.LCNDA_EXT?.diagramPeopleDialog && window.LCNDA_APP?.api, null, {timeout: 30000});
                await q.waitForLoadState('networkidle').catch(() => {}); await sleep(1000);
                assert.deepEqual(await q.evaluate(() => window.LCNDA_EXT.diagramLiving()), {}, 'pas de ?vivants=1 en consultation');
                const html = await q.evaluate(() => window.LCNDA_EXT.diagramPersoExtra.find(x => x.id === 'survol').html());
                const box = await q.evaluate(h => { const d = document.createElement('div'); d.innerHTML = h; const i = d.querySelector('[data-dts-sv="vivants"]'); return i ? {c: i.checked, d: i.disabled} : null; }, html);
                assert.deepEqual(box, {c: false, d: true}, 'éteinte en consultation');
                await q.evaluate(() => window.LCNDA_EXT.diagramPeopleDialog([1, 2, 3, 4], 'Essai'));
                await q.waitForFunction(() => { const l = document.querySelector('dialog.dfa-people[open] [data-dfa-list]'); return l && /\S/.test(l.textContent) && !l.querySelector('.ui-spinner, [class*="spinn"]'); }, null, {timeout: 10000});
                const l = await q.$eval('dialog.dfa-people[open]', d => d.textContent); assert.doesNotMatch(l, SECRET);
                const forced = await q.evaluate(() => window.LCNDA_APP.api('diagram_bulle', {ids: '2,4', vivants: '1'}).then(r => JSON.stringify(r)));
                assert.doesNotMatch(forced, SECRET, 'le serveur ignore ?vivants=1 en consultation');
                assert.ok(sent.length >= 1 && sent.every(u => !/vivants=1/.test(u.replace(/ids=2%2C4&vivants=1/, ''))), sent.join(' '));
            } finally { await ctx.close(); kioskOn(false); }
        });
        await t('aucune erreur JavaScript', async () => { assert.deepEqual(errs.filter(e => !/tile\.openstreetmap|ERR_TUNNEL|net::/.test(e)), []); });
    } finally { try { kioskOn(false); } catch (_) {} await p.evaluate(k => localStorage.removeItem(k), KEY).catch(() => {}); await B.stop(); }
    console.log(`${failed ? '✗' : '✓'} diagrammes, « Montrer aussi les vivants » : ${passed} vérifications${failed ? `, ${failed} en échec` : ''}`);
    process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
