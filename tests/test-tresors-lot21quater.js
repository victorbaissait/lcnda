'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * ✨ Trésors — lot 21 quater (assets/js/heritage-tresors-lot21quater.js, -b.js, -c.js, -d.js) :   node tests/test-tresors-lot21quater.js
 * Le petit arbre des Trésors (tests/tresors-seed.php + tresors-jeux2-seed.php + tresors-lot21-seed.php + tresors-lot21ter-seed.php
 * + tresors-lot21quater-seed.php). Les 47 nouveaux trésors (et les 3 qui en complètent d'anciens : mots fléchés, garde-robe des poupées)
 * s'ouvrent et produisent quelque chose ; jamais une personne vivante ni une fiche confidentielle (le calendrier perpétuel : les vivants
 * par leur prénom seulement, jamais en consultation) ; les jeux démarrent ; le billet de jeu porte « SANS VALEUR » et n'imite aucune
 * monnaie ; la consultation (kiosque) ne modifie rien et n'envoie rien ; rien ne déborde à 390 px (clair et sombre) ; aucune erreur ;
 * toutes les phrases sont traduites. Une capture par trésor (TRESORS_SHOTS=dossier). Port : TRESORS_PORT (sinon 21070).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');
const appRoot = path.resolve(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-tresors-lot21quater-')); fs.mkdirSync(path.join(tmp, 'media'));
const env = { ...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1' };
const shots = process.env.TRESORS_SHOTS || '';
let failed = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const FILES = ['heritage-tresors-lot21quater.js', 'heritage-tresors-lot21quater-b.js', 'heritage-tresors-lot21quater-c.js', 'heritage-tresors-lot21quater-d.js', 'heritage-tresors-lot21.js'].map(f => path.join(appRoot, 'assets/js', f));
/** les 47 nouveaux trésors et leur partie (les 3 autres complètent « mots-croises » et « habiller-ancetre ») */
const GROUPS = {
    'papier-cadeau': 'creer', 'motif-cousinade': 'creer', 'set-de-table': 'creer', 'menu-fete': 'creer', 'couverture-magazine': 'creer', 'affiche-film': 'creer', 'billet-famille': 'creer',
    'carte-embarquement': 'creer', 'kaleidoscope-photos': 'creer', 'album-images': 'creer', 'calendrier-perpetuel': 'creer',
    'mots-fleches': 'jouer', 'rebus-prenoms': 'jouer', 'sudoku-portraits': 'jouer', 'cherche-trouve': 'jouer', 'petit-bac': 'jouer', 'cahier-vacances': 'jouer', 'cadavre-exquis': 'jouer', 'photo-gratter': 'jouer',
    'qui-a-dit': 'jouer', 'dessine-devine': 'jouer', 'jeu-kim': 'jouer', 'cartes-comparer': 'jouer', 'qui-suis-je': 'jouer', 'concours-photo': 'jouer', 'trombinoscope': 'jouer',
    'haikus': 'memoire', 'lettre-bebe': 'memoire', 'premier-arbre': 'creer', 'recette-humour': 'creer', 'cartes-merci': 'creer', 'programme-tele': 'creer', 'graines-famille': 'creer', 'feuilleton': 'decouvrir',
    'portraits-aimants': 'creer', 'mobile-suspendre': 'creer', 'lanterne-silhouettes': 'creer', 'carte-popup': 'creer', 'mandala': 'creer',
    'arbre-voeux': 'memoire', 'mots-doux': 'memoire', 'carte-anniv-animee': 'creer', 'juste-prix': 'jouer', 'tirage-corvees': 'jouer', 'gabarit-photo': 'creer', 'trophees': 'creer', 'chasse-autographes': 'jouer',
};
const KEYS = Object.keys(GROUPS);
/** jamais : la personne vivante (Léa MARTIN, née en 1990 ; Henri MARTIN né en 1994) ni la fiche confidentielle (Hortense VALOMBRE) */
const LEAK = /\bLéa\b|Hortense|\b1994\b|vacances de Léa|peau du ventre/;
/** le calendrier perpétuel montre les vivants par leur prénom seulement : jamais leur nom de famille ni leur année (Henri MARTIN, né en 1905, est le grand-père disparu) */
const LEAK_CAL = /Léa MARTIN|Henri MARTIN \(1994|\b1990\b|Hortense|\b1994\b|vacances de Léa|peau du ventre/;
/** le répertoire des vivants : chez soi seulement, jamais en consultation */
const CONTACT = /Camille|camille@|06 12 34|Tilleuls|petite-nièce/;
/** ce que les vivants d'aujourd'hui ont écrit (phrases, votes, lettre au bébé, vœux, mots doux) : rien en consultation */
const PRIVATE = ['qui-a-dit', 'concours-photo', 'lettre-bebe', 'arbre-voeux', 'mots-doux'];
const MINE = /Zéphyrin|Zélie/;
/** des jeux à l'écran, sans rien à imprimer */
const ONSCREEN = ['photo-gratter', 'jeu-kim'];
/** l'impression vient après le tirage (vérifiée plus bas, une fois tiré) */
const AFTER_DRAW = ['tirage-corvees'];
/** les créations : une planche A4 en SVG */
const SHEETS = ['papier-cadeau', 'motif-cousinade', 'set-de-table', 'menu-fete', 'couverture-magazine', 'affiche-film', 'billet-famille', 'carte-embarquement', 'album-images', 'calendrier-perpetuel',
    'mots-fleches', 'rebus-prenoms', 'cherche-trouve', 'cahier-vacances', 'trombinoscope', 'premier-arbre', 'recette-humour', 'cartes-merci', 'programme-tele', 'graines-famille',
    'portraits-aimants', 'mobile-suspendre', 'lanterne-silhouettes', 'carte-popup', 'mandala', 'gabarit-photo', 'trophees', 'chasse-autographes'];

(async () => {
    let pw = null; for (const m of ['playwright', '/opt/node-tools/node_modules/playwright']) { try { pw = require(m); break; } catch (_) {} }
    const phpPath = findPhp([devBundledPhp()]);
    if (!pw || !phpPath) { console.log('— Playwright ou PHP absent : sauté'); return finish(); }
    for (const f of ['tresors-seed.php', 'tresors-jeux2-seed.php', 'tresors-lot21-seed.php', 'tresors-lot21ter-seed.php', 'tresors-lot21quater-seed.php']) {
        const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), path.join(__dirname, f)], { cwd: appRoot, encoding: 'utf8', env });
        if (r.status !== 0 || !/ok$/.test(r.stdout)) throw new Error(f + ' : ' + (r.stderr || r.stdout));
    }
    const port = Number(process.env.TRESORS_PORT) || 21070;
    const srv = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const browser = await pw.chromium.launch(), errors = [];
    try {
        const ctx = await browser.newContext({ viewport: { width: 1300, height: 950 }, acceptDownloads: true });
        const page = await ctx.newPage();
        page.on('pageerror', e => errors.push(e.message)); page.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); });
        page.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errors.push(m.text()); });
        const ready = () => page.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.tresors && window.LCNDA_EXT.L21qd, null, { timeout: 60000 });
        await page.goto(base, { timeout: 90000 }); await ready();
        await page.evaluate(() => { localStorage.setItem('genealogie-menu-tresors', '1'); window.LCNDA_APP.applyMenuOrder?.(); });
        const open = async key => { await page.evaluate(k => window.LCNDA_EXT.tresors.open(k), key); await page.waitForSelector(`[data-tr-page="${key}"] [data-tr-body] > *`, { timeout: 20000 }); await page.waitForTimeout(450); };
        const body = () => page.$eval('[data-tr-body]', b => b.innerText);
        const html = () => page.$eval('[data-tr-body]', b => b.innerHTML);
        const allText = () => page.evaluate(() => { const b = document.querySelector('[data-tr-body]'); return b.innerText + ' ' + [...b.querySelectorAll('svg text, option, textarea, input')].map(x => x.textContent || x.value || '').join(' '); });
        const shot = async name => { if (!shots) return; fs.mkdirSync(shots, { recursive: true }); await page.screenshot({ path: path.join(shots, `${name}.png`), fullPage: true }); };
        /** l'aperçu d'impression : ouvrir, lire, fermer → {pages, svg, text} */
        const preview = async (sel = '[data-tr-page] .page-header [data-tr-print]') => {
            await page.click(sel); await page.waitForSelector('dialog.k-print[open] iframe', { timeout: 10000 });
            await page.waitForFunction(() => { const d = document.querySelector('dialog.k-print[open] iframe')?.contentDocument; return d && d.body && d.body.children.length; }, null, { timeout: 10000 });
            const r = await page.evaluate(() => { const d = document.querySelector('dialog.k-print[open] iframe').contentDocument; return { pages: d.querySelectorAll('.pg, [data-k-page]').length, svg: d.querySelectorAll('svg, img').length, text: d.body.innerText + ' ' + [...d.querySelectorAll('svg text')].map(x => x.textContent).join(' ') }; });
            await page.evaluate(() => { const d = document.querySelector('dialog.k-print[open]'); (d.querySelector('[data-k-x]') || {}).click?.(); if (d.open) d.close(); });
            await page.waitForTimeout(150);
            return r;
        };
        /** rien ne dépasse à droite (la page entière, et chaque élément de la page du trésor) */
        const overflow = () => page.evaluate(() => { const w = document.documentElement.clientWidth, pg = document.querySelector('[data-tr-page]'), bad = [];
            if (document.documentElement.scrollWidth > w + 1) bad.push(`page ${document.documentElement.scrollWidth} > ${w}`);
            pg?.querySelectorAll('*').forEach(el => { const r = el.getBoundingClientRect(); if (r.width && r.right > w + 1 && !el.closest('svg') && !el.closest('details:not([open]) > :not(summary)') && !el.closest('[data-l21-scroll]') && !el.closest('.h-l21-table-wrap') && getComputedStyle(el).position !== 'fixed' && getComputedStyle(el).visibility !== 'hidden') bad.push(`${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]} ${Math.round(r.right)}`); });
            return bad.slice(0, 6); });
        const noLeak = (txt, what, re = LEAK) => { const m = String(txt).match(re); assert.equal(m && m[0], null, `${what} : « ${m && m[0]} » ne doit pas paraître`); };

        const posts = () => { const l = []; const on = q => { if (q.method() === 'POST' && !/action=(save_settings|kiosk_exit)/.test(q.url())) l.push(q.url()); }; page.on('request', on); return { l, off: () => page.off('request', on) }; };

        await t('les 47 trésors sont dans l’onglet, chacun dans sa partie, sans doublon ; mots croisés et poupées sont complétés', async () => {
            const got = await page.evaluate(k => k.map(x => window.LCNDA_EXT.tresorFeatures.filter(f => f.key === x).map(f => f.group).join('+')), KEYS);
            assert.deepEqual(got, Object.values(GROUPS));
            const dup = await page.evaluate(() => { const c = {}; window.LCNDA_EXT.tresorFeatures.forEach(f => { c[f.key] = (c[f.key] || 0) + 1; }); return Object.keys(c).filter(k => c[k] > 1); });
            assert.deepEqual(dup, [], 'aucune clé en double dans tout l’onglet');
            assert.equal(await page.evaluate(() => ['mots-croises', 'habiller-ancetre'].filter(k => window.LCNDA_EXT.tresorFeatures.some(f => f.key === k)).length), 2);
            await page.evaluate(() => window.LCNDA_APP.switchModule ? window.LCNDA_APP.switchModule('tresors') : (location.hash = '#tresors'));
            await page.waitForSelector('[data-tr-open], [data-tr-key]', { timeout: 20000 });
            const tiles = await page.$$eval('[data-tr-open], [data-tr-key]', l => l.map(e => e.dataset.trOpen || e.dataset.trKey));
            assert.deepEqual(KEYS.filter(k => !tiles.includes(k)), [], 'chaque trésor a sa tuile');
        });

        await t('chaque trésor s’ouvre, produit quelque chose et ne montre ni vivant ni fiche confidentielle', async () => {
            const bad = [];
            for (const k of KEYS) {
                try {
                    await open(k);
                    const re = k === 'calendrier-perpetuel' ? LEAK_CAL : LEAK;
                    const r = await page.evaluate(() => { const b = document.querySelector('[data-tr-body]'); return { len: b.innerText.trim().length, print: !!document.querySelector('[data-tr-page] .page-header [data-tr-print]') }; });
                    if (r.len < 20) bad.push(`${k} : vide`);
                    noLeak(await allText(), k, re);
                    if (r.print && !AFTER_DRAW.includes(k)) { const p = await preview(); if (!p.pages && !p.svg && p.text.trim().length < 20) bad.push(`${k} : aperçu vide`); noLeak(p.text, k + ' (impression)', re); }
                    else if (!ONSCREEN.includes(k) && !AFTER_DRAW.includes(k) && !(await page.$('[data-tr-body] [data-kept-form], [data-tr-body] [data-vote-form]'))) bad.push(`${k} : rien à imprimer`);
                    await shot(k);
                } catch (e) { bad.push(`${k} : ${String(e.message || e).split('\n')[0]}`); await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close())).catch(() => {}); } // un aperçu resté ouvert ne doit pas bloquer les suivants
            }
            assert.deepEqual(bad, []);
        });

        await t('🎨 les créations : une planche A4 en SVG à l’écran et à l’impression', async () => {
            const bad = [];
            for (const k of SHEETS) {
                await open(k);
                if (!(await page.$('[data-l21-out] [data-l21-page] svg'))) { bad.push(`${k} : la planche`); continue; }
                const p = await preview(); if (!(p.pages >= 1 && p.svg >= 1)) bad.push(`${k} : l’aperçu`);
            }
            assert.deepEqual(bad, []);
        });

        await t('💶 le billet de jeu : « SANS VALEUR » sur chaque billet, recto et verso, 170 × 60 mm, rien d’une vraie monnaie', async () => {
            await open('billet-famille');
            assert.ok(await page.$('[data-tr-body] [data-note-warn]'), 'l’avertissement');
            const r = await page.$$eval('[data-l21-out] [data-note]', l => l.map(g => { const rc = g.querySelector('rect'); return { w: rc.getAttribute('width'), h: rc.getAttribute('height'), nv: !!g.querySelector('[data-novalue]'), html: g.outerHTML.replace(/<image[^>]*>/g, ''), txt: [...g.querySelectorAll('text')].map(x => x.textContent).join(' ') }; }));
            assert.ok(r.length >= 4, 'des billets : ' + r.length);
            for (const n of r) {
                assert.deepEqual([n.w, n.h], ['170', '60'], 'ni le format ni l’allure d’un vrai billet');
                assert.ok(n.nv && /SANS VALEUR/.test(n.txt), 'SANS VALEUR sur chaque billet');
                assert.doesNotMatch(n.txt, /euro|€|\bEUR\b|franc|banque|bank|BCE|dollar|\$|£/i, 'aucune vraie monnaie');
            }
            const pages = await page.$$eval('[data-l21-out] [data-l21-page]', l => l.map(p => (p.innerText + ' ' + [...p.querySelectorAll('svg text')].map(x => x.textContent).join(' '))));
            assert.ok(pages.length >= 2 && pages.every(x => /SANS VALEUR/.test(x)), 'recto et verso');
            const p = await preview(); assert.match(p.text, /SANS VALEUR/); assert.doesNotMatch(p.text, /€/);
        });

        await t('➡️ les mots fléchés (une grille fléchée dans les mots croisés) et 👗 toute la garde-robe des poupées', async () => {
            await open('mots-fleches'); assert.ok(await page.$('[data-l21-out] [data-arrow]'), 'la grille fléchée'); assert.equal(await page.$eval('[data-seg="mode"] [aria-pressed="true"]', b => b.dataset.v), 'arrow');
            const w = await page.evaluate(async () => { const H = window.LCNDA_EXT.L21, T = window.LCNDA_EXT.tresors.T, tr = await T.tree(); return typeof H.arrowWords === 'function' && typeof H.shortClues === 'function'; });
            assert.ok(w, 'les aides des mots fléchés');
            await open('mots-croises'); await page.click('[data-seg="mode"] [data-v="arrow"]'); await page.waitForSelector('[data-l21-out] [data-arrow]', { timeout: 10000 });
            noLeak(await allText(), 'mots fléchés');
            await open('habiller-ancetre'); assert.ok(await page.$('[data-seg="era"]'), 'le choix de l’époque');
            await page.click('[data-seg="era"] [data-v="all"]'); await page.waitForTimeout(800);
            assert.equal((await page.$$('[data-l21-out] [data-l21-page]')).length, 4, 'une page par époque');
            await page.click('[data-seg="era"] [data-v="1850"]'); await page.waitForTimeout(800);
            assert.equal((await page.$$('[data-l21-out] [data-l21-page]')).length, 1);
        });

        await t('🧩 sudoku (une seule solution), rébus, cherche-et-trouve, petit bac, cadavre exquis, photo à gratter', async () => {
            const sd = await page.evaluate(() => { const B = window.LCNDA_EXT.L21qb, out = [];
                for (const [n, seed] of [[4, 1], [4, 7], [6, 3], [6, 11]]) { const { sol, puz } = B.sudoku(n, seed), bw = n / 2, ok = sol.every(r => new Set(r).size === n) && sol[0].every((_, c) => new Set(sol.map(r => r[c])).size === n);
                    let boxes = true; for (let r0 = 0; r0 < n; r0 += 2) for (let c0 = 0; c0 < n; c0 += bw) { const s = new Set(); for (let i = 0; i < 2; i++) for (let j = 0; j < bw; j++) s.add(sol[r0 + i][c0 + j]); if (s.size !== n) boxes = false; }
                    out.push(ok && boxes && puz.every((r, i) => r.every((v, j) => v < 0 || v === sol[i][j])) && puz.flat().some(v => v < 0)); } return out; });
            assert.deepEqual(sd, [true, true, true, true]);
            await open('sudoku-portraits'); const cell = await page.$('[data-sd-cell]:not(.is-given)'); assert.ok(cell); await cell.click(); await page.click('[data-sd-check]');
            assert.match(await page.$eval('[data-sd-msg]', e => e.textContent), /\S/);
            await open('rebus-prenoms'); assert.ok((await page.$$('[data-l21-out] [data-rebus-pic]')).length >= 3);
            await open('cherche-trouve'); assert.ok((await page.$$('[data-l21-out] [data-seek]')).length >= 2); assert.ok((await page.$$('[data-l21-out] [data-seek-obj]')).length >= 1);
            await open('petit-bac'); await page.click('[data-bac-draw]'); assert.match(await page.$eval('[data-bac-letter]', e => e.textContent), /^[A-Z]$/); await page.click('[data-bac-show]'); await page.waitForTimeout(200); noLeak(await allText(), 'petit bac');
            await open('cadavre-exquis'); const P = posts();
            for (let i = 0; i < 6; i++) { await page.fill('[data-cx-form] [name=w]', i ? `mot${i}` : 'Pierre'); await page.click('[data-cx-next]'); }
            await page.waitForSelector('[data-cx-done] li'); assert.match(await page.$eval('[data-cx-done]', e => e.textContent), /Pierre mot1 mot2 mot3 mot4 mot5\./);
            P.off(); assert.deepEqual(P.l, [], 'rien n’est gardé');
            await open('photo-gratter'); assert.ok(await page.$('canvas[data-scratch-top]')); await page.click('[data-scratch-who]'); assert.match(await page.$eval('[data-scratch-answer]', e => e.textContent), /\S/); noLeak(await allText(), 'photo à gratter');
        });

        await t('🎲 les jeux ensemble : qui a dit ça, dessine et devine, Kim, cartes à comparer, qui suis-je, juste prix, corvées', async () => {
            await open('qui-a-dit'); assert.match(await allText(), /Qui dort dîne/);
            await page.fill('[data-kept-form="quote"] [name=text]', 'Mange, tu grandiras !'); await page.fill('[data-kept-form="quote"] [name=author]', 'Mamie Zélie');
            await page.click('[data-kept-form="quote"] [type=submit]'); await page.waitForSelector('[data-quiz] [data-quiz-a]', { timeout: 10000 });
            await page.click('[data-quiz] [data-quiz-a]'); await page.waitForSelector('[data-quiz-fb]');
            await open('dessine-devine'); await page.click('[data-pict-word]'); assert.match(await page.$eval('[data-pict-show]', e => e.textContent), /\S/); await page.click('[data-pict-found]'); assert.match(await page.$eval('[data-pict-score]', e => e.textContent), /1/);
            await open('jeu-kim'); await page.click('[data-kim-go]'); await page.waitForSelector('[data-kim-tiles] > *'); await page.evaluate(() => window.LCNDA_EXT.L21qc.kimSkip()); await page.click('[data-kim-pick]'); await page.waitForSelector('[data-kim-fb]');
            await open('cartes-comparer'); await page.click('[data-trump-stat]'); await page.waitForSelector('[data-trump-res]'); await page.click('[data-trump-next]'); assert.ok(await page.$('[data-trump-stat]'));
            const cmp = await page.evaluate(() => { const C = window.LCNDA_EXT.L21qc; return [C.compare({ ne: 1850 }, { ne: 1900 }, 'ne'), C.compare({ kids: 5 }, { kids: 2 }, 'kids'), C.compare({ age: 40 }, { age: 40 }, 'age')]; });
            assert.deepEqual(cmp, [1, 1, 0], 'la plus ancienne naissance gagne');
            await open('qui-suis-je'); await page.click('[data-who-next]'); assert.match(await page.$eval('[data-who-name]', e => e.textContent), /\S/); noLeak(await allText(), 'qui suis-je');
            await open('juste-prix'); await page.click('[data-jp-a]'); await page.waitForSelector('[data-jp-fb]');
            const src = await page.$$eval('[data-jp-src] a[target=_blank]', l => l.map(a => a.href)); assert.ok(src.length >= 1 && src.every(h => /^https:\/\//.test(h)), 'la source ↗ : ' + src);
            const pr = await page.evaluate(async () => { const T = window.LCNDA_EXT.tresors.T, D = window.LCNDA_EXT.L21qd, all = await D.prices(T, await T.tree()); return all.map(q => ({ ok: !!q.src && !!q.url && isFinite(q.v) && q.v > 0, n: D.question(q).filter(o => o.ok).length })); });
            assert.ok(pr.length >= 3 && pr.every(x => x.ok && x.n === 1), JSON.stringify(pr.slice(0, 5)));
            await open('tirage-corvees'); const P = posts();
            await page.fill('[data-ch-form] [name=names]', 'Paul\nLucie\nNina'); await page.click('[data-ch-go]'); await page.waitForSelector('[data-ch-list] tr');
            const rows = await page.$$eval('[data-ch-list] tr', l => l.map(r => r.cells[1].textContent)); assert.ok(rows.length >= 3 && rows.every(n => /Paul|Lucie|Nina/.test(n)));
            const p = await preview(); assert.match(p.text, /Paul|Lucie|Nina/);
            P.off(); assert.deepEqual(P.l, [], 'rien n’est gardé');
            const ch = await page.evaluate(() => window.LCNDA_EXT.L21qd.chores(['A', 'B'], ['x', 'y', 'z', 'w']).map(r => r[1]).sort().join('')); assert.equal(ch, 'AABB', 'à tour de rôle');
        });

        await t('✍️ écrire : un haïku (syllabes comptées), une lettre au bébé, un vœu, un mot doux ; supprimer puis « ↶ Annuler »', async () => {
            assert.deepEqual(await page.evaluate(() => ['Les sabots dans l’eau', 'Rosalie rit au lavoir'].map(window.LCNDA_EXT.L21qc.syllables)), [5, 7]);
            await open('haikus'); assert.match(await allText(), /Les sabots dans l’eau/);
            await page.fill('[data-kept-form="haiku"] [name=l1]', 'La forge résonne'); assert.match(await page.$eval('small[data-syl="l1"]', e => e.textContent), /\d/);
            await page.fill('[data-kept-form="haiku"] [name=l2]', 'Jules frappe le fer rouge'); await page.fill('[data-kept-form="haiku"] [name=l3]', 'les étincelles');
            await page.click('[data-kept-form="haiku"] [type=submit]'); await page.waitForFunction(() => /La forge résonne/.test(document.querySelector('[data-tr-body]').innerText));
            const n = k => page.evaluate(x => window.LCNDA_APP.api('tresors', { kind: x }).then(r => r.items.length), k);
            assert.equal(await n('haiku'), 2);
            await open('lettre-bebe'); assert.match(await allText(), /Bienvenue chez les Zéphyrin/); const pv = await preview(); assert.match(pv.text, /Zéphyrin/);
            await open('arbre-voeux'); await page.fill('[data-kept-form="wish"] [name=wish]', 'Un pique-nique au moulin'); const wf = await page.$('[data-kept-form="wish"] [name=who]'); if (wf) await wf.fill('Paul');
            await page.click('[data-kept-form="wish"] [type=submit]'); await page.waitForFunction(() => /pique-nique au moulin/.test(document.querySelector('[data-tr-body]').innerText)); assert.equal(await n('wish'), 2);
            await open('mots-doux'); assert.match(await allText(), /crêpes du dimanche/); assert.equal(await n('sweetword'), 1);
            await page.click('[data-kept-del]'); await page.waitForTimeout(600); assert.equal(await n('sweetword'), 0, 'supprimé tout de suite, sans confirmation');
            await page.locator('.ui-toast button', { hasText: 'Annuler' }).last().click(); await page.waitForTimeout(800); assert.equal(await n('sweetword'), 1, 'revenu');
        });

        await t('🏆 le concours photo : voter, voir le gagnant, le diplôme ; 🎉 la carte animée (SVG qui bouge) ; 📆 le calendrier', async () => {
            await open('concours-photo'); const radios = await page.$$('[data-vote-form] [name=media]'); assert.ok(radios.length >= 1, 'des photos');
            await page.fill('[data-vote-form] [name=voter]', 'Paul'); await page.click('[data-vote-form] [type=submit]'); await page.waitForSelector('[data-vote-results] [data-vote-cat="belle"] img', { timeout: 10000 });
            const p = await preview(); assert.ok(p.pages >= 1 && p.svg >= 1, 'le diplôme');
            await open('carte-anniv-animee'); await page.fill('[data-bd-form] [name=name]', 'Rosalie'); await page.fill('[data-bd-form] [name=age]', '90');
            const svg = await page.$eval('[data-bd-out]', e => e.innerHTML); assert.match(svg, /<animate/); assert.match(svg, /Rosalie/); assert.match(svg, /90/);
            const dl = await page.evaluate(() => [...document.querySelectorAll('[data-tr-page] .page-header button, [data-tr-page] .page-header [role=menuitem], [data-tr-page] .page-header a')].map(b => b.textContent).join('|'));
            assert.ok(/SVG|⤓|Exporter/.test(dl), 'l’export : ' + dl);
            await open('calendrier-perpetuel'); const cal = await allText();
            noLeak(cal, 'calendrier', LEAK_CAL);
            assert.equal((await page.$$('[data-l21-out] [data-month]')).length, 12);
            await page.click('[data-seg="lay"] [data-v="12"]'); await page.waitForTimeout(500); assert.equal((await page.$$('[data-l21-out] [data-l21-page]')).length, 12);
            const big = await allText(); assert.match(big, /\bLéa\b/, 'Léa par son prénom seulement (un mois par page : la place pour tout écrire)'); noLeak(big, 'calendrier', LEAK_CAL);
            await page.uncheck('[data-l21-form] [name=living]'); await page.waitForTimeout(500); assert.doesNotMatch(await allText(), /\bLéa\b/);
        });

        await t('390 px, clair puis sombre : rien ne déborde', async () => {
            await page.setViewportSize({ width: 390, height: 844 });
            const bad = [];
            for (const theme of ['light', 'dark']) {
                await page.evaluate(th => document.documentElement.setAttribute('data-theme', th), theme);
                for (const k of KEYS) { await open(k); const o = await overflow(); if (o.length) bad.push(`${theme} ${k} : ${o.join(' | ')}`); }
            }
            assert.deepEqual(bad, []);
            await page.evaluate(() => document.documentElement.removeAttribute('data-theme'));
            await page.setViewportSize({ width: 1300, height: 950 });
        });

        await t('consultation (mode kiosque, côté écran) : lecture seule, aucun envoi, rien de ce qu’ont écrit les vivants', async () => {
            await page.evaluate(() => document.body.classList.add('is-kiosk'));
            const P = posts(), bad = [];
            for (const k of KEYS) { await open(k); if (await page.$('[data-tr-body] [data-kept-form], [data-tr-body] [data-kept-del], [data-tr-body] [data-vote-form]')) bad.push(`${k} : modifiable`); const txt = await allText(); if (CONTACT.test(txt)) bad.push(`${k} : contact`); if (PRIVATE.includes(k) && MINE.test(txt)) bad.push(`${k} : montré`); if (k === 'calendrier-perpetuel' && /\bLéa\b/.test(txt)) bad.push(`${k} : vivant`); }
            assert.deepEqual(bad, []);
            await page.waitForTimeout(300); P.off();
            assert.deepEqual(P.l, []);
            await page.evaluate(() => document.body.classList.remove('is-kiosk'));
        });

        await t('le vrai mode consultation (serveur) : ni phrases, ni votes, ni lettres, ni vœux, ni mots doux ; aucune écriture, rien n’est envoyé', async () => {
            const kin = await page.evaluate(() => window.LCNDA_APP.api('kiosk_enter', {}, { method: 'POST', body: { password: 'secret-1234' } }).then(() => true, e => e.message));
            assert.equal(kin, true, 'entrer en consultation');
            try {
                await page.goto(base); await page.waitForFunction(() => window.LCNDA_EXT?.L21qd && document.body.classList.contains('is-kiosk'), null, { timeout: 60000 });
                const r = await page.evaluate(async () => { const A = window.LCNDA_APP, n = k => A.api('tresors', { kind: k }).then(x => x.items.length), out = {};
                    for (const k of ['quote', 'photovote', 'babyletter', 'wish', 'sweetword', 'haiku']) out[k] = await n(k);
                    out.w = await A.api('tresor_write', {}, { method: 'POST', body: { op: 'save', item: { kind: 'wish', title: 'x', data: { wish: 'x' } } } }).then(() => 'écrit', e => e.message); return out; });
                assert.deepEqual([r.quote, r.photovote, r.babyletter, r.wish, r.sweetword], [0, 0, 0, 0, 0], JSON.stringify(r)); assert.equal(r.haiku, 2, 'les haïkus des ancêtres restent');
                assert.notEqual(r.w, 'écrit', 'aucune écriture');
                const P = posts(), bad = [];
                for (const k of KEYS) { await open(k); const txt = await allText(); const m = txt.match(LEAK) || txt.match(CONTACT) || (PRIVATE.includes(k) && txt.match(MINE)); if (m) bad.push(`${k} : ${m[0]}`); if (await page.$('[data-tr-body] [data-kept-form], [data-tr-body] [data-vote-form]')) bad.push(`${k} : modifiable`); }
                assert.deepEqual(bad, []);
                await page.waitForTimeout(300); P.off();
                assert.deepEqual(P.l, []);
            } finally {
                await page.evaluate(() => window.LCNDA_APP.api('kiosk_exit', {}, { method: 'POST', body: { password: 'secret-1234' } }).catch(() => null));
                await page.goto(base); await page.waitForFunction(() => window.LCNDA_EXT?.L21qd && !document.body.classList.contains('is-kiosk'), null, { timeout: 60000 });
            }
        });

        await t('le serveur : les nouvelles sortes sont connues et celles des vivants cachées en consultation', async () => {
            const php = fs.readFileSync(path.join(appRoot, 'lib/tresors.php'), 'utf8');
            const kinds = php.match(/TRESOR_KINDS\s*=\s*\[([^\]]*)\]/)[1], hidden = php.match(/TRESOR_KIOSK_HIDDEN\s*=\s*\[([^\]]*)\]/)[1];
            for (const k of ['quote', 'photovote', 'haiku', 'babyletter', 'wish', 'sweetword']) assert.match(kinds, new RegExp(`'${k}'`));
            for (const k of ['quote', 'photovote', 'babyletter', 'wish', 'sweetword']) assert.match(hidden, new RegExp(`'${k}'`));
            assert.doesNotMatch(hidden, /'haiku'/);
        });

        await t('toutes les phrases sont traduites dans les 7 langues (en, es, de, it, pt, pl, nl), et l’app les affiche', async () => {
            const langs = ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl'].map(c => [c, JSON.parse(fs.readFileSync(path.join(appRoot, `assets/i18n/${c}.json`), 'utf8'))]);
            const keys = new Set(), S = `'((?:[^'\\\\]|\\\\.)*)'`, un = s => s.replace(/\\'/g, "'").replace(/\\n/g, '\n');
            for (const f of FILES) {
                const src = fs.readFileSync(f, 'utf8');
                for (const re of [new RegExp(`\\bi18n\\(${S}`, 'g'), new RegExp(`\\bN\\(${S}`, 'g'), new RegExp(`\\b(?:title|desc): ${S}`, 'g')]) for (const m of src.matchAll(re)) { const s = un(m[1]); if (/[a-zà-ÿ]{2}/i.test(s)) keys.add(s); }
                for (const m of src.matchAll(new RegExp(`\\b(?:T\\.g\\(\\w+|\\bg\\(\\w+), ${S}, ${S}`, 'g'))) { keys.add(un(m[1])); keys.add(un(m[2])); }
                for (const m of src.matchAll(new RegExp(`\\bi18n\\(${S}, \\{ctx: '(\\w+)'`, 'g'))) keys.add(`${m[2]}|${un(m[1])}`);
            }
            const miss = [];
            for (const k of keys) for (const [c, d] of langs) if (!(k in d) || !String(d[k]).trim()) miss.push(`${c} : ${k}`);
            assert.deepEqual(miss.slice(0, 20), [], `${miss.length} manquent`);
            assert.ok(keys.size > 600, 'toutes les phrases sont lues : ' + keys.size);
            const p2 = await ctx.newPage(); p2.on('pageerror', e => errors.push('en : ' + e.message));
            await p2.addInitScript(() => { try { localStorage.setItem('lcnda-langue', 'en'); localStorage.setItem('genealogie-menu-tresors', '1'); } catch (_) {} });
            await p2.goto(base, { timeout: 90000 }); await p2.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.L21qd, null, { timeout: 60000 });
            await p2.evaluate(() => window.LCNDA_EXT.tresors.open('billet-famille')); await p2.waitForSelector('[data-note]', { timeout: 20000 });
            assert.match(await p2.$eval('[data-tr-body]', e => e.innerText + [...e.querySelectorAll('svg text')].map(x => x.textContent).join(' ')), /NO VALUE/);
            await p2.close();
        });

        await t('aucune erreur dans la page', () => assert.deepEqual(errors, []));
    } finally { await browser.close(); srv.kill(); }
    finish();
})();

function finish() { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (_) {} console.log(`${failed ? '✗' : '✓'} trésors lot 21 quater : ${count} vérifications${failed ? `, ${failed} en échec` : ''}`); process.exit(failed ? 1 : 0); }
