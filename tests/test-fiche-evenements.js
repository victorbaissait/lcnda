#!/usr/bin/env node
/* La fiche d'une personne : les événements sont à côté de l'identité (choix du 27 décembre 2026). Avant, « Chercher sur internet » et « Où chercher ? »,
 * qui prennent toute la largeur, passaient entre les deux : un grand vide restait à droite de l'identité.
 *  - fenêtre d'ordinateur : même ligne, sans vide ; téléphone : juste dessous ;
 *  - un rangement gardé avant ce changement (sans « rang ») dont le haut n'avait pas bougé suit ; un haut rangé à la main, ou rangé depuis, reste tel quel.
 *   node tests/test-fiche-evenements.js */
'use strict';
const assert = require('assert'), R = require('./robot-maladroit.js');
let rates = 0;
const t = async (nom, f) => { try { await f(); console.log('✓ ' + nom); } catch (e) { rates++; console.log(`✗ ${nom}\n  ${String(e?.message || e).slice(0, 600)}`); } };
(async () => {
    const B = await R.start({base: 'famille', w: 1440, h: 900}), p = B.page;
    try {
        const ouvrir = async () => { await p.evaluate(async () => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); document.querySelector('.person-page')?.remove(); await LCNDA_APP.openPersonById(3); }); await p.waitForFunction(() => LCNDA_APP.state.currentPerson?.person?.id === 3 && document.querySelector('.person-page [data-pblock="events"] .event-row, .person-page [data-pblock="events"] [data-event-id], .person-page [data-pblock="events"] .card-body')); };
        const places = () => p.evaluate(() => { const r = k => { const x = document.querySelector(`.person-page [data-pblock="${k}"]`).getBoundingClientRect(); return {g: Math.round(x.left), d: Math.round(x.right), h: Math.round(x.top), b: Math.round(x.bottom)}; }; return {id: r('identity'), ev: r('events'), web: r('web_search')}; });
        for (const w of [1440, 1280, 1000]) await t(`${w} px : les événements à droite de l'identité, « Chercher sur internet » dessous`, async () => {
            await p.setViewportSize({width: w, height: 900}); await ouvrir(); const d = await places();
            assert.equal(d.ev.h, d.id.h, 'même ligne'); assert.ok(d.ev.g > d.id.d, 'à droite'); assert.ok(Math.abs(d.web.d - d.ev.d) < 4 && Math.abs(d.web.g - d.id.g) < 12, `les deux prennent toute la largeur, comme la recherche (${JSON.stringify(d)})`); assert.ok(d.web.h >= Math.max(d.id.b, d.ev.b), 'la recherche passe dessous');
        });
        await t('téléphone : les événements juste sous l\'identité', async () => {
            await p.setViewportSize({width: 390, height: 844}); await ouvrir(); const d = await places();
            assert.ok(d.ev.h >= d.id.b && d.ev.h - d.id.b < 60, JSON.stringify(d)); assert.ok(d.web.h >= d.ev.b);
        });
        await p.setViewportSize({width: 1440, height: 900});
        const animaux = await p.evaluate(() => LCNDA_APP.ANIMAL_BLOCKS), depart = await p.evaluate(a => LCNDA_APP.defaultPersonBlocks.map(b => b[0]).filter(k => !a.includes(k)), animaux);
        // l'ordre de la 0.11.0 : identité, doutes, décès possible, recherche…, puis les événements
        const haut = ['identity', 'doubts_open', 'veille_deces', 'web_search', 'ou_chercher', 'family_objects', 'family_memories'], ancien = [...haut, 'events', ...depart.filter(k => k !== 'events' && !haut.includes(k))];
        const lu = (reglage, personne = 0) => p.evaluate(({reglage, personne, animaux}) => { const k = 'genealogie-person-blocks' + (personne ? `-${personne}` : ''); localStorage.setItem(k, typeof reglage === 'string' ? reglage : JSON.stringify(reglage)); try { return LCNDA_APP.personBlockSettings(personne, 'human').order.filter(x => !animaux.includes(x)); } finally { localStorage.removeItem(k); } }, {reglage, personne, animaux});
        await t('au départ : identité, puis événements', () => { assert.deepEqual(depart.slice(0, 2), ['identity', 'events']); assert.equal(new Set(depart).size, depart.length, 'aucun bloc en double'); });
        await t('un rangement gardé avant, dont le haut n\'avait pas bougé, suit (général ou d\'une seule fiche)', async () => {
            for (const personne of [0, 3]) {
                const o = await lu({order: ancien, hidden: ['notes'], widths: {notes: '6'}}, personne); assert.deepEqual(o.slice(0, 5), ['identity', 'events', ...haut.slice(1, 4)]); assert.deepEqual([...o].sort(), [...depart].sort(), 'aucun bloc perdu');
                const bas = await lu({order: [...ancien.filter(k => k !== 'media'), 'media'], hidden: []}, personne); assert.deepEqual(bas.slice(0, 2), ['identity', 'events']); assert.equal(bas.at(-1), 'media', 'le bloc déplacé reste où il est');
            }
            const court = await lu({order: ['identity', 'web_search', 'events', 'media'], hidden: []}); assert.deepEqual(court.slice(0, 4), ['identity', 'events', 'web_search', 'media'], 'un vieux rangement, avec moins de blocs');
        });
        await t('un haut rangé à la main reste comme on l\'a mis', async () => {
            const cas = [['identity', 'notes', ...ancien.filter(k => !['identity', 'notes'].includes(k))], ['events', ...ancien.filter(k => k !== 'events')], ['web_search', ...ancien.filter(k => k !== 'web_search')], ['identity', 'web_search', 'media', 'events'], ['identity', 'family_memories', 'web_search', 'events', 'media']];
            for (const order of cas) assert.deepEqual((await lu({order, hidden: []})).filter(k => order.includes(k)), order, order.slice(0, 4).join());
            assert.deepEqual(await lu({order: ancien, hidden: [], assign: {identity: 's_ident', events: 's_life'}}), ancien, 'événements rangés dans une autre section');
        });
        await t('remis en dessous depuis : ils y restent', async () => {
            await p.evaluate(order => { const A = LCNDA_APP, s = A.personBlockSettings(0, 'human'); A.savePersonBlockSettings({...s, order}, 0, 'human'); }, ancien);
            const o = await p.evaluate(a => { const o = LCNDA_APP.personBlockSettings(0, 'human').order.filter(x => !a.includes(x)); localStorage.removeItem('genealogie-person-blocks'); return o; }, animaux); assert.deepEqual(o, ancien);
        });
        await t('un réglage abîmé ne casse rien', async () => { for (const v of ['{"order":"abc"}', '[]', 'null', '{"order":[3,null]}', '{']) assert.deepEqual(await lu(v), depart, v); });
        assert.deepEqual(B.take(), [], 'aucune erreur');
    } finally { await B.stop(); }
    console.log(rates ? `✗ ${rates} en échec` : 'Tout est bon.'); process.exit(rates ? 1 : 0);
})();
