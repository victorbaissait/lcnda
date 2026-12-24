#!/usr/bin/env node
/* 🎲 Aucun jeu ne dépasse de l'écran du téléphone (390 px) : ni la page, ni le cadre du plateau ne défilent de côté, et rien ne sort du cadre.
 * Chaque jeu de la liste est ouvert avec ses réglages de départ, comme on le trouve la première fois.
 *   node -r <patient> tests/test-jeux-cadre-telephone.js          tous les jeux (long)
 *   PART=1/4 …                                                    un quart des jeux
 *   JEUX=binaire,iles LARGEUR=360 PHOTOS=<dossier> …              seulement ceux-là, une autre largeur, une image par jeu */
'use strict';
const fs = require('fs'), path = require('path'), R = require('./robot-maladroit.js');
const W = Number(process.env.LARGEUR) || 390, PHOTOS = process.env.PHOTOS || '', [NP, SUR] = (process.env.PART || '1/1').split('/').map(Number);
// ceux dont le plateau est grand exprès, avec son propre défilement annoncé à l'écran (« fais glisser pour voir la suite »)
const GRANDS = new Set((process.env.GRANDS || '').split(',').filter(Boolean));

(async () => {
    let ok = 0; const fautes = [], sans = []; if (PHOTOS) fs.mkdirSync(PHOTOS, {recursive: true});
    const B = await R.start({base: 'famille', w: W, h: 844, lang: 'fr'}), p = B.page; p.setDefaultTimeout(12000);
    const ouvreListe = async () => {
        await p.evaluate(() => window.LCNDA_APP.setModule('jeu')); await p.waitForFunction(() => [...document.querySelectorAll('.sidebar button,.sidebar a')].some(x => /Nouvelle partie/.test(x.textContent)));
        await p.evaluate(() => [...document.querySelectorAll('.sidebar button,.sidebar a')].find(x => /Nouvelle partie/.test(x.textContent)).click());
        await p.waitForFunction(() => document.querySelector('.goose-setup [name=variant] option, .goose-setup [name=variant][value]'));
    };
    await ouvreListe();
    const tous = await p.evaluate(() => [...new Set([...document.querySelectorAll('.goose-setup [name=variant] option')].map(o => o.value).concat([...document.querySelectorAll('.goose-setup [name=variant][value]')].filter(x => x.tagName !== 'SELECT').map(x => x.value)))].filter(Boolean));
    const choisis = process.env.JEUX ? process.env.JEUX.split(',') : tous.filter((_, i) => i % SUR === NP - 1); console.log(`${choisis.length} jeux sur ${tous.length}, ${W} px`);
    for (const k of choisis) {
        try {
            await p.evaluate(() => localStorage.removeItem('lcnda-jeux-famille-v1')); // pas plus de 30 parties gardées : on repart de zéro à chaque jeu
            if (!await p.evaluate(() => !!document.querySelector('.goose-setup'))) await ouvreListe();
            await p.evaluate(k2 => { const s = document.querySelector('.goose-setup select[name=variant]'); if (s) { s.value = k2; s.dispatchEvent(new Event('change', {bubbles: true})); } else document.querySelector(`.goose-setup [name=variant][value="${CSS.escape(k2)}"]`)?.click(); }, k); await p.waitForTimeout(350);
            // la feuille de départ se redessine quand on change de jeu (un groupe se charge) : un clic trop tôt se perd, on recommence
            for (let i = 0; ; i++) {
                await p.evaluate(() => { const f = document.querySelector('.goose-setup'); const b = f && [...f.querySelectorAll('button')].filter(x => x.type === 'submit').pop(); if (b && !b.disabled) b.click(); });
                try { await p.waitForFunction(() => { const s = document.querySelector('.goose-setup'); return s ? s.querySelector('.ui-notice.is-warn,.ui-alert.is-warn,[data-jf-err] > *,[data-pz-setup-msg] > *') : /EN COURS|Rejouer|Tour \d|Manche \d/i.test(document.querySelector('#workspace')?.textContent || '') || document.querySelector('.goose-board-wrap,.jp-wrap,.jf-stage,.jp-left,.jf-game'); }, null, {timeout: 3000}); break; }
                catch (e) { if (i > 3) throw new Error('la partie ne s’ouvre pas : ' + await p.evaluate(() => (document.querySelector('.goose-setup')?.textContent || document.querySelector('#workspace')?.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 120))); }
            }
            const manque = await p.evaluate(() => document.querySelector('.goose-setup') ? document.querySelector('.goose-setup .ui-notice.is-warn,.goose-setup .ui-alert.is-warn,.goose-setup [data-jf-err] > *,.goose-setup [data-pz-setup-msg] > *')?.textContent.replace(/\s+/g, ' ').trim() || '' : '');
            if (manque) { sans.push(k); console.log(`– ${k} : pas de matière dans la base d’essai (${manque.slice(0, 90)}…)`); await p.evaluate(() => window.LCNDA_APP.setModule('dashboard')); continue; }
            await p.waitForTimeout(700);
            const r = await p.evaluate(() => {
                document.querySelectorAll('.ui-toast [data-toast-x]').forEach(x => x.click()); const D = document.scrollingElement, host = document.querySelector('.goose-board-wrap,.jp-wrap,.jf-stage,.jp-left,.jf-game') || document.querySelector('#workspace'), out = [];
                if (D.scrollWidth > window.innerWidth + 1) out.push(`la page défile de ${D.scrollWidth - window.innerWidth} px`);
                for (const x of [host, ...host.querySelectorAll('*')]) { const s = getComputedStyle(x); if (/auto|scroll/.test(s.overflowX) && x.clientWidth > 40 && x.scrollWidth > x.clientWidth + 2 && x.getBoundingClientRect().height > 60) { out.push(`${String(x.className.baseVal ?? x.className).split(' ')[0]} défile de ${x.scrollWidth - x.clientWidth} px`); break; } }
                const b = host.getBoundingClientRect(), droite = Math.max(0, ...[...host.querySelectorAll('[class*="-board"],canvas,svg')].filter(e => e.getClientRects().length && !e.closest('.ui-toast')).map(e => e.getBoundingClientRect().right)); if (droite > b.right + 6) out.push(`le plateau sort du cadre de ${Math.round(droite - b.right)} px`);
                return out;
            });
            if (PHOTOS) { await p.evaluate(() => (document.querySelector('.goose-board-wrap,.jp-wrap,.jf-stage,.jp-left,.jf-game') || document.querySelector('#workspace')).scrollIntoView({block: 'start'})); await p.waitForTimeout(150); await p.screenshot({path: path.join(PHOTOS, `${k}-${W}.png`)}); }
            if (r.length && !GRANDS.has(k)) { fautes.push(k); console.log(`✗ ${k} : ${r.join(' ; ')}`); } else { ok++; console.log('✓ ' + k); }
        } catch (e) { fautes.push(k); console.log(`✗ ${k} : ${String(e.message).split('\n')[0].slice(0, 160)}`); }
        await p.evaluate(() => window.LCNDA_APP.setModule('dashboard')).catch(() => {}); await p.waitForTimeout(150);
    }
    await B.stop(); console.log(`\n${ok} ✓ · ${fautes.length} ✗${fautes.length ? ' : ' + fautes.join(', ') : ''}${sans.length ? ` · sans matière : ${sans.join(', ')}` : ''}`); process.exit(fautes.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
