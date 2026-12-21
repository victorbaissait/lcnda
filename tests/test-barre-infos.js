'use strict';
/* 🕘 Les infos de la barre du haut (assets/js/app-barre-infos.js ; maquette docs/design/barre-infos-heure.html).
 *     node tests/test-barre-infos.js        (BARRE_INFOS_SHOTS=dossier pour garder des captures)
 * 1. Code : la clé « genealogie-topbar-infos » suit les défauts du site (app.js, api.php), les 💾 Réglages enregistrés et la base ;
 *    le serveur ne garde que les clés et valeurs connues (topbar_infos_clean_value) ; fichiers chargés ; FAQ.
 * 2. Navigateur : au départ rien ne change (pastille + compteur, rien d'enregistré) ; chaque chose montrée ou cachée ; l'ordre (↑ ↓,
 *    Alt + ↓) ; les trois dispositions ; la place (tout à droite, avant les boutons, juste après le titre, la ligne « 🕘 Infos » de la
 *    liste des boutons) ; 24 h / 12 h ; les formats de date ; le plein écran (coin, seulement l'heure, cacher) ; anniversaires
 *    (jamais en consultation) ; enregistré, suivi par la base après rechargement ; ↺ Remettre comme au départ + ↶ Annuler ;
 *    390 px clair et sombre sans débordement ; aucune erreur JavaScript, aucun refus de la CSP.
 */
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {spawnSync} = require('node:child_process');

const root = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const KEY = 'genealogie-topbar-infos';
let failed = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const shots = process.env.BARRE_INFOS_SHOTS || '';

(async () => {
    /* ── 1. code ── */
    await t('la clé suit les défauts du site, les 💾 Réglages enregistrés ; fichiers chargés ; FAQ', () => {
        assert.ok(read('assets/js/app.js').includes(`'${KEY}'`), 'SITE_DEFAULT_KEYS (app.js)');
        assert.ok(read('api.php').includes(`'${KEY}'`), 'site_defaults_allowed_keys (api.php)');
        assert.ok(read('assets/js/heritage-studio.js').includes(`'${KEY}'`), '💾 Réglages enregistrés : l’Apparence');
        const idx = read('index.php');
        assert.match(idx, /assets\/js\/app-barre-infos\.js\?v=\d+/);
        assert.match(idx, /assets\/css\/barre-infos\.css\?v=\d+/);
        assert.ok(idx.indexOf('assets/js/app-apparence.js?v=') < idx.indexOf('assets/js/app-barre-infos.js?v='), 'après app-apparence.js');
        assert.match(idx, /<span id="database-status">Base locale<\/span>\s*<span id="lc-infos" class="lc-infos" hidden><\/span>/, 'le bloc à soi, caché au départ, juste après le compteur');
        assert.ok(read('assets/js/heritage-more.js').includes('Comment afficher l’heure et la date dans la barre du haut'), 'FAQ');
        const js = read('assets/js/app-barre-infos.js');
        assert.ok(!/\bon[a-z]+=|eval\(|new Function|confirm\(|prompt\(|alert\(/.test(js), 'CSP stricte, pas de confirm / prompt / alert');
        assert.ok(!/aria-live=|'aria-live'/.test(js), 'pas de zone aria-live (l’heure ne parle pas à chaque minute)');
    });
    await t('serveur : seulement les clés et valeurs connues (topbar_infos_clean_value)', () => {
        const r = spawnSync('php', ['-r', String.raw`require 'lib/settings.php';
echo topbar_infos_clean_value('{"on":["pers","heure","<x>"],"order":["date","heure"],"lay":"two","h":"12","color":"#AABBCC","evil":"<script>","sec":true,"dot":"oui","place":"ailleurs","corner":"bl"}'), "\n";
var_export(topbar_infos_clean_value('[1,2]')); echo "\n"; echo topbar_infos_clean_value('{}'), "\n"; var_export(topbar_infos_clean_value('pas du json'));`], {cwd: root, encoding: 'utf8'});
        assert.equal(r.status, 0, r.stderr);
        const [a, b, c, d] = r.stdout.trim().split('\n');
        assert.deepEqual(JSON.parse(a), {on: ['pers', 'heure'], order: ['date', 'heure'], lay: 'two', h: '12', corner: 'bl', sec: true, color: '#aabbcc'});
        assert.equal(b, 'NULL'); assert.equal(c, '{}'); assert.equal(d, 'NULL');
    });

    /* ── 2. navigateur ── */
    let B;
    try { B = await require('./prendre-depuis-seed.js').start(); } catch (e) { console.log('— navigateur : Playwright ou PHP absent, partie sautée', e.message); console.log(`${failed ? '✗' : '✓'} infos de la barre du haut : ${count} vérifications`); process.exit(failed ? 1 : 0); }
    const {page, base, ctx} = B;
    const errs = [], csp = [];
    const watch = p => {
        p.on('pageerror', e => errs.push(e.message));
        p.on('console', m => { const x = m.text(); if (/Content Security Policy|Refused to/i.test(x)) csp.push(x); else if (m.type() === 'error' && !/Failed to load resource|net::ERR|tile\.openstreetmap/.test(x)) errs.push(x); });
    };
    watch(page);
    page.on('dialog', d => { errs.push('fenêtre du navigateur : ' + d.message()); d.dismiss(); });
    const today = new Date();
    // 🎂 une naissance aujourd'hui (réponse FABRIQUÉE de genea_calendar : la base d'essai n'en a peut-être pas)
    await ctx.route(/api\.php\?action=genea_calendar/, r => r.fulfill({contentType: 'application/json', body: JSON.stringify({undated: 0, events: [
        {id: 1, y: today.getFullYear() - 93, m: today.getMonth() + 1, d: today.getDate(), approx: false, tag: 'BIRT', type: 'Naissance', who: [{id: 1, name: 'Marie DURAND', gender: 'female'}]},
        {id: 2, y: 1900, m: today.getMonth() + 1, d: today.getDate(), approx: false, tag: 'DEAT', type: 'Décès', who: [{id: 2, name: 'Jean LACOMBE', gender: 'male'}]}]})}));
    const openSettings = async p => {
        await p.evaluate(() => { try { localStorage.setItem('genealogie-reglages-presentation', 'old'); } catch (_) {} });
        await p.goto(base + '#maintenance/design', {waitUntil: 'load'});
        await p.waitForSelector('#lc-topbar-infos', {timeout: 60000}); await p.waitForTimeout(1200);
    };
    const shot = async (p, name) => { if (shots) { fs.mkdirSync(shots, {recursive: true}); await p.screenshot({path: path.join(shots, name)}); } };
    const stored = () => page.evaluate(k => JSON.parse(localStorage.getItem(k) || 'null'), KEY);
    const vis = sel => page.evaluate(s => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(); return getComputedStyle(e).display !== 'none' && r.width > 0; }, sel);
    const lines = () => page.$$eval('#lc-infos .lc-inf-l', els => els.map(l => [...l.querySelectorAll(':scope > .lc-inf-i')].map(i => i.dataset.infItem)));
    const stats = await page.evaluate(() => window.LCNDA_APP.state.bootstrap.stats);
    const counts = Number(stats.animaux) > 0 ? ['pers', 'anim'] : ['pers'];
    try {
        await t('au départ : exactement comme avant (pastille + compteur), rien d’enregistré, le bloc à soi caché', async () => {
            assert.equal(await stored(), null);
            assert.ok(await vis('.topbar-meta > .status-dot'), 'pastille');
            assert.ok(await vis('#database-status'), 'compteur');
            assert.match(await page.textContent('#database-status'), /personne/);
            assert.equal(await page.$eval('#lc-infos', e => e.hidden), true);
            assert.equal(await page.$eval('.topbar-meta', e => e.classList.contains('lc-inf-custom')), false);
            assert.equal(await page.$('#lc-infos-float'), null);
        });
        await openSettings(page);
        await t('Réglages : le cadre sous « Boutons en haut à droite », la ligne « 🕘 Infos » dans la liste des boutons, aperçu', async () => {
            assert.equal(await page.$eval('#lc-topbar-infos', e => { const tb = document.getElementById('lc-topbar-buttons'); return tb.parentElement === e.parentElement && !!(tb.compareDocumentPosition(e) & Node.DOCUMENT_POSITION_FOLLOWING); }), true, 'après « Boutons en haut à droite »');
            assert.ok(await page.$('#lc-tb-order [data-order-key="infos"] [data-tb-show]:checked'), 'ligne « 🕘 Infos », cochée');
            assert.deepEqual(await page.$$eval('#lc-inf-items .lc-inf-row', els => els.map(e => e.dataset.infKey)), ['pers', 'anim', 'heure', 'date', 'gen', 'jour']);
            assert.deepEqual(await page.$$eval('#lc-inf-items [data-inf-on]:checked', els => els.map(e => e.closest('.lc-inf-row').dataset.infKey)), ['pers', 'anim']);
            assert.equal(await page.$$eval('#lc-inf-items .lc-inf-pc', els => els.filter(e => /✓/.test(e.textContent)).length), 6, 'une ligne « ✓ · ✗ » chacun');
            assert.deepEqual(await page.$$eval('.lc-inf-lay-o input', els => els.map(e => e.value)), ['two', 'one', 'each']);
            assert.equal(await page.$eval('.lc-inf-lay-o input:checked', e => e.value), 'each', 'au départ : une chose par ligne (comme avant)');
            assert.ok(await page.$('[data-inf-preview] .lc-tb-prev .lc-infos'), 'aperçu de la barre');
            assert.equal(await stored(), null, 'ouvrir la page n’enregistre rien');
            await shot(page, 'reglages-1440.png');
        });
        await t('cocher 🕘 l’heure : le bloc remplace le compteur, une chose par ligne, <time datetime>, libellé, pas d’aria-live', async () => {
            await page.click('#lc-inf-c-heure'); await page.waitForTimeout(500);
            assert.deepEqual((await stored()).on, ['pers', 'anim', 'heure']);
            assert.ok(await vis('#lc-infos'), 'bloc visible');
            assert.equal(await vis('#database-status'), false, 'ancien compteur caché');
            assert.equal(await vis('.topbar-meta > .status-dot'), false);
            assert.deepEqual(await lines(), [...counts.map(k => [k]), ['heure']]);
            const tm = await page.$eval('#lc-infos time', e => ({dt: e.getAttribute('datetime'), txt: e.textContent}));
            assert.match(tm.dt, /^\d{4}-\d\d-\d\dT\d\d:\d\d$/);
            assert.match(tm.txt, /^\d\d:\d\d$/, '24 h par défaut');
            const a = await page.$eval('#lc-infos', e => ({label: e.getAttribute('aria-label'), live: e.closest('[aria-live]') ? 1 : 0, liveIn: e.querySelector('[aria-live]') ? 1 : 0}));
            assert.ok(a.label); assert.equal(a.live + a.liveIn, 0);
            assert.ok(await page.$('#lc-infos .lc-inf-dot'), 'pastille verte');
            assert.ok(await page.$('[data-inf-preview] .lc-infos time'), 'aperçu à jour');
            const ui = await page.$eval('.ui-ph-saved', e => e.textContent.trim()).catch(() => '');
            assert.equal(ui, '✓ Enregistré');
        });
        await t('disposition « Nombres, puis heure » : nombres sur une ligne, heure · date sur la suivante', async () => {
            await page.click('#lc-inf-c-date'); await page.check('.lc-inf-lay-o input[value="two"]'); await page.waitForTimeout(400);
            assert.deepEqual(await lines(), [counts, ['heure', 'date']]);
            assert.equal(await page.$eval('#lc-infos .lc-inf-l:nth-child(2)', e => e.classList.contains('is-time')), true);
            assert.equal(await page.$eval('#lc-infos .lc-inf-l:nth-child(2) .lc-inf-i:nth-child(2)', e => getComputedStyle(e, '::before').content), '" · "');
        });
        await t('« Tout sur une ligne » et « Une chose par ligne »', async () => {
            await page.check('.lc-inf-lay-o input[value="one"]'); await page.waitForTimeout(300);
            assert.deepEqual(await lines(), [[...counts, 'heure', 'date']]);
            await page.check('.lc-inf-lay-o input[value="each"]'); await page.waitForTimeout(300);
            assert.deepEqual(await lines(), [...counts.map(k => [k]), ['heure'], ['date']]);
            await page.check('.lc-inf-lay-o input[value="two"]'); await page.waitForTimeout(300);
        });
        await t('l’ordre : ↑ et Alt + ↓ ; décocher 🐾 ; 🌳 le nom de la généalogie', async () => {
            for (let i = 0; i < 2; i++) { await page.$eval('.lc-inf-row[data-inf-key="heure"] [data-inf-move="-1"]', b => b.click()); await page.waitForTimeout(250); } // ↑ (avec une souris, les flèches cèdent la place à ⠿ : editeurs.css ; au toucher elles restent)
            assert.deepEqual((await stored()).order.slice(0, 3), ['heure', 'pers', 'anim']);
            await page.check('.lc-inf-lay-o input[value="one"]'); await page.waitForTimeout(300);
            assert.deepEqual((await lines())[0][0], 'heure', 'l’heure d’abord');
            await page.focus('.lc-inf-row[data-inf-key="heure"] .order-grip'); await page.keyboard.press('Alt+ArrowDown'); await page.waitForTimeout(300);
            assert.deepEqual((await stored()).order.slice(0, 3), ['pers', 'heure', 'anim']);
            await page.click('#lc-inf-c-gen'); await page.waitForTimeout(700);
            assert.ok((await lines())[0].includes('gen'));
            assert.ok((await page.textContent('#lc-infos [data-inf-item="gen"]')).trim().length > 2, 'un nom');
            await page.click('#lc-inf-c-gen'); await page.waitForTimeout(300);
            await page.check('.lc-inf-lay-o input[value="two"]'); await page.waitForTimeout(300);
        });
        await t('24 h / 12 h et les formats de date (dans la langue de l’app)', async () => {
            const f = await page.evaluate(() => { const X = window.LCNDA_EXT.barreInfos, d = new Date(2026, 11, 20, 14, 5, 9), c = X.cfg();
                return {h24: X.timeText({...c, h: '24', sec: false}, d), h12: X.timeText({...c, h: '12', sec: false}, d), sec: X.timeText({...c, h: '24', sec: true}, d),
                    short: X.dateText({...c, dfmt: 'short'}, d), long: X.dateText({...c, dfmt: 'long'}, d), num: X.dateText({...c, dfmt: 'num'}, d), nd: X.dateText({...c, dfmt: 'nd'}, d)}; });
            assert.equal(f.h24, '14:05'); assert.match(f.h12, /^2:05\s?(PM|p\.\s?m\.)$/i); assert.equal(f.sec, '14:05:09');
            assert.equal(f.short, 'dim. 20 déc.'); assert.equal(f.long, 'dimanche 20 décembre 2026'); assert.equal(f.num, '20/12/2026'); assert.equal(f.nd, '20/12/2026');
            await page.click('[data-inf-h="12"]'); await page.waitForTimeout(300);
            assert.equal((await stored()).h, '12');
            assert.match(await page.textContent('#lc-infos time[datetime*="T"]'), /^\d{1,2}:\d\d\s?(AM|PM|a\.\s?m\.|p\.\s?m\.)$/i);
            await page.selectOption('select[data-inf="dfmt"]', 'long'); await page.waitForTimeout(300);
            const want = await page.evaluate(() => window.LCNDA_EXT.barreInfos.dateText({...window.LCNDA_EXT.barreInfos.cfg()}, new Date()));
            assert.equal((await page.textContent('#lc-infos [data-inf-item="date"]')).trim(), want);
            await page.click('[data-inf-h="24"]'); await page.selectOption('select[data-inf="dfmt"]', 'short'); await page.waitForTimeout(300);
        });
        const metaOrder = () => page.$$eval('.topbar-meta > *', els => els.filter(e => (e.tagName === 'BUTTON' && !e.hidden && !e.hasAttribute('data-tb-off') && getComputedStyle(e).display !== 'none') || e.id === 'lc-infos').map(e => e.id));
        await t('la place : tout à droite, avant les boutons, juste après le titre', async () => {
            let o = await metaOrder(); assert.equal(o[o.length - 1], 'lc-infos', 'tout à droite');
            await page.selectOption('select[data-inf="place"]', 'start'); await page.waitForTimeout(500);
            o = await metaOrder(); assert.equal(o[0], 'lc-infos', 'avant les boutons');
            await page.selectOption('select[data-inf="place"]', 'title'); await page.waitForTimeout(500);
            assert.equal(await page.$eval('#lc-infos', e => e.parentElement.classList.contains('main-nav') && e.parentElement.firstElementChild === e), true, 'au début de la barre des onglets');
            const r = await page.evaluate(() => { const b = document.querySelector('.topbar .brand').getBoundingClientRect(), i = document.getElementById('lc-infos').getBoundingClientRect(); return {gap: Math.round(i.left - b.right), w: i.width}; });
            assert.ok(r.w > 20 && r.gap >= -2 && r.gap < 40, 'juste après le logo ' + JSON.stringify(r));
            assert.ok(await page.$('[data-inf-preview] .lc-inf-pv-brand + .lc-infos'), 'aperçu : après le titre');
            await page.selectOption('select[data-inf="place"]', 'end'); await page.waitForTimeout(500);
            assert.ok(await page.$('.topbar-meta > #lc-infos'), 'revenu dans la rangée');
        });
        await t('la ligne « 🕘 Infos » de la liste des boutons : la monter place le bloc parmi les boutons', async () => {
            await page.focus('#lc-tb-order [data-order-key="infos"] .order-grip'); await page.keyboard.press('Alt+ArrowUp'); await page.waitForTimeout(700);
            assert.equal((await stored()).place, 'list');
            assert.equal(await page.$eval('select[data-inf="place"]', e => e.value), 'list');
            const o = await metaOrder(), i = o.indexOf('lc-infos');
            assert.ok(i > 0 && i < o.length - 1, 'entre deux boutons : ' + o.join(','));
            await page.selectOption('select[data-inf="place"]', 'end'); await page.waitForTimeout(500);
            const o2 = await metaOrder(); assert.equal(o2[o2.length - 1], 'lc-infos');
        });
        await t('décocher « 🕘 Infos » dans la liste des boutons : plus de bloc ni de compteur', async () => {
            await page.click('#lc-tb-order [data-order-key="infos"] [data-tb-show]'); await page.waitForTimeout(600);
            assert.equal(await vis('#lc-infos'), false); assert.equal(await vis('#database-status'), false);
            await page.click('#lc-tb-order [data-order-key="infos"] [data-tb-show]'); await page.waitForTimeout(600);
            assert.ok(await vis('#lc-infos'));
        });
        await t('réglages avancés : secondes, cadre, taille, couleur, pas de pastille', async () => {
            await page.click('.lc-inf-adv > summary');
            await page.check('#lc-inf-sec'); await page.check('#lc-inf-box'); await page.uncheck('#lc-inf-dot'); await page.selectOption('select[data-inf="size"]', 'big'); await page.waitForTimeout(400);
            assert.match(await page.textContent('#lc-infos time[datetime*="T"]'), /^\d\d:\d\d:\d\d$/);
            assert.equal(await page.$eval('#lc-infos', e => e.classList.contains('is-boxed') && e.classList.contains('is-big')), true);
            assert.equal(await page.$('#lc-infos .lc-inf-dot'), null);
            const t1 = await page.textContent('#lc-infos time[datetime*="T"]'); await page.waitForTimeout(2100);
            assert.notEqual(await page.textContent('#lc-infos time[datetime*="T"]'), t1, 'les secondes avancent');
            await page.evaluate(() => { const X = window.LCNDA_EXT.barreInfos; X.save({...X.cfg(), color: '#aa2200'}); });
            assert.equal(await page.$eval('#lc-infos', e => getComputedStyle(e).getPropertyValue('--lc-inf-ink').trim()), '#aa2200');
            await page.evaluate(() => { const X = window.LCNDA_EXT.barreInfos; X.save({...X.cfg(), color: ''}); });
            await page.uncheck('#lc-inf-sec'); await page.uncheck('#lc-inf-box'); await page.check('#lc-inf-dot'); await page.selectOption('select[data-inf="size"]', ''); await page.waitForTimeout(300);
            assert.deepEqual(await page.evaluate(() => { const c = window.LCNDA_EXT.barreInfos.cfg(); return [c.sec, c.box, c.dot, c.size, c.color]; }), [false, false, true, '', '']);
        });
        await t('plein écran fait par l’app : le bloc dans le coin choisi ; seulement l’heure ; cacher', async () => {
            await page.evaluate(() => { const d = document.createElement('div'); d.id = 't-full'; d.className = 'is-full'; d.style.cssText = 'position:fixed;inset:0;background:#0e1320;z-index:500'; document.body.appendChild(d); document.body.click(); });
            await page.waitForTimeout(500);
            assert.equal(await page.$eval('#lc-infos-float', e => e.parentElement.id), 't-full');
            assert.equal(await page.$eval('#lc-infos-float', e => e.classList.contains('c-tr')), true, 'en haut à droite au départ');
            let r = await page.$eval('#lc-infos-float', e => { const b = e.getBoundingClientRect(); return {top: b.top, right: innerWidth - b.right, color: getComputedStyle(e).color, bg: getComputedStyle(e).backgroundColor}; });
            assert.ok(r.top < 30 && r.right < 30, JSON.stringify(r)); assert.notEqual(r.bg, 'rgba(0, 0, 0, 0)', 'un fond (lisible sur clair et sombre)');
            await page.evaluate(() => { const X = window.LCNDA_EXT.barreInfos; X.save({...X.cfg(), corner: 'bl'}); });
            r = await page.$eval('#lc-infos-float', e => { const b = e.getBoundingClientRect(); return {bottom: innerHeight - b.bottom, left: b.left}; });
            assert.ok(r.bottom < 30 && r.left < 30, 'en bas à gauche ' + JSON.stringify(r));
            await page.evaluate(() => { const X = window.LCNDA_EXT.barreInfos; X.save({...X.cfg(), fs: 'time'}); });
            assert.deepEqual(await page.$$eval('#lc-infos-float .lc-inf-i', els => els.map(e => e.dataset.infItem)), ['heure']);
            await page.evaluate(() => { const X = window.LCNDA_EXT.barreInfos; X.save({...X.cfg(), fs: 'hide'}); });
            assert.equal(await page.$('#lc-infos-float'), null);
            await page.evaluate(() => { const X = window.LCNDA_EXT.barreInfos; X.save({...X.cfg(), fs: 'keep', corner: 'tr'}); document.getElementById('t-full').remove(); document.body.click(); });
            await page.waitForTimeout(400);
            assert.equal(await page.$('#lc-infos-float'), null, 'sorti du plein écran');
        });
        await t('plein écran du navigateur sur un élément (document.fullscreenElement)', async () => {
            const ok = await page.evaluate(async () => { const d = document.createElement('div'); d.id = 't-fs'; d.style.cssText = 'background:#fff'; document.body.appendChild(d); try { await d.requestFullscreen(); return true; } catch (_) { d.remove(); return false; } });
            if (!ok) { console.log('  (plein écran refusé par ce navigateur : partie sautée)'); return; }
            await page.waitForTimeout(500);
            assert.equal(await page.$eval('#lc-infos-float', e => e.parentElement.id), 't-fs');
            await page.evaluate(async () => { await document.exitFullscreen(); document.getElementById('t-fs').remove(); }); await page.waitForTimeout(500);
            assert.equal(await page.$('#lc-infos-float'), null);
        });
        await t('🎂 anniversaires du jour : une naissance d’aujourd’hui, jamais en mode consultation', async () => {
            await page.click('#lc-inf-c-jour'); await page.waitForTimeout(900);
            const txt = (await page.textContent('#lc-infos [data-inf-item="jour"]')).trim();
            assert.match(txt, /^🎂 Marie DURAND, 93 ans$/);
            assert.ok(!/LACOMBE/.test(txt), 'un décès n’est pas un anniversaire');
            await page.evaluate(() => { document.body.classList.add('is-kiosk'); window.LCNDA_EXT.barreInfos.render(); });
            assert.equal(await page.$('#lc-infos [data-inf-item="jour"]'), null, 'rien en consultation');
            await page.evaluate(() => { document.body.classList.remove('is-kiosk'); window.LCNDA_EXT.barreInfos.render(); });
            await page.click('#lc-inf-c-jour'); await page.waitForTimeout(300);
        });
        await t('au clic sur l’heure : 🕰 Heures du monde', async () => {
            await page.click('.lc-inf-adv > summary').catch(() => {});
            if (!(await page.$eval('.lc-inf-adv', e => e.open))) await page.click('.lc-inf-adv > summary');
            await page.selectOption('select[data-inf="click"]', 'clocks'); await page.waitForTimeout(400);
            assert.ok(await page.$('select[data-inf="click"] option[value="agenda"]'), 'Mon agenda proposé (le module existe)');
            await page.click('#lc-infos [data-lc-inf-click]'); await page.waitForTimeout(1500);
            assert.deepEqual(await page.evaluate(() => [window.LCNDA_APP.state.module, window.LCNDA_APP.state.listType]), ['listes', 'world_clocks']);
        });
        await t('enregistré, et suivi par la base : après un rechargement, même bloc ; la base garde la valeur nettoyée', async () => {
            const before = await stored();
            await page.waitForTimeout(1600); // l'envoi groupé à la base (~1 s)
            await page.reload({waitUntil: 'load'}); await page.waitForFunction(() => window.LCNDA_APP?.state?.csrf, null, {timeout: 60000}); await page.waitForTimeout(1500);
            assert.deepEqual(await stored(), before);
            assert.deepEqual(JSON.parse(await page.evaluate(k => window.LCNDA_SETTINGS?.[k] || 'null', KEY)), before, 'dans la base (app_settings)');
            assert.ok(await vis('#lc-infos')); assert.match(await page.textContent('#lc-infos time[datetime*="T"]'), /^\d\d:\d\d$/);
            const now = await page.evaluate(() => { const d = new Date(); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; });
            const shownT = await page.textContent('#lc-infos time[datetime*="T"]');
            assert.ok(shownT === now || shownT < now, 'l’heure de l’ordinateur');
            // une valeur piégée envoyée directement : la base n'en garde que ce qui est connu
            await page.evaluate(async k => { const st = window.LCNDA_APP.state; await fetch('api.php?action=save_settings', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-CSRF-Token': window.INSTALL_CSRF || st.csrf}, body: JSON.stringify({set: {[k]: '{"on":["heure"],"evil":"<img src=x>","lay":"<b>"}'}, remove: [], csrf: window.INSTALL_CSRF || st.csrf})}); }, KEY);
            const html = await (await fetch(base)).text();
            const m = html.match(/window\.LCNDA_SETTINGS = (\{.*?\});window\.LCNDA_GRAPHS/s);
            assert.ok(m, 'réglages dans la page');
            assert.deepEqual(JSON.parse(JSON.parse(m[1])[KEY]), {on: ['heure']});
            await page.evaluate(([k, v]) => { localStorage.setItem(k, JSON.stringify(v)); }, [KEY, before]); await page.waitForTimeout(1500);
        });
        await t('↺ Remettre comme au départ, puis ↶ Annuler', async () => {
            await openSettings(page);
            const before = await stored();
            await page.click('[data-inf-reset]'); await page.waitForTimeout(600);
            assert.equal(await stored(), null);
            assert.equal(await page.$eval('#lc-infos', e => e.hidden), true); assert.ok(await vis('#database-status'));
            const toast = page.locator('.toast', {hasText: 'Infos de la barre du haut'}).last();
            await toast.locator('button', {hasText: 'Annuler'}).click(); await page.waitForTimeout(800);
            assert.deepEqual(await stored(), before);
            assert.ok(await vis('#lc-infos'));
            assert.equal(await page.$eval('#lc-inf-c-heure', e => e.checked), true, 'la page redessinée');
        });
        await t('390 px, clair et sombre : la page s’affiche sans défilement de côté', async () => {
            for (const dark of [false, true]) {
                const c2 = await B.browser.newContext({viewport: {width: 390, height: 844}, colorScheme: dark ? 'dark' : 'light'});
                const p = await c2.newPage(); watch(p);
                await p.goto(base); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf, null, {timeout: 60000});
                if (dark) await p.evaluate(() => { const A = window.LCNDA_APP; localStorage.setItem('genealogie-design', JSON.stringify({...A.readDesignSettings(), preset: 'dark'})); A.applyDesign(); });
                await openSettings(p);
                await p.locator('#lc-topbar-infos').scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
                const o = await p.evaluate(() => { const b = document.getElementById('lc-topbar-infos').getBoundingClientRect(); const wide = [...document.querySelectorAll('#lc-topbar-infos *')].filter(e => e.getBoundingClientRect().right > innerWidth + 1 && !e.closest('.lc-tb-prev')).map(e => e.className || e.tagName).slice(0, 5);
                    return {scroll: document.documentElement.scrollWidth - innerWidth, right: Math.round(b.right - innerWidth), wide, theme: document.documentElement.dataset.theme || ''}; });
                assert.ok(o.scroll <= 1 && o.right <= 1 && !o.wide.length, (dark ? 'sombre ' : 'clair ') + JSON.stringify(o));
                if (dark) assert.equal(o.theme, 'dark');
                await shot(p, `reglages-390-${dark ? 'sombre' : 'clair'}.png`);
                await c2.close();
            }
        });
        await t('aucune erreur JavaScript, aucun refus de la CSP', () => { assert.deepEqual(errs.filter(e => !/tile\.openstreetmap/.test(e)), []); assert.deepEqual(csp, []); });
    } finally {
        await B.stop();
    }
    console.log(`${failed ? '✗' : '✓'} infos de la barre du haut : ${count} vérifications`);
    process.exit(failed ? 1 : 0);
})();
