#!/usr/bin/env node
/* 🗣 Les menus, le clic droit et les petites fenêtres dessinées par l'ordinateur parlent la langue de l'app (vu sur de vraies machines : ils
 * restaient en français dans une app en anglais). electron/mots.js = la liste ; assets/js/app-mots-systeme.js les traduit et les renvoie.
 *  1. Tout texte montré par electron/ est dans la liste, et la liste ne contient rien d'autre.
 *  2. Chacun est traduit dans les 31 langues.
 *  3. Ce que la page renvoie est trié : textes connus, courts, sur une ligne.
 *  4. Dans l'app : les menus suivent la langue, dès l'ouverture puis à chaque changement, aussi avant toute généalogie.
 *   node tests/test-menus-langue.js   (NO_BROWSER=1 : sans la partie 4) */
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..'), lis = f => fs.readFileSync(path.join(R, f), 'utf8'), {MOTS, mot, regle, langueDepart, depart, panne, PANNES, ANGLAIS} = require('../electron/mots.js');
let rates = 0;
const t = async (nom, f) => { try { await f(); console.log('✓ ' + nom); } catch (e) { rates++; console.log(`✗ ${nom}\n  ${String(e?.message || e).slice(0, 700)}`); } };
(async () => {
    await t('1. la liste d’electron/mots.js = les textes montrés par electron/', () => {
        const code = ['main.js', 'spellcheck.js'].map(f => lis('electron/' + f)).join('\n'), dits = new Set([...code.matchAll(/\bmot\('((?:[^'\\]|\\.)+)'/g)].map(m => m[1]));
        assert.deepEqual([...dits].filter(x => !MOTS.includes(x)), [], 'dans le code, pas dans la liste'); assert.deepEqual(MOTS.filter(x => !dits.has(x)), [], 'dans la liste, nulle part dans le code'); assert.equal(new Set(MOTS).size, MOTS.length);
        // plus aucun texte écrit en dur dans un menu ou un bouton (le nom de l'app et les outils de développement mis à part)
        const dur = [...lis('electron/main.js').matchAll(/\b(?:label|buttonLabel|title): '([^']+)'/g)].map(m => m[1]).filter(x => !/^(🖧 )?LCNDA$|^Outils de développement$|^Aperçu du site — /.test(x) && !(x in ANGLAIS)); assert.deepEqual(dur, []);
        assert.ok(JSON.parse(lis('package.json')).build.files.includes('electron/mots.js'), 'livré avec l’app');
    });
    await t('2. chaque texte est traduit dans les 31 langues', () => {
        const langues = fs.readdirSync(path.join(R, 'assets/i18n')).filter(f => /^[a-z]{2}\.json$/.test(f)), manque = []; assert.equal(langues.length, 31);
        for (const f of langues) { const d = JSON.parse(lis('assets/i18n/' + f)), nu = x => x.replace(/^\p{Extended_Pictographic}\uFE0F?\s|^[↻↗]\s/u, '').replace(/…$/, '');
            for (const m of MOTS) { const i = m.indexOf('|'), x = m.slice(i + 1); if (![m, x, x.replace(/…$/, ''), nu(x), nu(m)].some(k => d[k])) manque.push(f.slice(0, 2) + ' ' + m); } }
        assert.deepEqual(manque.slice(0, 12), []);
    });
    await t('3. seuls des textes connus, courts et sur une ligne entrent dans les menus', () => {
        assert.equal(mot('menu|Aller'), 'Aller', 'le français tant que rien n’est reçu');
        assert.deepEqual(regle({Fichier: 'File', Inconnu: 'x', Aide: 'a'.repeat(200), Fiche: 'a\nb', Fenêtre: '  ', Quitter: 7}), {Fichier: 'File'}); assert.equal(mot('Fichier'), 'File'); assert.equal(mot('Aide'), 'Aide');
        regle({'{n} rappels à faire': '{n} reminders to do'}); assert.equal(mot('{n} rappels à faire', {n: 3}), '3 reminders to do'); assert.equal(mot('Fichier'), 'Fichier');
        for (const x of [null, 'texte', 3, [], {__proto__: {Aide: 'x'}}]) assert.deepEqual(regle(x), {});
    });
    await t('l’écran de démarrage et la boîte d’erreur : français, sinon anglais avec le détail dessous', () => {
        const main = lis('electron/main.js'), etats = [...main.matchAll(/setLoadingStatus\('([^']+)'\)/g)].map(m => m[1]), titres = [...main.matchAll(/\bfatal\('([^']+)'/g)].map(m => m[1]);
        assert.ok(etats.length >= 4 && titres.length >= 8); assert.deepEqual(etats.filter(x => !ANGLAIS[x]), []); assert.deepEqual(titres.filter(x => !PANNES[x]), []);
        langueDepart('fr-CA'); assert.equal(depart('Quitter'), 'Quitter'); assert.deepEqual(panne('PHP incomplet', 'détail'), {titre: 'PHP incomplet', detail: 'détail'});
        langueDepart('de'); assert.equal(depart('Quitter'), 'Quit'); const p = panne('PHP incomplet', 'détail', 'composant Microsoft'); assert.match(p.titre, /Microsoft component/); assert.match(p.detail, /vc_redist[\s\S]*PHP incomplet : détail$/); langueDepart('');
    });
    if (!process.env.NO_BROWSER) await t('4. l’app envoie les textes de sa langue, puis ceux de la langue choisie ensuite', async () => {
        const robot = require('./robot-maladroit.js');
        for (const base of ['installation', 'famille']) {
            const B = await robot.start({base, w: 1200, h: 800, lang: 'de'}), p = B.page;
            try {
                await p.addInitScript(M => { window.__envois = []; window.lcnda = Object.assign(window.lcnda || {}, {words: async () => M, setWords: m => window.__envois.push(m)}); }, MOTS);
                await p.reload(); await p.waitForFunction(() => window.__envois?.length, null, {timeout: 30000});
                const de = await p.evaluate(() => window.__envois.at(-1)); assert.equal(de.Fichier, 'Datei', base); assert.equal(de['menu|Aller'], 'Gehe zu'); assert.equal(de['Aucune suggestion'], 'Keine Vorschläge'); assert.ok(Object.keys(de).length > MOTS.length * 0.85, `${Object.keys(de).length} textes`);
                if (base === 'famille') {
                    await p.evaluate(() => LCNDA_I18N.setLang('fr')); await p.waitForFunction(() => !Object.keys(window.__envois.at(-1)).length, null, {timeout: 20000}); // français : rien à traduire
                    await p.evaluate(() => LCNDA_I18N.setLang('es')); await p.waitForFunction(() => window.__envois.at(-1).Fichier === 'Archivo', null, {timeout: 20000});
                }
            } finally { await B.stop(); }
        }
    });
    console.log(rates ? `✗ ${rates} en échec` : 'Tout est bon.'); process.exit(rates ? 1 : 0);
})();
