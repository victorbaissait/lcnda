'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * ✨ Trésors — lot 21 et 21 bis (assets/js/heritage-tresors-lot21.js, -lot21b.js, -lot21c.js) :   node tests/test-tresors-lot21.js
 * Le petit arbre des Trésors (tests/tresors-seed.php + tests/tresors-jeux2-seed.php + tests/tresors-lot21-seed.php).
 * Les 44 trésors s'ouvrent depuis l'onglet et produisent quelque chose (aperçu d'impression, SVG, fichier, partie) ;
 * jamais une personne vivante ni une fiche confidentielle ; la boîte à secrets chiffre / déchiffre et refuse une mauvaise phrase ;
 * le STL est valide ; la consultation (kiosque) ne modifie rien et n'envoie rien ; rien ne déborde à 390 px (clair et sombre) ;
 * aucune erreur ; toutes les phrases sont traduites. Une capture par trésor (TRESORS_SHOTS=dossier).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');
const appRoot = path.resolve(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-tresors-lot21-')); fs.mkdirSync(path.join(tmp, 'media'));
const env = { ...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1' };
const shots = process.env.TRESORS_SHOTS || '';
let failed = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const FILES = ['heritage-tresors-lot21.js', 'heritage-tresors-lot21b.js', 'heritage-tresors-lot21c.js'].map(f => path.join(appRoot, 'assets/js', f));
/** les 44 trésors et leur partie */
const GROUPS = {
    'puzzle-imprimable': 'creer', 'cartes-ancetres': 'creer', 'livre-enfants': 'creer', 'abecedaire': 'creer', 'ex-libris': 'creer', 'etiquettes': 'creer', 'timbre-famille': 'creer',
    'maquette-maison': 'creer', 'frise-geante': 'creer', 'arbre-empreintes': 'creer', 'mots-croises': 'jouer', 'oie-imprimable': 'jouer', 'jeu-symboles': 'jouer', 'dominos-generations': 'jouer',
    'habiller-ancetre': 'jouer', 'records-famille': 'decouvrir', 'herbier': 'decouvrir', 'animaux-ferme': 'decouvrir', 'tubes-epoque': 'decouvrir', 'valise-emigrant': 'decouvrir',
    'menu-noces': 'decouvrir', 'famille-chiffres': 'decouvrir', 'toise': 'memoire', 'dessins-enfants': 'memoire', 'premieres-fois': 'memoire', 'mur-des-voix': 'memoire',
    'dictionnaire-famille': 'memoire', 'kit-cousinade': 'memoire', 'expose-ecole': 'memoire', 'boite-secrets': 'memoire',
    'arbres-plantes': 'memoire', 'refaire-photo': 'creer', 'patchwork': 'creer', 'saynete': 'jouer', 'bingo-cousinade': 'jouer', 'quiz-ancetre': 'jouer', 'defis-semaine': 'decouvrir',
    'medaillon-3d': 'creer', 'plaque-ici-vecut': 'creer', 'calendrier-avent': 'jouer', 'coloriage-photo': 'creer', 'podcast-famille': 'memoire', 'devine-annee': 'jouer', 'voyage-objet': 'memoire',
};
const KEYS = Object.keys(GROUPS);
/** jamais : la personne vivante (Léa MARTIN, née en 1990 ; Henri MARTIN né en 1994) ni la fiche confidentielle (Hortense VALOMBRE) */
const LEAK = /\bLéa\b|Hortense|\b1994\b|vacances de Léa|peau du ventre/;

(async () => {
    let pw = null; for (const m of ['playwright', '/opt/node-tools/node_modules/playwright']) { try { pw = require(m); break; } catch (_) {} }
    const phpPath = findPhp([devBundledPhp()]);
    if (!pw || !phpPath) { console.log('— Playwright ou PHP absent : sauté'); return finish(); }
    for (const f of ['tresors-seed.php', 'tresors-jeux2-seed.php', 'tresors-lot21-seed.php']) {
        const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), path.join(__dirname, f)], { cwd: appRoot, encoding: 'utf8', env });
        if (r.status !== 0 || !/ok$/.test(r.stdout)) throw new Error(f + ' : ' + (r.stderr || r.stdout));
    }
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pp = s.address().port; s.close(() => res(pp)); }); });
    const srv = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const browser = await pw.chromium.launch(), errors = [];
    try {
        const ctx = await browser.newContext({ viewport: { width: 1300, height: 950 }, acceptDownloads: true });
        const page = await ctx.newPage();
        page.on('pageerror', e => errors.push(e.message)); page.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); });
        page.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errors.push(m.text()); });
        await page.goto(base, { timeout: 90000 }); await page.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.tresors && window.LCNDA_EXT.L21c, null, { timeout: 60000 });
        await page.evaluate(() => { localStorage.setItem('genealogie-menu-tresors', '1'); window.LCNDA_APP.applyMenuOrder?.(); });
        const open = async key => { await page.evaluate(k => window.LCNDA_EXT.tresors.open(k), key); await page.waitForSelector(`[data-tr-page="${key}"] [data-tr-body] > *`, { timeout: 20000 }); await page.waitForTimeout(450); };
        const body = () => page.$eval('[data-tr-body]', b => b.innerText);
        const html = () => page.$eval('[data-tr-body]', b => b.innerHTML);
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
        const download = async sel => { const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 15000 }), page.click(sel)]); const p = await dl.path(); return { name: dl.suggestedFilename(), data: fs.readFileSync(p) }; };
        /** rien ne dépasse à droite (la page entière, et chaque élément de la page du trésor) */
        const overflow = () => page.evaluate(() => { const w = document.documentElement.clientWidth, pg = document.querySelector('[data-tr-page]'), bad = [];
            if (document.documentElement.scrollWidth > w + 1) bad.push(`page ${document.documentElement.scrollWidth} > ${w}`);
            pg?.querySelectorAll('*').forEach(el => { const r = el.getBoundingClientRect(); if (r.width && r.right > w + 1 && !el.closest('svg') && !el.closest('details:not([open]) > :not(summary)') && !el.closest('[data-l21-scroll]') && getComputedStyle(el).position !== 'fixed' && getComputedStyle(el).visibility !== 'hidden') bad.push(`${el.tagName.toLowerCase()}.${String(el.className).slice(0, 40)} ${Math.round(r.right)}`); });
            return bad.slice(0, 6); });
        const noLeak = (txt, what) => { const m = String(txt).match(LEAK); assert.equal(m && m[0], null, `${what} : « ${m && m[0]} » ne doit pas paraître`); };

        await t('les 44 trésors sont dans l’onglet, chacun dans sa partie, sans doublon', async () => {
            const got = await page.evaluate(k => k.map(x => window.LCNDA_EXT.tresorFeatures.filter(f => f.key === x).map(f => f.group).join('+')), KEYS);
            assert.deepEqual(got, Object.values(GROUPS));
            // l'onglet les montre (tuiles de la grille)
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
                    const r = await page.evaluate(() => { const b = document.querySelector('[data-tr-body]'); return { len: b.innerText.trim().length, svg: b.querySelectorAll('svg').length, canvas: b.querySelectorAll('canvas').length, print: !!document.querySelector('[data-tr-page] .page-header [data-tr-print]'), text: b.innerText + ' ' + [...b.querySelectorAll('svg text, option')].map(x => x.textContent).join(' ') }; });
                    if (r.len < 20) bad.push(`${k} : vide`);
                    noLeak(r.text, k);
                    if (r.print && !['boite-secrets', 'refaire-photo'].includes(k)) { // refaire-photo : il faut d'abord la nouvelle photo (plus bas)
                     const p = await preview(); if (!p.pages && !p.svg && p.text.trim().length < 20) bad.push(`${k} : aperçu vide`); noLeak(p.text, k + ' (impression)'); }
                    await shot(k);
                } catch (e) { bad.push(`${k} : ${String(e.message || e).split('\n')[0]}`); }
            }
            assert.deepEqual(bad, []);
        });

        await t('🖨 les créations : une planche A4 en SVG, et l’aperçu d’impression (A4)', async () => {
            for (const k of ['puzzle-imprimable', 'cartes-ancetres', 'livre-enfants', 'abecedaire', 'etiquettes', 'timbre-famille', 'maquette-maison', 'frise-geante', 'arbre-empreintes', 'mots-croises', 'oie-imprimable', 'jeu-symboles', 'habiller-ancetre']) {
                await open(k);
                assert.ok(await page.$('[data-l21-out] [data-l21-page] svg'), `${k} : la planche`);
                const p = await preview(); assert.ok(p.pages >= 1 && p.svg >= 1, `${k} : l’aperçu`);
            }
        });

        await t('🧩 le puzzle : des pièces découpées ; 🗓️ la frise géante : plusieurs feuilles ; 🪿 l’oie : 63 cases et de vrais événements', async () => {
            await open('puzzle-imprimable'); const cuts = await page.$$eval('[data-l21-out] [data-l21-page="0"] svg path', l => l.filter(x => /C/.test(x.getAttribute('d') || '')).length); assert.ok(cuts >= 4, 'les traits de coupe : ' + cuts);
            assert.match(await body() + await html(), /\d+ pièces/);
            await open('frise-geante'); const p = await preview(); assert.ok(p.pages >= 2, 'plusieurs feuilles : ' + p.pages);
            await open('oie-imprimable'); const txt = await html(); assert.match(txt, />63</); assert.match(await body() + txt, /Baptiste|MAZAUD|Jean/);
        });

        await t('🎫 le timbre de fantaisie dit qu’il n’est pas un vrai timbre ; 📚 l’ex-libris ouvre le Dessin vectoriel', async () => {
            await open('timbre-famille'); assert.match(await html(), /fantaisie|ne vaut pas/i);
            await open('ex-libris'); assert.ok(await page.$('[data-tr-page] .page-header [data-exl-open]'), 'le raccourci');
        });

        await t('🟡 le jeu des symboles : deux cartes ont toujours exactement un symbole en commun', async () => {
            const r = await page.evaluate(() => { const H = window.LCNDA_EXT.L21; const out = {}; for (const n of [2, 3, 5]) { const c = H.fano(n), bad = []; for (let i = 0; i < c.length; i++) for (let j = i + 1; j < c.length; j++) { const s = c[i].filter(x => c[j].includes(x)).length; if (s !== 1) bad.push([i, j, s]); } out[n] = { cards: c.length, per: c[0].length, bad: bad.length }; } return out; });
            assert.deepEqual(r[2], { cards: 7, per: 3, bad: 0 }); assert.deepEqual(r[3], { cards: 13, per: 4, bad: 0 }); assert.deepEqual(r[5], { cards: 31, per: 6, bad: 0 });
        });

        await t('🔠 mots croisés et mots mêlés tirés de l’arbre', async () => {
            await open('mots-croises'); assert.match(await body() + await html(), /MAZAUD|LACOMBE|DURAND|VALOMBRE|MARTIN/);
        });

        await t('👪 les dominos « parents / enfants » : sept familles, la partie s’ouvre réglée', async () => {
            await open('dominos-generations');
            const fams = await page.$$eval('[data-dom-fams] li, [data-dom-fams] > *', l => l.length); assert.ok(fams >= 7, 'sept familles : ' + fams);
            noLeak(await body(), 'dominos');
            await page.click('[data-tr-page] .page-header [data-dom-play]');
            await page.waitForFunction(() => window.LCNDA_APP.state.module === 'jeu' && document.querySelector('.jf-page'), null, { timeout: 20000 });
            const sub = await page.$('#jf-setup-form [type=submit]'); if (sub) await sub.click();
            await page.waitForSelector('.jf-page [data-jf-play] *', { timeout: 20000 });
            const txt = await page.$eval('.jf-page', e => e.innerText); noLeak(txt, 'la partie de dominos');
            const fam = await page.evaluate(async () => { const f = await window.LCNDA_JEUX_DOMINOS_FAMILLE.famFaces(3); return f ? f.map(x => x.members.map(m => m.name).join(',')).join(' ; ') : ''; }); assert.equal(fam.split(' ; ').length, 7, fam); assert.ok(!/Hortense|Léa/.test(fam), fam);
        });

        await t('🏆 records, 🔢 la famille en chiffres, 🍽️ le menu de noces : chaque chiffre dit sa source (↗)', async () => {
            await open('records-famille'); assert.ok((await page.$$('[data-rec]')).length >= 3, 'des records');
            await open('famille-chiffres'); assert.ok(await page.$('[data-l21-out] svg, [data-tr-body] svg'));
            await open('menu-noces'); assert.ok((await page.$$('[data-menu-src] a[target=_blank], [data-tr-body] a[target=_blank]')).length >= 1, 'les sources ↗');
            await open('valise-emigrant'); const hrefs = await page.$$eval('[data-facts] a[target=_blank]', l => l.map(a => a.href)); assert.ok(hrefs.length >= 3 && hrefs.every(h => /^https:\/\//.test(h)), 'chaque fait a son lien');
            await open('tubes-epoque'); const s = await page.$$eval('[data-songs] a[target=_blank]', l => l.length); assert.ok(s >= 3, 'des liens ↗ seulement'); assert.equal(await page.$('[data-songs] audio'), null, 'pas de musique dans l’app');
        });

        await t('🌿 l’herbier (catalogue des espèces) et 🐄 les animaux de la ferme (races locales)', async () => {
            await open('herbier'); assert.ok((await body()).length > 60);
            await open('animaux-ferme'); assert.ok(await page.$('[data-farm]'));
        });

        await t('📕 le petit dictionnaire de la famille : l’expression, pas celle d’une fiche confidentielle', async () => {
            await open('dictionnaire-famille'); const txt = await body();
            assert.match(txt, /Faire la grole/); noLeak(txt, 'dictionnaire');
            const p = await preview(); assert.match(p.text, /Faire la grole/); noLeak(p.text, 'dictionnaire imprimé');
        });

        await t('🔐 la boîte à secrets : chiffrer, rouvrir avec la phrase, refuser une mauvaise phrase ; la phrase n’est jamais gardée', async () => {
            await open('boite-secrets');
            assert.match(await page.$eval('[data-secret-warn]', e => e.innerText), /perdue.*jamais/);
            const sent = []; const onReq = r => { if (r.method() === 'POST') sent.push(r.postData() || ''); }; page.on('request', onReq);
            await page.fill('[data-sec-form] [name=title]', 'Pour les 18 ans de Lucie');
            await page.fill('[data-sec-form] [name=text]', 'Le trésor est sous le tilleul de la ferme MAZAUD.');
            await page.fill('[data-sec-form] [name=pass]', 'grand-mere-durand-1890'); await page.fill('[data-sec-form] [name=pass2]', 'grand-mere-durand-1890');
            await page.click('[data-sec-form] [type=submit]'); await page.waitForSelector('[data-sec-list] [data-sec]', { timeout: 20000 });
            page.off('request', onReq);
            const all = sent.join('\n'); assert.ok(all.length > 0, 'rangé'); assert.ok(!/tilleul|grand-mere-durand/.test(all), 'ni le texte ni la phrase ne partent en clair');
            const stored = await page.evaluate(() => window.LCNDA_APP.api('tresors', { kind: 'secret' }).then(r => r.items[0]));
            assert.ok(stored.body.length > 20 && !/tilleul/.test(stored.body) && stored.data.salt && stored.data.iv && !JSON.stringify(stored).includes('grand-mere'));
            await page.fill('[data-sec] [data-sec-pass]', 'pas-la-bonne-phrase'); await page.click('[data-sec] [data-sec-open]');
            await page.waitForSelector('[data-sec] [data-sec-bad]', { timeout: 20000 }); assert.equal(await page.$('[data-sec] [data-sec-text]'), null);
            await page.fill('[data-sec] [data-sec-pass]', 'grand-mere-durand-1890'); await page.click('[data-sec] [data-sec-open]');
            await page.waitForSelector('[data-sec] [data-sec-text]', { timeout: 20000 });
            assert.equal(await page.$eval('[data-sec] [data-sec-text]', e => e.textContent), 'Le trésor est sous le tilleul de la ferme MAZAUD.');
            // et directement : aller-retour, et une phrase fausse rend null
            const r = await page.evaluate(async () => { const B = window.LCNDA_EXT.L21b, box = await B.seal('é ✓ 🌳', 'phrase-secrete-1'); return [await B.unseal(box, 'phrase-secrete-1'), await B.unseal(box, 'phrase-secrete-2'), box.alg]; });
            assert.deepEqual(r, ['é ✓ 🌳', null, 'PBKDF2-SHA256/AES-GCM-256']);
        });

        await t('🧊 le médaillon 3D : un STL valide (ASCII, facettes, nombres finis)', async () => {
            await open('medaillon-3d');
            const f = await download('[data-tr-page] .page-header [data-3d-stl]');
            assert.match(f.name, /\.stl$/);
            const s = f.data.toString('utf8');
            assert.match(s, /^solid \S+\n/); assert.match(s.trimEnd(), /endsolid \S+$/);
            const facets = s.match(/facet normal/g).length, loops = s.match(/outer loop/g).length, verts = s.match(/vertex /g).length, ends = s.match(/endfacet/g).length;
            assert.ok(facets > 50); assert.equal(loops, facets); assert.equal(ends, facets); assert.equal(verts, facets * 3);
            const nums = s.match(/(?:vertex|normal)\s+(\S+)\s+(\S+)\s+(\S+)/g).flatMap(l => l.trim().split(/\s+/).slice(1).map(Number));
            assert.ok(nums.every(Number.isFinite), 'des nombres finis');
            const info = await page.$eval('[data-3d-info]', e => e.textContent); assert.match(info, new RegExp(String(facets)));
            // l'arbre en relief aussi
            const tree = await page.evaluate(() => { const T = window.LCNDA_EXT.tresors.T; return T.tree().then(tr => { const m = window.LCNDA_EXT.L21c.model3d(T, tr, { kind: 'tree', gens: 3 }); return { tris: m.tris, ok: m.stl.startsWith('solid') && (m.stl.match(/facet normal/g) || []).length === m.tris }; }); });
            assert.ok(tree.ok && tree.tris > 50, JSON.stringify(tree));
        });

        await t('🎙️ le podcast : un WAV assemblé sur l’ordinateur, sans musique', async () => {
            await open('podcast-famille');
            await page.click('[data-tr-page] .page-header [data-pod-build]');
            await page.waitForSelector('[data-pod-ready] audio', { timeout: 30000 });
            const head = await page.evaluate(async () => { const a = document.querySelector('[data-pod-ready] audio'), b = await (await fetch(a.src)).arrayBuffer(); return String.fromCharCode(...new Uint8Array(b.slice(0, 4))) + String.fromCharCode(...new Uint8Array(b.slice(8, 12))) + ':' + b.byteLength; });
            assert.match(head, /^RIFFWAVE:\d+/); assert.ok(Number(head.split(':')[1]) > 44 + 8000);
        });

        await t('📅 Devine l’année : la bonne date s’ouvre en mode « photos », sans la photo d’une personne vivante', async () => {
            const ev = await page.evaluate(async () => { await window.LCNDA_LAZY.load('jeux'); const J = window.LCNDA_JEUX_FAMILLE, L = window.LCNDA_JEUX_LOGIQUE; const { data, people } = await J.peopleFor({ scope: { kind: 'all' } }); return L.timelineEvents(data, people, { kinds: ['photo'] }).map(e => `${e.kind}|${e.text}|${e.date && e.date.y}|${e.img || ''}`); });
            assert.ok(ev.length >= 2 && ev.every(s => s.startsWith('photo|')), JSON.stringify(ev));
            assert.ok(ev.some(s => /\|1902/.test(s)) && ev.some(s => /\|1925/.test(s)), JSON.stringify(ev)); assert.ok(!ev.some(s => /1998|Léa|vacances/.test(s)), 'pas la photo de la personne vivante');
            assert.ok(!ev.some(s => /1902|1925/.test(s.split('|')[1])), 'l’année n’est pas dans le titre');
            await open('devine-annee');
            await page.click('[data-tr-page] .page-header [data-gy-play]');
            await page.waitForFunction(() => window.LCNDA_APP.state.module === 'jeu' && document.querySelector('.jf-page'), null, { timeout: 20000 });
            const sub = await page.$('#jf-setup-form [type=submit]'); if (sub) await sub.click();
            await page.waitForSelector('.jf-page [data-jf-play] *', { timeout: 20000 });
            const h = await page.$eval('.jf-page', e => e.innerHTML); assert.match(h, /jft-img|moisson|noce/i); assert.ok(!/vacances-1998/.test(h));
        });

        await t('🎭 la saynète, 🎯 le bingo, 🔮 le quiz, 🏅 les défis, 🎄 l’Avent : des parties qui marchent', async () => {
            await open('saynete'); assert.ok((await page.$$('[data-line]')).length >= 3, 'des répliques');
            await open('bingo-cousinade'); const p = await preview(); assert.ok(p.pages >= 1 && p.svg >= 1);
            await open('quiz-ancetre'); await page.waitForSelector('[data-quiz-res]', { timeout: 10000 });
            const before = await page.$eval('[data-quiz-res]', e => e.innerText);
            for (const btn of await page.$$('[data-quiz] [data-seg] [data-v]:last-child')) await btn.click();
            const after = await page.$eval('[data-quiz-res]', e => e.innerText); assert.ok(before.length > 10 && after.length > 10);
            noLeak(before + after, 'quiz');
            await open('defis-semaine'); assert.ok(await page.$('[data-ch-done]'));
            await open('calendrier-avent'); assert.equal((await page.$$('[data-tr-body] [data-av-d]')).length, 24);
            await page.click('[data-av-d="1"]'); await page.waitForTimeout(200); assert.ok((await page.$eval('[data-av-d="1"]', e => e.innerText)).length > 5, 'la case s’ouvre');
        });

        await t('📸 refaire la photo, 🖍️ coloriage d’une photo : un canevas, rien n’est envoyé', async () => {
            await open('refaire-photo'); assert.ok(await page.$('[data-rp-file]'));
            assert.ok(!/vacances/.test(await page.$eval('[data-rp-form] select', e => e.innerText)), 'pas la photo d’une personne vivante');
            await page.setInputFiles('[data-rp-file]', path.join(tmp, 'media', 'portrait-jean.png'));
            await page.waitForSelector('[data-rp-canvas]', { timeout: 10000 });
            const p = await preview(); assert.ok(p.svg >= 1, 'l’avant / après à imprimer');
            await open('coloriage-photo'); assert.ok(await page.$('[data-tr-body] input[type=file], [data-col-canvas]'));
        });

        await t('🗺️ le voyage d’un objet : les étapes et la carte ; le raccourci depuis l’inventaire des objets', async () => {
            await open('voyage-objet'); assert.ok(await page.$('[data-trip-steps], [data-tr-body] .empty-line, [data-tr-body] .empty'));
            await open('objets-famille'); const b = await page.$('[data-obj-trip]'); assert.ok(b, 'le bouton « Son voyage »');
            await b.click(); await page.waitForSelector('[data-tr-page="voyage-objet"] [data-trip-steps]', { timeout: 20000 });
            assert.ok(await page.$('[data-trip-map] svg, [data-trip-map] .leaflet-container, [data-trip-map] *'));
        });

        await t('📏 la toise, 🌟 les premières fois, 🖍️ les dessins : ranger, puis « ↶ Annuler » à la suppression', async () => {
            await open('toise');
            const f = await page.$('[data-toise-form]'); assert.ok(f);
            await page.fill('[data-toise-form] [name=child]', 'Lucie');
            await page.fill('[data-toise-form] [name=cm]', '112');
            await page.fill('[data-toise-form] [name=date]', '2026-09-01');
            await page.click('[data-toise-form] [type=submit]'); await page.waitForTimeout(800);
            const n = () => page.evaluate(() => window.LCNDA_APP.api('tresors', { kind: 'height' }).then(r => r.items.length));
            assert.equal(await n(), 1);
            await page.waitForSelector('[data-toise-chart] svg'); const p = await preview(); assert.ok(p.svg >= 1, 'la toise à imprimer');
            await page.click('[data-toise-del]'); await page.waitForTimeout(600); assert.equal(await n(), 0, 'supprimée tout de suite, sans confirmation');
            await page.locator('.ui-toast button', { hasText: 'Annuler' }).last().click(); await page.waitForTimeout(800);
            assert.equal(await n(), 1, 'revenue');
            await open('premieres-fois'); assert.ok(await page.$('[data-fi-form]'));
            await open('dessins-enfants'); assert.ok(await page.$('[data-dr-form] input[type=file]'));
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

        await t('consultation (mode kiosque) : lecture seule, aucun envoi, pas de secrets ni de mesures', async () => {
            await page.evaluate(() => document.body.classList.add('is-kiosk'));
            const posts = []; const onReq = r => { if (r.method() === 'POST' && !/action=save_settings/.test(r.url())) posts.push(r.url()); }; page.on('request', onReq);
            for (const k of KEYS) await open(k);
            for (const [k, sel] of [['boite-secrets', '[data-sec-form], [data-sec-list]'], ['toise', '[data-toise-form]'], ['premieres-fois', '[data-fi-form]'], ['dessins-enfants', '[data-dr-form]'], ['arbres-plantes', 'form'], ['defis-semaine', '[data-ch-done]']]) {
                await open(k); assert.equal(await page.$(`[data-tr-body] ${sel.split(', ').join(', [data-tr-body] ')}`), null, `${k} : rien à modifier`);
            }
            await open('objets-famille'); assert.equal(await page.$$('[data-obj-heir-edit], [data-obj-edit], [data-obj-add]').then(l => l.length), 0);
            await page.waitForTimeout(300); page.off('request', onReq);
            assert.deepEqual(posts, []);
            await page.evaluate(() => document.body.classList.remove('is-kiosk'));
        });

        await t('le vrai mode consultation (serveur) : ni secrets ni mesures, ni vivants ni fiche confidentielle, aucune écriture, rien n’est envoyé', async () => {
            const kin = await page.evaluate(() => window.LCNDA_APP.api('kiosk_enter', {}, { method: 'POST', body: { password: 'secret-1234' } }).then(() => true, e => e.message));
            assert.equal(kin, true, 'entrer en consultation');
            try {
                await page.goto(base); await page.waitForFunction(() => window.LCNDA_EXT?.L21c && document.body.classList.contains('is-kiosk'), null, { timeout: 60000 });
                const r = await page.evaluate(async () => { const A = window.LCNDA_APP, n = k => A.api('tresors', { kind: k }).then(x => x.items.length);
                    const tr = await A.api('tresor_tree'); const names = (tr.people || Object.values(tr.persons || {})).map(p => `${p.first || ''} ${p.last || ''}`);
                    const w = await A.api('tresor_write', {}, { method: 'POST', body: { op: 'save', item: { kind: 'height', title: 'x', data: { child: 'x', cm: 1 } } } }).then(() => 'écrit', e => e.message);
                    return { secret: await n('secret'), height: await n('height'), interview: await n('interview'), names: names.join(', '), w }; });
                assert.equal(r.secret, 0, 'pas de secrets'); assert.equal(r.height, 0, 'pas de mesures'); assert.equal(r.interview, 1, 'les entretiens restent');
                assert.ok(!/Léa|Hortense/.test(r.names), r.names); assert.notEqual(r.w, 'écrit', 'aucune écriture');
                const posts = []; const onReq = q => { if (q.method() === 'POST' && !/action=(save_settings|kiosk_exit)/.test(q.url())) posts.push(q.url()); }; page.on('request', onReq);
                const bad = [];
                for (const k of KEYS) { await open(k); const txt = await page.evaluate(() => { const b = document.querySelector('[data-tr-body]'); return b.innerText + ' ' + [...b.querySelectorAll('svg text, option')].map(x => x.textContent).join(' '); }); const m = txt.match(LEAK); if (m) bad.push(`${k} : ${m[0]}`); }
                assert.deepEqual(bad, []);
                await open('boite-secrets'); assert.equal(await page.$('[data-sec-form], [data-sec-list]'), null);
                await page.waitForTimeout(300); page.off('request', onReq);
                assert.deepEqual(posts, []);
            } finally {
                await page.evaluate(() => window.LCNDA_APP.api('kiosk_exit', {}, { method: 'POST', body: { password: 'secret-1234' } }).catch(() => null));
                await page.goto(base); await page.waitForFunction(() => window.LCNDA_EXT?.L21c && !document.body.classList.contains('is-kiosk'), null, { timeout: 60000 });
            }
        });

        await t('toutes les phrases sont traduites dans les 7 langues (en, es, de, it, pt, pl, nl), et l’app les affiche', async () => {
            const langs = ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl'].map(c => [c, JSON.parse(fs.readFileSync(path.join(appRoot, `assets/i18n/${c}.json`), 'utf8'))]);
            const keys = new Set();
            const games = ['app-jeu-dominos.js', 'app-jeu-timeline.js', 'heritage-tresors-jeux2.js'].map(f => path.join(appRoot, 'assets/js', f));
            for (const f of [...FILES, ...games]) {
                const src = fs.readFileSync(f, 'utf8');
                for (const m of src.matchAll(/\bi18n\('((?:[^'\\]|\\.)*)'/g)) keys.add(m[1].replace(/\\'/g, "'").replace(/\\n/g, '\n'));
                if (FILES.includes(f)) for (const m of src.matchAll(/\b(?:title|desc): '((?:[^'\\]|\\.)*)'/g)) { const s = m[1].replace(/\\'/g, "'"); if (/[a-zà-ÿ]{3}/i.test(s) && !s.startsWith('__')) keys.add(s); }
            }
            // les données passées à i18n(variable) : cases de l'oie, habits, valise, premières fois, quiz, bingo
            ['🪿 Oie : rejoue ce que tu viens de faire', 'Robe', 'Le billet du bateau', 'Premiers pas', 'Ton travail rêvé ?', '…porte des lunettes', 'Neuf carrés', 'L’Argentine', '1 câlin'].forEach(k => keys.add(k));
            const miss = [];
            for (const k of keys) for (const [c, d] of langs) if (!(k in d) || !String(d[k]).trim()) miss.push(`${c} : ${k}`);
            assert.deepEqual(miss.slice(0, 20), [], `${miss.length} manquent`);
            assert.ok(keys.size > 400, 'toutes les phrases sont lues : ' + keys.size);
            // l'app traduit pour de vrai : en anglais, la boîte à secrets dit son avertissement en anglais
            const p2 = await ctx.newPage(); p2.on('pageerror', e => errors.push('en : ' + e.message));
            await p2.addInitScript(() => { try { localStorage.setItem('lcnda-langue', 'en'); localStorage.setItem('genealogie-menu-tresors', '1'); } catch (_) {} });
            await p2.goto(base, { timeout: 90000 }); await p2.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.L21b, null, { timeout: 60000 });
            await p2.evaluate(() => window.LCNDA_EXT.tresors.open('boite-secrets')); await p2.waitForSelector('[data-secret-warn]', { timeout: 20000 });
            assert.match(await p2.$eval('[data-secret-warn]', e => e.innerText), /passphrase is never stored/);
            await p2.close();
        });

        await t('aucune erreur dans la page', () => assert.deepEqual(errors, []));
    } finally { await browser.close(); srv.kill(); }
    finish();
})();
function finish() { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (_) {} console.log(`${failed ? '✗' : '✓'} trésors lot 21 : ${count} vérifications${failed ? `, ${failed} en échec` : ''}`); process.exit(failed ? 1 : 0); }
