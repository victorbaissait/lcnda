'use strict';
/**
 * Un très grand arbre : rien ne doit relire tout l'arbre pour chaque personne.
 * Sur une petite base d'essai, « pour chaque personne, relire tous les événements » passe inaperçu ; sur 20 000 personnes, la page se
 * bloque dix secondes. On ne mesure pas le temps (il dépend de la machine) : on compte les passages.
 *   1. ✨ Trésors et 🗂 Listes : combien de fois la même grande liste (autant de lignes que de personnes ou plus) est relue à l'ouverture ;
 *   2. un tableau de 300 cases de couleur : la mise en page n'est pas refaite pour chaque case ;
 *   3. l'habillage d'un trésor à 300 blocs : pareil ;
 *   4. une liste dont les colonnes sont déjà dans l'ordre : aucune case n'est déplacée ;
 *   5. 🌒 Éclipses vues par la famille : les premières s'affichent sans attendre la fin, et le calcul reprend là où il en était.
 *   node tests/test-grand-arbre.js            NB=1200 (personnes) · PART=1/3 (une partie des trésors) · SEUL=maisons,course · VOIR=1 (tous les comptes)
 */
const assert = require('assert'), path = require('path'), fs = require('fs'), os = require('os'), { spawnSync } = require('child_process');
const root = path.join(__dirname, '..');
const NB = Number(process.env.NB || 1200), VOIR = process.env.VOIR === '1', SEUL = (process.env.SEUL || '').split(',').filter(Boolean);
const [pi, pn] = (process.env.PART || '1/1').split('/').map(Number);
let failed = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { failed++; console.error('✗ ' + name + '\n   ' + String(e && e.message || e).slice(0, 900)); } };

(async () => {
    const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');
    const php = findPhp([devBundledPhp()]); if (!php) { console.log('— PHP absent, essai sauté'); return; }
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-grand-arbre-')); fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
    const env = { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1' };
    const mk = spawnSync(php, [...phpRuntimeArgs(php), 'scripts/grosse-base.php', String(NB)], { cwd: root, env, encoding: 'utf8' }); assert.equal(mk.status, 0, mk.stderr || mk.stdout);
    const S = await startServer(php, phpRuntimeArgs(php), env);
    const browser = await require('playwright').chromium.launch({ args: ['--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1'] });
    try {
        const ctx = await browser.newContext({ viewport: { width: 1440, height: 950 } }), p = await ctx.newPage(), errors = [];
        p.on('pageerror', e => errors.push(e.message));
        await p.addInitScript(() => {
            localStorage.setItem('genealogie-dashboard-blocks', '{"depart":"court"}'); localStorage.setItem('genealogie-premier', '{"usage":"genealogie"}');
            // chaque parcours d'une liste longue est compté (les courtes ne coûtent rien), par longueur : une liste relue, ou sa copie, a toujours la même
            const C = window.__parcours = { mini: Infinity, n: 0, par: new Map() };
            ['filter', 'find', 'findIndex', 'some', 'every', 'forEach', 'map', 'reduce', 'flatMap'].forEach(m => { const f = Array.prototype[m]; Object.defineProperty(Array.prototype, m, { configurable: true, writable: true, value: function (...a) { if (this.length >= C.mini) { C.n++; C.par.set(this.length, (C.par.get(this.length) || 0) + 1); } return f.apply(this, a); } }); });
        });
        await p.goto(S.base); await p.waitForFunction(() => window.LCNDA_APP?.state?.hasRendered && window.LCNDA_EXT?.refreshView, null, { timeout: 60000 });
        await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
        const go = async (m, prep = {}) => { await p.evaluate(([m, prep]) => { const A = window.LCNDA_APP; Object.assign(A.state, prep); return A.setModule(m); }, [m, prep]); };
        const calme = async () => { let av = -1; for (let k = 0; k < 60; k++) { const n = await p.evaluate(() => window.__parcours.n + document.querySelectorAll('#workspace .wait-spinner, #workspace .loading-screen').length * 1e6); if (n === av) return; av = n; await p.waitForTimeout(120); } };
        const cdp = await ctx.newCDPSession(p); await cdp.send('Performance.enable'); // (gardée ouverte : refermée, elle repart de zéro)
        const metrics = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m => [m.name, m.value]));
        // une page peut relire l'arbre une fois par année (350 fois au plus, quelle que soit sa taille) ; pas une fois par personne, par lieu ou par famille
        const MAX = NB / 3, compte = async (nom, fn) => { await p.evaluate(mini => { Object.assign(window.__parcours, { mini, n: 0, par: new Map() }); }, NB * 0.8); await fn(); await calme(); const n = await p.evaluate(() => { const C = window.__parcours; C.mini = Infinity; return Math.max(0, ...C.par.values()); }); if (VOIR) console.log(`   ${nom} : ${n}`); return n; };

        await t('✨ Trésors : aucun ne relit tout l’arbre pour chaque personne', async () => {
            await go('tresors'); await p.waitForFunction(() => window.LCNDA_EXT.tresors?.open && window.LCNDA_EXT.tresorFeatures.length > 50, null, { timeout: 30000 });
            const keys = (await p.evaluate(() => window.LCNDA_EXT.tresorFeatures.map(f => f.key))).filter((k, i) => i % pn === pi - 1 && (!SEUL.length || SEUL.includes(k)));
            const bad = []; for (const k of keys) { const n = await compte('trésor ' + k, () => p.evaluate(k => window.LCNDA_EXT.tresors.open(k), k)); if (n > MAX) bad.push(`${k} (${n})`); }
            assert.ok(SEUL.length || keys.length > 400 / pn, `${keys.length} trésors ouverts`); assert.deepEqual(bad, [], `au plus ${MAX} relectures pour ${NB} personnes`);
        });
        if (pi !== 1 || SEUL.length) return;
        await t('🗂 Listes : aucune ne relit tout l’arbre pour chaque ligne', async () => {
            const types = await p.evaluate(() => window.LCNDA_APP.defaultListTypes.map(x => x[0])); const bad = [];
            for (const l of types) { if (l === 'lune_eclipses') continue; const n = await compte('liste ' + l, () => go('listes', { listType: l })); if (n > MAX) bad.push(`${l} (${n})`); }
            assert.ok(types.length > 80, `${types.length} listes ouvertes`); assert.deepEqual(bad, [], `au plus ${MAX} relectures pour ${NB} personnes`);
        });
        await t('300 cases de couleur dans un tableau : habillées sans refaire la mise en page à chaque case', async () => {
            await go('personnes'); await calme(); const a = await metrics();
            await p.evaluate(() => { const d = document.createElement('div'); d.id = 'essai-couleurs'; d.innerHTML = `<table><tbody>${Array.from({ length: 300 }, (_, i) => `<tr><td>${i}</td><td><input type="color" value="#0066cc"></td></tr>`).join('')}</tbody></table>`; document.querySelector('#workspace').prepend(d); });
            await p.waitForFunction(() => document.querySelectorAll('#essai-couleurs .ui-color-btn').length === 300, null, { timeout: 20000 });
            const n = (await metrics()).LayoutCount - a.LayoutCount; await p.evaluate(() => document.querySelector('#essai-couleurs').remove()); if (VOIR) console.log(`   mises en page : ${n}`); assert.ok(n > 0 && n < 100, `${n} mises en page pour 300 cases`);
        });
        await t('un trésor à 300 blocs : habillé sans refaire la mise en page à chaque bloc', async () => {
            await go('tresors'); await p.evaluate(() => window.LCNDA_EXT.tresors.open('maisons')); await calme(); await p.waitForTimeout(300); const a = await metrics();
            await p.evaluate(() => { const d = document.createElement('div'); d.id = 'essai-blocs'; d.innerHTML = Array.from({ length: 300 }, (_, i) => `<div style="border:2px solid;padding:6px;min-height:40px">Bloc ${i}</div>`).join(''); document.querySelector('[data-tr-body]').appendChild(d); });
            await p.waitForFunction(() => document.querySelectorAll('#essai-blocs .trd-b').length === 300, null, { timeout: 20000 });
            const m = await metrics(), n = m.LayoutCount + m.RecalcStyleCount - a.LayoutCount - a.RecalcStyleCount; if (VOIR) console.log(`   mises en page et styles : ${n}`); assert.ok(n > 0 && n < 100, `${n} mises en page ou calculs de style pour 300 blocs`);
        });
        await t('une liste dont les colonnes sont en ordre : aucune case n’est déplacée ; masquer et ranger marchent toujours', async () => {
            await go('listes', { listType: 'families_list' }); await p.waitForSelector('.lp-table tbody tr[data-col-cells]');
            const r = await p.evaluate(async () => {
                const tb = document.querySelector('.lp-table'), body = tb.tBodies[0], lignes = body.rows.length; let n = 0; const ob = new (window.MutationObserver.Native || MutationObserver)(l => { n += l.filter(m => m.addedNodes.length && m.target.tagName === 'TR').length; }); ob.observe(body, { childList: true, subtree: true });
                [...body.rows].forEach(tr => { delete tr.dataset.colCells; [...tr.cells].forEach(c => delete c.dataset.colO); }); body.appendChild(document.createElement('tr')).remove(); // la page est revue comme à l'arrivée d'une liste
                document.querySelector('#workspace').appendChild(document.createElement('i')).remove(); await new Promise(r => setTimeout(r, 500)); ob.takeRecords(); ob.disconnect(); return { lignes, n, faites: body.querySelectorAll('tr[data-col-cells]').length };
            });
            assert.ok(r.lignes > 50 && r.faites === r.lignes, JSON.stringify(r)); assert.equal(r.n, 0, `${r.n} lignes remises en place pour rien`);
        });
        await t('🌒 Éclipses : les premières tout de suite, et la suite reprend là où elle en était', async () => {
            const lance = () => p.evaluate(() => { const A = window.LCNDA_APP; A.state.listType = 'lune_eclipses'; A.setModule('listes'); });
            const lit = () => p.evaluate(() => ({ pct: parseInt(document.querySelector('[data-lune-progress]')?.textContent || '-1', 10), fini: !!document.querySelector('[data-lune-rows]'), vues: [...document.querySelectorAll('.lune-card')].map(c => c.dataset.luneEcl) }));
            await lance(); await p.waitForFunction(() => document.querySelectorAll('[data-lune-early] .lune-card').length >= 3 && parseInt(document.querySelector('[data-lune-progress]')?.textContent || '0', 10) >= 8, null, { timeout: 60000 });
            const a = await lit(); assert.ok(!a.fini, 'elles se lisent pendant le calcul');
            await go('personnes'); await lance(); await p.waitForFunction(() => document.querySelector('[data-lune-rows]') || /\d/.test(document.querySelector('[data-lune-progress]')?.textContent || ''), null, { timeout: 60000 });
            const b = await lit(); assert.ok(b.fini || b.pct >= a.pct, `reprise à ${b.pct} % (quittée à ${a.pct} %)`);
            await p.waitForSelector('[data-lune-rows] .lune-card', { timeout: 120000 }); const c = await lit(); assert.equal(new Set(c.vues).size, c.vues.length, 'aucune éclipse en double'); assert.deepEqual(c.vues.slice(0, a.vues.length), a.vues, 'les mêmes, dans le même ordre');
        });
        assert.deepEqual(errors, [], 'aucune erreur dans la page');
    } finally { await browser.close(); await S.stop(); fs.rmSync(dir, { recursive: true, force: true }); }

    /** le serveur de l'app, sur un port libre */
    async function startServer(php, args, env) {
        const net = require('net'), { spawn } = require('child_process');
        const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
        const proc = spawn(php, [...args, '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], { cwd: root, env: { ...env, PHP_CLI_SERVER_WORKERS: '4' }, stdio: 'ignore' }), base = `http://127.0.0.1:${port}/`;
        for (let i = 0; i < 200; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
        return { base, stop: () => new Promise(r => { proc.on('exit', r); proc.kill(); setTimeout(r, 3000); }) };
    }
})().then(() => { if (failed) { console.error(`${failed} échec(s)`); process.exit(1); } console.log('tout est bon'); process.exit(0); }).catch(e => { console.error('✗ ' + String(e && e.stack || e).slice(0, 700)); process.exit(1); });
