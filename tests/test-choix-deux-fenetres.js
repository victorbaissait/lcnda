'use strict';
/** Choix 16 : le même projet ouvert dans deux fenêtres. Serveur (chaque sorte de projet : version lue, refus, « Remplacer » garde l'autre),
 *  puis deux pages côte à côte : maison (les trois choix), diagramme et film (enregistrement automatique), une seule fenêtre sans question.
 *  node tests/test-choix-deux-fenetres.js [--serveur] */
const assert = require('node:assert/strict');
const R = require('./robot-maladroit.js');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let failed = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', String(e && e.message || e).slice(0, 300)); } };

(async () => {
    const B = await R.start({base: 'famille', w: 1280, h: 850});
    const call = (action, body, page = B.page) => page.evaluate(async ([a, b]) => { try { const r = await window.LCNDA_APP.api(a, {}, {method: 'POST', body: b}); return {ok: true, r: r.result || r}; }
        catch (e) { return {ok: false, stale: !!e.stale, at: e.at || '', message: e.message}; } }, [action, body]);
    const get = (action, q, page = B.page) => B.api(action, q, page);
    try {
        const sortes = [
            ['maison', 'save_house', x => ({name: x, house: {floors: [], note: x}}), r => r.id, async id => (await get('house', {id})), async () => (await get('houses')).houses || (await get('houses')).items],
            ['film', 'save_anim_project', x => ({title: x, data: {scenes: [], note: x}}), r => r.id, async id => (await get('anim_project', {id})).project],
            ['montage', 'save_montage_project', x => ({name: x, project: {sources: [], v1: [], tracks: [], note: x}}), r => r.id, async id => (await get('montage_project', {id}))],
            ['dessin', 'save_vector_doc', x => ({name: x, doc: {w: 100, h: 100, note: x}}), r => r.id, async id => (await get('vector_doc', {id}))],
            ['diagramme', 'save_diagram', x => ({name: x, kind: 'columns', spec: {note: x}}), r => r.id, async id => (await get('diagrams')).diagrams.find(d => d.id === id)],
            ['diaporama', 'save_slideshow', x => ({name: x, show: {slides: [{type: 'title', title: x}]}}), r => r.id, async id => (await get('slideshow', {id}))],
            ['fiche / récit', 'save_topic_sheet', x => ({title: x, blocks: [{id: 'b1', type: 'text', text: x, width: '12'}]}), r => r.id, async id => (await get('topic_sheet', {id}))],
            ['livret de famille', 'save_booklet', x => ({data: {title: x}}), r => r.id, async id => (await get('booklet', {id}))],
            ['scan', 'scan_tool_write', x => ({op: 'save', kind: 'scan', name: x, doc: {pages: [], note: x}}), r => r.id, async id => (await get('scan_tool_project', {id})).project],
            ['collage', 'tool_doc_write', x => ({op: 'save', kind: 'collage', name: x, data: {note: x}}), r => r.id, async id => (await get('tool_doc', {id})).doc],
            ['mise en page', 'save_layout_doc', x => ({name: x, doc: {page: {w: 210, h: 297}, pages: [{id: 'p1', master: 'A', items: []}], note: x}}), r => r.id, async id => (await get('layout_doc', {id}))],
            ['tableau d’enquête', 'save_board', x => ({title: x, data: {items: [{id: 'n1', type: 'note', text: x, x: 0, y: 0, w: 160, h: 100}]}}), r => r.id, null],
            ['classeur', 'save_workbook', x => ({name: x, kind: 'workbook', data: {sheets: [{name: x, cells: {}}]}}), r => r.id, async id => (await get('workbook', {id}))],
        ];
        for (const [label, action, body, idOf, read] of sortes) await t(`serveur, ${label} : la deuxième fenêtre ne peut plus écraser sans le dire`, async () => {
            const a = await call(action, {id: 0, ...body('Départ')}); assert.ok(a.ok, a.message); const id = idOf(a.r);
            const lu = a.r.rev || (read && (await read(id)).rev); assert.ok(lu, 'la version lue est donnée');
            const un = await call(action, {id, ...body('Fenêtre un'), base_rev: lu}); assert.ok(un.ok, un.message); assert.ok(un.r.rev && un.r.rev !== lu);
            const bis = await call(action, {id, ...body('Fenêtre un bis'), base_rev: un.r.rev}); assert.ok(bis.ok, 'deux enregistrements qui se suivent : aucune question (' + bis.message + ')');
            const deux = await call(action, {id, ...body('Fenêtre deux'), base_rev: lu});
            assert.equal(deux.ok, false, 'refusé'); assert.ok(deux.stale, deux.message); assert.match(deux.at, /^\d{4}-\d\d-\d\d \d\d:\d\d/, 'avec l’heure');
            if (read) assert.match(JSON.stringify(await read(id)), /Fenêtre un bis/, 'rien n’est écrit');
            const force = await call(action, {id, ...body('Fenêtre deux'), base_rev: lu, force: 1}); assert.ok(force.ok, force.message);
            if (label !== 'livret de famille') assert.match(String(force.r.kept || ''), /version remplacée/, 'l’écrasé est gardé à part');
            if (read) assert.match(JSON.stringify(await read(id)), /Fenêtre deux/);
            const n = await B.sql(`SELECT count(*) AS n FROM ${({save_house: 'houses', save_anim_project: 'anim_projects', save_montage_project: 'montage_projects', save_vector_doc: 'vector_docs', save_diagram: 'diagrams', save_slideshow: 'slideshows', save_topic_sheet: 'topic_sheets', save_booklet: 'family_booklets', scan_tool_write: 'scan_tool_projects', tool_doc_write: 'tool_docs', save_layout_doc: 'layout_documents', save_board: 'boards', save_workbook: 'workbooks'})[action]}`);
            assert.ok(Number(Object.values(n[0] ?? n)[0]) >= 2, 'deux projets : le nouveau et l’ancien gardé');
        });
        await t('serveur : un envoi sans version lue marche comme avant ; renommer depuis la liste dit « avant → après »', async () => {
            const a = await call('save_house', {id: 0, name: 'Le Mas', house: {floors: []}}); const id = a.r.id;
            assert.ok((await call('save_house', {id, name: 'Le Mas', house: {floors: [], n: 1}})).ok);
            const lu = (await get('house', {id})).rev, ren = await call('rename_house', {id, name: 'La Vergne'}); assert.ok(ren.ok, ren.message);
            assert.equal(ren.r.rev_avant, lu); assert.ok(ren.r.rev && ren.r.rev !== lu);
        });
        await t('serveur, site web : refusé avec l’heure ; « Remplacer » garde l’autre version dans la liste', async () => {
            const site = x => ({pages: [{id: 'p1', name: x, html: '<p>' + x + '</p>'}]});
            const a = await call('save_website', {id: 0, name: 'Site de Montval', data: site('Départ'), rev: ''}); assert.ok(a.ok, a.message); const id = a.r.id;
            assert.ok((await call('save_website', {id, name: 'Site de Montval', data: site('Un'), rev: a.r.rev})).ok);
            const deux = await call('save_website', {id, name: 'Site de Montval', data: site('Deux'), rev: a.r.rev});
            assert.equal(deux.ok, false); assert.ok(deux.stale, deux.message); assert.match(deux.at, /^\d{4}-\d\d-\d\d/);
            const force = await call('save_website', {id, name: 'Site de Montval', data: site('Deux'), rev: a.r.rev, force: true});
            assert.ok(force.ok, force.message); assert.match(String(force.r.kept || ''), /version remplacée/);
        });
        await t('serveur, projet son : la version gardée garde son son, même quand l’autre projet est réenregistré puis supprimé', async () => {
            const envoie = (o, ton) => B.page.evaluate(async ([o, ton]) => { // un petit son différent à chaque fois (WAV de 0,1 s)
                const n = 800, b = new DataView(new ArrayBuffer(44 + n * 2)), w = (at, s) => [...s].forEach((c, i) => b.setUint8(at + i, c.charCodeAt(0)));
                w(0, 'RIFF'); b.setUint32(4, 36 + n * 2, true); w(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, 8000, true); b.setUint32(28, 16000, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); w(36, 'data'); b.setUint32(40, n * 2, true);
                for (let i = 0; i < n; i++) b.setInt16(44 + i * 2, Math.sin(i / ton) * 9000, true);
                const f = new FormData(); Object.entries({csrf: window.LCNDA_APP.state.csrf, name: 'Voix du Mas', duration: 0.1, ...o}).forEach(([k, v]) => f.append(k, v)); f.append('file', new Blob([b.buffer], {type: 'audio/wav'}), 'son.wav');
                const r = await fetch('api.php?action=save_audio_project', {method: 'POST', body: f, headers: {'X-CSRF-Token': window.LCNDA_APP.state.csrf}}); const j = await r.json(); return {status: r.status, ...(j.result || {}), error: j.error || ''}; }, [o, ton]);
            const la = f => B.page.evaluate(async f => (await fetch('media/' + f, {cache: 'no-store'})).status === 200, f); // le fichier de travail est-il encore là ?
            const a = await envoie({id: 0}, 5); assert.equal(a.status, 200, a.error); assert.ok(await la(a.work_file), 'le premier son');
            const b = await envoie({id: a.id, base_rev: a.rev}, 9); assert.equal(b.status, 200, b.error); assert.ok(!await la(a.work_file), 'un enregistrement ordinaire remplace le son');
            assert.equal((await envoie({id: a.id, base_rev: a.rev}, 13)).status, 409, 'l’autre fenêtre est prévenue');
            const c = await envoie({id: a.id, base_rev: a.rev, force: 1}, 13); assert.equal(c.status, 200, c.error); assert.match(c.kept, /version remplacée/);
            assert.ok(await la(b.work_file), 'le son de la version gardée est toujours là'); assert.ok(await la(c.work_file));
            const garde = (await get('audio_projects', {})).projects.find(p => /version remplacée/.test(p.name)); assert.ok(garde, 'dans la liste'); assert.equal((await get('audio_project', {id: garde.id})).work_file, b.work_file);
            await B.post('delete_audio_project', {id: a.id}); // l’autre projet s’en va : le son gardé reste
            assert.ok(!(await get('audio_projects', {})).projects.some(p => p.id === a.id), 'supprimé'); assert.ok(await la(b.work_file), 'le son de la version gardée reste après la suppression de l’autre');
        });
        if (process.argv.includes('--serveur')) return;

        /* ── deux fenêtres ── */
        const P2 = await B.openPage(''); B.page.setDefaultTimeout(30000); P2.setDefaultTimeout(30000);
        const dlgText = page => page.evaluate(() => document.querySelector('dialog.lc-conflict-dialog')?.textContent || '');
        const asked = page => page.waitForSelector('dialog.lc-conflict-dialog[open]', {timeout: 20000});
        const none = async page => { await sleep(700); assert.equal(await dlgText(page), '', 'aucune question'); };
        const pick = async (page, v) => { await page.click(`dialog.lc-conflict-dialog button[data-cf="${v}"]`); await sleep(1500); };
        const maison = await call('save_house', {id: 0, name: 'Maison de Montval', house: {floors: []}}), hid = maison.r.id;
        const fermer = page => page.evaluate(() => document.querySelectorAll('dialog').forEach(d => { if (d.open) d.close(); d.remove(); }));
        const ouvrir = async page => { await fermer(page); await page.evaluate(i => window.LCNDA_EXT.openHouse({id: i}), hid); await page.waitForSelector('[data-hs-name]', {timeout: 30000}); await sleep(600); };
        const enregistrer = async (page, name) => { await page.fill('[data-hs-name]', name); await page.click('[data-hs-name]'); await page.keyboard.press('Control+s'); };
        const noms = async () => ((await B.sql('SELECT name FROM houses ORDER BY id'))).map(r => r.name || r[0]);

        await t('une seule fenêtre : trois enregistrements de suite, puis après rechargement : jamais de question', async () => {
            await ouvrir(B.page); for (const n of ['Montval A', 'Montval B', 'Montval C']) { await enregistrer(B.page, n); await sleep(500); }
            await none(B.page); assert.ok((await noms()).includes('Montval C'));
            await B.page.reload(); await B.page.waitForFunction(() => window.LCNDA_APP?.versionLue && window.LCNDA_EXT?.openHouse, null, {timeout: 90000}); await sleep(1500);
            await ouvrir(B.page); await enregistrer(B.page, 'Montval D'); await none(B.page);
        });
        await t('deux fenêtres, « Garder les deux » : la question avec l’heure, deux maisons, rien d’écrasé', async () => {
            await ouvrir(B.page); await ouvrir(P2);
            await enregistrer(B.page, 'Vue de la fenêtre un'); await sleep(800); await enregistrer(P2, 'Vue de la fenêtre deux'); await asked(P2);
            assert.match(await dlgText(P2), /enregistré dans une autre fenêtre à \d{1,2} h \d\d\./);
            assert.match(await dlgText(P2), /Garder les deux \(enregistrer une copie\).*Remplacer par ce que je vois ici.*Prendre l’autre version/s);
            assert.ok(!(await noms()).includes('Vue de la fenêtre deux'), 'rien n’est écrit tant qu’on n’a pas choisi');
            await pick(P2, 'copy'); const n = await noms();
            assert.ok(n.includes('Vue de la fenêtre un') && n.includes('Vue de la fenêtre deux (copie)'), n.join(' / '));
            await enregistrer(P2, 'La copie continue'); await none(P2); assert.ok((await noms()).includes('La copie continue'));
        });
        await t('deux fenêtres, « Remplacer par ce que je vois ici » : l’autre version reste dans la liste', async () => {
            await ouvrir(B.page); await ouvrir(P2);
            await enregistrer(B.page, 'Autre version'); await sleep(800); await enregistrer(P2, 'Ce que je vois'); await asked(P2); await pick(P2, 'overwrite');
            const n = await noms(); assert.ok(n.includes('Ce que je vois') && n.includes('Autre version (version remplacée)'), n.join(' / '));
        });
        await t('deux fenêtres, « Prendre l’autre version » : elle s’affiche, la mienne reste dans la liste', async () => {
            await ouvrir(B.page); await ouvrir(P2);
            await enregistrer(B.page, 'Celle à prendre'); await sleep(800); await enregistrer(P2, 'Mon travail'); await asked(P2); await pick(P2, 'reload');
            await P2.waitForFunction(() => document.querySelector('[data-hs-name]')?.value === 'Celle à prendre', null, {timeout: 20000});
            const n = await noms(); assert.ok(n.includes('Celle à prendre') && n.includes('Mon travail (ma version)'), n.join(' / '));
        });

        /* ── enregistrement automatique : le film ── */
        await t('film (enregistrement tout seul) : une seule question ; fermée sans choisir, elle ne revient pas et rien ne tourne en boucle', async () => {
            const f = await call('save_anim_project', {id: 0, title: 'Film Durand', data: {scenes: [{type: 'title', title: 'a', dur: 3}]}}), fid = f.r.id;
            const film = async page => { await fermer(page); await page.evaluate(i => { window.LCNDA_EXT.openAnimStudio({id: i}); }, fid); await page.waitForSelector('[data-an-name]', {timeout: 30000}); await sleep(1500); };
            await film(B.page); await film(P2);
            const type = async (page, v) => { await page.fill('[data-an-name]', v); await page.evaluate(() => document.querySelector('[data-an-name]').dispatchEvent(new Event('change', {bubbles: true}))); };
            await type(B.page, 'Film un'); await sleep(3000);
            let posts = 0; const h = q => { if (/action=save_anim_project/.test(q.url())) posts++; }; P2.on('request', h);
            await type(P2, 'Film deux'); await asked(P2); await P2.click('dialog.lc-conflict-dialog [data-cf=""]'); await sleep(500);
            await type(P2, 'Film deux, suite'); await sleep(4000);
            assert.equal(await dlgText(P2), '', 'pas de harcèlement'); assert.equal(posts, 1, 'un seul envoi : ' + posts);
            assert.equal((await get('anim_project', {id: fid})).project.title, 'Film un'); P2.off('request', h);
        });
        await t('diagramme (onglet, enregistrement tout seul) : la question dans la deuxième fenêtre, « Garder les deux »', async () => {
            const d = await call('save_diagram', {id: 0, name: 'Diagramme Lacombe', kind: 'columns', spec: {o: {title: 'x'}, cats: ['a'], series: [{name: 's', values: [1]}]}}), did = d.r.id;
            for (const page of [B.page, P2]) { await fermer(page); await page.evaluate(i => window.LCNDA_EXT.diagrammesOnglet.open(i), did); await page.waitForSelector('[data-dg-name]', {timeout: 30000}); await sleep(800); }
            const type = async (page, v) => { await page.fill('[data-dg-name]', v); await sleep(2500); };
            await type(B.page, 'Diagramme un'); await none(B.page);
            await type(B.page, 'Diagramme un bis'); await none(B.page);
            await page2Type();
            async function page2Type() { await P2.fill('[data-dg-name]', 'Diagramme deux'); await asked(P2); }
            await pick(P2, 'copy');
            const n = (await get('diagrams')).diagrams.map(x => x.name);
            assert.ok(n.includes('Diagramme un bis') && n.includes('Diagramme deux (copie)'), n.join(' / '));
        });
    } finally { await B.stop(); console.log(`${count} ✓, ${failed} ✗`); process.exitCode = failed ? 1 : 0; }
})();
