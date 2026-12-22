#!/usr/bin/env node
/* 📚 Atelier de recherche, la suite (maquette docs/design/atelier-recherche-suite.html) — les 20 idées :
 *   heritage-research-plus.js (l'écran), app-research-plus-core.js (le calcul), lib/atelier_plus.php (le serveur).
 *  0. le calcul seul (Node) : ISO 690, Chicago (note et bibliographie), APA ; bibliographie collée ; doublons ; PDF ↔ référence ; rétroplanning ;
 *  1-3. 📄 lire un PDF (reprend à la dernière page), 🖍 ❝ citation et 📝 note depuis une sélection, 🔍 texte des PDF (dans la recherche aussi) ;
 *  4. 📎 rattacher en lot (proposé, validé, ↶) ; 5. 🔎 DOI (réponse de Crossref simulée : aucun appel réel) ; 6. 📋 bibliographie collée (aperçu, ↶) ;
 *  7. 👯 fusion (tout est gardé, ↶ défait tout) ; 8. 💡 voisines ; 9. 🎨 style APA ; 10. ✍️ ❝ Citer une référence de l’Atelier + bibliographie ;
 *  11. 🔗 source de la généalogie (« citée dans 1 fiche », la version à garder, ↶) ; 12. 📑 fiche de lecture ; 13-14. 🏷 renommer, emoji, touche, ↶ ;
 *  15. 🕸 carte des liens ; 16. 🏛 visite aux archives (coché, gardé) ; 17. 📅 rétroplanning ; 18. 📊 lectures ; 19. 🧑‍🏫 copie hors ligne + remarques ;
 *  20. 📤 Zotero : éteint au départ, la clé d’écriture à part ; mode consultation : lecture seule ; 390 px sombre ; aucune erreur.
 * Base : tests/prendre-depuis-seed.js.   node tests/test-atelier-recherche-suite.js */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const {spawnSync} = require('child_process');
const {start, sleep} = require('./prendre-depuis-seed.js');
const X = require('../assets/js/app-research-plus-core.js');
let fails = 0, passes = 0;
const t = async (name, fn) => { try { await fn(); passes++; console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };

/** un vrai petit PDF, une ligne de texte par page (Helvetica) */
function makePdf(pages) {
    const objs = [], kids = [];
    objs[1] = '<< /Type /Catalog /Pages 2 0 R >>';
    objs[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>';
    pages.forEach((txt, k) => {
        const pg = 4 + 2 * k, ct = pg + 1, stream = `BT /F1 20 Tf 60 760 Td (${txt}) Tj ET`;
        objs[pg] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${ct} 0 R >>`;
        objs[ct] = `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`;
        kids.push(`${pg} 0 R`);
    });
    objs[2] = `<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${pages.length} >>`;
    let out = '%PDF-1.4\n'; const off = [];
    for (let i = 1; i < objs.length; i++) { off[i] = out.length; out += `${i} 0 obj\n${objs[i]}\nendobj\n`; }
    const x = out.length;
    out += `xref\n0 ${objs.length}\n0000000000 65535 f \n${off.slice(1).map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${objs.length} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF\n`;
    return Buffer.from(out, 'latin1');
}

(async () => {
    /* ═════════ 0. le calcul seul ═════════ */
    const ref = {id: 1, title: 'Les montreurs de vues d’optique', data: {kind: 'livre', creators: [{last: 'Mazaud', first: 'Jean', role: 'auteur'}], year: '1998', place: 'Paris', publisher: 'Belin', pages: '320'}};
    const art = {id: 2, title: 'Colporteurs du Briançonnais', data: {kind: 'article', creators: [{last: 'Lacombe', first: 'Marie', role: 'auteur'}, {last: 'Durand', first: 'Paul', role: 'auteur'}], year: '2004', container: 'Revue d’histoire', volume: '12', issue: '3', pages: '125-148', doi: '10.3406/rhmc.2004.1916'}};
    await t('🎨 calcul : ISO 690, Chicago (bibliographie et note), APA', () => {
        assert.strictEqual(X.formatRef('iso690', ref, false), 'MAZAUD, Jean. Les montreurs de vues d’optique. Paris : Belin, 1998. 320 p.');
        assert.strictEqual(X.formatRef('chicago', art, false), 'Lacombe, Marie, and Paul Durand. “Colporteurs du Briançonnais.” Revue d’histoire 12, no. 3 (2004): 125-148. https://doi.org/10.3406/rhmc.2004.1916.');
        assert.strictEqual(X.formatRef('chicago', ref, false, {note: true, page: '12'}), 'Jean Mazaud, Les montreurs de vues d’optique (Paris: Belin, 1998), 12.');
        assert.strictEqual(X.formatRef('apa', art, false), 'Lacombe, M., & Durand, P. (2004). Colporteurs du Briançonnais. Revue d’histoire, 12(3), 125-148. https://doi.org/10.3406/rhmc.2004.1916');
        assert.strictEqual(X.formatRef('apa', ref, true), 'Mazaud, J. (1998). <i>Les montreurs de vues d’optique</i>. Belin.');
        assert.strictEqual(X.formatRef('fr', ref, true), null, '« à la française » : celui de l’app');
    });
    await t('📋 👯 📎 📅 calcul : bibliographie collée, doublons, fichiers, rétroplanning', () => {
        const r = X.parseBiblio('1. MAZAUD Jean, Les montreurs de vues d’optique, Paris, Belin, 1998, 320 p.\nLacombe, M., & Durand, P. (2004). Colporteurs du Briançonnais. Revue d’histoire, 12(3), 125-148. https://doi.org/10.3406/rhmc.2004.1916\nDURAND Paul, « Les foires de Beaucaire », Annales du Midi, vol. 80, n° 2, 1968, p. 33-58.');
        assert.deepStrictEqual(r.refs.map(x => [x.title, x.data.kind, x.data.year, x.data.creators[0].last]), [['Les montreurs de vues d’optique', 'livre', '1998', 'Mazaud'], ['Colporteurs du Briançonnais', 'article', '2004', 'Lacombe'], ['Les foires de Beaucaire', 'article', '1968', 'Durand']]);
        assert.strictEqual(r.refs[1].data.doi, '10.3406/rhmc.2004.1916');
        assert.strictEqual(X.parseBiblio('TY  - BOOK\nTI  - Valombre\nAU  - VALOMBRE, Claire\nPY  - 2011\nER  - \n').refs[0].data.creators[0].first, 'Claire');
        assert.deepStrictEqual(X.duplicates([ref, {...ref, id: 3, title: 'Les montreurs de vues d’optique.'}, art]), [{a: 1, b: 3, why: 'title'}]);
        assert.deepStrictEqual(X.duplicates([ref, {...ref, id: 3}], [[3, 1]]), [], 'une paire mise de côté ne revient pas');
        assert.deepStrictEqual(X.matchFiles(['Mazaud 1998 montreurs optique.pdf', 'facture.pdf'], [ref, art]).map(m => m.id), [1, 0]);
        const plan = X.retroplan('2027-06-30', [['A', 10], ['B', 5]]);
        assert.deepStrictEqual(plan.map(s => [s.start, s.due]), [['2027-06-15', '2027-06-25'], ['2027-06-25', '2027-06-30']]);
        assert.deepStrictEqual(X.neighbours({id: 9, title: 'x', data: {creators: [{last: 'Mazaud'}]}}, [ref, art]).map(n => n.id), [1]);
    });
    await t('🧑‍🏫 calcul : la copie hors ligne a sa règle de sécurité et ne charge rien d’ailleurs', () => {
        const h = X.reviewerHtml({project: 4, projectTitle: 'P', drafts: [{id: 7, title: 'Ch. 1', text: 'Un.\n\nDeux <b>.'}], T: {title: 'Relecture', comment: 'c', name: 'n', save: 's', how: 'h'}});
        assert.match(h, /Content-Security-Policy" content="default-src 'none';/);
        assert.doesNotMatch(h, /\s(src|href)=["']?https?:/i);
        assert.strictEqual((h.match(/<textarea/g) || []).length, 2); assert.match(h, /Deux &lt;b&gt;\./);
        assert.deepStrictEqual(X.readReview('{"format":"lcnda-atelier-relecture","comments":[]}').comments, []); assert.strictEqual(X.readReview('{"format":"x"}'), null);
    });

    const B = await start();
    const p = B.page;
    const post = (x, body) => p.evaluate(([y, b]) => window.LCNDA_APP.api(y, {}, {method: 'POST', body: b}).then(r => r?.result ?? r), [x, body]);
    const rawPost = (x, body) => p.evaluate(async ([y, b]) => { const r = await fetch('api.php?action=' + y, {method: 'POST', headers: {'Content-Type': 'application/json', 'X-CSRF-Token': window.LCNDA_APP.state.csrf}, body: JSON.stringify({...b, csrf: window.LCNDA_APP.state.csrf})}); return {status: r.status, body: await r.json().catch(() => ({}))}; }, [x, body]);
    const items = async pid => (await B.api('atelier_project', {id: pid})).items;
    const php = code => { const r = spawnSync('php', ['-r', code], {cwd: path.join(__dirname, '..'), env: {...process.env, GENEALOGY_DATA_DIR: B.tmp, GENEALOGY_MEDIA_DIR: path.join(B.tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1'}, encoding: 'utf8'}); if (r.status) throw new Error(r.stderr || r.stdout); return r.stdout; };
    const undo = async () => { await p.getByText('↶ Annuler').last().click(); };
    const closeAll = () => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
    const tool = async k => { await closeAll(); await p.evaluate(() => document.querySelectorAll('.h-atp-menu').forEach(m => { m.hidden = true; })); await p.click('[data-atp-tools]'); await p.click(`.h-atp-menu [data-atp="${k}"]`); };
    let pid = 0, R = {};
    const open = async (sel = [], node = 'all', q = '') => { await B.go('enquetes', {enquetesTab: 'atelier', currentInvestigationId: 0, atelier: {project: pid, node, sel, tags: [], q, type: ''}}); await p.waitForSelector('.h-at-open [data-atp-tools]', {timeout: 20000}); await sleep(300); };
    const ref2 = (title, data, tags = []) => post('save_atelier_item', {project_id: pid, type: 'reference', title, data, tags}).then(r => Number(r.id));
    try {
        await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.atelierCore && window.LCNDA_ATELIER_SUITE, null, {timeout: 60000});
        pid = Number((await post('save_atelier_project', {title: 'Les colporteurs du Briançonnais', kind: 'livre'})).id);
        R.maz = await ref2('Les montreurs de vues d’optique', {kind: 'livre', creators: [{last: 'Mazaud', first: 'Jean', role: 'auteur'}], year: '1998', place: 'Paris', publisher: 'Belin', archive: 'Archives départementales de la Corrèze', call_number: '3 E 12/4', notes: 'Chercher le registre des passeports.\nSuite.', read: 'lu'}, ['optique']);
        R.maz2 = await ref2('Les routes des montreurs', {kind: 'article', creators: [{last: 'Mazaud', first: 'Jean', role: 'auteur'}], year: '2003', container: 'Lemouzi', archive: 'Archives départementales de la Corrèze', call_number: '3 E 12/9'}, ['optique']);
        R.lac = await ref2('Colporteurs du Briançonnais', {kind: 'article', creators: [{last: 'Lacombe', first: 'Marie', role: 'auteur'}], year: '2004', container: 'Revue d’histoire', doi: '10.3406/rhmc.2004.1916', read: 'a_lire'});
        R.lacB = await ref2('Colporteurs du Briançonnais (tiré à part)', {kind: 'article', creators: [{last: 'Lacombe', first: 'Marie', role: 'auteur'}], year: '2004', doi: 'https://doi.org/10.3406/RHMC.2004.1916', notes: 'Exemplaire annoté.'}, ['tiré à part']);
        R.quoteB = Number((await post('save_atelier_item', {project_id: pid, type: 'quote', title: '', data: {text: 'Les colporteurs passaient le col en mai.', source_id: R.lacB, page: 'p. 3'}})).id);

        /* ═════════ 1-3. lire, surligner, chercher dans les PDF ═════════ */
        await t('📄 1. lire un PDF dans l’Atelier, il reprend à la dernière page lue', async () => {
            const b64 = makePdf(['Le colporteur MAZAUD part de Treignac', 'Les montreurs VALOMBRE et le passeport']).toString('base64');
            const mid = await p.evaluate(async ([b, id]) => { const bin = Uint8Array.from(atob(b), c => c.charCodeAt(0)); const r = await window.LCNDA_EXT.saveFileToMedia(new Blob([bin], {type: 'application/pdf'}), {mode: 'new', name: 'mazaud-1998.pdf', title: 'mazaud-1998'});
                await window.LCNDA_APP.api('link_collection_media', {}, {method: 'POST', body: {collection_type: 'atelier_item', collection_id: id, media_id: Number(r.media_id || r.id), role: ''}}); return Number(r.media_id || r.id); }, [b64, R.maz]);
            R.mid = mid;
            await open([R.maz]);
            await p.click(`[data-atp="read"][data-media="${mid}"]`);
            await p.waitForFunction(() => /page 1 sur 2/.test(document.querySelector('dialog[open] [data-r-at]')?.textContent || ''), null, {timeout: 20000});
            await p.click('dialog[open] [data-r="next"]');
            await p.waitForFunction(() => /page 2 sur 2/.test(document.querySelector('dialog[open] [data-r-at]')?.textContent || ''));
            await p.waitForFunction(() => [...document.querySelectorAll('dialog[open] .textLayer span')].some(s => /VALOMBRE/.test(s.textContent)), null, {timeout: 10000});
            await closeAll(); await open([R.maz]);
            await p.click(`[data-atp="read"][data-media="${mid}"]`);
            await p.waitForFunction(() => /page 2 sur 2/.test(document.querySelector('dialog[open] [data-r-at]')?.textContent || ''), null, {timeout: 20000});
        });
        await t('🖍 2. une sélection dans le PDF → ❝ citation liée à la référence, avec la page ; 📝 note', async () => {
            await p.waitForFunction(() => [...document.querySelectorAll('dialog[open] .textLayer span')].some(s => /passeport/.test(s.textContent)), null, {timeout: 10000});
            await p.evaluate(() => { const s = [...document.querySelectorAll('dialog[open] .textLayer span')].find(x => /passeport/.test(x.textContent)); const r = document.createRange(); r.selectNodeContents(s); getSelection().removeAllRanges(); getSelection().addRange(r); });
            await p.waitForFunction(() => !document.querySelector('dialog[open] [data-r="quote"]').disabled);
            await p.click('dialog[open] [data-r="quote"]'); await sleep(600);
            let q = (await items(pid)).find(i => i.type === 'quote' && /passeport/.test(i.data.text));
            assert.ok(q, 'citation créée'); assert.strictEqual(Number(q.data.source_id), R.maz); assert.strictEqual(q.data.page, 'p. 2');
            await p.evaluate(() => { const s = [...document.querySelectorAll('dialog[open] .textLayer span')].find(x => /VALOMBRE/.test(x.textContent)); const r = document.createRange(); r.selectNodeContents(s); getSelection().removeAllRanges(); getSelection().addRange(r); });
            await p.waitForFunction(() => !document.querySelector('dialog[open] [data-r="note"]').disabled);
            await p.click('dialog[open] [data-r="note"]'); await sleep(600);
            const n = (await items(pid)).find(i => i.type === 'note' && /VALOMBRE/.test(i.data.text));
            assert.ok(n && n.data.related.map(Number).includes(R.maz) && /^p\. 2/.test(n.data.text), JSON.stringify(n));
        });
        await t('🔍 3. le texte des PDF est gardé ici et trouvé (dialogue et recherche de la liste)', async () => {
            await closeAll();
            const r = await B.api('atelier_suite', {op: 'pdf_search', project_id: pid, q: 'passeport'});
            assert.deepStrictEqual(r.hits.map(h => [h.item_id, h.page]), [[R.maz, 2]]);
            await open([]); await tool('pdfsearch');
            await p.fill('dialog[open] [data-atp-pq]', 'treignac');
            await p.waitForSelector('dialog[open] .h-atp-hit'); assert.match(await p.textContent('dialog[open] .h-atp-hit'), /montreurs de vues[\s\S]*p\. 1/);
            await closeAll(); await open([], 'all', 'valombre');
            await p.waitForFunction(id => document.querySelector(`tr[data-at-item="${id}"]`), R.maz, {timeout: 5000});
        });

        /* ═════════ 4. rattacher en lot ═════════ */
        await t('📎 4. rattacher des PDF en lot : la référence est proposée, on valide, ↶ Annuler', async () => {
            await open([]);
            const [fc] = await Promise.all([p.waitForEvent('filechooser'), tool('attach')]);
            await fc.setFiles([{name: 'Lacombe 2004 colporteurs briançonnais.pdf', mimeType: 'application/pdf', buffer: makePdf(['Lacombe'])}, {name: 'facture-garage.pdf', mimeType: 'application/pdf', buffer: makePdf(['x'])}]);
            await p.waitForSelector('dialog[open] [data-atp-f]');
            assert.deepStrictEqual(await p.$$eval('dialog[open] [data-atp-f]', a => a.map(s => Number(s.value))), [R.lac, 0]);
            await p.click('dialog[open] [type=submit]'); await sleep(1200);
            assert.strictEqual((await items(pid)).find(i => Number(i.id) === R.lac).media.length, 1);
            await undo();
            await sleep(1200);
            assert.strictEqual((await items(pid)).find(i => Number(i.id) === R.lac).media.length, 0);
        });

        /* ═════════ 5. DOI (Crossref simulé) ═════════ */
        await t('🔎 5. compléter par DOI : seuls les champs vides, la source ↗ (réponse simulée, aucun appel réel)', async () => {
            await B.ctx.route('**/api.php?action=atelier_suite_write*', async route => {
                const b = JSON.parse(route.request().postData() || '{}');
                if (b.op !== 'lookup') return route.continue();
                assert.strictEqual(b.id, '10.1000/xyz123');
                return route.fulfill({status: 200, contentType: 'application/json', body: JSON.stringify({ref: {title: 'Titre venu de Crossref', kind: 'article', container: 'Annales du Midi', year: '1968', volume: '80', creators: [{last: 'Durand', first: 'Paul', role: 'auteur'}]}, source: {name: 'Crossref', url: 'https://api.crossref.org/works/10.1000%2Fxyz123', licence: 'CC0'}})});
            });
            await open([]);
            await p.click('[data-at-addmenu]'); await p.click('[data-at-add="reference"]');
            await p.fill('dialog[open] [name="title"]', 'Mon titre à moi'); await p.fill('dialog[open] [name="doi"]', '10.1000/xyz123');
            await p.click('dialog[open] [data-atp-look]');
            await p.waitForFunction(() => /Crossref ↗/.test(document.querySelector('dialog[open] [data-atp-lsrc]')?.textContent || ''));
            assert.strictEqual(await p.inputValue('dialog[open] [name="title"]'), 'Mon titre à moi', 'un champ rempli n’est pas touché');
            assert.strictEqual(await p.inputValue('dialog[open] [name="container"]'), 'Annales du Midi');
            assert.strictEqual(await p.inputValue('dialog[open] .h-at-creator [data-c=last]'), 'Durand');
            assert.match(await p.getAttribute('dialog[open] [data-atp-lsrc] a', 'href'), /^https:\/\/api\.crossref\.org/);
            await closeAll(); await B.ctx.unroute('**/api.php?action=atelier_suite_write*');
        });

        /* ═════════ 6. coller une bibliographie ═════════ */
        await t('📋 6. coller une bibliographie : aperçu, on décoche, ajout, ↶ Annuler', async () => {
            const before = (await items(pid)).length;
            await open([]); await tool('paste');
            await p.fill('dialog[open] [data-atp-bib]', 'DURAND Paul, « Les foires de Beaucaire », Annales du Midi, vol. 80, n° 2, 1968, p. 33-58.\nVALOMBRE Claire, Les routes du sel, Lyon, PUL, 2011.\nLACOMBE Marie, Petit carnet, Tulle, Orfeuil, 1990.');
            await p.waitForFunction(() => document.querySelectorAll('dialog[open] [data-atp-bk]').length === 3);
            await p.uncheck('dialog[open] [data-atp-bk="2"]');
            await p.click('dialog[open] [type=submit]'); await sleep(800);
            const now = await items(pid); assert.strictEqual(now.length, before + 2);
            assert.ok(now.some(i => i.title === 'Les routes du sel' && i.data.publisher === 'PUL'));
            await undo(); await sleep(800);
            assert.strictEqual((await items(pid)).filter(i => !Number(i.trashed)).length, before);
        });

        /* ═════════ 7. doublons ═════════ */
        await t('👯 7. doublons (même DOI) : la fusion garde notes, citations, étiquettes ; ↶ défait tout', async () => {
            await open([]); await tool('dups');
            await p.waitForSelector('dialog[open] [data-atp-pair]');
            assert.match(await p.textContent('dialog[open] [data-atp-pair="0"] legend'), /même DOI/);
            await p.check(`dialog[open] [name="keep0"][value="${R.lac}"]`);
            await p.click('dialog[open] [data-atp-merge="0"]'); await sleep(800);
            let all = await items(pid), keep = all.find(i => Number(i.id) === R.lac), drop = all.find(i => Number(i.id) === R.lacB);
            assert.strictEqual(Number(drop.trashed), 1); assert.match(keep.data.notes, /Exemplaire annoté/); assert.ok(keep.tags.includes('tiré à part'));
            assert.strictEqual(Number(all.find(i => Number(i.id) === R.quoteB).data.source_id), R.lac, 'la citation suit');
            await undo(); await sleep(800);
            all = await items(pid); keep = all.find(i => Number(i.id) === R.lac);
            assert.strictEqual(Number(all.find(i => Number(i.id) === R.lacB).trashed), 0); assert.ok(!keep.tags.includes('tiré à part')); assert.strictEqual(Number(all.find(i => Number(i.id) === R.quoteB).data.source_id), R.lacB);
            await closeAll();
        });

        /* ═════════ 8-9. voisines, style ═════════ */
        await t('💡 8. références voisines : même auteur, même fonds', async () => {
            await open([R.maz]);
            await p.waitForSelector('.h-atp-near');
            assert.match(await p.textContent('.h-atp-near'), /Les routes des montreurs[\s\S]*même auteur · même fonds/);
        });
        await t('🎨 9. style de citation du projet : APA dans la fiche, la liste se redessine', async () => {
            await tool('style');
            await p.check('dialog[open] [name=style][value=apa]');
            assert.match(await p.textContent('dialog[open] [data-atp-sprev]'), /Mazaud, J\. \(1998\)\./);
            await p.click('dialog[open] [type=submit]'); await sleep(400);
            assert.match(await p.textContent('.h-at-citebox'), /^Référence\s*Mazaud, J\. \(1998\)\. Les montreurs de vues d’optique\. Belin\./);
        });

        /* ═════════ 10. traitement de texte ═════════ */
        await t('✍️ 10. « ❝ Citer une référence de l’Atelier » : note dans le style du projet, bibliographie toute seule', async () => {
            assert.ok(await p.evaluate(() => window.LCNDA_EXT.textDocMenuExtra.some(x => x.cmd === 'atelierCite' && x.menu === 'Insertion')));
            await p.evaluate(() => { window.__ins = ''; window.__ed = {restoreSel() {}, lastRange: null, focusBack() {}, commit() {}, layoutSoon() {}, insertHtml(h) { window.__ins += h; }, bodies: () => [window.__body]}; window.__body = document.createElement('div'); window.LCNDA_EXT.textDocCommands.atelierCite(window.__ed); });
            await p.waitForSelector('dialog[open] [name=r] option');
            await p.fill('dialog[open] [name=q]', 'montreurs de vues'); await p.fill('dialog[open] [name=page]', '12');
            await p.click('dialog[open] [type=submit]'); await sleep(300);
            const ins = await p.evaluate(() => window.__ins);
            assert.match(ins, /class="wp-fn"[^>]*data-note="Mazaud, 1998, p\. 12"[^>]*data-atbib="Mazaud, J\. \(1998\)\. Les montreurs de vues d’optique\. Belin\."/);
            const bib = await p.evaluate(h => { window.__body.innerHTML = h + '<div class="wp-gen" data-gen="bib"></div>'; window.LCNDA_EXT.textDocTools.refreshGenerated(window.__ed, false, true); return window.__body.querySelector('.wp-gen').textContent; }, ins);
            assert.match(bib, /Bibliographie\s*Mazaud, J\. \(1998\)\./);
        });

        /* ═════════ 11. source de la généalogie ═════════ */
        await t('🔗 11. utiliser comme source : créée, « citée dans 1 fiche », la version à garder, ↶', async () => {
            await open([R.maz]);
            await p.click('[data-atp="tosource"]'); await p.waitForSelector('.h-atp-src [data-atp="opensource"]');
            const sid = Number(await p.getAttribute('[data-atp="opensource"]', 'data-source'));
            await post('add_web_source', {person_id: 1, source_id: sid, title: ''});
            await open([R.maz]); await p.evaluate(() => window.LCNDA_EXT.atelierCore && null);
            await p.waitForFunction(() => /citée dans 1 fiche/.test(document.querySelector('.h-atp-src')?.textContent || ''), null, {timeout: 8000}).catch(async () => { await p.evaluate(() => window.LCNDA_APP.setModule('enquetes')); });
            const it = (await items(pid)).find(i => Number(i.id) === R.maz);
            await post('save_atelier_item', {id: R.maz, project_id: pid, title: 'Les montreurs de vues d’optique (2e éd.)', data: it.data, tags: it.tags});
            await B.go('dashboard'); await open([R.maz]);
            await p.waitForSelector('.h-atp-differs [data-keep="reference"]', {timeout: 8000});
            assert.match(await p.textContent('.h-atp-src'), /citée dans 1 fiche/);
            await p.click('.h-atp-differs [data-keep="reference"]'); await sleep(700);
            const src = () => php(`require 'lib/bootstrap.php'; echo db()->query('SELECT title FROM sources WHERE id=${sid}')->fetchColumn();`);
            assert.strictEqual(src(), 'Les montreurs de vues d’optique (2e éd.)');
            await undo(); await sleep(700);
            assert.strictEqual(src(), 'Les montreurs de vues d’optique');
        });

        /* ═════════ 12. fiche de lecture ═════════ */
        await t('📑 12. fiche de lecture prête : une sorte d’élément, reliée à la référence, à remplir', async () => {
            await open([R.maz2]);
            await p.click('[data-atp="fiche"]'); await p.waitForSelector('dialog[open] [name="cv_idee"]');
            assert.match(await p.textContent('dialog[open]'), /Idée principale[\s\S]*Limites, critiques[\s\S]*Passages à citer/);
            await p.fill('dialog[open] [name="cv_idee"]', 'Les routes suivent les foires.'); await p.click('dialog[open] [type=submit]'); await sleep(600);
            const f = (await items(pid)).find(i => i.type === 'custom' && i.data.ctype === 'fiche_lecture');
            assert.ok(f && f.data.related.map(Number).includes(R.maz2) && f.data.values.idee === 'Les routes suivent les foires.', JSON.stringify(f));
            await open([R.maz2]); assert.ok(await p.$('.h-atp-detail [data-at-pick]'), '« Sa fiche de lecture »');
        });

        /* ═════════ 13-14. étiquettes ═════════ */
        await t('🏷 13-14. renommer une étiquette partout, emoji, touche ; la touche pose l’étiquette ; ↶ Annuler', async () => {
            await open([]); await tool('tags');
            const row = 'dialog[open] .h-atp-tagrow:has([data-f=name][value="optique"])';
            await p.fill(`${row} [data-f=name]`, 'vues d’optique'); await p.fill(`${row} [data-f=key]`, 'o');
            await p.evaluate(r => { document.querySelector(r + ' [data-f=emoji]').value = '🔭'; }, row);
            await p.click('dialog[open] [type=submit]'); await sleep(900);
            let all = await items(pid);
            assert.ok(all.find(i => Number(i.id) === R.maz).tags.includes('vues d’optique') && !all.some(i => (i.tags || []).includes('optique')));
            assert.match(await p.textContent('[data-at-tag="vues d’optique"]'), /^🔭 vues d’optique/);
            await undo(); await sleep(900);
            all = await items(pid); assert.deepStrictEqual(all.find(i => Number(i.id) === R.maz2).tags, ['optique']);
            // la touche (gardée sur le nom d'avant ? non : refaite ici)
            await p.evaluate(() => { const o = JSON.parse(localStorage.getItem('genealogie-atelier-suite') || '{}'); o.tags = o.tags || {}; o.tags[window.LCNDA_EXT.atelierCore.P().project.id] = {optique: {key: 'o', emoji: '🔭', color: ''}}; localStorage.setItem('genealogie-atelier-suite', JSON.stringify(o)); });
            await open([R.lac]); await p.click('.h-at-head-title'); await p.keyboard.press('o'); await sleep(800);
            assert.ok((await items(pid)).find(i => Number(i.id) === R.lac).tags.includes('optique'));
        });

        /* ═════════ 15-18 ═════════ */
        await t('🕸 15. carte des liens : points, liens, isolés en bas, « 📐 Améliorer dans l’atelier de mise en page »', async () => {
            await open([]); await tool('map'); await p.waitForSelector('dialog[open] svg.h-atp-graph');
            const r = await p.evaluate(() => ({n: document.querySelectorAll('dialog[open] [data-atp-node]').length, e: document.querySelectorAll('dialog[open] .h-atp-e').length, alone: document.querySelectorAll('dialog[open] .is-alone').length, layout: !!document.querySelector('dialog[open] [data-atp-glayout]')}));
            assert.ok(r.n >= 6 && r.e >= 3 && r.alone >= 1 && r.layout, JSON.stringify(r));
        });
        await t('🏛 16. visite aux archives : par dépôt, cotes, ce qu’il faut chercher ; coché = gardé ; imprimable', async () => {
            await tool('visit'); await p.waitForSelector('dialog[open] .h-atp-visit');
            const txt = await p.textContent('dialog[open] .h-atp-visit');
            assert.match(txt, /Archives départementales de la Corrèze[\s\S]*3 E 12\/4[\s\S]*À chercher : Chercher le registre des passeports\.[\s\S]*3 E 12\/9/);
            await p.check(`dialog[open] [data-atp-seen="${R.maz}"]`);
            assert.strictEqual(await p.evaluate(([k, id]) => JSON.parse(localStorage.getItem('genealogie-atelier-suite')).visit[k][id], [String(pid), String(R.maz)]), 1);
            assert.ok(await p.$('dialog[open] [data-atp-vprint]'));
        });
        await t('📅 17. rétroplanning : des tâches datées à rebours depuis l’échéance ; ↶', async () => {
            await tool('retro'); await p.fill('dialog[open] [name=deadline]', '2027-06-30'); await sleep(200);
            assert.strictEqual(await p.$$eval('dialog[open] [data-atp-rprev] li', a => a.length), 7);
            await p.click('dialog[open] [type=submit]'); await sleep(800);
            const tasks = (await items(pid)).filter(i => i.type === 'task' && !Number(i.trashed));
            assert.strictEqual(tasks.length, 7); assert.ok(tasks.some(x => x.data.due === '2027-06-30' && /Dernière relecture/.test(x.title)));
            await undo(); await sleep(800);
            assert.strictEqual((await items(pid)).filter(i => i.type === 'task').length, 0);
        });
        await t('📊 18. mes lectures : lues ce mois-ci (date gardée), à lire, temps du chronomètre', async () => {
            const it = (await items(pid)).find(i => Number(i.id) === R.maz); assert.match(it.data.read_at, /^\d{4}-\d{2}-\d{2}$/);
            await p.evaluate(p0 => { localStorage.setItem('genealogie-atelier-widgets', JSON.stringify({[p0]: [{id: 'w1', type: 'chrono'}]})); localStorage.setItem('genealogie-atelier-timers', JSON.stringify({w1: {kind: 'chrono', total: 5400000}})); }, pid);
            await tool('reading'); await p.waitForSelector('dialog[open] .h-atp-bars');
            const r = await p.evaluate(() => ({last: document.querySelector('dialog[open] .h-atp-bar:last-child b').textContent, stats: document.querySelector('dialog[open] .h-atp-stats').textContent}));
            assert.strictEqual(r.last, '1'); assert.match(r.stats, /1\s*lues[\s\S]*1\s*à lire[\s\S]*1 h 30/);
            await closeAll();
        });

        /* ═════════ 19. relecteur ═════════ */
        await t('🧑‍🏫 19. copie pour un relecteur : .html hors ligne, ses remarques reviennent à côté des paragraphes ; ↶', async () => {
            const did = Number((await post('save_atelier_item', {project_id: pid, type: 'draft', title: 'Chapitre 1', data: {text: 'Les colporteurs partaient en mai.\n\nIls revenaient à la Toussaint.', stage: 'ecriture'}})).id);
            await open([did]); await tool('review');
            const [dl] = await Promise.all([p.waitForEvent('download'), p.click('dialog[open] [type=submit]')]);
            const html = fs.readFileSync(await dl.path(), 'utf8');
            assert.match(html, /Content-Security-Policy/); assert.match(html, /Ils revenaient à la Toussaint\./);
            const pg = await B.ctx.newPage(), reqs = [];
            pg.on('request', r => { if (!/^(data|blob|about):/.test(r.url())) reqs.push(r.url()); });
            await pg.setContent(html);
            await pg.fill('#who', 'Claire VALOMBRE'); await pg.fill('textarea[data-para="1"]', 'Préciser l’année.');
            const [d2] = await Promise.all([pg.waitForEvent('download'), pg.click('#save')]);
            const json = fs.readFileSync(await d2.path(), 'utf8'); await pg.close(); await p.bringToFront();
            assert.deepStrictEqual(reqs, [], 'la page ne charge rien d’ailleurs');
            await tool('reviewin');
            await p.setInputFiles('input[data-atp-file="review"]', {name: 'remarques-relecture.json', mimeType: 'application/json', buffer: Buffer.from(json)});
            await p.waitForSelector('.h-atp-para.has-rev .h-atp-rev', {timeout: 8000});
            assert.match(await p.textContent('.h-atp-para.has-rev'), /Ils revenaient à la Toussaint\.[\s\S]*Claire VALOMBRE[\s\S]*Préciser l’année\./);
            await undo(); await sleep(800);
            assert.deepStrictEqual((await B.api('atelier_suite', {op: 'reviews', project_id: pid})).reviews, []);
        });

        /* ═════════ 20. Zotero ═════════ */
        await t('📤 20. Zotero : éteint au départ ; allumé dans les réglages avancés ; la clé d’écriture est à part (🔑 Mes clés)', async () => {
            await closeAll(); await open([]);
            await p.click('[data-atp-tools]'); assert.strictEqual(await p.$('.h-atp-menu [data-atp="zotero"]'), null); await p.click('[data-atp-tools]');
            await tool('style'); await p.click('dialog[open] .h-atp-adv summary'); await p.check('dialog[open] [name=zotero]'); await p.click('dialog[open] [type=submit]'); await sleep(300);
            await tool('zotero'); await p.waitForSelector('dialog[open] [data-atp-keys]');
            const r = await rawPost('atelier_suite_write', {op: 'zotero_push', project_id: pid, ids: [R.maz]});
            assert.strictEqual(r.status, 422); assert.match(r.body.error, /Mes clés/);
            assert.match(php(`require 'lib/bootstrap.php'; require 'lib/mes_cles.php'; echo MESCLES_SERVICES['zotero_write']['hosts'][0];`), /^api\.zotero\.org$/);
            assert.ok(await p.evaluate(() => /zotero_write/.test(document.documentElement.innerHTML) === false), 'aucune clé dans la page');
            await closeAll();
        });

        /* ═════════ une lecture n'écrit rien ═════════ */
        await t('une lecture (GET) n’écrit rien ; toutes les opérations répondent', async () => {
            const tables = () => php(`require 'lib/bootstrap.php'; echo implode(',', db()->query("SELECT name FROM sqlite_master WHERE name LIKE 'atelier_%' ORDER BY name")->fetchAll(PDO::FETCH_COLUMN));`);
            const before = tables();
            for (const op of ['pdf_search', 'pdf_status', 'source_links', 'reviews', 'zotero_status']) { const r = await B.api('atelier_suite', {op, project_id: pid, q: 'x'}); assert.ok(r && !r.error, op); }
            assert.strictEqual(tables(), before);
        });

        /* ═════════ 390 px sombre ═════════ */
        await t('390 px en sombre : le menu 🧰 Outils et les fenêtres ne débordent pas', async () => {
            await p.setViewportSize({width: 390, height: 844}); await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
            await open([R.maz]); await p.click('[data-atp-tools]');
            const chk = () => p.evaluate(() => { const vw = document.documentElement.clientWidth, bad = []; document.querySelectorAll('.h-atp-menu button, dialog[open] .h-atp-choice, dialog[open] .h-atp-visit li, dialog[open] .h-atp-stats > div').forEach(el => { const b = el.getBoundingClientRect(); if (b.width && b.right > vw + 0.5) bad.push(el.className || el.tagName); }); return {page: document.documentElement.scrollWidth - vw, bad: bad.slice(0, 5), bg: getComputedStyle(document.querySelector('.h-atp-menu') || document.body).backgroundColor}; });
            let r = await chk(); assert.ok(r.page <= 0, 'défile de côté : ' + r.page); assert.deepStrictEqual(r.bad, []); assert.ok(!/255, 255, 255/.test(r.bg), r.bg);
            for (const k of ['style', 'visit', 'reading']) { await tool(k); await sleep(200); r = await chk(); assert.deepStrictEqual(r.bad, [], k); assert.ok(r.page <= 0, k + ' : ' + r.page); }
            await closeAll(); await p.setViewportSize({width: 1440, height: 900}); await p.evaluate(() => { delete document.documentElement.dataset.theme; });
        });

        /* ═════════ mode consultation ═════════ */
        await t('mode consultation : lecture seule (pas d’outil qui écrit, le serveur refuse), on lit et on cherche encore', async () => {
            php(`require 'lib/bootstrap.php'; kiosk_enter(['password' => 'secret12']);`);
            try {
                await p.reload(); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && document.body.classList.contains('is-kiosk'), null, {timeout: 30000});
                await open([R.maz]);
                await p.click('[data-atp-tools]');
                const ks = await p.$$eval('.h-atp-menu [data-atp]', a => a.map(x => x.dataset.atp));
                assert.ok(ks.includes('pdfsearch') && ks.includes('visit') && !ks.some(k => ['attach', 'paste', 'retro', 'tags', 'reviewin', 'zotero'].includes(k)), ks.join(','));
                assert.strictEqual(await p.$('.h-atp-detail [data-atp="tosource"], .h-atp-detail [data-atp="fiche"], .h-atp-detail [data-atp="lookup"]'), null);
                for (const op of ['lookup', 'add_items', 'merge', 'zotero_push', 'to_source']) { const r = await rawPost('atelier_suite_write', {op, project_id: pid, id: '10.1/x'}); assert.strictEqual(r.status, 423, op + ' : ' + r.status); }
                assert.strictEqual((await B.api('atelier_suite', {op: 'pdf_search', project_id: pid, q: 'passeport'})).hits.length, 1);
            } finally { fs.rmSync(path.join(B.tmp, 'consultation.json'), {force: true}); }
        });
        await t('aucune erreur JavaScript', async () => { assert.deepStrictEqual(B.errs, []); });
    } finally { await B.stop(); }
    console.log(fails ? `\n${fails} échec(s), ${passes} bons` : `\nAtelier de recherche, la suite : ${passes} bons, tout est bon.`);
    process.exit(fails ? 1 : 0);
})();
