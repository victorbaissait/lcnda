/* 📦 L'app fabriquée (package.json → build) : rien d'interdit dedans, et rien ne manque.
 *
 *   node tests/test-paquet-complet.js      (sans navigateur ni fabrication, quelques secondes)
 *
 * Le garde-fou de electron/build/hooks.js n'agit que pendant la fabrication des installateurs : ici, la même règle est
 * appliquée d'avance aux fichiers du dépôt qui partiront, pour qu'un fichier refusé se voie avant. */
'use strict';
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path');
const {execFileSync} = require('child_process');
const root = path.join(__dirname, '..'), garde = require('../electron/build/hooks.js'), {build} = require('../package.json');
let ko = 0;
const t = (nom, f) => { try { const s = f(); console.log(`✓ ${nom}${s ? ` (${s})` : ''}`); } catch (e) { ko++; console.log(`✗ ${nom}\n  ${String(e.message).slice(0, 900)}`); } };
const lis = f => fs.readFileSync(path.join(root, f), 'utf8');

// « lib/**/* », « assets/i18n/src/** », « *.bdic »… → une expression ; « ! » retire
const motif = g => new RegExp('^' + g.split(/(\*\*\/|\*\*|\*)/).map(x => x === '**/' ? '(?:.*/)?' : x === '**' ? '.*' : x === '*' ? '[^/]*' : x.replace(/[.+^${}()|[\]\\]/g, '\\$&')).join('') + '$');
const app = build.extraResources.find(x => x.to === 'php-app'), oui = app.filter.filter(g => g[0] !== '!').map(motif), non = app.filter.filter(g => g[0] === '!').map(g => motif(g.slice(1)));
const part = f => oui.some(m => m.test(f)) && !non.some(m => m.test(f));
const depot = execFileSync('git', ['ls-files', '-z'], {cwd: root, maxBuffer: 1 << 28}).toString().split('\0').filter(f => f && fs.existsSync(path.join(root, f)));
const partent = depot.filter(part);

t('le garde-fou de la fabrication accepte tout ce qui part, et refuse une photo glissée là', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-paquet-'));
    try {
        fs.symlinkSync(root, path.join(tmp, 'php-app'), 'dir');
        const vu = f => path.join(tmp, 'php-app', f), dossiers = new Set(partent.flatMap(f => { const p = f.split('/').slice(0, -1); return p.map((_, i) => p.slice(0, i + 1).join('/')); }));
        const refuses = [...partent.map(f => garde.refus(vu(f)) || (garde.FORBIDDEN_ANYWHERE.test(f) && !/^data-meteo\//.test(f) ? 'fichier de données : ' + f : '')), ...[...dossiers].map(d => garde.refus(vu(d), true))].filter(Boolean);
        assert.deepStrictEqual(refuses.map(x => x.replace(tmp + path.sep + 'php-app' + path.sep, '')), []);
        fs.mkdirSync(path.join(tmp, 'x', 'php-app', 'assets', 'data', 'vue-terre'), {recursive: true});
        const faux = path.join(tmp, 'x', 'php-app', 'assets', 'data', 'vue-terre', 'jour-monde.webp'); fs.writeFileSync(faux, 'une autre image');
        assert.match(garde.refus(faux), /^média : /, 'le bon nom, mais pas la bonne image');
        assert.match(garde.refus(path.join(tmp, 'x', 'php-app', 'assets', 'mariage.jpg')), /^média : /);
    } finally { fs.rmSync(tmp, {recursive: true, force: true}); }
    return `${partent.length} fichiers`;
});

t('les fichiers de la fenêtre (electron/) : tout ce qu’ils demandent part aussi', () => {
    const liste = new Set(build.files.filter(f => /\.\w+$/.test(f))), manque = [];
    for (const f of [...liste].filter(x => x.endsWith('.js'))) {
        assert.ok(fs.existsSync(path.join(root, f)), `${f} : dans package.json, mais absent`);
        const s = lis(f).replace(/^\s*\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
        for (const m of [...s.matchAll(/require\(\s*['"](\.[^'"]+)['"]\s*\)/g), ...s.matchAll(/path\.join\(__dirname,\s*['"]([\w./-]+\.\w+)['"]/g)]) {
            let d = path.posix.normalize(path.posix.join(path.posix.dirname(f), m[1])); if (!/\.\w+$/.test(d)) d += '.js';
            if (d === 'electron/fetch-geo.js') continue; // seulement en développement (npm start) : l'app fabriquée contient déjà geo-world.sqlite.gz
            if (!liste.has(d) && fs.existsSync(path.join(root, d))) manque.push(`${f} demande ${d}`);
        }
    }
    assert.deepStrictEqual(manque, []);
    return `${liste.size} fichiers`;
});

t('l’app (PHP) : les scripts et données du dépôt qu’elle ouvre partent aussi', () => {
    const manque = new Set();
    for (const f of partent.filter(x => /^(?:[\w-]+\.php|lib\/.*\.php|config\/.*\.php)$/.test(x))) {
        const s = lis(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"])\/\/.*$/gm, '$1').replace(/^\s*#.*$/gm, '');
        for (const m of s.matchAll(/['"]\/?((?:scripts|electron|docs|data|tests|vendor|release-notes)\/[\w./-]+\.\w+)['"]/g)) if (depot.includes(m[1]) && !part(m[1])) manque.add(`${f} ouvre ${m[1]}`);
    }
    assert.deepStrictEqual([...manque], []);
});

console.log(ko ? `${ko} défaut(s)` : 'Rien d’interdit, rien ne manque.');
process.exit(ko ? 1 : 0);
