'use strict';
/* 👤 Le nom de quelqu'un ne se traduit pas : « Berger », « Petit », « Noël » restent tels quels dans une autre langue.
 *     node tests/test-i18n-noms.js            (NO_BROWSER=1 : sans navigateur)
 * Le filet (app-i18n.js) traduit les textes français restés dans la page ; un nom de famille affiché seul est parfois aussi un mot (« Berger » → « Shepherd »).
 * L'app lit les noms dans les données qui arrivent du serveur (`apprendre`) : ceux-là, le filet les laisse.
 * 1. Node : appris, il reste ; pas appris, il se traduit ; un métier, un titre, une étiquette ne sont pas des noms ; en français rien ne change.
 * 2. Navigateur : liste des noms ouverte en premier, page d'un nom, fiche, arbre, graphiques des noms et des prénoms, 📄 un document lu. Base inventée.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
let failed = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const dict = code => JSON.parse(fs.readFileSync(path.join(root, 'assets/i18n', code + '.json'), 'utf8'));

(async () => {
    const I = require('../assets/js/app-i18n.js');
    const use = code => { I.provide(code, dict(code)); I.setLang(code); };
    await t('un mot français se traduit tant que personne ne s’appelle ainsi', () => {
        I.setLang('fr'); I.apprendre({last_name: 'Berger'}); use('en');
        for (const w of ['Berger', 'Petit', 'Noël', 'Charpentier']) assert.ok(I.translateText(w), w);
    });
    await t('un nom lu dans les données reste tel quel : seul, compté, à côté d’un autre, avec un symbole', () => {
        I.apprendre({ok: true, persons: [{id: 1, first_name: 'Jean Noël', last_name: 'Berger', events: [{spouse_last_name: 'Petit'}]}]});
        for (const w of ['Berger', ' Berger ', 'Noël', 'Petit', 'Berger (3)', 'Berger · Noël', '👤 Berger']) assert.equal(I.translateText(w), null, w);
    });
    await t('le nom entier « Jean MAZAUD » reste tel quel, même s’il sert d’exemple dans les dictionnaires ; {first_name: \'Prénom\'} n’est pas quelqu’un', () => {
        use('ru'); const avant = I.translateText('Jean MAZAUD'); assert.ok(avant, 'le nom d’exemple est écrit en russe');
        I.apprendre({persons: [{first_name: 'Jean', last_name: 'Mazaud'}], labels: {first_name: 'Prénom', last_name: 'Nom'}});
        assert.equal(I.translateText('Jean MAZAUD'), null); assert.ok(I.translateText('Prénom')); assert.ok(I.translateText('Nom')); assert.ok(I.translateText('† Décédé'));
        use('en');
    });
    await t('une étiquette « Berger : » reste une étiquette, et t() traduit toujours', () => {
        assert.match(I.translateText('Berger :') || '', /^Shepherd/); assert.equal(I.t('Petit'), dict('en').Petit);
    });
    await t('un métier, un titre, un libellé ne sont pas des noms de personnes', () => {
        I.apprendre([{occupation: 'Charpentier', title: 'Moulin', label: 'Blanc', name: 'Notaire', nom: 'Rivière'}]);
        for (const w of ['Charpentier', 'Moulin', 'Blanc', 'Notaire', 'Rivière']) assert.ok(I.translateText(w), w);
    });
    await t('📍 le nom d’un lieu reste aussi : seul ou avant la virgule ; ses mots, une étiquette et un pays se traduisent toujours', () => {
        for (const w of ['Grasse', 'Moulins', 'Couches', 'Sens', 'Château']) assert.ok(I.translateText(w), w);
        I.apprendre({places: [{id: 1, name: 'Grasse', county: 'Alpes-Maritimes', country: 'Suisse'}, {id: 2, name: 'Le Château', latitude: 45}], events: [{place: 'Moulins, Allier, France', place_name: 'Couches'}], person: {birth_place: 'Sens (Yonne)'}});
        for (const w of ['Grasse', 'Moulins', 'Couches', 'Sens', 'Moulins (3)', '📍 Sens']) assert.equal(I.translateText(w), null, w);
        I.apprendre({labels: {place: 'Lieu', city: 'Commune', birth_place: 'Lieu de naissance', county: 'Département', death_place: 'Décès', former_place_name: 'Ancien nom du lieu', residence_place: 'Résidence'}});
        for (const w of ['Château', 'Suisse', 'Lieu', 'Commune', 'Lieu de naissance', 'Département', 'Décès', 'Ancien nom du lieu', 'Résidence']) assert.ok(I.translateText(w), w);
        assert.equal(I.t('Sens'), I.t('Sens')); assert.notEqual(I.t('Moulins'), 'Moulins');
    });
    await t('le nom reste aussi dans une autre langue', () => { use('de'); assert.equal(I.translateText('Berger'), null); assert.ok(I.translateText('Charpentier')); });
    if (process.env.NO_BROWSER) { console.log(`\n${count} réussi(s), ${failed} échec(s)`); process.exit(failed ? 1 : 0); }

    let R; try { require('playwright'); R = require('./robot-maladroit.js'); } catch (_) { console.log('  (Playwright absent : partie navigateur sautée)'); }
    if (R) {
        const B = await R.start({base: 'famille', w: 1440, h: 950, lang: 'en'}), p = B.page, faux = /\b(Shepherd|Fountain|Christmas)\b/;
        for (const [a, b] of [['MAZAUD', 'Berger'], ['LACOMBE', 'Petit'], ['DURAND', 'Fontaine']]) B.sql(`UPDATE persons SET last_name='${b}' WHERE last_name='${a}'`);
        B.sql("UPDATE persons SET first_name='Noël' WHERE id=(SELECT min(id) FROM persons WHERE last_name='Berger' AND gender='male')");
        const id = Number(B.sql("SELECT min(id) FROM persons WHERE first_name='Noël'")[0][0]), texte = s => p.evaluate(q => [...document.querySelectorAll(q)].map(e => e.innerText).join('\n'), s);
        const juste = async (s, ...mots) => { const x = await texte(s); for (const m of mots) assert.ok(x.includes(m), `« ${m} » absent : ${x.slice(0, 300)}`); assert.ok(!faux.test(x), `traduit par erreur : ${(x.match(faux) || [])[0]} dans ${s}`); return x; };
        await t('la liste des noms, ouverte en premier, et la page d’un nom', async () => {
            await p.evaluate(() => { LCNDA_APP.state.listType = 'surnames_list'; LCNDA_APP.setModule('listes'); }); await p.waitForSelector('[data-lp-sn-open="Berger"]'); await B.quiet(500);
            assert.match(await juste('.lp-page', 'Berger', 'Fontaine', 'Petit'), /Bearers|Period|Places/i);
            await p.click('[data-lp-sn-open="Berger"]'); await p.waitForSelector('[data-lp="surname"]'); await B.quiet(500); await juste('.lp-page', 'Berger');
        });
        await t('la fiche : le nom et le prénom restent, les titres sont traduits', async () => {
            await B.go('#personnes/' + id); await p.waitForSelector('.data-row dd'); await B.quiet(700); const x = await juste('#workspace, main', 'Berger', 'Noël'); assert.match(x, /Identity/i);
        });
        await t('l’arbre', async () => { await B.go('#graphiques'); await p.waitForSelector('.td-name'); await B.quiet(700); await juste('.td-name', 'Berger'); });
        await t('les graphiques des noms et des prénoms', async () => {
            for (const [k, m] of [['surnames', 'Berger'], ['firstnames', 'Noël']]) { await p.evaluate(k => { const s = LCNDA_APP.state; s.graphMode = 'stats'; s.graphStatsType = k; LCNDA_APP.setModule('graphiques'); }, k); await p.waitForFunction(m => (document.querySelector('#workspace, main')?.innerText || '').includes(m), m); await B.quiet(500); await juste('#workspace, main', m); }
        });
        await t('📄 un document lu : ses phrases et ses noms restent écrits comme ils sont, les étiquettes de l’app se traduisent', async () => {
            const html = `<h1>Rose Berger, dentellière</h1><p>Version 1, 3 mai 2024.</p><h2>L’essentiel</h2><p>Rose Berger arrive à Montval vers 1805.</p><h2>Ce qu’on sait</h2><table><tr><th>Fait</th><th>Ce qu’on sait</th><th>Degré</th></tr><tr><td>Naissance</td><td>4 février 1781, Mérillon</td><td>Établi</td></tr><tr><td>Métier</td><td>dentellière</td><td>Probable</td></tr><tr><td>Décès</td><td>après 1840</td><td>Établi</td></tr></table>`;
            await p.evaluate(() => window.LCNDA_EXT.rangerTrouve.open('document')); await p.waitForSelector('.dlu [data-z="in"]', {state: 'attached'});
            await p.setInputFiles('.dlu [data-z="in"]', {name: 'rose.html', mimeType: 'text/html', buffer: Buffer.from('<!DOCTYPE html><meta charset="utf-8"><title>Rose</title>' + html)}); await p.waitForSelector('.dlu .dlu-et', {timeout: 60000});
            await p.evaluate(() => window.LCNDA_EXT.documentLu.aller(2)); await p.waitForFunction(() => /vers 1805/.test(document.querySelector('.dlu')?.innerText || '')); await B.quiet(500);
            const page = await p.evaluate(() => document.querySelector('.dlu').innerText); assert.match(page, /Rose Berger arrive à Montval vers 1805/); assert.match(page, /Établi/); assert.match(page, /Dates and events/i, 'les mots de l’app sont en anglais'); assert.doesNotMatch(page, /Shepherd|\bPink\b|about 1805|Workbench/);
            await p.evaluate(() => window.LCNDA_EXT.documentLu.toutSur('lui')); await p.waitForSelector('.dlu [data-tn]'); await B.quiet(300);
            const tout = await p.evaluate(() => [...document.querySelectorAll('.dlu [data-z="d6"] tr')].map(r => r.innerText.replace(/\s+/g, ' ')).join(' ¦ ')); assert.match(tout, /Birth .*4 février 1781/); assert.match(tout, /Occupation .*dentellière/); assert.match(tout, /Death .*après 1840/);
        });
        await B.stop();
    }
    console.log(`\n${count} réussi(s), ${failed} échec(s)`); process.exit(failed ? 1 : 0);
})();
