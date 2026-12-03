#!/usr/bin/env node
/* 📐 Rien de collé (2) : tout l'app, onglet par onglet, et les fenêtres qu'on ouvre depuis chaque onglet (⚙ Réglages de
 * l'onglet, ⚙ Personnaliser, Réordonner…), à 1440 px et 390 px (et en sombre à 390 px).
 *  - un texte, un bouton, un champ ou un interrupteur : au moins 6 px entre lui et le bord intérieur de la fenêtre ou de la
 *    carte qui l'entoure. À la différence de test-rien-de-colle.js, chaque côté est mesuré contre le plus proche ancêtre
 *    qui a CE côté encadré : une rangée qui n'a qu'un trait en bas (« Vue de départ » des ⚙ Réglages de l'onglet
 *    Diagrammes) ne cache plus la fenêtre derrière elle ;
 *  - deux boutons côte à côte (ou l'un sous l'autre) : au moins 4 px entre eux, sauf un groupe voulu d'un seul tenant
 *    (choix segmenté, onglets).
 *   node tests/test-rien-de-colle-2.js            (GLUE_ONLY=diagrammes pour un seul onglet)
 * Familles fictives MAZAUD, LACOMBE, DURAND (la base du premier test). */
'use strict';
const assert = require('assert');
const {start, settle, newPage, closeDialogs} = require('./test-rien-de-colle.js');

/* ═════════ Le détecteur (dans la page) ═════════ */
function detect2(opts) {
    const MIN = opts.min || 6, BTN = opts.btn || 4;
    const scopes = [...document.querySelectorAll(opts.root)].filter(e => e.getBoundingClientRect().width > 0);
    if (!scopes.length) return [];
    const CS = new Map(); const cs = el => { let s = CS.get(el); if (!s) { s = getComputedStyle(el); CS.set(el, s); } return s; };
    const alpha = c => { if (!c || c === 'transparent') return 0; const m = c.match(/^rgba?\(([^)]+)\)/); if (!m) return 1; const p = m[1].split(/[\s,/]+/).filter(Boolean); return p.length > 3 ? parseFloat(p[3]) * (p[3].endsWith('%') ? 0.01 : 1) : 1; };
    const rgb = c => (String(c).match(/[\d.]+/g) || []).slice(0, 3).map(Number);
    const diff = (a, b) => { const x = rgb(a), y = rgb(b); if (x.length < 3 || y.length < 3) return 0; return Math.max(...x.map((v, i) => Math.abs(v - y[i]))); };
    const behind = el => { for (let e = el; e; e = e.parentElement) { const s = cs(e); if (alpha(s.backgroundColor) > 0.5) return s.backgroundColor; if (s.backgroundImage && s.backgroundImage !== 'none') return null; } return 'rgb(255, 255, 255)'; };
    const NOT_FRAME = /^(BUTTON|A|INPUT|SELECT|TEXTAREA|OPTION|LABEL|SUMMARY|svg|SVG|CANVAS|IMG|VIDEO|HTML|BODY|TR|TBODY|THEAD|TFOOT|COLGROUP|UL|OL|LI|SPAN|B|STRONG|EM|I|SMALL|CODE|KBD|MARK|PROGRESS|METER|TD|TH|TABLE|HR|DETAILS)$/;
    const FR = new Map();
    // les côtés encadrés d'un élément : une bordure franche (pas pointillée : une rangée séparée par des points n'est pas un
    // cadre), ou un fond nettement différent de ce qu'il y a derrière
    const frame = el => {
        if (FR.has(el)) return FR.get(el);
        let res = null; const s = cs(el);
        if (!NOT_FRAME.test(el.tagName) && !/^(inline|contents|none|table-row|table-cell)$/.test(s.display) && !el.matches('[role=switch],[role=tab],[role=button],.button,.chip,.badge,.ui-badge,.pk-chip,.segmented,[class*="toggle"],[class*="switch"],[class*="pill"],[class*="tag"],[class*="seg"]')) {
            const r = el.getBoundingClientRect();
            if (r.width >= 120 && r.height >= 28) {
                const sides = {};
                for (const [k, K] of [['l', 'Left'], ['r', 'Right'], ['t', 'Top'], ['b', 'Bottom']]) {
                    const w = parseFloat(s[`border${K}Width`]); const st = s[`border${K}Style`];
                    if (w >= 1 && /solid|double|groove|ridge|inset|outset/.test(st) && alpha(s[`border${K}Color`]) > 0.2) sides[k] = w;
                }
                if (alpha(s.backgroundColor) > 0.5 && el.parentElement) { const b = behind(el.parentElement); if (b && diff(s.backgroundColor, b) >= 12) { for (const k of 'lrtb') if (!sides[k]) sides[k] = 0.001; } }
                if (Object.keys(sides).length) res = {sides, s};
            }
        }
        FR.set(el, res); return res;
    };
    const visible = el => !el.checkVisibility || el.checkVisibility({checkOpacity: true, checkVisibilityCSS: true});
    const describe = el => { if (!el) return ''; const c = typeof el.className === 'string' ? el.className.trim().split(/\s+/).filter(Boolean).slice(0, 3).join('.') : ''; return el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (c ? '.' + c : ''); };
    const pathOf = el => { const p = []; for (let e = el, i = 0; e && e !== document.body && i < 3; e = e.parentElement, i++) p.unshift(describe(e)); return p.join(' > '); };
    const SKIP = '.lfc-attr, .leaflet-container, .maplibregl-map, canvas, svg, .ui-toast, .toast, [data-no-glue-check], .CodeMirror, .tox, iframe, .side-menu, #sidebar, .nav, nav, .ui-menu, [role=menu], table, .modal-head, .modal-actions, .page-actions, .segmented, [role=tablist]';
    const out = [], seen = new Set();
    const add = (key, o) => { if (seen.has(key)) return; seen.add(key); out.push(o); };
    for (const scope of scopes) {
        const items = [];
        const tw = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT, {acceptNode: n => (n.nodeValue.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT)});
        for (let n = tw.nextNode(); n; n = tw.nextNode()) {
            const pe = n.parentElement; if (!pe || pe.closest('button, select, option, textarea, a.button, [role=button], [role=switch], label, script, style, svg, noscript, template, [hidden], .sr-only, .visually-hidden, [aria-hidden="true"]')) continue;
            const rg = document.createRange(); rg.selectNodeContents(n);
            const rs = [...rg.getClientRects()].filter(r => r.width > 0.5 && r.height > 0.5); if (!rs.length) continue;
            items.push({el: pe, r: {left: Math.min(...rs.map(x => x.left)), right: Math.max(...rs.map(x => x.right)), top: Math.min(...rs.map(x => x.top)), bottom: Math.max(...rs.map(x => x.bottom))}, kind: 'texte', label: n.nodeValue.trim().slice(0, 40)});
        }
        const ctrls = [...scope.querySelectorAll('button, a.button, input:not([type=hidden]):not([type=checkbox]):not([type=radio]), select, textarea, [role=switch], label.ui-toggle, label:has(> input[type=checkbox])')];
        for (const el of ctrls) { const r = el.getBoundingClientRect(); if (r.width >= 4 && r.height >= 4) items.push({el, r, kind: /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName) ? 'champ' : el.tagName === 'LABEL' || el.matches('[role=switch]') ? 'interrupteur' : 'bouton', label: (el.textContent || el.value || el.getAttribute('aria-label') || '').trim().slice(0, 40)}); }
        for (const it of items) {
            if (!visible(it.el) || it.el.closest(SKIP) || /^(absolute|fixed|sticky)$/.test(cs(it.el).position) || it.el.tagName === 'LEGEND') continue;
            const bad = [];
            for (const k of 'lrtb') {
                const horiz = /[lr]/.test(k);
                for (let e = it.el.parentElement; e && e !== document.documentElement; e = e.parentElement) {
                    const s = cs(e);
                    // un ancêtre qui défile sur cet axe, ou posé par-dessus : on s'arrête (ce qui passe sous son bord en défilant n'est pas collé)
                    if (horiz ? (/(auto|scroll)/.test(s.overflowX) && e.scrollWidth > e.clientWidth + 1) : (/(auto|scroll)/.test(s.overflowY) && e.scrollHeight > e.clientHeight + 1)) break;
                    if (e.matches(SKIP)) break;
                    const f = frame(e);
                    if (f && f.sides[k]) {
                        const cr = e.getBoundingClientRect();
                        const edge = {l: cr.left + parseFloat(s.borderLeftWidth), r: cr.right - parseFloat(s.borderRightWidth), t: cr.top + parseFloat(s.borderTopWidth), b: cr.bottom - parseFloat(s.borderBottomWidth)}[k];
                        const g = {l: it.r.left - edge, r: edge - it.r.right, t: it.r.top - edge, b: edge - it.r.bottom}[k];
                        if (g < MIN - 0.01 && g >= -2.5) bad.push({side: k, gap: Math.round(g * 10) / 10, box: e});
                        break;
                    }
                    if (e === scope.parentElement) break;
                    if (/^(fixed)$/.test(s.position) && e.tagName !== 'DIALOG') break;
                }
            }
            if (!bad.length) continue;
            // un contrôle qui remplit son cadre d'un bord à l'autre (onglets côte à côte, en-tête cliquable) : voulu
            const sides = new Set(bad.map(b => b.side));
            if (it.kind !== 'texte' && ((sides.has('l') && sides.has('r')) || (sides.has('t') && sides.has('b')))) continue;
            if (it.kind !== 'texte' && bad.every(b => [...b.box.children].every(x => x.matches('button, a, input, label, [role=tab], [role=button]')))) continue;
            const box = bad[0].box;
            add(pathOf(box) + '|' + describe(it.el) + '|' + [...sides].join(''), {type: 'bord', kind: it.kind, label: it.label, item: describe(it.el), box: pathOf(box), bad: bad.map(b => `${b.side} ${b.gap}px`).join(', ')});
        }
        // des boutons voisins : 4 px au moins
        const btns = [...scope.querySelectorAll('button, a.button')].filter(b => visible(b) && !b.closest(SKIP.replace('.modal-actions, .page-actions, ', '')) && b.getBoundingClientRect().width > 4);
        for (const b of btns) {
            const p = b.parentElement; if (!p || p.matches('.segmented, [role=tablist], [role=group], .btn-group, .button-group, .ui-seg') || /seg|tabs?\b|group/.test(typeof p.className === 'string' ? p.className : '')) continue;
            const r = b.getBoundingClientRect();
            for (let n = b.nextElementSibling; n; n = n.nextElementSibling) {
                if (!n.matches('button, a.button') || !visible(n)) continue;
                const q = n.getBoundingClientRect(); if (q.width < 4) continue;
                const sameRow = Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) > 4, sameCol = Math.min(r.right, q.right) - Math.max(r.left, q.left) > 4;
                // des rangées de liste l'une sous l'autre, séparées par un trait (thèmes du récap) : voulu
                if (!sameRow && sameCol && [[b, 'Bottom'], [n, 'Top']].some(([x, K]) => { const st = getComputedStyle(x); return parseFloat(st[`border${K}Width`]) >= 1 && st[`border${K}Style`] !== 'none'; })) break;
                const g = sameRow ? Math.max(q.left - r.right, r.left - q.right) : sameCol ? Math.max(q.top - r.bottom, r.top - q.bottom) : 99;
                if (g < BTN - 0.01 && g > -3) add('btn|' + pathOf(b) + '|' + describe(n), {type: 'boutons', kind: 'boutons', label: `${(b.textContent || b.getAttribute('aria-label') || '').trim().slice(0, 20)} | ${(n.textContent || n.getAttribute('aria-label') || '').trim().slice(0, 20)}`, item: describe(b), box: pathOf(p), bad: `${Math.round(g * 10) / 10}px`});
                break;
            }
        }
    }
    return out;
}

const fmt = f => `${f.type === 'boutons' ? 'boutons collés' : 'collé'} ${f.bad} — ${f.kind} « ${f.label} » (${f.item}) dans ${f.box}`;
const scan2 = (p, root) => p.evaluate(detect2, {root, min: 6, btn: 4});
const nextFrame = p => p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
const closeAll = async p => { await p.keyboard.press('Escape').catch(() => {}); await closeDialogs(p); await p.evaluate(() => document.querySelectorAll('.ui-menu, [role=menu]').forEach(m => m.remove())); };

module.exports = {detect2};

if (require.main === module) (async () => {
    let fails = 0;
    const log = (...l) => { if (process.env.GLUE_REPORT && l.length) require('fs').appendFileSync(process.env.GLUE_REPORT, l.join('\n') + '\n'); };
    // un autre essai peut fermer le navigateur en cours de route : on en relance un et on refait l'essai une fois
    const closed = e => /has been closed|Target closed|browser has disconnected|ERR_CONNECTION_REFUSED|ECONNREFUSED|Failed to fetch|Timeout 60000ms/i.test(String(e && e.message || e));
    let onClosed = async () => {};
    const t = async (name, fn) => { for (let k = 0; k < 4; k++) { try { await fn(); console.log('✓ ' + name); return; } catch (e) { if (k < 3 && closed(e)) { try { await onClosed(); continue; } catch (e2) { e = e2; } } fails++; console.log('✗ ' + name + '\n  ' + String(e && e.message || e).split('\n').slice(0, 80).join('\n  ')); return; } } };
    const S = await start(); const {base, stop, ID} = S; let browser = S.browser;
    const PW = (() => { try { return require('playwright'); } catch (_) { return require('/opt/node22/lib/node_modules/playwright'); } })();
    const fresh = async opts => { for (let k = 0; ; k++) { try { await S.revive(); if (!browser.isConnected()) browser = await PW.chromium.launch(); return await newPage(browser, base, opts); } catch (e) { if (k >= 4) throw e; await new Promise(r => setTimeout(r, 1500)); await browser.close().catch(() => {}); browser = await PW.chromium.launch(); await S.revive(true); } } };
    try {
        await t('le détecteur voit le contenu collé au bord d’une fenêtre derrière une rangée à trait pointillé, et deux boutons collés (témoin)', async () => {
            const p = await fresh({});
            const found = await p.evaluate(src => {
                const d = document.createElement('dialog'); d.className = 'modal'; d.id = 'glue2-temoin';
                d.innerHTML = '<div class="modal-body" style="padding:0"><div style="border-bottom:1px dotted #999;padding:10px 0;display:flex;justify-content:space-between"><b>Vue de départ</b><select><option>Vignettes</option></select></div><p style="padding:0 20px"><button type="button" class="button">Un</button><button type="button" class="button" style="margin-left:1px">Deux</button></p></div>';
                document.body.append(d); d.showModal(); const r = (0, eval)('(' + src + ')')({root: '#glue2-temoin'}); d.close(); d.remove(); return r;
            }, detect2.toString());
            assert.ok(found.some(f => f.kind === 'texte' && f.label === 'Vue de départ' && /l /.test(f.bad)), JSON.stringify(found));
            assert.ok(found.some(f => f.kind === 'champ' && /r /.test(f.bad)), JSON.stringify(found));
            assert.ok(found.some(f => f.type === 'boutons'), JSON.stringify(found));
            await p.context().close();
        });
        const only = process.env.GLUE_ONLY ? process.env.GLUE_ONLY.split(',') : null;
        for (const [w, dark] of [[1440, false], [390, false], [390, true]]) {
            let p = await fresh({width: w, dark});
            onClosed = async () => { p = await fresh({width: w, dark}); };
            const mods = ['dashboard', 'personnes', 'animaux', 'suivi', 'documents', 'catalogue', 'successoral', 'graphiques', 'diagrammes', 'carte', 'listes', 'donnees', 'chronologie', 'recherche', 'enquetes', 'fiches', 'paniers', 'adn', 'comparaison', 'tresors', 'maintenance'];
            // les fenêtres ouvertes depuis l'onglet : ⚙ réglages, personnaliser, réordonner (marquées data-glue2-door)
            const markDoors = () => p.evaluate(() => [...document.querySelectorAll('#workspace .page-head button, #workspace .page-actions button, #workspace [class*="toolbar"] button, #workspace [class*="-bar"] button, #sidebar-footer button')]
                .filter(b => b.offsetParent && !b.disabled && (!b.checkVisibility || b.checkVisibility({checkOpacity: true, checkVisibilityCSS: true})) && b.getBoundingClientRect().width > 0 && /⚙|Réglages|Personnaliser|Réordonner|Options|Organiser/.test((b.textContent || '') + ' ' + (b.title || '') + ' ' + (b.getAttribute('aria-label') || '')))
                .slice(0, 5).map((b, i) => { b.setAttribute('data-glue2-door', i); return {i, label: ((b.textContent || '').trim() || b.title || b.getAttribute('aria-label') || '').slice(0, 30)}; }));
            const openTab = async m => { await closeAll(p); await p.evaluate(m => window.LCNDA_APP.setModule(m), m); await settle(p); await nextFrame(p); };
            for (const m of mods) {
                if (only && !only.includes(m)) continue;
                const tag = `${w} px${dark ? ', sombre' : ''}`;
                let doors = [];
                await t(`onglet ${m} — ${tag} : rien de collé dans les cartes, boutons espacés`, async () => {
                    await openTab(m); doors = await markDoors();
                    const found = await scan2(p, '#workspace');
                    log(...found.map(f => `[${m} ${tag}] ${fmt(f)}`));
                    assert.deepStrictEqual(found.map(fmt), []);
                });
                for (const d of doors) {
                    await t(`onglet ${m} → « ${d.label} » — ${tag} : rien de collé dans la fenêtre`, async () => {
                        await closeAll(p); if (!(await p.$(`[data-glue2-door="${d.i}"]`))) { await openTab(m); await markDoors(); }
                        const b = await p.$(`[data-glue2-door="${d.i}"]`); if (!b) return;
                        const before = await p.evaluate(() => window.LCNDA_APP.state.module);
                        await b.click({timeout: 5000}).catch(() => {}); await settle(p); await nextFrame(p);
                        const after = await p.evaluate(() => window.LCNDA_APP.state.module);
                        const sel = await p.evaluate(() => (document.querySelector('dialog[open]') ? 'dialog[open]' : document.querySelector('.ui-menu, [role=menu]') ? '.ui-menu, [role=menu]' : ''));
                        const found = sel ? await scan2(p, sel) : after !== before ? [] : await scan2(p, '#workspace');
                        log(...found.map(f => `[${m} › ${d.label} ${tag}] ${fmt(f)}`));
                        await closeAll(p);
                        if (after !== before) { await p.evaluate(m => window.LCNDA_APP.setModule(m), m); await settle(p); }
                        assert.deepStrictEqual(found.map(fmt), []);
                    });
                }
            }
            // des fenêtres au corps « .modal-body » tout simple (la marge vient de la règle commune de app.css)
            const dlgs = [
                ['📋 Fiche familiale', I => window.LCNDA_APP.openFamilySheetDialog(I.pierre), 'dialog.pa-family-sheet[open] .pa-fs-family, dialog.pa-family-sheet[open] .error-text'],
                ['🧭 Ton lien', async I => window.LCNDA_APP.openKinPathDialog((await window.LCNDA_APP.api('person', {id: I.louis})).person), 'dialog.pa-kin-dialog[open] [data-pa-body] > :not(.loading-state)'],
                ['⚙️ Réglages de l’onglet Diagrammes', () => window.LCNDA_EXT.diagrammesOnglet.openSettings(), 'dialog.dgo-settings[open] .dgo-setrow'],
            ];
            for (const [name, fn, sel] of dlgs) {
                if (only && !only.includes('fenetres')) continue;
                await t(`fenêtre ${name} — ${w} px${dark ? ', sombre' : ''} : rien de collé`, async () => {
                    await closeAll(p); await p.evaluate(fn, ID); await p.waitForSelector(sel, {timeout: 20000}); await settle(p); await nextFrame(p);
                    const found = await scan2(p, 'dialog[open]'); log(...found.map(f => `[${name} ${w}${dark ? ' sombre' : ''}] ${fmt(f)}`)); await closeAll(p);
                    assert.deepStrictEqual(found.map(fmt), []);
                });
            }
            await p.context().close().catch(() => {});
        }
    } finally { if (browser !== S.browser) await browser.close().catch(() => {}); await stop(); }
    console.log(fails ? `\n${fails} échec(s)` : '\nTout est bon.');
    process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
