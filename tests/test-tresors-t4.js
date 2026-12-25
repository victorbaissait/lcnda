'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * ✨ Trésors T4 — ⤓ le menu commun « 📋 Copier · ⤓ Télécharger » (heritage-tresors-t4-formats.js) et les nouvelles destinations
 * de « 📤 Envoyer vers… » (heritage-tresors-t4-envoyer.js) :   node tests/test-tresors-t4.js
 * Arbre d'essai : tests/tresors-design-seed.php (MAZAUD, LACOMBE, DURAND, VALOMBRE ; Léa MAZAUD est vivante).
 *  - les formats proposés pour chaque sorte de contenu ; les fichiers produits ont la bonne signature (PNG, JPG, TIFF, GIF, PDF,
 *    Word, ODT, RTF, ePub, PowerPoint, Impress, Excel, Calc, CSV, JSON, GeoJSON, KML, GPX, ICS, WAV) ;
 *  - 🔒 GEDCOM : la personne vivante n'y est pas ; une liste de personnes perd les vivants et les fiches confidentielles ;
 *  - le menu s'ouvre (📋 d'abord) ; les destinations tr-* sont là ; 📌 épingler au tableau de bord (↶ Annuler) ; 🎲 le quiz ;
 *  - en consultation : ni GEDCOM ni destination qui écrit ; 390 px, anglais, thème sombre : rien ne déborde ; aucune erreur.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');
const appRoot = path.resolve(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-tresors-t4-')); fs.mkdirSync(path.join(tmp, 'media'));
const env = { ...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4' };
let failed = 0, count = 0;
const T0 = Date.now(); const t = async (name, fn) => { try { await fn(); count++; console.log('✓', name, `(${Math.round((Date.now() - T0) / 1000)} s)`); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };

(async () => {
    let pw = null; for (const m of ['playwright', '/opt/node-tools/node_modules/playwright', '/opt/node22/lib/node_modules/playwright']) { try { pw = require(m); break; } catch (_) {} }
    const phpPath = findPhp([devBundledPhp()]);
    if (!pw || !phpPath) { console.log('— Playwright ou PHP absent : sauté'); return finish(); }
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), path.join(__dirname, 'tresors-design-seed.php')], { cwd: appRoot, encoding: 'utf8', env });
    if (r.status !== 0 || !/ok$/.test(r.stdout)) throw new Error(r.stderr || r.stdout);
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pp = s.address().port; s.close(() => res(pp)); }); });
    const srv = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const browser = await pw.chromium.launch(), errors = [], mine = [];
    try {
        const ctx = await browser.newContext({ viewport: { width: 1400, height: 950 }, acceptDownloads: true });
        const watch = (page, tag) => {
            page.on('pageerror', e => { const s = `${tag} ${e.message}\n${e.stack || ''}`; errors.push(s); if (/tresors-t4/.test(e.stack || '')) mine.push(s); });
            page.on('dialog', d => { errors.push(`${tag} dialogue : ${d.message()}`); d.dismiss(); });
            page.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|net::ERR/.test(m.text())) errors.push(`${tag} ${m.text()}`); });
        };
        const page = await ctx.newPage(); watch(page, '');
        const boot = async p => { await p.goto(base); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.downloadMenu && window.LCNDA_EXT.sendTargetsT4 && window.LCNDA_EXT.tresors?.T, null, { timeout: 30000 }); };
        await boot(page);
        const closeAll = p => p.evaluate(() => { document.querySelectorAll('.ui-actmenu').forEach(m => m.remove()); document.querySelectorAll('dialog[open]').forEach(d => d.close()); });
        const ids = await page.evaluate(async () => { const tr = await window.LCNDA_EXT.tresors.T.tree(); return [...tr.byId.keys()]; });
        const lea = await page.evaluate(async () => { const tr = await window.LCNDA_EXT.tresors.T.tree(); const p = [...tr.byId.values()].find(x => /Léa/.test(window.LCNDA_EXT.tresors.T.name(x))); return p ? p.id : 0; });

        await t('les formats proposés pour chaque sorte de contenu', async () => {
            const f = await page.evaluate(() => { const X = window.LCNDA_EXT, c = document.createElement('canvas'); c.width = 40; c.height = 30;
                const ids = p => X.downloadFormats(p).map(x => x.id);
                return { image: ids({ kind: 'image', canvas: c }), svg: ids({ kind: 'svg', svg: '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"><rect width="20" height="20" fill="red"/></svg>' }),
                    text: ids({ kind: 'text', html: '<h1>MAZAUD</h1><p>Texte</p>' }), rows: ids({ kind: 'rows', rows: [['Nom', 'Année'], ['DURAND', 1850]] }),
                    places: ids({ kind: 'places', places: [{ name: 'Auch', lat: 43.6, lon: 0.58 }] }), dates: ids({ kind: 'dates', dates: [{ date: '1850-03-12', title: 'Naissance' }] }),
                    people: ids({ kind: 'people', ids: [1, 2] }), slides: ids({ kind: 'slides', slides: [{ title: 'A', lines: ['b'] }] }) }; });
            for (const x of ['png', 'jpg', 'webp', 'tiff', 'gif', 'pdf-image']) assert.ok(f.image.includes(x), 'image ' + x + ' ' + f.image);
            assert.ok(f.svg.includes('svg') && f.svg.includes('png'), 'svg ' + f.svg);
            for (const x of ['docx', 'odt', 'rtf', 'pdf', 'html', 'md', 'txt', 'epub', 'pptx', 'odp']) assert.ok(f.text.includes(x), 'text ' + x + ' ' + f.text);
            for (const x of ['csv', 'xlsx', 'ods', 'json', 'html-table', 'md-table']) assert.ok(f.rows.includes(x), 'rows ' + x + ' ' + f.rows);
            for (const x of ['gpx', 'kml', 'geojson', 'csv']) assert.ok(f.places.includes(x), 'places ' + x + ' ' + f.places);
            assert.ok(f.dates.includes('ics'), 'dates ' + f.dates); assert.ok(f.people.includes('ged'), 'people ' + f.people);
            assert.ok(f.slides.includes('pptx') && f.slides.includes('odp'), 'slides ' + f.slides);
        });

        await t('les fichiers ont la bonne signature', async () => {
            const sig = await page.evaluate(async () => { const X = window.LCNDA_EXT, c = document.createElement('canvas'); c.width = 40; c.height = 30; const g = c.getContext('2d'); g.fillStyle = '#c00'; g.fillRect(0, 0, 40, 30);
                const head = async (p, f) => { try { const b = await X.downloadAs(p, f, { quiet: true }); const u = new Uint8Array(await b.slice(0, 160).arrayBuffer()); return String.fromCharCode(...u); } catch (e) { return 'ERR ' + e.message; } };
                const txt = async (p, f) => { try { return await (await X.downloadAs(p, f, { quiet: true })).text(); } catch (e) { return 'ERR ' + e.message; } };
                const img = { kind: 'image', canvas: c, name: 'essai' }, text = { kind: 'text', html: '<h1>MAZAUD</h1><p>Une famille de Lectoure.</p><h2>LACOMBE</h2><p>Auch</p>', name: 'essai' };
                const rows = { kind: 'rows', rows: [['Nom', 'Année'], ['DURAND', 1850], ['=1+1', 'x']], name: 'essai' };
                const places = { kind: 'places', places: [{ name: 'Auch', lat: 43.6, lon: 0.58 }, { name: 'Condom', lat: 43.96, lon: 0.37 }], name: 'lieux' };
                const dates = { kind: 'dates', dates: [{ date: '1850-03-12', title: 'Naissance de Jean VALOMBRE' }], name: 'dates' };
                const ctx = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 800, 8000), buf = ctx.createBuffer(1, 800, 8000);
                const out = {};
                for (const f of ['png', 'jpg', 'tiff', 'gif', 'pdf-image']) out[f] = await head(img, f);
                for (const f of ['docx', 'odt', 'rtf', 'epub', 'pptx', 'odp']) out[f] = await head(text, f);
                out.odpMime = (await head(text, 'odp')).includes('application/vnd.oasis.opendocument.presentation');
                for (const f of ['xlsx', 'ods']) out[f] = await head(rows, f);
                out.csv = await txt(rows, 'csv'); out.json = await txt(rows, 'json');
                out.geojson = await txt(places, 'geojson'); out.kml = await txt(places, 'kml'); out.gpx = await txt(places, 'gpx'); out.ics = await txt(dates, 'ics');
                out.wav = await head({ kind: 'audio', buffer: buf, name: 'son' }, 'wav');
                return out; });
            assert.ok(sig.png.startsWith('\x89PNG'), 'png'); assert.ok(sig.jpg.startsWith('\xff\xd8'), 'jpg'); assert.ok(/^(II\*|MM\0\*)/.test(sig.tiff), 'tiff ' + sig.tiff.slice(0, 10));
            assert.ok(sig.gif.startsWith('GIF8'), 'gif ' + sig.gif.slice(0, 10)); assert.ok(sig['pdf-image'].startsWith('%PDF'), 'pdf ' + sig['pdf-image'].slice(0, 10));
            for (const f of ['docx', 'odt', 'epub', 'pptx', 'odp', 'xlsx', 'ods']) assert.ok(sig[f].startsWith('PK'), f + ' ' + sig[f].slice(0, 20));
            assert.ok(sig.odpMime, 'odp mimetype'); assert.ok(sig.rtf.startsWith('{\\rtf'), 'rtf');
            assert.ok(/DURAND/.test(sig.csv) && !/[;,]=1\+1/.test(sig.csv), 'csv ' + sig.csv);
            assert.ok(/DURAND/.test(sig.json), 'json'); assert.equal(JSON.parse(sig.geojson).features.length, 2);
            assert.ok(/<kml/.test(sig.kml) && /Auch/.test(sig.kml), 'kml'); assert.ok(/<gpx/.test(sig.gpx) && /Condom/.test(sig.gpx), 'gpx');
            assert.ok(/BEGIN:VCALENDAR/.test(sig.ics) && /VALOMBRE/.test(sig.ics), 'ics ' + sig.ics.slice(0, 200));
            assert.ok(sig.wav.startsWith('RIFF'), 'wav ' + sig.wav.slice(0, 10));
        });

        await t('🔒 GEDCOM sans la personne vivante ; les listes perdent vivants et confidentiels', async () => {
            assert.ok(lea, 'Léa trouvée');
            const ged = await page.evaluate(async ids => { const b = await window.LCNDA_EXT.downloadAs({ kind: 'people', ids, name: 'branche' }, 'ged', { quiet: true }); return b.text(); }, ids);
            assert.ok(/^0 HEAD/m.test(ged), ged.slice(0, 200));
            assert.ok(!/Léa/.test(ged), 'Léa (vivante) absente du GEDCOM');
            assert.ok(/MAZAUD/.test(ged) && /INDI/.test(ged), 'les ancêtres y sont');
            const rows = await page.evaluate(() => window.LCNDA_EXT.downloadInternals.rowsOf({ kind: 'people', people: [{ id: 1, name: 'Jean MAZAUD', by: 1820, dy: 1880 }, { id: 2, name: 'Rose DURAND', by: 1990, living: true }, { id: 3, name: 'Anne LACOMBE', by: 1850, dy: 1910, priv: true }, { id: 4, name: 'Louis VALOMBRE', by: 1975 }] }));
            const flat = JSON.stringify(rows);
            assert.ok(/Jean MAZAUD/.test(flat) && !/Rose DURAND|Anne LACOMBE|Louis VALOMBRE/.test(flat), flat);
            const sent = await page.evaluate(async lea => (await window.LCNDA_EXT.sendTargetsT4.cleanPeople({ ids: [lea, 2, 3] })).map(x => x.id), lea);
            assert.ok(!sent.includes(lea), 'cleanPeople retire Léa ' + sent);
        });

        await t('le menu ⤓ s\'ouvre, 📋 Copier d\'abord', async () => {
            await page.evaluate(() => { const b = document.createElement('button'); b.id = 't4btn'; b.textContent = '⤓'; document.body.appendChild(b); window.LCNDA_EXT.downloadMenu(b, { kind: 'rows', rows: [['Nom'], ['DURAND']], name: 'essai' }); });
            await page.waitForSelector('.ui-actmenu .ui-actmenu-i');
            const labs = await page.evaluate(() => [...document.querySelectorAll('.ui-actmenu .ui-actmenu-i')].filter(e => e.offsetParent).map(e => e.textContent.replace(/\s+/g, ' ').trim()));
            assert.ok(/Copier/.test(labs[0]), labs.join(' | ')); assert.ok(labs.some(l => /Excel/.test(l)) && labs.some(l => /CSV/.test(l)), labs.join(' | '));
            await closeAll(page);
        });

        await t('📤 les destinations tr-* sont dans ext.sendTargets', async () => {
            const s = await page.evaluate(() => { const X = window.LCNDA_EXT, keys = X.sendTargets.map(x => x.key);
                const forPeople = X.sendTargets.filter(x => (x.kinds || []).includes('people') && (() => { try { return x.ready(); } catch (_) { return false; } })()).map(x => x.key);
                return { missing: X.sendTargetsT4.keys.filter(k => !keys.includes(k)), forPeople, dup: keys.length - new Set(keys).size }; });
            assert.deepEqual(s.missing, []); assert.equal(s.dup, 0);
            for (const k of ['tr-basket', 'tr-investigation', 'tr-download', 'tr-game']) assert.ok(s.forPeople.includes(k), k + ' ' + s.forPeople);
        });

        await t('📌 épingler un tableau au tableau de bord, puis ↶ Annuler', async () => {
            // ce que montre le tableau de bord : un tableau jamais réglé est d'abord écrit tel quel (app.js keepDashboardStart), pour que « ↶ Annuler » ne reprenne que ce geste
            const blocs = () => page.evaluate(() => { const A = window.LCNDA_APP; return A.dashboardSpaceDo('', () => A.dashboardBlockSettings().widgets.map(w => [w.type, w.width, JSON.stringify(w.config || {})].join(' '))); });
            const before = await blocs();
            await page.evaluate(async () => { const tg = window.LCNDA_EXT.sendTargets.find(x => x.key === 'tr-dashboard'); await tg.run('rows', { rows: [['Nom', 'Année'], ['DURAND', '1850']], name: 'Essai T4' }, { title: 'Essai T4' }); });
            const after = await page.evaluate(() => localStorage.getItem('genealogie-dashboard-blocks') || '');
            assert.ok(/pin_outil/.test(after) && /Essai T4/.test(after), after.slice(0, 300));
            const html = await page.evaluate(() => { const D = window.LCNDA_EXT.dashboard?.pin_outil; return D ? String(D.render(0, { type: 'pin_outil', config: { kind: 'rows', title: 'Essai T4', rows: [['Nom'], ['DURAND']] } }, '6')) : ''; });
            assert.ok(/DURAND/.test(html), 'rendu ' + html.slice(0, 200));
            const undo = page.locator('.toast-region button:has-text("Annuler"), .ui-toast-btn:has-text("Annuler")').last();
            await undo.click({ timeout: 5000 });
            await page.waitForTimeout(300);
            assert.deepEqual(await blocs(), before);
            assert.doesNotMatch(await page.evaluate(() => localStorage.getItem('genealogie-dashboard-blocks') || ''), /Essai T4/);
        });

        await t('🎲 un quiz depuis un tableau à deux colonnes', async () => {
            await page.evaluate(() => { const tg = window.LCNDA_EXT.sendTargets.find(x => x.key === 'tr-game'); tg.run('rows', { rows: [['Question', 'Réponse'], ['Métier de Jean MAZAUD ?', 'laboureur'], ['Ville des LACOMBE ?', 'Auch'], ['Année de Rose DURAND ?', '1850']], name: 'Quiz T4' }, {}); });
            await page.waitForSelector('dialog.t4-game[open]', { timeout: 5000 });
            const n = await page.evaluate(() => document.querySelectorAll('dialog.t4-game[open] button').length);
            assert.ok(n >= 2, 'boutons ' + n);
            await closeAll(page);
        });

        await t('en consultation : ni GEDCOM ni destination qui écrit', async () => {
            await page.evaluate(() => document.body.classList.add('is-kiosk'));
            try {
                const s = await page.evaluate(() => { const X = window.LCNDA_EXT; return { f: X.downloadFormats({ kind: 'people', ids: [1] }).map(x => x.id),
                    ready: X.sendTargets.filter(x => /^tr-/.test(x.key)).filter(x => { try { return x.ready(); } catch (_) { return false; } }).map(x => x.key) }; });
                assert.ok(!s.f.includes('ged'), s.f.join());
                for (const k of ['tr-basket', 'tr-topic', 'tr-dashboard', 'tr-mine', 'tr-media', 'tr-map', 'tr-note', 'tr-investigation', 'tr-book', 'tr-audio']) assert.ok(!s.ready.includes(k), k + ' ' + s.ready);
            } finally { await page.evaluate(() => document.body.classList.remove('is-kiosk')); }
        });

        await t('390 px, anglais, thème sombre : le menu traduit, rien ne déborde', async () => {
            const c2 = await browser.newContext({ viewport: { width: 390, height: 844 } }), p2 = await c2.newPage(); watch(p2, '[390 en]');
            await p2.addInitScript(() => { try { localStorage.setItem('lcnda-langue', 'en'); } catch (_) {} });
            await boot(p2);
            await p2.evaluate(() => { const d = window.LCNDA_APP.readDesignSettings(); d.preset = 'dark'; localStorage.setItem('genealogie-design', JSON.stringify(d)); window.LCNDA_APP.applyDesign(); });
            await p2.evaluate(() => { const b = document.createElement('button'); b.textContent = '⤓'; b.style.cssText = 'position:fixed;right:4px;top:60px'; document.body.appendChild(b); window.LCNDA_EXT.downloadMenu(b, { kind: 'text', html: '<h1>MAZAUD</h1><p>x</p>', rows: [['a'], ['b']] }); });
            await p2.waitForSelector('.ui-actmenu .ui-actmenu-i');
            const s = await p2.evaluate(() => ({ labs: [...document.querySelectorAll('.ui-actmenu .ui-actmenu-i')].map(e => e.textContent.replace(/\s+/g, ' ').trim()),
                scroll: document.documentElement.scrollWidth - document.documentElement.clientWidth,
                fit: [...document.querySelectorAll('.ui-actmenu')].every(m => { const b = m.getBoundingClientRect(); return b.left >= -1 && b.right <= 391; }) }));
            assert.ok(s.labs.some(l => /Copy/.test(l)) && !s.labs.some(l => /Copier|Télécharg/.test(l)), s.labs.join(' | '));
            assert.equal(s.scroll, 0); assert.ok(s.fit);
            await p2.evaluate(() => { document.querySelectorAll('.ui-actmenu').forEach(m => m.remove()); window.LCNDA_EXT.sendTargets.find(x => x.key === 'tr-game').run('rows', { rows: [['Q', 'R'], ['a ?', '1'], ['b ?', '2'], ['c ?', '3']], name: 'Quiz' }, {}); });
            await p2.waitForSelector('dialog.t4-game[open]');
            const g = await p2.evaluate(() => { const d = document.querySelector('dialog.t4-game[open]'), b = d.getBoundingClientRect(); return { right: b.right, bg: getComputedStyle(d).backgroundColor }; });
            const lum = c => { const [r, gg, b] = (c.match(/[\d.]+/g) || []).map(Number); return (0.2126 * r + 0.7152 * gg + 0.0722 * b) / 255; };
            assert.ok(g.right <= 391, 'jeu ' + g.right); assert.ok(lum(g.bg) < 0.4, 'fond ' + g.bg);
            await c2.close();
        });

        await t('aucune erreur', () => {
            assert.deepEqual(mine, []);
            if (errors.length) console.log('  ' + [...new Set(errors)].slice(0, 15).join('\n  '));
            assert.deepEqual(errors, []);
        });
    } finally { await browser.close(); srv.kill(); }
    finish();
})();
function finish() { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (_) {} console.log(`${failed ? '✗' : '✓'} trésors T4 ⤓ 📤 : ${count} vérifications${failed ? `, ${failed} en échec` : ''}`); process.exit(failed ? 1 : 0); }
