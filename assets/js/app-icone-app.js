/* LCNDA — 🎨 Couleurs de l'icône de l'app (maquette validée docs/design/icone-couleurs.html).
 * Réglages → 🎨 Apparence → « Icône de l'app » : trois couleurs, le fond (le carré aux coins arrondis), les trois rectangles
 * (les deux parents et l'enfant), le trait de filiation ; aperçu en direct (grande icône, Dock, barre des tâches, onglet du
 * navigateur), 18 idées toutes prêtes, alerte de contraste (moins de 3 : 1), « ✓ Utiliser cette icône » (« ↶ Annuler »),
 * « ↺ Remettre comme au départ ».
 *
 * « genealogie-icone-app » = {bg, box, line} en « #rrggbb » (suit la base, les 💾 Réglages enregistrés ; défaut du site).
 * Absente = l'icône d'origine (#ffffff, #000000, #000000).
 * Où l'icône change :
 *   - app de bureau : la page envoie les trois couleurs (window.lcnda.appIcon.setColors) ; electron/app-icon.js redessine
 *     l'icône (Dock du Mac, barre des tâches et fenêtres sous Windows / Linux) et la garde pour l'ouverture suivante.
 *     Les fichiers de l'app ne sont jamais touchés : quand l'app est fermée, le système montre l'icône d'origine.
 *   - navigateur (et invités du wifi, qui voient le choix du propriétaire) : l'icône de l'onglet (<link rel="icon">, SVG en data:).
 * Les couleurs sont vérifiées strictement (#rrggbb) avant d'entrer dans un SVG : aucune injection.
 * Aussi dans Node (require) : clean, svg, faviconHref, contrast, PRESETS (tests/test-icone-app.js).
 */
(function (root) {
    'use strict';
    const KEY = 'genealogie-icone-app';
    const DEFAULT = Object.freeze({bg: '#ffffff', box: '#000000', line: '#000000'});
    // les 18 idées toutes prêtes de la maquette : [nom, fond, rectangles, trait]
    const PRESETS = [['Origine', '#ffffff', '#000000', '#000000'], ['Nuit', '#111111', '#ffffff', '#ffffff'], ['Bleu', '#055dff', '#ffffff', '#ffffff'], ['Papier', '#f3ead7', '#4a3420', '#b0412e'], ['Forêt', '#1f5f3a', '#f4f1e8', '#f2c14e'], ['Rouge', '#ffffff', '#c8102e', '#000000'], ['Encre', '#14213d', '#e5e5e5', '#fca311'], ['Sépia', '#704214', '#f5e6c8', '#f5e6c8'], ['Lavande', '#e6e0f5', '#4b3b8f', '#8a6fd6'], ['Océan', '#0b4f6c', '#f7f7f7', '#7fd1e0'], ['Brique', '#a33a2b', '#fff4ea', '#ffd166'], ['Menthe', '#d7f2e3', '#0f5132', '#0f5132'], ['Ardoise', '#3d4451', '#ffffff', '#9bb0c9'], ['Moutarde', '#e9b824', '#1b1b1b', '#1b1b1b'], ['Rose', '#f7d6e0', '#7a1f3d', '#c2185b'], ['Contraste', '#000000', '#ffe14d', '#ffffff'], ['Parchemin', '#efe2c0', '#2b2b2b', '#8c1c13'], ['Gris doux', '#e9e9e6', '#4a4a4a', '#4a4a4a']];
    const HEX = /^#[0-9a-f]{6}$/;
    const hex = v => { const s = typeof v === 'string' && v.length === 7 ? v.toLowerCase() : ''; return HEX.test(s) ? s : ''; };
    /** {bg, box, line} en #rrggbb, sinon null (rien d'autre n'entre dans le dessin) */
    function clean(v) {
        if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
        const o = {bg: hex(v.bg), box: hex(v.box), line: hex(v.line)};
        return o.bg && o.box && o.line ? o : null;
    }
    const same = (a, b) => !!a && !!b && a.bg === b.bg && a.box === b.box && a.line === b.line;
    const isDefault = c => same(clean(c), DEFAULT);
    const lum = h => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => (v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
    const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + .05) / (y + .05); };
    /** contraste des rectangles et du trait sur le fond : {r1, r2, min, low: 'box' | 'line' | ''} (en dessous de 3 : 1 = difficile à reconnaître) */
    function contrast(c) {
        const k = clean(c) || DEFAULT, r1 = ratio(k.bg, k.box), r2 = ratio(k.bg, k.line);
        return {r1, r2, min: Math.min(r1, r2), low: r1 < 3 ? 'box' : r2 < 3 ? 'line' : ''};
    }
    /** l'icône en SVG (les formes de electron/build/icon.svg ; cadré sur le carré arrondi) ; outline : un fin contour gris pour un fond clair (boutons des idées) */
    function svg(colors, {outline = false, label = '', standalone = false} = {}) {
        const c = clean(colors) || DEFAULT;
        const a = label ? ` role="img" aria-label="${String(label).replace(/[&<>"']/g, ch => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[ch]))}"` : ' aria-hidden="true" focusable="false"';
        const bgRect = outline && lum(c.bg) > .8 ? `<rect x="104" y="104" width="816" height="816" rx="183" fill="${c.bg}" stroke="#8a8a8a" stroke-width="8"/>` : `<rect x="100" y="100" width="824" height="824" rx="185" fill="${c.bg}"/>`;
        return `<svg${standalone ? ' xmlns="http://www.w3.org/2000/svg"' : ''} viewBox="100 100 824 824"${standalone ? '' : a}>${bgRect}<g fill="${c.box}"><rect x="217" y="300" width="250" height="78"/><rect x="557" y="300" width="250" height="78"/><rect x="262" y="610" width="500" height="122"/></g><g fill="${c.line}"><rect x="332" y="401" width="20" height="109"/><rect x="672" y="401" width="20" height="109"/><rect x="332" y="490" width="360" height="20"/><rect x="502" y="510" width="20" height="77"/></g></svg>`;
    }
    const faviconHref = colors => 'data:image/svg+xml,' + encodeURIComponent(svg(colors, {standalone: true}));

    const API = {KEY, DEFAULT, PRESETS, clean, same, isDefault, lum, ratio, contrast, svg, faviconHref};
    if (typeof module !== 'undefined' && module.exports) module.exports = API;
    root.LCNDA_ICONE = API;
    if (typeof window === 'undefined' || typeof document === 'undefined') return;

    /* ═════════ dans la page ═════════ */
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (_, k) => (v && k in v ? v[k] : `{${k}}`)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const A = () => window.LCNDA_APP || {};
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const ro = () => { try { return document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST || document.documentElement.classList.contains('base-readonly'); } catch (_) { return false; } };
    const desktop = () => !!window.lcnda?.appIcon?.setColors;
    /** le réglage gardé (null : l'icône d'origine) */
    function saved() { try { const c = clean(JSON.parse(localStorage.getItem(KEY) || 'null')); return c && !same(c, DEFAULT) ? c : null; } catch (_) { return null; } }
    function write(c) { try { const k = clean(c); if (!k || same(k, DEFAULT)) localStorage.removeItem(KEY); else localStorage.setItem(KEY, JSON.stringify(k)); } catch (_) { A().toast?.(T('Enregistrement impossible : la place du navigateur est pleine ?'), 'error'); } }

    /* ── l'icône de l'onglet et celle de l'app de bureau suivent le réglage ── */
    let shown = '';
    function applyEverywhere(force = false) {
        const c = saved() || DEFAULT, sig = JSON.stringify(c);
        if (!force && sig === shown) return;
        shown = sig;
        try {
            let link = document.getElementById('lc-favicon');
            if (!link) { link = document.createElement('link'); link.id = 'lc-favicon'; link.rel = 'icon'; link.type = 'image/svg+xml'; document.head.appendChild(link); }
            link.href = faviconHref(c);
        } catch (_) {}
        // l'app de bureau : seulement la grande fenêtre d'une base ouverte (le processus principal le vérifie aussi)
        if (desktop() && window.GENEALOGY_READY) window.lcnda.appIcon.setColors({...c}).then(r => { if (r && r.ok === false) console.info('icône de l’app :', r.error); }).catch(() => {});
    }
    const check = () => applyEverywhere(false);
    // le réglage peut arriver après le chargement (base, défaut du site, autre onglet) : on regarde de temps en temps, sans rien recalculer pour rien
    document.addEventListener('DOMContentLoaded', () => { check(); [1500, 5000, 15000].forEach(ms => setTimeout(check, ms)); });
    window.addEventListener('load', check);
    window.addEventListener('focus', check);
    window.addEventListener('storage', e => { if (e.key === KEY || e.key === null) { check(); sync(); } });
    window.addEventListener('lcnda:icone-app', () => { check(); sync(); });

    /* ── le cadre « Icône de l'app » ── */
    const PANEL = 'lc-icone-app';
    const FIELDS = [['bg', 'Fond', 'le carré aux coins arrondis'], ['box', 'Les trois rectangles', 'les deux parents et l’enfant'], ['line', 'Le trait', 'la filiation entre eux']];
    let draft = null; // les couleurs essayées, pas encore « utilisées »
    const fields = {};
    function panelHtml() {
        if (ro()) return '';
        draft = {...(saved() || DEFAULT)};
        return `<section class="person-block-config ia" id="${PANEL}" aria-labelledby="ia-h"><header><span class="eyebrow">${esc(T('APPARENCE'))}</span><h3 id="ia-h">${esc(T('Icône de l’app'))}</h3>
            <p class="ia-pm"><span class="ia-y">✓ ${esc(T('ton app se reconnaît d’un coup d’œil dans le Dock'))}</span> · <span class="ia-n">✗ ${esc(T('l’icône du Finder et du menu Démarrer reste celle d’origine'))}</span></p></header>
            <div class="ia-card"><div class="ia-row">
            <div class="ia-left">
                <div class="ia-big" data-ia-big aria-live="polite"></div>
                <p class="ia-info">ℹ️ <b>${esc(T('La nouvelle icône apparaît quand l’app est ouverte.'))}</b> ${esc(T('Quand l’app est fermée, le Dock, le Finder et le menu Démarrer montrent l’icône d’origine. C’est normal, le système ne permet pas de la changer à cet endroit. Ton choix est bien gardé : il revient à chaque ouverture.'))}</p>
                ${desktop() ? '' : `<p class="ia-note">${esc(T('Ici, dans le navigateur, l’icône change dans l’onglet. Dans l’app de bureau, elle change aussi dans le Dock ou la barre des tâches.'))}</p>`}
                <div class="ia-places">
                    <div class="ia-pl"><b>${esc(T('Dock du Mac (app ouverte)'))}</b><div class="ia-dock"><span></span><i data-ia-mini></i><span></span></div></div>
                    <div class="ia-pl"><b>${esc(T('Barre des tâches Windows / Linux'))}</b><div class="ia-task"><span></span><i data-ia-mini></i><span></span></div></div>
                    <div class="ia-pl"><b>${esc(T('Onglet du navigateur'))}</b><div class="ia-tab"><i data-ia-mini></i><span>${esc(T('Ma famille · généalogie'))}</span></div></div>
                </div>
            </div>
            <div class="ia-right">
                ${FIELDS.map(([k, l, s]) => `<div class="ia-f"><span class="ia-lab" id="ia-l-${k}">${esc(T(l))}<small>${esc(T(s))}</small></span><span class="ia-sw" data-ia-field="${k}"></span></div>`).join('')}
                <div data-ia-msg></div>
                <p class="ia-pt">${esc(T('Idées toutes prêtes'))}</p>
                <div class="ia-pre" role="group" aria-label="${esc(T('Idées toutes prêtes'))}">${PRESETS.map(([n, a, b, c], i) => `<button type="button" class="ia-p" data-ia-p="${i}" aria-pressed="false">${svg({bg: a, box: b, line: c}, {outline: true})}<span>${esc(T(n))}</span></button>`).join('')}</div>
                <div class="ia-btns"><button type="button" class="button" data-ia-use>${esc(T('✓ Utiliser cette icône'))}</button><button type="button" class="button secondary" data-ia-reset>${esc(T('↺ Remettre comme au départ'))}</button></div>
                <p class="ia-note">${esc(T('Pourquoi ? L’icône « app fermée » est rangée dans les fichiers de l’app. La modifier abîmerait la signature de l’app, et le Mac ou Windows la bloquerait. La même explication est dans la FAQ.'))}</p>
            </div>
            </div></div>
        </section>`;
    }
    const box = () => document.getElementById(PANEL);
    function draw() {
        const b = box(); if (!b || !draft) return;
        const c = clean(draft) || DEFAULT;
        b.querySelector('[data-ia-big]').innerHTML = svg(c, {label: T('Icône : fond {bg}, rectangles {box}, trait {line}', {bg: c.bg, box: c.box, line: c.line})});
        b.querySelectorAll('[data-ia-mini]').forEach(el => { el.innerHTML = svg(c); });
        const k = contrast(c), n = k.min.toFixed(1);
        b.querySelector('[data-ia-msg]').innerHTML = k.low
            ? `<div class="ia-warn" role="status">⚠️ ${esc(k.low === 'box' ? T('Les rectangles se voient mal sur le fond (contraste {n} : 1). Dans le Dock, l’icône sera difficile à reconnaître.', {n}) : T('Le trait se voit mal sur le fond (contraste {n} : 1). Dans le Dock, l’icône sera difficile à reconnaître.', {n}))}</div>`
            : `<div class="ia-ok" role="status">✓ ${esc(T('Bien lisible (contraste {n} : 1)', {n}))}</div>`;
        b.querySelectorAll('[data-ia-p]').forEach(el => { const p = PRESETS[+el.dataset.iaP]; el.setAttribute('aria-pressed', String(same(c, {bg: p[1], box: p[2], line: p[3]}))); });
        const use = b.querySelector('[data-ia-use]'); if (use) use.disabled = same(c, saved() || DEFAULT);
        const rs = b.querySelector('[data-ia-reset]'); if (rs) rs.disabled = !saved() && same(c, DEFAULT);
    }
    function setDraft(c) {
        draft = {...(clean(c) || DEFAULT)};
        for (const k of Object.keys(fields)) { const f = fields[k]; if (f && f.value !== draft[k]) f.value = draft[k]; }
        draw();
    }
    function change(label, next) {
        const after = () => { setDraft(saved() || DEFAULT); applyEverywhere(true); };
        if (A().undoLocalChange) A().undoLocalChange(label, [KEY], () => write(next), after); else { write(next); A().toast?.(label); }
        window.LCNDA_UI?.settingsRebase?.(); // le message a déjà son « ↶ Annuler »
        after();
    }
    function bind(b) {
        if (b.dataset.iaBound) return; b.dataset.iaBound = '1';
        const UI = window.LCNDA_UI;
        for (const [k] of FIELDS) {
            const slot = b.querySelector(`[data-ia-field="${k}"]`); if (!slot) continue;
            const f = UI?.colorField ? UI.colorField({name: `ia_${k}`, value: draft[k]}) : null;
            if (!f) continue;
            slot.appendChild(f); fields[k] = f;
            const btn = f.querySelector('button'); if (btn) { btn.id = `ia-b-${k}`; btn.setAttribute('aria-labelledby', `ia-l-${k} ia-b-${k}`); }
            f.input.addEventListener('input', () => { const v = hex(String(f.input.value || '').slice(0, 7)); if (v) { draft = {...draft, [k]: v}; draw(); } });
        }
        b.addEventListener('click', e => {
            const p = e.target.closest('[data-ia-p]');
            if (p) { const x = PRESETS[+p.dataset.iaP]; if (x) setDraft({bg: x[1], box: x[2], line: x[3]}); return; }
            if (e.target.closest('[data-ia-use]')) { const c = clean(draft); if (c) change(T('Icône changée'), c); return; }
            if (e.target.closest('[data-ia-reset]')) change(T('Icône remise comme au départ'), DEFAULT);
        });
    }
    /** le cadre suit le réglage (après « ↶ Annuler », un ensemble appliqué, un autre onglet) */
    function sync() { if (box()) setDraft(saved() || DEFAULT); }
    function mount() {
        const b = box(); if (!b) return;
        if (ro()) { b.remove(); return; }
        if (!draft) draft = {...(saved() || DEFAULT)};
        bind(b); draw(); check();
    }
    ext.designPanels = ext.designPanels || [];
    ext.designPanels.push(() => panelHtml());
    ext.afterDesign = ext.afterDesign || [];
    ext.afterDesign.push(() => mount());
    // « Chercher un réglage… » trouve la page par ces mots (app-maintenance.js garde les siens)
    const words = () => { const k = ext.maintKeywords; if (k && typeof k.look_theme === 'string' && !/icône de l’app/.test(k.look_theme)) k.look_theme += ' icône de l’app logo dock barre des tâches favicon'; };
    words(); document.addEventListener('DOMContentLoaded', () => setTimeout(words, 0));
    ext.iconeApp = {panelHtml, mount, sync, draw, setDraft, applyEverywhere, saved};
})(typeof window !== 'undefined' ? window : globalThis);
