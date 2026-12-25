#!/usr/bin/env node
/* 🔒 Carnets confidentiels, à l'écran (assets/js/heritage-carnets-secours.js) : le rappel, le mot de passe de secours, la feuille à
 * imprimer, les réglages avancés sur un ordinateur ; « Ces carnets sont fermés » sur un autre, après l'import de la sauvegarde.
 *   node tests/test-choix-carnets-ecran.js          LARGEUR=390 SOMBRE=1 LANGUE=en SHOTS=<dossier> pour regarder
 *   NO_BROWSER=1 : seulement les calculs (force du mot de passe, tirage au sort) */
'use strict';
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path');
const C = require('../assets/js/heritage-carnets-secours.js');
const root = path.join(__dirname, '..');
let ok = 0, ko = 0;
const t = async (nom, fn) => { try { await fn(); ok++; console.log('  ✓ ' + nom); } catch (e) { ko++; console.log(`  ✗ ${nom}\n      ${String(e && e.stack || e).split('\n').slice(0, 9).join('\n      ')}`); } };
const W = Number(process.env.LARGEUR || 1440), DARK = process.env.SOMBRE === '1', LANG = process.env.LANGUE || '', SHOTS = process.env.SHOTS || '';

(async () => {
  await t('La force : un nom de l’arbre, une année, un mot connu ou une suite ne comptent presque pas ; cinq mots tirés au sort sont très solides', () => {
    const arbre = ['mazaud', 'louise', 'lou'];
    assert.equal(C.force('', arbre).n, 0); assert.equal(C.force('   ', arbre).n, 0);
    const f = C.force('Mazaud1898', arbre); assert.equal(f.n, 1); assert.equal(f.vu.nom, 'MAZAUD'); assert.equal(f.vu.an, '1898');
    assert.equal(C.force('motdepasse', []).n, 1); assert.equal(C.force('motdepasse', []).vu.connu, 'motdepasse'); assert.ok(C.force('aaaa1234', []).vu.suite);
    assert.ok(C.force('tilleul moulin', []).n < 3); assert.ok(C.force('tilleul moulin sabot cerise', []).n >= 3); assert.equal(C.force('tilleul moulin sabot cerise lampe', arbre).n, 4);
    assert.equal(C.force('le loup est lourd', arbre).vu.nom, '', '« lou » n’est pas lu dans « loup »'); assert.ok(C.force('дерево река облако книга лампа', []).n >= 3, 'un autre alphabet compte aussi');
    assert.deepEqual(C.duree(5), ['moins d’une minute']); assert.deepEqual(C.duree(44), ['ans', 280]); assert.deepEqual(C.duree(90), ['plus de 1 000 ans']);
  });
  await t('« Propose-moi 5 mots » : cinq mots différents, au hasard, sans accent ; dans une langue sans liste, des petits mots faciles à dire', () => {
    const j = JSON.parse(fs.readFileSync(path.join(root, 'assets/data/mots-secours.json'), 'utf8'));
    for (const [l, m] of Object.entries(j.listes)) { const L = m.split(' '); assert.ok(L.length >= 1600, `${l} : ${L.length} mots`); assert.equal(new Set(L).size, L.length); assert.ok(L.every(x => /^[a-z]{3,9}$/.test(x)), l); }
    const L = j.listes.fr.split(' '), vus = new Set();
    for (let i = 0; i < 300; i++) { const m = C.cinqMots(L).split(' '); assert.equal(new Set(m).size, 5); m.forEach(x => vus.add(x)); assert.ok(C.force(m.join(' '), []).n >= 3, m.join(' ')); }
    assert.ok(vus.size > 800, 'le tirage se répète : ' + vus.size);
    for (let i = 0; i < 300; i++) assert.match(C.cinqMots([]), /^([bdfgklmnprstvz][aeiou]){2}( ([bdfgklmnprstvz][aeiou]){2}){4}$/);
    const n = Array(5).fill(0); for (let i = 0; i < 5000; i++) n[C.hasard(5)]++; assert.ok(Math.min(...n) > 800 && Math.max(...n) < 1200, n.join(' '));
  });
  if (process.env.NO_BROWSER === '1') return;

  const R = require('./robot-maladroit.js'), attendre = require('./lib/attendre.js');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-csec-')), zip = path.join(tmp, 'sauvegarde.zip');
  const o = {w: W, h: W < 500 ? 844 : 900, dark: DARK, lang: LANG};
  const vue = async (p, nom) => { if (SHOTS) { await p.waitForTimeout(250); await p.screenshot({path: path.join(SHOTS, `${nom}-${W}${DARK ? '-sombre' : ''}.png`)}); } };
  const deborde = async p => assert.ok(await p.evaluate(() => { const d = [...document.querySelectorAll('dialog[open]')].pop(); return document.documentElement.scrollWidth <= innerWidth + 1 && (!d || d.scrollWidth <= d.clientWidth + 1); }), 'rien ne dépasse en largeur');
  const page = async (p, tab, sel) => { await p.evaluate(k => { LCNDA_APP.state.maintenanceTab = k; LCNDA_APP.setModule('maintenance'); }, tab); await p.waitForSelector(sel, {timeout: 30000}); };
  const poste = (p, action, body) => p.evaluate(([a, b]) => LCNDA_APP.api(a, {}, {method: 'POST', body: b}), [action, body]);
  const dlg = 'dialog.csec-dlg[open]', dit = (p, s) => p.locator(s).last().innerText();
  const ferme = async p => { await p.locator(`${dlg} [data-h-close]`).last().click(); await p.waitForSelector(dlg, {state: 'detached', timeout: 20000}); };
  let mot = '', code = '';

  const A = await R.start({base: 'famille', ...o});
  try {
    const p = A.page;
    for (const [carnet, title] of [['journal', 'Jour de neige'], ['aidant', 'Rendez-vous'], ['comptes', 'Courses']]) await poste(p, 'carnets_vie_write', {op: 'save', carnet, kind: 'ent', title, date: '2026-12-01', data: {text: 'Écrit pour l’essai'}});
    await poste(p, 'gia_write', {op: 'item_save', kind: 'account', data: {service: 'La messagerie', category: 'mail', wish: 'close'}});
    await t('Le rappel dit combien de carnets ne s’ouvriraient pas ailleurs ; « Plus tard » le réduit à une ligne', async () => {
      await page(p, 'sauvegarde', '[data-csec="sauvegarde"] .csec-bloc'); await deborde(p); await vue(p, '1-rappel');
      const s = await dit(p, '[data-csec="sauvegarde"]'); if (!LANG) { assert.match(s, /3 carnets confidentiels ne s’ouvriraient pas sur un autre ordinateur/); assert.match(s, /« Mon journal », « Le carnet de l’aidant » et « Les comptes partagés »\. Pareil pour « Préparer l’après »/); }
      assert.equal(await p.locator('[data-csec="sauvegarde"] [data-csec-go]').count(), 2);
      await p.click('[data-csec-go="tard"]'); assert.equal(await p.locator('[data-csec="sauvegarde"] .csec-bloc').count(), 0); assert.equal(await p.locator('[data-csec="sauvegarde"] .csec-ligne [data-csec-go="choisir"]').count(), 1);
    });
    await t('Le mot de passe : trop facile, pas retapé ou case oubliée, la fenêtre le dit et garde ce qui est tapé ; « Propose-moi 5 mots » le remplit', async () => {
      await p.click('[data-csec-go="choisir"]'); await p.waitForSelector(dlg);
      const mot1 = p.locator(`${dlg} input[name=mot]`), go = p.locator(`${dlg} .modal-actions [type=submit]`), rouge = () => p.locator(`${dlg} .is-invalid`).count();
      assert.equal(await mot1.getAttribute('type'), 'password');
      await mot1.fill('mazaud1898'); await attendre(p, () => /MAZAUD/.test(document.querySelector('dialog.csec-dlg .csec-dit').innerText)); assert.equal(await p.getAttribute(`${dlg} .csec-force`, 'data-n'), '1');
      await go.click(); assert.ok(await rouge(), 'trop facile : dit sous le champ'); assert.equal(await mot1.inputValue(), 'mazaud1898'); await vue(p, '2-trop-facile');
      await p.click(`${dlg} [data-csec-mots]`); await attendre(p, () => document.querySelector('dialog.csec-dlg input[name=mot]').value.split(' ').length === 5); mot = await mot1.inputValue();
      assert.equal(await mot1.getAttribute('type'), 'text', 'les mots proposés se lisent'); assert.ok(Number(await p.getAttribute(`${dlg} .csec-force`, 'data-n')) >= 3);
      await p.fill(`${dlg} input[name=mot2]`, mot + 'x'); await go.click(); assert.ok(await rouge(), 'pas les mêmes'); await p.fill(`${dlg} input[name=mot2]`, mot); await go.click(); assert.ok(await rouge(), 'la case à cocher');
      await deborde(p); await vue(p, '3-mot-de-passe');
      await p.check(`${dlg} input[name=compris]`); await go.click(); await p.waitForSelector(`${dlg} .csec-feuille`, {timeout: 60000});
    });
    await t('La feuille : 6 groupes de 4 signes, le nom de la généalogie ; elle s’imprime et se note comme imprimée, avec « ↶ Annuler »', async () => {
      code = (await dit(p, `${dlg} .csec-feuille .code`)).replace(/[^A-Z0-9]/g, ''); assert.match(code, /^[ACDEFGHJKMNPQRTUVWXY34679]{24}$/); await deborde(p); await vue(p, '4-feuille');
      const doc = await p.evaluate(() => { window.__doc = ''; const f = LCNDA_UI.printDocument; LCNDA_UI.printDocument = d => { window.__doc = d; LCNDA_UI.printDocument = f; }; return true; }); assert.ok(doc);
      await p.click(`${dlg} .modal-actions [type=submit]`); await p.waitForSelector(dlg, {state: 'detached', timeout: 20000});
      const html = await p.evaluate(() => window.__doc); assert.equal(html.replace(/<[^>]+>/g, '').replace(/[^A-Z0-9]/g, '').includes(code), true, 'le code est sur la page imprimée'); assert.match(html, /@page/);
      await attendre(p, async () => !!(await LCNDA_APP.api('carnets_secours')).feuille.imprimee);
      const s = await dit(p, '[data-csec="sauvegarde"]'); if (!LANG) { assert.match(s, /3 carnets confidentiels s’ouvriront sur un autre ordinateur/); assert.match(s, /Feuille de secours : imprimée/); } await vue(p, '5-en-place');
    });
    await t('Le mot de passe et le code ne restent ni dans la page ni dans les réglages du navigateur', async () => {
      const x = await p.evaluate(() => [document.body.innerHTML, JSON.stringify(localStorage), JSON.stringify(sessionStorage)].join('\n')); assert.ok(!x.includes(mot), 'le mot de passe'); assert.ok(!x.replace(/[^A-Z0-9]/g, '').includes(code), 'le code');
    });
    await t('⚙️ Réglages avancés : un carnet « ici seulement », « ↶ Annuler », et le rappel tous les 6 mois', async () => {
      await p.locator('.csec-avance > summary').click(); await p.waitForSelector('[data-csec-g="comptes"]'); assert.equal(await p.locator('[data-csec-g]:checked').count(), 7, 'au départ, tout est coché'); await deborde(p); await vue(p, '6-avances');
      await p.uncheck('[data-csec-g="comptes"]'); await attendre(p, async () => (await LCNDA_APP.api('carnets_secours')).groupes.find(g => g.k === 'comptes').ailleurs === false);
      assert.ok(await p.locator('.csec-avance[open]').count(), 'les réglages restent ouverts');
      await p.locator('.ui-toast .ui-toast-btn').last().click(); await attendre(p, async () => (await LCNDA_APP.api('carnets_secours')).groupes.every(g => g.ailleurs));
      await p.selectOption('[data-csec-mois]', '6'); await attendre(p, async () => (await LCNDA_APP.api('carnets_secours')).rappel === 6); assert.ok(await p.evaluate(() => Number(localStorage.getItem('lcnda-csec-rappel')) > Date.now()));
    });
    await t('Export et « Copie chez un cousin » le disent aussi, en deux mots', async () => {
      await page(p, 'export', '[data-csec="export"] .csec-bloc'); await deborde(p); await vue(p, '7-export');
      await page(p, 'cousin_vault', '[data-csec="ligne"] .csec-ligne'); await deborde(p);
    });
    const b64 = await p.evaluate(async () => { const r = await fetch('api.php?action=export_full_backup'); const b = new Uint8Array(await r.arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s); });
    fs.writeFileSync(zip, Buffer.from(b64, 'base64'));
    const faux = A.take().filter(e => !/net::|Failed to load resource/.test(JSON.stringify(e))); await t('Aucune erreur dans la page (premier ordinateur)', () => assert.deepEqual(faux, []));
  } finally { await A.stop(); }

  /** un ordinateur neuf où la sauvegarde vient d'être importée, comme on le fait à l'écran */
  const neuf = async () => {
    const B = await R.start({base: 'installation', ...o}), p = B.page;
    await p.setInputFiles('#install-import-form input[type=file]', zip); await p.locator('#install-import-form button[type=submit]').click();
    await p.click('#install-import-result [data-install-continue]', {timeout: 60000}); // « Continuer », sous « À vérifier »
    return B;
  };
  const B = await neuf();
  try {
    const p = B.page;
    await t('Sur l’autre ordinateur, après l’import : la fenêtre s’ouvre toute seule ; un mauvais mot de passe ne change rien, le bon ouvre tout', async () => {
      await p.waitForSelector(`${dlg} input[name=mot]`, {timeout: 90000}); await deborde(p); await vue(p, '8-fermes'); assert.equal(await p.locator(`${dlg} .csec-car`).count(), 4);
      const i = p.locator(`${dlg} input[name=mot]`), go = p.locator(`${dlg} .modal-actions [type=submit]`);
      await i.fill('moulin de mazaud'); await go.click(); await p.waitForSelector(`${dlg} .is-invalid`, {timeout: 30000}); assert.equal(await i.inputValue(), 'moulin de mazaud'); await vue(p, '9-mauvais');
      await i.fill('  ' + mot.replace(/ /g, '  ')); await go.click(); await attendre(p, () => document.querySelectorAll('dialog.csec-dlg .csec-st[data-o="1"]').length === 4); await deborde(p); await vue(p, '10-ouverts');
      await ferme(p); const j = await p.evaluate(() => LCNDA_APP.api('carnets_vie', {op: 'all', carnet: 'journal'})); assert.equal(j.items[0].title, 'Jour de neige'); assert.ok(!j.items[0].unreadable);
    });
    const faux = B.take().filter(e => !/net::|Failed to load resource/.test(JSON.stringify(e))); await t('Aucune erreur dans la page (autre ordinateur)', () => assert.deepEqual(faux, []));
  } finally { await B.stop(); }

  const D = await neuf();
  try {
    const p = D.page;
    await t('« Plus tard », puis Réglages → Sauvegarde automatique ; mot de passe oublié : la feuille recopiée en minuscules ouvre tout', async () => {
      await p.waitForSelector(`${dlg} input[name=mot]`, {timeout: 90000}); await ferme(p);
      await page(p, 'sauvegarde', '[data-csec="sauvegarde"] [data-csec-go="ouvrir"]'); await deborde(p); await vue(p, '11-encore-fermes'); await p.click('[data-csec-go="ouvrir"]'); await p.waitForSelector(`${dlg} [data-csec-v="oubli"]`);
      await p.click(`${dlg} [data-csec-v="oubli"]`); await vue(p, '12-oublie'); assert.equal(await p.locator(`${dlg} .modal-actions [type=submit]`).isVisible(), false);
      for (const v of ['vieux', 'rien']) { await p.click(`${dlg} [data-csec-v="${v}"]`); await deborde(p); await p.click(`${dlg} [data-csec-v="oubli"]`); }
      await p.click(`${dlg} [data-csec-v="feuille"]`); const i = p.locator(`${dlg} input[name=code]`), go = p.locator(`${dlg} .modal-actions [type=submit]`);
      await i.fill('AAAA-CCCC-DDDD-EEEE-FFFF-GGGG'); await go.click(); await p.waitForSelector(`${dlg} .is-invalid`, {timeout: 30000}); await vue(p, '13-mauvais-code');
      await i.fill(code.toLowerCase().replace(/(.{4})/g, '$1 ')); await go.click(); await attendre(p, () => document.querySelectorAll('dialog.csec-dlg .csec-st[data-o="1"]').length === 4); await vue(p, '14-ouverts-feuille');
      await p.click(`${dlg} [data-csec-choisir]`); await p.waitForSelector(`${dlg} input[name=mot2]`); await ferme(p);
    });
    const faux = D.take().filter(e => !/net::|Failed to load resource/.test(JSON.stringify(e))); await t('Aucune erreur dans la page (avec la feuille)', () => assert.deepEqual(faux, []));
  } finally { await D.stop(); fs.rmSync(tmp, {recursive: true, force: true}); }
})().catch(e => { ko++; console.log('  ✗ ' + (e && e.stack || e)); }).finally(() => { console.log(`${ok} ✓ · ${ko} ✗`); process.exit(ko ? 1 : 0); });
