/* Les 9 dessins des « Archives qui parlent » (diagrammes ar…) se remplissent aussi depuis l'arbre ou la base : « 📊 Partir des données ».
 * Chaque choix est essayé pour de vrai sur une famille inventée : des lignes, un dessin sans trou, jamais un vivant nommé, jamais une fiche confidentielle.
 *   node tests/test-archives-dessins-donnees.js            (PHOTOS=<dossier> garde une image de chaque dessin) */
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path');
const R = require('./robot-maladroit.js');
let rate = 0;
const t = async (nom, f) => { try { await f(); console.log('✓', nom); } catch (e) { rate++; console.error('✗', nom, '\n ', (e && e.stack) || e); } };
(async () => {
    const B = await R.start({base: 'famille', w: 1440, h: 950}), p = B.page;
    try {
        await B.go('#personnes'); await B.quiet(400, 10000);
        const secrets = (await B.sql("SELECT trim(coalesce(first_name,'')) || ' ' || upper(coalesce(last_name,'')) FROM persons WHERE living_status = 'living' OR is_private = 1")).map(r => String(r[0]).trim()).filter(n => n.length > 5);
        const connus = new Set((await B.sql("SELECT trim(coalesce(first_name,'')) || ' ' || upper(coalesce(last_name,'')) FROM persons WHERE living_status <> 'living' AND coalesce(is_private,0) = 0")).map(r => String(r[0]).trim()));
        const cachés = secrets.filter(n => !connus.has(n)); // un homonyme décédé peut porter le même nom
        assert.ok(cachés.length >= 3, `des vivants ou des fiches confidentielles dans la famille d’essai (${cachés.length})`);
        const sortes = ['arfrise', 'ararbre', 'arechelle', 'arcotes', 'arplan', 'arbarres', 'archemin', 'arlibre', 'arcourbe'];
        for (const k of sortes) await t(`${k} : chaque choix de « Partir des données » remplit le dessin`, async () => {
            const r = await p.evaluate(async k => {
                const E = window.LCNDA_EXT, K = E.diagramRender.KINDS[k], out = [];
                for (const [cle, nom] of K.app.sources) { if (cle === 'ex') continue; const x = {cle, nom};
                    try { const s = await K.app.fill({...K.sample(), kind: k}, cle), d = [1100, 390].map(w => K.render(s, w, 14)); Object.assign(x, {lignes: s.rows.length, titre: s.o.title, svg: d.map(y => y.svg).join(''), hauts: d.map(y => Math.round(y.h)), texte: JSON.stringify(s)}); } catch (e) { x.non = e.message; } out.push(x); }
                return out; }, k);
            assert.ok(r.length >= 2, `${r.length} choix`); const bons = r.filter(x => !x.non); assert.ok(bons.length >= 2, `au moins deux choix donnent un dessin : ${JSON.stringify(r.map(x => [x.cle, x.non || x.lignes]))}`);
            for (const x of r) if (x.non) assert.match(x.non, /^(Rien à dessiner pour ce choix\.|Choisis d’abord une personne)/, `${x.cle} : ${x.non}`);
            for (const x of bons) { assert.ok(x.lignes > 0 && x.titre, `${x.cle} : ${x.lignes} ligne(s), « ${x.titre} »`); assert.doesNotMatch(x.svg, /NaN|undefined|Infinity|null/, x.cle); assert.ok(x.svg.length > 300 && x.hauts.every(h => h > 20 && h < 6000), `${x.cle} : ${x.hauts}`);
                for (const n of cachés) assert.ok(!x.texte.toLowerCase().includes(n.toLowerCase()), `${x.cle} : une personne vivante ou confidentielle est nommée`); }
        });
        await t('naissances par décennie : une décennie sans naissance compte pour 0', async () => {
            const l = await p.evaluate(async () => { const K = window.LCNDA_EXT.diagramRender.KINDS.arcourbe; return (await K.app.fill({...K.sample(), kind: 'arcourbe'}, 'births_decade')).rows; });
            assert.ok(l.length > 3 && l.every((r, i) => !i || r.y - l[i - 1].y === 10), JSON.stringify(l)); assert.ok(l.some(r => r.v === 0), 'un zéro au moins');
        });
        await t('dans la fenêtre : un choix, un clic, le dessin change et reste modifiable', async () => {
            await p.evaluate(() => window.LCNDA_EXT.openDiagramEditor(null, {kind: 'ararbre', onClose() {}})); await p.waitForSelector('dialog[open] [data-dg-tab="app"]'); await p.click('dialog[open] [data-dg-tab="app"]');
            const choix = await p.$$eval('dialog[open] [data-dg-kapp] option', a => a.map(o => o.textContent.trim())); assert.ok(choix.length >= 4 && choix.some(c => /Côté du père/.test(c)), choix.join(' | '));
            const avant = await p.$eval('dialog[open] [data-dg-preview]', e => e.textContent); await p.click('dialog[open] [data-dg-kappgo]'); await p.waitForFunction(a => document.querySelector('dialog[open] [data-dg-preview]')?.textContent !== a && document.querySelector('dialog[open] [data-dg-tab="data"].is-active'), avant);
            assert.match(await p.$eval('dialog[open] [data-dg-preview]', e => e.textContent), /\d{4} – /, 'les années des personnes');
        });
        if (process.env.PHOTOS) for (const k of sortes) for (const w of [1100, 390]) { // une image par dessin, pour les regarder
            const h = await p.evaluate(async ([k, w]) => { const K = window.LCNDA_EXT.diagramRender.KINDS[k], s = await K.app.fill({...K.sample(), kind: k}, K.app.sources[0][0]), d = K.render(s, w, 14); document.querySelectorAll('dialog[open]').forEach(x => x.close()); let b = document.getElementById('zz-photo'); if (!b) { b = document.createElement('div'); b.id = 'zz-photo'; b.style.cssText = 'position:fixed;left:0;top:0;z-index:99999;background:#fff;color:#111'; document.body.append(b); } b.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${Math.ceil(d.h)}">${d.svg}</svg>`; return d.h; }, [k, w]);
            await p.setViewportSize({width: Math.max(w, 400), height: Math.min(2400, Math.ceil(h) + 10)}); await (await p.$('#zz-photo')).screenshot({path: path.join(process.env.PHOTOS, `${k}-${w}.png`)});
        }
        const err = (B.take() || []).filter(e => !/tile|openstreetmap|Failed to load resource/i.test(String(e?.text || e))); await t('aucune erreur dans la page', async () => assert.deepEqual(err, []));
    } finally { await B.stop(); }
    console.log(rate ? `${rate} essai(s) raté(s)` : 'tout est bon'); process.exit(rate ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
