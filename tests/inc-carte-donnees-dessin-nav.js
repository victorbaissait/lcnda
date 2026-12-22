'use strict';
/** Partie navigateur de tests/test-carte-donnees-dessin.js (à ne pas lancer seule) : chaque fonction 9 à 19 une fois, à la souris, au doigt et au clavier ;
 *  ↶ Annuler ; 390 px sombre ; consultation ; politique de sécurité (CSP) ; aucune erreur JavaScript. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {spawn} = require('node:child_process');

module.exports = async ({R, PORT, FLUX, env, TMP, t, sq, pt, FC, near, asked}) => {
    let chromium; try { ({chromium} = require('playwright')); } catch (_) { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); }
    const base = `http://127.0.0.1:${PORT}/`, proc = spawn('php', ['-S', `127.0.0.1:${PORT}`, '-t', R, path.join(R, 'router.php')], {cwd: R, env, stdio: 'ignore'});
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
    const browser = await chromium.launch(), errors = [];
    /* une image de vieille carte : 400 × 320, calée par cinq repères */
    const PTS = [[0, 0], [400, 0], [400, 320], [0, 320], [200, 160]].map(([px, py]) => ({px, py, lon: 1.2 + px * .0004, lat: 45.9 - py * .0003}));
    const BASE = {title: 'Valombre', view: {bbox: [1.18, 45.76, 1.42, 45.92], width: 900, height: 620}, layers: [
        {id: 'parc', type: 'source', name: 'Parcelles', data: FC([sq(1.2, 45.8, 1.28, 45.86, {name: 'A MAZAUD', commune: 'Valombre', surface: 3}), sq(1.28, 45.8, 1.36, 45.86, {name: 'B LACOMBE', commune: 'Valombre', surface: 4})]), style: {role: 'park'}, meta: {kind: 'polygons'}, visible: true},
        {id: 'mais', type: 'source', name: 'Maisons', data: FC([pt(1.23, 45.83, {name: 'Le Moulin', adresse: 'moulin'}), pt(1.32, 45.83, {name: 'La Forge', adresse: 'forge'})]), style: {}, meta: {kind: 'points'}, visible: true},
        {id: 'hab', type: 'source', name: 'Habitants', data: FC([pt(1.23, 45.83, {name: 'Jean MAZAUD', adresse: 'Moulin'}), pt(1.23, 45.83, {name: 'Marie LACOMBE', adresse: 'moulin'}), pt(1.32, 45.83, {name: 'Louis DURAND', adresse: 'forge'})]), style: {}, meta: {kind: 'points'}, visible: false}]};
    const watch = p => { p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (/Content Security Policy/i.test(m.text()) || (m.type() === 'error' && !/Failed to load resource|net::ERR|tile/i.test(m.text()))) errors.push('console : ' + m.text()); }); p.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); }); };
    const newCtx = async o => { const c = await browser.newContext({acceptDownloads: true, ...o}); await c.route(u => !/^(http:\/\/127\.0\.0\.1:|data:|blob:)/.test(String(u)) || (!String(u).startsWith(base) && String(u).startsWith('http')), rt => rt.abort()); return c; };
    const until = (p, fn, arg, what, timeout = 25000) => p.waitForFunction(fn, arg, {timeout}).catch(async () => { const m = await p.evaluate(() => document.querySelector('.sig-dock [data-cd-msg]')?.textContent || '').catch(() => ''); throw new Error(`attente : ${what} (panneau : ${m})`); });
    const ready = async p => { await p.goto(base); await until(p, () => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.carteLibre && window.LCNDA_EXT?.carteLibreSigUi && window.LCNDA_EXT?.carteDonnees, null, 'page prête', 90000).catch(async e => { const w = await p.evaluate(() => ({url: location.href, etat: document.readyState, app: !!window.LCNDA_APP, boot: !!window.LCNDA_APP?.state?.bootstrap, cl: !!window.LCNDA_EXT?.carteLibre, ui: !!window.LCNDA_EXT?.carteLibreSigUi, cd: !!window.LCNDA_EXT?.carteDonnees, txt: document.body?.innerText.slice(0, 200)})).catch(x => x.message); throw new Error(e.message + ' ' + JSON.stringify(w) + ' ' + errors.slice(0, 6).join(' | ')); }); };
    const open = async (p, b = BASE) => { await p.evaluate(x => { const C = window.LCNDA_EXT.carteLibre; C.open(C.normalize(JSON.parse(JSON.stringify(x)))); }, b); await p.waitForSelector('dialog.cl-tool[open] [data-cl-map] svg', {timeout: 25000}); };
    const spec = p => p.evaluate(() => window.LCNDA_EXT.carteLibre.current().spec());
    const feats = async (p, id) => (await spec(p)).layers.find(L => L.id === id).data.features;
    const menu = async (p, label) => { await p.click('.cl-tool [data-cl-cmd="tools"]'); await p.getByText(label, {exact: true}).first().click(); };
    const run = (p, key) => p.evaluate(k => window.LCNDA_EXT.carteDonnees.run(k, window.LCNDA_EXT.carteLibre.current()).then(() => true), key);
    const dock = p => p.waitForSelector('.sig-dock', {timeout: 25000});
    const btn = (p, k) => p.click(`.sig-dock [data-cd="${k}"]`);
    const msg = p => p.evaluate(() => document.querySelector('.sig-dock [data-cd-msg]')?.textContent || '');
    const says = (p, re) => until(p, s => new RegExp(s).test(document.querySelector('.sig-dock [data-cd-msg]')?.textContent || ''), re.source, 'message ' + re);
    const nLay = async p => (await spec(p)).layers.length;
    const undo = p => p.click('.cl-tool [data-cl-cmd="undo"]');
    const details = p => p.evaluate(() => document.querySelectorAll('.sig-dock details, dialog.clo-dlg[open] details').forEach(d => { d.open = true; }));
    /** un lieu de la carte → sa place à l'écran */
    const at = (p, lon, lat) => p.evaluate(([x, y]) => { const C = window.LCNDA_EXT.carteLibre, T = C.current(), v = T.spec().view, s = T.el.querySelector('[data-cl-map] svg'), q = C.project(v.bbox, v.width, v.height, v.projection).p(x, y), m = s.getScreenCTM(); return [m.a * q[0] + m.c * q[1] + m.e, m.b * q[0] + m.d * q[1] + m.f]; }, [lon, lat]);
    const click = async (p, lon, lat) => { const [x, y] = await at(p, lon, lat); await p.mouse.click(x, y); };
    const drag = async (p, a, b) => { const [x, y] = await at(p, ...a), [u, v] = await at(p, ...b); await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move((x + u) / 2, (y + v) / 2, {steps: 4}); await p.mouse.move(u, v, {steps: 4}); await p.mouse.up(); };
    const tool = (p, k) => p.click(`.sig-dock [data-cd-tool="${k}"]`);
    const ring = (f, r = 0) => f.geometry.coordinates[r];
    const has = (f, lon, lat, e = .0012) => JSON.stringify(f.geometry.coordinates).match(/\[-?[\d.]+,-?[\d.]+\]/g).map(s => JSON.parse(s)).some(c => Math.abs(c[0] - lon) < e && Math.abs(c[1] - lat) < e);
    const over = p => p.evaluate(() => { const o = []; if (document.documentElement.scrollWidth > innerWidth + 1) o.push('page'); for (const e of document.querySelectorAll('.sig-dock, .sig-dock-b, .sig-dock .clo-row, dialog.clo-dlg[open], dialog.clo-dlg[open] .clo-row')) { if (!e.getClientRects().length) continue; const r = e.getBoundingClientRect(); if (e.scrollWidth > e.clientWidth + 1 || r.right > innerWidth + 1 || r.left < -1) o.push(`${e.className} ${e.scrollWidth}/${e.clientWidth} [${Math.round(r.left)},${Math.round(r.right)}]`); } return o; });
    const noSnap = async p => { await details(p); await p.uncheck('.sig-dock [name="s_on"]'); };
    const cur0 = {};
    /** ✏️ ouvert sur les parcelles, sans accrochage */
    const edit = async p => { await open(p); await run(p, 'cd-edit'); await dock(p); await p.selectOption('.sig-dock [name="lay"]', 'parc'); await noSnap(p); };
    /** la carte d'essai, neuve à chaque fois : un essai raté ne gêne pas les suivants */
    const T1 = (name, fn) => t(name, async () => { await p.keyboard.press('Escape').catch(() => {}); await p.evaluate(() => document.querySelectorAll('dialog.clo-dlg[open]').forEach(d => d.close())); await open(p); p.setDefaultTimeout(12000); try { await fn(); } catch (e) { e.message += ` [panneau : ${await msg(p).catch(() => '')}]`; if (process.env.CDD_VUES) await p.screenshot({path: path.join(process.env.CDD_VUES, name.replace(/[^\w]+/g, '-').slice(0, 30) + '.png')}).catch(() => {}); throw new Error(e.message + '\n' + e.stack.split('\n').filter(l => /nav\.js/.test(l)).slice(0, 3).join('\n')); } });
    let p = null;

    try {
        const ctx = await newCtx({viewport: {width: 1440, height: 950}}); p = await ctx.newPage(); watch(p); await ready(p); await open(p);
        await T1('🖥 🧰 Outils propose les huit outils ; ouverture depuis le menu', async () => { await p.click('.cl-tool [data-cl-cmd="tools"]'); for (const l of ['Ajouter un flux WFS, WMTS ou des tuiles vectorielles…', 'Calculatrice de colonnes…', 'Couche calculée par une question (SQL)…', 'Formulaire de saisie d’un calque…', 'Relations une à plusieurs…', 'Modifier une forme, dessin de précision…', 'Vérifier et réparer les formes…', 'Calage précis d’une carte ancienne…']) assert.ok(await p.getByText(l, {exact: true}).count() > 0, l); await p.keyboard.press('Escape'); });

        await T1('🖥 9 formats : quatre exports, puis un DXF sans lieu rouvert avec son système de coordonnées', async () => {
            const got = {};
            for (const [k, e] of [['shp', 'zip'], ['topojson', 'topojson'], ['gml', 'gml'], ['dxf', 'dxf']]) { await p.evaluate(() => { const T = window.LCNDA_EXT.carteLibre.current(); return window.LCNDA_EXT.carteDonnees.ready().then(() => { window.LCNDA_EXT.carteDonneesUi.exportFormats(T); }); }); await p.waitForSelector('dialog.clo-dlg[open]'); await details(p); await p.check(`dialog.clo-dlg[open] [name="fmt"][value="${k}"]`); if (k === 'dxf') await p.selectOption('dialog.clo-dlg[open] [name="crs"]', 'EPSG:2154'); const [d] = await Promise.all([p.waitForEvent('download', {timeout: 40000}), p.click('dialog.clo-dlg[open] [data-clo-ok]')]); assert.ok(d.suggestedFilename().endsWith('.' + e), d.suggestedFilename()); got[k] = path.join(TMP, 'x.' + e); await d.saveAs(got[k]); await until(p, () => !document.querySelector('dialog.clo-dlg[open]'), null, 'fenêtre fermée'); }
            assert.match(fs.readFileSync(got.topojson, 'utf8'), /MAZAUD/); assert.ok(!/Louis DURAND/.test(fs.readFileSync(got.gml, 'utf8')), 'un calque masqué n’est pas coché');
            const b = [...fs.readFileSync(got.dxf)]; await p.evaluate(a => { window.__lu = null; window.LCNDA_EXT.carteDonnees.readFile('plan.dxf', new Uint8Array(a)).then(r => { window.__lu = r.map(x => x.fc.features.length); }, e => { window.__lu = e.message; }); }, b);
            if (await p.waitForSelector('dialog.clo-dlg[open] [name="crs"]', {timeout: 8000}).catch(() => null)) { await p.selectOption('dialog.clo-dlg[open] [name="crs"]', 'EPSG:2154'); await p.click('dialog.clo-dlg[open] [data-clo-ok]'); } await until(p, () => window.__lu, null, 'DXF lu'); const n = await p.evaluate(() => window.__lu); assert.ok(Array.isArray(n) && n.reduce((a, c) => a + c, 0) >= 4, JSON.stringify(n));
        });

        await T1('🖥 10 flux : WFS ajouté avec sa source ; un titre piégé reste du texte ; ↶ ; WMTS ajouté aux fonds', async () => {
            const n0 = await nLay(p), a0 = asked.length; await menu(p, 'Ajouter un flux WFS, WMTS ou des tuiles vectorielles…'); await dock(p); assert.equal(asked.length, a0, 'rien ne part à l’ouverture');
            await p.fill('.sig-dock [name="url"]', FLUX + '/wfs'); await btn(p, 'read'); await p.waitForSelector('.sig-dock [data-cd="add"]'); assert.equal(await p.locator('.sig-dock [data-cd-ul] img').count(), 0, 'pas de HTML venu du site'); assert.match(await p.textContent('.sig-dock [data-cd-ul]'), /Moulins/);
            await btn(p, 'add'); await says(p, /source à citer/); await p.fill('.sig-dock [name="attr"]', 'Commune de Valombre'); await btn(p, 'add'); await until(p, n => window.LCNDA_EXT.carteLibre.current().spec().layers.length === n, n0 + 1, 'calque ajouté');
            const L = (await spec(p)).layers.at(-1); assert.equal(L.data.features[0].properties.nom, 'Moulin MAZAUD'); near(L.data.features[0].geometry.coordinates[0], 1.26, 1e-6, 'longitude'); assert.equal(L.data.attribution, 'Commune de Valombre'); assert.ok(!asked.slice(a0).join().match(/MAZAUD|LACOMBE/), 'aucun nom de famille envoyé'); await undo(p); assert.equal(await nLay(p), n0);
            await run(p, 'cd-flux'); await dock(p); await p.check('.sig-dock [name="kind"][value="wmts"]'); await p.fill('.sig-dock [name="url"]', FLUX + '/wmts'); await btn(p, 'read'); await p.waitForSelector('.sig-dock [data-cd="add"]'); await p.fill('.sig-dock [name="attr"]', 'Commune de Valombre'); await btn(p, 'add'); await until(p, n => window.LCNDA_EXT.carteLibre.current().spec().layers.length === n, n0 + 1, 'fond ajouté'); assert.equal((await spec(p)).layers[0].source, 'v2b-fond'); await undo(p);
            await run(p, 'cd-flux'); await dock(p); await p.fill('.sig-dock [name="url"]', 'https://cartes.valombre.test/wfs?apikey=abc'); await btn(p, 'read'); await says(p, /clé/); await p.click('.sig-dock [data-sig-close]');
        });

        await T1('🖥 11 calculatrice : aperçu sans rien changer, colonne écrite pour de vrai, ↶', async () => {
            await menu(p, 'Calculatrice de colonnes…'); await dock(p); await p.selectOption('.sig-dock [name="lay"]', 'parc'); await p.fill('.sig-dock [name="col"]', 'total'); await p.fill('.sig-dock [name="src"]', 'somme(surface, commune)'); assert.equal(await p.isDisabled('.sig-dock [data-cd="go"]'), true, 'aperçu d’abord');
            await btn(p, 'prev'); await says(p, /Rien n’est encore changé/); assert.equal((await feats(p, 'parc'))[0].properties.total, undefined); await btn(p, 'go'); await says(p, /écrite/); let F = await feats(p, 'parc'); assert.deepEqual(F.map(x => x.properties.total), [7, 7]); assert.equal((await spec(p)).layers.find(L => L.id === 'parc').meta.fields.find(x => x.key === 'total').type, 'number');
            await undo(p); F = await feats(p, 'parc'); assert.equal(F[0].properties.total, undefined); await p.fill('.sig-dock [name="src"]', 'somme('); await btn(p, 'prev'); await until(p, () => document.querySelector('.sig-dock [data-cd-msg]').classList.contains('is-bad'), null, 'erreur dite'); await p.click('.sig-dock [data-sig-close]');
        });

        await T1('🖥 12 question SQL : essai, couche créée, mise à jour seule quand un calque change ; une écriture est refusée', async () => {
            const n0 = await nLay(p); await menu(p, 'Couche calculée par une question (SQL)…'); await dock(p); await p.fill('.sig-dock [name="q"]', 'DROP TABLE Parcelles'); await btn(p, 'try'); await says(p, /lecture|lire/);
            await p.click('.sig-dock [data-cd-q*="COUNT(p.fid)"]'); await btn(p, 'try'); await says(p, /ligne\(s\) en/); await p.fill('.sig-dock [name="nm"]', 'Comptes'); await btn(p, 'go'); assert.equal(await nLay(p), n0 + 1); let L = (await spec(p)).layers.at(-1); assert.deepEqual(L.data.features.map(x => x.properties.nombre), [1, 1]);
            await p.evaluate(() => { const T = window.LCNDA_EXT.carteLibre.current(), s = T.spec(), F = s.layers.find(x => x.id === 'mais').data.features; F.push({type: 'Feature', geometry: {type: 'Point', coordinates: [1.33, 45.84]}, properties: {name: 'Le Four'}}); T.set(s); });
            await until(p, () => { const l = window.LCNDA_EXT.carteLibre.current().spec().layers.at(-1); return l.meta?.sql && l.data.features.map(x => x.properties.nombre).join() === '1,2'; }, null, 'couche remise à jour'); L = (await spec(p)).layers.at(-1); assert.equal(L.meta.sql.error, '');
        });

        await T1('🖥 13 formulaire : deviné, gardé, champ obligatoire contrôlé, fiche ouverte après un dessin', async () => {
            await menu(p, 'Formulaire de saisie d’un calque…'); await dock(p); await p.selectOption('.sig-dock [name="lay"]', 'mais'); await btn(p, 'guess'); await says(p, /deviné/); await p.locator('.sig-dock .cd-field').first().locator('[data-k="required"]').check(); await btn(p, 'save'); await says(p, /Gardé/); const L = (await spec(p)).layers.find(x => x.id === 'mais'); assert.equal(L.form.fields[0].required, true); assert.equal(L.form.fields[0].key, 'name');
            await btn(p, 'check'); await says(p, /respectent/); await p.click('.sig-dock [data-sig-close]');
            await run(p, 'cd-edit'); await dock(p); await p.selectOption('.sig-dock [name="lay"]', 'mais'); await noSnap(p); await tool(p, 'add'); await p.check('.sig-dock [name="geom"][value="point"]'); await click(p, 1.25, 45.88); await p.waitForSelector('dialog.clo-dlg[open] [name="f_name"]'); await p.click('dialog.clo-dlg[open] [data-clo-ok]'); assert.equal(await p.getAttribute('dialog.clo-dlg[open] [name="f_name"]', 'aria-invalid'), 'true');
            await p.fill('dialog.clo-dlg[open] [name="f_name"]', 'Le Lavoir'); await p.click('dialog.clo-dlg[open] [data-clo-ok]'); await until(p, () => !document.querySelector('dialog.clo-dlg[open]'), null, 'fiche gardée'); assert.equal((await feats(p, 'mais')).at(-1).properties.name, 'Le Lavoir'); await p.click('.sig-dock [data-sig-close]');
        });

        await T1('🖥 14 relations : créée, la maison montre ses deux habitants, supprimée puis ↶', async () => {
            await menu(p, 'Relations une à plusieurs…'); await dock(p); await p.selectOption('.sig-dock [name="p"]', 'mais'); await p.selectOption('.sig-dock [name="c"]', 'hab'); await until(p, () => document.querySelector('.sig-dock [name=ck]').value === 'adresse' && document.querySelector('.sig-dock [name=pk]').value === 'adresse', null, 'colonne commune trouvée'); await p.fill('.sig-dock [name="nm"]', 'Habitants de la maison'); await btn(p, 'add'); await p.waitForSelector('.sig-dock [data-cd-parent="0"]');
            assert.equal((await spec(p)).relations.length, 1); await p.click('.sig-dock [data-cd-parent="0"]'); assert.match(await p.textContent('.sig-dock .cd-kids'), /Jean MAZAUD[\s\S]*Marie LACOMBE/); await btn(p, 'del'); await until(p, () => !(window.LCNDA_EXT.carteLibre.current().spec().relations || []).length, null, 'supprimée'); await undo(p); assert.equal((await spec(p)).relations.length, 1); await p.click('.sig-dock [data-sig-close]').catch(() => {});
        });

        await T1('🖥 15 + 16 souris : choisir, glisser un point commun (la voisine suit), ajouter par le milieu, bouger un bord, ↶ à chaque fois', async () => {
            await menu(p, 'Modifier une forme, dessin de précision…'); await edit(p); await click(p, 1.24, 45.84); await until(p, () => window.LCNDA_EXT.carteDessin.state(window.LCNDA_EXT.carteLibre.current()).sel === 0, null, 'forme choisie');
            const F0 = await feats(p, 'parc'); await drag(p, [1.28, 45.86], [1.29, 45.87]); let F = await feats(p, 'parc'); assert.ok(has(F[0], 1.29, 45.87) && has(F[1], 1.29, 45.87), 'les deux parcelles ont suivi'); await undo(p); assert.deepEqual(await feats(p, 'parc'), F0);
            await drag(p, [1.24, 45.8], [1.24, 45.79]); F = await feats(p, 'parc'); assert.equal(ring(F[0]).length, 6, 'un point de plus'); assert.ok(has(F[0], 1.24, 45.79)); await undo(p);
            await tool(p, 'edge'); await drag(p, [1.28, 45.835], [1.3, 45.835]); F = await feats(p, 'parc'); assert.ok(has(F[0], 1.3, 45.8) && has(F[1], 1.3, 45.86), 'le bord commun a bougé pour les deux'); await undo(p);
            await tool(p, 'move'); await drag(p, [1.22, 45.82], [1.22, 45.84]); F = await feats(p, 'parc'); assert.ok(has(F[0], 1.2, 45.82) && has(F[1], 1.28, 45.8), 'seule la forme choisie bouge'); await undo(p); assert.deepEqual(await feats(p, 'parc'), F0);
        });
        await T1('🖥 15 souris : couper, trou, île, remodeler, retirer ; ↶', async () => {
            const line = async L => { for (const c of L) await click(p, ...c); await btn(p, 'finish'); }, F0 = await (await edit(p), feats(p, 'parc'));
            await tool(p, 'split'); await line([[1.24, 45.785], [1.24, 45.875]]); let F = await feats(p, 'parc'); assert.equal(F.length, 3); await undo(p); await p.selectOption('.sig-dock [name="shape"]', '0');
            await tool(p, 'hole'); await line([[1.215, 45.815], [1.225, 45.815], [1.225, 45.825]]); F = await feats(p, 'parc'); assert.equal(F[0].geometry.coordinates.length, 2, 'trou'); await undo(p);
            await tool(p, 'part'); await line([[1.2, 45.87], [1.22, 45.87], [1.22, 45.885]]); F = await feats(p, 'parc'); assert.equal(F[0].geometry.type, 'MultiPolygon'); await undo(p);
            await tool(p, 'reshape'); await line([[1.275, 45.815], [1.295, 45.83], [1.275, 45.845]]); F = await feats(p, 'parc'); assert.ok(has(F[0], 1.295, 45.83) && has(F[1], 1.295, 45.83), 'la voisine suit'); await undo(p); assert.deepEqual(await feats(p, 'parc'), F0);
        });
        await T1('🖥 16 accrochage : un point posé près d’un coin s’y colle exactement ; réglages retenus', async () => {
            await edit(p); await p.check('.sig-dock [name="s_on"]'); await tool(p, 'add'); await p.check('.sig-dock [name="geom"][value="trait"]'); const [x, y] = await at(p, 1.36, 45.86); await p.mouse.click(x + 5, y - 4); await click(p, 1.39, 45.89); await btn(p, 'finish'); const F = await feats(p, 'parc'); assert.deepEqual(F.at(-1).geometry.coordinates[0], [1.36, 45.86]); await undo(p);
            await p.fill('.sig-dock [name="s_px"]', '20'); assert.match(await p.textContent('.sig-dock [data-cd-px]'), /20/); await p.uncheck('.sig-dock [name="s_on"]');
        });
        await T1('🖥 17 précision : coordonnées, longueur et angle, deux distances, décaler, simplifier, angles droits', async () => {
            await edit(p); await tool(p, 'add'); await p.check('.sig-dock [name="geom"][value="trait"]'); await p.fill('.sig-dock [name="ll"]', '45.87, 1.2'); await btn(p, 'll'); await p.fill('.sig-dock [name="len"]', '1000'); await p.fill('.sig-dock [name="ang"]', '90'); await btn(p, 'polar'); await btn(p, 'finish');
            let F = await feats(p, 'parc'), c = F.at(-1).geometry.coordinates; const m = await p.evaluate(q => window.LCNDA_EXT.carteGeometrie.distanceM(q[0], q[1]), c); near(m, 1000, .5, 'longueur'); near(c[1][1], 45.87, 1e-5, 'plein est'); await undo(p); await p.fill('.sig-dock [name="len"]', ''); await p.fill('.sig-dock [name="ang"]', '');
            await btn(p, 'takeA'); await click(p, 1.22, 45.88); await btn(p, 'takeB'); await click(p, 1.24, 45.88); await p.fill('.sig-dock [name="ra"]', '1000'); await p.fill('.sig-dock [name="rb"]', '1000'); await p.check('.sig-dock [name="geom"][value="point"]'); await btn(p, 'two0'); F = await feats(p, 'parc'); const q = F.at(-1).geometry; assert.equal(q.type, 'Point'); assert.ok(q.coordinates[1] > 45.88, 'à gauche de A → B : au nord'); await undo(p);
            await p.fill('.sig-dock [name="ra"]', '1'); await p.fill('.sig-dock [name="rb"]', '1'); await btn(p, 'two0'); await says(p, /Aucun endroit/);
            await tool(p, 'pts'); await p.selectOption('.sig-dock [name="shape"]', '0'); await p.fill('.sig-dock [name="off"]', '100'); await btn(p, 'offset'); F = await feats(p, 'parc'); assert.equal(F.length, 3); await undo(p); await p.selectOption('.sig-dock [name="shape"]', '0'); await btn(p, 'ortho'); await p.fill('.sig-dock [name="tol"]', '5'); await btn(p, 'simplify'); await says(p, /Simplifié/);
        });
        await T1('⌨️ 15 au clavier seul : un point choisi, déplacé, ajouté, retiré ; une forme dessinée ; ↶ une seule étape par série de flèches', async () => {
            await edit(p); await p.selectOption('.sig-dock [name="shape"]', '0'); await p.focus('.cl-tool [data-cl-map]'); const F0 = await feats(p, 'parc');
            await p.keyboard.press('.'); for (let i = 0; i < 4; i++) await p.keyboard.press('ArrowDown'); let F = await feats(p, 'parc'); assert.notDeepEqual(F, F0, 'le point a bougé'); await undo(p); assert.deepEqual(await feats(p, 'parc'), F0, 'une seule étape'); await p.focus('.cl-tool [data-cl-map]');
            await p.keyboard.press('.'); await p.keyboard.press('Insert'); F = await feats(p, 'parc'); assert.equal(ring(F[0]).length, 6); await p.keyboard.press('Delete'); F = await feats(p, 'parc'); assert.equal(ring(F[0]).length, 5);
            await tool(p, 'add'); await p.check('.sig-dock [name="geom"][value="zone"]'); await p.focus('.cl-tool [data-cl-map]'); await p.keyboard.press(' '); for (let i = 0; i < 3; i++) await p.keyboard.press('Shift+ArrowRight'); await p.keyboard.press(' '); for (let i = 0; i < 3; i++) await p.keyboard.press('Shift+ArrowDown'); await p.keyboard.press(' '); await p.keyboard.press('Enter'); F = await feats(p, 'parc'); assert.equal(F.length, 3, await msg(p)); assert.equal(ring(F[2]).length, 4);
        });

        await T1('🖥 18 vérifier et réparer : recouvrement et croisement trouvés, réparés, ↶', async () => {
            const B = JSON.parse(JSON.stringify(BASE)); B.layers[0].data.features = [sq(1.2, 45.8, 1.28, 45.86, {name: 'A'}), sq(1.279, 45.8, 1.36, 45.86, {name: 'B'}), {type: 'Feature', properties: {name: 'nœud'}, geometry: {type: 'Polygon', coordinates: [[[1.2, 45.87], [1.22, 45.89], [1.22, 45.87], [1.2, 45.89], [1.2, 45.87]]]}}]; await open(p, B);
            await menu(p, 'Vérifier et réparer les formes…'); await dock(p); await p.selectOption('.sig-dock [name="lay"]', 'parc'); await btn(p, 'run'); await says(p, /problème\(s\) dans/); const tx = await p.textContent('.sig-dock [data-cd-res]'); assert.match(tx, /Recouvrements/); assert.match(tx, /Formes qui se croisent/); const F0 = await feats(p, 'parc'); await btn(p, 'all'); await until(p, () => /réparé/.test(document.body.textContent) && document.querySelector('.sig-dock [data-cd="run"]') && !document.querySelector('.sig-dock [data-cd="run"]').disabled, null, 'réparé'); assert.notDeepEqual(await feats(p, 'parc'), F0);
            const left = await p.evaluate(async () => { const r = await window.LCNDA_EXT.carteGeometrie.check(window.LCNDA_EXT.carteLibre.current().spec().layers.find(L => L.id === 'parc').data.features, {overlapMinM2: 1}); return r.issues.filter(i => i.kind !== 'hole').map(i => i.kind); }); assert.deepEqual(left, []); await undo(p); assert.deepEqual(await feats(p, 'parc'), F0);
        });

        await T1('🖥 19 calage : tableau des repères, méthode conseillée, repère faux signalé et décoché, appliqué, GeoTIFF relu, ↶', async () => {
            const href = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 400; c.height = 320; const g = c.getContext('2d'); g.fillStyle = '#c96'; g.fillRect(0, 0, 400, 320); g.fillStyle = '#036'; g.fillRect(100, 80, 60, 60); return c.toDataURL('image/png'); }), B = JSON.parse(JSON.stringify(BASE)); const bad = PTS.concat([{px: 100, py: 80, lon: 1.262, lat: 45.876}, {px: 300, py: 100, lon: 1.32, lat: 45.87}]);
            B.layers.push({id: 'old', type: 'image', name: 'Plan de 1812', style: {href, georef: {w: 400, h: 320, m: [.0004, 0, 1.2, 0, -.0003, 45.9], pts: bad}}, visible: true}); await open(p, B); await menu(p, 'Calage précis d’une carte ancienne…'); await dock(p); assert.equal(await p.locator('.sig-dock [data-cd-pts] tbody tr').count(), 7); assert.match(await p.textContent('.sig-dock [data-cd-pts] tbody tr.is-bad th'), /6/, 'le repère faux est en tête');
            await p.uncheck('.sig-dock [data-on="5"]'); assert.equal(await p.locator('.sig-dock .cd-best').count(), 1); await p.check('.sig-dock [name="m"][value="projective"]'); await btn(p, 'ok'); await says(p, /Calage appliqué/); const L = (await spec(p)).layers.find(x => x.id === 'old'); assert.equal(L.style.georef.method, 'projective'); assert.equal(L.style.georef.pts.length, 7);
            const [d] = await Promise.all([p.waitForEvent('download', {timeout: 60000}), btn(p, 'tif')]), u = [...fs.readFileSync(await d.path())], r = await p.evaluate(async a => { const x = await window.LCNDA_EXT.carteRaster.readGeoTIFFImage(new Uint8Array(a)); return {w: x.width, epsg: x.epsg, m: [...x.m]}; }, u); assert.equal(r.epsg, 4326); near(r.m[2], 1.2, .002, 'ouest'); near(r.m[5], 45.9, .002, 'nord'); await undo(p); assert.equal((await spec(p)).layers.find(x => x.id === 'old').style.georef.method, undefined);
            await p.evaluate(() => { window.LCNDA_EXT.carteCalage.exportMap(window.LCNDA_EXT.carteLibre.current()); }); await p.waitForSelector('dialog.clo-dlg[open]'); const [e] = await Promise.all([p.waitForEvent('download', {timeout: 90000}), p.click('dialog.clo-dlg[open] [data-clo-ok]')]); const b = fs.readFileSync(await e.path()); assert.ok(b.length > 1000 && (b.toString('latin1', 0, 2) === 'II' || b.toString('latin1', 0, 2) === 'MM'), 'carte en GeoTIFF');
        });
        await ctx.close();

        await t('🔒 consultation : aucun outil ne change la carte, rien ne part', async () => { const c = await newCtx({viewport: {width: 1280, height: 900}}), q = await c.newPage(); watch(q); try { await ready(q); await q.evaluate(() => document.body.classList.add('is-kiosk')); await open(q); const s0 = JSON.stringify(await spec(q)), a0 = asked.length; for (const k of ['cd-flux', 'cd-calc', 'cd-sql', 'cd-form', 'cd-edit', 'cd-check', 'cd-georef']) { await run(q, k); assert.equal(await q.locator('.sig-dock').count(), 0, k); } assert.equal(JSON.stringify(await spec(q)), s0); assert.equal(asked.length, a0); } finally { await c.close(); } });

        await t('📱 390 px sombre, au doigt : chaque panneau tient en largeur ; un point glissé, une forme posée au doigt', async () => {
            const c = await newCtx({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, colorScheme: 'dark'}), q = await c.newPage(); watch(q); try {
                await ready(q); await q.evaluate(() => { document.documentElement.dataset.theme = 'dark'; }); await open(q);
                for (const k of ['cd-flux', 'cd-calc', 'cd-sql', 'cd-form', 'cd-rel', 'cd-check', 'cd-edit']) { await run(q, k); await dock(q); await q.waitForTimeout(150); if (k === 'cd-form') await btn(q, 'guess'); await details(q); await q.waitForTimeout(150); assert.deepEqual(await over(q), [], k); assert.notEqual(await q.evaluate(() => getComputedStyle(document.querySelector('.sig-dock')).backgroundColor), 'rgb(255, 255, 255)', k + ' sombre'); }
                await q.selectOption('.sig-dock [name="lay"]', 'parc'); await q.uncheck('.sig-dock [name="s_on"]'); await q.selectOption('.sig-dock [name="shape"]', '0'); const F0 = await feats(q, 'parc'); await q.evaluate(() => { document.querySelectorAll('.sig-dock details').forEach(d => { d.open = false; }); document.querySelector('.sig-dock [data-sig-grip]').click(); }); await q.waitForTimeout(400);
                const cdp = await c.newCDPSession(q), touch = async (a, b) => { const [x, y] = await at(q, ...a), [u, v] = await at(q, ...b), s = (type, X, Y) => cdp.send('Input.dispatchTouchEvent', {type, touchPoints: type === 'touchEnd' ? [] : [{x: X, y: Y}]}); await s('touchStart', x, y); for (let i = 1; i <= 6; i++) await s('touchMove', x + (u - x) * i / 6, y + (v - y) * i / 6); await s('touchEnd'); };
                cur0.pt = await at(q, 1.28, 45.86); await touch([1.28, 45.86], [1.3, 45.875]); const F = await feats(q, 'parc'); assert.notDeepEqual(F, F0, `glissé au doigt (${cur0.pt.map(Math.round)})`); assert.ok(has(F[0], 1.3, 45.875, .004) && has(F[1], 1.3, 45.875, .004)); await undo(q);
                await q.evaluate(() => { const T = window.LCNDA_EXT.carteLibre.current(); window.LCNDA_EXT.carteDessin.state(T).setMode('add'); }); for (const a of [[1.2, 45.88], [1.24, 45.88], [1.24, 45.9]]) { const [x, y] = await at(q, ...a); await q.touchscreen.tap(x, y); } await q.focus('.cl-tool [data-cl-map]'); await q.keyboard.press('Enter'); const N = await feats(q, 'parc'); assert.equal(N.length, 3, 'forme posée au doigt'); assert.ok(has(N[2], 1.24, 45.9, .004));
            } finally { await c.close(); } });
        await t('🖥 aucune erreur JavaScript, aucune fenêtre du navigateur, politique de sécurité respectée', () => assert.deepEqual(errors, []));
    } finally { await browser.close(); proc.kill(); }
};
