'use strict';
/**
 * 🔒 Le mot de passe de secours des carnets confidentiels et sa feuille à imprimer (lib/carnets_secours.php) :
 *   node tests/test-choix-carnets.js     (les étapes se suivent : chacune part des sauvegardes de la précédente)
 * De faux ordinateurs (un dossier et une clé chacun, jamais la vraie base), sans navigateur : une sauvegarde faite ici s'ouvre ailleurs avec
 * le mot de passe OU la feuille, jamais sans ; rien ne se perd quand on change, retire ou garde un carnet « ici seulement ».
 */
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const O = require('./lib/ordinateurs.js')('carnets');
let passed = 0, failed = 0;
async function step(name, fn) {
  try { await fn(); passed++; console.log('  ✓ ' + name); }
  catch (e) { failed++; process.exitCode = 1; console.log('  ✗ ' + name + '\n      ' + (e && e.stack ? e.stack.split('\n').slice(0, 6).join('\n      ') : e)); }
}
const MOT = 'tilleul sabot cerise lanterne vallon', MOT2 = 'Radeau  émail zeste 47 grillon'; // MOT2 : majuscule, accent, deux espaces
const JOUR = 'Le moulin de La Vergne sous la neige', PIECE = 'Ordonnance inventée pour l’essai';
const W = s => ({
  cv: async b => { const r = await s.post('carnets_vie_write', b); assert.equal(r.status, 200, JSON.stringify(r.data)); return r.data.result; },
  gia: async b => { const r = await s.post('gia_write', b); assert.equal(r.status, 200, JSON.stringify(r.data)); return r.data.result; },
  sec: async (b, status = 200) => { const r = await s.post('carnets_secours_write', b); assert.equal(r.status, status, JSON.stringify(r.data)); return r.data; },
  etat: async () => { const r = await s.get('carnets_secours'); assert.equal(r.status, 200, JSON.stringify(r.data)); return r.data; },
});
/** un ordinateur dont tous les carnets sont remplis → {d, id} */
async function rempli(nom) {
  const d = O.base(nom, `$pdo->exec("INSERT INTO family_objects(title) VALUES('La montre de Pierre')")`), id = {};
  await O.avec(d, async s => {
    const w = W(s);
    id.journal = (await w.cv({ op: 'save', carnet: 'journal', kind: 'ent', title: 'Jour de neige', date: '2026-12-01', data: { text: JOUR } })).id;
    id.jete = (await w.cv({ op: 'save', carnet: 'journal', kind: 'ent', title: 'Page retirée', date: '2026-12-02', data: { text: 'Une page retirée, qu’on peut remettre' } })).id;
    await w.cv({ op: 'delete', id: id.jete });
    id.aidant = (await w.cv({ op: 'save', carnet: 'aidant', kind: 'rec', title: 'Rendez-vous', date: '2026-12-24', data: { t: 'x' } })).id;
    id.piece = (await w.cv({ op: 'file_add', item_id: id.aidant, name: 'ordonnance.txt', data: 'data:text/plain;base64,' + Buffer.from(PIECE).toString('base64') })).id;
    id.scolaire = (await w.cv({ op: 'save', carnet: 'scolaire', kind: 'ent', title: 'Bulletin', date: '2026-06-01', data: { text: 'Très bien' } })).id;
    id.comptes = (await w.cv({ op: 'save', carnet: 'comptes', kind: 'ent', title: 'Courses', date: '2026-12-03', data: { text: '40 euros' } })).id;
    id.coin = (await w.cv({ op: 'save', carnet: 'peche', kind: 'rec', title: 'Le coin aux cèpes', data: { t: 'coin' }, spot: { lat: 45.123456, lon: 3.654321 } })).id;
    await w.gia({ op: 'page_save', kind: 'funeral', data: { mode: 'cremation', place: 'Montval' } });
    id.compte = (await w.gia({ op: 'item_save', kind: 'account', data: { service: 'La messagerie', category: 'mail', wish: 'close' } })).id;
    await w.gia({ op: 'value_save', object_id: 1, data: { value: 320, date: '2026-01-05' } });
  });
  return { d, id };
}
/** tout se lit sur cet ordinateur ; sauf : les carnets qui doivent rester fermés */
async function toutLu(s, id, sauf = []) {
  const all = async c => (await s.get('carnets_vie', { op: 'all', carnet: c })).data.items || [];
  const lu = {};
  const j = (await all('journal')).find(x => x.id === id.journal); lu.journal = !!j && !j.unreadable && j.data.text === JOUR;
  const a = (await all('aidant')).find(x => x.id === id.aidant); const f = await s.brut('carnets_vie', { op: 'file', id: id.piece }); lu.aidant = !!a && !a.unreadable && a.title === 'Rendez-vous' && (await f.text()).includes(f.headers.get('content-type')?.includes('json') ? Buffer.from(PIECE).toString('base64') : PIECE);
  lu.scolaire = (await all('scolaire')).some(x => x.id === id.scolaire && x.title === 'Bulletin'); lu.comptes = (await all('comptes')).some(x => x.id === id.comptes && x.title === 'Courses');
  const sp = await s.get('carnets_vie', { op: 'spot', id: id.coin }); lu.coins = sp.data.spot?.lat === 45.123456;
  const p = await s.get('gia', { op: 'page', kind: 'funeral' }), it = await s.get('gia', { op: 'items', kind: 'account' }); lu.apres = p.data.data?.place === 'Montval' && JSON.stringify(it.data).includes('La messagerie');
  lu.valeurs = JSON.stringify((await s.get('gia', { op: 'values' })).data).includes('320');
  for (const k of Object.keys(lu)) assert.equal(lu[k], !sauf.includes(k), `${k} : ${sauf.includes(k) ? 'devait rester fermé' : 'ne se lit pas'}`);
}
const brut = d => JSON.stringify([O.q(d, 'SELECT id, sealed, spot FROM cv_items ORDER BY id'), O.q(d, 'SELECT id, data FROM cv_files ORDER BY id'), O.q(d, 'SELECT kind, sealed FROM gia_pages ORDER BY kind'), O.q(d, 'SELECT id, sealed FROM gia_items ORDER BY id'), O.q(d, 'SELECT object_id, sealed FROM gia_values')]);
/** le même ordinateur, avec une base vide : sa clé (et son trousseau) restent à côté des bases */
const meme = (d, n) => { const x = O.vide(n); for (const f of ['.mes-cles.key', '.carnets-cles.json']) if (fs.existsSync(path.join(d, f))) fs.copyFileSync(path.join(d, f), path.join(x, f)); return x; };
const TOUS = ['journal', 'aidant', 'scolaire', 'comptes', 'coins', 'apres', 'valeurs'];

(async () => {
  const { d: a, id } = await rempli('a'), zip = n => path.join(O.TMP, n + '.zip'), code = {};
  await step('Sans mot de passe de secours, rien ne change : pas de table, carnets fermés avec la clé de l’ordinateur', async () => {
    assert.equal(O.q(a, "SELECT COUNT(*) n FROM sqlite_master WHERE name='carnets_cles'")[0].n, 0); assert.ok(!brut(a).includes('c1:'));
    await O.avec(a, async s => {
      const e = await W(s).etat(); assert.equal(e.actif, false); assert.equal(e.fermes.n, 0); assert.ok(e.groupes.every(g => !g.ailleurs)); assert.deepEqual(e.groupes.map(g => g.k), TOUS);
      const n = Object.fromEntries(e.groupes.map(g => [g.k, [g.n, g.pj]])); assert.deepEqual(n, { journal: [1, 0], aidant: [1, 1], scolaire: [1, 0], comptes: [1, 0], coins: [1, 0], apres: [2, 0], valeurs: [1, 0] });
      assert.equal((await s.get('autobackup_status')).data.sealed, 9); await s.zip(zip('sans')); await toutLu(s, id);
      assert.equal(O.q(a, "SELECT COUNT(*) n FROM sqlite_master WHERE name='carnets_cles'")[0].n, 0, 'regarder l’état ne crée rien');
    });
  });
  await step('Un mot de passe trop facile est refusé, et rien n’est changé', async () => {
    const avant = brut(a);
    await O.avec(a, async s => { for (const mot of ['', 'mazaud', 'aaaaaaaaaa', '12345678', '14 07 1926', 'Mot de passe']) { const r = await s.post('carnets_secours_write', { op: 'choisir', mot }); assert.equal(r.status, 422, mot); } });
    assert.equal(brut(a), avant);
  });
  await step('Le mot de passe choisi : ici, tout s’ouvre comme avant ; dans la base, ni lui, ni le code de la feuille, ni un texte en clair', async () => {
    await O.avec(a, async s => {
      const w = W(s), r = await w.sec({ op: 'choisir', mot: MOT }); assert.equal(r.etat.actif, true); assert.ok(r.etat.groupes.every(g => g.ailleurs && g.dehors === g.n + g.pj && !g.ferme), JSON.stringify(r.etat.groupes)); assert.equal(r.etat.feuille.imprimee, '');
      code.a = (await w.sec({ op: 'feuille' })).code; assert.match(code.a, /^([ACDEFGHJKMNPQRTUVWXY34679]{4}-){5}[ACDEFGHJKMNPQRTUVWXY34679]{4}$/); assert.ok(!JSON.stringify(await w.etat()).includes(code.a), 'le code ne part qu’à la demande');
      assert.equal((await w.sec({ op: 'feuille_ok' })).etat.feuille.imprimee.slice(0, 2), '20');
      await toutLu(s, id); assert.equal((await s.get('autobackup_status')).data.sealed, 0, 'plus rien d’enfermé dans les sauvegardes'); await s.zip(zip('un'));
    });
    const sceaux = brut(a); assert.ok(!/"(?:sealed|spot|data)":"[kf]1:/.test(sceaux), 'tout est refermé avec les clés des carnets, même la page retirée');
    const octets = fs.readFileSync(path.join(a, 'genealogy.sqlite')).toString('latin1'); for (const t of [MOT, MOT.split(' ')[3], code.a, code.a.replace(/-/g, ''), JOUR.slice(0, 20), 'La messagerie', '45.123456']) assert.ok(!octets.includes(Buffer.from(t).toString('latin1')), t);
  });
  await step('Sur un autre ordinateur : fermés, un mauvais mot de passe ne change rien, le bon ouvre tout, et ce qui a été écrit en attendant reste', async () => {
    const b = O.vide('b');
    await O.avec(b, async s => {
      const w = W(s), r = await s.importe(zip('un')); assert.equal(r.status, 200, JSON.stringify(r.data)); assert.equal(r.data.stats.sealed_unreadable, 9); assert.equal(r.data.stats.carnets_fermes, true); assert.match(r.data.stats.warnings.join(' '), /mot de passe de secours/);
      await toutLu(s, id, TOUS); const e = await w.etat(); assert.deepEqual(e.fermes, { n: 9, mot: true, feuille: true }); assert.equal(e.actif, false);
      const x = await s.post('carnets_vie_write', { op: 'save', id: id.journal, title: '', data: {} }); assert.equal(x.status, 422); assert.match(x.data.error, /mot de passe de secours/);
      const neuf = await w.cv({ op: 'save', carnet: 'journal', kind: 'ent', title: 'Écrit ici', date: '2026-12-20', data: { text: 'En attendant le mot de passe' } });
      const avant = brut(b); for (const mot of ['tilleul sabot cerise lanterne', MOT + ' ', MOT.toUpperCase()]) { const y = await w.sec({ op: 'ouvrir', mot }); assert.equal(y.ouvert, mot.trim() === MOT, mot); if (y.ouvert) break; assert.equal(brut(b), avant); }
      const f = await w.etat(); assert.equal(f.fermes.n, 0); assert.equal(f.actif, true); assert.equal(f.mot_ici, true); assert.equal(f.feuille.ici, false, 'le code de la feuille reste sur la feuille'); await toutLu(s, id);
      const it = (await s.get('carnets_vie', { op: 'all', carnet: 'journal' })).data.items.find(i => i.id === neuf.id); assert.equal(it.data.text, 'En attendant le mot de passe'); assert.ok(f.groupes.every(g => g.dehors === g.n + g.pj), 'lui aussi s’ouvrira ailleurs');
      await w.cv({ op: 'restore', ids: [id.jete], files: [] }); assert.ok((await s.get('carnets_vie', { op: 'all', carnet: 'journal' })).data.items.some(i => i.data?.text?.startsWith('Une page retirée')), 'la page retirée se remet, lisible');
      const y = await s.post('carnets_secours_write', { op: 'feuille' }); assert.equal(y.status, 422); assert.match(y.data.error, /nouvelle feuille/);
      await s.zip(zip('retour'));
    });
    // rouvert une fois, il s'ouvre tout seul ensuite, même si la première sauvegarde y revient ; et la base retourne sur le premier ordinateur sans rien retaper
    await O.avec(b, async s => toutLu(s, id));
    await O.avec(meme(b, 'b2'), async s => { const r = await s.importe(zip('un')); assert.equal(r.data.stats.sealed_unreadable ?? 0, 0, JSON.stringify(r.data)); await toutLu(s, id); });
    await O.avec(meme(a, 'a2'), async s => { const r = await s.importe(zip('retour')); assert.equal(r.data.stats.sealed_unreadable ?? 0, 0, JSON.stringify(r.data)); await toutLu(s, id); assert.ok((await s.get('carnets_vie', { op: 'all', carnet: 'journal' })).data.items.some(i => i.title === 'Écrit ici')); });
  });
  await step('Avec la feuille : le code recopié en minuscules et sans tirets ouvre tout, puis un nouveau mot de passe se choisit sans l’ancien', async () => {
    const c = O.vide('c');
    await O.avec(c, async s => {
      const w = W(s); await s.importe(zip('un'));
      for (const mauvais of ['', 'AAAA', code.a.replace(/^.{4}/, 'AAAA')]) assert.equal((await w.sec({ op: 'ouvrir', code: mauvais })).ouvert, false);
      const r = await w.sec({ op: 'ouvrir', code: ' ' + code.a.toLowerCase().replace(/-/g, ' ') }); assert.equal(r.ouvert, true); assert.equal(r.etat.mot_ici, false); await toutLu(s, id);
      assert.equal((await w.sec({ op: 'feuille' })).code, code.a, 'la même feuille peut se réimprimer');
      const x = await s.post('carnets_secours_write', { op: 'feuille_neuve' }); assert.equal(x.status, 422, 'sans mot de passe ici, il faut d’abord en choisir un');
      const y = await w.sec({ op: 'choisir', mot: MOT2 }); assert.equal(y.etat.mot_ici, true); assert.equal(y.feuille_changee, false); await toutLu(s, id); await s.zip(zip('c2'));
    });
    const e = O.vide('e'); await O.avec(e, async s => { await s.importe(zip('c2')); const w = W(s); assert.equal((await w.sec({ op: 'ouvrir', mot: MOT })).ouvert, false, 'l’ancien mot de passe'); assert.equal((await w.sec({ op: 'ouvrir', mot: 'Radeau émail zeste 47 grillon'.normalize('NFC') })).ouvert, true); await toutLu(s, id); });
  });
  await step('Changer de mot de passe : les anciennes copies gardent l’ancien, les nouvelles prennent le nouveau, la feuille imprimée reste bonne', async () => {
    await O.avec(a, async s => { const w = W(s), r = await w.sec({ op: 'choisir', mot: MOT2 }); assert.equal(r.feuille_changee, false); assert.notEqual(r.etat.feuille.imprimee, ''); await toutLu(s, id); await s.zip(zip('deux')); });
    assert.equal(O.q(a, 'SELECT COUNT(DISTINCT gen) n FROM carnets_cles')[0].n, 1, 'une seule époque : les anciennes clés sont parties');
    const essais = [['un', { mot: MOT2 }, false], ['un', { mot: MOT }, true], ['deux', { mot: MOT }, false], ['deux', { code: code.a }, true]];
    await Promise.all(essais.map(async ([z, clef, ok], i) => { const d = O.vide('d' + i); await O.avec(d, async s => { await s.importe(zip(z)); assert.equal((await W(s).sec({ op: 'ouvrir', ...clef })).ouvert, ok, `${z} ${JSON.stringify(clef)}`); await toutLu(s, id, ok ? [] : TOUS); }); }));
    // une ancienne copie remise sur le même ordinateur s'ouvre seule
    await O.avec(meme(a, 'f'), async s => { await s.importe(zip('un')); await toutLu(s, id); });
  });
  await step('Nouvelle feuille : l’ancienne n’ouvre plus les prochaines sauvegardes, le mot de passe reste le même', async () => {
    await O.avec(a, async s => { const w = W(s), r = await w.sec({ op: 'feuille_neuve' }); assert.equal(r.feuille_changee, true); assert.equal(r.etat.feuille.imprimee, ''); code.b = (await w.sec({ op: 'feuille' })).code; assert.notEqual(code.b, code.a); await toutLu(s, id); await s.zip(zip('trois')); });
    await Promise.all([[{ code: code.a }, false], [{ code: code.b }, true], [{ mot: MOT2 }, true]].map(async ([clef, ok], i) => { const d = O.vide('n' + i); await O.avec(d, async s => { await s.importe(zip('trois')); assert.equal((await W(s).sec({ op: 'ouvrir', ...clef })).ouvert, ok, JSON.stringify(clef)); }); }));
  });
  await step('Un carnet gardé « ici seulement » reste fermé ailleurs, même avec le mot de passe ; recoché, il s’ouvre', async () => {
    await O.avec(a, async s => {
      const w = W(s), vide = await s.post('carnets_secours_write', { op: 'groupes', groupes: [] }); assert.equal(vide.status, 422);
      const r = await w.sec({ op: 'groupes', groupes: TOUS.filter(k => k !== 'comptes' && k !== 'coins') }); assert.deepEqual(r.etat.groupes.filter(g => !g.ailleurs).map(g => g.k), ['comptes', 'coins']); assert.equal(r.feuille_changee, false); await toutLu(s, id); assert.equal((await s.get('autobackup_status')).data.sealed, 2); await s.zip(zip('quatre'));
    });
    const g = O.vide('g');
    await O.avec(g, async s => {
      const w = W(s); await s.importe(zip('quatre')); const r = await w.sec({ op: 'ouvrir', mot: MOT2 }); assert.equal(r.ouvert, true); await toutLu(s, id, ['comptes', 'coins']); assert.deepEqual(r.etat.fermes, { n: 2, mot: false, feuille: false }, 'rien d’autre à taper');
      const x = await s.get('carnets_vie', { op: 'spot', id: id.coin }); assert.match(x.data.error, /autre ordinateur/);
      const n = await w.cv({ op: 'save', carnet: 'comptes', kind: 'ent', title: 'Nouveau compte ici', date: '2026-12-21', data: {} }); assert.ok((await s.get('carnets_vie', { op: 'all', carnet: 'comptes' })).data.items.some(i => i.id === n.id && i.title === 'Nouveau compte ici'));
      await s.zip(zip('cinq'));
    });
    // de retour sur le premier ordinateur : ses deux carnets s'y ouvrent, celui écrit là-bas y reste fermé ; recochés, les siens s'ouvriront partout
    await O.avec(meme(a, 'a3'), async s => { const w = W(s), z = await s.importe(zip('cinq')); assert.equal(z.data.stats.sealed_unreadable, 1, JSON.stringify(z.data)); await toutLu(s, id); const r = await w.sec({ op: 'groupes', groupes: TOUS }); assert.ok(r.etat.groupes.every(x => x.ailleurs)); await s.zip(zip('six')); });
    const h = O.vide('h'); await O.avec(h, async s => { await s.importe(zip('six')); assert.equal((await W(s).sec({ op: 'ouvrir', mot: MOT2 })).ouvert, true); await toutLu(s, id); });
  });
  await step('« ↶ Annuler » après un changement de mot de passe : la position et la page d’avant reviennent, et s’ouvriront encore ailleurs', async () => {
    const { d, id: i } = await rempli('u');
    await O.avec(d, async s => {
      const w = W(s); await w.sec({ op: 'choisir', mot: MOT });
      const r = await w.cv({ op: 'save', id: i.coin, title: 'Le coin aux cèpes', data: { t: 'coin' }, spot: { lat: 1, lon: 2 } }); assert.match(r.prev.spot_was, /^c1:/); await w.sec({ op: 'choisir', mot: MOT2 });
      await w.cv({ op: 'save', id: i.coin, ...r.prev }); await toutLu(s, i); assert.ok((await w.etat()).groupes.every(g => g.dehors === g.n + g.pj)); assert.equal(O.q(d, 'SELECT COUNT(DISTINCT gen) n FROM carnets_cles')[0].n, 1);
    });
  });
  await step('Retirer le mot de passe : tout s’ouvre ici, les prochaines sauvegardes se ferment ailleurs comme au départ', async () => {
    await O.avec(a, async s => { const w = W(s), r = await w.sec({ op: 'retirer' }); assert.equal(r.etat.actif, false); await toutLu(s, id); await s.zip(zip('sept')); assert.equal((await w.sec({ op: 'retirer' }, 422)).ok, undefined); });
    assert.equal(O.q(a, 'SELECT COUNT(*) n FROM carnets_cles')[0].n, 0); assert.ok(!brut(a).includes('c1:'));
    const k = O.vide('k'); await O.avec(k, async s => { const r = await s.importe(zip('sept')); assert.equal(r.data.stats.carnets_fermes, false); assert.match(r.data.stats.warnings.join(' '), /ne se lisent que là-bas/); assert.deepEqual((await W(s).etat()).fermes, { n: 9, mot: false, feuille: false }); assert.equal((await W(s).sec({ op: 'ouvrir', mot: MOT2 })).ouvert, false); });
  });
  await step('Une copie automatique apportée d’un autre ordinateur, puis remise : les carnets fermés sont annoncés, le mot de passe les ouvre', async () => {
    const { d, id: i } = await rempli('q'); let copie = '';
    await O.avec(d, async s => {
      await W(s).sec({ op: 'choisir', mot: MOT }); const r = await s.post('autobackup_now'); assert.equal(r.data.ok, true, JSON.stringify(r.data)); copie = r.data.files[0].file;
      const ici = await s.post('autobackup_restore', { name: copie }); assert.equal(ici.status, 200, JSON.stringify(ici.data)); assert.equal(ici.data.carnets_fermes, false, 'même ordinateur : rien n’est fermé'); assert.doesNotMatch(ici.data.notes.join(' '), /mot de passe de secours/);
      await s.entrer(); await toutLu(s, i);
    });
    const src = fs.readdirSync(d, { recursive: true }).map(String).find(x => path.basename(x) === copie); assert.ok(src, 'copie introuvable : ' + copie);
    const h = O.base('q2'); fs.mkdirSync(path.join(h, 'backups'), { recursive: true }); fs.copyFileSync(path.join(d, src), path.join(h, 'backups', copie));
    await O.avec(h, async s => {
      const r = await s.post('autobackup_restore', { name: copie }); assert.equal(r.status, 200, JSON.stringify(r.data)); assert.equal(r.data.carnets_fermes, true); assert.match(r.data.notes.join(' '), /Ton mot de passe de secours, ou ta feuille, les ouvre/);
      await s.entrer(); assert.equal((await W(s).sec({ op: 'ouvrir', mot: MOT })).ouvert, true); await toutLu(s, i);
    });
  });
  await step('Une panne au milieu : tout est comme avant, aucun carnet perdu', async () => {
    const { d, id: i } = await rempli('p');
    const avant = brut(d), panne = (casse) => O.php(d, `require 'lib/paths.php'; require 'lib/bootstrap.php'; function begin_write_transaction(PDO $p): void { $p->beginTransaction(); $p->exec('DELETE FROM persons WHERE 0'); } $pdo=db(); require 'lib/carnets_secours.php';
      if ($argv[2]) { $pdo->exec("CREATE TEMP TRIGGER panne BEFORE UPDATE ON main.gia_values BEGIN SELECT RAISE(ABORT, 'panne'); END"); } try { csec_changer($pdo, $argv[1], false, null); echo 'fait'; } catch (PDOException $e) { echo 'panne'; }`, [MOT, casse ? '1' : '']);
    assert.equal(panne(true), 'panne'); assert.equal(brut(d), avant, 'rien n’a bougé'); await O.avec(d, async s => { await toutLu(s, i); assert.equal((await W(s).etat()).actif, false); });
    assert.equal(panne(false), 'fait'); assert.notEqual(brut(d), avant); await O.avec(d, async s => toutLu(s, i));
  });
  await step('🔑 Mes clés ne s’ouvre ni avec le mot de passe ni avec la feuille ; en consultation, rien de tout cela n’existe', async () => {
    const { d } = await rempli('m');
    await O.avec(d, async s => {
      await W(s).sec({ op: 'choisir', mot: MOT }); const r = await s.post('mes_cles_write', { op: 'save', service: 'discogs', key: 'essaiInventeABCDEFGHIJ0123456789abcdefgh', rights: true }); assert.equal(r.status, 200, JSON.stringify(r.data)); await s.zip(zip('cles'));
      assert.equal((await s.post('kiosk_enter', { password: 'secret1' })).status, 200);
      for (const r2 of [await s.get('carnets_secours'), await s.get('carnets_secours', { op: 'noms' }), await s.post('carnets_secours_write', { op: 'feuille' }), await s.post('carnets_secours_write', { op: 'retirer' })]) { assert.ok([403, 423].includes(r2.status), String(r2.status)); assert.ok(!JSON.stringify(r2.data).includes('code":')); }
      assert.equal((await s.post('kiosk_exit', { password: 'secret1' })).status, 200);
    });
    const m = O.vide('m2');
    await O.avec(m, async s => { await s.importe(zip('cles')); assert.equal((await W(s).sec({ op: 'ouvrir', mot: MOT })).ouvert, true); const l = O.q(m, 'SELECT secret FROM mes_cles'); if (l.length) assert.ok(!O.php(m, `require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo=db(); require 'lib/mes_cles.php'; foreach ($pdo->query('SELECT id, secret FROM mes_cles') as $r) { echo json_encode(mes_cles_open('mes-cles:'.$r['id'], $r['secret']) ?? mes_cles_open($r['id'], $r['secret'])); }`).includes('essaiInvente')); });
  });
  await step('Se souvenir : le rappel, la vérification du mot de passe, et les noms de l’arbre pour refuser un mot de passe facile', async () => {
    const { d } = await rempli('r');
    await O.avec(d, async s => {
      const w = W(s); assert.equal((await s.post('carnets_secours_write', { op: 'rappel', mois: 6 })).status, 422); await w.sec({ op: 'choisir', mot: MOT }); assert.equal((await w.sec({ op: 'rappel', mois: 6 })).etat.rappel, 6); assert.equal((await w.etat()).a_verifier, false);
      O.php(d, `require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo=db(); require 'lib/carnets_secours.php'; $g=csec_current($pdo); $i=['verifie'=>'2026-01-01T00:00:00Z']+csec_infos($pdo,$g); csec_put($pdo,$g,'*','infos',json_encode($i));`);
      assert.equal((await w.etat()).a_verifier, true); assert.equal((await w.sec({ op: 'verifier', mot: 'pas le bon du tout' })).bon, false); assert.equal((await w.etat()).a_verifier, true); assert.equal((await w.sec({ op: 'verifier', mot: MOT })).bon, true); assert.equal((await w.etat()).a_verifier, false);
      const n = (await s.get('carnets_secours', { op: 'noms' })).data.noms; for (const x of ['mazaud', 'lacombe', 'pierre', 'anne', 'jeanne']) assert.ok(n.includes(x), x);
    });
  });
  console.log(`${passed} ✓ · ${failed} ✗`);
})();
