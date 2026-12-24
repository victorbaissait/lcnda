'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🔎 Enquête photo, « 👁 Ce que je vois » : les 19 guides de plus (assets/js/heritage-enquete-photo-guides2.js + -guides2-data.js) :
 *   node tests/test-enquete-photo-guides2.js            (SHOTS=dossier pour garder des captures)
 *  1. Sans navigateur :
 *     - les 19 guides, chacun dans la grille des aides ; chaque fait a sa source ↗ (https), une fourchette cohérente, un croquis connu ;
 *     - les critères : seulement ceux que les faits ont vraiment (au moins deux valeurs) ; le filtre (OU dans un critère, ET entre critères, l'année) ;
 *     - ＋ Indice : la fourchette « de … à … » et « Supposé » pour un fait « à confirmer » ;
 *     - les croquis : rien d'extérieur (ni image, ni lien, ni script) ; le module ne lit que assets/data/ sur ce serveur (ni API, ni autre adresse) ;
 *     - ⛰ et 📷 Panoramax : lien seulement (licence pas relue), aucune coordonnée dans une adresse ;
 *     - index.php : les faits puis le module, ?v= ; la CSS ; les textes traduits dans les 7 premières langues ; le TSV à 8 colonnes.
 *  2. Navigateur (port 20970) : chaque guide s'ouvre (par la grille des aides) ; un critère filtre la liste ; ＋ Indice ouvre l'indice avec
 *     sa fourchette ; les boutons des questions ; 🌉 les ponts datés (Wikidata, livrés) près d'un lieu et par nom ; 📰 un titre de journal (BnF, livré) ;
 *     mode consultation et invité du réseau : on lit, ni ＋ Indice ni lien Panoramax, aucune requête ; 390 px clair et sombre : rien ne déborde ;
 *     aucune erreur JS. Noms inventés seulement (MAZAUD, LACOMBE, DURAND, VALOMBRE).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');

const appRoot = path.resolve(__dirname, '..');
const PORT = 20970;
let chromium = null;
try { ({ chromium } = require('playwright')); } catch (_) { try { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); } catch (__) { chromium = null; } }
const sleep = ms => new Promise(r => setTimeout(r, ms));
const src = f => fs.readFileSync(path.join(appRoot, f), 'utf8');
const FILES = ['assets/js/heritage-enquete-photo-guides2-data.js', 'assets/js/heritage-enquete-photo-guides2.js'];
const KEYS19 = ['coiffures', 'accessoires', 'robes', 'classe', 'jouets', 'mobilier', 'devantures', 'pubs', 'journal', 'animaux', 'bateaux', 'avions', 'machines', 'instruments', 'ponts', 'tombes', 'obliterations', 'montagne', 'aujourdhui'];

function loadModule() {
    const w = { LCNDA_EXT: {}, addEventListener() {} };
    const doc = { body: { classList: { contains: () => false } }, documentElement: { classList: { contains: () => false } }, addEventListener() {} };
    const st = global.setTimeout; global.setTimeout = () => 0; // install() attend l'Enquête photo : pas ici
    try { for (const f of FILES) new Function('window', 'document', src(f))(w, doc); } finally { global.setTimeout = st; }
    return { G: w.LCNDA_EXT.enquetePhotoGuides2, D: w.LCNDA_EXT.guides2Data };
}

async function browserPart(out) {
    const phpPath = findPhp([devBundledPhp()]);
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-guides2-'));
    const dir = path.join(tmp, 'data'); fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
    const env = { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4', GENEALOGY_TEST: '1' };
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], { cwd: appRoot, encoding: 'utf8', env }); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; };
    const seed = JSON.parse(php(String.raw`require 'lib/paths.php'; $p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start) VALUES(1,'Jeanne','LACOMBE','female','deceased',1)");
$im = imagecreatetruecolor(400, 260); imagefilledrectangle($im, 0, 0, 399, 259, imagecolorallocate($im, 120, 110, 95)); imagepng($im, MEDIA_DIR . '/noce.png');
$pdo->prepare("INSERT INTO media(title, media_type, filename, thumbnail) VALUES(?, 'image', ?, ?)")->execute(['Carte postale : la noce LACOMBE – DURAND à Valombre', 'noce.png', 'noce.png']);
echo json_encode(['m' => (int) $pdo->lastInsertId()]);`));
    const base = `http://127.0.0.1:${PORT}/`;
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${PORT}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const browser = await chromium.launch();
    try {
        for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        const p = await ctx.newPage(); const errs = [], reqs = [];
        p.on('pageerror', e => errs.push(e.message));
        p.on('request', r => reqs.push({ url: r.url(), method: r.method() }));
        await p.addInitScript(() => { window.LCNDA_SHEET_LAZY_OFF = true; });
        await p.goto(base);
        await p.waitForFunction(() => window.LCNDA_EXT?.enquetePhoto && window.LCNDA_EXT?.enquetePhotoGuides2 && window.LCNDA_EXT?.enquetePhotoAides && window.LCNDA_APP?.state?.csrf, null, { timeout: 30000 });
        const post = (op, b = {}) => p.evaluate(([o, x]) => window.LCNDA_APP.api('ep_write', {}, { method: 'POST', body: { op: o, ...x } }), [op, b]);
        const shot = async n => { if (process.env.SHOTS) { fs.mkdirSync(process.env.SHOTS, { recursive: true }); await p.screenshot({ path: path.join(process.env.SHOTS, n) }); } };
        const Q = 'dialog.g2-dlg[open]';
        const q = await post('create', { media_ids: [seed.m], title: 'La noce LACOMBE – DURAND' });
        await p.evaluate(id => window.LCNDA_EXT.enquetePhoto.open(id), q.id); await p.waitForSelector('dialog.ep-dlg .ep-chip', { timeout: 15000 }); await sleep(400);
        const closeAll = () => p.evaluate(() => document.querySelectorAll('dialog[open]:not(.ep-dlg)').forEach(d => d.close()));

        /* la grille des aides : les 19 guides */
        await p.evaluate(() => { const t = window.LCNDA_EXT.enquetePhoto.current; t.st.panel = 'aides'; t.renderSide(); });
        out.grid = await p.evaluate(() => [...document.querySelectorAll('dialog.ep-dlg [data-ep-aidek^="g2:"]')].map(b => b.dataset.epAidek.slice(3)));
        /* un guide ouvert depuis la grille (le vrai bouton) */
        await p.click('dialog.ep-dlg [data-ep-aidek="g2:coiffures"]'); await p.waitForSelector(`${Q} .g2-it`, { timeout: 8000 });
        out.fromGrid = await p.evaluate(s => document.querySelector(`${s} [data-g2]`)?.dataset.g2, Q);
        await closeAll();

        /* chaque guide : il s'ouvre, un critère filtre, ＋ Indice donne la fourchette */
        out.guides = {};
        const net0 = reqs.length;
        for (const k of await p.evaluate(() => window.LCNDA_EXT.enquetePhotoGuides2.KEYS())) try {
            await p.evaluate(key => window.LCNDA_EXT.enquetePhotoAides.open('g2:' + key, window.LCNDA_EXT.enquetePhoto.current.api()), k);
            await p.waitForSelector(`${Q} [data-g2="${k}"] .g2-it`, { timeout: 8000 });
            const r = await p.evaluate(([s, key]) => {
                const d = document.querySelector(s), G = window.LCNDA_EXT.enquetePhotoGuides2, g = window.LCNDA_EXT.guides2Data.GUIDES[key];
                const chips = [...d.querySelectorAll('[data-g2-c]')].map(b => [b.dataset.g2C, b.dataset.g2V]);
                return { title: d.querySelector('h2, h3, .h-modal-title, header')?.textContent || '', n0: d.querySelectorAll('.g2-it[data-g2-i]').length, total: g.items.length, chips,
                    crits: G.critsOf(g).list.map(c => c.k), year: !!d.querySelector('[data-g2-year]'), svg: d.querySelectorAll('.g2-it svg.g2-svg').length, src: d.querySelectorAll('.g2-it a[href^="https://"]').length,
                    add: d.querySelectorAll('[data-g2-add]').length, count: d.querySelector('[data-g2-count]').textContent, fams: (window.LCNDA_EXT.enquetePhotoDonnees?.GUIDE_FAMS || {})['g2-' + key] || null };
            }, [Q, k]);
            /* le premier critère : on clique sa première valeur → seulement ces faits */
            const [ck, cv] = r.chips[0] || [];
            if (ck) {
                await p.click(`${Q} [data-g2-c="${ck}"][data-g2-v="${cv}"]`); await sleep(80);
                r.filtered = await p.evaluate(([s, key, c, v]) => { const d = document.querySelector(s), g = window.LCNDA_EXT.guides2Data.GUIDES[key];
                    const idx = [...d.querySelectorAll('.g2-it[data-g2-i]')].map(li => Number(li.dataset.g2I));
                    return { n: idx.length, allMatch: idx.every(i => g.items[i].c?.[c] === v), expected: g.items.filter(it => it.c?.[c] === v).length, on: !!d.querySelector(`[data-g2-c="${c}"][data-g2-v="${v}"].is-on`) }; }, [Q, k, ck, cv]);
                await p.click(`${Q} [data-g2-reset]`); await sleep(50);
                r.afterReset = await p.evaluate(s => document.querySelectorAll(`${s} .g2-it[data-g2-i]`).length, Q);
            }
            /* l'année : un fait daté passe, un fait fini avant non */
            if (r.year) {
                const y = await p.evaluate(key => { const g = window.LCNDA_EXT.guides2Data.GUIDES[key]; const it = g.items.find(x => x.to) || g.items.find(x => x.from); return it.to ? it.to + 1 : it.from - 1; }, k);
                await p.fill(`${Q} [data-g2-year]`, String(y)); await sleep(80);
                r.yearN = await p.evaluate(([s, key, yy]) => { const d = document.querySelector(s), g = window.LCNDA_EXT.guides2Data.GUIDES[key]; const idx = [...d.querySelectorAll('.g2-it[data-g2-i]')].map(li => Number(li.dataset.g2I));
                    return { n: idx.length, ok: idx.every(i => (!g.items[i].from || g.items[i].from <= yy) && (!g.items[i].to || g.items[i].to >= yy)), focus: document.activeElement?.matches?.('[data-g2-year]') }; }, [Q, k, y]);
                await p.click(`${Q} [data-g2-reset]`); await sleep(50);
            }
            /* ＋ Indice sur le premier fait daté */
            const i = await p.evaluate(key => window.LCNDA_EXT.guides2Data.GUIDES[key].items.findIndex(x => x.from || x.to), k);
            const it = await p.evaluate(([key, ii]) => window.LCNDA_EXT.guides2Data.GUIDES[key].items[ii], [k, i]);
            await p.click(`${Q} [data-g2-add="${i}"]`);
            await p.waitForSelector('dialog.h-modal[open] [name="date_from"]', { timeout: 8000 }); await sleep(100);
            r.clue = await p.evaluate(() => { const f = [...document.querySelectorAll('dialog.h-modal[open]')].find(d => d.querySelector('[name="date_from"]'));
                return { text: f.querySelector('[name="text"]')?.value || '', from: f.querySelector('[name="date_from"]').value, to: f.querySelector('[name="date_to"]').value }; });
            r.clueExpect = { from: it.from ? String(it.from) : '', to: it.to ? String(it.to) : '' };
            r.g2Closed = await p.evaluate(s => !document.querySelector(s), Q);
            await closeAll();
            out.guides[k] = r;
        } catch (e) { e.message = `${k} : ${e.message}`; throw e; }
        /* un indice gardé pour de vrai (le premier fait daté de 📰) */
        await p.evaluate(() => window.LCNDA_EXT.enquetePhotoAides.open('g2:journal', window.LCNDA_EXT.enquetePhoto.current.api()));
        await p.waitForSelector(`${Q} [data-g2-add]`);
        const ji = await p.evaluate(() => window.LCNDA_EXT.guides2Data.GUIDES.journal.items.findIndex(x => x.from && x.to));
        await p.click(`${Q} [data-g2-add="${ji}"]`); await p.waitForSelector('dialog.h-modal[open] [name="date_from"]');
        await p.evaluate(() => [...document.querySelectorAll('dialog.h-modal[open]')].find(d => d.querySelector('[name="date_from"]')).querySelector('button[type="submit"]').click()); await sleep(1200);
        out.saved = await p.evaluate(() => (window.LCNDA_EXT.enquetePhoto.current.api().clues || []).map(c => [c.date_from ?? c.from ?? null, c.date_to ?? c.to ?? null, c.text]));
        out.savedExpect = await p.evaluate(i => { const x = window.LCNDA_EXT.guides2Data.GUIDES.journal.items[i]; return [x.from, x.to]; }, ji);
        // seules exceptions : les tuiles de la carte de l'éditeur d'indice de l'app (le champ « lieu » de la fenêtre ＋ Indice, déjà là avant ces guides)
        out.netGuides = reqs.slice(net0).filter(r => !r.url.startsWith(base) && !(r.method === 'GET' && /^https:\/\/tile\.openstreetmap\.org\/\d+\/\d+\/\d+\.png$/.test(r.url))).map(r => r.method + ' ' + r.url);
        await closeAll();

        /* les boutons des questions */
        out.steps = {};
        for (const s of ['gens', 'objets', 'lieu', 'texte', 'dos']) {
            await p.evaluate(sk => { const t = window.LCNDA_EXT.enquetePhoto.current; t.st.panel = 'questions'; t.st.openQ = sk; t.renderSide(); }, s);
            out.steps[s] = await p.evaluate(() => [...document.querySelectorAll('dialog.ep-dlg [data-ep-aide^="g2:"]')].map(b => b.dataset.epAide.slice(3)));
        }
        if (out.steps.lieu?.includes('ponts')) { await p.evaluate(() => { const t = window.LCNDA_EXT.enquetePhoto.current; t.st.openQ = 'lieu'; t.renderSide(); }); await p.click('dialog.ep-dlg [data-ep-aide="g2:ponts"]'); await p.waitForSelector(`${Q} [data-g2="ponts"]`, { timeout: 8000 }); out.stepOpens = true; await closeAll(); }

        /* 🌉 les ponts datés de l'app : par nom, puis près d'un lieu (Albi) */
        await p.evaluate(() => window.LCNDA_EXT.enquetePhotoAides.open('g2:ponts', window.LCNDA_EXT.enquetePhoto.current.api()));
        await p.waitForSelector(`${Q} [data-g2-bq]`);
        await p.click(`${Q} [data-g2-bnear]`); await sleep(150);
        out.bNoPlace = await p.evaluate(s => document.querySelector(`${s} [data-g2-bout]`).textContent, Q);
        await p.fill(`${Q} [data-g2-bq]`, 'Albi'); await p.click(`${Q} [data-g2-bfind]`);
        await p.waitForFunction(s => document.querySelector(`${s} [data-g2-bout] .g2-it, ${s} [data-g2-bout] .empty-line`), Q, { timeout: 15000 });
        out.bByName = await p.evaluate(s => ({ items: [...document.querySelectorAll(`${s} [data-g2-bout] .g2-it`)].map(li => li.textContent.replace(/\s+/g, ' ')), add: document.querySelectorAll(`${s} [data-g2-badd]`).length }), Q);
        await closeAll();
        out.bNear = await p.evaluate(async () => { const r = await window.LCNDA_EXT.enquetePhotoGuides2.bridgesNear({ lat: 43.9289, lon: 2.1464, radius: 10 }); return { n: r.list.length, names: r.list.map(x => x.n), km: r.list.every(x => x.km <= 10), lic: r.meta.licence }; });

        /* 📰 un titre de journal (BnF, livré avec l'app) */
        await p.evaluate(() => window.LCNDA_EXT.enquetePhotoAides.open('g2:journal', window.LCNDA_EXT.enquetePhoto.current.api()));
        await p.waitForSelector(`${Q} [data-g2-pq]`);
        await p.fill(`${Q} [data-g2-pq]`, 'Petit journal'); await p.click(`${Q} [data-g2-pfind]`);
        await p.waitForFunction(s => document.querySelector(`${s} [data-g2-pout] .g2-it, ${s} [data-g2-pout] .empty-line`), Q, { timeout: 15000 });
        out.papers = await p.evaluate(s => ({ n: document.querySelectorAll(`${s} [data-g2-pout] .g2-it`).length, first: document.querySelector(`${s} [data-g2-pout] .g2-it`)?.textContent.replace(/\s+/g, ' '),
            bnf: [...document.querySelectorAll(`${s} [data-g2-pout] a`)].every(a => a.href.startsWith('https://catalogue.bnf.fr/ark:/12148/')), add: document.querySelectorAll(`${s} [data-g2-padd]`).length, lic: document.querySelector(`${s} [data-g2-pout]`).textContent.includes('Licence Ouverte') }), Q);
        await closeAll();

        /* 📷 Ce lieu aujourd'hui : un lien seulement ; les coordonnées ne sont dans aucune adresse */
        await p.evaluate(() => window.LCNDA_EXT.enquetePhotoAides.open('g2:aujourdhui', window.LCNDA_EXT.enquetePhoto.current.api()));
        await p.waitForSelector(`${Q} [data-g2="aujourdhui"]`);
        out.today = await p.evaluate(s => ({ links: [...document.querySelectorAll(`${s} a[href*="panoramax"]`)].map(a => a.href) }), Q);
        await closeAll();

        /* 390 px, clair puis sombre : rien ne déborde (un guide à critères, un à croquis, les ponts avec résultats) */
        await p.setViewportSize({ width: 390, height: 844 });
        out.narrow = {};
        for (const theme of ['light', 'dark']) {
            await p.emulateMedia({ colorScheme: theme }); await sleep(150);
            /* le thème de l'app pose ses couleurs en style en ligne sur <html> (app-designs.js) : on les met de côté le temps du mode sombre */
            await p.evaluate(th => { const r = document.documentElement; if (th === 'dark') { window.__g2Style = r.getAttribute('style') || ''; r.removeAttribute('style'); } r.dataset.theme = th; }, theme);
            out.narrow[theme] = {};
            for (const k of ['bateaux', 'obliterations', 'ponts', 'aujourdhui', 'journal']) {
                await p.evaluate(key => window.LCNDA_EXT.enquetePhotoAides.open('g2:' + key, window.LCNDA_EXT.enquetePhoto.current.api()), k);
                await p.waitForSelector(`${Q} [data-g2="${k}"] .g2-it`);
                if (k === 'ponts') { await p.fill(`${Q} [data-g2-bq]`, 'Garonne'); await p.click(`${Q} [data-g2-bfind]`); await p.waitForFunction(s => document.querySelector(`${s} [data-g2-bout] .g2-it, ${s} [data-g2-bout] .empty-line`), Q, { timeout: 15000 }); }
                if (k === 'journal') { await p.fill(`${Q} [data-g2-pq]`, 'Écho'); await p.click(`${Q} [data-g2-pfind]`); await p.waitForFunction(s => document.querySelector(`${s} [data-g2-pout] .g2-it, ${s} [data-g2-pout] .empty-line`), Q, { timeout: 15000 }); }
                const chip = await p.$(`${Q} [data-g2-c]`); if (chip) { await chip.click(); await sleep(60); }
                out.narrow[theme][k] = await p.evaluate(s => { const d = document.querySelector(s), bad = [...d.querySelectorAll('*')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > window.innerWidth + 1 || r.left < -1); }).map(e => e.className?.baseVal ?? e.className ?? e.tagName).slice(0, 5);
                    return { page: document.documentElement.scrollWidth <= window.innerWidth, dlg: d.scrollWidth <= d.clientWidth + 1, bad, bg: getComputedStyle(d.querySelector('.g2-it')).backgroundColor }; }, Q);
                await shot(`guides2-390-${theme}-${k}.png`);
                await closeAll();
            }
        }
        await p.emulateMedia({ colorScheme: 'light' }); await p.evaluate(() => { const r = document.documentElement; r.dataset.theme = 'light'; if (window.__g2Style) r.setAttribute('style', window.__g2Style); });
        await p.setViewportSize({ width: 1280, height: 900 });

        /* mode consultation, puis invité du réseau : on lit ; ni ＋ Indice ni lien Panoramax ; aucune requête */
        const roRun = async () => {
            const k0 = reqs.length, t0 = Date.now(), o = { opened: 0, add: 0, tools: [], panoramax: 0, badd: 0, padd: 0 };
            for (const k of KEYS19) {
                await p.evaluate(key => window.LCNDA_EXT.enquetePhotoAides.open('g2:' + key, window.LCNDA_EXT.enquetePhoto.current.api()), k);
                await p.waitForSelector(`${Q} [data-g2="${k}"] .g2-it`, { timeout: 8000 }); o.opened++;
                const chip = await p.$(`${Q} [data-g2-c]`); if (chip) { await chip.click(); await sleep(30); }
                if (k === 'ponts') { await p.fill(`${Q} [data-g2-bq]`, 'Albi'); await p.click(`${Q} [data-g2-bfind]`); await p.waitForFunction(s => document.querySelector(`${s} [data-g2-bout] .g2-it, ${s} [data-g2-bout] .empty-line`), Q, { timeout: 15000 }); }
                if (k === 'journal') { await p.fill(`${Q} [data-g2-pq]`, 'Petit journal'); await p.click(`${Q} [data-g2-pfind]`); await p.waitForFunction(s => document.querySelector(`${s} [data-g2-pout] .g2-it, ${s} [data-g2-pout] .empty-line`), Q, { timeout: 15000 }); }
                Object.entries(await p.evaluate(s => ({ add: document.querySelectorAll(`${s} [data-g2-add]`).length, panoramax: document.querySelectorAll(`${s} a[href*="panoramax"]`).length,
                    badd: document.querySelectorAll(`${s} [data-g2-badd]`).length, padd: document.querySelectorAll(`${s} [data-g2-padd]`).length, tools: [...document.querySelectorAll(`${s} [data-g2-tool]`)].map(b => b.dataset.g2Tool) }), Q))
                    .forEach(([a, v]) => { if (Array.isArray(v)) o.tools.push(...v); else o[a] += v; });
                await closeAll();
            }
            // les fichiers livrés lus sur ce serveur (assets/data) et les tuiles de carte hors ligne de la page derrière ne sont pas des envois
            // la vignette du fond de carte de la page principale (sv-map-bgsel, une tuile, redessinée par l'app elle-même) n'a rien à voir avec les guides
            const bg = r => r.method === 'GET' && /^https:\/\/tile\.openstreetmap\.org\/\d+\/\d+\/\d+\.png$/.test(r.url);
            // les quatre lectures que l'app fait d'elle-même, une fois par minute au plus, quel que soit l'écran (le verrou d'ouverture ; les cotes connues ; les pastilles 📥 et 🔔 de la barre du haut) :
            // elles tombent ici quand l'essai dure ; mais pas plus d'une fois par minute (o.trop), sinon c'est qu'un guide les demande
            const OWN = ['open_lock_status', 'enquetes_plus&op=cotes_known', 'inbox_count', 'fc_count'].map(x => base + 'api.php?action=' + x), own = r => r.method === 'GET' && OWN.includes(r.url);
            o.trop = OWN.filter(u => reqs.slice(k0).filter(r => own(r) && r.url === u).length > 1 + Math.ceil((Date.now() - t0) / 60000));
            o.reqs = reqs.slice(k0).filter(r => !bg(r) && !own(r) && !(r.method === 'GET' && r.url.startsWith(base) && (/action=offline_tile/.test(r.url) || /\/assets\/data\//.test(r.url)))).map(r => r.method + ' ' + r.url);
            o.ext = reqs.slice(k0).filter(r => !bg(r) && !r.url.startsWith(base)).map(r => r.url);
            o.posts = reqs.slice(k0).filter(r => r.method !== 'GET').map(r => r.method + ' ' + r.url);
            return o;
        };
        /* la page derrière revient à la grille des aides (sans carte), puis on attend qu'elle ne charge plus rien */
        await p.evaluate(() => { const t = window.LCNDA_EXT.enquetePhoto.current; t.st.panel = 'aides'; t.renderSide(); }); await sleep(1500);
        await p.evaluate(() => document.body.classList.add('is-kiosk'));
        out.kiosk = await roRun();
        await p.evaluate(() => { document.body.classList.remove('is-kiosk'); window.LCNDA_GUEST = { name: 'invité' }; });
        out.guest = await roRun();
        await p.evaluate(() => { delete window.LCNDA_GUEST; });
        out.errs = errs;
    } finally { await browser.close(); proc.kill(); fs.rmSync(tmp, { recursive: true, force: true }); }
}

(async () => {
    const results = [];
    const t = async (name, fn) => { try { await fn(); results.push(['✓', name]); } catch (e) { results.push(['✗', name, e.message]); } };
    const { G, D } = loadModule();

    await t('les 19 guides, dans l’ordre ; chacun une fois dans la grille des aides ; aucun ne double un guide qui existait déjà', () => {
        assert.deepEqual(D.ORDER, KEYS19); assert.deepEqual(G.KEYS(), KEYS19);
        const grid = G.AIDES.flatMap(([, l]) => l.map(x => x[0]));
        assert.deepEqual([...grid].sort(), KEYS19.map(k => 'g2:' + k).sort());
        KEYS19.forEach(k => { assert.ok(G.has('g2:' + k), k); assert.ok(D.GUIDES[k].title && D.GUIDES[k].intro && D.GUIDES[k].icon, k); });
        assert.equal(G.has('g:coiffes'), false); assert.equal(G.has('plaque'), false);
        /* les guides d'avant (heritage-enquete-photo-plus.js) gardent leurs clés : pas de doublon de nom */
        const old = src('assets/js/heritage-enquete-photo-plus.js');
        ['tirages', 'coiffes', 'vehicules', 'arbres', 'poteaux', 'timbres', 'maisons'].forEach(k => assert.equal(KEYS19.includes(k), false, k));
        assert.ok(old.length > 0);
    });
    await t('chaque fait : un nom, un texte, une source ↗ (https, Wikipédia), une fourchette cohérente, un croquis connu ; « à confirmer » = cert:supposed', () => {
        let n = 0;
        for (const k of KEYS19) for (const it of D.GUIDES[k].items) {
            n++;
            assert.ok(it.n && it.t, `${k} : ${it.n}`);
            assert.match(it.w, /^https:\/\/(fr|en)\.wikipedia\.org\/wiki\/[^\s"'<>]+$/, `${k} : ${it.n}`);
            for (const y of [it.from, it.to]) assert.ok(y == null || (Number.isInteger(y) && y > 1700 && y < 2030), `${k} : ${it.n} ${y}`);
            assert.ok(!(it.from && it.to) || it.from <= it.to, `${k} : ${it.n}`);
            if (it.svg) assert.ok(G.SVGS[it.svg], `${k} : croquis ${it.svg}`);
            if (it.cert != null) assert.equal(it.cert, 'supposed', `${k} : ${it.n}`);
        }
        assert.ok(n >= 19 * 4, String(n));
        KEYS19.forEach(k => { assert.ok(D.GUIDES[k].items.some(x => x.from || x.to), `${k} : au moins un fait daté`); assert.ok(D.GUIDES[k].items.some(x => x.svg), `${k} : au moins un croquis`); });
        (D.GUIDES.montagne.links || []).concat(D.GUIDES.aujourdhui.links || []).forEach(([u]) => assert.match(u, /^https:\/\/fr\.wikipedia\.org\//));
    });
    await t('critères : seulement ceux que les faits ont vraiment (≥ 2 valeurs), au moins un par guide ; chaque valeur filtre', () => {
        for (const k of KEYS19) {
            const g = D.GUIDES[k], C = G.critsOf(g);
            assert.ok(C.list.length >= 1, `${k} : aucun critère`);
            const declared = (g.crit || []).map(c => c[0]);
            for (const c of C.list) {
                assert.ok(declared.includes(c.k), `${k}/${c.k}`); assert.ok(c.vals.length >= 2, `${k}/${c.k}`);
                for (const v of c.vals) { const r = G.filterItems(g, { [c.k]: new Set([v]) }); assert.ok(r.length >= 1 && r.length < g.items.length, `${k}/${c.k}=${v}`); assert.ok(r.every(it => it.c[c.k] === v)); }
                /* OU dans un critère */
                const two = new Set(c.vals.slice(0, 2)); assert.equal(G.filterItems(g, { [c.k]: two }).length, g.items.filter(it => two.has(it.c?.[c.k])).length);
            }
            /* un critère déclaré qui n'a qu'une valeur (ou aucune) n'est pas montré */
            declared.forEach(dk => { const vals = new Set(g.items.map(it => it.c?.[dk]).filter(Boolean)); assert.equal(C.list.some(c => c.k === dk), vals.size > 1, `${k}/${dk}`); });
        }
        /* ET entre critères (⛵ : la région ET la sorte) */
        const b = D.GUIDES.bateaux, cs = G.critsOf(b).list; assert.ok(cs.length >= 2);
        const [c1, c2] = cs, s = { [c1.k]: new Set([c1.vals[0]]), [c2.k]: new Set(c2.vals) };
        assert.ok(G.filterItems(b, s).every(it => it.c[c1.k] === c1.vals[0] && c2.vals.includes(it.c[c2.k])));
        /* l'année : 1880 → pas l'avion à réaction ; les faits sans date passent */
        const av = D.GUIDES.avions, y = G.filterItems(av, {}, 1880);
        assert.ok(y.every(it => (!it.from || it.from <= 1880) && (!it.to || it.to >= 1880))); assert.ok(y.length < av.items.length);
    });
    await t('＋ Indice : la fourchette « de … à … », la source ↗, « Supposé » pour un fait à confirmer ; l’image de l’enquête', () => {
        for (const k of KEYS19) {
            const g = D.GUIDES[k], it = g.items.find(x => x.from || x.to), c = G.clueOf(k, it, 7);
            assert.equal(c.date_from, it.from || null); assert.equal(c.date_to, it.to || null); assert.equal(c.url, it.w); assert.deepEqual(c.images, { 7: 'yes' });
            assert.equal(c.certainty, it.cert === 'supposed' || g.cert === 'supposed' ? 'supposed' : 'probable', k);
            assert.ok(c.text && c.why.includes('Guide'), k); assert.ok(c.why.length <= 590);
        }
        const both = KEYS19.flatMap(k => D.GUIDES[k].items.filter(x => x.from && x.to).map(x => [k, x]));
        assert.ok(both.length >= 3, 'des faits « de … à … » (les autres : « pas avant » ou « pas après » seulement)');
        const [k, x] = both[0], c = G.clueOf(k, x, null); assert.ok(c.date_from <= c.date_to); assert.deepEqual(c.images, {});
        const sup = KEYS19.flatMap(k2 => D.GUIDES[k2].items.filter(i => i.cert === 'supposed').map(i => [k2, i]));
        assert.ok(sup.length > 0); assert.equal(G.clueOf(sup[0][0], sup[0][1]).certainty, 'supposed'); assert.match(G.clueOf(sup[0][0], sup[0][1]).why, /à confirmer/);
    });
    await t('croquis : du SVG fait ici, rien d’extérieur (ni image, ni lien, ni script, ni style), ni marque ni drapeau', () => {
        for (const [k, s] of Object.entries(G.SVGS)) {
            assert.doesNotMatch(s, /<image|href|<script|<style|url\(|<foreignObject|on\w+=/i, k);
            assert.ok(G.svgOf(k).startsWith('<svg class="g2-svg" viewBox="0 0 80 60"'), k);
        }
        assert.equal(G.svgOf('inconnu'), '');
        const txt = Object.values(G.SVGS).join(' ').match(/<text[^>]*>([^<]*)</g) || [];
        txt.forEach(x => assert.match(x, />[\d\s]+</, 'seulement des chiffres dans les croquis : ' + x));
    });
    await t('rien ne part : le module ne lit que assets/data/ sur ce serveur (ponts Wikidata, journaux BnF) ; ni API, ni WebSocket, ni coordonnées dans une adresse', () => {
        const m = src(FILES[1]), d = src(FILES[0]);
        const fetches = m.match(/fetch\(/g) || []; assert.equal(fetches.length, 1); assert.match(m, /fetch\(`assets\/data\/\$\{file\}`/);
        assert.doesNotMatch(m, /XMLHttpRequest|sendBeacon|WebSocket|EventSource|api\.php|LCNDA_APP\.api|navigator\.geolocation/);
        assert.deepEqual([...m.matchAll(/readGz\('([^']+)'\)/g)].map(x => x[1]).sort(), ['et-ouvrages.json.gz', 'l9b-journaux.json.gz']);
        ['et-ouvrages.json.gz', 'l9b-journaux.json.gz'].forEach(f => assert.ok(fs.existsSync(path.join(appRoot, 'assets/data', f)), f));
        /* Panoramax : un lien vers l'accueil seulement (la licence et les conditions n'ont pas pu être relues) */
        assert.deepEqual([...m.matchAll(/https:\/\/[^'"`\s)]*panoramax[^'"`\s)]*/g)].map(x => x[0]), ['https://panoramax.fr/']);
        assert.doesNotMatch(m, /panoramax[^\n]*(lat|lon|\$\{ll\})/i);
        /* ⛰ : pas de modèle d'altitude téléchargé */
        assert.doesNotMatch(m + d, /copernicus\.eu|opentopography|dem\.|\.tif/i);
        assert.doesNotMatch(d, /fetch\(|https?:\/\/(?!(fr|en)\.wikipedia\.org\/)/);
        /* noms inventés seulement dans les tests et les exemples */
        assert.doesNotMatch(d + m, /\b(DUPONT|MARTIN|BERNARD)\b/);
    });
    await t('les données livrées : ponts (Wikidata, CC0) et journaux (BnF, Licence Ouverte) — lisibles et avec leur licence', async () => {
        const zlib = require('node:zlib');
        const o = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(appRoot, 'assets/data/et-ouvrages.json.gz'))));
        assert.match(o.licence, /CC0/); assert.ok(o.fields.includes('y') && o.fields.includes('k'));
        assert.ok(o.rows.filter(r => r[o.fields.indexOf('k')] === 'pont').length > 500);
        const j = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(appRoot, 'assets/data/l9b-journaux.json.gz'))));
        assert.match(j.licence, /Licence Ouverte/); assert.ok(j.rows.length > 1000); assert.ok('t' in j.rows[0] && 'y1' in j.rows[0]);
    });
    await t('chargé par l’app (index.php, ?v=) : les faits, puis le module, après les aides ; la CSS ; aides.js a bougé de ?v=', () => {
        const idx = src('index.php');
        const a = idx.indexOf('heritage-enquete-photo-guides2-data.js?v='), b = idx.indexOf('heritage-enquete-photo-guides2.js?v='), x = idx.indexOf('heritage-enquete-photo-aides.js?v=');
        assert.ok(x > 0 && a > 0 && b > a, `${x} ${a} ${b}`); assert.match(idx, /enquete-photo-guides2\.css\?v=\d+/);
        assert.match(idx, /heritage-enquete-photo-aides\.js\?v=([7-9]|\d\d)/);
        assert.ok(fs.existsSync(path.join(appRoot, 'assets/css/enquete-photo-guides2.css')));
        const css = src('assets/css/enquete-photo-guides2.css'); assert.match(css, /data-theme="dark"/); assert.match(css, /max-width: 560px/); assert.doesNotMatch(css, /border-radius:\s*[1-9]/);
        const ai = src('assets/js/heritage-enquete-photo-aides.js'); assert.match(ai, /enquetePhotoGuides2\?\.AIDES/); assert.match(ai, /enquetePhotoGuides2\?\.has\?\.\(k\)/);
    });
    await t('textes traduits dans les 7 premières langues (i18n-extract : le module, et chaque texte des guides montré à l’écran) ; TSV à 8 colonnes', () => {
        const X = require('../scripts/i18n-extract.js'), B = require('../scripts/i18n-build.js');
        const LEAD = /^[\s\p{Extended_Pictographic}\p{So}\p{Sm}️‍⃣·•]+/u, TRAIL = /[\s…:▾▸→↗]+$/u;
        const has = (dict, s0) => { const s = String(s0); if (dict[s] != null) return true; const lead = (s.match(LEAD) || [''])[0], rest = s.slice(lead.length), trail = (rest.match(TRAIL) || [''])[0], core = rest.slice(0, rest.length - trail.length); return dict[rest] != null || dict[core] != null || dict[lead + core] != null; };
        const shown = new Set(); const add = s => { if (s && /\p{L}{2}/u.test(s)) shown.add(s); };
        for (const g of Object.values(D.GUIDES)) { add(g.title); add(g.intro); add(g.note); (g.links || []).forEach(l => add(l[1])); (g.crit || []).forEach(c => add(c[2])); g.items.forEach(i => { add(i.n); add(i.t); Object.values(i.c || {}).forEach(add); }); }
        G.AIDES.forEach(([gl]) => add(gl));
        for (const l of B.CORE) {
            const dict = X.loadDict(l), miss = [];
            const f = path.join(appRoot, FILES[1]);
            X.tCalls(f).forEach(x => { if (!/^[a-z_0-9.]+$/.test(x.text) && dict[x.text] == null && !has(dict, x.text)) miss.push(`${x.line} ${x.text}`); });
            X.textsOfFile(f).forEach(x => { if (!has(dict, x.text)) miss.push(`${x.line} « ${x.text} »`); });
            shown.forEach(s => { if (!has(dict, s)) miss.push(`guides : « ${s} »`); });
            assert.deepEqual([...new Set(miss)], [], `${l} :\n${[...new Set(miss)].slice(0, 30).join('\n')}`);
        }
        const tsv = src('assets/i18n/src/enquete-photo-guides2.tsv').split('\n'); assert.equal(tsv[0].trim(), 'fr ¦ en ¦ es ¦ de ¦ it ¦ pt ¦ pl ¦ nl');
        const ph = s => (s.match(/\{\w+\}/g) || []).sort().join();
        tsv.slice(1).filter(l => l.trim() && !l.startsWith('#')).forEach(l => { const c = l.split(' ¦ '); assert.equal(c.length, 8, 'huit colonnes : ' + l.slice(0, 60)); c.forEach(x => assert.equal(ph(x), ph(c[0]), 'mêmes {…} : ' + l.slice(0, 60))); });
    });

    if (!chromium) results.push(['⚠', 'navigateur absent : partie navigateur sautée']);
    else {
        const out = {}; let err = null;
        try { await browserPart(out); } catch (e) { err = e; }
        await t('navigateur : tout a tourné', () => { if (err) throw err; });
        if (!err) {
            await t('la grille des aides montre les 19 guides ; un clic ouvre le guide', () => {
                assert.deepEqual([...out.grid].sort(), [...KEYS19].sort()); assert.equal(out.fromGrid, 'coiffures');
            });
            for (const k of KEYS19) {
                await t(`${D.GUIDES[k].icon} ${k} : s’ouvre (faits, croquis, sources ↗) ; un critère filtre ; ＋ Indice donne la fourchette`, () => {
                    const r = out.guides[k]; assert.ok(r, 'pas ouvert');
                    assert.equal(r.n0, r.total); assert.ok(r.svg >= 1, 'croquis'); assert.ok(r.src >= r.total, 'sources ↗'); assert.equal(r.add, r.total, '＋ Indice sur chaque fait');
                    assert.ok(r.chips.length >= 2, 'critères'); assert.ok(r.crits.length >= 1);
                    assert.ok(r.filtered.on); assert.ok(r.filtered.allMatch); assert.equal(r.filtered.n, r.filtered.expected); assert.ok(r.filtered.n < r.total); assert.equal(r.afterReset, r.total);
                    if (r.yearN) { assert.ok(r.yearN.ok); assert.ok(r.yearN.n < r.total); assert.equal(r.yearN.focus, true, 'la saisie de l’année garde la main'); }
                    assert.ok(r.clue.from || r.clue.to); assert.deepEqual({ from: r.clue.from, to: r.clue.to }, r.clueExpect); assert.ok(r.clue.text.length > 2); assert.ok(r.g2Closed);
                    const fams = D.GUIDES[k].fams; if (fams?.length) assert.deepEqual(r.fams, fams, 'le pack de la galerie');
                });
            }
            await t('un indice gardé dans la base locale, avec sa fourchette ; rien n’est parti ailleurs que vers l’app', () => {
                assert.ok(out.saved.some(c => c[0] === out.savedExpect[0] && c[1] === out.savedExpect[1]), JSON.stringify(out.saved));
                assert.deepEqual(out.netGuides, []);
            });
            await t('les questions guidées ont leurs boutons (👗 les gens, 🧸 les objets, 🏘 le lieu, 🔤 le texte, ✉ le dos) ; un clic ouvre le guide', () => {
                assert.ok(out.steps.gens.includes('coiffures') && out.steps.gens.includes('robes'), JSON.stringify(out.steps));
                assert.ok(out.steps.objets.includes('jouets') && out.steps.objets.includes('machines'));
                assert.ok(out.steps.lieu.includes('ponts') && out.steps.lieu.includes('aujourdhui'));
                assert.ok(out.steps.texte.includes('journal')); assert.ok(out.steps.dos.includes('obliterations')); assert.ok(out.stepOpens);
            });
            await t('🌉 les ponts datés (Wikidata, livrés) : sans lieu placé → message ; par nom « Albi » ; près d’Albi (10 km)', () => {
                assert.match(out.bNoPlace, /Aucun lieu supposé/);
                assert.ok(out.bByName.items.some(x => /Pont Neuf d'Albi/.test(x) && /1867/.test(x)), JSON.stringify(out.bByName)); assert.ok(out.bByName.add >= 1);
                assert.ok(out.bNear.n >= 1 && out.bNear.km, JSON.stringify(out.bNear)); assert.ok(out.bNear.names.includes("Pont Neuf d'Albi")); assert.match(out.bNear.lic, /CC0/);
            });
            await t('📰 un titre de journal (BnF, livré) → ses années ; lien ↗ vers le catalogue BnF ; la licence', () => {
                assert.ok(out.papers.n >= 2, JSON.stringify(out.papers)); assert.match(out.papers.first, /\d{4}/); assert.ok(out.papers.bnf); assert.ok(out.papers.add >= 1); assert.ok(out.papers.lic);
            });
            await t('📷 Ce lieu aujourd’hui : seulement le lien vers l’accueil de Panoramax', () => { assert.deepEqual(out.today.links, ['https://panoramax.fr/']); });
            await t('390 px, clair et sombre : rien ne déborde (⛵ ✉ 🌉 📷 📰) ; le fond suit le thème', () => {
                for (const th of ['light', 'dark']) for (const [k, n] of Object.entries(out.narrow[th])) { assert.equal(n.page, true, `${th}/${k}`); assert.equal(n.dlg, true, `${th}/${k}`); assert.deepEqual(n.bad, [], `${th}/${k}`); }
                assert.notEqual(out.narrow.light.bateaux.bg, out.narrow.dark.bateaux.bg, JSON.stringify(out.narrow));
            });
            await t('mode consultation et invité du réseau : les 19 guides se lisent ; ni ＋ Indice, ni outil qui écrit, ni lien Panoramax ; aucune requête', () => {
                for (const o of [out.kiosk, out.guest]) {
                    assert.equal(o.opened, 19); assert.equal(o.add, 0); assert.equal(o.badd, 0); assert.equal(o.padd, 0); assert.equal(o.panoramax, 0);
                    assert.deepEqual(o.tools.filter(x => ['classe', 'horizon', 'affiches'].includes(x)), []);
                    assert.deepEqual(o.reqs, []); assert.deepEqual(o.trop, []); assert.deepEqual(o.ext, []); assert.deepEqual(o.posts, []);
                }
            });
            await t('aucune erreur JS', () => assert.deepEqual(out.errs, []));
        }
    }
    let fail = 0;
    for (const [s, n, m] of results) { console.log(`${s} ${n}${m ? '\n    ' + m : ''}`); if (s === '✗') fail++; }
    console.log(`\n${results.filter(r => r[0] === '✓').length} ✓, ${fail} ✗`);
    process.exit(fail ? 1 : 0);
})();
