'use strict';
/**
 * Audit de décembre 2026, équipe 7 (tableau de bord, personnes, fiches, listes, enquêtes, réglages… et une personne maladroite) :
 *     node tests/test-audit-7.js            tout
 *     node tests/test-audit-7.js --serveur  seulement les parties sans navigateur (--navigateur : seulement les autres)
 *  1. un texte trop long est refusé avec sa taille et rien ne change ; à la taille permise, il est gardé en entier ; un bloc d’images remis retrouve ses images ;
 *  2. une date où il manque des chiffres (« 187? », « 18xx », « 19e siècle », « 52 av. J.-C. ») : la décennie, ou pas d'année ; jamais l'an 187 ni l'an 18 ;
 *  3. des chiffres tapés à la place des mots (« 75012 » comme lieu, « 1870 » comme métier) ; un rappel daté de l'an 20266 ; les preuves du rapport de recherche ;
 *  4. l'envoi d'un formulaire de la page (sans navigateur) : un double clic n'enregistre qu'une fois, une recherche se relance, un refus se voit toujours ;
 *  5. « ↶ Annuler » ne reprend que son geste (enquêtes, fiches, tableau de bord) : ce qui a été écrit depuis reste, dans la bonne enquête, sur la bonne page ;
 *  6. (navigateur) un enregistrement qui échoue laisse la saisie à l'écran ; une fenêtre qui en ouvre une autre ne perd rien ; un texte commencé dans la page
 *     est encore là après un autre onglet ; « ↶ Annuler » cliqué depuis un autre écran.
 * Base et serveur temporaires (tests/robot-maladroit.js), sans Internet. Noms inventés : MAZAUD, LACOMBE, DURAND, VALOMBRE.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const R = require('./robot-maladroit.js');
const root = path.join(__dirname, '..');
const page = name => fs.readFileSync(path.join(process.env.AVANT || path.join(root, 'assets/js'), name), 'utf8'); // AVANT=dossier : les fichiers d'avant la correction
const onlyServer = process.argv.includes('--serveur'), onlyBrowser = process.argv.includes('--navigateur'); const only = (process.argv.find(x => x.startsWith('--essai=')) || '').slice(8); // un bout du nom d’un essai, ou plusieurs séparés par « | »
let ok = 0, failed = 0;
const t = async (name, fn) => { if (only && !only.split('|').some(x => name.includes(x))) return; try { await fn(); ok++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n   ', String(e && e.message || e).slice(0, 900)); } };

/* ─── 6. Dans le navigateur : ce qui est tapé reste, une fenêtre qui en ouvre une autre ne perd rien, ↶ depuis un autre écran ─── */
async function inBrowser() {
    const B = await R.start({base: 'famille', w: 1300, h: 850, context: {reducedMotion: 'reduce'}}), p = B.page, sleep = R.sleep, api = '**/api.php*';
    const slow = Math.max(1, Math.min(4, os.loadavg()[0] / os.cpus().length / 3)); // machine chargée : des attentes plus longues
    const until = async (fn, arg, ms = 60000) => { const end = Date.now() + ms * slow; while (Date.now() < end) { if (await p.evaluate(fn, arg).catch(() => false)) return true; await sleep(150); } return false; };
    const see = async (what, fn, arg, ms) => assert.ok(await until(fn, arg, ms), what), said = async () => (await B.toasts()).filter(x => !/Pense à une copie/.test(x)).join(' | ');
    const cut = () => p.route(api, r => (r.request().method() === 'POST' ? r.abort('connectionrefused') : r.continue())), back = () => p.unrouteAll({behavior: 'ignoreErrors'}).then(old);
    const old = async () => { if (process.env.AVANT) for (const f of fs.readdirSync(process.env.AVANT)) await p.route('**/assets/js/' + f + '*', r => r.fulfill({contentType: 'application/javascript; charset=utf-8', body: page(f)})); }; // AVANT : les fichiers d'avant la correction, servis à la place
    const type = (sel, text) => p.evaluate(([q, v]) => { const e = document.querySelector(q); e.value = v; e.dispatchEvent(new Event('input', {bubbles: true})); }, [sel, text]), click = sel => p.evaluate(q => document.querySelector(q).click(), sel);
    const b = async (name, fn) => t(name, async () => { try { await fn(); } catch (e) { const l = await p.evaluate(() => `${location.hash} · ${window.LCNDA_APP?.state?.module} · ${[...document.querySelectorAll('dialog[open]')].map(d => d.id || d.className).join()} · « ${(document.querySelector('#workspace')?.innerText || '').replace(/\s+/g, ' ').slice(0, 220)} »`).catch(() => ''); e.message += '\n    écran : ' + l; throw e; } finally { await B.closeAll().catch(() => {}); await back().catch(() => {}); B.take(); await B.toasts().catch(() => {}); } });
    const tab = async m => { await p.evaluate(x => document.querySelector(`.main-nav [data-module="${x}"]`).click(), m); await see('onglet ' + m, x => window.LCNDA_APP.state.module === x, m); await B.quiet(300, 15000); };
    try {
        if (process.env.AVANT) { await old(); await p.reload({waitUntil: 'commit', timeout: 180000}); await see('page d’avant', () => window.LCNDA_APP?.state?.csrf && window.LCNDA_APP.state.hasRendered, null, 180000); await B.quiet(400, 20000); }
        await p.evaluate(() => { let m = {}; try { m = JSON.parse(localStorage.getItem('genealogie-messages') || '{}'); } catch (_) { /* de départ */ } localStorage.setItem('genealogie-messages', JSON.stringify({...m, ms: 0})); }); // les messages restent : une machine lente a le temps de cliquer « ↶ Annuler »
        const sheet = async () => { await p.evaluate(id => { window.LCNDA_APP.state.ficheId = id; window.LCNDA_APP.setModule('fiches'); }, B.ids.fiche); await see('la fiche', () => !!document.querySelector('#workspace .h-fi-head')); await B.quiet(300, 15000); }, area = '#workspace form.h-fi-back textarea[name=text]';
        const seed = await B.post('save_topic_sheet', {id: B.ids.fiche, title: 'Le moulin', blocks: [{id: 'b_aa1', type: 'text', title: 'Premier', text: 'un', width: '6'}, {id: 'b_bb2', type: 'text', title: 'Second', text: 'deux', width: '6'}]}); assert.ok(!seed.error, seed.error);
        const texts = () => B.sql(`SELECT data_json FROM topic_sheets WHERE id=${B.ids.fiche}`).map(r => JSON.parse(r[0]).blocks.map(x => x.text))[0], val = q => p.evaluate(x => document.querySelector(x)?.value ?? null, q);
        await b('fiche : un texte commencé dans un bloc est encore là après un autre onglet ; serveur coupé, il reste à l’écran et se réenregistre', async () => {
            await sheet(); await click('#workspace [data-fi-block="0"] [data-fi-edit]'); await see('l’éditeur', q => !!document.querySelector(q), area); await type(area, 'Trois pages de texte'); await tab('listes'); await sheet();
            await see('le texte tapé est perdu en changeant d’onglet', q => document.querySelector(q)?.value === 'Trois pages de texte', area, 15000); assert.equal(await p.evaluate(q => document.querySelector(q).closest('[data-fi-block]').dataset.fiBlock, area), '0', 'dans son bloc');
            await cut(); await B.toasts(); await click('#workspace form.h-fi-back [type=submit]'); await sleep(600); await B.quiet(300, 10000); assert.equal(await val(area), 'Trois pages de texte', 'serveur coupé : la saisie est perdue'); assert.match(await said(), /connexion|serveur/i); await back();
            await see('le bouton resservait', () => document.querySelector('#workspace form.h-fi-back [type=submit]')?.disabled === false, null, 15000); await click('#workspace form.h-fi-back [type=submit]'); await see('enregistré', () => !document.querySelector('#workspace form.h-fi-back')); assert.deepEqual(texts(), ['Trois pages de texte', 'deux']);
        });
        await b('fiche : 🗑 d’un bloc puis « ↶ Annuler » : le bloc revient à sa place', async () => {
            await sheet(); if (!await p.evaluate(() => !!document.querySelector('#workspace [data-fi-del]'))) await click('#workspace [data-fi-mode]'); await see('l’outil 🗑', () => !!document.querySelector('#workspace [data-fi-del="0"]')); const was = texts(); await click('#workspace [data-fi-del="0"]');
            const undo = '#toast-region .ui-toast-btn'; await see('le message', q => [...document.querySelectorAll(q)].some(x => /↶/.test(x.textContent)), undo); await B.quiet(400, 10000); assert.deepEqual(texts(), was.slice(1)); await p.evaluate(q => [...document.querySelectorAll(q)].filter(x => /↶/.test(x.textContent)).pop().click(), undo);
            await see('le bloc revenu', () => document.querySelectorAll('#workspace [data-fi-block]').length === 2, null, 20000); assert.deepEqual(texts(), was); assert.doesNotMatch(await said(), /Impossible/);
        });
        await b('enquête : un texte commencé sur la page est encore là quand elle se redessine et après un autre onglet', async () => {
            const id = B.sql('SELECT MIN(id) FROM investigations')[0][0], pen = '#workspace [data-enq-text="known_facts"]', ta = '#workspace .enq-editor textarea', open = async () => { await p.evaluate(x => { const A = window.LCNDA_APP; A.state.currentInvestigationId = x; A.state.investigationFolderId = 0; A.setModule('enquetes'); }, Number(id)); await see('l’enquête', q => !!document.querySelector(q), pen); await B.quiet(300, 15000); };
            await open(); await click(pen); await see('la case', q => !!document.querySelector(q), ta); await type(ta, 'Ce que je sais, longuement'); await tab('listes'); await open(); await see('le texte tapé est perdu', q => document.querySelector(q)?.value === 'Ce que je sais, longuement', ta, 15000);
            await cut(); await B.toasts(); await click('#workspace .enq-editor [data-ed-ok]'); await sleep(600); await B.quiet(300, 10000); assert.equal(await val(ta), 'Ce que je sais, longuement'); assert.match(await said(), /connexion|serveur/i); await back();
            assert.equal(await p.evaluate(() => document.querySelector('#workspace .enq-editor [data-ed-ok]').disabled), false, 'le bouton reste grisé'); await type(ta, 'x'.repeat(60001)); await click('#workspace .enq-editor [data-ed-ok]'); await sleep(300); assert.match(await said(), /trop long/); assert.equal((await val(ta)).length, 60001);
            await type(ta, 'Ce que je sais, longuement'); await click('#workspace .enq-editor [data-ed-ok]'); await see('enregistré', q => !document.querySelector(q), ta); assert.equal(B.sql(`SELECT known_facts FROM investigations WHERE id=${id}`)[0][0], 'Ce que je sais, longuement');
        });
        await b('tableau de bord : « ↶ Annuler » cliqué depuis un autre écran ne dessine pas le tableau de bord par-dessus', async () => {
            await tab('dashboard'); await see('un widget', () => !!document.querySelector('[data-delete-dashboard-widget]')); const gone = await p.evaluate(() => document.querySelector('[data-delete-dashboard-widget]').dataset.deleteDashboardWidget), there = k => [...document.querySelectorAll('[data-delete-dashboard-widget]')].some(x => x.dataset.deleteDashboardWidget === k);
            await click('[data-delete-dashboard-widget]'); await see('le message', () => [...document.querySelectorAll('#toast-region .ui-toast-btn')].some(x => /↶/.test(x.textContent))); await p.evaluate(() => { window.__undo = [...document.querySelectorAll('#toast-region .ui-toast-btn')].filter(x => /↶/.test(x.textContent)).pop(); document.querySelector('.main-nav [data-module="listes"]').click(); });
            await see('les listes', () => window.LCNDA_APP.state.module === 'listes'); await B.quiet(500, 15000); await p.evaluate(() => window.__undo.click()); await sleep(800); await B.quiet(400, 15000);
            assert.equal(await p.evaluate(() => document.querySelectorAll('#workspace [data-delete-dashboard-widget], #workspace .dashboard-widget').length), 0, 'le tableau de bord par-dessus les listes'); await tab('dashboard'); await see('le widget remis', there, gone);
        });
        const form = '#event-form', openEvent = async who => { await B.go('#personnes/' + who); await see('＋ Événement', () => !!document.querySelector('[data-add-event-inline]')); await B.quiet(400, 15000); await click('[data-add-event-inline]'); await see('la fenêtre', () => document.querySelector('#event-dialog').open); };
        await b('événement : « Nouveau type » puis Échap : la saisie est encore là', async () => {
            await openEvent(B.ids.henri); await type(form + ' [name=title]', 'Titre longuement tapé'); await click('#open-event-type'); await see('le nouveau type', () => document.querySelector('#event-type-dialog').open); await p.keyboard.press('Escape'); await see('refermée', () => !document.querySelector('#event-type-dialog').open);
            assert.deepEqual(await p.evaluate(f => [document.querySelector('#event-dialog').open, document.querySelector(f).elements.title.value], form), [true, 'Titre longuement tapé']);
        });
        await b('événement : des témoins pas enregistrés se disent, la fenêtre reste', async () => {
            await openEvent(B.ids.henri); await p.evaluate(([f, id]) => { const x = document.querySelector(f); x.elements.title.value = 'Avec témoin'; x.elements.date_text.value = '1900'; window.LCNDA_APP.state.eventWitnesses = [{person_id: id, note: 'oncle'}]; }, [form, B.ids.paul]); await B.toasts();
            await p.route('**/api.php?action=save_event_witnesses*', r => r.abort('connectionrefused')); await p.evaluate(f => { const x = document.querySelector(f); x.requestSubmit(x.querySelector('.modal-actions [type=submit]')); }, form); await see('l’événement enregistré', () => true); await sleep(1500); await B.quiet(500, 15000);
            assert.ok(await p.evaluate(() => document.querySelector('#event-dialog').open), 'fenêtre fermée'); assert.match(await said(), /connexion|serveur/i);
        });
        await b('recensement : « Ajouter ou relier un média » ne perd pas la note tapée', async () => {
            await B.go(`#personnes/${B.ids.pierre}/tout`); await B.quiet(400, 15000); await see('un recensement', () => { window.LCNDA_SHEET_LAZY?.showAll?.(); const b = document.querySelector('[data-edit-census-year]'); b?.click(); return !!b; }, null, 90000); // (vu et cliqué d'un coup : la fiche peut être redessinée entre les deux)
            await see('la fenêtre', () => document.querySelector('#census-dialog').open);
            await type('#census-form [name=notes]', 'Note longuement tapée'); await click('#census-manage-media-btn'); await sleep(1200); await B.quiet(400, 10000); const kept = await p.evaluate(() => document.querySelector('#census-dialog').open && document.querySelector('#census-form').elements.notes.value); assert.ok(kept === 'Note longuement tapée' || B.sql("SELECT COUNT(*) FROM census_records WHERE notes='Note longuement tapée'")[0][0] > 0, 'la note est perdue');
        });
        await b('recueil : serveur coupé, la fenêtre et sa saisie restent, avec un message', async () => {
            await p.evaluate(() => { window.LCNDA_EXT.openRecueil(1); window.LCNDA_APP.state.hRecueil.tab = 'versions'; window.LCNDA_APP.setModule('listes'); }); await see('＋ série', () => !!document.querySelector('[data-rc-vnew]')); await B.quiet(300, 10000); await click('[data-rc-vnew]'); await see('la fenêtre', () => !!document.querySelector('dialog[open] form textarea[name=notes]'));
            await type('dialog[open] form textarea[name=notes]', 'De longues notes'); await p.evaluate(() => { document.querySelector('dialog[open] form').elements.name.value = 'Photos 2026'; }); await cut(); await B.toasts(); await click('dialog[open] form [type=submit]'); await sleep(1200); assert.equal(await val('dialog[open] form textarea[name=notes]'), 'De longues notes'); assert.match(await said(), /connexion|serveur/i);
        });
        await b('animal : changer la discipline d’un concours garde ce qui est tapé', async () => {
            const pet = B.sql(`SELECT id FROM pets WHERE person_id=${B.ids.medor}`)[0][0]; await B.go('#personnes/' + B.ids.medor); await B.quiet(500, 20000); await p.evaluate(id => { const x = document.createElement('button'); x.dataset.sa3Contest = id; document.querySelector('#workspace').append(x); x.click(); }, pet); await see('la fenêtre', () => !!document.querySelector('dialog[open] [name=discipline]'));
            await p.evaluate(() => { const f = document.querySelector('dialog[open] form'), d = f.elements.discipline; f.elements.event.value = 'Épreuve tapée'; d.value = [...d.options].map(o => o.value).find(v => v !== d.value); d.dispatchEvent(new Event('change', {bubbles: true})); }); await sleep(900); assert.equal(await val('dialog[open] form [name=event]'), 'Épreuve tapée');
        });
        const [good, keys] = B.integrity(); await t('la base est intacte (navigateur)', () => { assert.equal(good, 'ok'); assert.deepEqual(keys, []); });
    } finally { await B.stop(); }
}

(async () => {
    if (onlyBrowser) { await inBrowser(); console.log(`\n${ok} réussi(s), ${failed} raté(s)`); process.exit(failed ? 1 : 0); }
    const B = await R.start({base: 'famille', browser: false, workers: 2}); const I = B.ids;
    const first = await fetch(B.url + 'api.php?action=bootstrap'), cookie = (first.headers.getSetCookie?.() || []).map(x => x.split(';')[0]).join('; '), csrf = (await first.json()).csrf;
    const post = async (action, body) => { const r = await fetch(B.url + 'api.php?action=' + action, {method: 'POST', headers: {'Content-Type': 'application/json', 'X-CSRF-Token': csrf, cookie}, body: JSON.stringify({...body, csrf})}); const j = await r.json().catch(() => null); return {status: r.status, j, error: j?.error || '', id: Number(j?.result?.id || 0)}; };
    const get = async q => { const r = await fetch(B.url + 'api.php?' + new URLSearchParams(q), {headers: {cookie}}), text = await r.text(); let j = null; try { j = JSON.parse(text); } catch (_) {} return {status: r.status, j, text, error: j?.error || ''}; };
    const tag = x => B.sql(`SELECT id FROM event_types WHERE gedcom_tag='${x}' ORDER BY id LIMIT 1`)[0][0];
    try {
        /* ─── 1. Textes trop longs ─── */
        const TOO = /contient trop de texte \([\d\s  ]+ caractères\) : [\d\s  ]+ au plus/, long = (n, end = 'FIN') => 'é'.repeat(n - end.length) + end;
        await t('un bloc « Texte » de fiche : 60 000 signes gardés en entier ; au-delà, refus avec la taille, la fiche ne change pas', async () => {
            const save = text => post('save_topic_sheet', {id: I.fiche, title: 'Le métier de tisserand', blocks: [{id: 'b_abc123', type: 'text', title: 'En bref', text}]});
            const a = await save(long(60000)); assert.equal(a.status, 200, a.error); const kept = JSON.parse(B.sql(`SELECT data_json FROM topic_sheets WHERE id=${I.fiche}`)[0][0]).blocks[0].text; assert.equal([...kept].length, 60000); assert.ok(kept.endsWith('FIN'));
            const b = await save(long(100000)); assert.equal(b.status, 422); assert.match(b.error, TOO); assert.match(b.error, /« En bref »/); assert.equal(JSON.parse(B.sql(`SELECT data_json FROM topic_sheets WHERE id=${I.fiche}`)[0][0]).blocks[0].text, kept, 'la fiche a changé');
        });
        await t('les autres blocs d’une fiche : citation, dates, liens, personnes', async () => {
            const save = b => post('save_topic_sheet', {title: 'Essai', blocks: [{id: 'b_abc123', title: '', width: '12', ...b}]});
            for (const [b, re] of [[{type: 'quote', text: long(9000)}, TOO], [{type: 'dates', rows: [{date: '1801', text: long(1500)}]}, TOO], [{type: 'dates', rows: [{date: long(80), text: ''}]}, TOO], [{type: 'links', rows: [{label: 'Notice', url: 'https://example.org/', note: long(900)}]}, TOO], [{type: 'dates', rows: Array.from({length: 401}, (_, i) => ({date: String(1400 + i), text: 'x'}))}, /Trop de dates.*400 au plus/], [{type: 'people', ids: Array.from({length: 301}, (_, i) => i + 1)}, /Trop de personnes.*300 au plus/]]) { const r = await save(b); assert.equal(r.status, 422, b.type + ' : ' + JSON.stringify(r.j).slice(0, 200)); assert.match(r.error, re); }
            const good = await save({type: 'dates', rows: [{date: '1801', text: long(1000)}]}); assert.equal(good.status, 200, good.error);
        });
        await t('les longs textes des autres écrans : refusés au-delà de leur place, gardés en entier jusque-là', async () => {
            // [action, corps commun, case, place, table, colonne]
            const CASES = [
                ['save_biography', {person_id: I.henri}, 'text', 60000, 'person_biographies', 'text'],
                ['set_death_cause', {event_id: B.sql(`SELECT id FROM events WHERE person_id=${I.henri} AND event_type_id=${tag('DEAT')}`)[0][0]}, 'cause', 300, 'events', 'cause'],
                ['save_field_trip', {title: 'Autour de Tulle'}, 'notes', 20000, 'field_trips', 'notes'],
                ['save_family_paper', {title: 'Le livret'}, 'description', 20000, 'family_papers', 'description'],
                ['save_help_request', {title: 'Marguerite LACOMBE', target_type: 'person', person_id: I.marguerite}, 'question', 4000, 'help_requests', 'question'],
                ['save_genealogy_fair', {title: 'Salon de Tulle'}, 'notes', 8000, 'genealogy_fairs', 'notes'],
                ['save_my_list', {columns: []}, 'name', 80, 'custom_lists', 'name'],
            ];
            const bad = [];
            for (const [action, body, key, max, table, col] of CASES) {
                const has = () => { try { return B.sql(`SELECT MAX(length(${col})) FROM ${table}`)[0][0] || 0; } catch (e) { return 'lecture : ' + e.message.slice(0, 120); } };
                const before = has(), no = await post(action, {...body, [key]: long(max + 500)}); if (no.status !== 422 || !TOO.test(no.error)) bad.push(`${action}.${key} trop long → ${no.status} ${no.error.slice(0, 120)}`);
                if (has() !== before) bad.push(`${action}.${key} : quelque chose a été écrit (${before} → ${has()})`);
                const yes = await post(action, {...body, [key]: long(max)}); if (yes.status !== 200) bad.push(`${action}.${key} à ${max} → ${yes.status} ${yes.error.slice(0, 160)}`); else if (has() !== max) bad.push(`${action}.${key} à ${max} : gardé ${has()}`);
            }
            const inv = (await post('save_investigation', {title: 'Qui était le père de Jean ?'})).id || B.sql('SELECT MAX(id) FROM investigations')[0][0], write = value => post('enquetes_plus', {op: 'set_text', investigation_id: inv, field: 'known_facts', value}), facts = () => B.sql(`SELECT known_facts FROM investigations WHERE id=${inv}`)[0][0] || '';
            const big = await write(long(60000)); if (big.status !== 200 || [...facts()].length !== 60000) bad.push(`texte d’enquête à 60000 → ${big.status} ${big.error}`); const over = await write(long(60500)); if (over.status !== 422 || !TOO.test(over.error) || [...facts()].length !== 60000) bad.push(`texte d’enquête trop long → ${over.status} ${over.error}`);
            const img = B.sql('SELECT MIN(id) FROM media')[0][0], lien = await post('recueil_link_media', {media_id: img, target: `investigation:${inv}:0`, note: long(4000)}), kept = (B.sql(`SELECT length(reason) FROM investigation_media WHERE investigation_id=${inv} AND media_id=${img}`)[0] || [])[0]; if (lien.status !== 200 || kept !== 4000) bad.push(`note d’une page de registre liée à une enquête, à 4000 → ${lien.status} ${lien.error}, gardé ${kept}`);
            const pet = B.sql(`SELECT id FROM pets WHERE person_id=${I.medor}`)[0][0], no = await post('save_pet', {id: pet, data: {name: 'Médor', species: 'chien', notes: long(200001)}}); if (no.status !== 422 || !TOO.test(no.error)) bad.push(`save_pet.notes → ${no.status} ${no.error.slice(0, 120)}`);
            assert.deepEqual(bad, []);
        });

        await t('un bloc « Images » supprimé puis remis (↶ Annuler, ou une version d’avant) retrouve ses images', async () => {
            const img = {id: 'b_img001', type: 'images', title: 'Cartes', layout: 'grid', width: '12'}, txt = {id: 'b_txt001', type: 'text', title: 'Texte', text: 'bonjour', width: '12'}, two = B.sql('SELECT id FROM media ORDER BY id LIMIT 2').map(r => r[0]);
            const save = async blocks => { const r = await post('save_topic_sheet', {id: I.fiche, title: 'Cartes du pays', blocks}); assert.equal(r.status, 200, r.error); }, imgs = async () => (await get({action: 'topic_sheet', id: I.fiche})).j.media.filter(m => m.role === 'b_img001').map(m => Number(m.media_id ?? m.id)), rows = () => B.sql(`SELECT COUNT(*) FROM family_collection_media WHERE collection_type='topic_sheet' AND collection_id=${I.fiche} AND role LIKE 'b%'`)[0][0];
            await save([img, txt]); two.forEach((m, i) => B.sql(`INSERT INTO family_collection_media(collection_type,collection_id,media_id,position,role) VALUES('topic_sheet',${I.fiche},${m},${1 - i},'b_img001')`));
            const start = await imgs(); assert.equal(start.length, 2);
            await save([txt]); assert.equal(rows(), 0, 'une image d’un bloc supprimé reste rattachée à la fiche'); await save([img, txt]); assert.deepEqual(await imgs(), start, '↶ Annuler');
            await save([txt]); await save([img, txt]); await save([img, txt]); assert.deepEqual(await imgs(), start, 'deux fois de suite : ni perdues ni en double');
            const kept = await post('save_topic_sheet', {id: I.fiche, keep_version: 1, label: 'avec les cartes'}); assert.equal(kept.status, 200, kept.error); await save([txt]);
            const v = (await post('save_topic_sheet', {versions_of: I.fiche})).j.result.versions.find(x => x.reason === 'avec les cartes'); assert.equal((await post('save_topic_sheet', {id: I.fiche, restore_version: v.id})).status, 200); assert.deepEqual(await imgs(), start, 'version d’avant');
        });

        /* ─── 2. Dates où il manque des chiffres ─── */
        await t('une date incomplète : la décennie quand un chiffre manque, pas d’année quand il en manque deux', async () => {
            const type = tag('BIRT'), WANT = {'187?': 1870, '186x': 1860, '186*': 1860, 'mai 187.': 1870, 'vers 187?': 1870, '12/187?': 1870, 'entre 186? et 187?': 1860, '18xx': null, '18??': null, '18..': null, '17--': null, '19e siècle': null, 'XIXe siècle': null, '52 av. J.-C.': null,
                /* inchangées */ '1870?': 1870, 'avant 1870': 1870, 'av. 1870': 1870, 'av. janv. 1850': 1850, 'années 1860': 1860, 'vers 845': 845, 'an 987': 987, '1850/1851': 1850, '12.03.187': 187, '12 brumaire an II': 1793, 'an 12': 1804, 'BET 1850 AND 1860': 1850};
            const bad = [];
            for (const [text, year] of Object.entries(WANT)) { const r = await post('add_event', {person_id: I.voisin, event_type_id: type, date_text: text, event_scope: 'person'}); const [y, txt] = B.sql(`SELECT year,date_text FROM events WHERE id=${r.id}`)[0]; if ((y ?? null) !== year || txt !== text) bad.push(`« ${text} » → ${y} (attendu ${year}), écrit « ${txt} »`); }
            assert.deepEqual(bad, []);
        });
        await t('la même lecture dans la page (parsedGenealogyDate) et sur le serveur (event_date_point)', async () => {
            const src = page('app.js'), at = src.indexOf('function genealogyDatePoint('), body = src.slice(at, src.indexOf('\n    }\n', at) + 7);
            const js = new Function('parseRepublicanDateText', 'romanToNumber', 'republicanMonthNumber', 'parseHebrewDateText', 'jdnToGregorian', 'julianToJdn', 'republicanToJdn', 'republicanLeap', 'jdnFromCalendarDate', body + '; return s => { const r = genealogyDatePoint(s, "gregorian"); return r ? r.date.getUTCFullYear() : null; };')(() => null, () => 0, () => 0, () => null);
            const list = ['187?', '186x', 'mai 187.', '3 mars 187-', '18xx', '18??', '17--', '52 av. j.-c.', '1870?', 'avant 1870', 'vers 845', '12.03.187', '1850'];
            const php = JSON.parse(B.php(`require 'lib/bootstrap.php'; db(); echo 'R:'.json_encode(array_map(static fn($s) => event_date_point($s, 'gregorian')[3] ?? null, json_decode(getenv('Q'), true)));`, {Q: JSON.stringify(list)}).split('R:')[1]);
            assert.deepEqual(list.map(js), php); assert.deepEqual(php, [1870, 1860, 1870, 1870, null, null, null, null, 1870, 1870, 845, 187, 1850]);
        });
        await t('les dates incomplètes déjà en base sont relues une fois ; le texte et les vraies dates anciennes ne changent pas', async () => {
            const type = tag('RESI'), bad = [], WANT = {'187?': [187, '0187', 1870, '1870'], '18xx': [18, null, null, null], '19e siècle': [19, null, null, null], '52 av. J.-C.': [52, '0052', null, null], 'été 186?': [186, null, 1860, '1860'],
                /* inchangées */ 'vers 845': [845, '0845', 845, '0845'], '12.03.187': [187, '0187-03-12', 187, '0187-03-12'], 'n° 12': [12, null, 12, null], '1870?': [1870, '1870', 1870, '1870'], 'an 12': [12, 'x', 12, 'x']};
            const q = v => v === null ? 'NULL' : typeof v === 'number' ? v : `'${v}'`; for (const [text, [y, k]] of Object.entries(WANT)) B.sql(`INSERT INTO events(scope,person_id,event_type_id,date_text,date_calendar,year,sort_date,title) VALUES('person',${I.voisin},${type},'${text}','gregorian',${q(y)},${q(k)},'avant')`);
            B.sql("DELETE FROM app_migrations WHERE name='event_dates_missing_digits_1'"); assert.equal((await get({action: 'bootstrap'})).status, 200);
            const rows = B.sql("SELECT date_text,year,sort_date FROM events WHERE title='avant' ORDER BY id"); assert.deepEqual(rows.map(r => r[0]), Object.keys(WANT));
            for (const [text, y, k] of rows) if (y !== WANT[text][2] || k !== WANT[text][3]) bad.push(`« ${text} » → ${y}, ${k}`); assert.deepEqual(bad, []);
            assert.equal(B.sql("SELECT COUNT(*) FROM app_migrations WHERE name='event_dates_missing_digits_1'")[0][0], 1); B.sql("DELETE FROM events WHERE title='avant'");
        });
        /* ─── 3. Des chiffres à la place des mots ─── */
        await t('un métier, un nom, un lieu écrits en chiffres : la liste des métiers, l’harmonisation et les questions marchent encore', async () => {
            B.sql(`UPDATE persons SET occupation='1870' WHERE id=${I.henri}`); B.sql(`UPDATE persons SET occupation='1870.',last_name='12' WHERE id=${I.voisin}`); B.sql("INSERT INTO places(name,country) VALUES('75012','France')");
            const bad = [];
            for (const q of [{action: 'old_trades'}, {action: 'old_trades', mine: 1}, {action: 'old_trade', text: '1870'}, ...['occupation', 'last_name', 'first_name', 'place'].map(field => ({action: 'variant_groups', field})), {action: 'ask_question', q: 'Qui est né à Tulle ?'}, {action: 'ask_question', q: 'Mariages à Tulle'}]) { const r = await get(q); if (r.status !== 200) bad.push(`${JSON.stringify(q)} → ${r.status} ${r.error.slice(0, 90)}`); }
            const ask = await get({action: 'ask_question', q: 'Qui est né à 75012 ?'}); if (ask.status !== 200 && !/Je n’ai pas compris la date/.test(ask.error)) bad.push(`né à 75012 → ${ask.error.slice(0, 120)}`); // un nombre que rien n'explique : la question est refusée clairement
            assert.deepEqual(bad, []);
            const own = (await get({action: 'old_trades'})).j.trades.filter(x => /1870/.test(x.name)); assert.ok(own.some(x => x.name === '1870' && x.people >= 1), JSON.stringify(own).slice(0, 300));
            const v = (await get({action: 'variant_groups', field: 'occupation'})).j.groups.find(g => g.variants.some(x => x.value === '1870')); assert.deepEqual(v?.variants.map(x => x.value).sort(), ['1870', '1870.']);
        });
        await t('un rappel : une année à 5 chiffres ou l’an 26 sont refusés (il ne sonnait jamais, ou tout de suite)', async () => {
            const n = () => B.sql('SELECT COUNT(*) FROM standalone_reminders')[0][0], before = n(), bad = [];
            for (const d of ['12026-05-01', '20266-05-01', '0026-05-01', '2026-02-31', 'demain']) { const r = await post('save_standalone_reminder', {title: 'Écrire aux archives', reminder_due_at: d, reminder_mode: 'on', reminder_category: 'autre'}); if (r.status !== 422 || !/date du rappel/.test(r.error)) bad.push(`${d} → ${r.status} ${r.error.slice(0, 80)}`); const e = await post('update_investigation_item_reminder', {id: 2, reminder_due_at: d, reminder_mode: 'on'}); if (e.status !== 422) bad.push(`piste ${d} → ${e.status}`); }
            assert.deepEqual(bad, []); assert.equal(n(), before);
            const r = await post('save_standalone_reminder', {title: 'Écrire aux archives', reminder_due_at: '2026-12-01', reminder_mode: 'on', reminder_category: 'autre'}); assert.equal(r.status, 200, r.error);
            const task = await post('save_standalone_reminder', {title: 'Sans date', reminder_due_at: '', reminder_category: 'a_faire'}); assert.equal(task.status, 200, task.error); // « À faire » : la date reste facultative
            assert.match(JSON.stringify((await get({action: 'due_reminders'})).j.due), /01\\?\/12\\?\/2026/);
        });
        await t('le rapport de recherche écrit le titre et la note de chaque preuve (avant : « Élément sans titre »)', async () => {
            const e = await post('save_evidence', {person_id: I.pierre, title: 'L’acte de mariage de Naves', subject: 'naissance', quality: 'original', confidence: 'high', note: 'Vu en salle de lecture.'}); assert.equal(e.status, 200, e.error);
            const html = (await get({action: 'export_research_report'})).text; assert.match(html, /<h3>L’acte de mariage de Naves<\/h3>/); assert.match(html, /Vu en salle de lecture\./); assert.doesNotMatch(html, /Élément sans titre/);
            assert.match(html, /<span class="tag">Acte original<\/span>/, 'les mots de l’écran, pas les codes'); assert.doesNotMatch(html, />(original|unsourced|indirect)</); assert.doesNotMatch(html, /\b(to_explore|promising|paused)\b/);
        });

        await t('site familial : le baptême d’une fiche se lit, se corrige et s’ajoute (étiquette CHR dans l’app, BAPM dans certains fichiers)', async () => {
            const [r, e] = B.php(`require 'lib/bootstrap.php'; require_once 'lib/comptes_famille.php'; $pdo = db(); $id = (int) getenv('P'); $out = []; $ops = []; try { fc_set_event($pdo, $id, 'BAPM', ['date' => '3 mars 1851', 'place' => 'Naves'], $ops, true); $out[] = fc_fact_value($pdo, $id, 'BAPM', true, true); fc_set_event($pdo, $id, 'BAPM', ['date' => '4 mars 1851', 'place' => ''], $ops, true); $out[] = fc_fact_value($pdo, $id, 'BAPM', true, true); } catch (Throwable $x) { $out[] = $x->getMessage(); } echo 'R:' . json_encode($out);`, {P: String(I.voisin)}).split('R:'), out = JSON.parse(e || 'null');
            assert.deepEqual(out, [{date: '3 mars 1851', place: 'Naves'}, {date: '4 mars 1851', place: 'Naves'}], r); assert.deepEqual(B.sql(`SELECT t.label, e.date_text, e.year FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id=${I.voisin} AND t.gedcom_tag IN ('CHR','BAPM')`), [['Baptême', '4 mars 1851', 1851]], 'un seul baptême');
        });

        /* ─── 4. L'envoi d'un formulaire de la page (app.js, SUBMIT_GUARD et api) ─── */
        const guard = answer => { // le vrai code d'app.js, avec de faux formulaires et un faux serveur
            const src = page('app.js'), cut = (from, to) => { const a = src.indexOf(from), b = src.indexOf(to, a); assert.ok(a > 0 && b > a, from); return src.slice(a, b); };
            class Target { addEventListener(type, fn, opts) { ((this.l ??= {})[type] ??= []).push([fn, opts === true || !!opts?.capture]); } removeEventListener() {} fire(type, ev) { for (const [fn] of (this.l?.[type] || [])) { if (ev.stop) return; fn.call(this, ev); } } }
            class Form extends Target { constructor(dialog = null) { super(); this.dialog = dialog; } closest() { return this.dialog; } querySelector() { return null; } }
            const document = new Target(), window = new Target(), toasts = [], sent = []; Object.assign(document, {body: {classList: {contains: () => false}}, querySelector: () => null}); window.dispatchEvent = () => {};
            const env = {EventTarget: Target, HTMLFormElement: Form, HTMLDialogElement: class extends Target {}, document, window, location: {href: 'http://127.0.0.1/'}, performance, URL, CustomEvent, setTimeout, Promise, Date, state: {csrf: 'x'}, toast: (m, k) => toasts.push([m, k]), schedulePersonCountRefresh() {}, API_INFLIGHT: new Map(), readSlot: async () => () => {},
                fetch: async (url, init) => { sent.push([new URL(url).searchParams.get('action'), init?.method || 'GET']); return answer(sent.length); }};
            const body = cut('var versionsOuvertes=', ';') + ';\n' + cut('    function versionRenommee(', '\n') + '\n' + cut('const SUBMIT_GUARD=(()=>{', 'const NET_ERROR_MSG=') + cut("document.addEventListener('submit',event=>{const d=event.target.closest?.('dialog')", '\n') + '\n' + cut('const NET_ERROR_MSG=', '\n') + '\n' + cut('    async function api(', '\n    }\n') + '\n    }\n';
            const [api, own] = new Function(...Object.keys(env), body + '; return [api, SUBMIT_GUARD];')(...Object.values(env));
            const submit = form => { const ev = {target: form, preventDefault() {}, stopImmediatePropagation() { this.stop = true; }}; document.fire('submit', ev); form.fire('submit', ev); }; // d'abord la page (capture), puis le formulaire
            return {api, guard: own, Form, Target, submit, toasts, sent, on: e => window.fire('unhandledrejection', {reason: e})};
        };
        const wait = ms => new Promise(r => setTimeout(r, ms)), good200 = {ok: true, status: 200, json: async () => ({ok: true})}, no422 = {ok: false, status: 422, json: async () => ({error: 'Ce nom existe déjà.'})};
        await t('un double clic sur « Enregistrer » d’un formulaire de la page n’enregistre qu’une fois', async () => {
            const doors = [], G = guard(() => new Promise(r => doors.push(() => r(good200)))), form = new G.Form(); let drawn = null; // le serveur puis l'écran finissent quand l'essai le dit (pas de course contre la montre)
            form.addEventListener('submit', async () => { await G.api('save_label', {}, {method: 'POST', body: {name: 'À vérifier'}}); await new Promise(r => { drawn = r; }); });
            G.submit(form); await wait(10); G.submit(form); G.submit(form); doors[0](); for (let i = 0; i < 200 && !drawn; i++) await wait(10); G.submit(form); await wait(10); assert.equal(G.sent.length, 1, `${G.sent.length} enregistrements`);
            drawn(); await wait(40); G.submit(form); await wait(10); assert.equal(G.sent.length, 2, 'une fois fini, le formulaire resservait');
        });
        await t('fenêtre : après un refus (« Écris le titre. »), Échap demande encore avant de perdre ce qui est tapé ; rien à demander quand c’est enregistré', async () => {
            const G = guard(async () => good200), dlg = Object.assign(new G.Target(), {dataset: {dirty: '1'}, open: true, querySelectorAll: () => []}), form = new G.Form(dlg); let title = '', bad = null; form.querySelector = q => (/aria-invalid/.test(q) ? bad : null);
            form.addEventListener('submit', () => { bad = title ? null : {}; if (!title) return false; }); // comme la plupart des petites fenêtres : pas d'attente, le champ vide est marqué
            G.submit(form); await wait(20); assert.equal(dlg.dataset.dirty, '1', 'refusé : la fenêtre se fermerait sans rien demander'); G.submit(form); await wait(20); assert.equal(dlg.dataset.dirty, '1', 'refusé deux fois');
            title = 'Le moulin'; G.submit(form); await wait(20); assert.equal(dlg.dataset.dirty, '', 'accepté : rien à demander'); dlg.dataset.dirty = ''; title = ''; G.submit(form); await wait(20); assert.equal(dlg.dataset.dirty, '', 'rien n’a été tapé : rien à demander');
        });
        await t('une recherche se relance pendant que la première tourne encore', async () => {
            const G = guard(async () => { await wait(80); return good200; }), form = new G.Form(); form.addEventListener('submit', async () => { await G.api('ask_question', {q: 'a' + G.sent.length}, {signal: {}}); });
            G.submit(form); await wait(10); G.submit(form); await wait(10); G.submit(form); await wait(150); assert.equal(G.sent.length, 3);
        });
        await t('un enregistrement refusé que l’écran ne rattrape pas : un message, une seule fois', async () => {
            const G = guard(async () => no422), form = new G.Form(), un = []; const h = e => { un.push(e); G.on(e); }; process.on('unhandledRejection', h);
            try { form.addEventListener('submit', async () => { await G.api('save_label', {}, {method: 'POST', body: {}}); }); G.submit(form); await wait(60); G.api('save_branch', {}, {method: 'POST', body: {}}); await wait(60); assert.ok(un.length >= 2); assert.deepEqual(G.toasts, [['Ce nom existe déjà.', 'error']]);
                G.api('save_settings', {}, {method: 'POST', body: {}}); await wait(40); assert.equal(G.toasts.length, 1, 'les réglages gardés en arrière-plan ne disent rien'); } finally { process.off('unhandledRejection', h); }
        });
        /* ─── 5. « ↶ Annuler », échecs et textes tapés (le vrai code des écrans, sans navigateur) ─── */
        const cutOf = (src, from, to) => { const a = src.indexOf(from), b = src.indexOf(to, a + 1); assert.ok(a >= 0 && b > a, 'introuvable : ' + from.trim().slice(0, 60)); return src.slice(a, b); };
        const J = x => JSON.parse(JSON.stringify(x)), say = (s, v) => String(s).replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m));
        const uiPart = () => { const UI = {}, src = page('app-ui.js'); if (src.includes('UI.undoOnly = ')) new Function('UI', 'i18n', cutOf(src, '    UI.undoOnly = ', '    UI.openUndoHistory = '))(UI, say); return UI; };
        await t('↶ ne reprend que son geste : listes, tableaux, objets, cases de réglage (UI.undoOnly, UI.undoOnlyRaw)', () => {
            const {undoOnly: u, undoOnlyRaw: r} = uiPart(); assert.ok(u && r, 'app-ui.js');
            const same = (what, a, b) => assert.deepEqual(a, b, what);
            same('rien d’autre : exactement l’état d’avant', u([1, 2, 3], [1, 2, 3], [1, 3]), [1, 3]);
            same('supprimé, puis un autre ajouté', u([{id: 'b'}, {id: 'd'}], [{id: 'b'}], [{id: 'a'}, {id: 'b'}]), [{id: 'a'}, {id: 'b'}, {id: 'd'}]);
            same('ajouté, puis un autre écrit', u([{id: 'a', t: 'neuf'}, {id: 'n'}], [{id: 'a', t: ''}, {id: 'n'}], [{id: 'a', t: ''}]), [{id: 'a', t: 'neuf'}]);
            same('déplacé, puis un ajout', u([{id: 'b'}, {id: 'a'}, {id: 'c'}, {id: 'x'}], [{id: 'b'}, {id: 'a'}, {id: 'c'}], [{id: 'a'}, {id: 'b'}, {id: 'c'}]).map(x => x.id), ['a', 'b', 'c', 'x']);
            same('une case d’un tableau, puis une autre ligne', u([['a', 'X'], ['c', 'Y']], [['a', 'X'], ['c', 'd']], [['a', 'b'], ['c', 'd']]), [['a', 'b'], ['c', 'Y']]);
            same('un réglage enlevé, puis un autre mis', u({b: 2, c: 3}, {b: 2}, {a: 1, b: 2}), {b: 2, c: 3, a: 1});
            assert.throws(() => u({t: 'un long texte écrit après, qui dépasse quarante signes'}, {t: 'A'}, {t: 'B'}), /annule d’abord les plus récents/, 'un long texte récrit depuis n’est jamais effacé');
            same('case absente avant', r('[{"id":"a"},{"id":"b"}]', '[{"id":"a"}]', null), '[{"id":"b"}]'); same('case inchangée depuis', r('[1,2]', '[1,2]', null), null); same('case que ce geste n’a pas touchée', r('[1]', 'a', 'a'), '[1]');
            same('réglage absent avant, une forme masquée, puis une autre', r('{"hidden":["a","b"]}', '{"hidden":["a"]}', null), '{"hidden":["b"]}'); same('… puis ↷', r('{"hidden":["b"]}', null, '{"hidden":["a"]}'), '{"hidden":["a","b"]}'); same('un cadre, puis un autre', u({cadres: {p1: 1, p2: 2}}, {cadres: {p1: 1}}, {}), {cadres: {p2: 2}}); same('un élément créé puis complété part en entier', u({m: {c1: {id: 'c1', name: 'N'}}}, {m: {c1: {id: 'c1'}}}, {m: {}}), {m: {}});
        });
        const enquete = () => { // l'enregistrement d'une enquête et la case ✎ (heritage-enquete-perso.js)
            const src = page('heritage-enquete-perso.js'), DB = {1: {custom: [{id: 'c1', text: ''}, {id: 'c2', text: ''}], widths: {}}, 2: {custom: [], widths: {}}}, H = {DB, undo: [], toasts: [], down: false, UI: uiPart(), cur: {id: 1, perso: J(DB[1])}};
            H.post = async (action, d) => { await wait(20); if (H.down) throw new Error('Serveur local interrompu'); DB[d.investigation_id] = J(d.perso); };
            const api = new Function('H', `const clone = x => JSON.parse(JSON.stringify(x ?? null)), fixPerso = x => x, kiosk = () => false, T = H.say, toast = m => H.toasts.push(m), own = (p, k) => (p[k] = p[k] ?? null), get = async (op, q) => ({extras: {perso: clone(H.DB[q.id])}}), undoToast = (m, o) => H.undo.push(o), post = H.post, UI = () => H.UI; let cur = H.cur;
                ${cutOf(src, '    let saveQ = Promise.resolve();', '    /** une partie du réglage, détachée du défaut')}
                return {save, open: id => { cur = {id, perso: clone(H.DB[id])}; }};`)(Object.assign(H, {say}));
            return Object.assign(H, api);
        };
        await t('enquête : « ↶ Annuler » d’un vieux message garde tout ce qui a été écrit depuis', async () => {
            const E = enquete(); await E.save(p => { p.widths = {c1: '6'}; }, 'Largeur'); await E.save(p => { p.custom[1].text = 'Trois pages de texte'; }, 'Texte'); await E.save(p => { p.custom.push({id: 'c3', text: 'autre'}); }, 'Cadre ajouté');
            await E.undo[0].undo(); assert.deepEqual(E.DB[1], {custom: [{id: 'c1', text: ''}, {id: 'c2', text: 'Trois pages de texte'}, {id: 'c3', text: 'autre'}], widths: {}});
            await E.undo[0].redo(); assert.deepEqual(E.DB[1].widths, {c1: '6'}); await E.undo[1].undo(); await E.undo[2].undo(); await E.undo[0].undo(); assert.deepEqual(E.DB[1], {custom: [{id: 'c1', text: ''}, {id: 'c2', text: ''}], widths: {}});
        });
        await t('enquête : un changement fait pendant un enregistrement va dans SON enquête, même si une autre s’ouvre', async () => {
            const E = enquete(), x = E.save(p => { p.a = 1; }, 'A'), y = E.save(p => { p.b = 'écrit dans l’enquête 1'; }, 'B'); await wait(5); E.open(2); await x; await y;
            assert.equal(E.DB[1].b, 'écrit dans l’enquête 1'); assert.deepEqual(E.DB[2], {custom: [], widths: {}});
        });
        const fiche = () => { // les blocs d'une fiche : 🗑, ↶ (heritage-fiches.js) ; « refresh » relit la fiche sur le serveur, comme l'écran
            const src = page('heritage-fiches.js'), H = {server: {id: 7, title: 'Le moulin', blocks: ['a', 'b', 'c'].map(id => ({id, type: 'text', title: id, text: 'texte ' + id}))}, undo: [], toasts: [], down: false, say, UI: uiPart()};
            H.api = async () => J(H.server); H.post = async (action, d) => { if (H.down) throw new Error('Serveur local interrompu'); H.server = {...H.server, title: d.title, blocks: J(d.blocks)}; return {ok: true, id: H.server.id}; };
            const old = !src.includes('const putSheet = ');
            const app = page('app.js'), at = app.indexOf('    function versionLue(rev){'), lue = app.slice(at, app.indexOf('\n    }\n', at) + 7); // la vraie « version lue » de l’app (la même fiche dans deux fenêtres)
            Object.assign(H, new Function('H', `let cur = JSON.parse(JSON.stringify(H.server)), editing = true; const window = {LCNDA_UI: H.UI}, i18n = H.say, api = H.api, post = H.post, toast = m => H.toasts.push(m), S = () => ({module: 'fiches'}), versionsOuvertes = new Set(), versionRenommee = () => {}, conflictBox = async () => null, A = () => ({undoToast: (m, o) => H.undo.push(o), versionLue}), titleOf = b => b.title, typed = new Map(), renderSheet = () => {}, refresh = async () => { cur = await api(); };
                ${lue}
                ${cutOf(src, old ? '    const save = async (quiet = true' : '    const putSheet = ', '    /* Le contenu d’un bloc'.replace('’', "'"))}
                ${cutOf(src, '    async function putBlocks(', '    /** un geste dans un bloc riche')}
                const click = async (d, c = cur, i = Number(d.fiDel)) => { ${cutOf(src, 'if (d.fiDel !== undefined)', 'if (d.fiEdit !== undefined)')} };
                return {del: async i => { await click({fiDel: i}); }, now: () => cur, write: async (id, text) => { cur.blocks.find(b => b.id === id).text = text; await save(); await refresh(); }, reload: refresh};`)(H));
            return H;
        };
        await t('fiche : un bloc supprimé revient à sa place par « ↶ Annuler », avec ce qui a été écrit depuis dans les autres', async () => {
            const F = fiche(); await F.del(1); await wait(5); assert.deepEqual(F.server.blocks.map(b => b.id), ['a', 'c']); await F.write('c', 'écrit après');
            await F.undo[0].undo(); assert.deepEqual(F.server.blocks.map(b => b.text), ['texte a', 'texte b', 'écrit après']); await wait(5);
            await F.undo[0].redo(); assert.deepEqual(F.server.blocks.map(b => b.text), ['texte a', 'écrit après']);
        });
        await t('fiche : serveur coupé pendant 🗑 : le bloc reste à l’écran, pas de faux « supprimé »', async () => {
            const F = fiche(); F.down = true; await F.del(1); assert.deepEqual(F.now().blocks.map(b => b.id), ['a', 'b', 'c']); assert.equal(F.undo.length, 0, 'message « Bloc supprimé » alors que rien n’est enregistré'); assert.deepEqual(F.toasts, ['Serveur local interrompu']);
        });
        const board = () => { // les widgets du tableau de bord (app.js, app-tableau-de-bord.js) sur un faux localStorage
            const LS = new Map(), W = {LCNDA_UI: uiPart(), LCNDA_EXT: {}, LCNDA_APP: {}}, app = page('app.js'), tdb = page('app-tableau-de-bord.js');
            const localStorage = {getItem: k => (LS.has(k) ? LS.get(k) : null), setItem: (k, v) => { LS.set(k, String(v)); }, removeItem: k => { LS.set(k, null); }}, state = {module: 'dashboard', dashboardPage: 'pg_aa', dashboardBoard: '', suiviPage: ''}, undo = [];
            const add = cutOf(tdb, '        P.open({where,title,recommended,onPick:async type=>{', '\n        }});') + '\n        }});', there = tdb.includes('    function onThatPage(') ? cutOf(tdb, '    function onThatPage(', '\n    }\n') + '\n    }\n' : '';
            const cadre = cutOf(tdb, '    const dashKey=', '    function cadrePageEdit('), dup = cutOf(tdb, "{icon:'⧉',label:i18n('Dupliquer'),run:", ',\n            ...(others.length');
            const api = new Function('window', 'localStorage', 'state', 'undo', 'i18n', `let n = 0; const W = window, document = {querySelector: () => null}, CSS = {escape: x => x}, toast = () => {}, defaultDashboardBlocks = [['tasks', 'Tâches'], ['note', 'Note']], kiosk = () => false, UI = () => W.LCNDA_UI, dashboardWidgetLabel = t => t, dashboardGroupItem = x => x, applyMenuOrder = () => {}, renderDashboard = async () => {};
                const dashboardNewWidget = (type, s = {}) => ({id: s.id || type + '-n' + (++n), type, width: '6', limit: 0, config: {...(s.config || {})}}), dashboardNormalizeWidget = w => (w ? dashboardNewWidget(w.type, w) : null), undoToast = (m, o) => undo.push(o);
                ${cutOf(app, '    const CUSTOM_TAB_ID=', '    function eventsFilterSettings(')}
                ${cutOf(app, '    function undoLocalChange(', '    /** Suppression gardée dans le journal')}
                Object.assign(W.LCNDA_APP, {undoToast, undoLocalChange, dashboardSpaceDo, keepDashboardStart: typeof keepDashboardStart === 'function' ? keepDashboardStart : null});
                ${there}
                const $ = () => null, cadres = () => ({editor: (a, st, on, o) => { W.cadre = {on, o}; }, clean: x => x, isEmpty: x => !Object.keys(x || {}).length}); ${cadre}
                let clicks = []; const $$ = () => clicks.map(id => ({dataset: {deleteDashboardWidget: id}, closest: () => null, addEventListener: (t, f) => { W.click = f; }})), P = {open: o => { W.pick = o.onPick; }}, where = '', title = '', recommended = [];
                return {undoLocalChange, cadreWidget, dup: id => { const key = 'genealogie-dashboard-blocks', w = dashboardBlockSettings().widgets.find(x => x.id === id); (${dup}).run(); }, del: async id => { clicks = [id]; ${cutOf(tdb, "        $$('[data-delete-dashboard-widget]')", "        $$('[data-cancel-dashboard-widget]')")} await W.click({preventDefault() {}, stopPropagation() {}}); }, add: async t => { ${add} await W.pick(t); }, settings: dashboardBlockSettings, save: saveDashboardBlockSettings, pages: dashboardPages, savePages: saveDashboardPages};`)(W, localStorage, state, undo, say);
            const w = (id, text) => ({id, type: 'note', width: '6', limit: 0, config: {text}}); api.savePages([{id: 'pg_aa', name: 'Page A', widgets: [w('w1', 'a'), w('w2', 'b')]}, {id: 'pg_bb', name: 'Page B', widgets: [w('w3', 'mes notes'), w('w4', 'mon texte')]}], 'pg_aa');
            return {...api, W, state, undo, w, localStorage, show: () => Object.fromEntries(api.pages().pages.map(p => [p.id, p.widgets.map(x => `${x.id}=${x.config.text ?? ''}`)]))};
        };
        await t('tableau de bord : « ↶ Annuler » après avoir changé de page remet le widget dans SA page', async () => {
            const D = board(); await D.del('w1'); D.state.dashboardPage = 'pg_bb'; await D.undo[0].undo(); assert.deepEqual(D.show(), {pg_aa: ['w1=a', 'w2=b'], pg_bb: ['w3=mes notes', 'w4=mon texte']}); assert.equal(D.state.dashboardPage, 'pg_bb', 'la page affichée reste');
        });
        await t('tableau de bord : « ↶ Annuler » garde les widgets ajoutés et les textes écrits depuis', async () => {
            const D = board(); await D.del('w1'); const s = D.settings(); s.widgets.push(D.w('w5', 'nouveau')); s.widgets.find(x => x.id === 'w2').config.text = 'écrit après'; D.save(s);
            await D.undo[0].undo(); assert.deepEqual(D.show().pg_aa, ['w1=a', 'w2=écrit après', 'w5=nouveau']);
            const k = D.undo.length; await D.add('tasks'); const id = D.settings().widgets.at(-1).id; await D.del('w5'); await D.undo[k].undo(); assert.ok(!D.settings().widgets.some(x => x.id === id), 'le widget ajouté est retiré'); assert.deepEqual(D.show().pg_aa, ['w1=a', 'w2=écrit après'], 'et rien d’autre');
        });

        await t('tableau de bord jamais changé : « ↶ Annuler » d’un widget dupliqué garde ce qui a été rangé et écrit ensuite', async () => {
            const D = board(); D.localStorage.removeItem('genealogie-dashboard-blocks'); D.state.dashboardPage = ''; assert.deepEqual(D.settings().widgets.map(x => x.id), ['tasks-defaut', 'note-defaut'], 'la disposition de départ');
            D.dup('note-defaut'); const s = D.settings(); assert.equal(s.widgets.length, 3); s.widgets.reverse(); s.widgets.find(x => x.id === 'note-defaut').config.text = 'écrit après'; D.save(s);
            await D.undo.at(-1).undo(); assert.deepEqual(D.settings().widgets.map(x => `${x.id}=${x.config.text ?? ''}`), ['note-defaut=écrit après', 'tasks-defaut=']); await D.undo.at(-1).redo(); assert.equal(D.settings().widgets.length, 3);
            const C = board(); C.localStorage.removeItem('genealogie-dashboard-blocks'); C.state.dashboardPage = ''; C.cadreWidget('note-defaut'); assert.equal(C.localStorage.getItem('genealogie-dashboard-blocks'), null, 'rien n’est écrit tant que rien ne change'); C.W.cadre.on({bw: 2}); C.W.cadre.o.onClose({bw: 2}, true);
            const c = C.settings(); assert.deepEqual(c.widgets[1].config, {cadre: {bw: 2}}); c.widgets.reverse(); C.save(c); await C.undo.at(-1).undo(); assert.deepEqual(C.settings().widgets.map(x => [x.id, x.config]), [['note-defaut', {}], ['tasks-defaut', {}]], 'le cadre part, le rangement reste');
            const Z = board(); Z.state.module = 'suivi'; Z.W.LCNDA_EXT.suivi = {defaultPages: () => [{id: 'pg_suivi', name: 'Vue générale', widgets: [Z.w('v1', 'a'), Z.w('v2', 'b')]}]};
            Z.undoLocalChange('Bloc dupliqué.', ['genealogie-suivi-blocks'], () => { const s2 = Z.settings(); s2.widgets.push(Z.w('v3', 'copie')); Z.save(s2); }); const z = Z.settings(); z.widgets[0].config.text = 'écrit après'; Z.save(z); await Z.undo.at(-1).undo(); assert.deepEqual(Z.settings().widgets.map(x => `${x.id}=${x.config.text}`), ['v1=écrit après', 'v2=b'], 'Suivi');
        });
        await t('mes critères de recherche : « ↶ Annuler » d’une suppression garde le critère créé ensuite', () => {
            const src = page('app-tout-chercher-mon.js'), LS = new Map(), undo = [], fix = src.includes('const undoSave = ');
            const M = new Function('localStorage', 'undo', 'i18n', 'window', `const KEY = 'k', norm = x => ({...x}), kiosk = () => false, T = i18n, toast = () => {}, changed = () => {}, label = x => x.name, slugOf = x => x, A = () => ({undoToast: (m, o) => undo.push(o)}), UI = () => ({}), C = () => null;
                ${cutOf(src, '    function items() {', '    const label = x => ')}
                ${cutOf(src, fix ? '    /** ↶ / ↷ : seulement ce geste' : '    function update(slug, mut, msg) {', '    const setHidden = ')}
                ${cutOf(src, '    function duplicate(x) {', '    function filterHint(x)')}
                return {items, save, remove, duplicate, update};`)({getItem: k => LS.get(k) ?? null, setItem: (k, v) => LS.set(k, v)}, undo, say, {LCNDA_UI: uiPart()});
            M.save([{id: 'm1', slug: 'tisserands', name: 'tisserands'}, {id: 'm2', slug: 'marins', name: 'marins'}]); M.remove(M.items()[0]); M.duplicate(M.items()[0]); M.update('marins', x => { x.name = 'marins de Brest'; }, 'renommé');
            undo[0].undo(); assert.deepEqual(M.items().map(x => x.name), ['tisserands', 'marins de Brest', 'marins (2)']); undo[1].undo(); assert.deepEqual(M.items().map(x => x.name), ['tisserands', 'marins de Brest']);
        });
        await t('un bouton n’est jamais laissé grisé parce que « e.currentTarget » est relu après une attente (il vaut alors null)', () => {
            const late = f => { // dans un gestionnaire async (e) => {…} : e.currentTarget après la première instruction qui attend
                const src = page(f), out = [], re = /async\s*(?:\(\s*(\w+)[^)]*\)|(\w+))\s*=>\s*\{/g; let m;
                while ((m = re.exec(src))) { const v = m[1] || m[2], from = m.index + m[0].length; let i = from, d = 1; for (; i < src.length && d && i - from < 20000; i++) { if (src[i] === '{') d++; else if (src[i] === '}') d--; } const body = src.slice(from, i), w = body.search(/\bawait\b/); if (w < 0) continue;
                    let k = w, q = 0; for (; k < body.length; k++) { if ('([{'.includes(body[k])) q++; else if (')]}'.includes(body[k])) { if (!q) break; q--; } else if (body[k] === ';' && !q) break; } // la fin de l'instruction attendue : ses arguments sont lus avant l'attente
                    const c = body.slice(k).search(new RegExp('\\b' + v + '\\.currentTarget')); if (c < 0) continue; const between = body.slice(k, k + c); if (!new RegExp('(?:\\(|\\b)' + v + '\\s*(?:\\)|,[^)]*\\))?\\s*=>').test(between)) out.push(`${f}:${src.slice(0, from + k + c).split('\n').length}`); }
                return out; };
            assert.deepEqual(['app-archives.js', 'app-liens-outils.js', 'app-listes-maj.js', 'heritage-connexions.js', 'heritage-enquete-perso.js', 'heritage-fiches.js', 'app.js'].flatMap(late), []);
        });

        await t('« 🌳 Lier un morceau… » (Sa musique, fiche d’une personne) ouvre sa fenêtre avec le nom ; « Les vieux mots des actes » explique les mots reconnus', async () => {
            const mus = cutOf(page('app-musique.js'), "    const REASON = {favorite: '⭐'", '\n    });\n') + '\n    });\n', ext = {musiqueUI: {linkDialog: o => { ext.asked = o; }}}; let click = null;
            const h = {dataset: {mmPerson: '7'}, isConnected: true, closest: () => ({hidden: true}), addEventListener: (k, f) => { click = f; }}, on = {dataset: {}, hasAttribute: k => k === 'data-mmp-link'};
            new Function('ext', 'document', 'A', 'window', `const RO = () => false, T = x => x, esc = x => x, ensure = async () => true, play = () => {}, open = () => {};\n${mus}`)(ext, {querySelectorAll: () => [h]}, () => ({api: async () => ({lib: true, tracks: [], links: []})}), {LCNDA_APP: {empty: String}});
            ext.afterPerson.at(-1)({person: {id: 7, first_name: 'Henri', last_name: 'MAZAUD'}}); await wait(20); await click({target: {closest: () => on}}); assert.deepEqual(ext.asked, {personId: 7, personName: 'Henri MAZAUD'});
            const W = {LCNDA_EXT: {}, LCNDA_AIDE_LECTURE: {tresorWords: () => [['laboureur', 'paysan qui a sa charrue']]}}; new Function('window', page('heritage-tresors-decouvrir.js'))(W);
            const el = {}, host = {set innerHTML(v) {}, querySelector: q => (el[q] ??= {value: '', addEventListener(k, f) { this.on = f; }})}; await W.LCNDA_EXT.tresorFeatures.find(x => x.key === 'vieux-mots').render(host, {tree: async () => ({people: []}), esc: x => String(x)});
            el['[data-w-in]'].value = 'feu Antoine Martin, laboureur'; el['[data-w-in]'].on(); assert.match(el['[data-w-out]'].innerHTML, /laboureur — paysan qui a sa charrue/);
        });

        await t('réglages retenus sur l’ordinateur : « ↶ Annuler » ne reprend que son geste', async () => {
            const D = board(), K = 'genealogie-essai', put = v => D.localStorage.setItem(K, JSON.stringify(v)), now = () => D.localStorage.getItem(K);
            D.undoLocalChange('1', [K], () => put(['a'])); D.undoLocalChange('2', [K], () => put(['a', 'b'])); const n = D.undo.length;
            await D.undo[n - 2].undo(); assert.equal(now(), '["b"]', 'ce qui a été ajouté ensuite reste'); await D.undo[n - 2].redo(); assert.deepEqual(JSON.parse(now()).sort(), ['a', 'b']); await D.undo[n - 1].undo(); await D.undo[n - 2].undo(); assert.equal(now(), null, 'comme au départ');
        });
        await t('demander un texte (askText) : plusieurs lignes, ce qu’on demande, et un texte trop long se dit sans fermer la fenêtre', async () => {
            const toasts = [], html = []; let dlg;
            const ask = new Function('document', 'toast', 'i18n', 'escapeHtml', `${cutOf(page('app.js'), '    function askText({', '    /** ✅ Confirmation au style')}\n return askText;`)({body: {appendChild() {}}, createElement: () => { const on = {}, box = () => ({value: '', on: {}, addEventListener(k, f) { this.on[k] = f; }, focus() {}, select() {}}), field = box(), form = box(), ok = box();
                return dlg = {field, form, open: true, set innerHTML(h) { html.push(h); }, querySelector: q => (q === 'form' ? form : q === '[data-ask-ok]' ? ok : field), querySelectorAll: () => [], addEventListener: (k, f) => { on[k] = f; }, remove() {}, showModal() {}, close() { this.open = false; on.close(); }}; }}, m => toasts.push(m), say, String);
            const enter = v => { dlg.field.value = v; dlg.form.on.submit({preventDefault() {}}); };
            const one = ask({title: 'Titres', label: 'Un titre par ligne', value: 'Un\nDeux', multiline: true}); assert.match(html.at(-1), /Un titre par ligne\s*<textarea name="answer"/); enter('Un\nDeux\nTrois'); assert.equal(await one, 'Un\nDeux\nTrois');
            const two = ask({title: 'Texte', value: '', max: 5}); assert.match(html.at(-1), /<input name="answer"/); enter('beaucoup trop long'); assert.ok(dlg.open, 'la fenêtre reste ouverte'); assert.match(toasts.join(), /Texte trop long \(18 signes\) : 5 au plus/); enter('court'); assert.equal(await two, 'court');
        });
        await t('dépouillement : une ligne de transcription supprimée revient à l’écran par « ↶ Annuler » ; un texte tapé n’est jamais remplacé par l’ancien', async () => {
            const H = {undo: [], toasts: [], shown: [], here: true, down: false, D: {row: {id: 4}, lines: [{id: 1, line_number: 1, page_number: '1', content: 'l’an mil sept cent'}, {id: 2, line_number: 2, page_number: '1', content: 'le dix mars'}]}, DB: {}, n: 9}, el = {};
            H.post = async (a, d) => { await wait(15); if (H.down) throw new Error('Serveur local interrompu'); if (/^delete/.test(a)) { delete H.DB[d.id]; return {}; } const id = d.id || ++H.n; H.DB[id] = d.content; return {result: {id}}; };
            const run = new Function('H', 'el', `let D = H.D; const s = {}, p = {number: '1'}, r = D.row, lines = D.lines, post = H.post, toast = m => H.toasts.push(m), autosize = () => {}, A = () => ({undoToast: (m, o) => H.undo.push(o)}), document = {querySelector: () => (H.here ? {} : null)};
                const body = {isConnected: true, querySelectorAll: () => lines.map(l => ({dataset: {dpLine: l.id}, querySelector: q => (el[q + l.id] = {value: l.content, on: {}, addEventListener(k, f) { this.on[k] = f; }})}))}, paint = () => { body.isConnected = false; H.shown = D.lines.map(l => l.content); };
                ${cutOf(page('heritage-depouillements.js'), '        const lineSave = async (el, l) => {', "        const nl = body.querySelector('[data-dp-lnew]');")}
                return {paint, other: () => { D = {row: {id: 5}, lines: [{id: 50, line_number: 1, page_number: '1', content: 'un autre registre'}]}; paint(); }};`)(H, el);
            const ta = el['[data-dp-ltext]1']; ta.value = 'l’an mil sept cent douze'; const saving = ta.on.blur(); run.paint(); assert.equal(H.shown[0], 'l’an mil sept cent douze', 'redessiné pendant l’enregistrement : le texte tapé'); await saving; assert.equal(H.DB[1], 'l’an mil sept cent douze');
            H.down = true; ta.value = 'perdu ?'; await ta.on.blur(); H.down = false; assert.deepEqual(H.toasts, ['Serveur local interrompu']); await ta.on.blur(); assert.equal(H.DB[1], 'perdu ?', 'un enregistrement raté repart au passage suivant');
            await el['[data-dp-ldel]2'].on.click(); assert.deepEqual(H.shown, ['perdu ?']); await H.undo[0].undo(); assert.deepEqual(H.shown, ['perdu ?', 'le dix mars'], 'remise ET montrée'); await H.undo[0].redo(); assert.deepEqual(H.shown, ['perdu ?']);
            run.other(); await H.undo[0].undo(); assert.deepEqual(H.shown, ['un autre registre'], 'jamais dans le dépouillement ouvert entre-temps');
        });
        await t('transcription : « ↶ Annuler » d’un texte fusionné ou réparti en pages ne remplace jamais ce qui a été tapé depuis', () => {
            const src = page('heritage-transcribe.js'), H = {undo: [], area: {value: ''}}, api = new Function('H', 'i18n', `const area = H.area, t = {data: {zones: [], people: [], reviewed: [], noms: []}}, findBar = {hidden: true}, nop = () => {}, flushCommit = nop, touch = nop, drawZones = nop, paintPeople = nop, versionBefore = nop, status = nop, snap = nop, paintMirror = nop, runDetect = nop, BK = null, A = () => ({undoToast: (m, o) => H.undo.push(o)}), reorderText = x => { area.value = x.body; }; let before = '', selZone = null, txFix = [];
                ${cutOf(src, '        const snapText = ', '        /** juste avant un gros changement')}
                ${cutOf(src, '        function applyPages({body, remap}', '\n        }\n')}\n}
                return {applyPages, merge: ${cutOf(src, '(txt, label) => { versionBefore(label); const was', '});\n        }')}};`)(H, say);
            for (const [what, go] of [['fusion', () => api.merge('L’an mil sept cent douze', 'x')], ['pages', () => api.applyPages({body: '— page 1 —\nL’an mil sept cent'}, 'v', 'm')]]) {
                H.area.value = 'L’an mil sept cent'; H.undo.length = 0; go(); const made = H.area.value, {undo, redo} = H.undo[0], typed = made + '\net le dix mars'; assert.notEqual(made, 'L’an mil sept cent');
                H.area.value = typed; let said = ''; try { undo(); } catch (e) { said = e.message; } assert.equal(H.area.value, typed, what + ' : ce qui a été tapé reste'); assert.match(said, /d’autres changements ont suivi/);
                H.area.value = made; undo(); assert.equal(H.area.value, 'L’an mil sept cent'); redo(); assert.equal(H.area.value, made); undo(); assert.equal(H.area.value, 'L’an mil sept cent', what);
            }
        });
        await t('un téléchargement fini ou « ↶ Annuler » ne dessine jamais la page des réglages par-dessus un autre écran', async () => {
            const met = page('heritage-meteo.js'), at = met.includes('        const redraw = () => { if (ws.querySelector(') ? '        const redraw = () => {' : '        const refresh = async () => {', n = {met: 0, el: 0, jv: 0, undo: []};
            const M = new Function('n', `let st = {}, dlRedraw, dlRefresh; const ws = {querySelector: () => null}, api = async () => ({files: {}}), statusErr = () => {}, cache = new Map(), draw = () => { n.met++; };\n${cutOf(met, at, '        // ce qui est en ligne')}\n return {dlRedraw, dlRefresh};`)(n);
            M.dlRedraw(); await M.dlRefresh(); assert.equal(n.met, 0, 'météo : la page redessinée par-dessus un autre écran');
            new Function('n', 'i18n', `const on = true, A = () => ({undoToast: (m, o) => n.undo.push(o)}), save = () => {}, settings = () => ({}), register = () => {}, draw = () => { n.el++; }, redraw = () => {};\n${cutOf(page('heritage-elections.js'), '                A().undoToast?.(on ? ', '\n            });')}`)(n, say); await n.undo[0].undo(); assert.equal(n.el, 0, 'élections');
            new Function('n', 'T', `const e = {target: {closest: () => true}}, JV = () => ({KEY: 'k', reset() {}, apply() {}}), localStorage = {getItem: () => '{}', setItem() {}}, isHere = () => false, draw = () => { n.jv++; }, A = () => ({undoToast: (m, o) => n.undo.push(o)});\n${cutOf(page('app-je-veux-ui.js'), "            if (e.target.closest('[data-jv-reset]'))", "            if (e.target.closest('[data-jv-clear]'))")}`)(n, say); await n.undo[1].undo(); assert.equal(n.jv, 1, 'je veux');
            assert.doesNotMatch(page('app.js'), /again=\(\)=>renderInvestigationDetail\(/, 'piste d’enquête');
            for (const [f, tab, from, to] of [['heritage-more.js', 'cousin_vault', '        const rerender = () => ', '\n'], ['heritage-controle.js', 'controle_seuils', '                const again = () => ', '\n'], ['heritage-transmettre.js', 'transmettre', '                    undoToast(cur.reminder ? ', '\n']]) {
                const src = page(f); let drawn = 0; if (!src.includes(from)) { assert.fail(`${f} : la page « ${tab} » dessinée sans regarder l’écran`); } const st = {module: 'personnes', maintenanceTab: tab, workspaceToken: 0}, got = {};
                new Function('S', 'ext', 'got', 'T', `const post = async () => ({}), cur = {}, before = {}, remId = 0, undoToast = (m, o) => { got.f = o.undo; }; ${cutOf(src, from, to)}\n if (!got.f) got.f = typeof rerender === 'function' ? rerender : again;`)(() => st, {maintenance: {[tab]: () => { drawn++; }}}, got, say);
                await got.f(); assert.equal(drawn, 0, `${tab} : dessinée par-dessus une fiche`); st.module = 'maintenance'; await got.f(); assert.equal(drawn, 1, `${tab} : redessinée quand on y est`);
            }
            { // éditeur de widgets et de graphiques : ligne retirée d’un tableau, puis ↶ depuis une fiche ; widget supprimé, puis ↶ pendant qu’on en modifie un autre
                const src = page('heritage-widgets.js'), st = {module: 'maintenance', maintenanceTab: 'widget_editor', workspaceToken: 4}, got = {}; let drawn = 0;
                const E = new Function('S', 'got', 'renderEditor', `let editing = {id: 'a'}; const isCurrent = t => t === S().workspaceToken && S().module === 'maintenance', root = editing, token = 4;\n${cutOf(src, '        const again = () => ', '\n')}\n return {again, leave: () => { editing = null; }};`)(() => st, got, () => { drawn++; });
                E.again(); assert.equal(drawn, 1, 'éditeur affiché : redessiné'); st.module = 'personnes'; st.workspaceToken = 5; E.again(); assert.equal(drawn, 1, 'éditeur de widgets dessiné par-dessus une fiche'); st.module = 'maintenance'; E.leave(); E.again(); assert.equal(drawn, 1, 'brouillon déjà quitté');
                const L = new Function('S', 'got', 'i18n', 'backToList', `let editing = null; const mode = 'widgets', posed = null, d = {}, KEY = 'k', drop = () => {}, A = () => ({undoLocalChange: (m, k, f, r) => { got.r = r; }});\n${cutOf(src, '            if (!posed && A().undoLocalChange)', '\n')}\n return {edit: v => { editing = v; }};`)(() => st, got, say, () => { drawn++; });
                got.r(); assert.equal(drawn, 2, 'liste affichée : redessinée'); L.edit({id: 'b'}); got.r(); assert.equal(drawn, 2, 'un widget en cours de modification est gardé'); L.edit(null); st.module = 'listes'; got.r(); assert.equal(drawn, 2, 'liste des widgets dessinée par-dessus une autre');
            }
            { // Mes trésors : 🗑, ⧉ et le nom, puis ↶ depuis une fiche
                const src = page('heritage-tresors-mes-atelier.js'); let drawn = 0, here = true; const after = [], ws = {querySelector: () => (here ? {} : null)};
                const run = new Function('M', 'A', 'manage', 'ws', `const id = 3, i18n = x => x, esc = x => x, createItem = async () => ({id: 4, name: 'copie'}), draftFrom = () => ({}); ${src.includes('    const manageHere = ') ? cutOf(src, '    const manageHere = ', '\n') : ''}\n return async b => {\n${cutOf(src, "            if (b.dataset.tmMdup)", "            if (b.dataset.tmMren)")}\n};`)(() => ({byId: () => ({name: 'Le coffre'}), keyOf: () => 'k', remove: async (x, o) => { after.push(o.after); }}), () => ({$: () => ws, undoToast: (m, o) => { after.push(o.undo); }}), () => { drawn++; }, ws);
                await run({dataset: {tmMdel: '3'}}); after[0](); assert.equal(drawn, 1, 'page affichée : redessinée'); here = false; after[0](); assert.equal(drawn, 1, '« Mes trésors » dessiné par-dessus une fiche');
                here = true; await run({dataset: {tmMdup: '3'}}); drawn = 0; here = false; await after[1](); after[2](); assert.equal(drawn, 0, '⧉ puis ↶ : dessiné par-dessus une fiche');
            }
        });

        for (const only of ['', 'Mes listes ⧉']) await t(only ? 'Mes listes › « ⧉ Dupliquer » : un double clic ne fait qu’une copie' : 'double et triple clic sur un bouton qui crée tout de suite : une seule fiche, un seul rappel, une seule étape ; ensuite le bouton resservait', async () => {
            const any = new Proxy(function () {}, {get: (o, k) => (k === Symbol.toPrimitive ? () => '1' : k === 'then' ? undefined : k === Symbol.iterator ? function* () { /* vide */ } : any), apply: () => any, set: () => true});
            const clicks = async (f, from, to, sel, scope = {}, data = '0') => { // le vrai morceau de code, tout le reste est neutre ; trois clics de suite, puis un quatrième plus tard
                const n = {all: 0}, call = async () => { n.all++; await wait(8); return {id: 5, result: {id: 5}, plan: {}}; }, b = {disabled: false, dataset: new Proxy({}, {get: () => data}), closest: q => (q === sel || q === 'button' ? b : q.includes('vf-page') ? b : null)};
                const names = {post: call, api: call, A: () => new Proxy({}, {get: (o, k) => (k === 'api' ? call : any)}), W: new Proxy({}, {get: (o, k) => (k === 'post' ? call : k === 'res' ? x => x : any)}), b, t: b, ...scope}, real = /^(Number|String|Date|Math|Object|Array|JSON|Promise|WeakSet|undefined|Boolean|setTimeout)$/;
                const run = new Function('scope', `with (scope) { return async e => {\n${cutOf(page(f), from, to)}\n}; }`)(new Proxy(names, {has: (o, k) => typeof k === 'string' && !real.test(k), get: (o, k) => (k === Symbol.unscopables ? undefined : k in o ? o[k] : any), set: () => true}));
                const once = () => { if (!b.disabled) run({target: b, currentTarget: b}).catch(() => {}); }; once(); once(); once(); await wait(60); const first = n.all; b.disabled = false; once(); await wait(40); return [first, n.all - first];
            };
            const cases = [['heritage-livrets.js', page('heritage-livrets.js').includes('const make = fs') ? '                    const make = fs' : "                    if (fs && e.target.closest('[data-bk-create]'))", '\n                });\n            },', '[data-bk-create]', {readSlot: () => ({written_name: 'Jean MAZAUD'})}],
                ['heritage-fiches.js', '            if (d.fiUse !== undefined)', '            if (d.fiDelete !== undefined)', 'button', {d: {fiUse: ''}, c: {}}],
                ['heritage-idees36-a.js', "                const pb = e.target.closest('[data-i36-blank-piste]')", '\n            });\n    function registerBlock()', '[data-i36-blank-piste]', {r: {gaps: [{a: 1880, b: 1890, ideas: []}]}}],
                ['app-liens-outils2.js', '                const gid = Number(b.dataset.lio2Gadd)', '\n            }));'], ['heritage-recueil-sens.js', '            const n = d.notes[Number(b.dataset.rsnGap)]', '\n        }));', 'button', {d: {notes: [{from: 1880, to: 1881}]}}],
                ['app-colis.js', "            const b = e.target.closest('[data-cl-btn]'); if (!b) return;", '\n        });', '[data-cl-btn]', {dlg: {querySelector: () => ({value: '3'}), close() {}}}, 'ok'],
                ['heritage-dna.js', page('heritage-dna.js').includes('|| 0), b = e.currentTarget') ? 'const L = leeds(Number(filt().kit) || 0), b' : 'const L = leeds(Number(filt().kit) || 0);\n            try {', ' });\n    }};', 'button', {leeds: () => ({clusters: [{seed: {name: 'Jeanne', cm: 40}, members: [{id: 1}]}]}), data: {groups: []}, filt: () => ({kit: 1}), PALETTE: ['#0066cc']}, '0', 2], // un groupe et ses membres
                ['heritage-inattendues-2b-plus.js', page('heritage-inattendues-2b-plus.js').includes('const note = e.target') ? '            const note = e.target' : "            if (e.target.closest('[data-i2b-carnet]')", "\n            if (e.target.closest('[data-i2b-songs]'))", '[data-i2b-carnet]', {sc: {notes: []}, t: x => x}],
                ['heritage-tresors-lot32b.js', "            try { const r = W.res(await W.post('save_press_ad'", '\n    }\n', '[data-lv-ad]']];
            if (only) cases.splice(0, cases.length, ['heritage-more.js', (g => (page('heritage-more.js').includes(g) ? g : g.slice(g.indexOf('\n') + 1)))('            const b = e.currentTarget; if (b._busy) return; b._busy = true; // double clic : une seule copie\n            try {\n                const r = await api(\'save_my_list\', {}, {method: \'POST\', body: {id: 0, name: `${L.name} (copie)`'), '\n        });', 'button', {L: {name: 'Ma liste'}, data: {rows: []}}]);
            const wrong = []; for (const [f, from, to, sel, scope, data, per = 1] of cases) {
                const T0 = f === 'heritage-tresors-lot32b.js' ? page(f).split('\n').findIndex(l => l.includes("e.target.closest('[data-lv-ad]')")) : -1; // tout l'écouteur, tel qu'il est
                if (T0 >= 0) { const l = page(f).split('\n').slice(T0, T0 + 5).join('\n'), n = {k: 0}, b = {closest: q => (q === '[data-lv-ad]' ? b : null)}; let h; new Function('host', 'ro', 'c', 'W', 'T', 'i18n', l)({addEventListener: (k, g) => { h = g; }}, () => false, {last: {person: {id: 1}}}, {post: async () => { n.k++; await wait(8); return {id: 1}; }, res: x => x, undo() {}}, {name: () => '', toast() {}}, say); h({target: b}); h({target: b}); await wait(40); if (n.k !== 1) wrong.push(`${f} : ${n.k} créations pour un double clic`); h({target: b}); await wait(20); continue; }
                const [first, later] = await clicks(f, from, to, sel || 'button', scope, data); if (first !== per) wrong.push(`${f} : ${first / per} créations pour un triple clic`); if (later !== per) wrong.push(`${f} : le bouton ne sert plus (${later})`);
            }
            assert.deepEqual(wrong, []);
        });
        await t('Personnes, serveur arrêté : la colonne dit la panne (elle restait sur « Chargement… ») ; une liste déjà là n’est pas effacée', async () => {
            const L = {innerHTML: 'Chargement…', rows: null, querySelector: () => L.rows}, load = new Function('state', 'api', '$', 'emptyState', `let peopleSeq = 0; const animalsTabOn = () => false, baseMode = () => 'family', peopleFilterParams = () => ({});\n${cutOf(page('app.js'), '    async function loadPeople() {', '\n    }\n')}\n    }\n return loadPeople;`)({personTab: 'all', people: []}, async () => { throw new Error('Pas de connexion'); }, () => L, o => o.text);
            await assert.rejects(load(), /Pas de connexion/); assert.equal(L.innerHTML, 'Pas de connexion'); Object.assign(L, {innerHTML: 'Pierre MAZAUD', rows: {}}); await assert.rejects(load()); assert.equal(L.innerHTML, 'Pierre MAZAUD');
        });
        await t('un écran dont la lecture échoue montre la panne et « Recharger », jamais un rond sans fin ni une page vide', async () => {
            const src = page('app.js'), end = cutOf(src, "            $('#workspace > [data-ws-snap]')?.remove();", '            state.hasRendered=true;'), run = new Function('$', 'SUBMIT_GUARD', 'errorState', end), bad = new Error('Pas de connexion');
            const left = (error, screen) => { const ws = {innerHTML: screen, get firstElementChild() { return this.innerHTML ? {} : null; }}; run(q => (q === '#workspace' ? ws : /loading-screen/.test(q) && /loading/.test(ws.innerHTML) ? {} : null), {readError: error}, e => 'ERREUR ' + e.message); return ws.innerHTML; };
            assert.equal(left(bad, '<loading>'), 'ERREUR Pas de connexion', 'rond sans fin'); assert.equal(left(bad, ''), 'ERREUR Pas de connexion', 'page vide'); assert.equal(left(bad, 'Mon agenda'), 'Mon agenda'); assert.equal(left(null, '<loading>'), '<loading>', 'encore en train de lire');
            const G = guard(async () => { throw new TypeError('Failed to fetch'); }); await assert.rejects(G.api('calendar'), /Pas de connexion/); assert.match(String(G.guard.readError?.message), /Pas de connexion/); await assert.rejects(G.api('save_label', {}, {method: 'POST', body: {}}));
        });
        await t('Mes trésors, l’atelier : ⌘Z défait le dernier geste du trésor, pas la dernière modification d’une fiche', () => {
            const src = page('heritage-tresors-mes-atelier.js'), on = {window: [], document: []}, did = [], ear = who => ({addEventListener: (k, f, c) => { if (k === 'keydown') on[who].push([f, c === true || !!c?.capture]); }});
            const body = {nodeType: 1, closest: () => null}, input = {nodeType: 1, closest: q => (/input/.test(q) ? input : null)}, root = {isConnected: true, offsetParent: {}, contains: x => x === input}, doc = Object.assign(ear('document'), {body, querySelector: () => null});
            new Function('window', 'document', 'S', 'undo', 'redo', src.includes("window.addEventListener('keydown', e => {\n        if (!S?.root") ? cutOf(src, "    window.addEventListener('keydown', e => {\n        if (!S?.root", "    window.addEventListener('hashchange'") : cutOf(src, "    document.addEventListener('keydown', e => {\n        if (!S?.root", "    window.addEventListener('hashchange'"))(ear('window'), doc, {root}, () => did.push('trésor'), () => did.push('trésor refait'));
            on.document.unshift([e => { if (e.stop) return; did.push('fiche'); e.stop = true; }, true]); // app.js : ⌘Z sur document, en capture
            const press = (target, more = {}) => { const e = {target, key: 'z', metaKey: true, preventDefault() {}, stopPropagation() { this.stop = true; }, ...more}; for (const [who, cap] of [['window', true], ['document', true], ['document', false], ['window', false]]) for (const [f, c] of on[who]) if (c === cap && !e.stop) f(e); };
            press(body); press(body, {shiftKey: true}); assert.deepEqual(did, ['trésor', 'trésor refait']); did.length = 0; root.offsetParent = null; press(body); assert.deepEqual(did, ['fiche'], 'un autre écran : le raccourci de l’app'); did.length = 0; root.offsetParent = {}; press(input); assert.notEqual(did[0], 'trésor', 'dans une case : le ⌘Z de la case');
        });
        await t('Trésors : un nouvel élément enregistré par un double clic n’est écrit qu’une fois ; un élément déjà gardé se réenregistre à chaque fois', async () => {
            const sent = [], once = new Function(`const onceInflight = new Map();\n${cutOf(page('app.js'), '    function onceAtATime(', '\n')}\n return onceAtATime;`)(), T = {post: async (a, b) => { sent.push(b.item); await wait(10); return {id: 7}; }};
            Object.assign(T, new Function('T', 'A', `return {${cutOf(page('heritage-tresors.js'), '        save: item => ', '\n        remove: ')}\n};`)(T, () => ({once}))); const air = () => ({kind: 'tune', title: 'La berceuse'});
            const ids = await Promise.all([T.save(air()), T.save(air()), T.save({kind: 'tune', title: 'Une autre'})]); assert.deepEqual(sent.map(x => x.title), ['La berceuse', 'Une autre']); assert.deepEqual(ids.map(r => r.id), [7, 7, 7]);
            await T.save(air()); assert.equal(sent.length, 3, 'plus tard, on peut en refaire un pareil'); await Promise.all([T.save({id: 7, ...air()}), T.save({id: 7, ...air()})]); assert.equal(sent.length, 5);
        });
        await t('préparer une annonce : deux enregistrements qui se croisent n’en font qu’une ; fenêtre fermée serveur coupé : un message', async () => {
            const src = page('heritage-annonce.js'), H = {sent: [], toasts: [], down: false, n: 0}, dlg = {addEventListener(k, f) { this.on = f; }, remove() {}}, st = {id: 0, scope: 'inv', ref: 4, draft: {title: 'a'}, dlg};
            const W = new Function('H', 'dlg', `let S = null; const toast = m => H.toasts.push(m), refreshBlocks = () => {}, renderOutputs = () => {}, post = async (a, d) => { H.sent.push([d.id, d.draft.title]); await new Promise(r => setTimeout(r, 20)); if (H.down) throw new Error('Serveur local interrompu'); return {annonce: {id: d.id || ++H.n}}; };\n${cutOf(src, '    let saveTimer = 0', '    async function savePlaces(')}\n${cutOf(src, "        dlg.addEventListener('close', () => { const st = S;", '\n')}\n return {open: x => { S = x; }, saveNow, saveSoon};`)(H, dlg);
            W.open(st); const one = W.saveNow(); st.draft = {title: 'ab'}; const two = W.saveNow(); await Promise.all([one, two]); assert.equal(H.n, 1, 'deux annonces créées pour une'); assert.deepEqual(H.sent.pop(), [1, 'ab'], 'le dernier texte');
            H.down = true; st.draft = {title: 'abc'}; W.saveSoon(); dlg.on(); await wait(60); assert.deepEqual(H.toasts, ['Serveur local interrompu']);
        });
        await t('agrandissement d’une image : « Utiliser comme portrait » s’enregistre pour la personne dont on regarde les images, même après « retour arrière »', async () => {
            const src = page('app.js'), state = {currentPersonId: 8, module: 'personnes'}, sent = [], shown = [], el = () => ({style: {}, dataset: {}, open: true, close() {}, showModal() {}});
            const P = new Function('state', 'api', 'selectPerson', '$', 'toast', `const renderLightboxItem = () => {}, normalizedMediaType = () => 'image';\n${cutOf(src, '    function openLightbox(', '    function mediaCompareThumb(')}\n${cutOf(src, src.includes('    const portraitPerson=') ? '    const portraitPerson=' : '    async function setCurrentPortrait(', '\n    async function removeCurrentPortrait(')}\n${cutOf(src, '    async function removeCurrentPortrait(', '\n')}\n return {openLightbox, setCurrentPortrait, removeCurrentPortrait};`)(state, async (a, q, o) => { sent.push([o.body.person_id, o.body.media_id]); }, async id => { shown.push(id); }, el, () => {});
            P.openLightbox([{id: 5}], 0); await P.setCurrentPortrait(); P.openLightbox([{id: 6}], 0); state.currentPersonId = 11; await P.setCurrentPortrait(); await P.removeCurrentPortrait();
            assert.deepEqual(sent, [[8, 5], [8, 6], [8, '']]); assert.deepEqual(shown, [8], 'la fiche ouverte entre-temps reste à l’écran');
        });
        await t('page quittée ou fenêtre fermée juste après avoir tapé : les mots s’enregistrent dans LEUR fiche ; un échec se dit et se retente', async () => {
            const sent = [], toasts = []; let down = false; const post = async (a, d) => { if (down) throw new Error('Serveur local interrompu'); sent.push(d); return {}; }, fast = f => setTimeout(f, 5);
            const ta = {addEventListener(k, f) { this.on = f; }}, S = {ro: false, inq: {id: 3}, dlg: {querySelector: () => ta}};
            const son = new Function('S0', 'post', 'toast', 'setTimeout', `let S = S0;\n${cutOf(page('heritage-enquete-son.js'), "        let nt = 0; ", "        const cv = S.dlg.querySelector('[data-eso-cv]');")}\n return () => { S = null; };`)(S, post, m => toasts.push(m), fast);
            ta.on({target: {value: 'la voix de Jeanne'}}); son(); await wait(30); assert.deepEqual(sent, [{id: 3, notes: 'la voix de Jeanne'}], 'enquête sur un son : fenêtre fermée aussitôt'); sent.length = 0;
            const saved = {textContent: '', isConnected: true}, el = {dataset: {rcField: 'transcription'}, value: '', on: {}, addEventListener(k, f) { this.on[k] = f; }};
            new Function('body', 'saved0', 'post', 'toast', 'setTimeout', `const p = {id: 8};\n${cutOf(page('heritage-recueils.js'), "        const saved = body.querySelector('[data-rc-saved]');", "        body.querySelector('[data-rc-usemedia]')")}`)({querySelector: () => saved, querySelectorAll: () => [el]}, saved, post, m => toasts.push(m), fast);
            down = true; el.value = 'trois pages copiées'; el.on.input(); await wait(30); down = false; assert.deepEqual(toasts, ['Serveur local interrompu']); await el.on.blur(); await wait(5); assert.deepEqual(sent, [{id: 8, transcription: 'trois pages copiées'}], 'recueil : le texte raté repart au passage suivant');
            toasts.length = 0; down = true; saved.isConnected = false; const f = {dataset: {dpPf: 'note'}, value: 'une note', tagName: 'TEXTAREA', addEventListener(k, g) { this.on = g; }}, num = {dataset: {dpPf: 'number'}, value: '4', tagName: 'INPUT', addEventListener() {}};
            new Function('body', 'post', 'toast', 'setTimeout', `const r = {id: 4}, p = {number: '4'}, st = () => ({}), reload = () => {};\n${cutOf(page('heritage-depouillements.js'), "        const saved = body.querySelector('[data-dp-saved]');", "        body.querySelector('[data-dp-delpage]')")}`)({querySelector: () => saved, querySelectorAll: () => [num, f]}, post, m => toasts.push(m), fast);
            f.on(); await wait(30); assert.deepEqual(toasts, ['Serveur local interrompu'], 'dépouillement : page déjà quittée, le message se voit quand même');
        });

        const [good, keys] = B.integrity(); await t('la base est intacte', () => { assert.equal(good, 'ok'); assert.deepEqual(keys, []); });
    } finally { await B.stop(); }
    if (!onlyServer) await inBrowser();

    console.log(`\n${ok} réussi(s), ${failed} raté(s)`); process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
