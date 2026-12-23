'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * La colonne de gauche des Jeux ne défile jamais de côté (php -S + Playwright).
 *     node tests/test-jeux-colonne-largeur.js        (SHOTS=dossier pour garder des captures)
 * Parties gardées de plusieurs jeux (📦 Pousse-cartons, 🃏 Memory, 🔌 Câbles, 🂡 Patience, ♟️ Échecs, 2048, Qui est-ce ?…),
 * rangées « Par type » (en-têtes pliables avec leur nombre) puis « Récentes », un titre très long sans espace : à 1280 px
 * (colonne de 320 px et réglée à 240 px) et à 390 px, en clair et en sombre — la colonne n'est pas plus large que sa place,
 * aucune carte ni aucun texte ne dépasse son bord droit, les longs noms passent à la ligne (ni coupés ni « … »).
 * Cause corrigée (jeux-famille.css) : la grille de .goose-side-menu avait une colonne « auto » qui s'élargissait jusqu'au plus
 * long texte qui ne se coupe pas (l'en-tête « 📦 POUSSE-CARTONS DES ARCHIVES » en nowrap), et toutes les cartes avec elle.
 * Et la colonne des Personnes garde sa largeur (la correction ne touche que les Jeux).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');

let failures = 0;
async function t(name, fn) { try { await fn(); console.log('  ✓ ' + name); } catch (e) { failures++; console.log('  ✗ ' + name + '\n    ' + (e && e.stack || e).toString().split('\n').slice(0, 8).join('\n    ')); } }

(async () => {
    let pw; try { pw = require('/opt/node22/lib/node_modules/playwright'); } catch (_) { try { pw = require('playwright'); } catch (__) { console.log('  (Playwright absent : test sauté)'); return; } }
    const appRoot = path.resolve(__dirname, '..'), phpPath = findPhp([devBundledPhp()]);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-jeux-col-')), env = {...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1'};
    fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $p = db();
foreach ([['Jean', 'MAZAUD', 'male'], ['Marie', 'LACOMBE', 'female'], ['Pierre', 'DURAND', 'male'], ['Louise', 'VALOMBRE', 'female']] as $x)
    $p->prepare("INSERT INTO persons(first_name,last_name,gender,living_status,is_private) VALUES(?,?,?,'deceased',0)")->execute($x);
echo 'ok';`], {cwd: appRoot, encoding: 'utf8', env});
    if (r.status !== 0 || !/ok$/.test(r.stdout.trim())) { console.log('  ✗ base de test\n' + (r.stderr || r.stdout)); process.exit(1); }
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const shots = process.env.SHOTS || '';
    const browser = await pw.chromium.launch();
    console.log('🗂 La colonne des Jeux, sans défilement de côté');
    try {
        const ctx = await browser.newContext({viewport: {width: 1280, height: 900}});
        await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, rt => rt.abort());
        await ctx.addInitScript(() => { try { localStorage.setItem('genealogie-visite-guidee', JSON.stringify({never: true, done: true})); } catch (_) {} });
        const page = await ctx.newPage(), errors = [];
        page.on('pageerror', e => errors.push(String(e.message)));
        await page.goto(base);
        await page.waitForFunction(() => window.LCNDA_LAZY?.load('jeux') && window.LCNDA_APP?.state?.csrf && window.LCNDA_JEUX_FAMILLE?.KEYS?.includes('cartons'), null, {timeout: 30000});
        // des parties gardées de plusieurs jeux, deux par type pour certains, un titre très long sans espace
        const kinds = await page.evaluate(() => {
            const want = ['cartons', 'cartons', 'memory', 'cables', 'patience', 'echecs', 'j2048', 'j2048', 'quiz', 'naval'], keys = window.LCNDA_JEUX_FAMILLE.KEYS, now = Date.now();
            const list = want.filter(k => keys.includes(k)).map((k, i) => ({id: 'jf-col' + i, kind: k, created: now - i * 60000, updated: now - i * 60000, status: 'Partie en cours',
                name: i === 1 ? 'Pousse-cartons-du-13/12/2026-une-très-longue-partie-sans-aucune-espace-pour-voir' : `Partie du 13/12/2026 numéro ${i + 1} avec un nom un peu long`}));
            localStorage.setItem('lcnda-jeux-famille-v1', JSON.stringify(list));
            return list.map(g => g.kind);
        });
        assert.ok(kinds.length >= 8, 'assez de jeux connus : ' + kinds.join(','));

        const open = async ({vw, theme, tri, width}) => {
            await page.setViewportSize({width: vw, height: 900});
            await page.evaluate(async ([theme, tri, width]) => {
                if (width) localStorage.setItem('genealogie-left-column', JSON.stringify({mode: 'nouveau', style: 'boutons', width})); else localStorage.removeItem('genealogie-left-column');
                localStorage.setItem('genealogie-jeux-tri', tri); localStorage.removeItem('lcnda-jeux-tri-plies');
                document.documentElement.setAttribute('data-theme', theme); window.LCNDA_COLUMN?.apply?.();
                await window.LCNDA_APP.setModule('personnes'); await window.LCNDA_APP.setModule('jeu');
            }, [theme, tri, width]);
            await page.waitForSelector('.goose-side-menu [data-jf-open]'); await page.waitForTimeout(200);
        };
        const measure = () => page.evaluate(() => {
            const c = document.getElementById('sidebar-content'), m = c.querySelector('.goose-side-menu'), right = c.getBoundingClientRect().left + c.clientWidth;
            const label = x => `${x.tagName.toLowerCase()}.${[...x.classList].join('.')} « ${(x.textContent || '').trim().slice(0, 40)} »`;
            return {
                scroll: c.scrollWidth - c.clientWidth,
                menu: m.scrollWidth - m.clientWidth,
                past: [...c.querySelectorAll('*')].filter(x => x.getClientRects().length && x.getBoundingClientRect().right > right + .5).slice(0, 6).map(x => `${label(x)} +${Math.round(x.getBoundingClientRect().right - right)} px`),
                clipped: [...m.querySelectorAll('.side-button, .side-button *, .jeu-tri-head, .jeu-tri-head *')].filter(x => x.getClientRects().length && x.scrollWidth > x.clientWidth + 1 && x.clientWidth).slice(0, 6).map(label),
                ellipsis: [...m.querySelectorAll('.jeu-tri-head b')].filter(x => getComputedStyle(x).textOverflow === 'ellipsis' || getComputedStyle(x).whiteSpace === 'nowrap').length,
                heads: m.querySelectorAll('.jeu-tri-head').length, cards: m.querySelectorAll('[data-jf-open]').length,
                cardMax: Math.max(...[...m.querySelectorAll('.side-button')].map(b => b.getBoundingClientRect().right)) - right,
                page: document.documentElement.scrollWidth - document.documentElement.clientWidth,
            };
        });
        const cases = [];
        for (const theme of ['light', 'dark']) for (const tri of ['type', 'recent']) for (const [vw, width] of [[1280, 0], [1280, 240], [1280, 420], [390, 0]]) cases.push({vw, theme, tri, width});
        for (const c of cases) {
            await t(`${c.vw} px · colonne ${c.width || 'par défaut'} · ${c.theme === 'dark' ? 'sombre' : 'clair'} · ${c.tri === 'type' ? 'par type' : 'récentes'} : pas de défilement de côté, rien ne dépasse`, async () => {
                await open(c);
                const m = await measure();
                if (shots && c.tri === 'type' && c.theme === 'light') await page.screenshot({path: path.join(shots, `jeux-colonne-${c.vw}-${c.width || 320}.png`)});
                assert.equal(m.cards, kinds.length, 'toutes les parties sont là');
                if (c.tri === 'type') assert.ok(m.heads >= 6, 'des en-têtes par type : ' + m.heads);
                assert.equal(m.scroll, 0, 'la colonne ne défile pas de côté');
                assert.equal(m.menu, 0, 'la liste ne déborde pas');
                assert.deepEqual(m.past, [], 'rien ne dépasse le bord droit');
                assert.deepEqual(m.clipped, [], 'aucun texte coupé dans une carte ou un en-tête');
                assert.ok(m.cardMax <= .5, 'les cartes tiennent dans la colonne');
                assert.equal(m.page, 0, 'la page ne défile pas de côté');
                if (c.tri === 'type') assert.equal(m.ellipsis, 0, 'les en-têtes passent à la ligne au lieu de « … »');
            });
        }
        await t('le titre sans espace passe à la ligne (la carte grandit en hauteur, pas en largeur)', async () => {
            await open({vw: 1280, theme: 'light', tri: 'type', width: 240});
            const h = await page.evaluate(() => { const b = document.querySelector('[data-jf-open="jf-col1"] strong'); return {lines: b.getClientRects().length, h: b.getBoundingClientRect().height, fs: parseFloat(getComputedStyle(b).fontSize), w: b.scrollWidth - b.clientWidth}; });
            assert.ok(h.lines >= 2 || h.h > 1.9 * h.fs, `sur plusieurs lignes : ${h.lines} ligne(s), ${h.h} px`); assert.equal(h.w, 0);
        });
        await t('la colonne des Personnes garde sa largeur et ses cartes', async () => {
            await page.setViewportSize({width: 1280, height: 900});
            await page.evaluate(async () => { localStorage.removeItem('genealogie-left-column'); document.documentElement.setAttribute('data-theme', 'light'); window.LCNDA_COLUMN?.apply?.(); await window.LCNDA_APP.setModule('personnes'); });
            await page.waitForSelector('#sidebar-content .person-list-item');
            const m = await page.evaluate(() => { const c = document.getElementById('sidebar-content'), it = c.querySelector('.person-list-item'); return {scroll: c.scrollWidth - c.clientWidth, w: Math.round(it.getBoundingClientRect().width), cw: c.clientWidth}; });
            assert.equal(m.scroll, 0); assert.ok(m.w > m.cw - 60 && m.w <= m.cw, `largeur des cartes ${m.w} / ${m.cw}`);
        });
        await t('aucune erreur JavaScript', async () => { assert.deepEqual(errors, []); });
    } finally { await browser.close(); proc.kill(); fs.rmSync(dir, {recursive: true, force: true}); }
    console.log(failures ? `\n${failures} échec(s)` : '\nTout est bon.');
    process.exit(failures ? 1 : 0);
})();
