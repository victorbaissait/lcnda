#!/usr/bin/env node
/* ⚓ Aller à un bloc de la fiche, et rester devant (assets/js/app-fiche-lazy.js, app-sections.js : revealBlock).
 * Sur un téléphone, après un enregistrement, l'app s'arrêtait plusieurs écrans trop loin : le navigateur et l'app rattrapaient chacun leur
 * tour ce qui grandit au-dessus. Ici, à 390 et 1440 px de large :
 *  - « aller à un bloc » d'un onglet fermé, loin dans la fiche : son titre est en haut de l'écran (sous la barre du haut), il est rempli, et il y
 *    reste pendant que les blocs au-dessus se remplissent ; un bloc « montré s'il a quelque chose » : dès qu'il se montre ;
 *  - un bloc au-dessus qui se cache, revient, grandit, raccourcit : ce qu'on regarde ne bouge pas ;
 *  - on clique dans un bloc et il grandit : vers le bas, sous le doigt ;
 *  - on a touché à l'écran avant que le bloc n'arrive : l'app ne nous emmène plus nulle part ;
 *  - aucune erreur JavaScript.
 *   node tests/test-fiche-aller-au-bloc.js        (LARGEUR=390 : une seule largeur) */
'use strict';
const assert = require('assert');
const R = require('./robot-maladroit.js');
let fails = 0, count = 0;
const t = async (name, fn) => { count++; try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 5).join('\n  ')); } };
const LOIN = ['relecture', 'droit_lois', 'military', 'person_exports'], CACHES = ['ta_village', 'terroir'];

/* dans la page : où est ce bloc, par rapport au haut de ce qu'on voit */
const outils = () => {
    const sc = () => { for (let e = document.querySelector('#workspace .person-page'); e; e = e.parentElement) if (e.scrollHeight > e.clientHeight + 1 && /(auto|scroll)/.test(getComputedStyle(e).overflowY)) return e; return document.scrollingElement; };
    const haut = () => { const s = sc(); if (s !== document.scrollingElement) return s.getBoundingClientRect().top; const tb = document.querySelector('.topbar'); return getComputedStyle(tb).position === 'sticky' ? tb.getBoundingClientRect().bottom : 0; };
    const bloc = k => document.querySelector(`#workspace [data-pblock="${k}"]`);
    window.__ou = {sc, haut, bloc, y: k => { const b = bloc(k)?.getBoundingClientRect(); return b && b.height ? Math.round(b.top - haut()) : null; },
        img: () => new Promise(f => requestAnimationFrame(() => setTimeout(f, 0)))};
};

(async () => {
    for (const w of (process.env.LARGEUR || '390,1440').split(',').map(Number)) {
        const B = await R.start({base: 'famille', w, h: 844, context: w < 500 ? {hasTouch: true, isMobile: true} : {}}), p = B.page;
        try {
            await p.evaluate(outils);
            const fiche = async () => { await B.go('#personnes/2'); await B.go('#personnes/1'); await p.waitForFunction(() => document.querySelectorAll('#workspace [data-pblock]').length > 40); await B.quiet(500); };
            for (const k of [...LOIN, ...CACHES]) await t(`${w} px : aller au bloc « ${k} », et y rester`, async () => {
                await fiche(); assert.equal(await p.evaluate(k => window.LCNDA_SECTIONS.revealBlock(k), k), true);
                await p.waitForFunction(k => window.__ou.y(k) !== null, k, {timeout: 6000}); await p.waitForTimeout(700);
                const lieux = []; for (let i = 0; i < 5; i++) { lieux.push(await p.evaluate(async k => { let y; for (let n = 0; n < 3; n++) { await window.__ou.img(); y = window.__ou.y(k); if (y >= -2 && y <= 14) break; } return y; }, k)); // (3 images au plus : la page est remise avant d'être peinte, mais on peut la lire entre les deux)
                     await p.waitForTimeout(400); }
                assert.ok(lieux.every(y => y >= -2 && y <= 14), `en pixels sous le haut de l’écran : ${lieux.join(', ')}`);
                assert.equal(await p.evaluate(k => window.__ou.bloc(k).classList.contains('is-lazy'), k), false, 'le bloc est encore vide');
            });
            await t(`${w} px : un bloc au-dessus se cache, revient, grandit, raccourcit : rien ne bouge à l’écran`, async () => {
                await fiche(); await p.evaluate(() => window.LCNDA_SECTIONS.revealBlock('military')); await p.waitForTimeout(3500);
                const r = await p.evaluate(async () => {
                    const O = window.__ou, card = O.bloc('military'), over = [...card.parentElement.children].filter(x => x.dataset.pblock && x.offsetHeight > 60 && x.getBoundingClientRect().bottom < O.haut()).pop(); if (!over) return null;
                    const h = over.offsetHeight, out = {};
                    for (const [nom, f] of [['caché', () => { over.hidden = true; }], ['revenu', () => { over.hidden = false; }], ['plus haut', () => { over.style.minHeight = `${h + 500}px`; }], ['raccourci', () => { over.style.minHeight = ''; }]]) {
                        const y = O.y('military'), s = O.sc().scrollTop; f(); await O.img(); await O.img(); await O.img(); out[nom] = [O.y('military') - y, Math.round(Math.abs(O.sc().scrollTop - s))]; }
                    return out; });
                assert.ok(r, 'pas de bloc au-dessus');
                for (const [nom, [d, scroll]] of Object.entries(r)) { assert.ok(Math.abs(d) <= 2, `${nom} : tout bouge de ${d} px`); assert.ok(scroll > 40, `${nom} : la page n’a pas été remise (${scroll})`); }
            });
            await t(`${w} px : on clique dans un bloc et il grandit : vers le bas`, async () => {
                const r = await p.evaluate(async () => {
                    const O = window.__ou, card = O.bloc('military'), y = O.y('military'); card.querySelector('h2, h3, header')?.dispatchEvent(new MouseEvent('click', {bubbles: true}));
                    const plus = document.createElement('div'); plus.style.height = '420px'; card.append(plus); await O.img(); await O.img(); const d = O.y('military') - y; plus.remove(); await O.img(); return d; });
                assert.ok(Math.abs(r) <= 2, `le bloc a bougé de ${r} px`);
            });
            await t(`${w} px : on a touché à l’écran avant : l’app n’emmène plus nulle part`, async () => {
                await fiche(); const r = await p.evaluate(async () => {
                    const O = window.__ou, b = O.bloc('terroir'); if (!b.hidden) return 0; // (déjà montré : rien à attendre)
                    window.LCNDA_SECTIONS.revealBlock('terroir'); window.dispatchEvent(new WheelEvent('wheel', {deltaY: 1})); O.sc().scrollTop = 0; await new Promise(f => setTimeout(f, 3000)); return O.sc().scrollTop; });
                assert.ok(r < 200, `la page est descendue à ${r}`);
            });
            await t(`${w} px : l’ancrage du navigateur est éteint sur la fiche (sinon tout est corrigé deux fois)`, async () => assert.equal(await p.evaluate(() => getComputedStyle(document.querySelector('.person-page')).overflowAnchor), 'none'));
            await t(`${w} px : aucune erreur (sauf « pas de connexion à la BnF », hors ligne)`, async () => { assert.deepEqual(B.take().filter(x => !/^HTTP 422 GET .*action=adn_livres/.test(x)), []); });
        } finally { await B.stop(); }
    }
    console.log(`\n${count} vérification(s), ${fails} échec(s)`);
    process.exit(fails ? 1 : 0);
})();
