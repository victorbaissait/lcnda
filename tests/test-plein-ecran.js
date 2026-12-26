/* ⛶ Le plein écran des Graphiques et de la Carte : les menus et les messages s'y cliquent, il tient quand le dessin est refait, et on en sort proprement.
   node -r <patience> tests/test-plein-ecran.js   (SHOTS=<dossier> : garde des images) */
'use strict';
const assert = require('assert'), R = require('./robot-maladroit.js'), attendre = require('./lib/attendre.js');
const SEED = "require_once APP_ROOT . '/lib/exemple.php'; if ((int) $pdo->query('SELECT count(*) FROM persons')->fetchColumn() === 0) { exemple_build($pdo, MEDIA_DIR); }";
let ok = 0, ko = 0;
const t = async (nom, f) => { try { await f(); ok++; console.log('  ✓ ' + nom); } catch (e) { ko++; process.exitCode = 1; console.log('  ✗ ' + nom + '\n      ' + String(e.message || e).split('\n').slice(0, 4).join('\n      ')); } };

(async () => {
    for (const [nom, w, h, context] of [['ordinateur', 1440, 900, {}], ['téléphone', 390, 844, {hasTouch: true, isMobile: true}]]) {
        const B = await R.start({base: 'vide', w, h, seed: SEED, context}), p = B.page;
        const plein = () => p.evaluate(() => { const w = document.querySelector('#workspace').getBoundingClientRect(), g = document.querySelector('.graph-layout, .map-layout')?.getBoundingClientRect(); return {vrai: !!document.fullscreenElement, seul: document.documentElement.classList.contains('is-ecran-seul'), barre: !!document.querySelector('.topbar')?.checkVisibility(), page: [w.left, w.top, innerWidth - w.right, innerHeight - w.bottom].map(Math.round), dessin: g && Math.round(g.height), haut: innerHeight}; });
        const graphe = async () => { await p.evaluate(() => { Object.assign(LCNDA_APP.state, {currentPersonId: 5, graphMode: 'ancestors', graphTab: 'types', graphDepth: 4, graphZoom: .7}); return LCNDA_APP.setModule('graphiques'); }); await B.quiet(700, 15000); };
        const image = async n => { if (process.env.SHOTS) await p.screenshot({path: `${process.env.SHOTS}/plein-${w}-${n}.png`}); };
        const entre = async sel => { await p.evaluate(s => document.querySelector(s).scrollIntoView({block: 'nearest', inline: 'nearest'}), sel); await p.click(sel); await attendre(p, () => !!document.fullscreenElement, null, {timeout: 8000}); await p.waitForTimeout(400); };
        const entier = async () => { const s = await plein(); assert.ok(s.vrai && s.seul, 'pas en plein écran : ' + JSON.stringify(s)); assert.strictEqual(s.barre, false, 'la barre du haut est restée'); assert.deepStrictEqual(s.page, [0, 0, 0, 0], 'la page ne touche pas les quatre bords'); assert.ok(Math.abs(s.dessin - s.haut) <= 1, `le dessin fait ${s.dessin} px de haut pour ${s.haut}`); };
        console.log(nom);
        try {
            await p.evaluate(() => localStorage.setItem('lcnda-offsite-warned', new Date().toISOString().slice(0, 10)));
            await t('graphiques : ⛶ prend tout l’écran, sans barre du haut ni colonne', async () => { await graphe(); await entre('[data-gp-full]'); await entier(); await image('graphique'); });
            await t('graphiques : le plein écran tient quand l’arbre est refait (générations, clic sur une case)', async () => {
                const avant = await p.evaluate(() => LCNDA_APP.state.graphDepth);
                await p.evaluate(() => { const s = document.querySelector('#graph-depth'); s.value = '3'; s.dispatchEvent(new Event('change', {bubbles: true})); }); await attendre(p, n => LCNDA_APP.state.graphDepth !== n, avant, {timeout: 8000}); await B.quiet(500, 9000); await entier();
                await p.evaluate(() => document.querySelectorAll('#workspace [data-tree-person]')[1].click()); await attendre(p, () => LCNDA_APP.state.currentPersonId !== 5, null, {timeout: 8000}); await B.quiet(500, 9000); await entier();
            });
            if (w > 800) await t('graphiques : le menu du clic droit se clique', async () => {
                const id = await p.evaluate(() => LCNDA_APP.state.currentPersonId);
                await p.click('#workspace [data-tree-person] >> nth=1', {button: 'right'}); await p.waitForSelector('.ui-actmenu', {timeout: 5000}); await p.click('.ui-actmenu >> text=Recentrer l’arbre ici', {timeout: 5000});
                await attendre(p, n => LCNDA_APP.state.currentPersonId !== n, id, {timeout: 8000}); await B.quiet(500, 9000); await entier();
            });
            await t('graphiques : « ↶ Annuler » d’un message se clique', async () => {
                await p.evaluate(() => { window.__fait = 0; LCNDA_APP.undoToast('Essai du plein écran', {undo: () => { window.__fait++; }}); }); const b = p.locator('.ui-toast', {hasText: 'Essai du plein écran'}).locator('button', {hasText: 'Annuler'}); await b.click({timeout: 6000});
                await attendre(p, () => window.__fait === 1, null, {timeout: 5000});
            });
            await t('graphiques : ⛶ en sort, et la page revient comme avant', async () => { await p.evaluate(() => document.querySelector('[data-gp-full]').scrollIntoView({block: 'nearest', inline: 'nearest'})); await p.click('[data-gp-full]'); await attendre(p, () => !document.fullscreenElement, null, {timeout: 8000}); await p.waitForTimeout(300); const s = await plein(); assert.strictEqual(s.seul, false); assert.strictEqual(s.barre, true, 'la barre du haut n’est pas revenue'); });
            await t('changer d’écran quitte le plein écran', async () => { await graphe(); await entre('[data-gp-full]'); await p.evaluate(() => LCNDA_APP.setModule('personnes')); await attendre(p, () => !document.fullscreenElement && !document.documentElement.classList.contains('is-ecran-seul'), null, {timeout: 8000}); assert.strictEqual((await plein()).barre, true); });
            await t('carte : ⛶ prend tout l’écran et la bulle d’un point s’affiche', async () => {
                await B.go('#carte'); await p.waitForSelector('#map-full', {timeout: 20000}); await B.quiet(900, 15000); await entre('#map-full'); await entier(); await image('carte');
                if (w > 800) { await p.evaluate(() => window.dispatchEvent(new Event('resize'))); await p.waitForTimeout(500); const pt = await p.evaluate(() => { for (const c of document.querySelectorAll('#map-stage [data-map-group]')) { const r = c.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; if (r.width > 3 && c.contains(document.elementFromPoint(x, y))) return {x, y}; } return null; }); assert.ok(pt, 'aucun point sur la carte'); await p.mouse.move(pt.x - 60, pt.y - 60); await p.mouse.move(pt.x, pt.y, {steps: 5}); await attendre(p, () => { const b = document.querySelector('.map-tooltip'); return !!b && !b.hidden && b.checkVisibility() && b.textContent.trim().length > 2; }, null, {timeout: 6000}); await image('carte-bulle'); }
                await p.evaluate(() => document.querySelector('#map-full').scrollIntoView({block: 'nearest', inline: 'nearest'})); await p.click('#map-full'); await attendre(p, () => !document.fullscreenElement, null, {timeout: 8000}); assert.strictEqual((await plein()).barre, true);
            });
            await t('un morceau de page en plein écran : son menu et son message se cliquent aussi', async () => {
                await p.evaluate(() => { window.__m = 0; const d = document.createElement('div'); d.id = 'essai-plein'; d.innerHTML = '<button type="button">Menu</button>'; document.querySelector('#workspace').append(d); d.firstChild.onclick = e => LCNDA_UI.menuAt(e.target, [{label: 'Choix un', run: () => { window.__m++; }}, {label: 'Choix deux', run: () => {}}]); return d.requestFullscreen(); });
                await p.click('#essai-plein button'); await p.click('.ui-actmenu >> text=Choix un', {timeout: 5000}); await attendre(p, () => window.__m === 1, null, {timeout: 5000});
                await p.evaluate(() => { window.__fait = 0; LCNDA_APP.undoToast('Essai du morceau', {undo: () => { window.__fait++; }}); }); await p.locator('.ui-toast', {hasText: 'Essai du morceau'}).locator('button', {hasText: 'Annuler'}).click({timeout: 6000}); await attendre(p, () => window.__fait === 1, null, {timeout: 5000});
                await p.evaluate(() => { LCNDA_APP.toast('Message qui reste', 'info'); return document.exitFullscreen(); }); await attendre(p, () => { const x = document.querySelector('#toast-region'); return x && !x.closest('#essai-plein'); }, null, {timeout: 5000}); await p.evaluate(() => document.querySelector('#essai-plein').remove());
            });
            await t('aucune erreur dans la page', async () => assert.deepStrictEqual(B.take(), []));
        } finally { await B.stop(); }
    }
    console.log(ko ? `${ko} échec(s)` : 'Tout est bon.'); process.exit(process.exitCode || 0);
})().catch(e => { console.error(e); process.exit(1); });
