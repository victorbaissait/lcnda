#!/usr/bin/env node
/* 🔠 Les fenêtres avec un texte agrandi (Réglages → Thème et couleurs → Taille du texte). Dans une fenêtre de 1 280 px et un texte à 150 %, un mot ne sort plus de sa case
 * (faire-part, nouvelle fiche, galeries d'images) et un champ ne dépasse plus de sa colonne (suivi des animaux, fête de famille, compte à rebours du bureau) ;
 * à la taille normale, rien n'a bougé. Les dates des sources sont en toutes lettres. Dans une petite fenêtre (1 000 px), les grands éditeurs gardent leur mise en page.
 *   node tests/test-fenetres-grand-texte.js */
'use strict';
const assert = require('assert'), R = require('./robot-maladroit.js');
let rates = 0;
const t = async (nom, f) => { try { await f(); console.log('✓ ' + nom); } catch (e) { rates++; console.log(`✗ ${nom}\n  ${String(e?.message || e).slice(0, 500)}`); } };
/* Les textes et les champs qui dépassent de leur case ou de la fenêtre, et le glissement de côté. */
const mesure = () => {
    const d = [...document.querySelectorAll('dialog[open]')].at(-1), corps = d.querySelector('.h-dialog-body, .modal-body') || d, sorties = [];
    const vus = e => e.checkVisibility() && e.getBoundingClientRect().width > 2;
    for (const e of corps.querySelectorAll('*')) {
        if (!vus(e) || e.closest('svg, .ui-toast, [aria-hidden="true"]')) continue;
        const champ = /^(INPUT|SELECT|TEXTAREA|BUTTON)$/.test(e.tagName), direct = [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim().length > 1); if (!champ && !direct) continue;
        let r = e.getBoundingClientRect(); if (direct && !champ) { const g = document.createRange(); g.selectNodeContents(e); r = g.getBoundingClientRect(); }
        const boite = e.parentElement.closest('.h-fp-kind, .h-fi-tpl, .epg-tile, .sa3-form > label, .vf-2 > label, .dw-kind') || corps, b = boite.getBoundingClientRect(), dep = Math.round(Math.max(r.right - b.right, b.left - r.left));
        if (dep > 2) sorties.push(`${e.tagName.toLowerCase()} « ${(e.textContent || e.name || '').trim().slice(0, 30)} » +${dep}px`);
    }
    return {titre: d.querySelector('h1, h2, h3')?.textContent.trim() || '', glisse: corps.scrollWidth - corps.clientWidth, sorties: [...new Set(sorties)].slice(0, 5), texte: corps.textContent};
};
(async () => {
    const B = await R.start({base: 'famille', w: 1280, h: 900}), p = B.page;
    const ferme = () => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
    const ouvre = async f => { await ferme(); await f(); await p.waitForFunction(() => document.querySelector('dialog[open] h2, dialog[open] h3')); await B.quiet(250, 4000); return p.evaluate(mesure); };
    const appel = (chemin, ...a) => () => p.evaluate(async ([c, a]) => { const x = c.split('.'), f = x.pop(), o = x.reduce((y, k) => y?.[k], window.LCNDA_EXT); if (typeof o?.[f] !== 'function') throw new Error('absent : ' + c); o[f](...a); }, [chemin, a]);
    const clic = (route, texte) => async () => { await B.go(route); await p.locator('#workspace').getByRole('button', {name: texte}).first().click(); };
    const fenetres = [
        ['📰 Un faire-part, une affiche', appel('openCardMaker')], ['🪟 Widgets sur le bureau', appel('deskWidgets.open')], ['🧻 Changement de litière', appel('suiviPlus3.litterDialog')],
        ['🏅 Résultat de concours', appel('suiviPlus3.contestDialog')], ['Les galeries d’images', appel('enquetePhotoGalleries.open')], ['Nouvelle fiche', clic('#fiches', /Nouvelle fiche/)], ['Nouvelle fête', async () => { await p.evaluate(() => { LCNDA_APP.state.listType = 'vf_fetes'; LCNDA_APP.setModule('listes'); }); await p.locator('#workspace').getByRole('button', {name: /Nouvelle fête/}).first().click(); }],
    ];
    const taille = v => p.evaluate(v => { localStorage.setItem('genealogie-design', JSON.stringify({...LCNDA_APP.readDesignSettings(), fontScale: v})); LCNDA_APP.applyDesign(); }, v);
    try {
        await p.evaluate(() => { localStorage.setItem('lcnda-offsite-warned', new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10)); return Promise.all((window.LCNDA_LAZY?.groups?.() || []).map(g => window.LCNDA_LAZY.load(g))); });
        for (const v of ['1.5', '1']) { await taille(v); for (const [titre, f] of fenetres) await t(`${titre} : rien ne sort (texte à ${Math.round(v * 100)} %)`, async () => {
            const m = await ouvre(f); assert.ok(m.titre.includes(titre.replace(/^\S+ (?=Un f|Wid|Chan|Rés)/u, '')), `la bonne fenêtre (${m.titre})`); assert.deepEqual(m.sorties, []); assert.ok(m.glisse <= 2, `glisse de ${m.glisse} px`);
        }); }
        await t('les dates des sources sont en toutes lettres', async () => {
            const a = await ouvre(appel('plantes.openSearch')), b = await ouvre(appel('communesMonde.catalogDialog'));
            for (const m of [a, b]) { assert.ok(m.texte.length > 200, m.titre); assert.ok(!/\b20\d\d-\d\d-\d\d\b/.test(m.texte), `${m.titre} : ${m.texte.match(/.{30}\b20\d\d-\d\d-\d\d\b/)?.[0]}`); }
        });
        await t('aucune erreur', () => assert.deepEqual(B.take(), []));
    } finally { await B.stop(); }
    /* Une petite fenêtre (1 000 px ; l'app va jusqu'à 900) : les grands éditeurs gardent leur mise en page. */
    const C = await R.start({base: 'famille', w: 1000, h: 900}), q = C.page;
    const cote = async (chemin, sel, ...a) => { await q.evaluate(([c, a]) => { document.querySelectorAll('dialog[open], .cl-tool').forEach(d => d.close ? d.close() : 0); const x = c.split('.'), f = x.pop(), o = x.reduce((y, k) => y?.[k], window.LCNDA_EXT); if (typeof o?.[f] !== 'function') throw new Error('absent : ' + c); o[f](...a); }, [chemin, a]); await q.waitForSelector(sel); await C.quiet(500, 5000); };
    const boite = sel => q.evaluate(sel => { const r = [...document.querySelectorAll(sel)].filter(e => e.checkVisibility()).at(-1)?.getBoundingClientRect(); return r && {g: Math.round(r.left), d: Math.round(r.right), h: Math.round(r.top), b: Math.round(r.bottom), haut: Math.round(r.height), large: Math.round(r.width)}; }, sel);
    try {
        await q.evaluate(() => Promise.all((window.LCNDA_LAZY?.groups?.() || []).map(g => window.LCNDA_LAZY.load(g))));
        await t('1 000 px, 🧰 Petits outils : le champ de recherche a la hauteur d’un champ', async () => { await cote('petitsOutils.open', '.po-body .ui-search'); const c = await boite('.po-body .ui-search'); assert.ok(c.haut >= 28 && c.haut <= 60, `haut de ${c.haut} px`); assert.ok(c.large > 300, `large de ${c.large} px`); });
        await t('1 000 px, 🏠 Maison : le panneau est à droite du plan', async () => { await cote('openHouse', '.h-hs-side', {}); const a = await boite('.h-hs-stage'), b = await boite('.h-hs-side'); assert.ok(b.g >= a.d - 3 && Math.abs(a.h - b.h) < 4 && b.large > 200, JSON.stringify([a, b])); });
        await t('1 000 px, 🎞 Studio d’animation : la bande des scènes se voit', async () => { await cote('openAnimStudio', '.an-scenes', {}); const a = await boite('.an-scenes'); assert.ok(a.haut > 60, `haute de ${a.haut} px`); });
        await t('1 000 px, 📑 Lire une table décennale : les champs restent dans leur colonne', async () => { await cote('openDecennale', '.h-td-s1-prev'); const im = await boite('.h-td-s1-prev'), l = await q.evaluate(() => Math.round(Math.max(...[...document.querySelectorAll('.h-td-s1-form :is(input, select, button, .pk-box, .ui-date-box)')].filter(e => e.checkVisibility()).map(e => e.getBoundingClientRect().right)))); assert.ok(l <= im.g, `les champs vont jusqu’à ${l}, l’image commence à ${im.g}`); });
        await t('1 000 px, 🖌 une carte vierge ne passe pas sur ses réglages', async () => { await cote('carteLibre.open', '.cl-map'); const m = await boite('.cl-map'), st = await boite('.cl-style'); assert.ok(m.b <= st.h + 2, `la carte finit à ${m.b}, le style commence à ${st.h}`); });
        // une case à cocher et son texte sur la même ligne
        const seules = sel => q.evaluate(sel => [...document.querySelectorAll(sel)].filter(i => i.checkVisibility()).flatMap(i => { const r = i.getBoundingClientRect(), l = i.closest('label'), w = document.createTreeWalker(l, NodeFilter.SHOW_TEXT); let n, g; while ((n = w.nextNode())) { if (!n.data.trim()) continue; const x = document.createRange(); x.selectNodeContents(n); g = [...x.getClientRects()].find(y => y.width > 2); if (g) break; } return g && g.top < r.bottom - 3 && g.bottom > r.top + 3 && g.left >= r.right ? [] : [l.textContent.trim().slice(0, 60)]; }), sel);
        await t('🏛 Aménager le musée : « Avec une cave » à côté de sa case, la touche Maj écrite une fois', async () => { await cote('openMuseumEditor', 'dialog[open] [name="cave"]'); assert.deepEqual(await seules('dialog[open] input[type="checkbox"]'), []); const x = await q.evaluate(() => ({cave: getComputedStyle(document.querySelector('.h-mh-chk small')).display, aide: document.querySelector('dialog[open]').innerText})); assert.equal(x.cave, 'block'); assert.ok(!/Maj\s+Maj/.test(x.aide), 'Maj écrit deux fois'); });
        await t('😂 Mèmes : « Majuscules automatiques » à côté de sa case', async () => { await cote('memes.open', 'dialog[open] [name="caps"]'); assert.deepEqual(await seules('dialog[open] input[type="checkbox"]'), []); });
        await t('🔎 Est-ce déjà dans l’app ? : ce qu’on cherche, chaque choix à côté de sa case', async () => { await cote('dejaApp.open', 'dialog[open] [data-deja-find]'); assert.deepEqual(await seules('dialog[open] [data-deja-find]'), []); });
        await t('🗓 Réglages de l’agenda : chaque calendrier à côté de sa case', async () => { await q.evaluate(() => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); return window.LCNDA_APP.setModule('agenda'); }); await C.quiet(500, 5000); await q.evaluate(() => [...document.querySelectorAll('#workspace button')].find(b => /Réglages/.test(b.textContent)).click()); await q.waitForSelector('dialog[open] .h-cal-altpick input'); assert.deepEqual(await seules('dialog[open] input[type="checkbox"]'), []); });
        await t('🗺 Carte des observations en grand : rien ne passe sur le bouton « Fermer »', async () => { await cote('suivi.openBigMap', '.sv-bigmap .sv-map'); const x = await q.evaluate(() => { const f = document.querySelector('.sv-bigmap .modal-actions'), r = f.getBoundingClientRect(), hors = new Set(); for (let i = r.left + 6; i < r.right - 6; i += 8) for (let j = r.top + 4; j < r.bottom - 4; j += 6) { const e = document.elementFromPoint(i, j); if (e && !f.contains(e)) hors.add(e.className?.baseVal ?? e.className ?? e.tagName); } return [...hors]; }); assert.deepEqual(x, []); });
        await t('⚙️ Réglages avancés de « Regarde là » : un interrupteur par ligne, jamais deux collés', async () => { await q.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close())); await C.go('#maintenance/regarde_la'); await q.waitForSelector('[data-rla-s="copy"]', {state: 'attached'}); await C.quiet(500, 5000);
            const x = await q.evaluate(() => { const d = document.querySelector('[data-rla-s="copy"]').closest('details'); d.open = true; const l = [...d.querySelectorAll(':scope .ui-toggle')].filter(e => e.checkVisibility()).map(e => [e.textContent.trim().slice(0, 40), e.getBoundingClientRect()]); return {n: l.length, colles: l.filter(([, r], i) => i && r.top < l[i - 1][1].bottom - 2).map(([n]) => n)}; }); assert.ok(x.n >= 8, `${x.n} interrupteurs`); assert.deepEqual(x.colles, []); });
        await t('1 000 px : aucune erreur', () => assert.deepEqual(C.take(), []));
    } finally { await C.stop(); }
    console.log(rates ? `✗ ${rates} en échec` : 'Tout est bon.'); process.exit(rates ? 1 : 0);
})();
