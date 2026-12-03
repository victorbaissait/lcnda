'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * ✨ Trésors — 🎨 Créer et fabriquer, lot 2 (assets/js/heritage-tresors-creer2.js) :   node tests/test-tresors-creer2.js
 *   🛡️ le blason de la famille · 📮 la carte postale ancienne · 📣 l'affiche de la réunion · 📆 le calendrier à imprimer ·
 *   🎬 le petit film de l'ancêtre (depuis « Une vie en diaporama ») · ✉️ la capsule temporelle (Lettres aux descendants, ↶).
 * Le petit arbre de tests/tresors-seed.php ; chaque trésor s'ouvre, marche, ne déborde pas à 390 px, sans erreur dans la console ;
 * en consultation, rien ne s'écrit. TRESORS_SHOTS=dossier : une capture par trésor.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');
const appRoot = path.resolve(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-tresors-c2-')); fs.mkdirSync(path.join(tmp, 'media'));
const env = { ...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1' };
const SHOTS = process.env.TRESORS_SHOTS || '';
let failed = 0, count = 0;
const only = process.env.TRESORS_ONLY || '';
const t = async (name, fn) => { if (only && !name.includes(only) && !/aucune erreur/.test(name)) return; try { await fn(); count++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };

(async () => {
    let pw = null; for (const m of ['playwright', '/opt/node-tools/node_modules/playwright']) { try { pw = require(m); break; } catch (_) {} }
    const phpPath = findPhp([devBundledPhp()]);
    if (!pw || !phpPath) { console.log('— Playwright ou PHP absent : sauté'); return finish(); }
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), path.join(__dirname, 'tresors-seed.php')], { cwd: appRoot, encoding: 'utf8', env });
    if (r.status !== 0 || !/ok$/.test(r.stdout)) throw new Error(r.stderr || r.stdout);
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pp = s.address().port; s.close(() => res(pp)); }); });
    const srv = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const browser = await pw.chromium.launch(), errors = [];
    try {
        const ctx = await browser.newContext({ viewport: { width: 1400, height: 950 }, acceptDownloads: true });
        const page = await ctx.newPage();
        page.on('pageerror', e => errors.push(e.message)); page.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); });
        page.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|tile\.openstreetmap|osm/.test(m.text())) errors.push(m.text()); });
        const boot = async () => { await page.goto(base); await page.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.tresors && window.LCNDA_EXT.tresorFeatures?.some(f => f.key === 'blason') && window.LCNDA_EXT.vectorInternals?.makeBlason, null, { timeout: 30000 }); };
        await boot();
        await page.evaluate(() => { localStorage.setItem('genealogie-menu-tresors', '1'); window.LCNDA_APP.applyMenuOrder?.(); });
        const open = async key => { await page.evaluate(k => window.LCNDA_EXT.tresors.open(k), key); await page.waitForSelector(`[data-tr-page="${key}"] [data-tr-body] > *`, { timeout: 15000 }); await page.waitForTimeout(400); };
        const api = (action, q = {}) => page.evaluate(([a, qq]) => window.LCNDA_APP.api(a, qq), [action, q]);
        const post = (action, body) => page.evaluate(([a, b]) => window.LCNDA_EXT.tresors.T.post(a, b), [action, body]);
        const shot = async name => { if (!SHOTS) return; fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, name + '.png'), fullPage: false }); };
        const undo = async () => { await page.locator('.ui-toast button', { hasText: 'Annuler' }).last().click(); await page.waitForTimeout(600); };
        /** rien ne dépasse à droite à 390 px (la page, et chaque élément du corps du trésor) */
        const narrow = async key => {
            await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(400);
            const r2 = await page.evaluate(k => { const doc = document.documentElement, out = [];
                const W = doc.clientWidth; document.querySelectorAll(`[data-tr-page="${k}"] *`).forEach(e => { const b = e.getBoundingClientRect(); if (b.width && b.right > W + 1 && !e.closest('svg') && !e.closest('details:not([open]) > :not(summary)') && getComputedStyle(e).position !== 'fixed') out.push(`${e.tagName}.${e.className || ''} ${Math.round(b.right)}`); });
                return { scroll: doc.scrollWidth - doc.clientWidth, over: out.slice(0, 5) }; }, key);
            await page.setViewportSize({ width: 1400, height: 950 }); await page.waitForTimeout(200);
            assert.ok(r2.scroll <= 1, `${key} : la page déborde de ${r2.scroll} px`); assert.deepEqual(r2.over, [], `${key} : éléments qui dépassent`);
        };

        await t('les quatre nouveaux trésors sont dans « 🎨 Créer et fabriquer », sans doublon de clé', async () => {
            const r2 = await page.evaluate(() => { const F = window.LCNDA_EXT.tresorFeatures, keys = F.map(f => f.key); return { dup: keys.filter((k, i) => keys.indexOf(k) !== i), mine: F.filter(f => ['blason', 'carte-postale', 'affiche-reunion', 'calendrier-famille'].includes(f.key)).map(f => f.group) }; });
            assert.deepEqual(r2.dup, []); assert.deepEqual(r2.mine, ['creer', 'creer', 'creer', 'creer']);
        });

        await t('🛡️ le blason : aperçu, blasonnement, « de fantaisie », règle des émaux, enregistré dans les Armoiries, ↶ Annuler', async () => {
            await open('blason');
            await page.waitForSelector('[data-bl-prev] svg');
            const b = await page.evaluate(() => ({ badge: document.querySelector('[data-bl-badge]').textContent, text: document.querySelector('[data-bl-text]').textContent, svg: document.querySelector('[data-bl-prev]').innerHTML, warn: document.querySelector('[data-bl-warn]').hidden, n: document.querySelectorAll('[data-bl-charge]').length }));
            assert.match(b.badge, /fantaisie/); assert.match(b.text, /^D’azur à trois fleurs de lys d’or/); assert.match(b.svg, /Blason de fantaisie/); assert.equal(b.warn, true, 'or sur azur : pas d’alerte'); assert.ok(b.n >= 20, 'les meubles du vectoriel');
            // or sur argent : métal sur métal → l'alerte, avec sa source
            await page.selectOption('[data-bl-form] [name=a]', 'argent'); await page.waitForTimeout(150);
            assert.equal(await page.$eval('[data-bl-warn]', w => !w.hidden && /↗/.test(w.textContent) && !!w.querySelector('a[href*="wikipedia"]')), true);
            await page.selectOption('[data-bl-form] [name=a]', 'gueules'); await page.selectOption('[data-bl-form] [name=ordinary]', 'chef'); await page.click('[data-bl-charge="mdi_star"]'); await page.waitForTimeout(150);
            assert.match(await page.$eval('[data-bl-text]', x => x.textContent), /^De gueules,? au chef d’or, accompagné de trois étoiles d’or/);
            // la bibliothèque de formes : un meuble pris ailleurs que dans les meubles proposés
            await page.click('[data-bl-lib] summary'); await page.waitForSelector('[data-bl-picker] .sp-tile:not(.is-wait)', { timeout: 20000 });
            const k = await page.$eval('[data-bl-picker] .sp-tile:not(.is-wait):nth-child(5)', x => x.dataset.spK); await page.click(`[data-bl-picker] [data-sp-k="${k}"]`); await page.waitForTimeout(300);
            assert.equal(await page.$eval(`[data-bl-charges] [data-bl-charge="${k}"]`, x => x.classList.contains('is-on')), true, 'le meuble choisi dans la bibliothèque');
            await page.click('[data-bl-charge="mdi_star"]');
            await page.fill('[data-bl-form] [name=motto]', 'Toujours droit'); await page.fill('[data-bl-form] [name=surname]', 'MARTIN'); await page.dispatchEvent('[data-bl-form] [name=surname]', 'change');
            await shot('blason');
            await page.click('[data-tr-page] [data-bl-save]'); await page.waitForSelector('[data-bl-saved] [data-bl-load]');
            let coats = (await api('coats_of_arms', { q: 'MARTIN' })).coats;
            const c = coats.find(x => x.title === 'Blason de fantaisie de la famille MARTIN');
            assert.ok(c, JSON.stringify(coats.map(x => x.title))); assert.match(c.origin_text, /fantaisie/); assert.equal(c.motto, 'Toujours droit'); assert.equal((c.media || []).length, 1, 'l’image PNG jointe aux armoiries');
            await undo();
            coats = (await api('coats_of_arms', { q: 'MARTIN' })).coats; assert.equal(coats.length, 0, '↶ : les armoiries retirées');
            assert.equal((await api('tresors', { kind: 'blason' })).items.length, 0);
            // sourcé : il faut la source
            await page.check('[data-bl-form] [name=sourced]'); await page.click('[data-tr-page] [data-bl-save]'); await page.waitForTimeout(300);
            assert.equal((await api('coats_of_arms', { q: 'MARTIN' })).coats.length, 0, 'pas sans source');
            await page.fill('[data-bl-form] [name=source]', 'Armorial de test, f° 12'); await page.click('[data-tr-page] [data-bl-save]'); await page.waitForTimeout(1200);
            coats = (await api('coats_of_arms', { q: 'MARTIN' })).coats; assert.equal(coats[0]?.title, 'Armes de la famille MARTIN'); assert.match(coats[0].origin_text, /Armorial de test/);
            assert.match(await page.$eval('[data-bl-prev]', x => x.innerHTML), /Blason sourcé/);
            // ⤓ export SVG
            const [dl] = await Promise.all([page.waitForEvent('download'), (async () => { await page.click('[data-tr-page] .page-header [data-tr-export]'); await page.click('.ui-actmenu .ui-actmenu-i:has-text("SVG")'); })()]);
            assert.match(dl.suggestedFilename(), /^blason-martin\.svg$/);
            assert.ok(await page.$('[data-tr-page] [data-bl-vector]'), '✒️ Dessin vectoriel'); assert.ok(await page.$('[data-tr-page] [data-bl-send]'), '📤 Envoyer vers…');
            await narrow('blason');
        });

        await t('📮 la carte postale : recto « Souvenir de… » sans image du lieu, verso (mot, adresse, timbre, cachet), PNG', async () => {
            await open('carte-postale');
            await page.waitForSelector('[data-pc-recto] svg'); await page.waitForTimeout(500);
            const r2 = await page.evaluate(() => ({ recto: document.querySelector('[data-pc-recto]').innerHTML, verso: document.querySelector('[data-pc-verso]').innerHTML, cap: document.querySelector('[data-pc-form] [name=caption]').value }));
            assert.match(r2.recto, /Souvenir de/); assert.ok(r2.cap.length > 1, 'la légende = le lieu'); assert.match(r2.verso, /CARTE POSTALE/); assert.match(r2.verso, /POSTES/); assert.match(r2.verso, /Bons baisers/);
            await page.fill('[data-pc-form] [name=address]', '12, rue des Tilleuls\n19000 Tulle'); await page.fill('[data-pc-form] [name=date]', '1912-06-10'); await page.waitForTimeout(150);
            const v = await page.$eval('[data-pc-verso]', x => x.innerHTML); assert.match(v, /rue des Tilleuls/); assert.match(v, /10·06·12/);
            await shot('carte-postale');
            const [dl] = await Promise.all([page.waitForEvent('download'), (async () => { await page.click('[data-tr-page] .page-header [data-tr-export]'); await page.click('.ui-actmenu .ui-actmenu-i:has-text("Recto et verso")'); })()]);
            assert.match(dl.suggestedFilename(), /^carte-postale-.*\.png$/); const p = await dl.path(); assert.ok(fs.statSync(p).size > 20000, 'une vraie image');
            await narrow('carte-postale');
        });

        await t('📣 l’affiche : titre, date en toutes lettres, mini-arbre (vivants : prénom seulement), PDF et vectoriel', async () => {
            await open('affiche-reunion');
            await page.fill('[data-af-form] [name=date]', '2027-06-13'); await page.fill('[data-af-form] [name=where]', 'Salle des fêtes de Naves'); await page.waitForTimeout(200);
            // le mini-arbre à partir d'Henri MARTIN (1905) : ses enfants dont Claude ; puis à partir de Claude : Léa (vivante)
            const id = await page.evaluate(() => window.LCNDA_EXT.tresors.T.tree().then(tr => tr.people.find(p => p.first === 'Claude').id));
            await page.evaluate(i => { const h = document.querySelector('[data-af-form] [name=root]'); h.value = String(i); h.dispatchEvent(new Event('change', { bubbles: true })); }, id);
            await page.waitForTimeout(200);
            const s = await page.$eval('[data-af-prev]', x => x.innerHTML);
            assert.match(s, /Grande réunion de la/); assert.match(s, /famille MARTIN/); assert.match(s, /13 juin 2027/); assert.match(s, /dimanche|Dimanche/); assert.match(s, /Salle des fêtes de Naves/);
            assert.match(s, /Léa M\./, 'vivante : le prénom et l’initiale'); assert.doesNotMatch(s, /1990/, 'pas d’année pour une vivante');
            await shot('affiche-reunion');
            assert.ok(await page.$('[data-tr-page] [data-tr-print]')); assert.ok(await page.$('[data-tr-page] [data-af-vector]'));
            const [dl] = await Promise.all([page.waitForEvent('download'), (async () => { await page.click('[data-tr-page] .page-header [data-tr-export]'); await page.click('.ui-actmenu .ui-actmenu-i:has-text("PNG")'); })()]);
            assert.match(dl.suggestedFilename(), /^affiche-.*\.png$/);
            await narrow('affiche-reunion');
        });

        await t('📆 le calendrier : 12 mois, anniversaires de naissance et de mariage, vivants sans l’année, une photo par mois, PDF', async () => {
            await open('calendrier-famille');
            const r2 = await page.evaluate(() => ({ n: document.querySelectorAll('[data-cal-out] [data-cal-m]').length, mar: document.querySelector('[data-cal-m="3"]').innerText, oct: document.querySelector('[data-cal-m="10"]').innerText, ph: document.querySelectorAll('[data-cal-out] img.ph').length, sum: document.querySelector('[data-cal-sum]').textContent }));
            assert.equal(r2.n, 12);
            assert.match(r2.mar, /🎂 Léa MARTIN(?! \()/, 'Léa (vivante) : sans année'); assert.doesNotMatch(r2.mar, /Léa MARTIN \(1990\)/); assert.match(r2.mar, /Antoine MARTIN \(1850\)/, 'disparu : avec l’année');
            assert.match(r2.oct, /💍 Henri & Suzanne \(1932\)/, 'le mariage');
            assert.ok(r2.ph >= 1, 'au moins une photo de mois'); assert.match(r2.sum, /anniversaires/);
            await page.uncheck('[data-cal-form] [name=dead]'); await page.waitForTimeout(200);
            assert.doesNotMatch(await page.$eval('[data-cal-m="3"]', x => x.innerText), /Antoine/, 'sans les disparus');
            await page.check('[data-cal-form] [name=dead]'); await page.waitForTimeout(200);
            await shot('calendrier-famille');
            await page.click('[data-tr-page] [data-cal-print]'); await page.waitForTimeout(800);
            const pr = await page.evaluate(() => { const d = [...document.querySelectorAll('dialog[open]')].pop(); const f = d?.querySelector('iframe'); return { open: !!d, html: f?.srcdoc || f?.contentDocument?.documentElement?.outerHTML || d?.innerHTML || '' }; });
            assert.ok(pr.open, 'la fenêtre Imprimer'); assert.ok((pr.html.match(/data-cal-m=/g) || []).length >= 12, 'douze pages');
            await page.keyboard.press('Escape'); await page.waitForTimeout(300);
            await narrow('calendrier-famille');
        });

        await t('🎬 le petit film : depuis « Une vie », décédés par défaut, vivant refusé sans la case, projet du Studio ouvert, ↶ Annuler', async () => {
            await open('une-vie');
            await page.click('[data-tr-page] [data-uv-film]'); await page.waitForTimeout(1500);
            if (process.env.DBG) console.log(await page.evaluate(() => ({dlg: [...document.querySelectorAll('dialog')].map(d => d.open + ':' + d.className + ':' + d.textContent.slice(0, 80)), toast: [...document.querySelectorAll('.ui-toast')].map(x => x.textContent), film: !!window.LCNDA_EXT.tresorFilm, btn: document.querySelector('[data-uv-film]')?.outerHTML})), errors);
            await page.waitForSelector('dialog[open] [name=sec]');
            const def = await page.$eval('dialog[open] [name=film_who]', x => Number(x.value));
            const dead = await page.evaluate(i => window.LCNDA_EXT.tresors.T.tree().then(tr => !tr.byId.get(i).living), def); assert.equal(dead, true, 'une personne décédée par défaut');
            // Léa (vivante) : refusée sans la case
            const lea = await page.evaluate(() => window.LCNDA_EXT.tresors.T.tree().then(tr => tr.people.find(p => p.first === 'Léa').id));
            await page.evaluate(i => { const h = document.querySelector('dialog[open] [name=film_who]'); h.value = String(i); }, lea);
            await page.click('dialog[open] button[type=submit], dialog[open] [data-submit]'); await page.waitForTimeout(400);
            assert.equal((await api('anim_projects')).projects.length, 0, 'pas de film pour une vivante sans la case');
            await page.evaluate(i => { const h = document.querySelector('dialog[open] [name=film_who]'); h.value = String(i); }, def);
            await page.click('dialog[open] button[type=submit], dialog[open] [data-submit]');
            await page.waitForFunction(() => document.querySelector('.an-dlg[open], dialog[open].an-dlg, [data-an-root]') || [...document.querySelectorAll('dialog[open]')].some(d => /Studio|scène|Scène/.test(d.textContent)), null, { timeout: 15000 });
            const pj = (await api('anim_projects')).projects; assert.equal(pj.length, 1);
            const full = (await api('anim_project', { id: pj[0].id })).project, types = full.data.scenes.map(s => s.type);
            assert.match(full.title, /^La vie de /); assert.equal(types[0], 'title'); assert.ok(types.includes('migrations'), 'la carte de ses lieux'); assert.ok(types.filter(x => x === 'title').length >= 4, 'les étapes');
            await shot('film-ancetre');
            await undo();
            assert.equal((await api('anim_projects')).projects.length, 0, '↶ : le film retiré');
            await boot();
        });

        await t('✉️ la capsule temporelle (Lettres aux descendants) : « scellée jusqu’au… », ↶ Annuler juste après l’avoir scellée', async () => {
            await open('lettres');
            await page.click('[data-tr-page] [data-l-new]'); await page.waitForSelector('dialog[open] [name=body]');
            await page.fill('dialog[open] [name=to]', 'les petits-enfants'); await page.fill('dialog[open] [name=open_at]', '2040-01-01'); await page.fill('dialog[open] [name=title]', 'Pour 2040'); await page.fill('dialog[open] [name=body]', 'LE SECRET');
            await page.click('dialog[open] button[type=submit], dialog[open] [data-submit]'); await page.waitForSelector('.h-tr-sealed');
            const txt = await page.$eval('[data-tr-body]', x => x.innerText); assert.match(txt, /scellée jusqu’au 1er janvier 2040/); assert.doesNotMatch(txt, /LE SECRET/);
            await shot('capsule');
            await undo();
            assert.equal((await api('tresors', { kind: 'letter' })).items.length, 0, '↶ : la lettre retirée, sans question');
            assert.equal(await page.$('.h-tr-sealed'), null);
            // une autre, gardée pour la consultation
            await post('tresor_write', { op: 'save', item: { kind: 'letter', title: 'Pour 2041', body: 'CACHÉ', open_at: '2041-01-01', data: { to: 'Léa' } } });
        });

        await t('consultation : rien ne s’écrit — pas d’enregistrement, pas de film, lettres scellées invisibles', async () => {
            const kin = await page.evaluate(() => window.LCNDA_APP.api('kiosk_enter', {}, { method: 'POST', body: { password: 'secret-1234' } }).then(() => true, e => e.message));
            assert.equal(kin, true);
            await page.goto(base); await page.waitForFunction(() => document.body.classList.contains('is-kiosk') && window.LCNDA_EXT?.tresorFeatures?.some(f => f.key === 'blason'), null, { timeout: 30000 });
            await open('blason'); await page.waitForSelector('[data-bl-prev] svg');
            assert.equal(await page.$('[data-tr-page] [data-bl-save]'), null); assert.equal(await page.$('[data-tr-page] [data-bl-vector]'), null); assert.equal(await page.$('[data-bl-del]'), null);
            const w = await page.evaluate(() => window.LCNDA_EXT.tresors.T.post('save_coat_of_arms', { title: 'Piraté' }).then(() => 'écrit', e => e.message)); assert.notEqual(w, 'écrit');
            await open('carte-postale'); assert.equal(await page.$('[data-tr-page] [data-pc-send]'), null);
            await open('affiche-reunion'); assert.equal(await page.$('[data-tr-page] [data-af-vector]'), null);
            await open('calendrier-famille'); assert.equal(await page.$$eval('[data-cal-out] [data-cal-m]', l => l.length), 12, 'le calendrier se regarde');
            assert.doesNotMatch(await page.$eval('[data-cal-out]', x => x.innerText), /Léa/, 'pas de vivants en consultation');
            await open('une-vie'); assert.equal(await page.$('[data-tr-page] [data-uv-film]'), null, 'pas de film en consultation');
            await open('lettres'); const txt = await page.$eval('[data-tr-body]', x => x.innerText);
            assert.equal(await page.$('.h-tr-sealed'), null, 'la capsule scellée est invisible'); assert.doesNotMatch(txt, /Pour 2041/); assert.equal(await page.$('[data-tr-page] [data-l-new]'), null);
            assert.equal((await api('tresors', { kind: 'letter' })).items.length, 0, 'le serveur ne la donne pas non plus');
            await page.evaluate(() => window.LCNDA_APP.api('kiosk_exit', {}, { method: 'POST', body: { password: 'secret-1234' } }).catch(() => null));
        });

        await t('aucune erreur dans la page', () => assert.deepEqual(errors, []));
    } finally { await browser.close(); srv.kill(); }
    finish();
})();
function finish() { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (_) {} console.log(`${failed ? '✗' : '✓'} trésors « créer » (lot 2) : ${count} vérifications${failed ? `, ${failed} en échec` : ''}`); process.exit(failed ? 1 : 0); }
