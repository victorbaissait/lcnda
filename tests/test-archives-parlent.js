#!/usr/bin/env node
/* 🗃 « Les archives qui parlent » : le socle (assets/js/app-archives-parlent-core.js, -dessin.js, app-archives-parlent.js, heritage-archives-parlent.js,
 * heritage-diagram-archives.js ; serveur : lib/archives_parlent.php) et l'idée 9 « Feu » (app-archives-feu.js, lib/archives_feu.php).
 * Maquette validée : docs/design/archives-qui-parlent.html.
 *  1. Le cœur, sans navigateur : les outils, une définition incomplète, ce que « Feu » déduit, les dessins.
 *  2. Le serveur, sans navigateur : une lecture n'écrit rien avant le premier « oui » ; garder, ranger, ↶, supprimer et remettre ; l'enquête, sa pièce
 *     numérotée et sa copie ; deux fiches réunies ; une personne vivante refusée ; la consultation ; la revue de toute la base.
 *  3. Un passage dans le navigateur : la page, la fenêtre à deux côtés, une conclusion rangée puis annulée, la fiche, les réglages, 390 px sombre.
 *  Noms inventés : MAZAUD, LACOMBE, DURAND, VALOMBRE.
 *     node tests/test-archives-parlent.js   (NO_BROWSER=1 : sans le navigateur · APA_ONLY=mots : seulement ces essais · APA_PHOTOS=dossier : les captures) */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const R = require('./robot-maladroit.js');
const E = require('./archives-essai.js');
let fails = 0;
const only = process.env.APA_ONLY ? new RegExp(process.env.APA_ONLY, 'i') : null;
const t = async (name, fn) => { if (only && !only.test(name)) return; try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 9).join('\n  ')); } };
const K = E.K;

(async () => {
    /* ═════════ 1. le cœur ═════════ */
    E.charger();
    const feu = K.avoir('feu'), ctxFeu = (o = {}) => K.contexte({personne: {id: 7, first: 'Antoine', last: 'DURAND', gender: 'male', naissance: {y: 1770}, deces: {y: 0}, ...o}});
    const lire = (def, v, ctx) => K.lancer(def, v, ctx), titres = r => r.conclusions.map(c => c.degre + ' ' + c.titre);
    await t('cœur : une année, un intervalle, une date d’acte, une fraction, un nom', () => {
        assert.strictEqual(K.entre([1811, 1812]), 'entre 1811 et 1812'); assert.strictEqual(K.date('7bre 1812')?.m, 9); assert.strictEqual(K.date('12 vendémiaire an II')?.y, 1793);
        assert.strictEqual(K.ecrireFraction(K.somme([K.lireFraction('1/3'), K.lireFraction('1/6')])), '1/2');
        const v = K.nom('la veuve Durand'); assert.ok(v.veuve); assert.strictEqual(v.last, 'Durand');
        assert.match(K.pasDate('le trente fevrier'), /\S/); assert.strictEqual(K.pasDate('28 juin 1824'), '');
    });
    await t('cœur : une définition incomplète est refusée, et ne gêne pas les autres', () => {
        const n = K.toutes().length; K.ajouter({cle: 'vide'}); assert.strictEqual(K.toutes().length, n); assert.throws(() => K.ajouter({cle: 'Pas Bon'})); assert.throws(() => K.ajouter(null));
        const r = K.lancer({cle: 'x', champs: [], lire: () => { throw new Error('panne'); }}, {}, K.contexte({})); assert.ok(Array.isArray(r.conclusions));
    });
    await t('cœur : toutes les lectures déjà là passent le vérificateur', () => { for (const d of K.toutes()) assert.deepStrictEqual(E.verifier(d), [], d.cle); });
    await t('feu : vivant en 1811, « feu » en 1812 : mort entre les deux ; la piste et l’événement sont prêts', () => {
        const r = lire(feu, {actes: [{id: 'a', date: '1811', quoi: 'mariage', nom: 'Pierre', dit: 'present'}, {id: 'b', date: '1812', quoi: 'mariage', nom: 'Marie', dit: 'feu', mots: 'feu Antoine Durand'}]}, ctxFeu());
        const m = r.conclusions.find(c => c.id === 'mort'); assert.ok(m, titres(r).join(' | ')); assert.strictEqual(m.degre, 'sur'); assert.match(m.titre + m.texte, /1811/); assert.match(m.titre + m.texte, /1812/);
        assert.ok(m.actions.some(a => a.a === 'evt' && a.tag === 'DEAT')); assert.ok(m.actions.some(a => a.a === 'piste')); assert.match(r.phrase, /Antoine DURAND/);
        assert.doesNotMatch(JSON.stringify(r), /undefined|NaN|\{\w+\}/);
    });
    await t('feu : « feu » en 1812 puis vivant en 1820 : l’app le dit, elle ne tranche pas', () => {
        const r = lire(feu, {actes: [{id: 'a', date: '1812', quoi: 'mariage', nom: 'Marie', dit: 'feu'}, {id: 'b', date: '1820', quoi: 'mariage', nom: 'Jean', dit: 'present'}]}, ctxFeu());
        assert.ok(r.conclusions.some(c => c.degre === 'att'), titres(r).join(' | ')); assert.ok(!r.conclusions.some(c => c.degre === 'sur' && c.id === 'mort'));
    });
    await t('feu : à 26 ans en 1806 on demande encore conseil à ses parents ; en 1798, la loi ne demandait plus rien', () => {
        const dit = date => lire(feu, {actes: [{id: 'a', date, quoi: 'mariage', nom: 'Jean', dit: 'present', sexe: 'fils', age: '26'}]}, ctxFeu()).conclusions.find(c => c.id === 'age-a')?.phrase || '';
        assert.match(dit('1806'), /demander conseil/); assert.match(dit('1780'), /^$/, 'en 1780, il fallait avoir 30 ans'); assert.doesNotMatch(dit('1798'), /demander conseil/); assert.match(dit('1798'), /1798/);
    });
    await t('feu : réglage « celles du père et de la mère » : la lecture se montre sur les deux fiches, jamais sur celle d’une personne vivante', () => {
        const p = {conjoints: [{id: 8, n: 'Jeanne LACOMBE'}, {id: 9, n: '', cachee: 1}, {id: 10, n: 'Sans enfant'}], enfants: [{id: 11, pere: 7, mere: 8}, {id: 12, pere: 7, mere: 9}]}, qui = R => feu.aussi({}, {...ctxFeu(p), R: K.reglages(feu, R)}).map(x => x.id);
        assert.deepStrictEqual(qui({}), []); assert.deepStrictEqual(qui({fiche: 'deux'}), [8]);
    });
    await t('dessin : chaque forme donne un dessin sans dégradé, en clair et en sombre', () => {
        const formes = [{forme: 'frise', de: 1810, a: 1816, etat: y => (y < 1812 ? '' : y === 1812 ? 'prob' : 'mort'), reperes: [{y: 1812, t: 'Marie se marie'}]}, {forme: 'arbre', haut: {t: 'Aïeul'}, branches: [{t: 'A', enfants: [{t: 'B', s: 'voir'}]}]},
            {forme: 'echelle', commun: {t: 'C'}, gauche: [{t: 'a'}], droite: [{t: 'b'}]}, {forme: 'cotes', centre: {t: 'X'}, gauche: {t: 'Père', l: [{t: '1'}]}, droite: {t: 'Mère', l: [{t: '2'}]}}, {forme: 'plan', centre: {t: 'Champ'}, nord: {t: 'Voie'}, est: {t: 'Durand'}},
            {forme: 'barres', l: [{t: 'Terre', v: 640, vt: '640 francs'}]}, {forme: 'chemin', l: [{y: 1801, t: 'Le Mas'}]}, {forme: 'courbe', l: [{y: 1801, v: 3}, {y: 1810, v: 7}]}];
        for (const m of formes) { const s = K.dessinSvg(m, {w: 520, fs: 13}); assert.ok(s?.svg?.startsWith('<svg'), m.forme); assert.doesNotMatch(s.svg, /gradient|filter=|undefined|NaN/i, m.forme); assert.ok(s.desc, m.forme + ' : une phrase pour qui ne voit pas le dessin'); }
        assert.strictEqual(K.dessinSvg({forme: 'inconnue'}, {w: 300}), null);
    });
    await t('dessin : « 🎨 Refaire le dessin » : chaque dessin devient un tableau, et le tableau redonne le même dessin', () => {
        require('../assets/js/heritage-diagram-archives.js'); let n = 0;
        for (const d of K.toutes()) {
            const ctx = K.contexteExemple(d, {R: K.reglages(d, {})}), v = K.valeurs(d, d.exemple(ctx), ctx), x = typeof d.dessin === 'function' ? d.dessin(v, ctx) : null;
            for (const m of (Array.isArray(x) ? x : [x]).filter(Boolean)) {
                if (m.forme === 'libre') continue; // un dessin libre se découpe dans la page : vu plus bas, dans le navigateur
                const sp = K.specDe(m); assert.ok(sp?.kind && Array.isArray(sp.rows) && sp.rows.length, d.cle); assert.strictEqual(JSON.stringify(JSON.parse(JSON.stringify(sp))), JSON.stringify(sp)); n++;
                const nu = z => K.dessinSvg(z, {w: 520, fs: 13, sansTitre: true}).inner; assert.strictEqual(nu(K.modeleDe(sp)), nu(m), d.cle);
            }
        }
        assert.ok(n >= 1);
    });

    /* ═════════ 2. le serveur ═════════ */
    const SEED = String.raw`
$T = fn($tag) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' ORDER BY id LIMIT 1")->fetchColumn();
$P = function ($id, $f, $l, $g, $by = 0, $dy = 0, $st = 'deceased', $priv = 0) use ($pdo, $T) { $pdo->prepare("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_private) VALUES(?,?,?,?,?,?)")->execute([$id, $f, $l, $g, $st, $priv]); foreach ([['BIRT', $by], ['DEAT', $dy]] as [$t, $y]) { if ($y) { $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year) VALUES('person',?,?,?,?)")->execute([$id, $T($t), (string) $y, $y]); } } };
$P(501, 'Antoine', 'DURAND', 'male', 1770); $P(502, 'Jeanne', 'LACOMBE', 'female', 1774, 1840); $P(503, 'Marie', 'DURAND', 'female', 1793); $P(504, 'Zoé', 'VALOMBRE', 'female', 0, 0, 'living'); $P(505, 'Étienne', 'VALOMBRE', 'male', 1800, 1860, 'deceased', 1); $P(506, 'Antoine', 'DURANT', 'male', 1770);
$pdo->exec("INSERT INTO families(id,partner1_id,partner2_id) VALUES(901,501,502)"); $pdo->exec("INSERT INTO family_children(family_id,child_id) VALUES(901,503)");
$I = $pdo->prepare("INSERT INTO investigations(id,person_id,title,status,question) VALUES(?,?,?,'open','')"); $I->execute([61, 501, 'Quand Antoine est-il mort ?']); $I->execute([62, 501, 'Autre']);`;
    const B = await R.start({base: 'famille', browser: false, seed: SEED});
    try {
        const home = await fetch(B.url), cookie = String(home.headers.get('set-cookie') || '').split(';')[0], csrf = JSON.parse((await home.text()).match(/window\.INSTALL_CSRF = ("[^"]*")/)[1]);
        const http = async (method, action, q, body) => {
            const r = await fetch(`${B.url}api.php?${new URLSearchParams({action, ...q})}`, {method, headers: {Cookie: cookie, 'Content-Type': 'application/json', 'X-CSRF-Token': csrf}, ...(body ? {body: JSON.stringify({...body, csrf})} : {})});
            const text = await r.text(); let j; try { j = JSON.parse(text); } catch (_) { throw new Error(`${action} : ${r.status} ${text.slice(0, 300)}`); } if (!r.ok || j.error) throw new Error(j.error || `HTTP ${r.status}`); return j.result ?? j;
        };
        const get = (a, q = {}) => http('GET', a, q), post = (op, b = {}) => http('POST', 'apa_write', {}, {op, ...b}), un = (sql) => B.sql(sql)[0]?.[0], person = id => get('person', {id});
        const kiosk = on => { const f = B.php(`require 'lib/paths.php'; require 'lib/bootstrap.php'; echo kiosk_path();`).trim(); if (on) fs.writeFileSync(f, JSON.stringify({hash: 'essai', since: '2026-12-05'})); else fs.rmSync(f, {force: true}); };
        const V = {actes: [{id: 'a', date: '1811', quoi: 'mariage', nom: 'Pierre', dit: 'present'}, {id: 'b', date: '1812', quoi: 'mariage', nom: 'Marie', dit: 'feu'}]};
        let id = 0;

        await t('serveur : lire ne crée rien (ni table, ni ligne) : liste, contexte, revue, question', async () => {
            const tables = () => B.sql("SELECT count(*) FROM sqlite_master WHERE type='table'")[0][0], n = tables();
            assert.deepStrictEqual((await get('apa_list')).rows, []); const c = await get('apa_ctx', {person: 501}); assert.strictEqual(c.personne.n, 'Antoine DURAND'); assert.strictEqual(c.personne.naissance.y, 1770);
            assert.strictEqual(c.personne.conjoints[0].id, 502); assert.strictEqual(c.personne.enfants[0].id, 503); assert.strictEqual(c.personne.enfants[0].mere, 502); assert.strictEqual(c.vivante, 0);
            assert.ok((await get('apa_revue', {cle: 'feu'})).lignes.length > 0); await assert.rejects(get('apa_question', {q: 'inventee'}), /n’existe pas/); assert.strictEqual(tables(), n);
        });
        await t('serveur : une personne vivante n’a ni nom, ni date, ni lecture', async () => {
            const c = await get('apa_ctx', {person: 504}); assert.strictEqual(c.vivante, 1); assert.ok(c.personne.cachee); assert.doesNotMatch(JSON.stringify(c), /Zoé|VALOMBRE/);
            await assert.rejects(post('save', {cle: 'feu', person_id: 504, v: V}), /vivante/); assert.ok(!/VALOMBRE/.test(JSON.stringify(await get('apa_revue', {cle: 'feu'}))));
        });
        await t('serveur : une lecture gardée, nettoyée, relue telle quelle, sur la fiche', async () => {
            const r = await post('save', {cle: 'feu', person_id: 501, title: 'Les mariages de ses enfants', v: {...V, 'clé <b>': 1, long: 'x'.repeat(9000)}, src: {arch: 'Archives départementales', cote: '3 E 45', reg: 'Mariages de Villeneuve', img: '27', url: 'javascript:alert(1)'}, resume: {phrase: 'Il est mort entre 1811 et 1812.'}});
            id = r.row.id; assert.ok(id > 0); assert.deepStrictEqual(r.row.v.actes, V.actes); assert.ok(!('clé <b>' in r.row.v)); assert.strictEqual(r.row.v.long.length, 6000); assert.strictEqual(r.row.nom, 'Antoine DURAND');
            assert.strictEqual((await person(501)).archives.length, 1); assert.strictEqual((await person(503)).archives.length, 0); await assert.rejects(post('save', {cle: 'PAS bon', v: {}}), /Choisis d’abord l’archive/);
            const m = await post('save', {id, title: 'Autre titre'}); assert.strictEqual(m.row.title, 'Autre titre'); assert.deepStrictEqual(m.row.v.actes, V.actes); const b = await post('revert', {id, before: m.before}); assert.strictEqual(b.row.title, 'Les mariages de ses enfants');
        });
        await t('serveur : rien n’entre dans l’arbre sans un oui ; le oui cite la source ; ↶ enlève tout ; deux fois le même oui n’écrit qu’une fois', async () => {
            const ev = () => Number(un("SELECT count(*) FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id=501 AND t.gedcom_tag='DEAT'")), src = () => Number(un('SELECT count(*) FROM sources')), s0 = src(); assert.strictEqual(ev(), 0);
            const L = {c: 'mort', k: 'evt-1', it: {dest: 'evt', person_id: 501, event: {tag: 'DEAT', date: 'entre 1811 et 1812', text: 'Vivant en 1811, « feu » en 1812.'}, degree: 'etabli', quote: 'feu Antoine Durand'}};
            const a = await post('do', {id, list: [L]}); assert.strictEqual(a.done.length, 1); assert.strictEqual(ev(), 1); assert.strictEqual(src(), s0 + 1); assert.ok(a.row.etat.mort.f['evt-1'].label);
            const again = await post('do', {id, list: [L]}); assert.ok(again.done[0].already); assert.strictEqual(ev(), 1);
            const u = await post('undo', {id, list: [{c: 'mort', k: 'evt-1'}]}); assert.deepStrictEqual(u.kept, []); assert.strictEqual(ev(), 0); assert.strictEqual(src(), s0, 'la source faite exprès part aussi'); assert.ok(!u.row.etat.mort);
            await assert.rejects(post('do', {id, list: [{c: 'mort', k: 'x', it: {dest: 'nimporte'}}]}), /Dis où ranger/); await assert.rejects(post('do', {id, list: [{c: 'mort', k: 'x', it: {...L.it, person_id: 504}}]}), /vivante/);
        });
        await t('serveur : une piste, une note, une variante de nom : une seule fois, puis ↶', async () => {
            const list = [{c: 'mort', k: 'piste', it: {dest: 'piste', person_id: 501, title: 'Le décès d’Antoine', text: 'Tables 1811-1812'}}, {c: 'mort', k: 'nom', it: {dest: 'nom', person_id: 501, variant: {last: 'DURANT'}}}, {c: 'mort', k: 'note', it: {dest: 'note', person_id: 501, title: 'À relire', text: 'Le mot « feu »'}}];
            const a = await post('do', {id, list}); assert.strictEqual(a.done.length, 3); assert.strictEqual(Object.keys(a.row.etat.mort.f).length, 3);
            const u = await post('undo', {id, list: list.map(x => ({c: x.c, k: x.k}))}); assert.deepStrictEqual(u.kept, []); assert.strictEqual(u.undone, 3);
        });
        await t('serveur : ce que la fiche dit déjà est vu avant de proposer', async () => {
            const r = await get('apa_deja', {p: JSON.stringify([{qui: 502, tag: 'DEAT', date: '1840'}, {qui: 502, tag: 'DEAT', date: '1812'}, {qui: 501, tag: 'DEAT', date: '1812'}])}); assert.deepStrictEqual(r.list.map(x => x.state), ['same', 'other', 'new']);
        });
        await t('serveur : « non merci », piste fermée puis rouverte, note', async () => {
            let r = await post('etat', {id, c: 'mort', non: 1, note: 'vu avec mamie'}); assert.deepStrictEqual(r.row.etat.mort, {non: 1, note: 'vu avec mamie'}); r = await post('etat', {id, c: 'mort', non: 0, note: '', ferme: 1}); assert.deepStrictEqual(r.row.etat.mort, {ferme: 1});
            r = await post('etat', {id, c: 'mort', ferme: 0}); assert.ok(!r.row.etat.mort); await assert.rejects(post('etat', {id, c: '../x'}), /inconnue/);
        });
        await t('serveur : dans l’enquête, un bloc et une pièce numérotée ; ↶ ; sa copie a sa propre lecture', async () => {
            const inv = i => get('enquetes_plus', {op: 'detail', id: i}), a = await post('into', {id, investigation_id: 61}); assert.match(a.block, /^c_/); assert.ok((await post('into', {id, investigation_id: 61})).already);
            const d = await inv(61), c = d.extras.perso.custom.find(x => x.kind === 'archive'); assert.strictEqual(c.rid, id); assert.ok(d.pieces.list.some(x => x.k === 'c:' + c.id && x.n >= 1), JSON.stringify(d.pieces.list)); assert.strictEqual((await get('apa_list', {inv: 61})).rows.length, 1);
            await post('out', {id, investigation_id: 61, block: a.block, was: 0}); assert.ok(!((await inv(61)).extras.perso?.custom || []).some(x => x.kind === 'archive')); assert.strictEqual((await get('apa_list', {inv: 61})).rows.length, 0);
            const mo = JSON.parse(B.php(`require 'lib/bootstrap.php'; require_once 'lib/enquetes_plus.php'; require_once 'lib/enquete_modeles.php'; echo json_encode(enqm_perso_clean(db(), ['custom' => [['id' => 'c_x', 'kind' => 'archive', 'title' => 'Feu', 'rid' => ${id}, 'ferme' => 1]]])['custom'][0]);`)); assert.strictEqual(mo.rid, 0, 'un modèle n’emporte pas la lecture'); assert.strictEqual(mo.cle, 'feu', 'mais il dit laquelle'); assert.ok(!mo.ferme);
            await post('into', {id, investigation_id: 61}); const n = await http('POST', 'enquetes_plus', {}, {op: 'copy', id: 61, investigation_id: 61, title: 'Copie'}).catch(() => null);
            if (n) { const k = B.sql("SELECT id, investigation_id FROM archive_readings ORDER BY id"); assert.ok(k.length >= 2, 'la copie a sa lecture'); }
        });
        await t('serveur : « cherché, rien trouvé » se note dans l’enquête, une seule fois ; ↶ l’enlève ; où la montrer suit les réglages', async () => {
            const neg = () => Number(un('SELECT count(*) FROM investigation_negatives')), n0 = B.sql("SELECT count(*) FROM sqlite_master WHERE name='investigation_negatives'")[0][0] ? neg() : 0; await assert.rejects(post('vu', {id, c: 'mort', k: 'vu', investigation_id: 999}), /n’existe plus/);
            const a = await post('vu', {id, c: 'mort', k: 'vu', investigation_id: 61, year_from: 1811, year_to: 1812, note: 'Rien au nom de DURAND'}); assert.ok(a.negative > 0); assert.strictEqual(neg(), n0 + 1); assert.strictEqual(un(`SELECT cote FROM investigation_negatives WHERE id=${a.negative}`), '3 E 45'); assert.ok(a.row.etat.mort.vu);
            assert.ok((await post('vu', {id, c: 'mort', k: 'vu', investigation_id: 61})).already); assert.strictEqual(neg(), n0 + 1); const u = await post('undo', {id, list: [{c: 'mort', k: 'vu'}]}); assert.strictEqual(u.undone, 1); assert.strictEqual(neg(), n0);
            assert.strictEqual((await get('apa_list', {ids: id})).rows[0].ou, 'auto'); assert.strictEqual((await post('save', {id, ou: 'fiche'})).row.ou, 'fiche'); assert.strictEqual((await post('save', {id, ou: 'partout'})).row.ou, 'auto'); await post('save', {id, ou: 'auto'});
        });
        await t('serveur : la première piste fermée d’un bloc pose « Ce que j’ai écarté et pourquoi », une seule fois', async () => {
            const lire = async () => (await get('enquetes_plus', {op: 'detail', id: 61})).extras.perso, p = await lire(), garder = q => http('POST', 'enquetes_plus', {}, {op: 'perso_save', investigation_id: 61, perso: q}); const c = p.custom.find(x => x.kind === 'archive'); assert.ok(c);
            await garder({...p, custom: p.custom.map(x => (x.id === c.id ? {...x, ferme: 1} : x))}); let q = await lire(); assert.strictEqual(q.custom.filter(x => x.kind === 'discard').length, 1); assert.ok(q.custom.find(x => x.id === c.id).bin); assert.strictEqual(q.custom.find(x => x.id === c.id).rid, id);
            await garder({...q, custom: q.custom.filter(x => x.kind !== 'discard')}); q = await lire(); assert.strictEqual(q.custom.filter(x => x.kind === 'discard').length, 0, 'retiré, il ne revient pas');
        });
        await t('serveur : supprimée, puis remise (journal) ; deux fiches réunies : la lecture suit', async () => {
            const x = (await post('save', {cle: 'feu', person_id: 506, v: V, aussi: [506]})).row.id, d = await post('delete', {ids: [x]}); assert.strictEqual(d.deleted, 1); assert.strictEqual(Number(un(`SELECT count(*) FROM archive_readings WHERE id=${x}`)), 0);
            await http('POST', 'restore_last_delete', {}, {entity_type: 'archive_reading', entity_id: x}); assert.strictEqual(Number(un(`SELECT count(*) FROM archive_readings WHERE id=${x}`)), 1);
            const m = await http('POST', 'merge_people', {}, {target_id: 501, source_id: 506, target: 501, source: 506}); assert.ok(m); assert.strictEqual(Number(un(`SELECT person_id FROM archive_readings WHERE id=${x}`)), 501); assert.strictEqual(un(`SELECT aussi FROM archive_readings WHERE id=${x}`), ',501,');
        });
        await t('serveur : l’enquête supprimée laisse la lecture ; remise, elle la retrouve ; la fiche supprimée puis remise retrouve les siennes', async () => {
            const lie = () => un(`SELECT investigation_id FROM archive_readings WHERE id=${id}`), avant = Number(lie()); assert.strictEqual(avant, 61);
            await http('POST', 'delete_investigation', {}, {id: 61}); assert.ok(!Number(lie())); assert.strictEqual((await get('apa_list', {ids: id})).rows.length, 1); await http('POST', 'restore_last_delete', {}, {entity_type: 'investigation', entity_id: 61}); assert.strictEqual(Number(lie()), 61);
            const de = () => Number(un('SELECT count(*) FROM archive_readings WHERE person_id=501')), n = de(); assert.ok(n >= 1); await http('POST', 'delete_person', {}, {id: 501}); assert.strictEqual(de(), 0); await http('POST', 'restore_change', {}, {id: Number(un("SELECT max(id) FROM change_log WHERE entity_type='person' AND entity_id=501 AND action='delete'"))}); assert.strictEqual(de(), n);
        });
        await t('serveur : consultation : on lit, on n’écrit pas ; rien d’une fiche confidentielle', async () => {
            const c = (await post('save', {cle: 'feu', person_id: 505, v: V, src: {dit: 'secret'}})).row.id;
            const cache = (await post('into', {id: c, investigation_id: 62, bloc: 'La déclaration d’Étienne'})).block; assert.ok(cache);
            const soin = (await post('save', {cle: 'feu', person_id: 501, v: V, resume: {phrase: 'x', l: [{id: 'garde', d: 'sur', t: 'a', p: 'b'}, {id: 'prive', d: 'voir', t: 'Motif de santé : gardé pour toi', p: 'c'}]}})).row; assert.equal(soin.resume.l.length, 2); const soinId = soin.id;
            kiosk(true); try { const d = JSON.stringify((await get('enquetes_plus', {op: 'detail', id: 62})).extras.perso.custom); assert.match(d, /"hid":1/); assert.doesNotMatch(d, /Étienne/); await assert.rejects(post('save', {id, title: 'x'})); const l = (await get('apa_list')).rows; assert.ok(!l.some(x => x.id === c)); assert.ok(l.some(x => x.id === id)); assert.doesNotMatch(JSON.stringify(l), /VALOMBRE|secret/); assert.deepStrictEqual(l.find(x => x.id === id).v, {}); { const q = l.find(x => x.id === soinId).resume; assert.equal(q.phrase, 'x'); assert.deepStrictEqual([q.l, q.f, q.o], [[], [], []], 'un motif gardé pour toi n’est pas donné en consultation'); } for (const [a, q] of [['apa_ctx', {person: 501}], ['apa_deja', {p: '[{"qui":505,"tag":"DEAT","date":"1860"}]'}], ['apa_revue', {cle: 'feu'}], ['apa_question', {q: 'feu_autour', p: '{"id":505}'}]]) await assert.rejects(get(a, q), /consultation/, a); } finally { kiosk(false); }
        });
        await t('serveur : la revue de toute la base ne cite que des personnes décédées et dit combien elle en a lu', async () => {
            const r = await get('apa_revue', {cle: 'feu'}); assert.ok(r.lus > 5); assert.ok(r.lignes.every(x => x.person_id && x.phrase && ['sur', 'prob', 'voir', 'att'].includes(x.degre)));
            for (const d of K.toutes().filter(x => x.revue)) { const q = await get('apa_revue', {cle: d.cle}); assert.ok(Array.isArray(q.lignes), d.cle); }
        });
        await t('serveur : aucune erreur PHP', () => { const log = fs.existsSync(B.logFile) ? fs.readFileSync(B.logFile, 'utf8') : ''; assert.doesNotMatch(log, /PHP (Warning|Notice|Fatal|Deprecated|Parse)/, (log.match(/PHP (Warning|Notice|Fatal|Deprecated|Parse).*/) || [''])[0]); });
    } finally { await B.stop(); }

    /* ═════════ 3. le navigateur ═════════ */
    if (process.env.NO_BROWSER === '1') { console.log(fails ? `\n${fails} essai(s) en échec` : '\nTout passe (sans le navigateur).'); process.exit(fails ? 1 : 0); }
    const PHOTOS = process.env.APA_PHOTOS || ''; if (PHOTOS) fs.mkdirSync(PHOTOS, {recursive: true});
    const W = await R.start({base: 'famille', w: 1440, h: 900, seed: SEED + String.raw`
$pdo->exec("INSERT INTO archive_digest_people(archive_digest_id, first_name, last_name, person_id, page_number, age_text, occupation) VALUES(1,'Antoine','DURAND',501,'12','24 ans','laboureur'),(1,'Jeanne','LACOMBE',502,'12','20 ans','')");`});
    const p = W.page, sleep = ms => new Promise(r => setTimeout(r, ms)), X = (f, ...a) => p.evaluate(f, ...a), D = 'dialog[open].apa-dlg', FI = '[data-pblock="archives_parlent"]';
    const until = async (f, quoi = '', ms = 45000) => { const t0 = Date.now(); let v; while (Date.now() - t0 < ms) { try { v = await f(); if (v) return v; } catch (_) {} await sleep(110); } throw new Error('attendu en vain : ' + quoi); };
    const la = (sel, ms) => until(() => X(s => !!document.querySelector(s), sel), sel, ms), text = sel => X(s => (document.querySelector(s)?.innerText || '').replace(/\s+/g, ' ').trim(), sel), clic = sel => X(s => { const e = document.querySelector(s); if (!e) throw new Error('rien à cliquer : ' + s); e.click(); }, sel);
    const photo = async (n, sel = '') => { if (!PHOTOS) return; if (sel) await X(s => document.querySelector(s)?.scrollIntoView({block: 'start'}), sel); await X(() => { const r = document.getElementById('toast-region'); if (r) r.style.visibility = 'hidden'; }); await sleep(450); await p.screenshot({path: path.join(PHOTOS, n + '.png')}); await X(() => { const r = document.getElementById('toast-region'); if (r) r.style.visibility = ''; }); };
    /** ce qui dépasse à droite, dans une fenêtre ou une page (le tableau d'un registre a le droit de glisser dans son cadre) */
    const sort = sel => X(s => { const out = [], L = document.documentElement.clientWidth; if (document.documentElement.scrollWidth > L + 1) out.push('la page : ' + document.documentElement.scrollWidth); document.querySelectorAll(`${s} *`).forEach(e => { const r = e.getBoundingClientRect(); if (r.width && r.height && r.right > L + 1 && !e.closest('.apa-regt, .toast-region, #toast-region')) out.push(`${e.tagName}.${e.className} ${Math.round(r.right)}`); }); return out.slice(0, 5); }, sel);
    /** les mots d'un registre coupés en deux (« 18 / 12 ») : le tableau glisse dans son cadre, il ne coupe pas une année */
    const coupes = sel => X(s => { const out = []; document.querySelectorAll(`${s} .apa-reg td, ${s} .apa-reg th`).forEach(c => { const w = document.createTreeWalker(c, NodeFilter.SHOW_TEXT); for (let n; (n = w.nextNode());) for (const m of n.data.matchAll(/[\p{L}\p{N}]+/gu)) { const g = document.createRange(); g.setStart(n, m.index); g.setEnd(n, m.index + m[0].length); if (new Set([...g.getClientRects()].filter(x => x.width > 0).map(x => Math.round(x.top))).size > 1) out.push(m[0]); } }); return out; }, sel);
    const annuler = async re => { await until(() => X(r => { const x = [...document.querySelectorAll('.ui-toast')].reverse().find(y => new RegExp(r).test(y.textContent) && [...y.querySelectorAll('button')].some(b => /Annuler/.test(b.textContent))); if (!x) return false; [...x.querySelectorAll('button')].find(b => /Annuler/.test(b.textContent)).click(); return true; }, re), `« ↶ Annuler » de « ${re} »`); await sleep(200); };
    const morts = () => W.sql("SELECT e.date_text FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id=501 AND t.gedcom_tag='DEAT'"), page = async q => { await X(x => LCNDA_EXT.archivesParlent.openPage(x), q); await la('.apa-onglet'); }, fiche = async () => { await X(() => LCNDA_APP.openPersonById(501)); await until(() => X(s => { const b = document.querySelector(s); if (!b) return false; if (!window.LCNDA_SECTIONS?.revealBlock?.('archives_parlent')) b.scrollIntoView({block: 'start'}); return !!b.querySelector('.apa-l .apa-pied, .apa-l .apa-c'); }, FI), 'la lecture sur la fiche'); };
    const enq = async () => { await X(() => LCNDA_EXT.archivesParlent.openInv(61)); await until(() => X(() => { const b = document.querySelector('[data-enq-blk] .apa-slot'); if (!b) return false; b.scrollIntoView({block: 'start'}); return !!b.querySelector('.apa-l .apa-regt'); }), 'la lecture dans l’enquête'); };
    try {
        await t('écran : la page montre les archives ; un mot les trie ; un exemple se lit et ne garde rien', async () => {
            await W.go('#listes'); await page('choisir'); await la('.apa-as'); const n = await X(() => document.querySelectorAll('.apa-a').length); assert.strictEqual(n, K.toutes().length); assert.deepStrictEqual(await sort('#workspace'), []); await photo('01-page');
            await p.fill('.apa-onglet input[type="search"], .apa-onglet .apa-cherche input', 'feu defunt'); await until(() => X(k => document.querySelectorAll('.apa-a').length < k && !!document.querySelector('[data-apa-a="feu"]'), n), 'le tri'); await clic('[data-apa-exemple="feu"]'); await la(`${D} .apa-c`);
            assert.match(await text(`${D} .apa-d`), /Mort entre 1814 et 1829.*sûr/); assert.match(await text(`${D} .modal-actions`), /^Fermer$/); assert.deepStrictEqual(await sort(D), []); await photo('02-exemple'); await clic(`${D} [data-h-close]`); assert.strictEqual(W.sql("SELECT count(*) FROM sqlite_master WHERE name='archive_readings'")[0][0] ? W.sql('SELECT count(*) FROM archive_readings')[0][0] : 0, 0);
        });
        await t('écran : la ligne se recopie, l’app conclut à chaque lettre, le registre se remplit, le curseur ne bouge pas', async () => {
            await X(() => LCNDA_EXT.archivesParlent.open({cle: 'feu', person: 501, inv: 61})); await la(`${D} [data-apa-add]`); await until(async () => /Antoine DURAND/.test(await text(`${D} .apa-qui`)), 'la personne'); while (await X(d => document.querySelectorAll(`${d} .apa-li`).length, D) < 2) await clic(`${D} [data-apa-add]`);
            const ids = await X(d => [...document.querySelectorAll(`${d} .apa-li`)].map(x => x.dataset.apaLi), D), champ = (i, c) => `${D} [data-apa-k="${ids[i]}.${c}"]`; for (const [i, d, n, q] of [[0, '1811', 'Pierre', 'present'], [1, '14 juillet 1812', 'Marie', 'feu']]) { await p.click(champ(i, 'date')); await p.keyboard.type(d); await p.click(champ(i, 'nom')); await p.keyboard.type(n); await p.selectOption(champ(i, 'dit'), q); }
            await until(async () => /Mort entre 1811 et 1812/.test(await text(`${D} .apa-d`)), 'la conclusion'); assert.match(await text(`${D} .apa-reg`), /1811.*Pierre.*14 juillet 1812.*Marie.*« feu »/); await p.click(`${D} [data-apa-s="cote"]`); await p.keyboard.type('3 E 45'); await p.click(`${D} [data-apa-s="reg"]`); await p.keyboard.type('Mariages de Villeneuve');
            assert.deepStrictEqual(await X(() => [document.activeElement.dataset.apaS, document.activeElement.value]), ['reg', 'Mariages de Villeneuve']); assert.deepStrictEqual(await sort(D), []); await photo('03-fenetre'); assert.deepStrictEqual(morts(), [], 'rien n’est écrit avant le oui');
        });
        await t('écran : « 🎨 Refaire le dessin » ouvre un vrai diagramme par-dessus ; fermé, la lecture est toujours là', async () => {
            await clic(`${D} [data-apa-refaire]`); await until(() => X(() => { const l = [...document.querySelectorAll('dialog[open]')]; return l.length === 2 && /Frise : vivant ou mort/.test(l[1].textContent) && !!l[1].querySelector('svg'); }), 'l’éditeur de diagramme'); await photo('04-diagramme'); await X(() => [...document.querySelectorAll('dialog[open]')].at(-1).close()); await until(() => X(() => document.querySelectorAll('dialog[open]').length === 1), 'une seule fenêtre'); assert.match(await text(`${D} .apa-d`), /Mort entre 1811 et 1812/);
        });
        await t('écran : le dessin de chaque archive, même libre, devient un diagramme qui se redessine', async () => {
            const r = await X(async () => {
                const K = LCNDA_ARCHIVES_PARLENT, E = LCNDA_EXT, out = []; await LCNDA_LAZY.load('archivesDessin'); let n = 0, libres = 0;
                for (const d of K.toutes()) { const ctx = K.contexteExemple(d, {R: K.reglages(d, {})}), v = K.valeurs(d, d.exemple(ctx), ctx), x = typeof d.dessin === 'function' ? d.dessin(v, ctx) : null; for (const m of (Array.isArray(x) ? x : [x]).filter(Boolean)) { const sp = K.specDe(m), g = sp && E.diagramRender.svg(sp, 520); n++; if (m.forme === 'libre') libres++; if (!sp?.rows?.length || !/<svg/.test(String(g?.outerHTML || g?.svg || g || ''))) out.push(d.cle + ' ' + m.forme); } }
                return {n, libres, out};
            }); assert.deepStrictEqual(r.out, []); assert.ok(r.n >= 1 && r.libres >= 1, JSON.stringify(r));
        });
        await t('écran : un modèle de ligne se garde ; enregistrer et ranger d’un clic ; la source est citée', async () => {
            await clic(`${D} [data-apa-mod]`); await until(() => X(() => { const b = [...document.querySelectorAll('[role="menuitem"]')].find(x => /Garder ma ligne comme modèle/.test(x.textContent)); if (!b) return false; b.click(); return true; }), 'le menu des modèles'); await until(() => X(() => { const f = [...document.querySelectorAll('dialog[open]')].at(-1)?.querySelector('input[name="n"]'); if (!f) return false; f.value = 'Bureau de Villeneuve'; f.form.querySelector('[type="submit"]').click(); return true; }), 'le nom du modèle');
            await until(() => X(() => LCNDA_EXT.archivesParlent.settings().modeles.length === 1), 'le modèle gardé'); await until(() => X(() => document.querySelectorAll('dialog[open]').length === 1), 'une seule fenêtre'); await clic(`${D} [data-apa-tic]`); await until(async () => /Enregistrer et ranger \(1\)/.test(await text(`${D} .modal-actions`)), 'le bouton'); await clic(`${D} .modal-actions [type="submit"]`);
            await until(() => morts().length === 1, 'le décès rangé'); assert.deepStrictEqual(morts(), [['entre 1811 et 1812']]); await until(() => X(() => !document.querySelector('dialog[open]')), 'la fenêtre fermée'); assert.strictEqual(W.sql('SELECT count(*) FROM archive_readings')[0][0], 1); assert.ok(W.sql("SELECT s.title||' '||s.agency||' '||s.publication||' '||s.text||' '||l.page||' '||l.note FROM sources s JOIN source_links l ON l.source_record_id=s.id WHERE l.entity_type='event'").some(r => /3 E 45/.test(r[0])), 'la cote est dans la source');
        });
        await t('écran : la fiche montre la lecture ; ↶ reprend le décès ; « Non merci », puis reprise', async () => {
            await fiche(); assert.match(await text(FI), /« Feu », présent, consentant.*Mort entre 1811 et 1812/); assert.deepStrictEqual(await sort(FI), []); await photo('05-fiche', FI); await clic(`${FI} [data-apa-defaire]`); await until(() => morts().length === 0, 'le décès repris'); await fiche();
            await clic(`${FI} [data-apa-plus]`); await until(() => X(() => { const b = [...document.querySelectorAll('[role="menuitem"]')].find(x => /Non merci/.test(x.textContent)); if (!b) return false; b.click(); return true; }), 'Non merci'); await la(`${FI} [data-apa-oui]`); await clic(`${FI} [data-apa-oui]`); await until(async () => /sûr/.test(await text(FI)) && !(await X(s => !!document.querySelector(`${s} [data-apa-oui]`), FI)), 'la reprise');
        });
        await t('écran : dans l’enquête : la pièce numérotée, la piste fermée, « Ce que j’ai écarté », le rapport', async () => {
            await X(async () => { const l = await LCNDA_EXT.archivesParlent.rows({person: 501}); await LCNDA_EXT.archivesParlent.post({op: 'into', id: l[0].id, investigation_id: 61, bloc: 'Les mariages'}); }); await enq(); const B0 = '[data-enq-blk]:has(.apa-slot)'; assert.match(await text(B0), /Les mariages\s*P1/); await photo('06-enquete', B0);
            await X(() => { const s = window.apaPoses = []; new MutationObserver(l => l.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) [n, ...n.querySelectorAll('*')].filter(e => e.matches('.apa-slot')).forEach(e => s.push([!!e.querySelector('.apa-l .apa-regt'), Math.round(e.getBoundingClientRect().height)])); }))).observe(document.getElementById('workspace'), {childList: true, subtree: true}); });
            await X(() => [...document.querySelectorAll('.apa-slot [data-apa-go]')].find(b => /Fermer/.test(b.textContent)).click()); await until(() => X(() => [...document.querySelectorAll('[data-enq-blk]')].some(b => /Ce que j’ai écarté et pourquoi/.test(b.textContent) && /Le décès d’Antoine DURAND avant 1811, ou après 1812/.test(b.textContent))), 'ce qui est écarté'); const poses = await X(() => window.apaPoses); assert.ok(poses.length, 'la page s’est redessinée'); assert.ok(poses.every(([plein, h]) => plein && h > 200), 'le bloc est posé entier, la page ne saute pas : ' + JSON.stringify(poses)); await until(async () => /piste fermée/.test(await text(B0)), 'la piste fermée dans son bloc');
            const r = await X(async () => (await window.LCNDA_PARTS.enqReportHtml(61)).html); assert.match(r, /id="piece-1"/); assert.match(r, /\.apa-piece\{/); assert.match(r, /Antoine DURAND est mort entre 1811/); assert.match(r, /3 E 45, Mariages de Villeneuve/); assert.doesNotMatch(r, /<button|data-apa-go/);
            if (PHOTOS) { const q = await W.page.context().newPage(); await q.setViewportSize({width: 900, height: 1200}); await q.setContent(r, {waitUntil: 'load'}); await q.screenshot({path: path.join(PHOTOS, '07-rapport.png'), fullPage: true}); await q.close(); }
        });
        await t('écran : le « 🧭 Plan de recherche » de l’enquête propose les pistes ouvertes par l’archive ; un clic les ajoute', async () => {
            await X(async () => { const A = LCNDA_APP, d = await A.api('enquetes_plus', {op: 'detail', id: 61}), p = (d.result ?? d).extras.perso; await A.api('enquetes_plus', {}, {method: 'POST', body: {op: 'perso_save', investigation_id: 61, perso: {...p, custom: [...p.custom, {id: 'c_plan1', kind: 'rplan', title: '', rows: []}]}}}); }); await X(() => LCNDA_APP.setModule('listes')); await enq();
            await until(() => X(() => { const b = document.querySelector('[data-enq-blk="c_plan1"]'); if (!b) return false; b.scrollIntoView({block: 'center'}); return !!b.querySelector('[data-k7-plan-arch]'); }), 'les pistes de l’archive dans le plan'); assert.match(await text('[data-enq-blk="c_plan1"]'), /D’après tes lectures d’archives.*Le décès d’Antoine DURAND, entre 1811 et 1812/);
            await clic('[data-k7-plan-arch]'); await until(async () => /Le décès d’Antoine DURAND, entre 1811 et 1812 · Les tables.*0 faite(\(s\))? sur 1/.test(await text('[data-enq-blk="c_plan1"]')), 'la source dans le plan');
        });
        await t('écran : « ＋ Ajouter un bloc » → « Pour chercher » → une archive qui parle, puis choisir l’archive', async () => {
            await X(() => [...document.querySelectorAll('button')].find(b => /Ajouter un bloc/.test(b.textContent)).click()); await la('dialog[open] [data-enq-lib-xkind="archive"]'); assert.ok(await X(() => /Pour chercher/.test(document.querySelector('dialog[open] [data-enq-lib-xkind="archive"]').closest('details').querySelector('summary').textContent))); await clic('dialog[open] [data-enq-lib-xkind="archive"]');
            await la('[data-apa-choisir]'); await clic('[data-apa-choisir]'); await la('dialog[open] .apa-as'); await photo('08-choisir'); await X(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
        });
        await t('écran : la fiche d’une personne décédée → « ＋ Ajouter un bloc » → « Les archives qui parlent » ; jamais sur celle d’une personne vivante', async () => {
            const lib = async id => { await X(i => LCNDA_APP.openPersonById(i), id); await until(() => X(i => Number(LCNDA_APP.state.currentPerson?.person?.id) === i && !!document.querySelector('[data-fbd-add-open]'), id), 'la fiche'); await clic('[data-fbd-add-open]'); await la('dialog[open].fbd-add-dlg'); return X(() => !!document.querySelector('dialog[open] [data-fbd-pick="apa:add"]')); };
            assert.strictEqual(await lib(504), false); await X(() => document.querySelectorAll('dialog[open]').forEach(d => d.close())); assert.strictEqual(await lib(502), true); await clic('dialog[open] [data-fbd-pick="apa:add"]'); await la('dialog[open] .apa-as'); await clic('dialog[open] [data-apa-prend="encadrer"], dialog[open] [data-apa-a="encadrer"] button'); await until(async () => /Jeanne LACOMBE/.test(await text(`${D} .apa-qui`)), 'la personne est déjà choisie'); await X(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
        });
        await t('écran : un dépouillement : la cote, la page, la personne et les mots de la ligne sont repris', async () => {
            await X(() => { LCNDA_APP.state.researchKind = 'archive_digest'; LCNDA_APP.setModule('recherche'); }); await la('[data-archive-digest-id="1"] [data-apa-digest]'); await clic('[data-archive-digest-id="1"] [data-apa-digest]'); await la('dialog[open] [name="apa-qui"]'); assert.match(await text('dialog[open] fieldset'), /Antoine DURAND.*Jeanne LACOMBE.*Quelqu’un d’autre/); await X(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
            await X(() => LCNDA_EXT.archivesUi.aller({liste: 'depouillements'})); await until(() => X(() => { if (!LCNDA_EXT.openDepouillement) return false; LCNDA_EXT.openDepouillement(1, '12'); return true; }), 'les dépouillements'); await la('[data-dp-apa1]'); await clic('[data-dp-apa1]'); await la('dialog[open] [data-apa-prend="feu"]'); await clic('dialog[open] [data-apa-prend="feu"]'); await la(`${D} [data-apa-s="cote"]`); await until(async () => /Antoine DURAND/.test(await text(`${D} .apa-qui`)), 'la personne');
            assert.deepStrictEqual(await X(d => ['cote', 'page', 'dit'].map(k => document.querySelector(`${d} [data-apa-s="${k}"]`).value), D), ['2 E 146', '12', 'DURAND · Antoine · 24 ans · laboureur']); await clic(`${D} [data-h-close]`);
        });
        await t('écran : mes lectures ; toute ma base passée en revue ; ouvrir une ligne la prépare', async () => {
            await page('lectures'); await la('.apa-lec'); assert.match(await text('.apa-lec'), /Antoine DURAND.*Quand Antoine est-il mort.*3 E 45/); await page('revue'); await clic('[data-apa-go1]'); await until(() => X(() => !document.querySelector('[data-apa-go1]').disabled && document.querySelectorAll('.apa-rv').length > 1), 'la revue', 120000); assert.match(await text('[data-apa-dit]'), /fiches relues/); assert.doesNotMatch(await text('#workspace .apa-onglet'), /Zoé|Étienne/);
            await X(() => { document.querySelector('[data-apa-rv="feu"]').open = true; }); assert.deepStrictEqual(await sort('#workspace'), []); await photo('09-revue', '.apa-tot'); await clic('[data-apa-rv="feu"] [data-apa-lire]'); await la(`${D} .apa-li`); await clic(`${D} [data-h-close]`);
        });
        await t('écran : les réglages : une archive rangée à part, renommée, déplacée ; seulement les sûres ; ↺ et ↶', async () => {
            await X(() => LCNDA_EXT.archivesParlent.openSettings('feu')); await la('.apa-mes [data-apa-cle="feu"] details[open] [data-apa-k]'); assert.deepStrictEqual(await sort('#workspace'), []); await photo('10-reglages', '.apa-mes'); const S = () => X(() => LCNDA_EXT.archivesParlent.settings());
            await X(() => { const r = document.querySelector('[data-apa-c="montrer"][value="sur"]'); r.click(); const n = document.querySelector('[data-apa-cle="feu"] [data-apa-nom]'); n.value = 'Les parents dits feu'; n.dispatchEvent(new Event('change', {bubbles: true})); document.querySelector('[data-apa-cle="dispense"] [data-apa-off]').click(); document.querySelector('[data-apa-cle="feu"] [data-apa-haut="1"]').click(); });
            let s = await S(); assert.strictEqual(s.montrer, 'sur'); assert.strictEqual(s.noms.feu, 'Les parents dits feu'); assert.deepStrictEqual(s.off, ['dispense']); assert.ok(s.ordre.length && s.ordre[0] !== 'feu'); assert.strictEqual(await X(() => document.querySelectorAll('.apa-mds li').length), 1, 'le modèle de ligne');
            const fichier = n => ({name: 'modeles.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({app: 'lcnda', sorte: 'archives-modeles', modeles: s.modeles.map(m => ({...m, nom: n || m.nom}))}))}); await p.setInputFiles('[data-apa-mf]', fichier('')); await sleep(400); assert.strictEqual((await S()).modeles.length, 1, 'le même fichier n’ajoute rien'); await p.setInputFiles('[data-apa-mf]', fichier('Bureau de Montval')); await until(async () => (await S()).modeles.length === 2, 'un modèle importé'); await annuler('1 modèle importé'); await until(async () => (await S()).modeles.length === 1, '↶ de l’import');
            await page('choisir'); await la('.apa-as'); assert.match(await text('[data-apa-a="feu"]'), /Les parents dits feu/); assert.ok(!(await X(() => !!document.querySelector('[data-apa-a="dispense"]')))); await X(() => LCNDA_EXT.archivesParlent.openSettings()); await la('[data-apa-raz]'); await clic('[data-apa-raz]'); await until(async () => (await S()).montrer === 'tout', '↺'); assert.strictEqual((await S()).modeles.length, 1, 'les modèles restent');
            await annuler('Réglages remis comme au départ'); await until(async () => (await S()).montrer === 'sur', '↶'); await clic('[data-apa-raz]'); await until(async () => (await S()).montrer === 'tout', '↺ encore');
        });
        await t('écran : le style de l’app : coins carrés, aucune ombre floue, aucun dégradé, aucune police à empattements', async () => {
            await X(() => LCNDA_EXT.archivesParlent.open({cle: 'feu', exemple: true})); await la(`${D} .apa-c`); assert.deepStrictEqual(await X(d => { const out = new Set(); document.querySelectorAll(`${d} .apa *`).forEach(e => { if (e.closest('svg')) return; const c = getComputedStyle(e); if (parseFloat(c.borderTopLeftRadius) > 0 && !e.matches('input[type="radio"]') && !e.closest('[data-picker]')) out.add('coin rond ' + e.className); if (/gradient/.test(c.backgroundImage) && !e.matches('select')) out.add('dégradé ' + e.className); const m = /(-?[\d.]+)px (-?[\d.]+)px ([\d.]+)px/.exec(c.boxShadow); if (m && Number(m[3]) > 0) out.add('ombre floue ' + e.className); if (/Georgia|Times/.test(c.fontFamily.split(',')[0])) out.add('empattements ' + e.className); }); return [...out].slice(0, 6); }, D), []); await clic(`${D} [data-h-close]`);
        });
        await t('écran : « celles du père et de la mère » : gardée pour lui, la frise se lit aussi sur sa fiche à elle', async () => {
            const choisir = async v => { await X(() => LCNDA_EXT.archivesParlent.openSettings('feu')); await la(`.apa-mes [data-apa-cle="feu"] details[open] input[value="${v}"]`); await clic(`.apa-mes [data-apa-cle="feu"] details[open] input[value="${v}"]`); await sleep(500); };
            await choisir('deux'); await X(v => LCNDA_EXT.archivesParlent.open({cle: 'feu', person: 501, v}), {actes: [{id: 'a', date: '1811', quoi: 'mariage', nom: 'Pierre', dit: 'present'}, {id: 'b', date: '1812', quoi: 'mariage', nom: 'Marie', dit: 'feu'}]}); await until(async () => /Mort entre/.test(await text(`${D} .apa-d`)) && /Jeanne LACOMBE/.test(JSON.stringify(await X(async () => LCNDA_APP.api('apa_ctx', {person: 501})))), 'la conclusion'); await sleep(300); await clic(`${D} .modal-actions [type="submit"]`); await until(() => X(() => !document.querySelector('dialog[open]')), 'gardée');
            assert.match(String(W.sql('SELECT aussi FROM archive_readings ORDER BY id DESC LIMIT 1')[0][0]), /\b502\b/); await X(() => LCNDA_APP.openPersonById(502)); await until(() => X(s => { const b = document.querySelector(s); if (!b || Number(LCNDA_APP.state.currentPerson?.person?.id) !== 502) return false; window.LCNDA_SECTIONS?.revealBlock?.('archives_parlent'); return !!b.querySelector('.apa-l svg'); }, FI), 'la frise sur sa fiche à elle');
            assert.match(await text(FI), /Mort entre/); assert.deepStrictEqual(await sort(FI), []); await photo('17-deux-fiches', FI); await choisir('une');
        });
        await t('écran, 390 px sombre : la page, la fenêtre de chaque archive, la fiche, l’enquête, les réglages : rien ne sort du cadre', async () => {
            await p.addInitScript(() => { let v; Object.defineProperty(window, 'LCNDA_SETTINGS', {configurable: true, get: () => v, set: x => { try { if (x && typeof x === 'object') x['genealogie-design'] = JSON.stringify({...JSON.parse(x['genealogie-design'] || '{}'), preset: 'dark'}); } catch (_) {} v = x; }}); try { localStorage.setItem('genealogie-design', JSON.stringify({...JSON.parse(localStorage.getItem('genealogie-design') || '{}'), preset: 'dark'})); } catch (_) {} });
            await p.setViewportSize({width: 390, height: 844}); await p.goto(W.url, {waitUntil: 'commit'}); await until(() => X(() => !!(window.LCNDA_APP?.state?.csrf && window.LCNDA_APP.state.hasRendered)), 'l’app', 180000); assert.strictEqual(await X(() => document.documentElement.dataset.theme), 'dark'); await page('choisir'); await la('.apa-as'); assert.deepStrictEqual(await sort('#workspace'), []); await photo('11-telephone-page', '.apa-tabs');
            for (const c of K.toutes().map(d => d.cle)) { await X(k => LCNDA_EXT.archivesParlent.open({cle: k, exemple: true}), c); await until(() => X(d => !!document.querySelector(`${d} .apa-d .apa-cs`)?.children.length, D), c); await sleep(120); assert.deepStrictEqual(await sort(D), [], c); assert.deepStrictEqual(await coupes(D), [], c + ' : mots coupés'); if (c === 'feu') { await photo('12-telephone-fenetre', `${D} .apa-g`); await photo('13-telephone-conclusions', `${D} .apa-d`); } await clic(`${D} [data-h-close]`); await until(() => X(() => !document.querySelector('dialog[open]')), 'fermée'); }
            await fiche(); assert.deepStrictEqual(await sort(FI), [], 'la fiche'); assert.deepStrictEqual(await coupes(FI), [], 'la fiche : mots coupés'); await photo('14-telephone-fiche', FI); await enq(); assert.deepStrictEqual(await sort('.apa-slot'), [], 'l’enquête'); await X(() => LCNDA_EXT.archivesParlent.openSettings('feu')); await la('.apa-mes [data-apa-cle="feu"] details[open] [data-apa-k]'); assert.deepStrictEqual(await sort('#workspace'), [], 'les réglages'); await photo('15-telephone-reglages', '.apa-mes');
        });
        await t('écran : consultation : on lit, on ne change rien', async () => {
            const f = W.php("require 'lib/paths.php'; require 'lib/bootstrap.php'; echo kiosk_path();").trim(); fs.writeFileSync(f, JSON.stringify({hash: 'essai', since: '2026-12-05'})); W.take();
            try {
                await p.setViewportSize({width: 1440, height: 900}); await p.goto(W.url, {waitUntil: 'commit'}); await until(() => X(() => document.body?.classList.contains('is-kiosk') && !!window.LCNDA_APP?.state?.hasRendered), 'la consultation', 180000); await X(() => LCNDA_APP.openPersonById(501)); await until(() => X(s => { const b = document.querySelector(s); if (!b) return false; if (!window.LCNDA_SECTIONS?.revealBlock?.('archives_parlent')) b.scrollIntoView({block: 'start'}); return !!b.querySelector('.apa-c'); }, FI), 'la lecture sur la fiche'); await photo('16-consultation'); assert.match(await text(FI), /Mort entre 1811 et 1812/);
                assert.strictEqual(await X(s => document.querySelectorAll(`${s} [data-apa-tic], ${s} [data-apa-go*="fermer"], ${s} [data-apa-defaire], ${s} [data-apa-plus], ${s} [data-apa-mod1], ${s} [data-apa-new]`).length, FI), 0); await page('choisir'); assert.ok(!(await X(() => !!document.querySelector('[data-apa-p="revue"], [data-apa-neuve]')))); await X(() => LCNDA_EXT.archivesParlent.open({cle: 'feu', person: 501})); await sleep(400); assert.ok(!(await X(() => !!document.querySelector('dialog[open].apa-dlg'))));
                const r = await X(async () => (await window.LCNDA_PARTS.enqReportHtml(61)).html); assert.match(r, /Mort entre 1811 et 1812/); assert.match(r, /3 E 45/); assert.doesNotMatch(r, /Rien à encadrer/);
            } finally { fs.rmSync(f, {force: true}); }
        });
        await t('écran : aucune erreur de script, aucune erreur PHP', () => { assert.deepStrictEqual(W.errs.filter(e => /^(JS|console|fenêtre)/.test(e)).slice(0, 5), []); const log = fs.existsSync(W.logFile) ? fs.readFileSync(W.logFile, 'utf8') : ''; assert.doesNotMatch(log, /PHP (Warning|Notice|Fatal|Deprecated|Parse)/, (log.match(/PHP (Warning|Notice|Fatal|Deprecated|Parse).*/) || [''])[0]); });
    } finally { await W.stop(); }
    if (fails) { console.log(`\n${fails} essai(s) en échec`); process.exit(1); }
    console.log('\nTout passe.');
    process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
