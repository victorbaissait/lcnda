'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * ✨ Trésors — lot 21 ter (assets/js/heritage-tresors-lot21ter.js, -b.js, -c.js, -d.js) :   node tests/test-tresors-lot21ter.js
 * Le petit arbre des Trésors (tests/tresors-seed.php + tresors-jeux2-seed.php + tresors-lot21-seed.php + tresors-lot21ter-seed.php).
 * Les 50 trésors s'ouvrent depuis l'onglet et produisent quelque chose (aperçu d'impression, SVG, partie) ; jamais une personne vivante
 * ni une fiche confidentielle ; les widgets se dessinent et les jeux démarrent ; la consultation (kiosque) ne modifie rien et n'envoie
 * rien, et le répertoire des vivants n'en sort pas ; rien ne déborde à 390 px (clair et sombre) ; aucune erreur ; toutes les phrases
 * sont traduites. Une capture par trésor (TRESORS_SHOTS=dossier). Port : TRESORS_PORT (sinon un port libre).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');
const appRoot = path.resolve(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-tresors-lot21ter-')); fs.mkdirSync(path.join(tmp, 'media'));
const env = { ...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1' };
const shots = process.env.TRESORS_SHOTS || '';
let failed = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const FILES = ['heritage-tresors-lot21ter.js', 'heritage-tresors-lot21ter-b.js', 'heritage-tresors-lot21ter-c.js', 'heritage-tresors-lot21ter-d.js'].map(f => path.join(appRoot, 'assets/js', f));
/** les 50 trésors et leur partie (« Garder » = memoire) */
const GROUPS = {
    'boules-noel': 'creer', 'cartes-voeux': 'creer', 'bd-ancetre': 'creer', 'roman-photo': 'creer', 'vitrail-arbre': 'creer', 'perles-repasser': 'creer', 'livre-photo-annee': 'creer',
    'folioscope': 'creer', 'cube-photo': 'creer', 'arbre-papier': 'creer', 'bracelet-generations': 'creer', 'nom-codes': 'creer', 'diplome-genealogiste': 'creer', 'discours-mariage': 'creer', 'hommage': 'creer',
    'vrai-faux': 'jouer', 'plus-vieux': 'jouer', 'jeu-differences': 'jouer', 'blind-test': 'jouer', 'metiers-mimer': 'jouer', 'survivre-1850': 'jouer', 'jeux-autrefois': 'jouer',
    'pere-noel-secret': 'jouer', 'horloge-ancetres': 'jouer', 'saviez-vous': 'jouer', 'piece-1900': 'jouer',
    'jour-naissance': 'decouvrir', 'prenoms-bebe': 'decouvrir', 'anniversaires-ronds': 'decouvrir', 'arbre-talents': 'decouvrir', 'metiers-disparus': 'decouvrir', 'metier-1850': 'decouvrir',
    'carte-recettes': 'decouvrir', 'journal-village': 'decouvrir', 'trouvailles-annee': 'decouvrir', 'retrospective-annee': 'decouvrir', 'pays-famille': 'decouvrir',
    'mots-enfants': 'memoire', 'valeurs-famille': 'memoire', 'carnet-voyage': 'memoire', 'fetes-famille': 'memoire', 'annuaire-famille': 'memoire', 'combien-sommes-nous': 'memoire',
    'portrait-chinois': 'memoire', 'acrostiche': 'memoire', 'prenom-langues': 'memoire', 'ou-vit-famille': 'memoire', 'visites-aines': 'memoire', 'galerie-ecritures': 'memoire', 'defile-mode': 'memoire',
};
const KEYS = Object.keys(GROUPS);
/** jamais : la personne vivante (Léa MARTIN, née en 1990 ; Henri MARTIN né en 1994) ni la fiche confidentielle (Hortense VALOMBRE) */
const LEAK = /\bLéa\b|Hortense|\b1994\b|vacances de Léa|peau du ventre/;
/** le répertoire des vivants (annuaire, où vit la famille) : chez soi seulement, jamais en consultation */
const CONTACT = /Camille|camille@|06 12 34|Tilleuls|petite-nièce/;
/** les trésors qui parlent des vivants d'aujourd'hui : rien en consultation */
const PRIVATE = ['mots-enfants', 'carnet-voyage', 'fetes-famille', 'annuaire-famille', 'ou-vit-famille', 'visites-aines'];

(async () => {
    let pw = null; for (const m of ['playwright', '/opt/node-tools/node_modules/playwright']) { try { pw = require(m); break; } catch (_) {} }
    const phpPath = findPhp([devBundledPhp()]);
    if (!pw || !phpPath) { console.log('— Playwright ou PHP absent : sauté'); return finish(); }
    for (const f of ['tresors-seed.php', 'tresors-jeux2-seed.php', 'tresors-lot21-seed.php', 'tresors-lot21ter-seed.php']) {
        const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), path.join(__dirname, f)], { cwd: appRoot, encoding: 'utf8', env });
        if (r.status !== 0 || !/ok$/.test(r.stdout)) throw new Error(f + ' : ' + (r.stderr || r.stdout));
    }
    const port = Number(process.env.TRESORS_PORT) || await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pp = s.address().port; s.close(() => res(pp)); }); });
    const srv = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const browser = await pw.chromium.launch(), errors = [];
    try {
        const ctx = await browser.newContext({ viewport: { width: 1300, height: 950 }, acceptDownloads: true });
        const page = await ctx.newPage();
        page.on('pageerror', e => errors.push(e.message)); page.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); });
        page.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errors.push(m.text()); });
        const ready = () => page.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.tresors && window.LCNDA_EXT.L21td, null, { timeout: 60000 });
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

        await t('les 50 trésors sont dans l’onglet, chacun dans sa partie, sans doublon', async () => {
            const got = await page.evaluate(k => k.map(x => window.LCNDA_EXT.tresorFeatures.filter(f => f.key === x).map(f => f.group).join('+')), KEYS);
            assert.deepEqual(got, Object.values(GROUPS));
            const dup = await page.evaluate(() => { const c = {}; window.LCNDA_EXT.tresorFeatures.forEach(f => { c[f.key] = (c[f.key] || 0) + 1; }); return Object.keys(c).filter(k => c[k] > 1); });
            assert.deepEqual(dup, [], 'aucune clé en double dans tout l’onglet');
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
                    const r = await page.evaluate(() => { const b = document.querySelector('[data-tr-body]'); return { len: b.innerText.trim().length, print: !!document.querySelector('[data-tr-page] .page-header [data-tr-print]') }; });
                    if (r.len < 20) bad.push(`${k} : vide`);
                    noLeak(await allText(), k);
                    if (r.print) { const p = await preview(); if (!p.pages && !p.svg && p.text.trim().length < 20) bad.push(`${k} : aperçu vide`); noLeak(p.text, k + ' (impression)'); }
                    else if (!['pere-noel-secret', 'plus-vieux', 'survivre-1850'].includes(k) && !(await page.$('[data-tr-body] [data-kept-form]'))) bad.push(`${k} : rien à imprimer`); // un jeu à l'écran, ou un trésor gardé encore vide (son formulaire)
                    await shot(k);
                } catch (e) { bad.push(`${k} : ${String(e.message || e).split('\n')[0]}`); }
            }
            assert.deepEqual(bad, []);
        });

        await t('🎨 les créations : une planche A4 en SVG à l’écran et à l’impression', async () => {
            for (const k of ['boules-noel', 'cartes-voeux', 'bd-ancetre', 'vitrail-arbre', 'perles-repasser', 'folioscope', 'cube-photo', 'arbre-papier', 'bracelet-generations', 'nom-codes', 'diplome-genealogiste', 'jour-naissance', 'journal-village', 'retrospective-annee', 'combien-sommes-nous']) {
                await open(k);
                assert.ok(await page.$('[data-l21-out] [data-l21-page] svg'), `${k} : la planche`);
                const p = await preview(); assert.ok(p.pages >= 1 && p.svg >= 1, `${k} : l’aperçu`);
            }
        });

        await t('🎄 aucun symbole religieux ni marque dans les boules et les cartes de vœux ; 🕯️ l’hommage : seulement une personne disparue', async () => {
            for (const k of ['boules-noel', 'cartes-voeux']) { await open(k); const h = await html(); assert.doesNotMatch(h, /✝|†|☦|✡|☪|croix|crèche|église|ange|étoile de Bethléem/i, k); }
            await open('hommage'); const txt = await allText(); assert.match(txt, /Odette/); noLeak(txt, 'hommage');
            const opts = await page.$$eval('[data-tr-body] select option', l => l.map(o => o.textContent).join('|')); assert.ok(!/Léa|Henri MARTIN \(1994|Hortense/.test(opts), opts);
        });

        await t('🔤 le nom en morse, en braille et en alphabet des signes (dessiné pour l’app)', async () => {
            await open('nom-codes'); const h = await html(); assert.match(h, /data-hand/); assert.match(h, /[·•.–-]{2,}|<circle/);
            const r = await page.evaluate(() => { const L = window.LCNDA_EXT.L21t; return { m: L.MORSE.S + ' ' + L.MORSE.O, b: Object.keys(L.BRAILLE).length, h: Object.keys(L.HANDS).length }; });
            assert.equal(r.m.replace(/[·•]/g, '.').replace(/[–−]/g, '-'), '... ---'); assert.ok(r.b >= 26 && r.h >= 26, JSON.stringify(r));
        });

        await t('🎲 les jeux démarrent et se jouent : vrai ou faux, plus vieux, différences, blind test, mimes, 1850, pièce de 1900', async () => {
            await open('vrai-faux'); await page.click('[data-tf-a="1"]'); await page.waitForSelector('[data-tf-fb]'); noLeak(await body(), 'vrai ou faux');
            await open('plus-vieux'); await page.click('[data-old-pick="a"]'); await page.waitForSelector('[data-old-fb]'); assert.ok(await page.$('[data-old-next]'));
            await open('jeu-differences'); await page.waitForSelector('[data-df-out] canvas', { timeout: 10000 });
            const spot = await page.evaluate(() => { const B = window.LCNDA_EXT.L21tb, s = B.diffSpots(400, 300, 7, 3); return { n: s.length, sep: s.every((a, i) => s.every((b, j) => i === j || a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y)) }; });
            assert.deepEqual(spot, { n: 7, sep: true });
            const differ = await page.evaluate(() => { const [a, b] = document.querySelectorAll('[data-df-out] canvas'), x = a.getContext('2d').getImageData(0, 0, a.width, a.height).data, y = b.getContext('2d').getImageData(0, 0, b.width, b.height).data; let n = 0; for (let i = 0; i < x.length; i += 4) if (x[i] !== y[i] || x[i + 1] !== y[i + 1]) n++; return n; });
            assert.ok(differ > 50, 'la copie est retouchée : ' + differ);
            await open('blind-test'); assert.equal(await page.$('[data-tr-body] audio'), null, 'aucun son dans l’app'); const links = await page.$$eval('[data-blind] a[target=_blank]', l => l.map(a => a.href)); assert.ok(links.length >= 1 && links.every(h => /^https:\/\//.test(h)), 'des liens ↗');
            await page.click('[data-blind-show]'); await page.waitForSelector('[data-blind-answer]'); assert.doesNotMatch(await body(), /Marseillaise|Internationale|Cantique/i);
            await open('metiers-mimer'); await page.click('[data-mime-draw]'); await page.waitForSelector('[data-mime-card]'); assert.match(await body(), /⏱/);
            await open('survivre-1850'); await page.click('[data-sv-check]'); await page.waitForSelector('[data-sv-answer]'); assert.ok((await page.$$('[data-sv-answer] a[target=_blank]')).length >= 1, 'la source ↗');
            await open('piece-1900'); assert.ok((await page.$$('[data-room] [data-obj]')).length >= 10); await page.click('[data-obj="lampe"]'); await page.waitForSelector('[data-room-obj="lampe"]');
            await page.click('[data-room-quest]'); assert.ok(await page.$('[data-room-ask]'));
            await open('jeux-autrefois'); assert.ok((await page.$$('[data-oldgame]')).length >= 10); assert.ok((await page.$$('[data-rhymes] a[target=_blank]')).length >= 5, 'les comptines ↗');
        });

        await t('🎁 le père Noël secret : personne ne se tire soi-même, une autre branche, rien n’est envoyé', async () => {
            await open('pere-noel-secret');
            const r = await page.evaluate(() => { const B = window.LCNDA_EXT.L21tb, p = [['Paul', 'a'], ['Lucie', 'a'], ['Jeanne', 'b'], ['Marc', 'b'], ['Nina', 'c'], ['Hugo', 'c']].map(([n, br]) => ({ n, br })), out = {};
                for (const m of ['other', 'same', 'any']) { const x = B.santa(p, m, 7); out[m] = x && x.every(([a, b]) => a !== b) && (m !== 'other' || x.every(([a, b]) => a.br !== b.br)) && (m !== 'same' || x.every(([a, b]) => a.br === b.br)) && new Set(x.map(y => y[1].n)).size === p.length; }
                out.alone = B.santa([{ n: 'A', br: 'x' }], 'any', 1); return out; });
            assert.deepEqual(r, { other: true, same: true, any: true, alone: null });
            const posts = []; const onReq = q => { if (q.method() === 'POST' && !/save_settings/.test(q.url())) posts.push(q.url()); }; page.on('request', onReq);
            await page.fill('[data-santa-form] [name=list]', 'Paul — MAZAUD\nLucie — MAZAUD\nJeanne — LACOMBE\nMarc — LACOMBE');
            await page.click('[data-santa-go]'); await page.waitForSelector('[data-santa-list] li');
            const p = await preview(); assert.ok(p.svg >= 1 && /Tu offres un cadeau à/.test(p.text));
            page.off('request', onReq); assert.deepEqual(posts, [], 'le tirage n’est gardé nulle part');
        });

        await t('🕰️ l’horloge et 💡 le saviez-vous : la page et le widget se dessinent, sans vivant', async () => {
            await open('horloge-ancetres'); assert.ok(await page.$('[data-clock] svg [data-hour="12"]')); noLeak(await allText(), 'horloge');
            await open('saviez-vous'); assert.ok((await page.$$('[data-facts-all] li')).length >= 3); noLeak(await allText(), 'saviez-vous');
            const w = await page.evaluate(async () => { const E = window.LCNDA_EXT, A = window.LCNDA_APP, out = {};
                for (const k of ['tr_horloge', 'tr_saviez']) { const D = await E.dashboard[k].load(); const el = document.createElement('div'); el.innerHTML = E.dashboard[k].render('01', { id: k, type: k, config: {} }, 'span-4', D); out[k] = { txt: el.innerText, svg: !!el.querySelector('svg'), open: !!el.querySelector('[data-trw-open]') }; }
                out.listed = ['tr_horloge', 'tr_saviez'].every(k => A.defaultDashboardBlocks.some(x => x[0] === k) && A.dashboardWidgetInfo?.[k]); return out; });
            assert.ok(w.listed, 'dans le choix des widgets'); assert.ok(w.tr_horloge.svg && w.tr_horloge.open && /heure/.test(w.tr_horloge.txt), JSON.stringify(w.tr_horloge));
            assert.ok(w.tr_saviez.open && w.tr_saviez.txt.length > 10, JSON.stringify(w.tr_saviez)); noLeak(w.tr_horloge.txt + w.tr_saviez.txt, 'widgets');
        });

        await t('🔎 découvrir : recettes sur la carte (sans la fiche confidentielle), métiers disparus, pays, prénoms, anniversaires ronds', async () => {
            await open('carte-recettes'); const t1 = await allText(); assert.match(t1, /clafoutis de Rosalie/); assert.ok(await page.$('[data-recipe-map] svg')); noLeak(t1, 'recettes');
            await open('metiers-disparus'); assert.match(await body(), /Sabotier|Tonnelier|Forgeron/i);
            await open('pays-famille'); assert.ok(await page.$('[data-world] svg path')); assert.match(await body(), /France|Frankreich/);
            await open('prenoms-bebe'); const t2 = await body(); assert.match(t2, /Rosalie|Pierre|Jean/); noLeak(t2, 'prénoms');
            const rd = await page.evaluate(async () => { const T = window.LCNDA_EXT.tresors.T, tr = await T.tree(); return window.LCNDA_EXT.L21tc.roundDates(T, tr, new Date(2027, 0, 1)).map(x => `${x.kind}:${x.n}`); });
            assert.ok(rd.every(s => /:(\d+)$/.test(s) && (Number(s.split(':')[1]) % 25 === 0)), JSON.stringify(rd));
            await open('metier-1850'); assert.match(await body(), /1850/);
        });

        await t('📚 garder : ranger un mot d’enfant, le supprimer puis « ↶ Annuler » ; une valeur et une visite', async () => {
            await open('mots-enfants');
            await page.fill('[data-kept-form="kidword"] [name=child]', 'Lucie'); await page.fill('[data-kept-form="kidword"] [name=word]', 'Un crocrodile !');
            await page.click('[data-kept-form="kidword"] [type=submit]'); await page.waitForSelector('[data-kept-list="kidword"] [data-kept-del]');
            const n = k => page.evaluate(x => window.LCNDA_APP.api('tresors', { kind: x }).then(r => r.items.length), k);
            assert.equal(await n('kidword'), 1, await page.evaluate(() => window.LCNDA_APP.api('tresors', { kind: 'kidword' }).then(r => JSON.stringify(r.items.map(i => [i.id, i.title, i.created_at])))));
            const p = await preview(); assert.match(p.text, /crocrodile/);
            await page.click('[data-kept-del]'); await page.waitForTimeout(600); assert.equal(await n('kidword'), 0, 'supprimé tout de suite, sans confirmation');
            await page.locator('.ui-toast button', { hasText: 'Annuler' }).last().click(); await page.waitForTimeout(800); assert.equal(await n('kidword'), 1, 'revenu');
            await open('valeurs-famille'); await page.fill('[data-kept-form="value"] [name=value]', 'l’entraide'); await page.click('[data-kept-form="value"] [type=submit]'); await page.waitForSelector('[data-kept-list="value"]');
            await open('visites-aines'); await page.fill('[data-kept-form="visit"] [name=elder]', 'Mamie Jeanne'); await page.fill('[data-kept-form="visit"] [name=date]', '2099-01-01'); await page.fill('[data-kept-form="visit"] [name=who]', 'Paul');
            await page.click('[data-kept-form="visit"] [type=submit]'); await page.waitForSelector('[data-visits-next] li');
            await open('carnet-voyage'); await page.fill('[data-kept-form="trip"] [name=title]', 'Les vacances à la mer'); await page.click('[data-kept-form="trip"] [type=submit]'); await page.waitForSelector('[data-kept-list="trip"]');
            const pv = await preview(); assert.ok(pv.svg >= 1, 'le carnet illustré');
        });

        await t('📇 l’annuaire et 🏘️ où vit la famille : seulement la commune, depuis le répertoire des vivants', async () => {
            await open('annuaire-famille'); const t1 = await body(); assert.match(t1, /Camille/); assert.match(t1, /06 12 34 56 78/);
            await open('ou-vit-famille'); assert.ok(await page.$('[data-where-map] svg')); const t2 = await allText(); assert.match(t2, /Brive-la-Gaillarde/); assert.doesNotMatch(t2, /Tilleuls|camille@|06 12/, 'jamais l’adresse');
            await open('combien-sommes-nous'); assert.ok(Number(await page.$eval('[data-l21-out] [data-total]', e => e.dataset.total)) >= 2);
            await open('prenom-langues'); await page.fill('[data-nl-form] [name=first]', 'Jean'); await page.waitForSelector('[data-nl] .h-l21-card'); const t3 = await body(); assert.match(t3, /John/); assert.match(t3, /Giovanni/);
            assert.ok((await page.$$('[data-nl] a[target=_blank]')).length >= 7, 'chaque équivalent ↗');
            await open('galerie-ecritures'); await page.waitForSelector('[data-hands] img', { timeout: 10000 }); noLeak(await allText(), 'écritures');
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

        await t('consultation (mode kiosque, côté écran) : lecture seule, aucun envoi, rien sur les vivants d’aujourd’hui', async () => {
            await page.evaluate(() => document.body.classList.add('is-kiosk'));
            const posts = []; const onReq = r => { if (r.method() === 'POST' && !/action=save_settings/.test(r.url())) posts.push(r.url()); }; page.on('request', onReq);
            const bad = [];
            for (const k of KEYS) { await open(k); if (await page.$('[data-tr-body] [data-kept-form], [data-tr-body] [data-kept-del]')) bad.push(`${k} : modifiable`); const txt = await allText(); if (CONTACT.test(txt)) bad.push(`${k} : contact`); if (PRIVATE.includes(k) && /crocrodile|Mamie Jeanne|vacances à la mer/.test(txt)) bad.push(`${k} : montré`); }
            assert.deepEqual(bad, []);
            await page.waitForTimeout(300); page.off('request', onReq);
            assert.deepEqual(posts, []);
            await page.evaluate(() => document.body.classList.remove('is-kiosk'));
        });

        await t('le vrai mode consultation (serveur) : ni mots d’enfants, ni voyages, ni visites, ni répertoire des vivants ; aucune écriture, rien n’est envoyé', async () => {
            const kin = await page.evaluate(() => window.LCNDA_APP.api('kiosk_enter', {}, { method: 'POST', body: { password: 'secret-1234' } }).then(() => true, e => e.message));
            assert.equal(kin, true, 'entrer en consultation');
            try {
                await page.goto(base); await page.waitForFunction(() => window.LCNDA_EXT?.L21td && document.body.classList.contains('is-kiosk'), null, { timeout: 60000 });
                const r = await page.evaluate(async () => { const A = window.LCNDA_APP, n = k => A.api('tresors', { kind: k }).then(x => x.items.length);
                    const lc = await A.api('list', { type: 'living_contacts' }).then(x => (x.rows || []).length, () => 0);
                    const w = await A.api('tresor_write', {}, { method: 'POST', body: { op: 'save', item: { kind: 'kidword', title: 'x', data: { child: 'x', word: 'x' } } } }).then(() => 'écrit', e => e.message);
                    return { kidword: await n('kidword'), trip: await n('trip'), visit: await n('visit'), value: await n('value') + await A.api('tresor_memories', { kind: 'value' }).then(x => (x.items || []).length, () => 0), lc, w }; }); // lot 32 : 🧭 les valeurs sont une sorte de la Mémoire familiale (tresor_memories)
                assert.deepEqual([r.kidword, r.trip, r.visit, r.lc], [0, 0, 0, 0], JSON.stringify(r)); assert.equal(r.value, 1, 'les valeurs restent');
                assert.notEqual(r.w, 'écrit', 'aucune écriture');
                const posts = []; const onReq = q => { if (q.method() === 'POST' && !/action=(save_settings|kiosk_exit)/.test(q.url())) posts.push(q.url()); }; page.on('request', onReq);
                const bad = [];
                for (const k of KEYS) { await open(k); const txt = await allText(); const m = txt.match(LEAK) || txt.match(CONTACT); if (m) bad.push(`${k} : ${m[0]}`); if (await page.$('[data-tr-body] [data-kept-form]')) bad.push(`${k} : modifiable`); }
                assert.deepEqual(bad, []);
                await page.waitForTimeout(300); page.off('request', onReq);
                assert.deepEqual(posts, []);
            } finally {
                await page.evaluate(() => window.LCNDA_APP.api('kiosk_exit', {}, { method: 'POST', body: { password: 'secret-1234' } }).catch(() => null));
                await page.goto(base); await page.waitForFunction(() => window.LCNDA_EXT?.L21td && !document.body.classList.contains('is-kiosk'), null, { timeout: 60000 });
            }
        });

        await t('toutes les phrases sont traduites dans les 7 langues (en, es, de, it, pt, pl, nl), et l’app les affiche', async () => {
            const langs = ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl'].map(c => [c, JSON.parse(fs.readFileSync(path.join(appRoot, `assets/i18n/${c}.json`), 'utf8'))]);
            const keys = new Set(), S = `'((?:[^'\\\\]|\\\\.)*)'`, un = s => s.replace(/\\'/g, "'").replace(/\\n/g, '\n');
            for (const f of FILES) {
                let src = fs.readFileSync(f, 'utf8');
                src = src.replace(/const BEAD_NAMES = \{[^\n]*/, l => { for (const m of l.matchAll(/N\('([^']*)'\)/g)) keys.add('couleur|' + m[1]); return ''; }); // les couleurs des perles : i18n(x, {ctx: 'couleur'})
                for (const re of [new RegExp(`\\bi18n\\(${S}`, 'g'), new RegExp(`\\bN\\(${S}`, 'g'), new RegExp(`\\b(?:title|desc): ${S}`, 'g')]) for (const m of src.matchAll(re)) { const s = un(m[1]); if (/[a-zà-ÿ]{2}/i.test(s)) keys.add(s); }
                for (const m of src.matchAll(new RegExp(`\\b(?:T\\.g\\(\\w+|\\bg\\(), ${S}, ${S}`, 'g'))) { keys.add(un(m[1])); keys.add(un(m[2])); }
                for (const m of src.matchAll(new RegExp(`card\\(index, w, ${S}`, 'g'))) keys.add(un(m[1]));
            }
            const miss = [];
            for (const k of keys) for (const [c, d] of langs) if (!(k in d) || !String(d[k]).trim()) miss.push(`${c} : ${k}`);
            assert.deepEqual(miss.slice(0, 20), [], `${miss.length} manquent`);
            assert.ok(keys.size > 500, 'toutes les phrases sont lues : ' + keys.size);
            const p2 = await ctx.newPage(); p2.on('pageerror', e => errors.push('en : ' + e.message));
            await p2.addInitScript(() => { try { localStorage.setItem('lcnda-langue', 'en'); localStorage.setItem('genealogie-menu-tresors', '1'); } catch (_) {} });
            await p2.goto(base, { timeout: 90000 }); await p2.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.L21td, null, { timeout: 60000 });
            await p2.evaluate(() => window.LCNDA_EXT.tresors.open('piece-1900')); await p2.waitForSelector('[data-room]', { timeout: 20000 });
            assert.match(await p2.$eval('[data-tr-body]', e => e.innerText), /Click/);
            await p2.close();
        });

        await t('aucune erreur dans la page', () => assert.deepEqual(errors, []));
    } finally { await browser.close(); srv.kill(); }
    finish();
})();
function finish() { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (_) {} console.log(`${failed ? '✗' : '✓'} trésors lot 21 ter : ${count} vérifications${failed ? `, ${failed} en échec` : ''}`); process.exit(failed ? 1 : 0); }
