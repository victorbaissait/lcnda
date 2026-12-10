'use strict';
/**
 * ⚡ Tout chercher reste-t-il rapide sur une grosse base ?               node tests/test-tout-chercher-vitesse.js
 *
 * Fabrique une base réaliste (scripts/grosse-base.php) dans un dossier temporaire — jamais dans la vraie base —,
 * lance l'app comme l'application de bureau (php -S, 4 processus), puis mesure côté serveur (le champ « ms » de la réponse,
 * et le temps vu par le client) :
 *  - la 1re fois : la construction de l'index plein texte (tout_chercher_ver) ;
 *  - des recherches courantes : un nom, un métier, une expression exacte, des critères (métier + années, pendant une guerre…),
 *    OU / SAUF, un début de mot, et les propositions de la barre.
 * Une recherche courante doit répondre en moins d'1 s côté serveur.
 *
 * Par défaut : 20 000 personnes. La vraie mesure :  TC_BASE=100000 node tests/test-tout-chercher-vitesse.js
 *   TC_DOSSIER=dossier  garde la base (sinon effacée).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');

const appRoot = path.join(__dirname, '..');
const phpPath = findPhp([devBundledPhp()]);
if (!phpPath) { console.log('— PHP absent : test sauté'); process.exit(0); }
const N = Math.max(1000, Number(process.env.TC_BASE) || 20000);
const keep = process.env.TC_DOSSIER || '';
const tmp = keep || fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-tc-vitesse-'));
const LIMIT = 1000;          // une recherche courante, côté serveur
const LIMIT_INDEX = 30000;   // la construction de l'index, une seule fois
const envFor = d => ({ ...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4' });
const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
const phpArgs = ['-d', 'memory_limit=1024M', '-d', 'max_execution_time=300'];

let failed = 0;
const rows = [];
const note = (name, server, client, extra = '', lim = LIMIT) => {
    const slow = server > lim;
    rows.push({ name, server, client });
    console.log(`   ${name.padEnd(44)} serveur ${String(Math.round(server)).padStart(6)} ms · vu du client ${String(Math.round(client)).padStart(6)} ms${extra ? '  · ' + extra : ''}${slow ? '  ✗ TROP LENT' : ''}`);
    if (slow) { failed++; }
};

function makeBase(dir) {
    const t0 = Date.now();
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-d', 'memory_limit=2048M', path.join(appRoot, 'scripts/grosse-base.php'), String(N), '1789'], { cwd: appRoot, env: envFor(dir), encoding: 'utf8', maxBuffer: 1 << 24 });
    if (r.status !== 0 || !/^ok/m.test(r.stdout)) { console.error(r.stderr || r.stdout); process.exit(1); }
    console.log(`   base fabriquée en ${((Date.now() - t0) / 1000).toFixed(1)} s : ${r.stdout.trim().replace(/^ok : /, '')}`);
}

async function startServer(dir) {
    const port = await freePort();
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), ...phpArgs, '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env: envFor(dir), stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 200; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
    let cookie = '';
    await fetch(base).then(r => { cookie = (r.headers.get('set-cookie') || '').split(';')[0]; return r.text(); });
    const timed = async (action, q = {}) => {
        const t0 = performance.now();
        const r = await fetch(`${base}api.php?action=${action}&${new URLSearchParams(q)}`, { headers: { Cookie: cookie } });
        const text = await r.text();
        const ms = performance.now() - t0;
        let json = null; try { json = JSON.parse(text); } catch (_) {}
        return { ms, status: r.status, json, text };
    };
    return { proc, timed };
}

(async () => {
    console.log(`⚡ Tout chercher sur une grosse base : ${N.toLocaleString('fr-FR')} personnes`);
    const dir = path.join(tmp, 'base');
    if (!fs.existsSync(path.join(dir, 'genealogy.sqlite'))) { makeBase(dir); }
    const S = await startServer(dir);
    try {
        // 1. la 1re fois : l'index plein texte est construit (une seule fois, ensuite tenu à jour par la base)
        let r = await S.timed('tout_chercher_ver');
        assert.equal(r.status, 200, r.text.slice(0, 300));
        assert.equal(r.json.index, true, 'l’index plein texte est prêt');
        note('1re fois : construction de l’index', r.json.index_ms, r.ms, (r.json.built || []).join(', ') || 'déjà là', LIMIT_INDEX);
        r = await S.timed('tout_chercher_ver');
        assert.deepEqual(r.json.built, [], 'la 2e fois, rien n’est refait');
        note('version des données (ensuite)', r.json.index_ms, r.ms);

        // 2. les recherches courantes (tous les noms de la base de test sont inventés)
        const Q = [
            ['MAZAUD', 'persons'], ['meunier'], ['"tailleur de pierre"'], ['mazaud meunier'], ['jean*'],
            ['mazaud OU durand SAUF meunier'], ['métier:meunier année:1780..1830'], ['pendant:guerre'], ['pendant:épidémie'],
            ['lieu-de:naissance âge-décès:80..120'], ['sans:parents'], ['date:approx'], ['sexe:femme siècle:18'],
        ];
        for (const [q, part] of Q) {
            r = await S.timed('tout_chercher', { q, o: '{}', ...(part ? { part } : {}) });
            assert.equal(r.status, 200, `${q} : ${r.text.slice(0, 300)}`);
            assert.ok(Array.isArray(r.json.groups), `${q} : des groupes de résultats`);
            const n = r.json.groups.reduce((s, g) => s + (g.n || 0), 0);
            note(`« ${q} »${part ? ' (personnes)' : ''}`, r.json.ms, r.ms, `${n} résultats`);
            if (/^MAZAUD|meunier$|^"tailleur|^jean/.test(q)) assert.ok(n > 0, `${q} : la grosse base en contient`);
        }
        // les mêmes recherches, partie par partie (comme la page, qui montre les résultats au fur et à mesure)
        let worst = 0;
        for (const part of ['persons', 'sources', 'documents', 'investigations', 'sheets', 'places', 'work', 'succession']) {
            r = await S.timed('tout_chercher', { q: 'meunier', o: '{}', part });
            assert.equal(r.status, 200, r.text.slice(0, 300));
            worst = Math.max(worst, r.json.ms);
        }
        note('« meunier », partie par partie (la pire)', worst, 0);

        // 3. les propositions de la barre (métier:, nom:)
        r = await S.timed('tout_chercher_suggest', { k: 'metier', q: 'meu' });
        assert.equal(r.status, 200);
        note('propositions « métier:meu »', r.ms, r.ms, `${(r.json.groups || []).reduce((s, g) => s + (g.items || []).length, 0)} propositions`);
        r = await S.timed('tout_chercher_suggest', { k: 'nom', q: 'maz' });
        note('propositions « nom:maz »', r.ms, r.ms);

        console.log(failed ? `✗ ${failed} mesure(s) trop lente(s)` : `✓ toutes les recherches courantes répondent en moins d’1 s (serveur)`);
    } catch (e) {
        failed++; console.error('✗', e && e.stack || e);
    } finally {
        S.proc.kill();
        if (!keep) { fs.rmSync(tmp, { recursive: true, force: true }); }
    }
    process.exit(failed ? 1 : 0);
})();
