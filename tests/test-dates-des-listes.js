#!/usr/bin/env node
/* 📅 Une date montrée est écrite en toutes lettres, dans la langue de l'écran : « 20 sept. 2002 », jamais « 2002-09-20 ».
 * Listes de « Données », rappels du tableau de bord, date de lecture des licences. Et quand la source (Wikidata, Wikipédia) ne connaît que
 * l'année, elle écrit « 1689-01-01 » : l'app n'écrit que « 1689 », jamais un 1er janvier que personne n'a dit.
 *   node tests/test-dates-des-listes.js */
'use strict';
const assert = require('assert'), R = require('./robot-maladroit.js');
let rates = 0;
const t = async (nom, f) => { try { await f(); console.log('✓ ' + nom); } catch (e) { rates++; console.log(`✗ ${nom}\n  ${String(e?.message || e).slice(0, 700)}`); } };
const CHIFFRES = /\b\d{4}-\d\d-\d\d\b/;

(async () => {
    const B = await R.start({base: 'famille', w: 1280, h: 860}), p = B.page, S = await R.screens(B);
    const voir = async (id, attendu) => { await R.show(B, S.find(x => (x.id || x.hash) === id)); await p.waitForSelector(attendu, {state: 'attached'}); await B.quiet(400, 6000); };
    const cases = sel => p.evaluate(s => [...document.querySelectorAll(s)].map(x => x.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean), sel);
    try {
        await t('avalanches (Wikidata) : le jour en toutes lettres, l’année seule quand on ne sait qu’elle', async () => {
            await voir('donnees/data_l10t_avalanches', '.ld-table tbody tr'); const c = await cases('.ld-table tbody td');
            assert.deepEqual(c.filter(x => CHIFFRES.test(x)), []); assert.ok(c.some(x => /^\d{1,2} (janv|févr|mars|avr|mai|juin|juil|août|sept|oct|nov|déc)/.test(x)), 'des jours en toutes lettres');
            const l = await p.evaluate(() => [...document.querySelectorAll('.ld-table tbody tr')].map(r => r.textContent.replace(/\s+/g, ' ')).find(x => /1689/.test(x)) || ''); assert.ok(/1689/.test(l) && !/1 janv|1er janv/.test(l), l.slice(0, 120));
            assert.ok(await p.evaluate(() => [...document.querySelectorAll('.ld-table td.ld-jour')].every(x => /^\d{4}-\d\d-\d\d$/.test(x.dataset.sortValue))), 'le tri garde la date exacte');
        });
        await t('en anglais, la même liste dit les dates en anglais', async () => {
            await p.evaluate(() => LCNDA_I18N.setLang('en')); await voir('donnees/data_l10t_avalanches', '.ld-table tbody tr'); const c = await cases('.ld-table tbody td.ld-jour');
            assert.ok(c.some(x => /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sept?|Oct|Nov|Dec)\b/.test(x)) && !c.some(x => /janv|févr|août/.test(x)), c.slice(0, 5).join(' | ')); await p.evaluate(() => LCNDA_I18N.setLang('fr'));
        });
        await t('les tableaux de licences : la date de lecture en toutes lettres', async () => {
            for (const id of ['maintenance/telech_i', 'maintenance/archives_dispo', 'maintenance/lot8_monde_village']) { await voir(id, '#workspace .data-table td'); assert.deepEqual((await cases('#workspace .data-table td')).filter(x => CHIFFRES.test(x) && x.length < 40).slice(0, 4), [], id); }
        });
        await t('tableau de bord : un rappel dit « Le 24 décembre 2026 »', async () => {
            await p.evaluate(() => LCNDA_APP.dashboardStart.apply('tout')); await voir('dashboard', '.dashboard-row'); const l = (await cases('.dashboard-row small')).filter(x => /Rappel libre/.test(x));
            assert.ok(l.length, 'le rappel de la base d’essai est là'); assert.deepEqual(l.filter(x => CHIFFRES.test(x) || !/^(Le|Avant le|Après le) \d{1,2} \p{L}+ \d{4}/u.test(x)), []);
        });
        assert.deepEqual(B.take().filter(x => /pageerror|TypeError|ReferenceError/.test(String(x.text || x))), [], 'aucune erreur dans la page');
    } finally { await B.stop(); }
    console.log(rates ? `✗ ${rates} en échec` : 'Tout est bon.'); process.exit(rates ? 1 : 0);
})().catch(e => { console.error(String(e?.stack || e).slice(0, 900)); process.exit(1); });
