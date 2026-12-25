/* Ce que tests/test-parcelle-fiche.js et tests/test-parcelle-bloc.js partagent dans le navigateur :
 *  - une seule page pour tout (largeur, thème et langue changent sur place) : la page de l'app est longue à charger quand la machine est chargée ;
 *  - des attentes sur ce qui est dessiné (calm), pas des temps fixes ;
 *  - une page tuée par le système (mémoire pleine) n'est pas un échec : on en rouvre une, avec les mêmes réglages, et l'étape recommence ;
 *  - chaque étape note ses échecs et la suite continue ;
 *  - PARCELLE_FAIT=<fichier> : les étapes réussies y sont notées et ne sont pas refaites la fois suivante (l'essai peut se finir en plusieurs fois ; effacer le fichier après un changement) ;
 *    {always: true} : une étape jamais notée (« erreurs » : celles des étapes de cette fois-ci).
 * const N = await require('./inc-parcelle-nav')({pw, base, shots, prefix, from, bye}) → {t, page, step, ok, eq, near, fits, done} (from : vérifications déjà faites ; bye : ce qu'il faut fermer si le temps est dépassé) */
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path');
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const CRASH = /crashed|has been closed|disconnected/i, BLOCK = '#workspace .person-page [data-pblock="parcels"]';

module.exports = async ({pw, base, shots = '', prefix = '', from = 0, bye = () => {}}) => {
    let n = from; const fails = [], bad = m => { fails.push(m); console.log('  ✗ ' + m); }, show = v => JSON.stringify(v), first = e => String(e.message).split('\n').slice(0, 3).join(' ');
    const ok = (c, m) => { n++; if (!c) bad(where() + m); }, near = (a, b, e, m) => ok(Math.abs(a - b) <= e, `${m} (${a} ≈ ${b})`);
    const eq = (a, b, m) => { let same = true; try { assert.deepStrictEqual(a, b); } catch (_) { same = false; } ok(same, same ? m : `${m} : reçu ${show(a)}, attendu ${show(b)}`); };
    let browser = await pw.chromium.launch();
    process.once('SIGTERM', () => { console.log('  ✗ arrêté : temps dépassé'); process.exitCode = 1; Promise.race([browser.close().catch(() => {}), new Promise(r => setTimeout(r, 3000))]).finally(() => { bye(); process.exit(1); }); }); // « timeout » : on s'arrête vraiment, sans rouvrir de page
    const t = {ctx: null, page: null, out: [], errors: [], w: 1280, dark: false, code: 'fr'}, where = () => `${t.w} px${t.dark ? ' sombre' : ''}${t.code === 'fr' ? '' : ' ' + t.code} · `;
    const page = new Proxy({}, {get: (_, k) => { const v = t.page[k]; return typeof v === 'function' ? v.bind(t.page) : v; }}); // la page du moment
    t.ready = () => page.waitForFunction(r => window.LCNDA_APP?.setModule && window.LCNDA_APP.state?.csrf && window.LCNDA_EXT?.cadastreRelier && window.LCNDA_EXT.cadastreBlocReglages, null, {timeout: 240000});
    t.revive = async () => {
        await t.page?.close().catch(() => {}); if (!browser.isConnected()) { browser = await pw.chromium.launch(); t.ctx = null; }
        if (!t.ctx) { t.ctx = await browser.newContext({viewport: {width: t.w, height: 900}, acceptDownloads: true});
            await t.ctx.addInitScript(() => { try { if (!localStorage.getItem('genealogie-messages')) localStorage.setItem('genealogie-messages', '{"ms":20000,"max":1}'); } catch (_) {} }); // machine chargée : « ↶ Annuler » reste assez longtemps
            await t.ctx.route(/^https:\/\//, rt => { t.out.push(rt.request().url()); rt.fulfill({status: 200, contentType: 'image/png', headers: {'access-control-allow-origin': '*'}, body: PNG}); }); }
        const p = t.page = await t.ctx.newPage(); p.setDefaultTimeout(45000); p.setDefaultNavigationTimeout(300000); await p.setViewportSize({width: t.w, height: 900});
        p.on('pageerror', e => t.errors.push('pageerror ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|ERR_INTERNET/.test(m.text())) t.errors.push('console ' + m.text()); }); p.on('dialog', d => { t.errors.push('dialogue du navigateur ' + d.message()); d.dismiss(); });
        await p.goto(base, {waitUntil: 'domcontentloaded'}); await t.ready();
    };
    /** attend que tout soit dessiné : deux images, puis plus rien ne change, et aucune carte visible n'est vide */
    t.calm = () => page.evaluate(async () => {
        const seen = e => { const r = e.getBoundingClientRect(); let a = Math.max(0, r.top), b = Math.min(innerHeight, r.bottom); for (let p = e.parentElement; p; p = p.parentElement) if (/auto|scroll|hidden/.test(getComputedStyle(p).overflowY)) { const q = p.getBoundingClientRect(); a = Math.max(a, q.top); b = Math.min(b, q.bottom); } return b - a > 8; };
        const at = () => ([...document.querySelectorAll('.cadb-map')].some(m => !m.childElementCount && seen(m)) ? '' : 'ok' + [...document.querySelectorAll('.cadb, .cadr, .cad-pop')].map(e => e.innerHTML.length).join());
        await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); let a = at(), n = 0;
        for (let i = 0; i < 300 && n < 4; i++) { await new Promise(r => setTimeout(r, 50)); const b = at(); n = b && a === b ? n + 1 : 0; a = b; }
    });
    t.api = (action, body, get = false) => page.evaluate(async ({action, body, get}) => { try { return {ok: true, r: get ? await window.LCNDA_APP.api(action, body || {}) : await window.LCNDA_APP.api(action, {}, {method: 'POST', body})}; } catch (e) { return {ok: false, e: e.message}; } }, {action, body, get});
    t.shut = async () => { await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close())); await t.calm(); };
    /** le bloc arrive à l'écran : sur téléphone, sa section est repliée au départ (app-sections.js) ; et la fiche ne dessine les blocs éloignés qu'à ce moment (app-fiche-lazy.js) */
    t.bring = async () => { await page.evaluate(s => { window.LCNDA_SECTIONS?.revealBlock?.('parcels'); window.LCNDA_SHEET_LAZY?.show(document.querySelector(s)); }, BLOCK); await page.waitForSelector(BLOCK + ' .cadb'); await page.locator(BLOCK).scrollIntoViewIfNeeded(); await t.calm(); };
    t.sheet = async id => { await t.shut(); await page.evaluate(id => { document.querySelector('#workspace .person-page')?.setAttribute('data-avant', ''); window.LCNDA_APP.openPersonById(id); }, id); // la même fiche est relue puis redessinée : on attend la neuve
        await page.waitForFunction(id => Number(window.LCNDA_APP.state.currentPerson?.person?.id) === id && document.querySelector('#workspace .person-page:not([data-avant])'), id, {timeout: 120000}); await t.calm(); if (await page.locator(BLOCK + ':not(.cadr-line)').count()) await t.bring(); }; // (la ligne en pointillé « Aucune parcelle » n'a pas de carte à attendre)
    t.on = async id => { if (!(await page.evaluate(([id, s]) => Number(window.LCNDA_APP.state.currentPerson?.person?.id) === id && !!document.querySelector(s), [id, BLOCK + ' .cadb']))) await t.sheet(id); };
    /** la largeur, le thème et la langue de la suite ; posés au début de chaque étape (be), même sur une page neuve */
    t.as = (w = 1280, dark = false, code = 'fr') => Object.assign(t, {w, dark, code});
    t.be = async () => {
        const v = page.viewportSize(); if (v.width !== t.w || v.height !== 900) { await t.shut(); await page.setViewportSize({width: t.w, height: 900}); }
        await page.evaluate(async ([dark, code]) => { const root = document.documentElement; if ((root.dataset.theme === 'dark') !== dark) { const d = JSON.parse(localStorage.getItem('genealogie-design') || '{}'); if (dark) d.preset = 'dark'; else delete d.preset; localStorage.setItem('genealogie-design', JSON.stringify(d)); window.LCNDA_APP.applyDesign(); }
            if ((window.LCNDA_I18N.lang || 'fr') !== code) { document.querySelectorAll('dialog[open]').forEach(x => x.close()); window.LCNDA_I18N.setLang(code); } }, [t.dark, t.code]);
        await t.calm(); eq(await page.evaluate(() => [innerWidth, document.documentElement.dataset.theme === 'dark', window.LCNDA_I18N.lang || 'fr']), [t.w, t.dark, t.code], 'largeur, thème et langue posés');
    };
    t.shot = async name => { if (shots) { fs.mkdirSync(shots, {recursive: true}); await page.screenshot({path: path.join(shots, `${prefix}${name}-${t.w}${t.dark ? '-sombre' : ''}.png`)}); } };
    t.clean = () => { ok(!t.errors.length, `aucune erreur : ${t.errors.join(' | ')}`); t.errors.length = 0; };
    /** rien ne sort de la zone, ni de l'écran, ni un champ de son étiquette */
    const fits = async (sel, what) => { const r = await page.evaluate(sel => {
        const e = document.querySelector(sel), b = e.getBoundingClientRect(), id = x => x.tagName.toLowerCase() + (typeof x.className === 'string' && x.className ? '.' + x.className.trim().split(/\s+/).slice(0, 2).join('.') : ''), box = x => { const q = x.getBoundingClientRect(); return q.width && q.height ? q : null; };
        const out = [...e.querySelectorAll('*')].filter(x => { if (x.closest('svg, .toast-region')) return false; /* un message de l'app est posé au bas de l'écran, pas dans la fenêtre */ const q = box(x); return q && (q.right > b.right + 1 || q.left < b.left - 1); }).slice(0, 3).map(id);
        const over = [...e.querySelectorAll('label')].filter(l => box(l) && [...l.querySelectorAll('input, select, .ui-date, .ui-icf-host')].some(c => { const q = box(c); return q && q.right > l.getBoundingClientRect().right + 1; })).slice(0, 3).map(l => l.textContent.trim().slice(0, 30));
        return {large: e.scrollWidth - e.clientWidth, gauche: Math.round(b.left), droite: Math.round(b.right), ecran: innerWidth, out, over}; }, sel);
        ok(r.large <= 1 && r.gauche >= 0 && r.droite <= r.ecran + 1 && !r.out.length && !r.over.length, `${what} : tient en largeur ${show(r)}`); };
    const FAIT = process.env.PARCELLE_FAIT || '', past = new Set(FAIT && fs.existsSync(FAIT) ? fs.readFileSync(FAIT, 'utf8').split('\n').filter(Boolean) : []); let old = 0;
    const step = async (name, f, {always = false} = {}) => { const key = where() + name; if (always ? !t.page : past.has(key)) { old += always ? 0 : 1; return; } for (let go = 1; ; go++) { const at = fails.length; try { if (!t.page) await t.revive(); await t.be(); await f(); if (FAIT && !always && fails.length === at) fs.appendFileSync(FAIT, key + '\n'); return; } catch (e) { if (!CRASH.test(e.message) || go > 4) return bad(`${where()}${name} : ${first(e)}`); fails.length = at; console.log(`  – ${where()}${name} : page arrêtée par la machine, on recommence`); for (let k = 0; k < 4; k++) { try { await t.revive(); break; } catch (_) { await new Promise(r => setTimeout(r, 4000)); } } } } };
    const done = async () => { console.log(fails.length ? `  ✗ ${fails.length} échec(s) sur ${n} vérifications` : `  ✓ navigateur : ${n} vérifications en tout${old ? ` (et ${old} étapes déjà réussies avant)` : ''}`); if (fails.length) process.exitCode = 1; await browser.close().catch(() => {}); };
    return {t, page, step, ok, eq, near, fits, done, BLOCK};
};
