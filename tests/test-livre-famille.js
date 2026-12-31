/* 📖 Les livres de famille faits tout seuls (atelier de mise en page) : tout le texte est imprimé, et la relecture n'accuse personne à tort.
 * (Dès qu'un ancêtre avait une photo, sa page ne gardait qu'un paragraphe ; le titre des pages de photos ne se voyait pas ; « Marie (1893) » était lu « marié en 1893 ».)
 * node tests/test-livre-famille.js */
'use strict';
const assert = require('node:assert/strict');
const R = require('./robot-maladroit.js');
let ok = 0, ko = 0;
const t = async (nom, f) => { try { await f(); ok++; console.log('  ✓ ' + nom); } catch (e) { ko++; console.log('  ✗ ' + nom + '\n      ' + String(e.message).split('\n').slice(0, 8).join('\n      ')); } };
// la famille d'exemple de l'app, avec une grand-mère au nom très long et une photo à la très longue légende (inventés)
const SEED = `require_once APP_ROOT . '/lib/exemple.php'; if ((int) $pdo->query('SELECT count(*) FROM persons')->fetchColumn() === 0) { exemple_build($pdo, MEDIA_DIR);
    $pdo->exec("UPDATE persons SET first_name = 'Marie-Antoinette-Joséphine-Adélaïde', last_name = 'Coustillac-Rochebrune de La Vergne' WHERE first_name = 'Marie' AND last_name = 'Coustillac'");
    $pdo->exec("UPDATE media SET title = 'La maison familiale à Aubusson, au bout de la rue des Tanneurs, avec le grand tilleul que l’on voit encore de la route de Felletin, photographiée un matin de septembre par un voisin' WHERE title LIKE 'La maison%'"); }`;

(async () => {
    const B = await R.start({base: 'vide', w: 1440, h: 960, seed: SEED}), p = B.page;
    try {
        await p.evaluate(() => { localStorage.setItem('lcnda-offsite-warned', new Date().toISOString().slice(0, 10));
            /** chaque page dessinée comme à l'impression : les textes qui ne tiennent pas dans leur bloc (rien ne vient de la mesure de l'atelier) */
            window.perdus = doc => { const K = LCNDA_EXT.layoutKit, V = K.resolveDoc(doc), h = document.createElement('div'); h.className = 'essai-livre'; h.style.cssText = 'position:absolute;left:-30000px;top:0'; document.body.append(h); const out = [];
                V.pages.forEach((_, i) => { h.innerHTML = `<style>${K.BASE_CSS}${K.docCss(V, '.essai-livre')}</style>${K.pageHtml(V, i, {print: true, preview: true, keyPrefix: 'e' + i})}`;
                    h.querySelectorAll('.ly-text').forEach(e => { const x = e.querySelector('.ly-txt'), b = e.querySelector('.ly-txtbox'); if (x && b && (x.scrollWidth > b.clientWidth + 2 || x.scrollHeight > b.clientHeight + 2)) out.push(`p. ${i + 1} : ${x.textContent.trim().slice(0, 50)}`); }); }); h.remove(); return out; }; });
        const id = async w => (await B.sql(`SELECT id FROM persons WHERE ${w} LIMIT 1`))[0][0], leon = await id("first_name = 'Léon'"), jean = await id("first_name = 'Jean' AND last_name = 'Lavaudrin'"), francois = await id("first_name = 'François' AND last_name = 'Lavaudrin'");
        const livre = async taille => {
            await p.evaluate(() => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); return LCNDA_EXT.openLayoutStudio(); }); await p.locator('dialog[open] [data-new="family"]').first().click();
            const d = p.locator('dialog[open]', {hasText: 'Un livre d’après la famille'}).last(); await d.locator('select[name="size"]').selectOption(taille);
            await d.locator('button', {hasText: 'Créer le livre'}).click(); await p.waitForFunction(() => LCNDA_EXT.layoutInternals?.doc?.pages.length > 20 && document.querySelector('.ly-editor'), null, {timeout: 60000});
            return p.evaluate(() => { const D = LCNDA_EXT.layoutInternals.doc, dit = g => g.items.filter(x => x.type === 'text').map(x => x.html.replace(/<[^>]+>/g, ' ')).join(' ').replace(/\s+/g, ' '); return {pages: D.pages.map(dit), perdus: window.perdus(D), w: D.page.w}; });
        };
        for (const [taille, w] of [['A4', 210], ['A5', 148]]) {
            await t(`livre d’après la famille, ${taille} : aucun texte perdu, même un nom ou une légende très longs`, async () => {
                const r = await livre(taille); assert.equal(r.w, w); assert.deepEqual(r.perdus, []);
                const page = r.pages.findIndex(x => /^ ?Léon Lavaudrin 2 février 1890/.test(x)); assert.ok(page > 0);
                // toute sa vie se suit : sa page d'abord, la suite seulement si elle est pleine
                if (taille === 'A4') for (const mot of ['Famille', 'Repères', '18 novembre 1957 Décès', 'Notes', 'atelier de son père']) assert.ok(r.pages[page].includes(mot), `« ${mot} » n’est pas sur sa page`);
                else assert.ok(r.pages[page].length > 500, `sa page n’a que ${r.pages[page].length} lettres`);
            });
        }
        await t('le contrôle avant impression du livre tout neuf : zéro erreur, aucune personne prise pour un lieu', async () => {
            await p.waitForFunction(() => /[a-zé0]/.test(document.querySelector('[data-ly-light] span')?.textContent || '')); assert.equal((await p.textContent('[data-ly-light] span')).trim(), 'Aucune erreur');
            await p.click('[data-ly-light]'); await p.waitForFunction(() => [...document.querySelectorAll('dialog[open]')].some(d => /avertissement|remarque/.test(d.textContent) && /Pour l’imprimeur/.test(d.textContent)));
            const l = await p.evaluate(() => [...document.querySelectorAll('dialog[open]')].at(-1).innerText.split('\n').filter(x => /🔎|📍|🎂|🔢|✍️/.test(x))); assert.deepEqual(l, []);
        });
        await t('les cinq livres prêts à l’emploi, en A4, A5 et carré : aucun texte perdu', async () => {
            const r = await p.evaluate(async ([leon, fr]) => { const T = LCNDA_EXT.layoutTemplates, out = []; for (const [kind] of T.list) for (const [w, h] of [[210, 297], [148, 210], [210, 210]]) { const doc = await T.build(kind, {root: kind === 'cousinade' || kind === 'chronicle' ? fr : leon, th: LCNDA_EXT.layoutKit.THEMES[0], pageOpts: {w, h}, gens: 4, photosOf: 'family'}); window.perdus(doc).forEach(x => out.push(`${kind} ${w}×${h} ${x}`)); } return out; }, [leon, francois]);
            assert.deepEqual(r, []);
        });
        const lit = texte => p.evaluate(x => LCNDA_EXT.factCheck([{page: 1, id: 'a', text: x}]).then(r => r.map(y => `${y.lvl} ${y.text}`)), texte);
        await t('relecture : « fils d’Antoine et de Françoise… Il est baptisé » parle de l’enfant, pas de sa mère', async () => {
            assert.deepEqual(await lit('Léon Lavaudrin naît le 2 février 1890 à Aubusson, fils d’Antoine Lavaudrin, tapissier, et de Françoise Merlandou, ménagère. Il est baptisé le 3 février 1890 à Aubusson.'), []);
            assert.deepEqual(await lit('Antoine Lavaudrin naît le 14 janvier 1858 à Aubusson, fils de François Lavaudrin, tisserand. Il est baptisé le 15 janvier 1858 à Aubusson.'), []);
        });
        await t('relecture : une vraie faute se voit toujours, et sur la bonne personne', async () => {
            const a = await lit('Léon Lavaudrin naît le 2 février 1890 à Aubusson, fils d’Antoine Lavaudrin et de Françoise Merlandou. Il est baptisé le 13 février 1890 à Aubusson.'); assert.equal(a.length, 1); assert.match(a[0], /^err .*Léon Lavaudrin.*13 février 1890/);
            const b = await lit('François Lavaudrin est baptisé le 17 avril 1830 à Aubusson.'); assert.equal(b.length, 1); assert.match(b[0], /^err .*François Lavaudrin/);
        });
        await t('relecture : le prénom « Marie (1893) » n’est pas un mariage ; « mariée en 1893 » en est un', async () => {
            assert.deepEqual(await lit('Catherine Fargevieille a 3 enfants : Jean (1890), Marie (1893) et Marie-Louise (1897).'), []);
            const a = await lit('Catherine Fargevieille, mariée en 1893 à Felletin.'); assert.equal(a.length, 1); assert.match(a[0], /1893/);
        });
        await t('biographie : « au recensement de 1926 » quand il n’y en a qu’un', async () => {
            const d = await p.evaluate(i => LCNDA_APP.api('layout_family_data', {scope: 'ancestors', root_id: String(i), generations: '1', order: 'book', photo_count: '0', event_count: '5', sections: 'people', parts: 'bio'}), leon); const bio = d.persons[0].bio;
            assert.match(bio, /au recensement de 1926/); assert.doesNotMatch(bio, /aux recensements/);
        });
        await t('Livre de famille : « Décédé » pour un homme, « Décédée » pour une femme, et chaque partie sur une nouvelle page', async () => {
            const r = await p.evaluate(async i => { const h = await (await fetch('api.php?' + new URLSearchParams({action: 'export_family_book', scope: 'ancestors', root_id: i, generations: '2', sections: 'tree,people,chronology', parts: 'bio', format: 'html'}))).text();
                const f = document.createElement('iframe'); f.style.cssText = 'position:absolute;left:-9999px;width:900px;height:900px'; document.body.append(f); f.contentDocument.write(h); f.contentDocument.close(); const D = f.contentDocument;
                const o = {fiches: [...D.querySelectorAll('article.sheet')].map(a => `${a.querySelector('h2').textContent} : ${a.querySelector('.chips span').textContent}`), sauts: [...D.querySelectorAll('.sheet')].map(e => f.contentWindow.getComputedStyle(e).breakBefore)}; f.remove(); return o; }, String(jean));
            assert.deepEqual(r.fiches, ['Jean Lavaudrin : Décédé', 'Paul Lavaudrin : Décédé', 'Yvonne Le Guennoc : Décédée']); assert.deepEqual(r.sauts, ['auto', 'page', 'page', 'page', 'page']);
        });
        const err = B.take().filter(x => !/agent-proxy|openstreetmap|wikimedia/.test(String(x))); await t('aucune erreur dans la page', async () => assert.deepEqual(err, []));
    } finally { await B.stop(); }
    console.log(ko ? `${ok} ✓ · ${ko} ✗` : `${ok} ✓ — tout est bon`); process.exit(ko ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
