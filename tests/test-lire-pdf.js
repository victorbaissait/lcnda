#!/usr/bin/env node
/* 📄 Les PDF difficiles : aucun ne bloque l'app (assets/js/app-lire-pdf.js, « Ranger ce qu'on a trouvé » → « Un document »).
 *  1. fichiers : chaque PDF inventé (tests/lib/pdf-difficiles.js) est donné pour de vrai : il s'ouvre, ou l'app dit pourquoi, en français, et le fichier
 *     est gardé ; jamais une attente sans fin, jamais un message d'ordinateur ; la page qui résiste est nommée, les autres sont lues ;
 *  2. gestes : « Arrêter » au milieu d'une page qui ne finit jamais, le mot de passe (faux, juste, laissé vide), le fichier plus lourd que ce que l'app
 *     peut garder, « Ne pas le garder », rouvrir depuis Documents, une nouvelle version illisible, « Tout d'un coup », « Tout un registre » ;
 *  3. barres : avec de vraies barres de défilement (Windows, Linux, Mac à souris), la page ne se redessine jamais sans fin.
 *   node tests/test-lire-pdf.js     (SEUL=fichiers,gestes,barres ; PHOTOS=dossier) */
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), os = require('os');
const R = require('./robot-maladroit.js'), {PDF} = require('./lib/pdf-difficiles.js');
const SEUL = (process.env.SEUL || '').split(',').filter(Boolean), veut = k => !SEUL.length || SEUL.includes(k), PH = process.env.PHOTOS || '';
let ok = 0, bad = 0; const t = async (n, f) => { try { await f(); ok++; console.log('✓ ' + n); } catch (e) { bad++; console.log('✗ ' + n + '\n    ' + String(e?.message || e).slice(0, 900)); } };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-pdf-')), pose = (nom, u8) => { const f = path.join(dir, nom); fs.writeFileSync(f, u8); return f; };
const ANGLAIS = /undefined|null|reading '|is not a|Error|error|Invalid|Missing|exception|password|worker/; // ce qu'un ordinateur dit, et que personne ne doit lire

function outils(B) {
    const p = B.page, U = {p}; p.setDefaultTimeout(20000); U.J = (f, a) => p.evaluate(f, a);
    U.net = () => U.J(() => document.querySelectorAll('.toast').forEach(e => e.remove()));
    U.dit = re => p.waitForFunction(s => [...document.querySelectorAll('.toast .ui-toast-text')].some(e => new RegExp(s).test(e.textContent)), re.source);
    U.calme = async () => { await p.waitForFunction(() => !document.querySelector('.dlu.is-busy')); await U.J(() => window.LCNDA_EXT.documentLu.flush()); };
    U.photo = async n => { if (PH) { await U.net(); await U.J(() => (document.querySelector('.dlu .dlu-b.no, .dlu .ui-notice-error, .dlu .dlu-souci, .dlu .ui-notice') || document.querySelector('.dlu') || document.body).scrollIntoView({block: 'center'})); await p.screenshot({path: path.join(PH, 'pdf-' + n + '.png')}); } };
    U.ouvrir = async (onglet = 'document') => { await p.waitForFunction(() => window.LCNDA_EXT?.rangerTrouve && window.LCNDA_APP?.state?.csrf); await U.J(k => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); document.querySelectorAll('.toast').forEach(e => e.remove()); return window.LCNDA_EXT.rangerTrouve.open(k); }, onglet); };
    U.pret = async () => { await U.ouvrir(); await p.waitForSelector('.dlu [data-z="in"]', {state: 'attached'}); await p.waitForSelector('.dlu [data-z="docs"] *'); await p.waitForFunction(() => window.LCNDA_LIRE_PDF); };
    /** les patiences, en plus court : l'essai ne dure pas vingt secondes par page */
    U.vite = () => U.J(() => { const L = window.LCNDA_LIRE_PDF.LIM; window.__lim ||= {...L}; Object.assign(L, {page: 2, ensuite: 1, vite: .5, dessin: 2}); return window.__lim; });
    /** donner un fichier et attendre une réponse : 'ouvert', 'refus', 'message', 'mdp', ou '' (rien en s secondes : bloqué) */
    U.donner = async (f, s = 25) => { await p.setInputFiles('.dlu [data-z="in"]', f); return U.reponse(s); };
    U.reponse = async (s = 25) => { const h = await p.waitForFunction(() => { const q = s => document.querySelector(s); if (q('dialog[open] [name="mdp"]')) return 'mdp'; if (q('.dlu .dlu-et')) return 'ouvert'; if (q('.dlu .dlu-b.no') && /gardé/.test(q('.dlu [data-z="garde"]')?.textContent || '') && !/Je garde/.test(q('.dlu [data-z="garde"]').textContent)) return 'refus'; if (q('.dlu .ui-notice-error')) return 'message'; return ''; }, null, {timeout: s * 1000, polling: 60}).catch(() => null); return h ? h.jsonValue() : ''; };
    U.texte = () => U.J(() => document.querySelector('.dlu').innerText.replace(/\s+/g, ' '));
    return U;
}

/* ═════ 1 · chaque fichier ═════ */
// nom, le fichier, ce qui doit arriver, ce qui doit être dit (ou null), au moins tant de propositions
const FICHIERS = () => [
    ['normal.pdf', PDF.normal(), 'ouvert', null, 5], ['tableau-coupe.pdf', PDF.tableau3(), 'ouvert', null, 2], ['places-fausses.pdf', PDF.places(), 'ouvert', null, 5], ['avant.pdf', PDF.avant(), 'ouvert', null, 5],
    ['copie-interdite.pdf', PDF.interdit(), 'ouvert', null, 5], ['mixte.pdf', PDF.mixte(), 'ouvert', null, 5], ['tourne90.pdf', PDF.tourne(90), 'ouvert', null, 5], ['tourne180.pdf', PDF.tourne(180), 'ouvert', null, 5], ['couche.pdf', PDF.couche(270), 'ouvert', null, 5],
    ['marge.pdf', PDF.marge(), 'ouvert', null, 5], ['boite.pdf', PDF.boite(), 'ouvert', null, 5], ['geante.pdf', PDF.geante(), 'ouvert', null, 3], ['alphabet.pdf', PDF.alphabet(), 'ouvert', /page 2/i, 3], ['notes.pdf', PDF.notes(), 'ouvert', null, 3], ['formulaire.pdf', PDF.formulaire(), 'ouvert', null, 0],
    ['page-abimee.pdf', PDF.page(), 'ouvert', null, 5], ['page-manquante.pdf', PDF.manque(), 'ouvert', null, 5], ['compte-faux.pdf', PDF.compte(), 'ouvert', null, 5], ['ancien-formulaire.pdf', PDF.ancienFormulaire(), 'ouvert', /formulaire/i, 0], ['lettres.pdf', PDF.lettres(70000), 'ouvert', null, 1], ['grand.pdf', PDF.grand(1200), 'ouvert', null, 500],
    ['sans-extension', PDF.normal(), 'ouvert', null, 5], ['page-sans-fin.pdf', PDF.bloque(1), 'ouvert', /page 2/i, 5],
    ['coupe.pdf', PDF.coupe(), 'refus', /abîmé|coupé|incomplet/i], ['casse.pdf', PDF.casse(), 'refus', /abîmé|coupé|incomplet/i], ['scan.pdf', PDF.scan(3), 'refus', /3 pages sont des images.*transcription/i], ['blanches.pdf', PDF.blanches(), 'refus', /pages blanches/i], ['zero-page.pdf', PDF.zeroPage(), 'refus', /page/i],
    ['faux-web.pdf', PDF.faux('web'), 'message', /page web/i], ['faux-image.pdf', PDF.faux('image'), 'message', /image|photo/i], ['faux-zip.pdf', PDF.faux('zip'), 'message', /zip|archive|Word/i], ['faux-zero.pdf', PDF.faux('zero'), 'message', /vide|téléchargement/i], ['vide.pdf', Buffer.alloc(0), 'message', /vide/i],
];
async function fichiers() {
    const ini = path.join(dir, 'vrai'); fs.mkdirSync(ini); fs.writeFileSync(path.join(ini, 'grand.ini'), 'upload_max_filesize=200M\npost_max_size=210M\n'); // comme dans le logiciel : pas de limite à 2 Mo
    const L = FICHIERS(), deux = [L.filter((_, i) => i % 2 === 0), L.filter((_, i) => i % 2)];
    await Promise.all(deux.map(async (l, k) => {
        const B = await R.start({base: 'famille', w: k ? 390 : 1300, h: k ? 844 : 900, dark: !!k, env: {PHP_INI_SCAN_DIR: ':' + ini}}), U = outils(B), p = U.p;
        try {
            await B.go('#listes'); await U.pret(); await U.vite(); B.take();
            for (const [nom, u8, etat, dit, props] of l) await t(`${k ? '390 px sombre' : '1300 px'} : ${nom} : ${etat === 'ouvert' ? 'lu' : 'refusé, et on dit pourquoi'}`, async () => {
                const ouvre = async u8 => {
                    await U.pret(); await U.vite(); const m0 = Number(B.sql('SELECT count(*) FROM media')[0][0]); await U.J(() => { window.__trou = 0; let a = performance.now(); window.__fin = false; const f = () => { const b = performance.now(); window.__trou = Math.max(window.__trou, b - a); a = b; window.__fin || setTimeout(f, 16); }; f(); });
                    const r = await U.donner(pose(nom, u8)), trou = await U.J(() => { window.__fin = true; return window.__trou; }), s = await U.texte(), avis = await U.J(() => [...document.querySelectorAll('.toast')].map(e => e.innerText).join(' / ')); return {m0, r, trou, s, avis};
                };
                let o = await ouvre(u8); for (let i = 2; i < 4 && o.r === etat && o.trou >= 1500; i++) o = await ouvre(Buffer.concat([Buffer.from(u8), Buffer.from(`\n%${i}\n`)])); // une machine surchargée fige tout, une fois ; un vrai blocage revient à chaque ouverture
                const {m0, r, trou, s, avis} = o;
                assert.strictEqual(r, etat, `réponse « ${r || 'aucune : bloqué'} » : ${s.slice(0, 300)}`); assert.ok(!ANGLAIS.test(s + avis), 'un message d’ordinateur : ' + (ANGLAIS.exec(s + avis) || {}).input?.slice(0, 300)); if (dit) assert.ok(dit.test(s + ' ' + avis), 'ce qui est dit : ' + s.slice(0, 600)); assert.ok(trou < 1500, 'page figée ' + Math.round(trou) + ' ms');
                if (etat === 'ouvert') { await U.calme(); const n = await U.J(() => window.LCNDA_EXT.documentLu.D.all.length); assert.ok(n >= props, n + ' propositions'); } if (etat !== 'message') assert.strictEqual(Number(B.sql('SELECT count(*) FROM media')[0][0]), m0 + 1, 'le fichier est gardé');
                const large = await U.J(() => document.documentElement.scrollWidth - innerWidth); assert.ok(large <= 0, 'déborde de ' + large); if (dit) await U.photo(nom.replace(/\W+/g, '-') + (k ? '-390' : ''));
            });
            await t(`${k ? '390 px sombre' : '1300 px'} : aucune erreur dans la console`, async () => assert.deepStrictEqual(B.take().filter(l => !/HTTP 4\d\d/.test(l)), []));
        } catch (e) { bad++; console.log('✗ fichiers arrêt : ' + String(e.stack || e).slice(0, 700)); } finally { await B.stop(); }
    }));
}

/* ═════ 2 · les gestes ═════ */
async function gestes() {
    const ini = path.join(dir, 'ini'); fs.mkdirSync(ini); fs.writeFileSync(path.join(ini, 'petit.ini'), 'upload_max_filesize=300K\npost_max_size=400K\n');
    const B = await R.start({base: 'famille', w: 1300, h: 900}), U = outils(B), p = U.p, n = q => Number(B.sql(q)[0][0]), media = () => n('SELECT count(*) FROM media');
    try {
        await B.go('#listes'); await U.pret(); B.take();
        await t('gestes : la patience de départ : une page a 20 secondes, jamais une minute', async () => { const L = await U.vite(); assert.ok(L.page <= 30 && L.ensuite <= 10 && L.ouvrir <= 180, JSON.stringify(L)); });
        await t('gestes : « Arrêter » au milieu d’une page qui ne finit jamais : tout de suite, et le lecteur s’arrête vraiment', async () => {
            await U.J(() => { Object.assign(window.LCNDA_LIRE_PDF.LIM, window.__lim); }); const m0 = media(); await p.setInputFiles('.dlu [data-z="in"]', pose('sans-fin.pdf', PDF.bloque(1))); await p.waitForFunction(() => /résiste/.test(document.querySelector('.dlu')?.textContent || ''), null, {timeout: 15000}); await U.photo('attente');
            const a = Date.now(); await p.click('.dlu [data-f="stop"]'); await p.waitForSelector('.dlu [data-z="docs"] *'); assert.ok(Date.now() - a < 3000, Date.now() - a + ' ms'); await p.waitForFunction(() => performance.getEntriesByType && true); await U.dit(/Lecture arrêtée/); assert.strictEqual(media(), m0 + 1, 'le fichier est gardé'); const v = p.workers ? p.workers().filter(w => /pdf/.test(w.url())).length : 0; assert.strictEqual(v, 0, 'le lecteur tourne encore');
            await p.locator('.toast.undo:not(.is-leaving) .ui-toast-btn').last().click(); await p.waitForFunction(() => true); for (let i = 0; i < 40 && media() !== m0; i++) await p.waitForTimeout(100); assert.strictEqual(media(), m0, '↶ : il s’en va');
        });
        await t('gestes : un PDF protégé : un faux mot de passe, puis le bon', async () => {
            await U.pret(); const r = await U.donner(pose('protege.pdf', PDF.protege('valombre'))); assert.strictEqual(r, 'mdp'); await p.fill('dialog[open] [name="mdp"]', 'montval'); await p.click('dialog[open] button[type="submit"]'); await p.waitForFunction(() => /Ce n’est pas le bon mot de passe/.test(document.querySelector('dialog[open]')?.textContent || '')); await U.photo('mot-de-passe');
            await p.fill('dialog[open] [name="mdp"]', 'valombre'); await p.click('dialog[open] button[type="submit"]'); await p.waitForSelector('.dlu .dlu-et'); await U.calme(); assert.ok(await U.J(() => window.LCNDA_EXT.documentLu.D.all.length) > 5); assert.ok(!/valombre/i.test(JSON.stringify(B.sql('SELECT * FROM document_lu')) + JSON.stringify(await U.J(() => ({...localStorage})))), 'le mot de passe n’est gardé nulle part');
        });
        await t('gestes : un PDF protégé, sans mot de passe : on dit pourquoi ; « Réessayer » le redemande ; « Ne pas le garder »', async () => {
            await U.pret(); const m0 = media(), r = await U.donner(pose('protege2.pdf', PDF.protege('valombre', 2))); assert.strictEqual(r, 'mdp'); await p.keyboard.press('Escape'); assert.strictEqual(await U.reponse(), 'refus'); assert.ok(/mot de passe/.test(await U.texte())); await U.photo('refus-mot-de-passe'); assert.strictEqual(media(), m0 + 1); await p.click('.dlu [data-f="relire"]'); await p.waitForSelector('dialog[open] [name="mdp"]'); await p.keyboard.press('Escape'); assert.strictEqual(await U.reponse(), 'refus');
            assert.strictEqual(media(), m0 + 1, 'pas de deuxième copie'); if (await p.locator('.dlu [data-f="pasgarder"]').count()) { await p.click('.dlu [data-f="pasgarder"]'); await U.dit(/n’est plus dans l’app/); assert.strictEqual(media(), m0); }
        });
        await t('gestes : gardé sans être lu, le fichier est dans Documents, et se lit de là', async () => {
            await U.pret(); const m0 = media(); assert.strictEqual(await U.donner(pose('protege3.pdf', PDF.protege('valombre', 3))), 'mdp'); await p.keyboard.press('Escape'); assert.strictEqual(await U.reponse(), 'refus'); assert.strictEqual(media(), m0 + 1); const id = n('SELECT max(id) FROM media'); await U.J(id => window.LCNDA_EXT.rangerTrouve.open('document', {media: id}), id); await p.waitForSelector('dialog[open] [name="mdp"]'); await p.fill('dialog[open] [name="mdp"]', 'valombre'); await p.click('dialog[open] button[type="submit"]'); await p.waitForSelector('.dlu .dlu-et'); await U.calme();
            assert.strictEqual(media(), m0 + 1); assert.strictEqual(n(`SELECT count(*) FROM document_lu WHERE media_id=${id}`), 1); assert.strictEqual(n(`SELECT source_id FROM document_lu WHERE media_id=${id}`) > 0, true, 'sa source est faite');
        });
        await t('gestes : une nouvelle version illisible : on le dit, et rien ne change', async () => {
            await U.pret(); assert.strictEqual(await U.donner(pose('base.pdf', PDF.normal(3))), 'ouvert'); await U.calme(); await p.click('.dlu [data-pas="3"]'); const k = await U.J(() => window.LCNDA_EXT.documentLu.D.all.length); await p.setInputFiles('.dlu [data-z="in2"]', pose('suite-cassee.pdf', PDF.casse())); await p.waitForFunction(() => /abîmé|coupé|incomplet/i.test(document.querySelector('.dlu [data-z="vr"]')?.textContent || '') || [...document.querySelectorAll('.toast')].some(e => /abîmé|coupé|incomplet/i.test(e.textContent))); await U.calme(); assert.strictEqual(await U.J(() => window.LCNDA_EXT.documentLu.D.all.length), k);
            await p.setInputFiles('.dlu [data-z="in2"]', pose('suite-protegee.pdf', PDF.protege('valombre', 4))); await p.waitForSelector('dialog[open] [name="mdp"]'); await p.fill('dialog[open] [name="mdp"]', 'valombre'); await p.click('dialog[open] button[type="submit"]'); await p.waitForSelector('.dlu [data-f="vprend"], .dlu [data-z="vr"] :is(p,h4)'); await U.calme();
        });
        await t('gestes : « Tout d’un coup » : un bon PDF, un abîmé, un protégé : chacun est dit, aucun n’arrête les autres', async () => {
            await U.ouvrir('ensemble'); await p.waitForSelector('[data-ens-in]', {state: 'attached'}); await p.setInputFiles('[data-ens-in]', [pose('un.pdf', PDF.normal(2)), pose('deux.pdf', PDF.casse()), pose('trois.pdf', PDF.protege('valombre', 5))]); await p.waitForFunction(() => { const s = document.querySelector('.rgx-etape')?.closest('section,.rgx,main')?.textContent || document.body.textContent; return /Ce PDF est abîmé ou incomplet/.test(s) && /protégé par un mot de passe : il te sera demandé/.test(s); }, null, {timeout: 30000}); await U.photo('ensemble'); assert.strictEqual(await p.locator('dialog[open]').count(), 0);
        });
        await t('gestes : « Tout un registre » : un PDF abîmé n’arrête pas les autres', async () => {
            await U.ouvrir('registre'); const S = 'input[type="file"]:not([webkitdirectory])'; await p.waitForSelector('.rgt ' + S + ', .rge ' + S + ', main ' + S, {state: 'attached'}); const l = p.locator(`main ${S}`); let i = -1; for (let k = 0; k < await l.count(); k++) if (/pdf/.test(await l.nth(k).getAttribute('accept') || '')) { i = k; break; } assert.ok(i >= 0, 'pas de case pour un PDF'); await l.nth(i).setInputFiles([pose('casse.pdf', PDF.casse()), pose('liste.pdf', PDF.tableau3())]); await p.waitForFunction(() => /casse\.pdf/.test(document.querySelector('main').textContent) && /abîmé|coupé|incomplet/i.test(document.querySelector('main').textContent), null, {timeout: 30000}); await U.photo('registre'); assert.ok(/3 photos trouvées/.test(await p.textContent('main')), 'les pages de l’autre PDF sont là');
        });
        await t('gestes : aucune erreur dans la console', async () => assert.deepStrictEqual(B.take().filter(l => !/HTTP 4\d\d/.test(l)), []));
    } catch (e) { bad++; console.log('✗ gestes arrêt : ' + String(e.stack || e).slice(0, 700)); } finally { await B.stop(); }
    // un fichier plus lourd que ce que l'app accepte de garder : il est lu quand même, et c'est dit
    const C = await R.start({base: 'famille', w: 1300, h: 900, env: {PHP_INI_SCAN_DIR: ':' + ini}}), V = outils(C);
    try {
        await C.go('#listes'); await V.pret(); C.take();
        await t('gestes : un PDF plus lourd que ce que l’app peut garder : lu quand même, et c’est dit', async () => { const gros = Buffer.concat([PDF.normal(4), Buffer.alloc(900000, 32)]); assert.strictEqual(await V.donner(pose('lourd.pdf', gros)), 'ouvert'); await V.dit(/n’a pas pu être gardé/); await V.calme(); assert.ok(await V.J(() => window.LCNDA_EXT.documentLu.D.all.length) > 5); });
    } catch (e) { bad++; console.log('✗ lourd arrêt : ' + String(e.stack || e).slice(0, 700)); } finally { await C.stop(); }
}

/* ═════ 3 · de vraies barres de défilement ═════
   Sous Windows, sous Linux et sur un Mac à souris, une barre prend 15 pixels. Si elle vient quand la page est trop haute, la page rétrécit, la barre part, la page grandit, la barre revient… sans fin. */
async function barres() {
    const B = await R.start({base: 'famille', w: 1440, h: 900, barres: true}), U = outils(B), p = U.p;
    try {
        await B.go('#listes'); await U.pret(); B.take();
        await t('barres : la page d’un PDF ne se redessine jamais sans fin, et n’a pas de barre en travers, quelle que soit la hauteur de la fenêtre', async () => {
            assert.strictEqual(await U.donner(pose('barres.pdf', PDF.normal())), 'ouvert'); await U.J(() => window.LCNDA_EXT.documentLu.aller(2)); await p.waitForSelector('.dlu-pg canvas');
            assert.ok(await U.J(() => { const d = document.createElement('div'); d.style.cssText = 'width:80px;height:80px;overflow:scroll;position:fixed'; document.body.append(d); const l = d.offsetWidth - d.clientWidth; d.remove(); return l; }) > 8, 'les barres prennent leur place dans cet essai');
            await U.J(() => { window.__m = 0; new MutationObserver(l => { window.__m += l.filter(x => [...x.addedNodes].some(e => e.classList?.contains('dlu-pg'))).length; }).observe(document.querySelector('.dlu-vue'), {childList: true}); });
            const mal = []; for (let h = 690; h <= 830; h += 10) { await p.setViewportSize({width: 1440, height: h}); await p.waitForTimeout(500); const r = await U.J(async () => { window.__m = 0; await new Promise(r => setTimeout(r, 700)); const v = document.querySelector('.dlu-vue'); return [window.__m, v.scrollWidth - v.clientWidth]; }); if (r[0] || r[1] > 0) mal.push(`${h} px de haut : ${r[0]} dessins, dépasse de ${r[1]}`); }
            assert.deepStrictEqual(mal, []);
        });
        await t('barres : le traitement de texte non plus, avec une page en paysage mise à la largeur', async () => {
            await U.J(() => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); window.LCNDA_EXT.openTextDoc({name: 'Le moulin', data: {sections: [{html: '<p>Le moulin tourne encore.</p>', page: {orient: 'landscape'}}], comments: []}}); }); await p.waitForSelector('dialog[open] .wp-scroll .wp-sizer');
            await U.J(() => { new MutationObserver(l => { window.__m += l.length; }).observe(document.querySelector('.wp-scroll .wp-sizer'), {attributes: true, attributeFilter: ['style']}); });
            assert.ok(await U.J(() => { const s = document.querySelector('.wp-scroll .wp-sizer'); return s.offsetWidth > s.offsetHeight * 1.1; }), 'la page est en paysage');
            const mal = []; for (let h = 895; h <= 916; h += 3) { await p.setViewportSize({width: 1440, height: h}); await p.waitForTimeout(500); const n = await U.J(async () => { window.__m = 0; await new Promise(r => setTimeout(r, 700)); return window.__m; }); if (n > 2) mal.push(`${h} px de haut : ${n} dessins`); }
            assert.deepStrictEqual(mal, []);
        });
        await t('barres : aucune erreur dans la console', async () => assert.deepStrictEqual(B.take().filter(l => !/HTTP 4\d\d/.test(l)), []));
    } catch (e) { bad++; console.log('✗ barres arrêt : ' + String(e.stack || e).slice(0, 700)); } finally { await B.stop(); }
}

(async () => {
    try { await Promise.all([veut('fichiers') && fichiers(), veut('gestes') && gestes(), veut('barres') && barres()]); } finally { fs.rmSync(dir, {recursive: true, force: true}); }
    console.log(`\n${ok} ✓ · ${bad} ✗`); process.exit(bad ? 1 : 0);
})();
