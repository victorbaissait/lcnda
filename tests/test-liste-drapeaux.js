'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🚩 Drapeaux et les autres galeries de l'Enquête photo en listes de données (assets/js/app-listes-galeries.js), + les guides
 * (📚 Repères pour dater une photo, 📜 Mots anciens et latin des actes, 👔 Tenues de métier et occasions de photo) :
 *   node tests/test-liste-drapeaux.js            (SHOTS=dossier pour garder des captures)
 *  Navigateur (deux petits packs inventés, tv-flags et tv-decorations, servis comme une version GitHub — comme tests/test-galeries.js) :
 *   - enregistrées une seule fois, une par famille, chacune dans un thème connu (🚩 → 👑 Pouvoirs) ; dans Listes et dans 📊 Données ;
 *   - 🚩 sans pack : les drapeaux des pays (vignette livrée), l'offre « 📦 Installer les drapeaux des régions, villes et d'autrefois » ;
 *     installé : les drapeaux d'autrefois, régions, villes, licence, ↗ Commons et ↗ Wikidata ;
 *   - filtres : sorte, pays, 📅 Période (en usage pendant), recherche ; Noir et blanc / photo ancienne (filtres de la galerie) ;
 *     🔎 Ouvrir dans la galerie (filtrée) ; 📎 🧺 au bout des lignes ; crédits (flag-icons MIT, Wikidata CC0) ;
 *   - 🎖 Décorations : pas installé → l'écran « 📦 Installer » du moteur ; installer → ses lignes ;
 *   - les guides : toutes leurs lignes, période, recherche, 🔎 vers la galerie du groupe ;
 *   - 🕘 les versions : la colonne « Versions » (nombre), « 🕘 Versions » au bout des lignes (la frise de la galerie), l'affichage
 *     « 🕘 Toutes les versions » (une ligne par version : propriétaire, années, n°) où 📅 Période trouve la bonne version (France 1830–1958
 *     en 1900, d'après l'index livré ; Brumecourt, inventé, 3 versions dont une dépréciée) ; au départ : un drapeau par ligne ;
 *   - 🚩 tous les drapeaux, un pack par partie du monde : une offre chacun au-dessus du tableau (« 📦 Installer les drapeaux des
 *     Amériques (≈ N Mo) »…) ; tv-flags_americas (inventé) installé → ses lignes rejoignent la liste sans doublon, la colonne
 *     Continent (Amérique du Nord / du Sud) et le pays filtrent ;
 *   - mode consultation : rien à installer ; 390 px sombre : rien ne déborde ; aucune erreur JS.
 * Noms inventés (Valombre, Pré-Vert, Clairmont, Brumecourt, ordre de la Licorne d'argent, Roche-Bleue, Nouvelle-Aurore, Pinheiro-Claro).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const zlib = require('node:zlib');
const crypto = require('node:crypto');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');

const appRoot = path.resolve(__dirname, '..');
let chromium = null;
try { ({ chromium } = require('playwright')); } catch (_) { try { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); } catch (__) { chromium = null; } }
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0, passed = 0;
const t = async (name, fn) => { try { await fn(); passed++; console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };

const svg = (a, b) => 'data:image/svg+xml;base64,' + Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 3 2"><rect width="3" height="2" fill="${a}"/><rect width="1.5" height="2" fill="${b}"/></svg>`).toString('base64');
const COLS = ['q', 'nom', 'cat', 'de', 'a', 'lieu', 'pays', 'fichier', 'desc', 'iso', 'periodes'];
const pack = (family, rows, imgs) => ({ source: 'essai', licence: 'Données CC0 1.0 (Wikidata) ; images voir chaque image', url: 'https://www.wikidata.org/wiki/Wikidata:Copyright', built: '2026-11-28', family, cols: COLS, rows, imgs, cats: {}, skipped: {} });
const flagsPack = () => pack('flags', [
    ['Q900001', 'Drapeau de Valombre', 'historique', 1814, 1830, 'Valombre', 'fr', 'Flag of Valombre (1814-1830).svg', 'drapeau d’un royaume inventé'],
    ['Q900002', 'Bannière de Pré-Vert', 'region', null, null, 'Pré-Vert', 'fr', 'Flag of Pre-Vert.svg', ''],
    ['Q900003', 'Drapeau de Clairmont', 'ville', 1901, null, 'Clairmont', 'be', 'Flag of Clairmont.svg', ''],
    // les colonnes des versions (iso, périodes) : un propriétaire inventé à 3 versions, dont une dépréciée
    ['Q900005', 'Drapeau de Brumecourt', 'region', 1600, 1700, 'Brumecourt', 'lu', 'Flag of Brumecourt (1600-1700).svg', '', '', [[1600, 1700, 'n']]],
    ['Q900005', 'Drapeau de Brumecourt', 'region', 1700, 1789, 'Brumecourt', 'lu', 'Flag of Brumecourt (1700-1789).svg', '', '', [[1700, 1789, 'd']]],
    ['Q900005', 'Drapeau de Brumecourt', 'region', 1960, null, 'Brumecourt', 'lu', 'Flag of Brumecourt.svg', '', '', [[1960, null, 'p']]]], {
    'Flag of Valombre (1814-1830).svg': [svg('#ffffff', '#ff0000'), 'Public domain', 'Atelier fictif', ''],
    'Flag of Pre-Vert.svg': [svg('#0000ff', '#ffff00'), 'CC BY-SA 4.0', 'Dessinateur fictif', 'https://creativecommons.org/licenses/by-sa/4.0'],
    'Flag of Clairmont.svg': [svg('#00aa00', '#ffffff'), 'CC0', 'Graveur fictif', ''],
    'Flag of Brumecourt (1600-1700).svg': [svg('#ff0000', '#ffffff'), 'Public domain', 'Héraut fictif', ''], 'Flag of Brumecourt (1700-1789).svg': [svg('#ff0000', '#0000ff'), 'Public domain', 'Héraut fictif', ''],
    'Flag of Brumecourt.svg': [svg('#0000ff', '#ffffff'), 'CC0', 'Héraut fictif', ''] });
// un pack d'une partie du monde : un comté et une ville inventés, et Clairmont (même élément, même fichier que tv-flags : une seule ligne)
const americasPack = () => pack('flags_americas', [
    ['Q900201', 'Drapeau du comté de Roche-Bleue', 'region', 1850, null, 'État de Nouvelle-Aurore', 'us', 'Flag of Roche-Bleue County.svg', 'comté inventé', '', []],
    ['Q900202', 'Drapeau de Pinheiro-Claro', 'ville', 1890, null, 'Serra Fictícia', 'br', 'Flag of Pinheiro-Claro.svg', '', '', []],
    ['Q900003', 'Drapeau de Clairmont', 'ville', 1901, null, 'Clairmont', 'be', 'Flag of Clairmont.svg', '', '', []]], {
    'Flag of Roche-Bleue County.svg': [svg('#3366cc', '#ffffff'), 'CC0', 'Vexillologue fictif', ''], 'Flag of Pinheiro-Claro.svg': [svg('#009933', '#ffcc00'), 'Public domain', 'Prefeitura fictícia', ''],
    'Flag of Clairmont.svg': [svg('#00aa00', '#ffffff'), 'CC0', 'Graveur fictif', ''] });
const decoPack = () => pack('decorations', [
    ['Q900101', 'Ordre de la Licorne d’argent', 'ordre', 1802, null, '', 'fr', 'Licorne.svg', ''],
    ['Q900102', 'Médaille de Valombre', 'medaille', 1870, 1871, 'Valombre', 'fr', 'Medaille Valombre.svg', '']], {
    'Licorne.svg': [svg('#cccccc', '#ff0000'), 'CC0', 'Orfèvre fictif', ''], 'Medaille Valombre.svg': [svg('#ffd700', '#0000ff'), 'Public domain', 'Graveur fictif', ''] });

(async () => {
    if (!chromium) { console.log('— Playwright absent : essai sauté'); return; }
    const phpPath = findPhp([devBundledPhp()]);
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-ldg-'));
    const dir = path.join(tmp, 'data'); fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
    const gpDir = path.join(tmp, 'gp'); fs.mkdirSync(gpDir, { recursive: true });
    const man = { version: '2026-11-28', packs: {} };
    for (const [id, p] of [['tv-flags', flagsPack()], ['tv-decorations', decoPack()], ['tv-flags_americas', americasPack()]]) {
        const gz = zlib.gzipSync(Buffer.from(JSON.stringify(p)));
        fs.writeFileSync(path.join(gpDir, `${id}.json.gz`), gz);
        man.packs[id] = { name: `${id}.json.gz`, size: gz.length, sha256: crypto.createHash('sha256').update(gz).digest('hex'), built: '2026-11-28', rows: p.rows.length, licence: 'CC0 + Commons', source: 'essai' };
    }
    fs.writeFileSync(path.join(gpDir, 'telech-v-manifest.json'), JSON.stringify(man));
    const env = { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4', GENEALOGY_TEST: '1', LCNDA_TEST_GP_DIR: gpDir };
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], { cwd: appRoot, encoding: 'utf8', env }); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; };
    php(String.raw`require 'lib/paths.php'; $p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db(); $pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start) VALUES(1,'Jean','VALOMBRE','male','deceased',1)");`);
    const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const port = await freePort(), base = `http://127.0.0.1:${port}/`;
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const browser = await chromium.launch();
    try {
        for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        const p = await ctx.newPage(); const errs = [];
        p.on('pageerror', e => errs.push(e.message));
        await p.addInitScript(() => { window.LCNDA_SHEET_LAZY_OFF = true; });
        await p.goto(base);
        await p.waitForFunction(() => window.LCNDA_EXT?.dataListsEngine && window.LCNDA_EXT?.listesGaleries && window.LCNDA_EXT?.grandsPacks && window.LCNDA_APP?.state?.csrf
            && (window.LCNDA_APP.defaultListTypes || []).some(x => x[0] === 'data_epg_flags'), null, { timeout: 30000 });
        const shot = async n => { if (process.env.SHOTS) { fs.mkdirSync(process.env.SHOTS, { recursive: true }); await p.screenshot({ path: path.join(process.env.SHOTS, n) }); } };
        const count = () => p.textContent('[data-ld-count]');
        const waitCount = async (re, ms = 30000) => { await p.waitForFunction(s => new RegExp(s).test(document.querySelector('[data-ld-count]')?.textContent || ''), re.source, { timeout: ms }).catch(async e => { throw new Error(`${e.message} — ${re} — ${await p.evaluate(() => (document.querySelector('[data-ld-count]')?.textContent || '∅') + ' / ' + (document.querySelector('[data-ld-results]')?.textContent || '').slice(0, 200))}`); }); return count(); };
        const nOf = s => Number(String(s).replace(/\D/g, ''));
        const open = (id, preset = null, mod = 'listes') => p.evaluate(([i, pr, m]) => { if (window.LCNDA_APP.state.module !== m) window.LCNDA_APP.setModule(m); window.LCNDA_EXT.dataListsEngine.open(i, pr || { q: '' }); }, [id, preset, mod]);
        const pageReady = id => p.waitForSelector(`.ld-page[data-ld-page="${id}"] [data-ld-results] table, .ld-page[data-ld-page="${id}"][data-ld-missing]`, { timeout: 30000 });
        const FAMS = ['flags', 'decorations', 'processes', 'vehicles', 'coiffes', 'uniforms', 'churches', 'buildings', 'tools', 'household', 'signs', 'stamps', 'arms'];

        await t('registre : une liste par famille de galerie (13) + 3 guides, chacune une seule fois, dans un thème connu ; 🚩 Drapeaux dans 👑 Pouvoirs', async () => {
            const r = await p.evaluate(f => { const all = window.LCNDA_EXT.dataLists, TH = window.LCNDA_EXT.listesThemes, ids = [...f.map(k => 'epg_' + k), 'epg_reperes', 'tx_mots_latin', 'epg_tenues'];
                return ids.map(id => ({ id, n: all.filter(d => d.id === id).length, theme: TH.themeOf(all.find(d => d.id === id)), inListes: window.LCNDA_APP.defaultListTypes.some(x => x[0] === 'data_' + id) })); }, FAMS);
            for (const x of r) { assert.equal(x.n, 1, x.id); assert.ok(x.inListes, x.id); assert.ok(x.theme && x.theme !== 'aranger', `${x.id} : ${x.theme}`); }
            assert.equal(r.find(x => x.id === 'epg_flags').theme, 'pouvoirs');
            assert.equal(r.find(x => x.id === 'epg_reperes').theme, 'images');
        });

        await t('Listes → 🚩 Drapeaux sans pack : les drapeaux des pays (vignette livrée), « 📦 Installer les drapeaux des régions, villes et d’autrefois », crédits', async () => {
            await open('epg_flags'); await pageReady('epg_flags');
            const n = nOf(await waitCount(/^\d[\d\s  ]* lignes$/));
            assert.ok(n > 200, `${n} drapeaux`);
            const o = await p.evaluate(() => ({ crumb: document.querySelector('.ld-page .page-header')?.textContent || '', offer: document.querySelector('[data-ldg-offer]')?.textContent || '',
                btn: !!document.querySelector('[data-ldg-offer] [data-gp-install="tv-flags"]'), cred: document.querySelector('[data-ldg-cred]')?.textContent || '', mod: window.LCNDA_APP.state.module }));
            assert.equal(o.mod, 'listes'); assert.match(o.crumb, /Listes/); assert.ok(o.btn); assert.match(o.offer, /Installer les drapeaux des régions, villes et d’autrefois/);
            assert.match(o.cred, /flag-icons/); assert.match(o.cred, /MIT/); assert.match(o.cred, /CC0/);
            await open('epg_flags', { q: 'France' }); await waitCount(/^\d+ lignes?$/);
            const fr = await p.evaluate(() => [...document.querySelectorAll('.ld-table tbody tr')].map(tr => ({ t: tr.textContent, img: tr.querySelector('.ldg-th img')?.getAttribute('src') || '', acts: !!tr.querySelector('td.ld-acts [data-ld-ins]') && !!tr.querySelector('[data-ldg-gal]') })).find(x => /^\s*France/.test(x.t.replace(/[☐☑]/g, ''))));
            assert.ok(fr, 'France'); assert.match(fr.img, /assets\/vendor\/flag-icons\/4x3\/fr\.svg$/); assert.match(fr.t, /Pays/); assert.match(fr.t, /MIT/); assert.ok(fr.acts, '📎 🧺 🔎 au bout de la ligne');
            await shot('ldg-avant.png');
        });

        await t('📊 Données → 🚩 Drapeaux : la même liste, le fil d’Ariane « 📊 Données · 👑 … »', async () => {
            await open('epg_flags', null, 'donnees'); await pageReady('epg_flags'); await waitCount(/lignes$/);
            const o = await p.evaluate(() => ({ mod: window.LCNDA_APP.state.module, crumb: document.querySelector('.ld-page .page-header')?.textContent || '' }));
            assert.equal(o.mod, 'donnees'); assert.match(o.crumb, /📊 Données/); assert.match(o.crumb, /👑/);
        });

        await t('installer tv-flags depuis la liste : les drapeaux d’autrefois, régions et villes, avec licence, ↗ Commons et ↗ Wikidata', async () => {
            await open('epg_flags'); await pageReady('epg_flags'); await waitCount(/lignes$/);
            const before = nOf(await count());
            await p.click('[data-ldg-offer] [data-gp-install="tv-flags"]');
            await p.waitForSelector('[data-ldg-installed]', { timeout: 30000 });
            await waitCount(new RegExp(`^${(before + flagsPack().rows.length).toLocaleString('fr-FR').replace(/\s/g, '\\s')} lignes$`));
            await open('epg_flags', { q: 'Valombre' }); await waitCount(/^1 ligne$/);
            const r = await p.evaluate(() => { const tr = document.querySelector('.ld-table tbody tr'); return { t: tr.textContent, links: [...tr.querySelectorAll('.ld-links a')].map(a => a.getAttribute('href')), img: tr.querySelector('.ldg-th img')?.getAttribute('src') || '' }; });
            assert.match(r.t, /Drapeau de Valombre/); assert.match(r.t, /Ancien/); assert.match(r.t, /1814/); assert.match(r.t, /1830/); assert.match(r.t, /Public domain/); assert.match(r.t, /Atelier fictif/);
            assert.ok(r.links.some(h => /commons\.wikimedia\.org\/wiki\/File:Flag_of_Valombre/.test(h)), r.links.join(' '));
            assert.ok(r.links.includes('https://www.wikidata.org/wiki/Q900001')); assert.match(r.img, /^data:image\/svg\+xml;base64,/);
        });

        await t('filtres : sorte (Ancien, Ville), pays (Belgique), 📅 Période (en usage en 1820 / en 1950), recherche', async () => {
            await open('epg_flags', { crit: [{ key: 'cat', kind: 'enum', values: ['Ancien'] }] }); assert.equal(await waitCount(/^1 ligne$/), '1 ligne');
            assert.match(await p.textContent('.ld-table tbody'), /Valombre/);
            await open('epg_flags', { crit: [{ key: 'cat', kind: 'enum', values: ['Ville'] }] }); await waitCount(/^1 ligne$/); assert.match(await p.textContent('.ld-table tbody'), /Clairmont/);
            await open('epg_flags', { crit: [{ key: 'country', kind: 'enum', values: ['Belgique'] }] }); await waitCount(/^2 lignes$/);
            assert.match(await p.textContent('.ld-table tbody'), /Clairmont/);
            // les pays ont aussi leurs dates (version actuelle du dessin, assets/vendor/flag-icons/adopted.json) : la période se vérifie sans eux
            const notPays = [{ key: 'cat', kind: 'enum', values: ['Ancien', 'Ville', 'Région', 'Autre'] }];
            await open('epg_flags', { crit: notPays, period: { mode: 'in', from: 1820, to: 1820 } }); await waitCount(/^1 ligne$/); assert.match(await p.textContent('.ld-table tbody'), /Valombre/);
            await open('epg_flags', { crit: notPays, period: { mode: 'in', from: 1950, to: 1950 } }); await waitCount(/^1 ligne$/); assert.match(await p.textContent('.ld-table tbody'), /Clairmont/);
            await open('epg_flags', { crit: [{ key: 'country', kind: 'enum', values: ['Pays-Bas'] }], period: { mode: 'in', from: 1820, to: 1820 } }); await waitCount(/^1 ligne$/); // un pays dont le dessin date d'avant 1820
            await open('epg_flags', { q: 'pré-vert' }); await waitCount(/^1 ligne$/); assert.match(await p.textContent('.ld-table tbody'), /Bannière de Pré-Vert/);
            assert.ok(await p.$('[data-ld-period]'), '📅 Période'); assert.equal(await p.$('[data-ld-near]'), null, 'pas de coordonnées : pas de 📍 Autour de…');
        });

        const FR = [{ key: 'cat', kind: 'enum', values: ['Pays'] }, { key: 'country', kind: 'enum', values: ['France'] }]; // (« France » dans la recherche trouverait aussi la Réunion : « Flag of France.svg » depuis 1794)
        const FR_V = JSON.parse(fs.readFileSync(path.join(appRoot, 'assets/vendor/flag-icons/versions.json'), 'utf8')).fr.v.length;
        await t('🕘 colonne « Versions » (nombre) et « 🕘 Versions » au bout des lignes qui en ont plusieurs ; la frise s’ouvre (sans ＋ Indice hors enquête)', async () => {
            await open('epg_flags', { q: 'Brumecourt' }); await waitCount(/^3 lignes$/);
            const head = await p.$$eval('.ld-table thead th', ths => ths.map(th => th.textContent.trim()));
            assert.ok(head.some(h => /^Versions/.test(h)), head.join(' | '));
            const col = head.findIndex(h => /^Versions/.test(h));
            const rows = await p.evaluate(c => [...document.querySelectorAll('.ld-table tbody tr')].map(tr => ({ v: tr.children[c]?.textContent.trim(), btn: tr.querySelector('[data-ldg-vers]')?.textContent || '' })), col);
            assert.deepEqual(rows.map(r => r.v), ['3', '3', '3']); assert.ok(rows.every(r => /🕘 Versions/.test(r.btn)), JSON.stringify(rows));
            await open('epg_flags', { q: 'Clairmont' }); await waitCount(/^1 ligne$/);
            assert.equal(await p.$('.ld-table tbody tr [data-ldg-vers]'), null, 'une seule version : pas de 🕘');
            assert.equal(await p.evaluate(c => document.querySelector('.ld-table tbody tr').children[c].textContent.trim(), col), '1');
            await open('epg_flags', { crit: [{ key: 'cat', kind: 'enum', values: ['Pays'] }], q: 'France' }); await waitCount(/^1 ligne$/);
            assert.equal(await p.evaluate(c => document.querySelector('.ld-table tbody tr').children[c].textContent.trim(), col), String(FR_V));
            await p.click('.ld-table tbody tr [data-ldg-vers]');
            await p.waitForSelector('dialog[data-epg-versions="cc:fr"][open] [data-epg-v]', { timeout: 15000 });
            const tl = await p.evaluate(() => { const d = document.querySelector('dialog[data-epg-versions][open]'); return { n: d.querySelectorAll('[data-epg-v]').length, clue: !!d.querySelector('[data-epg-vclue]'), whens: [...d.querySelectorAll('[data-epg-when]')].map(x => x.textContent) }; });
            assert.equal(tl.n, FR_V); assert.equal(tl.clue, false); assert.ok(tl.whens.includes('1830–1958')); assert.equal(tl.whens.at(-1), '2020–…');
            await shot('ldg-versions.png');
            await p.evaluate(() => document.querySelectorAll('dialog[data-epg-versions]').forEach(d => d.close()));
        });

        await t('🕘 « Toutes les versions » : une ligne par version ; 📅 Période trouve la France de 1830–1958 en 1900, la version dépréciée de Brumecourt en 1750 ; au départ un drapeau par ligne', async () => {
            await open('epg_flags'); await pageReady('epg_flags'); const one = nOf(await waitCount(/lignes$/));
            assert.equal(await p.$eval('[data-ld-dview="flags"]', b => b.getAttribute('aria-pressed')), 'true', 'au départ : un drapeau par ligne');
            await p.click('[data-ld-dview="versions"]'); await p.waitForFunction(() => document.querySelector('[data-ld-dview="versions"]')?.getAttribute('aria-pressed') === 'true');
            await p.waitForFunction(n => Number((document.querySelector('[data-ld-count]')?.textContent || '').replace(/\D/g, '')) > n, one, { timeout: 30000 });
            const all = nOf(await count()); assert.ok(all > one + 300, `${one} → ${all}`);
            const head = await p.$$eval('.ld-table thead th', ths => ths.map(th => th.textContent.trim()).join(' | '));
            assert.match(head, /Version n°/); assert.match(head, /Années/); assert.match(head, /Rang sur Wikidata/);
            await open('epg_flags', { dview: 'versions', crit: FR, period: { mode: 'in', from: 1900, to: 1900 } }); await waitCount(/^1 ligne$/);
            const fr = await p.textContent('.ld-table tbody tr'); assert.match(fr, /France/); assert.match(fr, /1830–1958/); assert.match(fr, /Normal/);
            await open('epg_flags', { dview: 'versions', crit: FR }); assert.equal(nOf(await waitCount(/lignes?$/)), FR_V);
            await open('epg_flags', { dview: 'versions', q: 'Brumecourt' }); await waitCount(/^3 lignes$/);
            const br = await p.evaluate(() => [...document.querySelectorAll('.ld-table tbody tr')].map(tr => ({ t: tr.textContent, img: tr.querySelector('.ldg-th img')?.getAttribute('src') || '', vers: !!tr.querySelector('[data-ldg-vers]') })));
            assert.ok(br.every(x => /^data:image\/svg\+xml;base64,/.test(x.img) && x.vers), JSON.stringify(br.map(x => x.img.slice(0, 20))));
            await open('epg_flags', { dview: 'versions', q: 'Brumecourt', period: { mode: 'in', from: 1750, to: 1750 } }); await waitCount(/^1 ligne$/);
            const dep = await p.textContent('.ld-table tbody tr'); assert.match(dep, /1700–1789/); assert.match(dep, /Déprécié/);
            await open('epg_flags', { dview: 'versions', q: 'Brumecourt', period: { mode: 'in', from: 1990, to: 1990 } }); await waitCount(/^1 ligne$/); assert.match(await p.textContent('.ld-table tbody tr'), /1960–…/);
            await open('epg_flags', { dview: 'versions', crit: FR, period: { mode: 'in', from: 1900, to: 1900 } }, 'donnees'); await pageReady('epg_flags'); await waitCount(/^1 ligne$/);
            assert.equal(await p.evaluate(() => window.LCNDA_APP.state.module), 'donnees'); assert.match(await p.textContent('.ld-table tbody tr'), /1830–1958/);
            assert.ok(await p.$('[data-ld-dview="versions"][aria-pressed="true"]'), 'le choix est là aussi dans 📊 Données');
            await open('epg_flags', { q: 'Brumecourt' }); await waitCount(/^3 lignes$/); // de nouveau : un drapeau par ligne
            assert.equal(await p.$eval('[data-ld-dview="flags"]', b => b.getAttribute('aria-pressed')), 'true');
        });

        await t('Noir et blanc / photo ancienne : les filtres de la galerie sur les vignettes, retenus', async () => {
            await open('epg_flags', { q: 'Valombre' }); await waitCount(/^1 ligne$/);
            const f = () => p.evaluate(() => ({ mode: document.querySelector('.ld-page').dataset.ldgRender, filter: getComputedStyle(document.querySelector('.ldg-th img')).filter, svg: !!document.getElementById('epg-filters'), why: !document.querySelector('[data-ldg-why]').hidden }));
            assert.equal((await f()).filter, 'none');
            await p.click('[data-ldg-mode="bw"]'); let o = await f(); assert.equal(o.mode, 'bw'); assert.match(o.filter, /epg-bw/); assert.ok(o.svg); assert.equal(o.why, false);
            await p.click('[data-ldg-mode="ortho"]'); o = await f(); assert.match(o.filter, /epg-ortho/); assert.equal(o.why, true);
            await open('epg_flags', { q: 'Valombre' }); await waitCount(/^1 ligne$/); assert.match((await f()).filter, /epg-ortho/, 'retenu');
            await p.click('[data-ldg-mode="color"]'); assert.equal((await f()).filter, 'none');
        });

        await t('🔎 Ouvrir dans la galerie : la galerie des drapeaux, filtrée sur cette image', async () => {
            await open('epg_flags', { q: 'Valombre' }); await waitCount(/^1 ligne$/);
            await p.click('.ld-table tbody tr [data-ldg-gal]');
            await p.waitForSelector('dialog[data-epg="flags"][open] [data-epg-it]', { timeout: 15000 }).catch(async e => { throw new Error(e.message + ' — ' + await p.evaluate(() => [...document.querySelectorAll('dialog[open]')].map(d => d.dataset.epg + ':' + d.textContent.slice(0, 300)).join(' | '))); }); await sleep(200);
            const g = await p.evaluate(() => { const d = document.querySelector('dialog[data-epg="flags"][open]'); return { q: d.querySelector('[data-epg-q]').value, names: [...d.querySelectorAll('.epg-name')].map(b => b.textContent) }; });
            assert.equal(g.q, 'Drapeau de Valombre'); assert.deepEqual(g.names, ['Drapeau de Valombre']);
            await p.evaluate(() => document.querySelectorAll('dialog[data-epg]').forEach(d => d.close()));
            await p.click('.ld-table tbody tr [data-ld-open]'); await p.waitForSelector('dialog[data-epg="flags"][open]', { timeout: 15000 });
            await p.evaluate(() => document.querySelectorAll('dialog[data-epg]').forEach(d => d.close()));
        });

        await t('🎖 Décorations : pas installé → « 📦 Installer » du moteur ; installé → ses lignes (pas avant, licence, Wikidata)', async () => {
            await open('epg_decorations'); await pageReady('epg_decorations');
            assert.ok(await p.$('.ld-page[data-ld-page="epg_decorations"][data-ld-missing] [data-ld-install]'));
            await p.click('[data-ld-install]');
            await p.waitForSelector('.ld-page[data-ld-page="epg_decorations"] .ld-table', { timeout: 30000 });
            await waitCount(/^2 lignes$/);
            const o = await p.evaluate(() => ({ head: document.querySelector('.ld-table thead').textContent, body: document.querySelector('.ld-table tbody').textContent, wd: [...document.querySelectorAll('.ld-table .ld-links a')].map(a => a.getAttribute('href')), tools: !!document.querySelector('[data-ldg-tools] [data-ldg-mode="ortho"]') }));
            assert.match(o.head, /Pas avant/); assert.match(o.body, /Ordre de la Licorne d’argent/); assert.match(o.body, /Ordres/); assert.match(o.body, /Orfèvre fictif/);
            assert.ok(o.wd.includes('https://www.wikidata.org/wiki/Q900101')); assert.ok(o.tools, 'le rendu aussi ici');
            await open('epg_decorations', { period: { mode: 'in', from: 1871, to: 1871 } }); await waitCount(/^2 lignes$/); // la Licorne (depuis 1802) et la médaille (1870-1871)
            await open('epg_decorations', { period: { mode: 'in', from: 1900, to: 1900 } }); await waitCount(/^1 ligne$/);
        });

        await t('📚 Repères pour dater une photo : tous les sous-choix des guides, période, recherche, 🔎 vers la galerie du groupe', async () => {
            const total = await p.evaluate(() => Object.values(window.LCNDA_EXT.enquetePhotoGuidesData.DATA).reduce((n, s) => n + s.groups.reduce((m, g) => m + g.items.length, 0), 0));
            assert.ok(total > 250, String(total));
            await open('epg_reperes'); await pageReady('epg_reperes'); assert.equal(nOf(await waitCount(/lignes$/)), total);
            await open('epg_reperes', { q: 'daguerréotype' }); await waitCount(/^\d+ lignes?$/);
            const r = await p.evaluate(() => [...document.querySelectorAll('.ld-table tbody tr')].map(tr => ({ t: tr.textContent, gal: !!tr.querySelector('[data-ldg-ggal]'), wp: [...tr.querySelectorAll('.ld-links a')].map(a => a.getAttribute('href')) })));
            const dag = r.find(x => /^\W*Daguerréotype/.test(x.t)); assert.ok(dag, JSON.stringify(r)); assert.match(dag.t, /1839/); assert.ok(dag.wp.includes('https://fr.wikipedia.org/wiki/Daguerréotype'), dag.wp.join(' ')); assert.ok(dag.gal);
            await open('epg_reperes', { q: 'daguerréotype', period: { mode: 'in', from: 1830, to: 1830 } }); await waitCount(/^0 lignes$|^Rien|lignes?$/);
            assert.ok(!/Daguerréotype/.test(await p.textContent('[data-ld-results]')), 'pas avant 1839');
            await open('epg_reperes', { q: 'daguerréotype' }); await waitCount(/lignes?$/);
            await p.click('.ld-table tbody tr [data-ldg-ggal]'); await p.waitForSelector('dialog[data-epg="processes"][open]', { timeout: 15000 });
            await p.evaluate(() => document.querySelectorAll('dialog[data-epg]').forEach(d => d.close()));
        });

        await t('📜 Mots anciens et latin des actes · 👔 Tenues de métier et occasions de photo : toutes leurs lignes, avec leur source', async () => {
            const n = await p.evaluate(() => ({ mots: window.LCNDA_EXT.txPlus2Data.MOTS.length, la: window.LCNDA_AIDE_LANGS.find(l => l.code === 'la').entries.length, ten: Object.values(window.LCNDA_EXT.enquetePhotoSuite.GUIDES).reduce((s, g) => s + g.items.length, 0) }));
            await open('tx_mots_latin'); await pageReady('tx_mots_latin'); assert.equal(nOf(await waitCount(/lignes$/)), n.mots + n.la, JSON.stringify(n));
            await open('tx_mots_latin', { q: 'baptizavi' }); await waitCount(/lignes?$/); assert.match(await p.textContent('.ld-table tbody tr'), /baptizavi\s*j’ai baptisé/);
            assert.ok(await p.$('.ld-table .ld-links a[href^="https://www.familysearch.org/"]'));
            await open('tx_mots_latin', { q: 'laboureur' }); await waitCount(/lignes?$/); assert.ok(await p.$('.ld-table .ld-links a[href="https://fr.wikipedia.org/wiki/Laboureur"]'));
            await open('epg_tenues'); await pageReady('epg_tenues'); assert.equal(nOf(await waitCount(/lignes$/)), n.ten);
            await open('epg_tenues', { q: 'forgeron' }); await waitCount(/^1 ligne$/); assert.match(await p.textContent('.ld-table tbody'), /Tablier de cuir/);
        });

        await t('🚩 packs des parties du monde : une offre chacun ; tv-flags_americas installé → ses lignes, sans doublon ; Continent et pays filtrent', async () => {
            await open('epg_flags'); await pageReady('epg_flags'); await waitCount(/lignes$/);
            const before = nOf(await count());
            const ids = await p.evaluate(() => window.LCNDA_EXT.enquetePhotoGalleries.FLAG_PACKS.map(m => m.id));
            const o = await p.evaluate(() => { const box = document.querySelector('[data-ldg-tools] [data-ldg-more]'); return { ids: [...(box?.querySelectorAll('[data-gp-install]') || [])].map(b => b.dataset.gpInstall), labels: [...(box?.querySelectorAll('[data-gp-install]') || [])].map(b => b.textContent.trim()), installed: !!document.querySelector('[data-ldg-installed]') }; });
            assert.deepEqual(o.ids, ids); assert.ok(o.labels.includes('📦 Installer les drapeaux des Amériques (≈ 54 Mo)'), o.labels.join(' | ')); assert.ok(o.labels.some(l => /^📦 Installer les drapeaux d’Asie \(≈ \d+ Mo\)$/.test(l)), o.labels.join(' | '));
            assert.ok(o.installed, 'tv-flags : toujours « Pack installé »');
            await p.click('[data-ldg-more] [data-gp-install="tv-flags_americas"]');
            await p.waitForSelector('[data-ldg-more] [data-epg-pk="tv-flags_americas"].is-on', { timeout: 30000 });
            assert.equal(nOf(await waitCount(new RegExp(`^${(before + 2).toLocaleString('fr-FR').replace(/\s/g, '\\s')} lignes$`))), before + 2, 'deux lignes de plus (Clairmont : déjà là)');
            assert.match(await p.textContent('[data-ldg-more] [data-epg-pk="tv-flags_americas"]'), /Drapeaux des Amériques · 2 images/);
            assert.equal(await p.$$eval('[data-ldg-more] [data-gp-install]', bs => bs.length), ids.length - 1);
            await open('epg_flags', { q: 'Clairmont' }); await waitCount(/^1 ligne$/);
            await open('epg_flags', { q: 'Roche-Bleue' }); await waitCount(/^1 ligne$/);
            const r = await p.textContent('.ld-table tbody tr'); assert.match(r, /Région/); assert.match(r, /Amérique du Nord/); assert.match(r, /État de Nouvelle-Aurore/); assert.match(r, /Vexillologue fictif/);
            await open('epg_flags', { crit: [{ key: 'cont', kind: 'enum', values: ['Amérique du Sud'] }, { key: 'cat', kind: 'enum', values: ['Ville'] }] }); await waitCount(/^1 ligne$/);
            assert.match(await p.textContent('.ld-table tbody'), /Pinheiro-Claro/);
            await open('epg_flags', { crit: [{ key: 'country', kind: 'enum', values: ['États-Unis'] }, { key: 'cat', kind: 'enum', values: ['Région'] }] }); await waitCount(/^1 ligne$/);
            assert.match(await p.textContent('.ld-table tbody'), /Roche-Bleue/);
            await open('epg_flags', { dview: 'versions', q: 'Roche-Bleue' }); await waitCount(/^1 ligne$/);
            await open('epg_flags', { q: 'Brumecourt' }); await waitCount(/^3 lignes$/);
        });

        await t('mode consultation : pas de « 📦 Installer », pas de 🗑 ; les lignes se lisent, 📎 🧺 éteints', async () => {
            await p.evaluate(() => document.body.classList.add('is-kiosk'));
            await open('epg_flags'); await pageReady('epg_flags'); await waitCount(/lignes$/);
            const o = await p.evaluate(() => ({ rm: !!document.querySelector('[data-ldg-tools] [data-gp-remove]'), ins: document.querySelector('[data-ld-ins]')?.disabled }));
            assert.equal(o.rm, false); assert.equal(o.ins, true);
            await open('epg_processes'); await pageReady('epg_processes');
            assert.ok(await p.$('.ld-page[data-ld-missing]')); assert.equal(await p.$('[data-ld-install]'), null);
            await p.evaluate(() => document.body.classList.remove('is-kiosk'));
        });

        await t('390 px, sombre : la page ne déborde pas, les lignes en cartes avec la vignette', async () => {
            await p.setViewportSize({ width: 390, height: 844 }); await p.emulateMedia({ colorScheme: 'dark' });
            await open('epg_flags', { q: 'a' }); await pageReady('epg_flags'); await waitCount(/lignes?$/); await sleep(300);
            const o = await p.evaluate(() => { const tr = document.querySelector('.ld-table tbody tr'), img = tr.querySelector('.ldg-th img').getBoundingClientRect();
                return { doc: document.documentElement.scrollWidth, cards: getComputedStyle(tr).display, img: img.width > 10 && img.right <= window.innerWidth,
                    bad: [...document.querySelectorAll('[data-ldg-tools] *')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > window.innerWidth + 1 || r.left < -1); }).map(e => e.className || e.tagName).slice(0, 5) }; });
            assert.ok(o.doc <= 391, JSON.stringify(o)); assert.equal(o.cards, 'grid'); assert.ok(o.img); assert.deepEqual(o.bad, []);
            await shot('ldg-390.png');
        });

        await t('aucune erreur JS', async () => { assert.deepEqual(errs, []); });
    } finally { await browser.close(); proc.kill(); fs.rmSync(tmp, { recursive: true, force: true }); }
    console.log(fails ? `\n${fails} échec(s), ${passed} réussi(s)` : `\nTout est bon (${passed}).`);
    process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
