'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * ✨ Trésors — ⚙ « Réglages de ce trésor » (assets/js/heritage-tresors-t1-reglages.js, tresors-t1.css) :   node tests/test-tresors-t1.js
 * L'arbre d'essai du design (tests/tresors-design-seed.php : 7 générations, MAZAUD, LACOMBE, DURAND, VALOMBRE).
 *  - le panneau s'ouvre depuis le ⋯ de l'en-tête et le clic droit de la carte ; « Ce trésor » / « Tous les trésors » ;
 *  - le noyau commun suit : famille de la personne de départ, côté, générations, période, qui on montre, dates, noms, lieux ;
 *  - version enfants, langue d'un trésor (et retour à la langue de l'app), réglages tout prêts (enregistrer, poser, supprimer + ↶),
 *    figer / toujours à jour, ce qui part au partage (ext.tresorShareClean), ↶ Annuler, ↺ Remettre comme au départ ;
 *  - 390 px en thème sombre et en anglais : le panneau en bas, rien ne déborde ; en consultation : rien pour le changer ; aucune erreur.
 * TRP_ALL=1 : ouvre tous les trésors et écrit ceux qui suivent les réglages (et ceux qui ne peuvent pas).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');
const appRoot = path.resolve(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-tresors-t1-')); fs.mkdirSync(path.join(tmp, 'media'));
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
    const browser = await pw.chromium.launch(), errors = [];
    try {
        const ctx = await browser.newContext({ viewport: { width: 1400, height: 950 } });
        const page = await ctx.newPage();
        page.on('pageerror', e => errors.push(e.message)); page.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); });
        page.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errors.push(m.text()); });
        const boot = async () => { await page.goto(base); await page.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.tresors && window.LCNDA_EXT.tresorPrefs && window.LCNDA_EXT.tresorFeatures?.length > 20, null, { timeout: 30000 }); };
        await boot();
        await page.evaluate(() => { localStorage.setItem('genealogie-menu-tresors', '1'); window.LCNDA_APP.applyMenuOrder?.(); });
        const open = async key => { await page.evaluate(k => window.LCNDA_EXT.tresors.open(k), key); await page.waitForSelector(`[data-tr-page="${key}"] [data-tr-body] > *`, { timeout: 15000 }); await page.waitForTimeout(500); };
        const panel = async () => {
            if (await page.$('.trp-pop')) return;
            await page.click('[data-tr-page] .page-header details.ui-ph-more > summary');
            await page.locator('.ui-actmenu .ui-actmenu-i:visible', { hasText: /Réglages de ce trésor|Settings for this treasure/ }).first().click();
            await page.waitForSelector('.trp-pop .trp-body');
        };
        const store = () => page.evaluate(() => JSON.parse(localStorage.getItem('genealogie-tresors-reglages') || '{}'));
        /** ce que voit le trésor ouvert : le nombre de personnes, et quelques aides du noyau commun */
        const seen = () => page.evaluate(async () => { const T = window.LCNDA_EXT.tresors.T, tr = await T.tree();
            const p = tr.people.find(x => x.bd && !x.living) || tr.people[0];
            return { n: tr.people.length, start: T.start(tr)?.name, date: T.dateFr('1890-03-12'), on: T.on('1890-03-12'), name: T.name(p), names: tr.people.map(x => x.name), life: T.life(p), dangling: tr.people.filter(x => (x.father && !tr.byId.has(x.father)) || (x.mother && !tr.byId.has(x.mother))).length }; });
        const segClick = async (k, v) => { await page.click(`.trp-pop [data-trp-set="${k}"][data-v="${v}"]`); await page.waitForTimeout(450); };
        const closePanel = async () => { if (await page.$('.trp-pop')) await page.click('.trp-pop [data-trp-close]'); };
        const KEY = 'prenoms-sauts';

        let all0 = null;
        await t('⚙ le panneau s’ouvre depuis le ⋯ de l’en-tête ; « Ce trésor suit : … »', async () => {
            await open(KEY); all0 = await seen();
            assert.ok(all0.n > 100, 'arbre d’essai : ' + all0.n);
            await panel();
            const txt = await page.$eval('.trp-pop', e => e.textContent);
            for (const w of ['La famille montrée', 'Qui on montre', 'Sujets délicats', 'Dates et lieux', 'Noms', 'Version enfants', 'Langue de ce trésor', 'Figer ou mettre à jour', 'Ce qui part au partage', 'Mes réglages tout prêts']) assert.ok(txt.includes(w), w);
            assert.match(await page.$eval('.trp-pop [data-trp-follow]', e => e.textContent), /Ce trésor suit : .*les personnes/);
            assert.ok(Array.isArray(await page.evaluate(() => window.LCNDA_EXT.tresorPanelSections)), 'ext.tresorPanelSections');
        });
        await t('1 la famille de la personne de départ, côté du père, 3 générations : le trésor voit moins de monde, sans lien cassé', async () => {
            await segClick('qui', 'famille');
            await page.waitForSelector(`[data-tr-page="${KEY}"] [data-tr-body] > *`);
            const fam = await seen(); assert.ok(fam.n <= all0.n, `${fam.n} / ${all0.n}`);
            await segClick('side', 'pere'); const pere = await seen(); assert.ok(pere.n < fam.n, `père ${pere.n} < ${fam.n}`);
            await page.fill('.trp-pop [data-trp-num="gens"]', '2'); await page.dispatchEvent('.trp-pop [data-trp-num="gens"]', 'change'); await page.waitForTimeout(450);
            const g2 = await seen(); assert.ok(g2.n < pere.n, `2 générations ${g2.n} < ${pere.n}`); assert.equal(g2.dangling, 0);
            assert.equal(g2.start, 'Léa MAZAUD');
            const s = await store(); assert.deepEqual({ qui: s[KEY].qui, side: s[KEY].side, gens: s[KEY].gens }, { qui: 'famille', side: 'pere', gens: 2 });
            // ↶ Annuler : 3 générations → côté du père seulement
            await page.click('.trp-pop [data-trp-undo]'); await page.waitForTimeout(450);
            assert.equal((await store())[KEY].gens, undefined); assert.equal((await seen()).n, pere.n);
        });
        await t('2 qui on montre : sans les cousins ni les conjoints, sans les vivants', async () => {
            const before = (await seen()).n;
            await page.click('.trp-pop [data-trp-bool="cousins"]'); await page.waitForTimeout(400);
            await page.click('.trp-pop [data-trp-bool="spouses"]'); await page.waitForTimeout(400);
            const a = await seen(); assert.ok(a.n < before, `${a.n} < ${before}`);
            await page.click('.trp-pop [data-trp-bool="living"]'); await page.waitForTimeout(400);
            const b = await seen(); assert.ok(b.n < a.n, 'vivants retirés');
            assert.ok(!(await page.evaluate(async () => (await window.LCNDA_EXT.tresors.T.tree()).people.some(p => p.living))));
        });
        await t('4 + 5 dates courtes, l’âge, noms en MAJUSCULES, prénom usuel, NOM Prénom', async () => {
            await segClick('dates', 'short'); assert.equal((await seen()).date, '12/03/1890');
            await segClick('dates', 'year'); const y = await seen(); assert.equal(y.date, '1890'); assert.equal(y.on, 'en 1890');
            await page.click('.trp-pop [data-trp-bool="age"]'); await page.waitForTimeout(400); assert.match((await seen()).life, /\(\d+ ans\)/);
            await segClick('order', 'lf'); const n = await seen(); assert.ok(n.names.includes('MAZAUD Léa') || n.names.some(x => /^MAZAUD /.test(x)), n.names.slice(0, 3).join(' | '));
            await segClick('last', 'title'); assert.ok((await seen()).names.some(x => /^Mazaud /.test(x)));
            // la page du trésor montre bien ce que le noyau donne (les prénoms : relus à chaque réglage)
            assert.ok(await page.$(`[data-tr-page="${KEY}"] [data-tr-body] > *`));
        });
        await t('↺ Remettre comme au départ, avec ↶ Annuler', async () => {
            await page.click('.trp-pop .trp-bar [data-trp-reset]'); await page.waitForTimeout(450);
            assert.equal((await store())[KEY], undefined); assert.equal((await seen()).n, all0.n);
            await page.locator('.undo-toast button, [data-undo], .toast button', { hasText: /Annuler/ }).first().click().catch(() => {});
            await page.waitForTimeout(500);
            assert.ok((await store())[KEY], 'remis par ↶ Annuler');
            await page.click('.trp-pop .trp-bar [data-trp-reset]'); await page.waitForTimeout(450);
        });
        await t('1 « Tous les trésors » : un réglage commun, et l’exception de ce trésor', async () => {
            await segClick('_scope', '_tous'); await segClick('dates', 'year');
            assert.equal((await store())._tous.dates, 'year'); assert.equal((await seen()).date, '1890');
            await segClick('_scope', KEY); await segClick('dates', 'long');
            assert.equal((await seen()).date, '12 mars 1890');
            assert.equal(await page.evaluate(() => window.LCNDA_EXT.tresorPrefs('metiers-lignee').dates), 'year', 'un autre trésor suit le commun');
            await segClick('_scope', '_tous'); await page.click('.trp-pop .trp-bar [data-trp-reset]'); await page.waitForTimeout(400);
            await segClick('_scope', KEY); await page.click('.trp-pop .trp-bar [data-trp-reset]'); await page.waitForTimeout(400);
            assert.deepEqual(await store(), {});
        });
        await t('6 version enfants : sujets délicats cachés, années seules, texte plus grand', async () => {
            await page.click('.trp-pop [data-trp-bool="kids"]'); await page.waitForTimeout(700);
            const p = await page.evaluate(() => window.LCNDA_EXT.tresorPrefs('prenoms-sauts'));
            assert.deepEqual([p.kids, p.wars, p.ills, p.kidsDead, p.dates, p.first], [true, true, true, true, 'year', 'usual']);
            assert.ok(await page.$(`[data-tr-page="${KEY}"].trp-kids`)); assert.equal((await seen()).date, '1890');
            await page.click('.trp-pop [data-trp-bool="kids"]'); await page.waitForTimeout(600);
        });
        await t('10 mes réglages tout prêts : enregistrer, poser, supprimer (↶ Annuler)', async () => {
            await segClick('last', 'upper');
            await page.fill('.trp-pop [data-trp-pname]', 'Pour la cousinade'); await page.click('.trp-pop [data-trp-psave]'); await page.waitForTimeout(300);
            const prof = await page.evaluate(() => JSON.parse(localStorage.getItem('genealogie-tresors-profils')));
            assert.deepEqual(prof, [{ name: 'Pour la cousinade', p: { last: 'upper' } }]);
            await page.click('.trp-pop .trp-bar [data-trp-reset]'); await page.waitForTimeout(400);
            await page.click('.trp-pop [data-trp-prof="0"]'); await page.waitForTimeout(400); assert.equal((await store())[KEY].last, 'upper');
            await page.click('.trp-pop [data-trp-ready="enfants"]'); await page.waitForTimeout(400); assert.equal((await store())[KEY].kids, true);
            await page.click('.trp-pop [data-trp-prof-del="0"]'); await page.waitForTimeout(300);
            assert.equal(await page.evaluate(() => localStorage.getItem('genealogie-tresors-profils')), null);
            await page.click('.trp-pop .trp-bar [data-trp-reset]'); await page.waitForTimeout(400);
        });
        await t('12 figer : la copie de l’arbre est gardée, le trésor ne bouge plus ; « Toujours à jour » la jette', async () => {
            await segClick('_fige', '1'); await page.waitForTimeout(600);
            assert.match((await store())[KEY].fige, /^\d{4}-\d{2}-\d{2}$/);
            await page.waitForFunction(() => /Copie de l’arbre gardée/.test(document.querySelector('.trp-pop')?.textContent || ''));
            // une personne de plus dans la base : le trésor figé ne la voit pas
            await page.evaluate(async () => { await window.LCNDA_APP.api('save_person', {}, { method: 'POST', body: { first_name: 'Rose', last_name: 'VALOMBRE', gender: 'female', living_status: 'deceased' } }).catch(() => null); window.dispatchEvent(new Event('lcnda:data-changed')); });
            const live = await page.evaluate(async () => (await window.LCNDA_EXT.tresors.T.api('tresor_tree')).people.length);
            const fz = (await seen()).n;
            assert.equal(fz, all0.n, `figé : ${fz} (base : ${live})`);
            await segClick('_fige', ''); await page.waitForTimeout(500);
            assert.equal((await store())[KEY], undefined); assert.equal((await seen()).n, live);
        });
        await t('15 ce qui part au partage : années seules, sans lieux, sans photos (📤 Envoyer vers… et le fichier de partage)', async () => {
            await page.click('.trp-pop [data-trp-bool="shPhotos"]'); await page.waitForTimeout(300);
            await segClick('shDates', 'year'); await segClick('shLieux', 'none');
            const out = await page.evaluate(() => window.LCNDA_EXT.tresorShareClean('text', { html: '<p>Née le 12 mars 1890 à Lectoure.</p><p><img src="media/x.jpg"></p>' }));
            assert.ok(!/img/.test(out.html) && !/Lectoure/.test(out.html) && /en 1890/.test(out.html) && !/mars/.test(out.html), out.html);
            const rows = await page.evaluate(() => window.LCNDA_EXT.tresorShareClean('rows', { rows: [['Nom', 'Naissance'], ['Léa', '12/03/1990']] }));
            assert.deepEqual(rows.rows, [['Nom', 'Naissance'], ['Léa', '1990']]);
            // hors d'un trésor : rien ne change
            assert.equal(await page.evaluate(() => window.LCNDA_EXT.tresorShareClean('text', { html: '<p>12 mars 1890</p>' }, '')).then(x => x.html), '<p>12 mars 1890</p>');
            for (const [f, s] of [['heritage-envoyer.js', 'tresorShareClean'], ['heritage-tresors-papiers.js', "tresorShareClean('people'"]]) assert.ok(fs.readFileSync(path.join(appRoot, 'assets/js', f), 'utf8').includes(s), f);
            await page.click('.trp-pop .trp-bar [data-trp-reset]'); await page.waitForTimeout(400);
        });
        await t('7 la langue d’un trésor : l’app passe en anglais le temps du trésor, puis revient', async () => {
            await page.selectOption('.trp-pop [data-trp-text="lang"]', 'en'); await page.waitForTimeout(900);
            assert.equal(await page.evaluate(() => window.LCNDA_I18N.lang), 'en');
            await closePanel();
            await page.click('[data-tr-home]'); await page.waitForTimeout(500);
            assert.equal(await page.evaluate(() => window.LCNDA_I18N.lang), 'fr');
            assert.equal(await page.evaluate(() => localStorage.getItem('lcnda-langue')), null, 'le choix de langue de l’app ne bouge pas');
            await open(KEY); assert.equal(await page.evaluate(() => window.LCNDA_I18N.lang), 'en');
            await page.evaluate(() => { localStorage.removeItem('genealogie-tresors-reglages'); }); await page.click('[data-tr-home]'); await page.waitForTimeout(400);
            assert.equal(await page.evaluate(() => window.LCNDA_I18N.lang), 'fr');
        });
        await t('⚙ clic droit sur la carte du trésor → « Réglages de ce trésor… »', async () => {
            await page.click(`[data-tr-cell="${KEY}"] [data-tr-open]`, { button: 'right' });
            await page.locator('.ui-actmenu-i:visible, [role=menuitem]:visible', { hasText: 'Réglages de ce trésor' }).first().click();
            await page.waitForSelector(`[data-tr-page="${KEY}"]`); await page.waitForSelector('.trp-pop .trp-body');
            await closePanel();
        });
        await t('390 px, thème sombre, en anglais : le panneau en bas, rien ne déborde', async () => {
            await page.evaluate(() => { localStorage.setItem('lcnda-langue', 'en'); const d = window.LCNDA_APP.readDesignSettings(); d.preset = 'dark'; localStorage.setItem('genealogie-design', JSON.stringify(d)); });
            await page.setViewportSize({ width: 390, height: 844 }); await boot(); await open(KEY); await panel();
            const b = await page.$eval('.trp-pop', e => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, bg: getComputedStyle(e).backgroundColor }; });
            assert.ok(b.l >= 0 && b.r <= 390 && b.b <= 844 && b.t > 150, JSON.stringify(b));
            assert.notEqual(b.bg, 'rgb(255, 255, 255)', 'sombre');
            assert.match(await page.$eval('.trp-pop .trp-head b', e => e.textContent), /Settings for this treasure/);
            const over = await page.evaluate(() => { const out = []; document.querySelectorAll('.trp-pop *').forEach(e => { const r = e.getBoundingClientRect(), box = e.closest('.trp-pop').getBoundingClientRect(); if (r.width && r.right > box.right + 1) out.push(e.tagName + '.' + e.className); }); return { scroll: document.documentElement.scrollWidth - document.documentElement.clientWidth, out: out.slice(0, 5) }; });
            assert.deepEqual(over, { scroll: 0, out: [] });
            await closePanel();
            await page.evaluate(() => { localStorage.removeItem('lcnda-langue'); localStorage.removeItem('genealogie-design'); });
            await page.setViewportSize({ width: 1400, height: 950 }); await boot();
        });
        await t('consultation : rien pour changer les réglages, et pas de copie figée', async () => {
            await open(KEY);
            await page.evaluate(() => document.body.classList.add('is-kiosk'));
            assert.equal(await page.evaluate(k => window.LCNDA_EXT.tresorPanel(k), KEY), null);
            await open(KEY); assert.equal(await page.$('[data-tr-page] [data-trp-open]'), null);
            await page.evaluate(() => document.body.classList.remove('is-kiosk'));
        });
        await t('les clés sont dans 💾 Réglages enregistrés, le défaut du site et l’inventaire', () => {
            for (const f of ['api.php', 'assets/js/app.js', 'docs/reglages-inventaire.md']) { const s = fs.readFileSync(path.join(appRoot, f), 'utf8'); assert.ok(s.includes('genealogie-tresors-reglages') && s.includes('genealogie-tresors-profils'), f); }
        });
        if (process.env.TRP_ALL) await t('tous les trésors : ceux qui suivent les réglages', async () => {
            const keys = await page.evaluate(() => window.LCNDA_EXT.tresorFeatures.filter(f => !f.mine).map(f => [f.key, f.title, f.group]));
            const res = [];
            for (const [k, title] of keys) {
                try { await page.evaluate(x => window.LCNDA_EXT.tresors.open(x), k); await page.waitForSelector(`[data-tr-page="${k}"] [data-tr-body] > *`, { timeout: 8000 }); await page.waitForTimeout(250); } catch (_) {}
                const u = await page.evaluate(x => [...(window.LCNDA_EXT.tresorPrefs.usage[x] || [])], k);
                res.push({ key: k, title, use: u });
            }
            fs.writeFileSync(process.env.TRP_ALL_OUT || path.join(os.tmpdir(), 'trp-all.json'), JSON.stringify(res, null, 1));
            console.log(`  ${res.filter(x => x.use.includes('personnes')).length} / ${res.length} trésors suivent (lisent l'arbre commun)`);
        });
        await t('aucune erreur dans la page', () => assert.deepEqual(errors, []));
    } finally { await browser.close(); srv.kill(); }
    finish();
})();
function finish() { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (_) {} console.log(`${failed ? '✗' : '✓'} réglages des trésors : ${count} vérifications${failed ? `, ${failed} en échec` : ''}`); process.exit(failed ? 1 : 0); }
