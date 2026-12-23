'use strict';
/**
 * Audit de décembre 2026, équipe 7 (tableau de bord, personnes, fiches, listes, enquêtes, réglages… et une personne maladroite) :
 *     node tests/test-audit-7.js            tout
 *     node tests/test-audit-7.js --serveur  seulement les parties sans navigateur
 *  1. un texte trop long est refusé avec sa taille et rien ne change ; à la taille permise, il est gardé en entier ;
 *  2. une date où il manque des chiffres (« 187? », « 18xx », « 19e siècle », « 52 av. J.-C. ») : la décennie, ou pas d'année ; jamais l'an 187 ni l'an 18 ;
 *  3. des chiffres tapés à la place des mots (« 75012 » comme lieu, « 1870 » comme métier) ; un rappel daté de l'an 20266 ; les preuves du rapport de recherche ;
 *  4. l'envoi d'un formulaire de la page (sans navigateur) : un double clic n'enregistre qu'une fois, une recherche se relance, un refus se voit toujours ;
 *  5. (navigateur) un enregistrement qui échoue laisse la saisie à l'écran ; une fenêtre qui en ouvre une autre ne perd rien.
 * Base et serveur temporaires (tests/robot-maladroit.js), sans Internet. Noms inventés : MAZAUD, LACOMBE, DURAND, VALOMBRE.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const R = require('./robot-maladroit.js');
const root = path.join(__dirname, '..');
const page = name => fs.readFileSync(path.join(process.env.AVANT || path.join(root, 'assets/js'), name), 'utf8'); // AVANT=dossier : les fichiers d'avant la correction
const onlyServer = process.argv.includes('--serveur');
let ok = 0, failed = 0;
const t = async (name, fn) => { try { await fn(); ok++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n   ', String(e && e.message || e).slice(0, 900)); } };

(async () => {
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
            const pet = B.sql(`SELECT id FROM pets WHERE person_id=${I.medor}`)[0][0], no = await post('save_pet', {id: pet, data: {name: 'Médor', species: 'chien', notes: long(9000)}}); if (no.status !== 422 || !TOO.test(no.error)) bad.push(`save_pet.notes → ${no.status} ${no.error.slice(0, 120)}`);
            assert.deepEqual(bad, []);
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
        /* ─── 3. Des chiffres à la place des mots ─── */
        await t('un métier, un nom, un lieu écrits en chiffres : la liste des métiers, l’harmonisation et les questions marchent encore', async () => {
            B.sql(`UPDATE persons SET occupation='1870' WHERE id=${I.henri}`); B.sql(`UPDATE persons SET occupation='1870.',last_name='12' WHERE id=${I.voisin}`); B.sql("INSERT INTO places(name,country) VALUES('75012','France')");
            const bad = [];
            for (const q of [{action: 'old_trades'}, {action: 'old_trades', mine: 1}, {action: 'old_trade', text: '1870'}, ...['occupation', 'last_name', 'first_name', 'place'].map(field => ({action: 'variant_groups', field})), {action: 'ask_question', q: 'Qui est né à Tulle ?'}, {action: 'ask_question', q: 'Qui est né à 75012 ?'}]) { const r = await get(q); if (r.status !== 200) bad.push(`${JSON.stringify(q)} → ${r.status} ${r.error.slice(0, 90)}`); }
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
        });

        /* ─── 4. L'envoi d'un formulaire de la page (app.js, SUBMIT_GUARD et api) ─── */
        const guard = answer => { // le vrai code d'app.js, avec de faux formulaires et un faux serveur
            const src = page('app.js'), cut = (from, to) => { const a = src.indexOf(from), b = src.indexOf(to, a); assert.ok(a > 0 && b > a, from); return src.slice(a, b); };
            class Target { addEventListener(type, fn, opts) { ((this.l ??= {})[type] ??= []).push([fn, opts === true || !!opts?.capture]); } removeEventListener() {} fire(type, ev) { for (const [fn] of (this.l?.[type] || [])) { if (ev.stop) return; fn.call(this, ev); } } }
            class Form extends Target { constructor(dialog = null) { super(); this.dialog = dialog; } closest() { return this.dialog; } querySelector() { return null; } }
            const document = new Target(), window = new Target(), toasts = [], sent = []; Object.assign(document, {body: {classList: {contains: () => false}}, querySelector: () => null}); window.dispatchEvent = () => {};
            const env = {EventTarget: Target, HTMLFormElement: Form, HTMLDialogElement: class extends Target {}, document, window, location: {href: 'http://127.0.0.1/'}, performance, URL, CustomEvent, setTimeout, Promise, Date, state: {csrf: 'x'}, toast: (m, k) => toasts.push([m, k]), schedulePersonCountRefresh() {}, API_INFLIGHT: new Map(), readSlot: async () => () => {},
                fetch: async (url, init) => { sent.push([new URL(url).searchParams.get('action'), init?.method || 'GET']); return answer(sent.length); }};
            const body = cut('const SUBMIT_GUARD=(()=>{', 'const NET_ERROR_MSG=') + cut('const NET_ERROR_MSG=', '\n') + '\n' + cut('    async function api(', '\n    }\n') + '\n    }\n';
            const api = new Function(...Object.keys(env), body + '; return api;')(...Object.values(env));
            const submit = form => { const ev = {target: form, preventDefault() {}, stopImmediatePropagation() { this.stop = true; }}; document.fire('submit', ev); form.fire('submit', ev); }; // d'abord la page (capture), puis le formulaire
            return {api, Form, submit, toasts, sent, on: e => window.fire('unhandledrejection', {reason: e})};
        };
        const wait = ms => new Promise(r => setTimeout(r, ms)), good200 = {ok: true, status: 200, json: async () => ({ok: true})}, no422 = {ok: false, status: 422, json: async () => ({error: 'Ce nom existe déjà.'})};
        await t('un double clic sur « Enregistrer » d’un formulaire de la page n’enregistre qu’une fois', async () => {
            const G = guard(async () => { await wait(60); return good200; }), form = new G.Form(); form.addEventListener('submit', async () => { await G.api('save_label', {}, {method: 'POST', body: {name: 'À vérifier'}}); await wait(40); });
            G.submit(form); await wait(10); G.submit(form); await wait(30); G.submit(form); await wait(40); G.submit(form); await wait(120); assert.equal(G.sent.length, 1, `${G.sent.length} enregistrements`);
            G.submit(form); await wait(150); assert.equal(G.sent.length, 2, 'une fois fini, le formulaire resservait');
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
        const [good, keys] = B.integrity(); await t('la base est intacte', () => { assert.equal(good, 'ok'); assert.deepEqual(keys, []); });
    } finally { await B.stop(); }

    console.log(`\n${ok} réussi(s), ${failed} raté(s)`); process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
