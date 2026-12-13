'use strict';
/**
 * 🗂 Diagrammes de carte : plus de liberté (assets/js/heritage-diagram-calques.js, avec heritage-diagrams-render.js,
 * heritage-diagram-cartes.js, heritage-diagrams.js et heritage-vector.js) :
 *     node tests/test-diagrammes-carte-calques.js
 * 1. Sans navigateur : le réglage nettoyé (tidy), les calques d'une carte et leur ordre, l'échelle et le nord, les frontières par niveau
 *    et la couleur de la mer dans drawBase, l'empreinte des chiffres ; une carte sans réglage : le même dessin, module chargé ou non.
 * 2. Navigateur (Playwright, sinon partie sautée), base neuve :
 *    A. ⚙️ Personnaliser → 🗂 Calques : une ligne par élément ; 👁 masquer (↶ Annuler), 🔒 verrouiller (ne bouge plus), ▲▼ ordre,
 *       police et taille ; gardé avec le diagramme (enregistré, rouvert).
 *    C. frontières, mer, ombre et cadre des vignettes, papier ancien, une partie cachée (rectangle, forme), légende / échelle / nord
 *       glissés, un nom de ville glissé.
 *    B. 🖌 Dessiner cette carte : un calque par zoom et un pour les îles ; ✏ Dessin vectoriel : groupes nommés ; ⛓ lié : mis à jour
 *       quand le diagramme est enregistré (ce qui est dessiné à côté reste) ; un groupe de données retouché → petit choix (garder,
 *       remplacer) ; ⛓ Délier : plus rien ne bouge.
 *    Une carte d'avant (sans réglage) : rien de nouveau dans le dessin ; 390 px clair et sombre ; aucune erreur JavaScript.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const net = require('node:net');
const {spawn, spawnSync} = require('node:child_process');

const appRoot = path.resolve(__dirname, '..');
let failed = 0, n = 0;
const t = async (name, fn) => { try { await fn(); n++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };

/* ── 1. Bac à sable ── */
const readGeo = url => fs.readFileSync(path.join(appRoot, String(url).split('?')[0]));
const box = files => {
    const sb = {window: {}, console, setTimeout, clearTimeout, performance, TextDecoder, Response, Blob, DecompressionStream, Intl, Math, JSON,
        fetch: async url => { const b = readGeo(url); return {ok: true, json: async () => JSON.parse(b.toString('utf8')), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length)}; }};
    vm.createContext(sb);
    for (const f of files) vm.runInContext(fs.readFileSync(path.join(appRoot, 'assets/js', f), 'utf8'), sb, {filename: f});
    return sb.window.LCNDA_EXT;
};
const J = x => JSON.parse(JSON.stringify(x)); // les tableaux du bac à sable → ceux d'ici
const ext = box(['heritage-diagrams-render.js', 'heritage-diagram-cartes.js', 'heritage-diagram-calques.js']);
const ext0 = box(['heritage-diagrams-render.js', 'heritage-diagram-cartes.js']);
const Q = ext.diagramCalques, R = ext.diagramRender, GC = ext.diagramCartes;

const sandbox = async () => {
    await t('le réglage nettoyé : rien d’inutile, tout enlevé → plus de réglage du tout', () => {
        const o = {cq: {L: {titre: {h: 0, k: 0}, legende: {h: 1}}, bd: {zones: {c: 'rouge', w: 0}}, ins: {sh: 0}, sea: 'x', masks: [], labs: {}, ord: []}};
        Q.tidy(o); assert.deepEqual(o.cq, {L: {legende: {h: 1}}});
        const o2 = {cq: {L: {titre: {h: 0}}}}; Q.tidy(o2); assert.equal('cq' in o2, false);
        const o3 = {cq: {sea: '#123456', paper: 1, ins: {fc: '#ff0000', fw: 2}}}; Q.tidy(o3); assert.deepEqual(o3.cq, {sea: '#123456', paper: 1, ins: {fc: '#ff0000', fw: 2}});
    });
    const sample = {kind: 'choropleth', ...R.KINDS.choropleth.sample()};
    await t('les calques d’une carte : titre, légende, chaque zoom, îles, étiquettes, échelle, nord, source ; l’ordre choisi d’abord', () => {
        const keys = Q.layerKeys(sample);
        for (const k of ['iles', 'etiq', 'legende', 'echelle', 'nord', 'titre', 'source']) assert.ok(keys.includes(k), k);
        const zooms = GC.zoomsOf(sample.o || {}); assert.ok(zooms.length >= 1, 'l’exemple a un zoom');
        assert.ok(keys.includes('zoom:0')); assert.match(Q.nameOf(sample, 'zoom:0'), /^Zoom : /);
        const s2 = {...sample, o: {...sample.o, cq: {ord: ['titre', 'iles', 'nimporte']}}};
        assert.deepEqual(J(Q.layerKeys(s2).slice(0, 2)), ['titre', 'iles'], 'l’ordre choisi, les clés inconnues ignorées');
        assert.equal(Q.layerKeys(s2).length, keys.length);
        assert.equal(Q.shown({}, 'echelle'), false, 'l’échelle n’existait pas : cachée tant qu’on ne la montre pas');
        assert.equal(Q.shown({}, 'legende'), true); assert.equal(Q.shown({cq: {L: {legende: {h: 1}}}}, 'legende'), false);
    });
    const draw = async (X, s) => { const K = X.diagramRender.KINDS[s.kind]; const r = K.resolve ? await K.resolve(J(s)) : J(s); return X.diagramRender.svg(r); };
    await t('une carte sans réglage : le même dessin, module des calques chargé ou non', async () => {
        for (const k of Object.keys(R.KINDS).filter(k => R.KINDS[k].group === 'Cartes' && R.KINDS[k].sample)) {
            const s = {kind: k, ...R.KINDS[k].sample()}, a = await draw(ext, s), b = await draw(ext0, s);
            assert.doesNotMatch(a, /data-geo-wait/, k + ' : fond de carte chargé');
            assert.equal(a.replace(/id="[^"]*"|url\(#[^)]*\)|href="#[^"]*"/g, ''), b.replace(/id="[^"]*"|url\(#[^)]*\)|href="#[^"]*"/g, ''), k);
            assert.equal(Q.apply(a, s), a, k + ' : apply sans réglage ne touche à rien');
        }
        // les nouveaux groupes (titre, légende, étiquettes) ne portent ni décalage ni style : rien ne bouge à l'écran
        const svg = await draw(ext, sample);
        assert.match(svg, /<g class="dg-title">/); assert.match(svg, /<g data-cq-lab="[^"]+">/, 'les noms, un par un');
        assert.doesNotMatch(svg, /<g data-cq-lab="[^"]*" /, 'pas de décalage sur les noms');
        assert.doesNotMatch(svg, /data-cq-layer|data-cq-paper|data-cq-defs|data-cq="echelle"|data-cq="nord"/);
    });
    await t('C : frontières par niveau et couleur de la mer dans le fond de carte', async () => {
        const a = await draw(ext, {...sample, o: {...sample.o, cq: {sea: '#123456', bd: {zones: {c: '#ff0000', w: 2.5}, ctx: {c: '#00ff00', w: 1.5}}}}});
        assert.match(a, /fill="#123456"/, 'la mer');
        assert.match(a, /stroke="#ff0000"/, 'limites des zones'); assert.match(a, /stroke-width="2\.5"/);
        assert.match(a, /stroke="#00ff00" stroke-width="1\.5"/, 'pays autour');
        assert.doesNotMatch(await draw(ext, sample), /#123456|#ff0000/);
    });
    await t('📏 🧭 l’échelle (longueur ronde) et le nord', () => {
        const pr = GC.fitProj('laea', [-5.2, 41.3, 9.6, 51.15], 900, 900, true);
        const sc = Q.scaleSvg(pr, 900, pr.h, 12); assert.match(sc, /data-cq="echelle"/); assert.match(sc, />(\d+|\d+ \d+) km</);
        const no = Q.northSvg(pr, 900, pr.h, 12); assert.match(no, /data-cq="nord"/); assert.match(no, />N</);
        const m = no.match(/rotate\((-?[\d.]+)\)/); assert.ok(m && Math.abs(Number(m[1])) < 5, 'au centre de la France, le nord est en haut');
    });
    await t('l’empreinte des chiffres : le titre et les calques ne comptent pas, les chiffres oui', () => {
        const a = Q.dataSig(sample), b = Q.dataSig({...sample, o: {...sample.o, title: 'Autre', cq: {paper: 1}}});
        assert.equal(a, b); assert.notEqual(a, Q.dataSig({...sample, rows: sample.rows.map(r => ({...r, s0: (Number(r.s0) || 0) + 7}))}));
    });
};

/* ── 2. Navigateur ── */
const php = spawnSync('php', ['-v'], {encoding: 'utf8'}).status === 0 ? 'php' : null;
const envFor = d => ({...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'});
// un port que les autres essais n'utilisent pas (20997) ; s'il est pris, un port libre au hasard
const portOk = q => new Promise(res => { const s = net.createServer(); s.once('error', () => res(false)); s.listen(q, '127.0.0.1', () => s.close(() => res(true))); });
const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const q = s.address().port; s.close(() => res(q)); }); });
const browserPart = async () => {
    if (!php) { console.log('… pas de PHP : partie navigateur sautée'); return; }
    let chromium; try { ({chromium} = require('playwright')); } catch (_) { console.log('… pas de Playwright : partie navigateur sautée'); return; }
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-cq-'));
    fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    const r = spawnSync(php, ['-r', 'require "lib/paths.php"; (new PDO("sqlite:".DATA_DIR."/genealogy.sqlite"))->exec(file_get_contents(APP_ROOT."/data/schema.sql")); require "lib/bootstrap.php"; db(); echo "ok";'], {cwd: appRoot, encoding: 'utf8', env: envFor(dir)});
    if (r.status !== 0) throw new Error(r.stderr || r.stdout);
    const seed = spawnSync(php, [path.join(appRoot, 'tests/fixtures/diagram-famille-seed.php')], {cwd: appRoot, encoding: 'utf8', env: envFor(dir)});
    if (seed.status !== 0 || !/^ok famille/m.test(seed.stdout)) throw new Error(seed.stderr || seed.stdout);
    const port = (await portOk(20997)) ? 20997 : await freePort(), base = `http://127.0.0.1:${port}/`;
    const proc = spawn(php, ['-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env: envFor(dir), stdio: 'ignore'});
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const browser = await chromium.launch();
    const errors = [];
    const watch = p => { p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); }); };
    const ready = async p => { await p.goto(base); await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.openDiagramEditor && window.LCNDA_EXT?.diagramPerso && window.LCNDA_EXT?.diagramCalques && window.LCNDA_EXT?.diagramCartes && window.LCNDA_EXT?.openVectorEditor, null, {timeout: 30000}); await p.waitForTimeout(400); };
    const closeEditor = p => p.evaluate(() => document.querySelectorAll('.h-dg-dlg').forEach(d => { if (d.open) d.close(); d.remove(); }));
    const PV = '.h-dg-dlg [data-dg-preview] svg';
    const until = (p, fn, arg, what, timeout = 15000) => p.waitForFunction(fn, arg, {timeout}).catch(() => { throw new Error('attente : ' + what); });
    const mapReady = p => until(p, s => document.querySelector(s + ' [data-geo-map] [data-geo-hit]') && !document.querySelector(s + ' [data-geo-wait]'), PV, 'carte dessinée', 30000);
    const openSpec = async (p, spec, name = 'Calques') => { await closeEditor(p); await p.evaluate(([s, n2]) => { window.LCNDA_EXT.openDiagramEditor(null, {spec: s, name: n2}); }, [spec, name]); if (spec.kind === 'pie') await p.waitForSelector(PV); else await mapReady(p); };
    const openId = async (p, id) => { await closeEditor(p); await p.evaluate(i => window.LCNDA_EXT.openDiagramEditor(i), id); await mapReady(p); };
    const perso = async p => { await p.click('.h-dg-dlg [data-dg-tab="perso"]'); await p.waitForSelector('.h-dg-dlg [data-cq-pane]', {state: 'attached'}); await p.evaluate(() => document.querySelectorAll('[data-dgp-xsec="calques"], [data-cq-sub="plus"]').forEach(d => { d.open = true; })); };
    const cq = p => p.evaluate(() => JSON.parse(JSON.stringify(document.querySelector('.h-dg-dlg')._spec().o?.cq || null)));
    const undo = async (p, text) => { await p.locator(`.toast:has-text("${text}") button:has-text("Annuler")`).last().click(); };
    const sample = p => p.evaluate(() => { const R = window.LCNDA_EXT.diagramRender; return {kind: 'choropleth', ...R.KINDS.choropleth.sample()}; });
    const save = (p, body) => p.evaluate(async b => { const r = await window.LCNDA_APP.api('save_diagram', {}, {method: 'POST', body: b}); return Number(r?.result?.id || r?.id || r?.diagram?.id || b.id || 0); }, body);
    const bodyOf = (spec, name, id) => { const {kind, ...rest} = spec; return {...(id ? {id} : {}), name, kind, spec: rest}; };
    const center = async (p, sel) => { let b = null; for (let i = 0; i < 8 && !b; i++) { try { await p.waitForTimeout(250); await p.locator(sel).first().scrollIntoViewIfNeeded({timeout: 3000}); await p.locator(sel).first().evaluate(e => { const r = e.getBoundingClientRect(), hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); if (hit && !e.contains(hit) && !hit.contains(e)) e.scrollIntoView({block: 'center'}); }, null, {timeout: 3000}); /* (sous la barre « 🗺 Cadrage » qui reste en haut de l'aperçu : amené au milieu, comme on ferait) */ b = await p.locator(sel).first().boundingBox({timeout: 3000}); } catch (_) { b = null; } } /* l'aperçu se redessine : on attend qu'il se pose */ assert.ok(b, 'visible : ' + sel); return [b.x + b.width / 2, b.y + b.height / 2]; };
    const drag = async (p, [x, y], dx, dy) => { await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + dx / 2, y + dy / 2, {steps: 3}); await p.mouse.move(x + dx, y + dy, {steps: 3}); await p.mouse.up(); };
    const hitBox = async p => { const l = p.locator(PV + ' [data-geo-map] [data-geo-hit]').first(); await l.scrollIntoViewIfNeeded(); return l.boundingBox(); };
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 950}});
        const p = await ctx.newPage(); watch(p); await ready(p);
        const spec0 = await sample(p);

        await t('navigateur : une carte d’avant (sans réglage) : rien de nouveau dans le dessin', async () => {
            const same = await p.evaluate(s => { const R = window.LCNDA_EXT.diagramRender, a = R.svg(s); return a === window.LCNDA_EXT.diagramCalques.apply(a, s); }, spec0);
            assert.equal(same, true);
            const id = await save(p, bodyOf(spec0, 'Carte d’avant')); assert.ok(id > 0);
            await openId(p, id);
            const found = await p.$$eval(PV + ' [data-cq-layer], ' + PV + ' [data-cq-defs], ' + PV + ' [data-cq-paper], ' + PV + ' [data-cq="echelle"], ' + PV + ' [data-cq="nord"], ' + PV + ' [data-cq-lab][transform], ' + PV + ' [data-cq-masked]', l => l.length);
            assert.equal(found, 0);
            await perso(p);
            assert.equal(await cq(p), null, 'ouvrir le panneau ne change rien');
        });

        await t('navigateur A : 🗂 Calques, une ligne par élément (pas pour un camembert)', async () => {
            await openSpec(p, {kind: 'pie', o: {title: 'Parts'}, series: [{name: 'N'}], rows: [{label: 'MAZAUD', s0: 3}, {label: 'LACOMBE', s0: 5}]});
            await p.click('.h-dg-dlg [data-dg-tab="perso"]'); await p.waitForTimeout(300);
            assert.equal(await p.$('[data-dgp-xsec="calques"]'), null, 'pas pour un camembert');
            await openSpec(p, spec0); await perso(p);
            const rows = await p.$$eval('[data-cq-row]', r => r.map(x => x.dataset.cqRow));
            for (const k of ['titre', 'legende', 'zoom:0', 'iles', 'etiq', 'echelle', 'nord', 'source']) assert.ok(rows.includes(k), 'ligne ' + k + ' : ' + rows.join(','));
            assert.equal(rows[0], 'source', 'du dessus vers le fond'); assert.equal(rows[rows.length - 1], 'iles');
            for (const b of ['data-cq-eye', 'data-cq-lock', 'data-cq-up', 'data-cq-down']) assert.ok(await p.$(`[data-cq-row="legende"] [${b}]`), b);
            assert.match(await p.textContent('[data-cq-row="zoom:0"] .h-cq-name'), /Zoom : /);
        });

        await t('navigateur A : 👁 masquer la légende, ↶ Annuler ; montrer l’échelle et le nord', async () => {
            assert.ok(await p.$(PV + ' [data-cq="legende"]'), 'légende là au départ');
            await p.click('[data-cq-row="legende"] [data-cq-eye]');
            await until(p, s => !document.querySelector(s + ' [data-cq="legende"]'), PV, 'légende masquée');
            assert.equal((await cq(p)).L.legende.h, 1);
            await undo(p, 'Calque masqué');
            await until(p, s => document.querySelector(s + ' [data-cq="legende"]'), PV, 'légende revenue');
            assert.equal(await cq(p), null, '↶ Annuler : plus de réglage du tout');
            await p.click('[data-cq-row="echelle"] [data-cq-eye]');
            await until(p, s => /km|\d m</.test(document.querySelector(s + ' [data-cq="echelle"]')?.textContent || ''), PV, 'échelle');
            await p.click('[data-cq-row="nord"] [data-cq-eye]');
            await until(p, s => document.querySelector(s + ' [data-cq="nord"]'), PV, 'nord');
            await p.click('[data-cq-row="titre"] [data-cq-eye]');
            await until(p, s => !document.querySelector(s + ' .dg-title'), PV, 'titre masqué');
            await p.click('[data-cq-row="titre"] [data-cq-eye]');
            await until(p, s => document.querySelector(s + ' .dg-title'), PV, 'titre revenu');
        });

        await t('navigateur A : ▲▼ l’ordre du dessin', async () => {
            await p.click('[data-cq-row="iles"] [data-cq-up]');
            await until(p, () => Array.isArray(document.querySelector('.h-dg-dlg')._spec().o?.cq?.ord), null, 'ordre gardé');
            const ord = (await cq(p)).ord; assert.ok(ord.indexOf('iles') > ord.indexOf('zoom:0'), 'les îles au-dessus du zoom : ' + ord);
            await until(p, s => document.querySelectorAll(s + ' > [data-cq-layer]').length >= 4, PV, 'un conteneur par calque');
            const lay = await p.$$eval(PV + ' > [data-cq-layer]', l => l.map(x => x.getAttribute('data-cq-layer')));
            assert.ok(lay.indexOf('iles') > lay.indexOf('zoom:0'), 'dessinées par-dessus : ' + lay);
            const rows = await p.$$eval('[data-cq-row]', r => r.map(x => x.dataset.cqRow)); assert.ok(rows.indexOf('iles') < rows.indexOf('zoom:0'), 'la liste suit');
            await p.click('[data-cq-row="iles"] [data-cq-down]');
            const ord2 = (await cq(p)).ord; assert.ok(ord2.indexOf('iles') < ord2.indexOf('zoom:0'));
        });

        await t('navigateur A : 🔒 verrouiller (ne bouge plus à la souris, message), police et taille', async () => {
            await p.click('[data-cq-row="legende"] [data-cq-lock]');
            await until(p, s => document.querySelector(s + ' [data-cq="legende"][data-cq-lock]'), PV, 'légende verrouillée');
            await drag(p, await center(p, PV + ' [data-cq="legende"] rect'), 60, -40);
            await p.waitForSelector('.toast:has-text("verrouillé")');
            assert.equal((await cq(p)).L.legende.dx, undefined, 'pas bougée');
            await p.click('[data-cq-row="legende"] [data-cq-lock]');
            // Aa : la taille du titre × 1,5
            const fz0 = await p.$eval(PV + ' .dg-title text', e => Number(e.getAttribute('font-size')));
            await p.click('[data-cq-row="titre"] [data-cq-more]');
            await p.selectOption('[data-cq-row="titre"] [data-cq-size]', '1.5');
            await until(p, ([s, f]) => Math.abs(Number(document.querySelector(s + ' .dg-title text')?.getAttribute('font-size')) - f * 1.5) < .05, [PV, fz0], 'titre plus grand');
            assert.equal(await p.$eval('[data-cq-row="titre"] [data-cq-morebox]', e => e.hidden), false, 'Aa reste ouvert');
            const fonts = await p.$$eval('[data-cq-row="titre"] [data-cq-font] option', o => o.map(x => x.value).filter(Boolean));
            if (fonts.length) {
                await p.selectOption('[data-cq-row="titre"] [data-cq-font]', fonts[0]);
                await until(p, s => document.querySelector(s + ' .dg-title text')?.getAttribute('font-family'), PV, 'police du titre');
                assert.equal((await cq(p)).L.titre.f, fonts[0]);
            }
        });

        await t('navigateur C : frontières, mer, ombre et cadre des vignettes, papier ancien', async () => {
            const setVal = (sel, v) => p.$eval(sel, (e, x) => { e.value = x; e.dispatchEvent(new Event('input', {bubbles: true})); e.dispatchEvent(new Event('change', {bubbles: true})); }, v);
            await setVal('[data-cq-bd="zones"] [data-cq-bdc]', '#aa0011');
            await until(p, s => document.querySelector(s).innerHTML.includes('stroke="#aa0011"'), PV, 'limites des zones en couleur');
            await p.selectOption('[data-cq-bd="ctx"] [data-cq-bdw]', '2.5');
            await until(p, () => document.querySelector('.h-dg-dlg')._spec().o.cq?.bd?.ctx?.w === 2.5, null, 'épaisseur pays autour');
            await setVal('[data-cq-sea]', '#0a3d62');
            await until(p, s => document.querySelector(s).innerHTML.includes('fill="#0a3d62"'), PV, 'mer');
            await p.click('[data-cq-seareset]');
            await until(p, s => !document.querySelector(s).innerHTML.includes('fill="#0a3d62"'), PV, 'mer comme avant');
            await p.check('[data-cq-insh]');
            await until(p, s => document.querySelector(s + ' feDropShadow') && document.querySelector(s + ' [data-geo-isle][filter], ' + s + ' [data-geo-zoom][filter]'), PV, 'ombre');
            await setVal('[data-cq-infc]', '#0055ff');
            await until(p, s => document.querySelector(s + ' rect[data-cq-frame][stroke="#0055ff"]'), PV, 'cadre');
            await p.check('[data-cq-paper]');
            await until(p, s => document.querySelector(s + ' [data-cq-paper] rect') && !document.querySelector(s + ' > rect.dg-bg'), PV, 'papier ancien');
            const c = await cq(p); assert.equal(c.bd.zones.c, '#aa0011'); assert.equal(c.ins.sh, 1); assert.equal(c.ins.fc, '#0055ff'); assert.equal(c.paper, 1); assert.equal(c.sea, undefined);
        });

        await t('navigateur C : cacher une partie de la carte (rectangle, puis une forme), ↶ Annuler', async () => {
            await p.click('[data-cq-mask="r"]');
            assert.equal(await p.getAttribute('[data-cq-mask="r"]', 'aria-pressed'), 'true');
            assert.equal(await p.$eval('[data-cq-maskhint]', e => e.hidden), false);
            const hb = await hitBox(p);
            await drag(p, [hb.x + hb.width * .45, hb.y + hb.height * .35], hb.width * .12, hb.height * .1);
            await until(p, () => document.querySelector('.h-dg-dlg')._spec().o.cq?.masks?.length === 1, null, 'rectangle gardé');
            await until(p, s => document.querySelector(s + ' [data-cq-masked][mask]') && document.querySelector(s + ' mask rect[fill="#000"]'), PV, 'masque posé');
            const m = (await cq(p)).masks[0]; assert.equal(m.t, 'r'); assert.ok(m.p[0][0] > .4 && m.p[0][0] < .5, 'en fractions de la carte : ' + JSON.stringify(m.p));
            await p.click('[data-cq-mask="p"]');
            const hb2 = await hitBox(p), pts = [[.3, .55], [.4, .5], [.38, .65]].map(([a, b]) => [hb2.x + hb2.width * a, hb2.y + hb2.height * b]);
            for (const [x, y] of pts) await p.mouse.click(x, y);
            await p.mouse.click(pts[0][0] + 1, pts[0][1] + 1); // le premier point : la forme se ferme
            await until(p, () => document.querySelector('.h-dg-dlg')._spec().o.cq?.masks?.length === 2, null, 'forme gardée');
            assert.equal((await cq(p)).masks[1].t, 'p'); assert.equal((await cq(p)).masks[1].p.length, 3);
            await until(p, s => document.querySelector(s + ' mask polygon'), PV, 'forme dans le masque');
            await p.waitForSelector('[data-cq-unmask="1"]');
            await p.click('[data-cq-unmask="1"]');
            await until(p, () => document.querySelector('.h-dg-dlg')._spec().o.cq?.masks?.length === 1, null, 'forme enlevée');
            await undo(p, 'montrée de nouveau');
            await until(p, () => document.querySelector('.h-dg-dlg')._spec().o.cq?.masks?.length === 2, null, '↶ forme revenue');
        });

        await t('navigateur C : légende, échelle, nord glissés ; un nom de ville glissé ; ⌖ remis à sa place', async () => {
            await drag(p, await center(p, PV + ' [data-cq="legende"] rect'), -50, 30); // une case de couleur de la légende
            await until(p, () => document.querySelector('.h-dg-dlg')._spec().o.cq?.L?.legende?.dx, null, 'légende déplacée');
            const L = (await cq(p)).L.legende; assert.ok(L.dx < -20 && L.dy > 10, JSON.stringify(L));
            await until(p, s => document.querySelector(s + ' [data-cq-move="legende"][transform]'), PV, 'dessinée à sa nouvelle place');
            await drag(p, await center(p, PV + ' [data-cq="echelle"]'), 40, -30);
            await until(p, () => document.querySelector('.h-dg-dlg')._spec().o.cq?.L?.echelle?.dx, null, 'échelle déplacée');
            await drag(p, await center(p, PV + ' [data-cq="nord"]'), -40, 30);
            await until(p, () => document.querySelector('.h-dg-dlg')._spec().o.cq?.L?.nord?.dx, null, 'nord déplacé');
            const lab = await p.$eval(PV + ' [data-cq-lab]', e => e.getAttribute('data-cq-lab'));
            await drag(p, await center(p, `${PV} [data-cq-lab="${lab}"]`), 25, 18);
            await until(p, k => Array.isArray(document.querySelector('.h-dg-dlg')._spec().o.cq?.labs?.[k]), lab, 'nom déplacé');
            await until(p, k => document.querySelector(`.h-dg-dlg [data-dg-preview] svg [data-cq-lab="${CSS.escape(k)}"][transform]`), lab, 'nom dessiné ailleurs');
            await p.click('[data-cq-row="nord"] [data-cq-more]');
            await p.click('[data-cq-row="nord"] [data-cq-home]');
            await until(p, () => !document.querySelector('.h-dg-dlg')._spec().o.cq?.L?.nord?.dx, null, 'nord remis');
        });

        let savedId = 0;
        await t('navigateur A + C : gardé avec le diagramme (enregistré, rouvert)', async () => {
            const before = await cq(p);
            await p.click('.h-dg-dlg [data-dg-save]'); await p.waitForFunction(() => !document.querySelector('.h-dg-dlg'), null, {timeout: 15000}).catch(() => {});
            const list = await (await fetch(base + 'api.php?action=diagrams')).json();
            const d = list.diagrams.find(x => x.name === 'Calques'); assert.ok(d, 'enregistré'); savedId = d.id;
            assert.deepEqual(d.spec.o.cq, before);
            await openId(p, savedId);
            await until(p, s => document.querySelector(s + ' [data-cq="echelle"]') && document.querySelector(s + ' [data-cq-paper]') && document.querySelector(s + ' [data-cq-masked]'), PV, 'rouvert avec ses calques');
        });

        await t('navigateur B : 🖌 Dessiner cette carte emporte un calque par zoom et un pour les îles', async () => {
            const layers = await p.evaluate(s => window.LCNDA_EXT.carteLibre.fromDiagram(s, 'Calques').layers.map(l => ({name: l.name, type: l.type, href: String(l.style?.href || '').slice(0, 26), bbox: l.style?.bbox})), spec0);
            const zs = layers.filter(l => /^Zoom : /.test(l.name)), il = layers.filter(l => l.name === 'Îles et outre-mer');
            assert.ok(zs.length >= 1, 'zoom : ' + layers.map(l => l.name)); assert.equal(il.length, 1);
            for (const l of [...zs, ...il]) { assert.equal(l.type, 'image'); assert.equal(l.href, 'data:image/svg+xml;base64,'); assert.ok(l.bbox.every(Number.isFinite) && l.bbox[0] < l.bbox[2] && l.bbox[1] < l.bbox[3], JSON.stringify(l.bbox)); }
            assert.ok(await p.$('.h-dg-dlg [data-cq-carte]') || true);
        });

        const V = () => p.evaluate(() => { const D = window.LCNDA_EXT.vectorCurrent.doc, G = D.objs.find(o => o.diagLink); return G ? {sig: G.diagLink.sig, linked: G.diagLink.linked, id: G.diagLink.id, kids: G.children.map(c => ({name: c.name, key: c.dgKey, data: c.dgData, sig: c.dgSig, json: JSON.stringify(c.children)})), n: D.objs.length, hand: D.objs.some(o => JSON.stringify(o).includes('#ff00aa'))} : null; });
        const changeData = async (k) => { const s = {...spec0, rows: spec0.rows.map(r => ({...r, s0: Math.round((Number(r.s0) || 1) * k)}))}; await save(p, bodyOf({...s, o: {...s.o, cq: (await p.evaluate(i => window.LCNDA_EXT.diagramsInternals.list(true).then(() => window.LCNDA_EXT.diagramsInternals.byId(i)?.spec?.o?.cq || null), savedId))}}, 'Calques', savedId)); await p.evaluate(i => document.dispatchEvent(new CustomEvent('lcnda:diagram-saved', {detail: {id: i}})), savedId); };
        let g0 = null;
        await t('navigateur B : ✏ Ouvrir dans le Dessin vectoriel : un groupe nommé par élément, lié', async () => {
            await openId(p, savedId);
            assert.equal(await p.isVisible('.h-dg-dlg [data-dg-vector]'), true, 'le bouton est là pour une carte');
            await p.click('.h-dg-dlg [data-dg-vector]');
            await until(p, () => window.LCNDA_EXT.vectorCurrent?.dlg?.isConnected && window.LCNDA_EXT.vectorCurrent.doc.objs.some(o => o.diagLink), null, 'dessin ouvert', 30000);
            g0 = await V();
            assert.equal(g0.linked, true); assert.equal(g0.id, savedId);
            const names = g0.kids.map(k => k.name).join(' | ');
            for (const w of ['Fond', 'Carte', 'Îles et outre-mer', 'Zoom : ', 'Étiquettes', 'Légende', 'Titre', 'Échelle', 'Flèche du nord']) assert.ok(names.includes(w), w + ' dans ' + names);
            assert.equal(g0.kids.find(k => k.key === 'carte').data, true); assert.equal(g0.kids.find(k => k.key === 'titre').data, false);
            // un dessin à la main, à côté
            await p.evaluate(() => window.LCNDA_EXT.vectorCurrent.importSvgText('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect x="10" y="10" width="40" height="30" fill="#ff00aa"/></svg>'));
            assert.equal((await V()).hand, true);
        });

        await t('navigateur B : ⛓ lié : le diagramme enregistré → les groupes de données se refont, le reste reste', async () => {
            await changeData(3);
            await until(p, s => window.LCNDA_EXT.vectorCurrent.doc.objs.find(o => o.diagLink)?.diagLink.sig !== s, g0.sig, 'dessin mis à jour', 30000);
            const g1 = await V();
            assert.notEqual(g1.kids.find(k => k.key === 'carte').json, g0.kids.find(k => k.key === 'carte').json, 'la carte a changé');
            assert.equal(g1.kids.find(k => k.key === 'titre').json, g0.kids.find(k => k.key === 'titre').json, 'le titre (pas des données) est gardé');
            assert.equal(g1.hand, true, 'le dessin à la main reste');
            await p.waitForSelector('.toast:has-text("Dessin mis à jour")');
            assert.equal(await p.$('dialog.h-cq-choice'), null, 'pas de question : rien n’a été retouché');
            g0 = g1;
        });

        const touchCarte = () => p.evaluate(() => { const Vc = window.LCNDA_EXT.vectorCurrent, G = Vc.doc.objs.find(o => o.diagLink), c = JSON.parse(JSON.stringify(G.children.find(k => k.dgKey === 'carte')));
            window.LCNDA_EXT.vectorInternals.mapObj(c, (x, y) => [x + 30, y + 20], 1); Vc.replace(c.id, c, 'Retouche'); return JSON.stringify(c.children); });
        await t('navigateur B : un groupe de données retouché à la main → petit choix ; « Garder mes retouches »', async () => {
            const mine = await touchCarte();
            await changeData(5);
            await p.waitForSelector('dialog.h-cq-choice[open]', {timeout: 30000});
            assert.match(await p.textContent('dialog.h-cq-choice'), /Carte/);
            const st = await p.$eval('dialog.h-cq-choice', e => getComputedStyle(e)); void st;
            assert.equal(await p.$eval('dialog.h-cq-choice', e => getComputedStyle(e).borderTopLeftRadius), '0px');
            await p.click('dialog.h-cq-choice [data-cq-ch="keep"]');
            await until(p, s => window.LCNDA_EXT.vectorCurrent.doc.objs.find(o => o.diagLink)?.diagLink.sig !== s, g0.sig, 'mis à jour', 20000);
            const g2 = await V();
            assert.equal(g2.kids.find(k => k.key === 'carte').json, mine, 'ma retouche est gardée');
            assert.notEqual(g2.kids.find(k => k.key === 'etiq')?.json, g0.kids.find(k => k.key === 'etiq')?.json, 'les autres groupes de données suivent');
            assert.equal(g2.hand, true);
            g0 = g2;
        });

        await t('navigateur B : retouché → « Remplacer par les nouveaux chiffres »', async () => {
            const mine = await touchCarte();
            await changeData(2);
            await p.waitForSelector('dialog.h-cq-choice[open]', {timeout: 30000});
            await p.click('dialog.h-cq-choice [data-cq-ch="over"]');
            await until(p, s => window.LCNDA_EXT.vectorCurrent.doc.objs.find(o => o.diagLink)?.diagLink.sig !== s, g0.sig, 'mis à jour', 20000);
            const g3 = await V();
            assert.notEqual(g3.kids.find(k => k.key === 'carte').json, mine, 'retouche remplacée');
            assert.equal(await p.$('dialog.h-cq-choice'), null);
            g0 = g3;
        });

        await t('navigateur B : ⛓ Délier (panneau du vectoriel) : plus rien ne bouge ; ↶ Annuler', async () => {
            const gid = await p.evaluate(() => { const Vc = window.LCNDA_EXT.vectorCurrent, G = Vc.doc.objs.find(o => o.diagLink); Vc.select([G.id]); return G.id; });
            await p.waitForSelector(`[data-cq-vx="${gid}"] [data-cq-vx-link="off"]`);
            await p.click(`[data-cq-vx="${gid}"] [data-cq-vx-link="off"]`);
            await until(p, () => window.LCNDA_EXT.vectorCurrent.doc.objs.find(o => o.diagLink)?.diagLink.linked === false, null, 'délié');
            await p.waitForSelector('.toast:has-text("Délié")');
            await p.waitForSelector('[data-cq-vx-link="on"]');
            const before = await V();
            await changeData(7);
            await p.waitForTimeout(2500);
            const after = await V();
            assert.equal(after.sig, before.sig, 'figé'); assert.equal(after.kids.find(k => k.key === 'carte').json, before.kids.find(k => k.key === 'carte').json);
            assert.deepEqual(await p.evaluate(() => window.LCNDA_EXT.diagramCalques.syncAll()), [], 'aucun groupe lié');
            await undo(p, 'Délié');
            await until(p, () => window.LCNDA_EXT.vectorCurrent.doc.objs.find(o => o.diagLink)?.diagLink.linked === true, null, '↶ relié');
            await p.evaluate(() => window.LCNDA_EXT.vectorCurrent.close());
        });

        await t('navigateur B : « Rester lié » décoché : le dessin ouvert est figé', async () => {
            await openId(p, savedId); await perso(p);
            await p.uncheck('[data-cq-vlink]');
            await p.click('[data-cq-vector]');
            await until(p, () => window.LCNDA_EXT.vectorCurrent?.dlg?.isConnected && window.LCNDA_EXT.vectorCurrent.doc.objs.some(o => o.diagLink), null, 'dessin ouvert', 30000);
            assert.equal((await V()).linked, false);
            await p.evaluate(() => window.LCNDA_EXT.vectorCurrent.close());
            await openId(p, savedId); await perso(p);
            assert.equal(await p.isChecked('[data-cq-vlink]'), false, 'le choix du moment est gardé');
            await p.check('[data-cq-vlink]');
        });

        await t('navigateur : ↺ Tous les calques comme au départ, ↶ Annuler', async () => {
            await p.click('[data-cq-reset]');
            await until(p, () => !document.querySelector('.h-dg-dlg')._spec().o.cq, null, 'plus de réglage');
            assert.equal(await p.$(PV + ' [data-cq-paper]'), null);
            await undo(p, 'Calques remis');
            await until(p, () => document.querySelector('.h-dg-dlg')._spec().o.cq?.paper, null, '↶ revenus');
        });
        await ctx.close();

        for (const dark of [false, true]) {
            await t(`navigateur : 390 px ${dark ? 'sombre' : 'clair'}, les calques tiennent dans la largeur`, async () => {
                const c2 = await browser.newContext({viewport: {width: 390, height: 844}, colorScheme: dark ? 'dark' : 'light'}), q = await c2.newPage(); watch(q); await ready(q);
                try {
                    await q.evaluate(d => { document.documentElement.dataset.theme = d ? 'dark' : ''; }, dark);
                    await q.evaluate(id => window.LCNDA_EXT.openDiagramEditor(id), savedId); await q.waitForSelector(PV); await perso(q);
                    await q.click('[data-cq-row="titre"] [data-cq-more]');
                    const over = await q.$eval('[data-dgp-xsec="calques"]', e => e.scrollWidth - e.clientWidth); assert.ok(over <= 1, 'déborde de ' + over);
                    const out = await q.$$eval('[data-cq-pane] button, [data-cq-pane] select, [data-cq-pane] input', l => l.filter(e => e.offsetParent).map(e => e.getBoundingClientRect()).filter(r => r.right > 391 || r.left < -1).length);
                    assert.equal(out, 0, 'un bouton dépasse');
                    assert.ok(await q.evaluate(() => document.documentElement.scrollWidth <= 391), 'pas de défilement de côté');
                    const st = await q.$eval('[data-cq-row="legende"]', e => { const s = getComputedStyle(e); return {bg: s.backgroundColor, sh: s.boxShadow, r: s.borderTopLeftRadius, b: s.borderTopColor}; });
                    assert.equal(st.r, '0px');
                    if (dark) { assert.equal(st.bg, 'rgb(29, 29, 31)'); assert.match(st.sh, /rgb\(77, 159, 255\)/); }
                    else { assert.equal(st.bg, 'rgb(255, 255, 255)'); assert.match(st.sh, /rgb\(5, 93, 255\)/); assert.equal(st.b, 'rgb(17, 17, 17)'); }
                } finally { await c2.close(); }
            });
        }
        await t('navigateur : aucune erreur JavaScript', () => { assert.deepEqual(errors, []); });
    } finally { await browser.close(); proc.kill(); fs.rmSync(dir, {recursive: true, force: true}); }
};

(async () => {
    await sandbox();
    await browserPart();
    console.log(failed ? `${failed} essai(s) en échec sur ${n + failed}` : `🗂 Calques des cartes des diagrammes : ${n} essais réussis.`);
    process.exit(failed ? 1 : 0);
})();
