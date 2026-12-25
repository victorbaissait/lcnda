'use strict';
/**
 * « 🩺 Soins » d'un animal est une partie du bloc « 🩺 Santé » de sa fiche ; l'ordre et les blocs cachés choisis sont gardés.
 * node tests/test-choix-soins.js  (CHROMIUM_PATH si besoin)
 */
try { require('playwright'); } catch (_) { console.log('Playwright absent : sauté'); process.exit(0); }
const R = require('./robot-maladroit.js');

let fail = 0;
const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) fail++; };
const wait = ms => new Promise(r => setTimeout(r, ms));

(async () => {
    const B = await R.start({base: 'famille', w: 1440, h: 900, dark: false});
    const page = B.page;
    await B.go('#people');
    const made = await B.post('save_pet', {data: {name: 'Rex', species: 'chien', vaccines: [{vaccine: 'Rage', date: '01/02/2026', next: '01/02/2027'}]}, make_person: true});
    const personId = Number(made.result?.person_id ?? made.person_id);
    const other = await B.post('save_pet', {data: {name: 'Bijou', species: 'chat'}, make_person: true});
    const otherId = Number(other.result?.person_id ?? other.person_id);

    const open = async (id = personId) => {
        await B.go('#dashboard'); await wait(300);
        await page.evaluate(i => window.LCNDA_APP.openPersonById(i), id);
        await wait(2000);
        await page.evaluate(() => window.LCNDA_SECTIONS?.revealBlock?.('animal_health'));
        await wait(800);
        /* les blocs loin de l'écran dorment (app-fiche-lazy.js) : on va jusqu'à celui qu'on regarde */
        await page.evaluate(() => document.querySelector('.person-page [data-pblock="animal_health"], .person-page [data-pblock="animal_care"]')?.scrollIntoView({block: 'start'}));
        await wait(1500);
    };
    const look = () => page.evaluate(() => {
        const health = document.querySelector('.person-page [data-pblock="animal_health"]'), part = document.querySelector('.person-page [data-ss-part="animal_care"]');
        const body = health?.querySelector('.card-body') || health;
        return {health: !!health, part: !!part, inside: !!(part && health?.contains(part)), alone: !!document.querySelector('.person-page [data-pblock="animal_care"]'),
            first: !!(part && body && (body.firstElementChild === part)), secs: [...(part?.querySelectorAll('[data-ss-sec]') || [])].map(x => x.dataset.ssSec),
            buttons: part ? part.querySelectorAll('[data-ss-add]').length : 0, hide: !!part?.querySelector('[data-ss-hide-part]')};
    });
    const setBlocks = (hidden, careFirst) => page.evaluate(([h, first]) => {
        const app = window.LCNDA_APP, s = app.personBlockSettings(0, 'animal');
        s.hidden = s.hidden.filter(k => !['animal_care', 'animal_health'].includes(k)).concat(h);
        if (first) { s.order = s.order.filter(k => k !== 'animal_care'); s.order.splice(s.order.indexOf('animal_health'), 0, 'animal_care'); }
        app.savePersonBlockSettings(s, 0, 'animal');
    }, [hidden, careFirst]);

    await open();
    let v = await look();
    if (!v.part) console.log(await page.evaluate(id => { const h = document.querySelector('.person-page [data-pblock="animal_health"]'); return JSON.stringify({fn: typeof window.LCNDA_EXT.suiviSoins?.carePart, lay: window.LCNDA_APP.personBlockSettings(id, 'animal').hidden.filter(k => /animal/.test(k)), cls: h?.className, html: h?.innerHTML.slice(0, 400), care: window.LCNDA_EXT.suiviSoins?.carePart?.(window.LCNDA_APP.state.currentPerson)?.html.slice(0, 200)}); }, personId));
    ok(v.health && v.part && v.inside && !v.alone, 'les soins sont dans « 🩺 Santé », plus de bloc à part ' + JSON.stringify(v));
    ok(['care', 'worm', 'course', 'docs', 'food'].every(k => v.secs.includes(k)) && v.buttons >= 3, 'rien de perdu : les cinq parties et leurs boutons ＋');
    ok(!v.first, 'ordre de départ : après la santé écrite');
    ok(/Rage/.test(await page.locator('.person-page [data-ss-part="animal_care"]').innerText()), 'le rappel du vaccin est là');

    await setBlocks([], true); await open();
    v = await look();
    ok(v.inside && v.first, 'ordre choisi (« Soins » avant « Santé ») : la partie en tête du bloc');

    await setBlocks(['animal_care'], false); await open();
    v = await look();
    ok(v.health && !v.part && !v.alone, '« Soins » caché par l’utilisateur : la partie reste cachée');

    await setBlocks(['animal_health'], false); await open();
    v = await look();
    ok(!v.health && v.alone, '« Santé » caché, « Soins » montré : les soins restent sur la fiche, rien ne disparaît');

    /* « Ne plus l’afficher » depuis la partie, puis la remettre par « ＋ Ajouter un bloc » */
    await setBlocks([], false); await open();
    await page.locator('.person-page [data-ss-hide-part]').click();
    await page.waitForSelector('dialog[open]');
    await page.evaluate(() => document.querySelector('dialog[open] form').requestSubmit());
    await wait(2500);
    v = await look();
    const hidden = await page.evaluate(id => window.LCNDA_APP.personBlockSettings(id, 'animal').hidden.includes('animal_care'), personId);
    ok(hidden && v.health && !v.part, '« Ne plus l’afficher » retire la partie, la santé reste');

    await setBlocks([], false); await open(otherId);
    ok((await look()).inside, 'un autre animal : pareil');

    const label = await page.evaluate(() => (window.LCNDA_APP.defaultPersonBlocks.find(r => r[0] === 'animal_care') || [])[1]);
    ok(/partie de « Santé »/.test(label), 'dans les réglages des blocs : « partie de Santé »');

    await setBlocks([], false); await page.setViewportSize({width: 390, height: 800}); await open();
    for (const theme of ['light', 'dark']) {
        const over = await page.evaluate(t => { document.documentElement.dataset.theme = t; const s = document.querySelector('.person-page [data-ss-part="animal_care"]'), r = s.getBoundingClientRect(); return r.right <= window.innerWidth - 8 && r.left >= 8 ? 0 : 1; }, theme);
        ok(!over, `390 px, ${theme === 'dark' ? 'sombre' : 'clair'} : la partie tient dans l’écran`);
    }
    if (process.env.SHOT) { await page.locator('.person-page [data-ss-part="animal_care"]').scrollIntoViewIfNeeded(); await page.screenshot({path: process.env.SHOT}); }
    await B.stop();
    console.log(fail ? `✗ ${fail} échec(s)` : '✓ soins : tout est bon');
    process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
