#!/usr/bin/env node
/* ▪ Style net : dans le thème par défaut (aucun choix de l'utilisateur), les cadres ont le style de l'app — traits nets
 * (2px solid var(--ink), var(--line)), coins carrés, ombre bleue décalée sans flou (var(--shadow-small), var(--shadow)).
 * Sur chaque écran et chaque fenêtre de la liste, getComputedStyle sur les éléments visibles :
 *  - coins : border-radius > 5 px sur un cadre de plus de 40 × 24 px ;
 *  - trait gris : une bordure grise de 1 px (#d9dde3, #ddd, var(--line-color)…) sur au moins 3 côtés d'un cadre (en clair :
 *    en sombre, les traits de l'app sont eux-mêmes gris) ;
 *  - ombre floue : un box-shadow avec du flou (0 2px 8px rgba…).
 * Les vraies exceptions (avatars ronds, interrupteurs, pastilles et badges ronds, barres de progression, vignettes,
 * images, curseurs, cartes géographiques, aperçus « papier ») : WHITE, liste commentée plus bas. Un écart qui n'y est
 * pas fait échouer l'essai, avec l'écran, l'élément et la règle CSS qui le donne.
 * Les choix de style restent les leurs : 🎨 Designs au choix (A1 « doux », coins 10 px) arrondit la fiche, la colonne de
 * gauche à 12 px arrondit ses cartes, et le tableau de bord reste carré.
 *   node tests/test-style-net.js            (NET_ONLY=dashboard,succ-dossier pour quelques écrans ; NET_REPORT=fichier ;
 *                                            NET_SHOTS=dossier pour une capture de chaque écran)
 * Familles fictives MAZAUD, LACOMBE, DURAND (la base de test-rien-de-colle.js). */
'use strict';
const assert = require('assert');
const fs = require('fs');
const {start, settle, newPage, closeDialogs} = require('./test-rien-de-colle.js');

/* ═════════ Les exceptions voulues ═════════
 * [motif sur « élément | règle CSS », pourquoi]. Le motif est cherché dans « balise.classes | fichier :: sélecteur ». */
const WHITE = [
    [/avatar|portrait|\blc-av\b|-av\b|photo-round/i, 'avatars et portraits ronds'],
    [/toggle|switch|\bknob\b/i, 'interrupteurs (.ui-toggle)'],
    [/badge|\bpill\b|-count\b|\bcount\b|-num\b/i, 'pastilles et badges ronds voulus (compteurs)'],
    [/progress|meter|-bar\b|gauge|jauge/i, 'barres de progression et jauges'],
    [/(^|[ .-])dot\b|-dot\b|swatch|color|couleur|nuance/i, 'points et carrés de couleur'],
    [/thumb|vignette|preview|-pv\b|apercu|sheet|slide|paper-|cover|poster|-img\b|image|photo|media-item|lightbox/i, 'vignettes, images et aperçus « papier » (ce qu’on va imprimer ou montrer)'],
    [/range|slider|cursor|handle|resize/i, 'curseurs et poignées'],
    [/leaflet|maplibre|-map-|map-tile|\bmap\b|globe|ciel|horloge|clock|dial|\bhz-/i, 'cartes géographiques, ciel, horloges (dessins)'],
    [/chart|graph-node|\bpie\b|donut|\bring\b|-ring\b|circle|ronde/i, 'cercles des graphiques'],
    [/h-trw-gz/i, 'gazette des 💎 Trésors : liseré beige de vieux journal, voulu'],
    [/ui-toast|toast/i, 'petit message qui disparaît tout seul'],
];
const whyWhite = f => { const k = `${f.el} | ${f.rule}`; const w = WHITE.find(([re]) => re.test(k)); return w ? w[1] : null; };

/* ═════════ Le détecteur (dans la page) ═════════ */
function detectNet(opts) {
    const roots = [...document.querySelectorAll(opts.root)];
    const describe = el => { const c = typeof el.className === 'string' ? el.className.trim().split(/\s+/).filter(Boolean).slice(0, 3).join('.') : ''; return el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (c ? '.' + c : ''); };
    // les règles qui donnent coins, bordure ou ombre (pour dire QUELLE règle CSS fait l'écart)
    if (!window.__netRules) {
        const R = [], walk = (rules, file) => { for (const r of rules) { if (r.cssRules && !r.selectorText) { if (!r.media || matchMedia(r.media.mediaText).matches) walk(r.cssRules, file); } else if (r.selectorText) R.push([r, file, R.length]); } };
        for (const s of document.styleSheets) { try { walk(s.cssRules, (s.href || 'style dans la page').split('/').pop().split('?')[0]); } catch (_) {} }
        const idx = {};
        for (const x of R) for (const p of ['border-radius', 'border-top-left-radius', 'border', 'border-color', 'border-top', 'border-bottom', 'box-shadow']) if (x[0].style.getPropertyValue(p)) (idx[p] = idx[p] || []).push(x);
        window.__netRules = idx; window.__netCache = new Map();
    }
    const ruleFor = (el, props) => {
        const key = describe(el) + '|' + (el.parentElement ? describe(el.parentElement) : '') + '|' + props[0];
        if (window.__netCache.has(key)) return window.__netCache.get(key);
        const cand = [].concat(...props.map(p => window.__netRules[p] || [])).sort((a, b) => a[2] - b[2]);
        let res = 'style=' + (el.getAttribute('style') || '').slice(0, 60);
        for (let i = cand.length - 1; i >= 0; i--) { let m = false; try { m = el.matches(cand[i][0].selectorText); } catch (_) {} if (m) { res = cand[i][1] + ' :: ' + cand[i][0].selectorText.slice(0, 140); break; } }
        window.__netCache.set(key, res); return res;
    };
    // gris : une couleur neutre claire, ni l'encre de l'app (var(--ink)) ni du blanc
    const rgbOf = c => (String(c).match(/[\d.]+/g) || []).map(Number);
    const probe = document.createElement('i'); probe.style.color = 'var(--ink)'; document.body.append(probe); const ink = rgbOf(getComputedStyle(probe).color); probe.remove();
    const darkTheme = (ink[0] + ink[1] + ink[2]) / 3 > 128;
    const grey = c => { const m = rgbOf(c); if (m.length < 3 || (m.length > 3 && m[3] < .3)) return false; const [r, g, b] = m;
        if (Math.max(...[r, g, b].map((v, i) => Math.abs(v - ink[i]))) <= 40) return false; // le trait de l'app
        if (Math.max(r, g, b) - Math.min(r, g, b) > 40) return false; // une couleur (bleu, orange…) : voulue
        return !darkTheme && Math.min(r, g, b) >= 150 && Math.max(r, g, b) < 250; }; // en sombre, les traits de l'app sont gris (#444) : pas de mesure
    const out = [], seen = new Set();
    for (const root of roots) for (const el of [root, ...root.querySelectorAll('*')]) {
        if (/^(IMG|VIDEO|CANVAS|IFRAME|PROGRESS|METER|OPTION|svg|path|g|circle|rect|line|text|polygon|polyline|ellipse|use|image|foreignObject)$/i.test(el.tagName)) continue;
        if (el.closest('svg, .leaflet-container, .maplibregl-map, iframe, [data-style-net-skip], [data-lc-r]')) continue; // [data-lc-r] : un choix de l'utilisateur
        const r = el.getBoundingClientRect(); if (r.width <= 40 || r.height <= 24) continue;
        if (el.checkVisibility && !el.checkVisibility({checkOpacity: true, checkVisibilityCSS: true})) continue;
        if (el.matches('input[type=range], input[type=checkbox], input[type=radio], [role=switch], [role=progressbar], .ui-toggle')) continue;
        const s = getComputedStyle(el), size = `${Math.round(r.width)}×${Math.round(r.height)}`, add = o => { const k = o.t + '|' + o.el + '|' + o.rule; if (!seen.has(k)) { seen.add(k); out.push(o); } };
        const rad = Math.max(...['TopLeft', 'TopRight', 'BottomLeft', 'BottomRight'].map(k => parseFloat(s[`border${k}Radius`]) || 0));
        if (rad > 5) add({t: rad >= Math.min(r.width, r.height) / 2 - 1 ? 'pilule' : 'coins', v: `${Math.round(rad)} px`, el: describe(el), size, rule: ruleFor(el, ['border-radius', 'border-top-left-radius'])});
        const sides = ['Top', 'Right', 'Bottom', 'Left'].filter(k => { const w = parseFloat(s[`border${k}Width`]); return w > .4 && w < 1.6 && s[`border${k}Style`] === 'solid' && grey(s[`border${k}Color`]); });
        if (sides.length >= 3) add({t: 'trait gris', v: s.borderTopColor, el: describe(el), size, rule: ruleFor(el, ['border', 'border-color', 'border-top', 'border-bottom'])});
        if (s.boxShadow && s.boxShadow !== 'none' && s.boxShadow.split(/,(?![^()]*\))/).some(p => { if (/inset/.test(p)) return false; const L = (p.replace(/rgba?\([^)]*\)/g, '').match(/-?[\d.]+px/g) || []).map(parseFloat); return (L[2] || 0) > .5; }))
            add({t: 'ombre floue', v: s.boxShadow.slice(0, 50), el: describe(el), size, rule: ruleFor(el, ['box-shadow'])});
    }
    return out;
}

const fmt = (screen, f) => `[${screen}] ${f.t} ${f.v} — ${f.el} (${f.size}) ← ${f.rule}`;

if (require.main === module) (async () => {
    let fails = 0;
    const report = [];
    const closed = e => /has been closed|Target closed|browser has disconnected|ERR_CONNECTION_REFUSED|ECONNREFUSED|Failed to fetch|Timeout 60000ms|crashed/i.test(String(e && e.message || e));
    let onClosed = async () => {};
    const t = async (name, fn) => { for (let k = 0; k < 4; k++) { try { await fn(); console.log('✓ ' + name); return; } catch (e) { if (k < 3 && closed(e)) { try { await onClosed(); continue; } catch (e2) { e = e2; } } fails++; console.log('✗ ' + name + '\n  ' + String(e && e.message || e).split('\n').slice(0, 60).join('\n  ')); return; } } };
    const S = await start(); const {base, stop, ID} = S; let browser = S.browser;
    const PW = (() => { try { return require('playwright'); } catch (_) { return require('/opt/node22/lib/node_modules/playwright'); } })();
    const fresh = async opts => { for (let k = 0; ; k++) { try { await S.revive(); if (!browser.isConnected()) browser = await PW.chromium.launch(); return await newPage(browser, base, opts); } catch (e) { if (k >= 4) throw e; await new Promise(r => setTimeout(r, 1500)); await browser.close().catch(() => {}); browser = await PW.chromium.launch(); await S.revive(true); } } };
    const only = process.env.NET_ONLY ? process.env.NET_ONLY.split(',') : null;
    const check = async (p, screen, root) => {
        if (process.env.NET_SHOTS) await p.screenshot({path: `${process.env.NET_SHOTS}/${screen.replace(/[^\w-]+/g, '-')}.png`}).catch(() => {});
        const found = await p.evaluate(detectNet, {root});
        const bad = found.filter(f => !whyWhite(f)).map(f => fmt(screen, f));
        report.push(...bad);
        assert.deepStrictEqual(bad, []);
    };
    try {
        await t('le détecteur voit des coins arrondis, un trait gris de 1 px et une ombre floue (témoin), et laisse un interrupteur', async () => {
            const p = await fresh({});
            const found = await p.evaluate(src => {
                const d = document.createElement('div'); d.id = 'net-temoin';
                d.innerHTML = '<div style="width:200px;height:60px;border-radius:10px;border:2px solid #000">a</div><button type="button" style="width:120px;height:30px;border:1px solid #d9dde3;border-radius:0">b</button><div style="width:200px;height:60px;box-shadow:0 2px 8px rgba(0,0,0,.2)">c</div><label class="ui-toggle" style="display:block;width:60px;height:30px;border-radius:15px;border:1px solid #ddd">d</label><div class="card" style="width:200px;height:60px">e</div>';
                document.body.append(d); const r = (0, eval)('(' + src + ')')({root: '#net-temoin'}); d.remove(); return r;
            }, detectNet.toString());
            assert.deepStrictEqual(found.map(f => f.t).sort(), ['coins', 'ombre floue', 'trait gris'], JSON.stringify(found));
            assert.ok(!found.some(f => /ui-toggle|card/.test(f.el)), 'interrupteur et carte de l’app : pas d’écart');
            await p.context().close();
        });

        for (const dark of [false, true]) {
            const tag = dark ? 'sombre' : 'clair';
            let p = null; // ouverte au premier essai (un navigateur qui se ferme : on en rouvre un)
            onClosed = async () => { await p?.context().close().catch(() => {}); p = await fresh({width: 1440, dark}); };
            const open = async fn => { if (!p || p.isClosed()) p = await fresh({width: 1440, dark}); await p.keyboard.press('Escape').catch(() => {}); await closeDialogs(p); await p.evaluate(fn, ID); await settle(p); };
            // les grands écrans (en sombre : quelques-uns, le reste est le même dessin)
            const mods = dark ? ['dashboard', 'graphiques', 'listes', 'maintenance'] : ['dashboard', 'personnes', 'animaux', 'suivi', 'documents', 'catalogue', 'successoral', 'graphiques', 'diagrammes', 'carte', 'listes', 'donnees', 'chronologie', 'recherche', 'enquetes', 'fiches', 'paniers', 'adn', 'comparaison', 'tresors', 'maintenance'];
            for (const m of mods) {
                if (only && !only.includes(m)) continue;
                await t(`écran ${m} (${tag}) : coins carrés, traits nets, ombres sans flou`, async () => {
                    await open(new Function('I', `return window.LCNDA_APP.setModule(${JSON.stringify(m)})`));
                    await check(p, `${m} ${tag}`, '#workspace');
                });
            }
            const screens = [
                ['fiche', 'la fiche d’une personne', I => window.LCNDA_APP.openPersonById(I.jean), '#workspace, #sidebar'],
                ['succ-liste', '⚖️ les dossiers de succession', () => window.LCNDA_EXT.successoral.openCase(0), '#workspace'],
                ['succ-dossier', '⚖️ un dossier de succession (Le défunt, Le mandat, Étude de notaire, Échéances)', async I => {
                    const A = window.LCNDA_APP;
                    if (!window.__netSucc) { const had = await A.api('successoral', {op: 'by_person', person_id: I.louis}).catch(() => null); window.__netSucc = had?.id || had?.result?.id || 0; }
                    if (!window.__netSucc) { const r = await A.api('successoral_write', {}, {method: 'POST', body: {op: 'save', id: 0, deceased_id: I.louis, number: 'D-1', notary_text: 'Me Dupont'}}); window.__netSucc = (r.result || r).id; }
                    window.LCNDA_EXT.successoral.openCase(window.__netSucc);
                }, '#workspace'],
            ];
            for (const [k, name, fn, root] of screens) {
                if (only && !only.includes(k)) continue;
                await t(`${name} (${tag}) : au style de l’app`, async () => { await open(fn); await check(p, `${k} ${tag}`, root); });
            }
            // des fenêtres
            const dlgs = [
                ['organiser', '🗂 Organiser les onglets', () => window.LCNDA_UI.tabsOrganizer.open({title: '🗂 Organiser les onglets', groups: [{id: 'g', hint: 'Glisse une ligne.', withDef: true, items: () => [['a', 'Dossier'], ['b', 'Héritiers'], ['c', 'Pièces']], get: () => ({order: [], hidden: ['c'], def: 'a'}), set: () => {}}]})],
                ['diag-reglages', '⚙️ Réglages de l’onglet Diagrammes', () => window.LCNDA_EXT.diagrammesOnglet.openSettings()],
                ['fiche-familiale', '📋 Fiche familiale', I => window.LCNDA_APP.openFamilySheetDialog(I.pierre)],
            ];
            for (const [k, name, fn] of dlgs) {
                if (only && !only.includes(k)) continue;
                await t(`fenêtre ${name} (${tag}) : au style de l’app`, async () => { await open(fn); await p.waitForSelector('dialog[open]', {state: 'attached', timeout: 30000}); await settle(p); await check(p, `${k} ${tag}`, 'dialog[open]'); });
            }
            // le panneau ⚙ Onglets de la galerie des diagrammes (celui qui avait des lignes arrondies et grises)
            if (!only || only.includes('dgs')) await t(`galerie des diagrammes → ⚙ Onglets (${tag}) : lignes à bords nets`, async () => {
                for (const m of ['diagrammes', 'graphiques']) {
                    await open(new Function('I', `return window.LCNDA_APP.setModule(${JSON.stringify(m)})`));
                    const b = await p.$('#workspace [data-dgs-cfg]'); if (!b) continue;
                    await b.click(); await p.waitForSelector('#workspace .dgs-panel', {timeout: 10000});
                    const st = await p.evaluate(() => { const r = document.querySelector('.dgs-prow'), s = r && getComputedStyle(r); return s && [s.borderTopLeftRadius, s.borderTopWidth, s.boxShadow]; });
                    if (st) { assert.equal(st[0], '0px', 'coins carrés'); assert.equal(st[1], '2px', 'trait de 2 px'); assert.match(st[2], /4px 4px 0px/, 'ombre bleue décalée'); }
                    await check(p, `dgs ${tag}`, '#workspace .dgs');
                    return;
                }
            });
            await p?.context().close().catch(() => {});
        }

        // les choix de style restent les leurs
        if (!only || only.includes('choix')) await t('🎨 Designs au choix « doux » (coins 10 px) : la fiche reste arrondie ; colonne à 12 px : ses cartes aussi (8 px au plus, designs.css) ; le tableau de bord reste carré', async () => {
            const p = await fresh({width: 1440});
            await p.evaluate(() => { localStorage.setItem('genealogie-designs', JSON.stringify({ver: 2, a1: {v: 'doux'}})); window.LCNDA_DESIGNS.apply(); });
            await p.evaluate(async I => { const A = window.LCNDA_APP; A.state.currentPersonId = I.jean; await A.setModule('personnes'); }, ID); await settle(p);
            await p.waitForFunction(() => document.querySelector('#workspace .person-page')?.getAttribute('data-lc-style') === 'doux', null, {timeout: 60000});
            assert.equal(await p.evaluate(() => document.querySelector('#workspace .person-page').getAttribute('data-lc-r')), '1', 'la fiche porte le choix « coins arrondis »');
            const fiche = await p.evaluate(() => [...document.querySelectorAll('#workspace .person-page :is(.person-hero, .card)')].filter(e => e.getBoundingClientRect().width > 0).map(e => getComputedStyle(e).borderTopLeftRadius));
            assert.ok(fiche.length && fiche.every(r => r === '10px'), 'fiche : ' + fiche.join(', '));
            await p.evaluate(() => { localStorage.setItem('genealogie-left-column', JSON.stringify({mode: 'avant', r: 12, sh: 'aucune', bw: 1})); window.LCNDA_COLUMN.apply(); });
            await p.evaluate(() => window.LCNDA_APP.setModule('listes')); await settle(p);
            await p.waitForFunction(() => document.getElementById('sidebar')?.getAttribute('data-lc-r') === '1', null, {timeout: 60000});
            const side = await p.evaluate(() => [...document.querySelectorAll('#sidebar :is(.side-menu-item, .person-list-item, .saved-item)')].filter(e => e.getBoundingClientRect().width > 0).slice(0, 5).map(e => getComputedStyle(e).borderTopLeftRadius));
            assert.ok(side.length && side.every(r => parseFloat(r) >= 8), 'colonne : ' + side.join(', ')); // designs.css : min(var(--lc-r), 8px) pour les cartes de la colonne
            await p.evaluate(() => window.LCNDA_APP.setModule('dashboard')); await settle(p);
            const dash = await p.evaluate(() => [...document.querySelectorAll('#workspace .dashboard-page .card')].slice(0, 5).map(e => getComputedStyle(e).borderTopLeftRadius));
            assert.ok(dash.length && dash.every(r => r === '0px'), 'tableau de bord : ' + dash.join(', '));
            await p.context().close();
        });
    } finally {
        if (process.env.NET_REPORT) fs.writeFileSync(process.env.NET_REPORT, report.join('\n') + '\n');
        if (browser !== S.browser) await browser.close().catch(() => {});
        await stop();
    }
    console.log(fails ? `\n${fails} échec(s)` : '\nTout est bon.');
    process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

module.exports = {detectNet, WHITE};
