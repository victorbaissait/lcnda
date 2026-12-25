'use strict';
/**
 * 📐 Tableau de bord court ou complet : une base neuve s'ouvre sur une douzaine de blocs et demande « court ou complet ? » ;
 * une base d'avant garde tout ; la page rangée à la main n'est jamais perdue ; on change d'avis par ⋯ ou par la colonne.
 *     node tests/test-tableau-court.js        (SHOTS=<dossier> : des images ; NO_BROWSER=1 : la base seulement)
 */
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const R = require('./robot-maladroit.js');
const O = require('./lib/ordinateurs.js')('tableau-court');

let ko = 0;
const t = async (nom, fn) => { try { await fn(); console.log('✓', nom); } catch (e) { ko++; console.log('✗', nom, '\n   ', String(e && e.message || e).split('\n').slice(0, 6).join('\n    ')); } };
const image = async (p, nom) => { if (process.env.SHOTS) await p.screenshot({path: path.join(process.env.SHOTS, nom + '.png')}); };

/** ce que montre le tableau de bord : les blocs dessinés, le cadre du choix, ce qui est coché */
const lit = p => p.evaluate(() => {
    const box = document.querySelector('#workspace [data-dash-start]'), A = window.LCNDA_APP;
    return {blocs: document.querySelectorAll('#workspace .dashboard-grid > *').length, tout: A.defaultDashboardBlocks.length, cadre: !!box,
        choix: box ? [...box.querySelectorAll('input[name=dash-start]')].map(i => i.value) : [], coche: box?.querySelector('input:checked')?.value || '',
        types: A.dashboardBlockSettings().widgets.map(w => w.type)};
});
const jusqua = async (p, ok, quoi) => { let s; for (let i = 0; i < 150; i++) { s = await lit(p).catch(() => null); if (s && ok(s)) return s; await p.waitForTimeout(100); } assert.fail(`${quoi} : ${JSON.stringify({...s, types: s?.types?.length})}`); };
const coche = (p, v) => p.locator(`#workspace [data-dash-start] input[value="${v}"]`).check();
const menu = async p => { await p.locator('#workspace .dash-head .ui-ph-more-btn').click(); await p.locator('.ui-actmenu-i:has-text("Court ou complet")').click(); };

(async () => {
    /* ── ce que la base retient : le réglage n'est posé que sur une base neuve, une sauvegarde remise garde le sien ── */
    const KEY = "SELECT value FROM app_settings WHERE key='genealogie-dashboard-blocks'", NEUF = {depart: 'court', demander: 1};
    await t('première fiche ou premier GEDCOM : la base neuve commence en court et pose la question', async () => {
        const a = O.vide('fiche'), b = O.vide('gedcom'), ged = path.join(O.TMP, 'essai.ged');
        fs.writeFileSync(ged, '0 HEAD\n1 SOUR ESSAI\n1 GEDC\n2 VERS 5.5.1\n1 CHAR UTF-8\n0 @I1@ INDI\n1 NAME Pierre /MAZAUD/\n1 SEX M\n0 TRLR\n');
        const r = await O.avec(a, s => s.post('save_person', {first_name: 'Anne', last_name: 'LACOMBE', gender: 'female', init_if_missing: true})); assert.equal(r.status, 200, JSON.stringify(r.data).slice(0, 200));
        const g = await O.avec(b, s => s.envoie('import_package', ged, 'essai.ged')); assert.equal(g.status, 200, JSON.stringify(g.data).slice(0, 200));
        for (const d of [a, b]) assert.deepEqual(JSON.parse(O.q(d, KEY)[0].value), NEUF);
    });
    await t('sauvegarde remise dans une app neuve : le tableau d’avant, rangé ou jamais rangé, sans question', async () => {
        const mien = JSON.stringify({widgets: [{id: 'a', type: 'reminders', width: '6', limit: 10, config: {}}]});
        for (const [nom, seed, attendu] of [['range', `$pdo->prepare("INSERT INTO app_settings(key,value) VALUES('genealogie-dashboard-blocks',?)")->execute(['${mien}']);`, [mien]], ['jamais', '', []]]) {
            const a = O.base(nom, seed), b = O.vide(nom + '-remis'), f = await O.avec(a, s => s.zip(path.join(O.TMP, nom + '.zip')));
            const r = await O.avec(b, s => s.importe(f)); assert.equal(r.status, 200, JSON.stringify(r.data).slice(0, 200));
            assert.equal(O.q(b, 'SELECT count(*) n FROM persons')[0].n, 3); assert.deepEqual(O.q(b, KEY).map(x => x.value), attendu, nom);
        }
    });
    if (process.env.NO_BROWSER) { console.log(ko ? `${ko} échec(s)` : 'Tout est bon (base seulement).'); process.exit(ko ? 1 : 0); }

    /* ── une base neuve, depuis l'écran d'installation ── */
    let B = await R.start({base: 'installation', w: 1280, h: 900}), p = B.page;
    await t('base neuve : douze blocs, et le choix en haut de la page (« Court » coché)', async () => {
        await p.locator('[data-pl-empty-any]').click();
        const s = await jusqua(p, x => x.cadre && x.blocs > 0, 'le cadre du choix');
        assert.equal(s.coche, 'court'); assert.deepEqual(s.choix, ['court', 'tout']); assert.equal(s.blocs, 12); assert.ok(s.tout > 150, 'le catalogue : ' + s.tout);
        assert.equal(s.types[0], 'stats');
        await p.locator('button:visible:has-text("Plus tard")').click(); // la « petite visite » proposée à une base neuve passe d'abord
        await p.waitForTimeout(600); await image(p, 'neuf');
    });
    await t('« Complet » montre tout, « Court » revient : le cadre reste, rien d’autre ne change', async () => {
        await coche(p, 'tout'); let s = await jusqua(p, x => x.blocs === x.tout, 'tous les blocs'); assert.equal(s.coche, 'tout'); assert.ok(s.cadre);
        await coche(p, 'court'); s = await jusqua(p, x => x.blocs === 12, 'douze blocs'); assert.equal(s.coche, 'court'); assert.deepEqual(s.choix, ['court', 'tout']);
    });
    await t('la page rangée à la main est gardée : « Le mien » la remet telle quelle', async () => {
        await p.evaluate(async () => { const A = window.LCNDA_APP, s = A.dashboardBlockSettings(); s.widgets.splice(1, 1); s.widgets.push(A.dashboardNewWidget('tab_note', {config: {title: 'Essai', text: 'À moi'}})); A.saveDashboardBlockSettings(s); await A.setModule('dashboard'); });
        let s = await jusqua(p, x => x.choix.includes('mien'), '« Le mien » proposé'); const miens = s.types; assert.equal(s.coche, 'mien');
        await coche(p, 'tout'); await jusqua(p, x => x.blocs === x.tout, 'tous les blocs');
        await coche(p, 'court'); s = await jusqua(p, x => x.blocs === 12 && x.coche === 'court', 'douze blocs'); assert.deepEqual(s.choix, ['court', 'tout', 'mien']);
        await coche(p, 'mien'); s = await jusqua(p, x => x.coche === 'mien', 'le mien'); assert.deepEqual(s.types, miens);
        assert.equal(await p.evaluate(() => window.LCNDA_APP.dashboardBlockSettings().widgets.at(-1).config.text), 'À moi');
        await coche(p, 'court'); await jusqua(p, x => x.coche === 'court', 'court');
    });
    await t('« C’est bon » ferme le cadre ; le choix tient après un redémarrage (rangé dans la base)', async () => {
        await p.locator('[data-dash-start-ok]').click(); assert.equal((await lit(p)).cadre, false);
        await p.waitForTimeout(2200); await p.evaluate(() => localStorage.removeItem('genealogie-settings-unsent')); await p.reload();
        const s = await jusqua(p, x => x.blocs > 0, 'la page revenue'); assert.equal(s.cadre, false); assert.equal(s.blocs, 12);
        const v = JSON.parse(B.sql("SELECT value FROM app_settings WHERE key='genealogie-dashboard-blocks'")[0][0]); assert.equal(v.depart, 'court'); assert.ok(!v.demander); assert.equal(v.mien.length, 12);
    });
    await t('changer d’avis : le menu ⋯, puis le bouton de la colonne', async () => {
        await menu(p); let s = await jusqua(p, x => x.cadre, 'le cadre revenu par ⋯'); assert.deepEqual(s.choix, ['court', 'tout', 'mien']);
        assert.equal(await p.evaluate(() => document.activeElement?.value), 'court', 'le choix en cours a le clavier');
        await p.locator('[data-dash-start-ok]').click(); await p.locator('#dashboard-start').click(); await jusqua(p, x => x.cadre, 'le cadre revenu par la colonne');
        await p.locator('[data-dash-start-ok]').click();
    });
    await t('« ↶ Annuler » ne reprend que son geste, même sur le tableau court', async () => {
        await p.evaluate(() => { const A = window.LCNDA_APP; A.undoLocalChange('Essai retiré', ['genealogie-dashboard-blocks'], () => { const s = A.dashboardBlockSettings(); s.widgets.shift(); A.saveDashboardBlockSettings(s); }); });
        await p.evaluate(() => { const A = window.LCNDA_APP, s = A.dashboardBlockSettings(); s.widgets.push(A.dashboardNewWidget('tab_note', {config: {text: 'Ajouté après'}})); A.saveDashboardBlockSettings(s); });
        await p.locator('.ui-toast:has-text("Essai retiré") .ui-toast-btn').click(); await p.waitForTimeout(400);
        const ty = (await lit(p)).types; assert.ok(ty.includes('stats'), 'le bloc retiré est revenu'); assert.ok(ty.includes('tab_note'), 'ce qui a suivi est resté');
    });
    await t('aucune erreur (base neuve)', async () => assert.deepEqual(B.take(), []));
    await B.stop();

    /* ── une base d'avant : rien ne change toute seule ── */
    B = await R.start({base: 'famille', w: 390, h: 844, dark: true, context: {hasTouch: true, isMobile: true}}); p = B.page;
    await t('base d’avant, jamais rangée : tous ses blocs, aucune question', async () => {
        await B.go('#dashboard'); const s = await jusqua(p, x => x.blocs > 0, 'la page'); assert.equal(s.cadre, false); assert.equal(s.blocs, s.tout);
    });
    await t('téléphone sombre : le choix par ⋯, rien ne dépasse, cases assez grandes', async () => {
        await p.evaluate(() => document.querySelectorAll('.ui-toast [data-toast-x]').forEach(b => b.click())); await menu(p);
        let s = await jusqua(p, x => x.cadre, 'le cadre'); assert.equal(s.coche, 'tout'); assert.deepEqual(s.choix, ['court', 'tout']);
        await coche(p, 'court'); s = await jusqua(p, x => x.blocs === 12, 'douze blocs');
        const m = await p.evaluate(() => { const b = document.querySelector('[data-dash-start]'), r = b.getBoundingClientRect(); return {page: document.documentElement.scrollWidth, droite: Math.round(r.right), h: Math.min(...[...b.querySelectorAll('.dash-start-o')].map(x => x.getBoundingClientRect().height)), coupes: [...b.querySelectorAll('*:not(input)')].filter(x => x.scrollWidth > x.clientWidth + 1 && x.clientWidth).length}; });
        assert.ok(m.page <= 390, 'défilement de côté : ' + m.page); assert.ok(m.droite <= 390, 'cadre : ' + m.droite); assert.ok(m.h >= 44, 'case : ' + m.h); assert.equal(m.coupes, 0);
        await p.evaluate(() => document.querySelector('[data-dash-start]').scrollIntoView({block: 'center'})); await p.waitForTimeout(700); await image(p, 'telephone');
        await coche(p, 'tout'); s = await jusqua(p, x => x.blocs === x.tout, 'tout revenu'); await p.locator('[data-dash-start-ok]').click();
    });
    await t('plusieurs pages : le choix ne touche que la page affichée', async () => {
        await p.evaluate(async () => { const A = window.LCNDA_APP, w = A.dashboardNewWidget; A.saveDashboardPages([{id: 'pg_un', name: 'Un', widgets: [w('stats')]}, {id: 'pg_deux', name: 'Deux', widgets: [w('reminders'), w('tab_note')]}], 'pg_un'); A.state.dashboardPage = 'pg_deux'; A.dashboardStart.ask(true); await A.setModule('dashboard'); });
        await p.evaluate(async () => { window.LCNDA_APP.state.dashboardPage = 'pg_deux'; window.LCNDA_APP.dashboardStart.apply('court'); });
        const v = await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-dashboard-blocks')).pages.map(x => [x.id, x.widgets.length, (x.mien || []).map(w => w.type)]));
        assert.deepEqual(v, [['pg_un', 1, []], ['pg_deux', 12, ['reminders', 'tab_note']]]);
        await p.evaluate(() => window.LCNDA_APP.dashboardStart.apply('mien'));
        assert.deepEqual(await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-dashboard-blocks')).pages.map(x => [x.widgets.length, 'mien' in x])), [[1, false], [2, false]]);
    });
    await t('en consultation : ni cadre ni bouton', async () => {
        await p.evaluate(async () => { document.body.classList.add('is-kiosk'); window.LCNDA_APP.dashboardStart.ask(true); await window.LCNDA_APP.setModule('dashboard'); });
        await p.waitForTimeout(600); assert.equal((await lit(p)).cadre, false); assert.equal(await p.locator('#workspace [data-dash-start-open], #dashboard-start').count(), 0);
    });
    await t('aucune erreur (base d’avant)', async () => assert.deepEqual(B.take(), []));
    await B.stop();
    if (ko) { console.log(`${ko} échec(s)`); process.exit(1); }
    console.log('Tout est bon.');
})().catch(e => { console.error('✗', e); process.exit(1); });
