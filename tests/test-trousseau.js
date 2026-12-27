'use strict';
/**
 * 🔑 La clé des carnets confidentiels, gardée par le trousseau du système (electron/trousseau.js).
 *  1. Windows, Linux : créée une fois, relue ensuite ; sans trousseau, l'app garde sa clé dans un fichier.
 *  2. Mac : jamais safeStorage, qui redemanderait le mot de passe de la session à chaque mise à jour ; la clé ne passe pas dans les arguments.
 *  3. Mac : trousseau fermé ou refus → rien n'est remplacé, la même clé revient au lancement suivant.
 *  4. Mac : la clé rangée par une version d'essai est reprise, une seule fois.
 *  5. Le reste de l'app ne touche pas au trousseau, et le fichier part avec l'app.
 * Sur de vrais Mac, l'app est rouverte avec une autre signature : job « Essai » de build.yml.
 *     node tests/test-trousseau.js
 */
const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const {keyringKey, ABSENTE} = require('../electron/trousseau');
const R = path.join(__dirname, '..'), D = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-trousseau-')); let n = 0, rates = 0;
const t = (nom, f) => { try { f(fs.mkdtempSync(path.join(D, 'd'))); console.log('✓ ' + nom); } catch (e) { rates++; console.log('✗ ' + nom + '\n  ' + String(e.message).slice(0, 400)); } n++; };
/** le trousseau d'Electron : `oui` = l'ordinateur accepte */
const coffre = (oui = true) => ({appels: 0, oui, isEncryptionAvailable() { this.appels++; return this.oui; }, encryptString: k => Buffer.from('chiffré:' + k), decryptString(b) { this.appels++; if (!this.oui) throw new Error('refusé'); return b.toString().replace('chiffré:', ''); }});
/** l'outil d'Apple : `etat` = 0 (ouvert) ou le code qu'il répond */
const outil = (o = {}) => { const m = {cle: null, etat: 0, vus: [], ...o}; const f = (args, entree) => { m.vus.push(args.join(' ')); if (m.etat) return {code: m.etat, texte: ''};
    if (args[0] === '-i') { const w = /^add-generic-password -a \S+ -s \S+ -w (\S+)\n$/.exec(entree); assert.ok(w, 'une commande complète'); assert.equal(m.cle, null, 'jamais remplacée'); m.cle = w[1]; return {code: 0, texte: ''}; }
    assert.equal(args[0], 'find-generic-password'); return m.cle ? {code: 0, texte: m.cle} : {code: ABSENTE, texte: ''}; }; f.m = m; return f; };
const BONNE = /^[A-Za-z0-9+/]{43}=$/;

t('1. Windows, Linux : créée une fois, relue ensuite ; sans trousseau, rien', d => {
    for (const platform of ['win32', 'linux']) {
        const u = path.join(d, platform); fs.mkdirSync(u); const s = coffre(), a = keyringKey({userData: u, safeStorage: s, platform, outil: () => assert.fail('pas l’outil d’Apple')});
        assert.match(a, BONNE); assert.ok(!fs.readFileSync(path.join(u, 'mes-cles.bin'), 'utf8').startsWith(a), 'chiffrée sur le disque'); assert.equal(keyringKey({userData: u, safeStorage: s, platform}), a);
        assert.equal(keyringKey({userData: u, safeStorage: coffre(false), platform}), ''); assert.equal(keyringKey({userData: u, safeStorage: s, platform}), a, 'le refus n’a rien changé');
    }
});
t('2. Mac : jamais safeStorage, la même clé à chaque version, absente des arguments', d => {
    const o = outil(), s = coffre(), a = keyringKey({userData: d, safeStorage: s, platform: 'darwin', outil: o}); assert.match(a, BONNE);
    for (let i = 0; i < 3; i++) assert.equal(keyringKey({userData: d, safeStorage: coffre(false), platform: 'darwin', outil: o}), a, 'une autre version');
    assert.equal(s.appels, 0); assert.ok(!o.m.vus.join(' ').includes(a), 'les arguments se voient dans la liste des programmes'); assert.deepEqual(fs.readdirSync(d), [], 'rien sur le disque');
});
t('3. Mac : trousseau fermé, refus ou silence → rien n’est remplacé', d => {
    const o = outil(), a = keyringKey({userData: d, safeStorage: coffre(), platform: 'darwin', outil: o});
    for (const etat of [36, 51, 128, -1]) { o.m.etat = etat; assert.equal(keyringKey({userData: d, safeStorage: coffre(), platform: 'darwin', outil: o}), '', String(etat)); }
    o.m.etat = 0; assert.equal(keyringKey({userData: d, safeStorage: coffre(), platform: 'darwin', outil: o}), a);
    assert.equal(keyringKey({userData: d, safeStorage: coffre(), platform: 'darwin', outil: () => { throw new Error('introuvable'); }}), '');
});
t('4. Mac : la clé d’une version d’essai est reprise une fois ; refusée, elle attend', d => {
    const s = coffre(), a = keyringKey({userData: d, safeStorage: s, platform: 'linux'}), f = path.join(d, 'mes-cles.bin'), o = outil();
    assert.equal(keyringKey({userData: d, safeStorage: coffre(false), platform: 'darwin', outil: o}), '', 'refusée'); assert.equal(o.m.cle, null, 'pas de nouvelle clé : ce que l’ancienne protège serait perdu'); assert.ok(fs.existsSync(f));
    assert.equal(keyringKey({userData: d, safeStorage: s, platform: 'darwin', outil: o}), a); assert.equal(o.m.cle, a); assert.ok(!fs.existsSync(f));
    const apres = coffre(); assert.equal(keyringKey({userData: d, safeStorage: apres, platform: 'darwin', outil: o}), a); assert.equal(apres.appels, 0, 'le Mac ne redemande plus rien');
});
t('5. le trousseau n’est touché que là, et le fichier part avec l’app', () => {
    const lis = f => fs.readFileSync(path.join(R, f), 'utf8');
    for (const f of fs.readdirSync(path.join(R, 'electron')).filter(f => f.endsWith('.js') && f !== 'trousseau.js')) assert.ok(!/safeStorage\s*\./.test(lis('electron/' + f)), f);
    assert.ok(JSON.parse(lis('package.json')).build.files.includes('electron/trousseau.js')); assert.ok(!/KEYRING/.test(lis('electron/preload.js')), 'jamais donnée à la page');
});
fs.rmSync(D, {recursive: true, force: true}); console.log(rates ? `✗ ${rates} en échec` : 'Tout est bon.'); process.exit(rates ? 1 : 0);
