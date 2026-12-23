/* LCNDA — 📈 Diagramme en code dans 📈 Diagrammes, et l'onglet « </> Code » de tous les diagrammes.
 *
 * 1. La sorte « codediagram » (groupe « Schémas ») : un diagramme écrit en texte — Mermaid, Vega-Lite ou Graphviz DOT.
 *    Le moteur est celui de 🌐 Mon site web (heritage-site-web-diagramme.js : ext.siteDiagram.render) : les bibliothèques
 *    (assets/vendor/mermaid, vega, viz) se chargent à la demande dans une petite page isolée (sandbox sans allow-same-origin,
 *    CSP sans réseau), Mermaid en securityLevel « strict », Vega-Lite sans donnée par adresse (url), et le dessin repasse par
 *    siteKit.cleanSvg (ni script, ni style, ni foreignObject, ni lien vers l'extérieur). Le code ne s'exécute jamais dans l'app.
 *    Branchements (heritage-diagrams.js) : kind.resolve(spec) → le SVG prêt (spec.__cdg), utilisé partout où un diagramme est
 *    dessiné (aperçu, cases posées, export, 📐 atelier de mise en page et son ↻, ✏ Dessin vectoriel « ⛓ Rester lié »,
 *    🎞 Studio d'animation) ; kind.render(spec) le pose dans le cadre commun (titre, sous-titre, source, fond) ;
 *    kind.dataPane : l'onglet Données = le code à gauche, l'aperçu à droite ; kind.fromApp : « ⤓ Insérer mes données ».
 *    « Suivre les données » (spec.cdg.follow) : les valeurs (data.values) du Vega-Lite sont relues dans la base à chaque
 *    dessin (website_chart_data : jamais une personne vivante ni une fiche confidentielle ; lecture seule).
 * 2. L'onglet « </> Code » (ext.diagramCodeTab) : n'importe quel diagramme en JSON modifiable ; le code change les onglets
 *    (Données, Réglages, ⚙️ Personnaliser…) et les onglets changent le code. Chaque réglage est vérifié avec sa définition
 *    (choix, minimum, maximum, couleur) ; ce qui est inconnu est ignoré, avec un avertissement en français.
 *    Ni les numéros des personnes (pid…) ni les réglages internes de source (live, crit, dgq…) ne sont montrés : ils restent tels quels.
 * Mode consultation : on lit seulement. Essai : tests/test-diagramme-code.js.
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const R = ext.diagramRender; if (!R?.KINDS) return;
    const K = R.KINDS, KIND = 'codediagram';
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? String(v[k]) : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const A = () => window.LCNDA_APP, SD = () => ext.siteDiagram, UI = () => window.LCNDA_UI;
    const toast = (...a) => A()?.toast?.(...a);
    const kiosk = () => typeof document !== 'undefined' && (!!document.body?.classList?.contains('is-kiosk') || !!window.LCNDA_GUEST || !!document.documentElement?.classList?.contains('base-readonly'));
    const C = (k, label, type = 'text', extra = {}) => ({k, label, type, ...extra});
    const clone = v => JSON.parse(JSON.stringify(v ?? null));
    const r1 = v => Math.round(v * 10) / 10;
    const HEX = /^#[0-9a-f]{6}$/i;

    /* ═════════ Les langages, leurs exemples (noms inventés : MAZAUD, LACOMBE, DURAND, VALOMBRE) ═════════ */
    const LANGS = ['mermaid', 'vegalite', 'dot'];
    const LNAME = {mermaid: 'Mermaid', vegalite: 'Vega-Lite', dot: 'Graphviz (DOT)'};
    const vj = o => JSON.stringify(o, null, 2) + '\n';
    const EXAMPLES = {
        mermaid: [
            ['Une famille (organigramme)', 'flowchart TD\n  J["Jean MAZAUD (1821)"] --- M["Marie LACOMBE (1825)"]\n  J --> P["Pierre MAZAUD (1850)"]\n  J --> L["Louise MAZAUD (1853)"]\n  P --> A["Anne MAZAUD (1880)"]\n  R["Rose DURAND (1856)"] --> A\n'],
            ['Une vie en étapes (frise)', 'timeline\n  title La vie de Louise VALOMBRE\n  1853 : Naissance à Murat\n  1874 : Mariage avec Paul DURAND\n  1880 : Départ pour Aurillac\n  1931 : Décès à Aurillac\n'],
            ['Les branches (camembert)', 'pie title Les quatre branches\n  "MAZAUD" : 42\n  "LACOMBE" : 27\n  "DURAND" : 18\n  "VALOMBRE" : 13\n'],
        ],
        vegalite: [
            ['Personnes par branche (barres)', vj({title: 'Personnes par branche', data: {values: [{branche: 'MAZAUD', personnes: 42}, {branche: 'LACOMBE', personnes: 27}, {branche: 'DURAND', personnes: 18}, {branche: 'VALOMBRE', personnes: 13}]}, mark: 'bar', encoding: {x: {field: 'branche', type: 'nominal', title: 'Branche', sort: '-y'}, y: {field: 'personnes', type: 'quantitative', title: 'Personnes'}}})],
            ['Naissances par décennie (courbe)', vj({title: 'Naissances par décennie (famille MAZAUD)', data: {values: [{decennie: '1820', nombre: 3}, {decennie: '1830', nombre: 5}, {decennie: '1840', nombre: 8}, {decennie: '1850', nombre: 6}, {decennie: '1860', nombre: 9}, {decennie: '1870', nombre: 4}]}, mark: {type: 'line', point: true}, encoding: {x: {field: 'decennie', type: 'ordinal', title: 'Décennie'}, y: {field: 'nombre', type: 'quantitative', title: 'Naissances'}}})],
        ],
        dot: [
            ['Un arbre (parents et enfants)', 'digraph famille {\n  rankdir=TB;\n  node [shape=box];\n  "Jean MAZAUD" -> "Pierre MAZAUD";\n  "Marie LACOMBE" -> "Pierre MAZAUD";\n  "Pierre MAZAUD" -> "Anne MAZAUD";\n  "Rose DURAND" -> "Anne MAZAUD";\n  "Anne MAZAUD" -> "Louis VALOMBRE";\n}\n'],
            ['Les villages (réseau)', 'graph villages {\n  node [shape=ellipse];\n  Murat -- Salers [label="MAZAUD"];\n  Murat -- Aurillac [label="DURAND"];\n  Salers -- Mauriac [label="LACOMBE"];\n  Aurillac -- Maurs [label="VALOMBRE"];\n}\n'],
        ],
    };
    const DATA = [['naissances', 'Naissances par décennie'], ['deces', 'Décès par décennie'], ['prenoms', 'Prénoms les plus portés']];
    const THEMES = [['', 'Celui de Mermaid'], ['neutral', 'Neutre (noir et blanc)'], ['forest', 'Forêt (vert)'], ['dark', 'Sombre'], ['base', 'Simple (pour mes couleurs)']];
    const FONTS = [['', 'Celle du langage'], ['sans', 'Sans empattement'], ['serif', 'Avec empattement (ancien)'], ['mono', 'Machine à écrire']];
    const FONT_STACK = {sans: 'system-ui, Arial, sans-serif', serif: 'Georgia, "Times New Roman", serif', mono: '"Courier New", monospace'};
    const MAX_SRC = 60000;

    /** le code d'un diagramme : {lang, src, follow} (follow : 'naissances' | 'deces' | 'prenoms' | '') */
    function cdgOf(spec) {
        const c = spec?.cdg && typeof spec.cdg === 'object' ? spec.cdg : {};
        const lang = LANGS.includes(c.lang) ? c.lang : 'mermaid';
        return {lang, src: typeof c.src === 'string' ? c.src : EXAMPLES[lang][0][1], follow: DATA.some(([k]) => k === c.follow) ? c.follow : ''};
    }

    /* ═════════ ⚙️ Réglages avancés → le texte du langage (thème, couleurs, police) ═════════ */
    const optsOf = o => ({theme: THEMES.some(([k]) => k && k === o?.cdgTheme) ? o.cdgTheme : '', main: HEX.test(o?.cdgMain || '') ? o.cdgMain : '', line: HEX.test(o?.cdgLine || '') ? o.cdgLine : '', font: FONT_STACK[o?.cdgFont] || ''});
    /** Mermaid : le thème passe par l'initialisation (la page isolée), le reste du langage ne bouge pas */
    function mermaidCfg(o) { const x = optsOf(o); if (!x.theme && !x.main && !x.line && !x.font) return null; return {theme: x.theme || (x.main || x.line ? 'base' : 'default'), ...(x.main ? {primaryColor: x.main, primaryBorderColor: x.line || x.main} : {}), ...(x.line ? {lineColor: x.line} : {}), ...(x.font ? {font: x.font} : {})}; }
    /** Vega-Lite et DOT : des réglages ajoutés au texte (ceux écrits dans le code gagnent toujours) */
    function styled(lang, src, o) {
        const x = optsOf(o); if (!x.main && !x.line && !x.font) return src;
        if (lang === 'vegalite') {
            let j; try { j = JSON.parse(src); } catch (_) { return src; } if (!j || typeof j !== 'object' || Array.isArray(j)) return src;
            const mine = {...(x.font ? {font: x.font} : {}), ...(x.main ? {mark: {color: x.main}} : {}), ...(x.line ? {axis: {domainColor: x.line, tickColor: x.line}} : {})};
            const merge = (a, b) => { const out = {...a}; Object.entries(b || {}).forEach(([k, v]) => { out[k] = v && typeof v === 'object' && !Array.isArray(v) && out[k] && typeof out[k] === 'object' ? merge(out[k], v) : v; }); return out; };
            j.config = merge(mine, j.config && typeof j.config === 'object' ? j.config : {});
            return JSON.stringify(j, null, 2);
        }
        if (lang === 'dot') {
            const at = src.indexOf('{'); if (at < 0) return src;
            const q = v => `"${String(v).replace(/["\\]/g, '')}"`;
            const g = [x.font ? `graph [fontname=${q(x.font)}];` : '', `node [${[x.font ? `fontname=${q(x.font)}` : '', x.main ? `style=filled, fillcolor=${q(x.main)}` : '', x.line ? `color=${q(x.line)}` : ''].filter(Boolean).join(', ')}];`, x.line || x.font ? `edge [${[x.line ? `color=${q(x.line)}` : '', x.font ? `fontname=${q(x.font)}` : ''].filter(Boolean).join(', ')}];` : ''].filter(s => s && !/\[\];$/.test(s)).join(' ');
            return src.slice(0, at + 1) + ' ' + g + src.slice(at + 1);
        }
        return src;
    }

    /* ═════════ ⤓ Mes données (Vega-Lite), tenues à jour si « Suivre les données » ═════════ */
    const dataMem = new Map(); // quoi → {t, p} : relu au plus toutes les 8 secondes (l'atelier relit plusieurs diagrammes d'un coup)
    function freshValues(what) {
        let hit = dataMem.get(what);
        if (!hit || Date.now() - hit.t > 8000) { hit = {t: Date.now(), p: A().api('website_chart_data', {what}).then(r => SD().vegaFromRows(r).data.values)}; dataMem.set(what, hit); hit.p.catch(() => dataMem.delete(what)); }
        return hit.p;
    }
    /** le texte avec les valeurs d'aujourd'hui (le reste du code, l'allure, les titres : ceux de l'utilisateur) */
    async function followSrc(c) {
        if (!c.follow || c.lang !== 'vegalite' || !SD() || !A()?.api) return c.src;
        let j; try { j = JSON.parse(c.src); } catch (_) { return c.src; } if (!j || typeof j !== 'object' || Array.isArray(j)) return c.src;
        try { j.data = {values: await freshValues(c.follow)}; } catch (_) { return c.src; }
        return JSON.stringify(j, null, 2);
    }

    /* ═════════ Le dessin : le moteur du site web, en mémoire ═════════ */
    const cache = new Map(); // clé (langage, thème, texte) → {svg} | {err} | {p}
    const keyOf = (lang, src, cfg) => lang + '\u0001' + (cfg ? JSON.stringify(cfg) : '') + '\u0001' + src;
    /** le message d'erreur, en mots simples (et le détail de la bibliothèque, souvent en anglais, après) */
    function frErr(lang, src, err) {
        const m = String(err?.message || err || '').trim();
        if (/^(Écris|Ce diagramme est trop long|Trop long à dessiner|Les données par adresse|Ce texte ne se dessine pas|La bibliothèque)/.test(m)) return m;
        let line = 0; const ln = /(?:line|ligne)\s*:?\s*(\d+)/i.exec(m), pos = /position\s+(\d+)/i.exec(m);
        if (ln) line = Number(ln[1]); else if (pos) line = String(src).slice(0, Number(pos[1])).split('\n').length;
        const head = line ? i18n('Le code {lang} a une erreur à la ligne {n}.', {lang: LNAME[lang], n: line}) : i18n('Le code {lang} a une erreur.', {lang: LNAME[lang]});
        const tip = lang === 'vegalite' ? i18n('Vérifie les virgules, les guillemets " " et les accolades { }.') : lang === 'dot' ? i18n('Vérifie les points-virgules, les guillemets " " et les accolades { }.') : i18n('Vérifie le premier mot (flowchart, timeline, pie…), les flèches et les crochets.');
        const detail = m.replace(/\s+/g, ' ').slice(0, 220);
        return `${head} ${tip}${detail ? '\n' + i18n('Détail : {d}', {d: detail}) : ''}`;
    }
    const made = new Set(); // les dessins sortis du moteur (déjà nettoyés)
    /** un dessin tout prêt venu avec le diagramme (spec.__cdg) : celui du moteur tel quel ; un autre (fichier reçu) repasse d'abord par le même nettoyage */
    const ready = r => (!r || typeof r !== 'object' || r.p ? null : !r.svg || made.has(r.svg) ? r : {svg: ext.siteKit?.cleanSvg?.(String(r.svg), {prefix: 'cdx'}) || ''});
    const listeners = new Set(); // l'onglet Données ouvert : il montre l'erreur du dernier dessin
    function draw(lang, src, cfg) {
        const key = keyOf(lang, src, cfg), e = cache.get(key); if (e) return e.p || Promise.resolve(e);
        let p;
        if (!SD()?.render) p = Promise.resolve({err: i18n('Le moteur des diagrammes en code n’est pas chargé.')});
        else if (String(src).length > MAX_SRC) p = Promise.resolve({err: i18n('Ce code est trop long : {n} caractères au plus.', {n: '60 000'})});
        else p = SD().render(lang, src, lang === 'mermaid' ? cfg : null).then(svg => { made.add(svg); if (made.size > 120) made.delete(made.values().next().value); return {svg}; }, err => ({err: frErr(lang, src, err)}));
        p = p.then(r => { cache.set(key, r); if (cache.size > 80) cache.delete(cache.keys().next().value); redrawWaiting(); return r; });
        cache.set(key, {p}); return p;
    }
    /** kind.resolve : le SVG prêt avant le dessin (avec les données suivies) */
    async function resolve(spec) {
        const c = cdgOf(spec), src = styled(c.lang, await followSrc(c), spec.o || {}), cfg = c.lang === 'mermaid' ? mermaidCfg(spec.o) : null;
        const r = await draw(c.lang, src, cfg);
        listeners.forEach(f => { try { f(spec, r); } catch (_) {} });
        return {...spec, __cdg: r, __cdgSrc: src}; // __cdgSrc : le texte vraiment dessiné (données suivies comprises), pour l'empreinte du Dessin vectoriel lié
    }

    /* ─── un dessin pas encore prêt (une vignette de la galerie) : un cadre d'attente qui se refait seul ─── */
    const waiting = new Map();
    // les réglages vides ({} ou [], ex. o.p3 = {}) ne changent pas le dessin : ils ne changent pas non plus le jeton
    const empty = v => v && typeof v === 'object' && !(Array.isArray(v) ? v.length : Object.keys(v).length);
    const stable = v => (v && typeof v === 'object' ? (Array.isArray(v) ? `[${v.map(stable).join(',')}]` : `{${Object.keys(v).sort().filter(k => v[k] !== undefined && !empty(v[k])).map(k => JSON.stringify(k) + ':' + stable(v[k])).join(',')}}`) : JSON.stringify(v) ?? 'null');
    const hashOf = t => { let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
    function redrawWaiting() {
        clearTimeout(redrawWaiting.t); redrawWaiting.t = setTimeout(() => {
            if (typeof document === 'undefined') return;
            const done = new Set();
            document.querySelectorAll('[data-cdg-wait]').forEach(el => { const tok = el.getAttribute('data-cdg-wait'), w = waiting.get(tok), root = el.closest('svg'); if (!w || !root?.parentNode) return;
                const hit = cache.get(w.key); if (!hit || hit.p) return; done.add(tok); try { root.outerHTML = R.svg({...w.spec, __cdg: hit}, w.width); } catch (_) {} });
            done.forEach(tok => waiting.delete(tok));
            if (waiting.size > 200) [...waiting.keys()].slice(0, waiting.size - 200).forEach(k => waiting.delete(k));
        }, 30);
    }

    /* ─── le SVG nettoyé posé dans le cadre commun ─── */
    const parsed = new Map();
    function parseSvg(text) {
        if (parsed.has(text)) return parsed.get(text);
        let out = null;
        try {
            const doc = new DOMParser().parseFromString(text, 'image/svg+xml'), s = doc.documentElement;
            if (s && s.localName === 'svg' && !doc.getElementsByTagName('parsererror').length) {
                const vb = String(s.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number), wa = parseFloat(s.getAttribute('width')), ha = parseFloat(s.getAttribute('height'));
                const [vx, vy, vw, vh] = vb.length === 4 && vb.every(Number.isFinite) && vb[2] > 0 && vb[3] > 0 ? vb : [0, 0, wa > 0 ? wa : 400, ha > 0 ? ha : 300];
                const ser = new XMLSerializer();
                out = {vx, vy, vw, vh, inner: [...s.childNodes].map(n => (n.nodeType === 1 ? ser.serializeToString(n) : n.nodeType === 3 ? esc(n.textContent) : '')).join('').replace(/ xmlns="http:\/\/www\.w3\.org\/2000\/svg"/g, '')};
            }
        } catch (_) { out = null; }
        parsed.set(text, out); if (parsed.size > 60) parsed.delete(parsed.keys().next().value);
        return out;
    }
    function boxText(W, fs, lines, fill, stroke, ink) {
        const lh = fs * 1.35, h = Math.max(70, lines.length * lh + fs * 2.2);
        return {h, svg: `<rect x="1" y="1" width="${r1(W - 2)}" height="${r1(h - 2)}" fill="${fill}" stroke="${stroke}" stroke-width="1.5"/>${lines.map((l, i) => `<text x="${r1(fs)}" y="${r1(fs * 1.4 + i * lh + fs * .4)}" font-size="${r1(fs)}" fill="${ink}"${i === 0 ? ' font-weight="700"' : ''}>${esc(l)}</text>`).join('')}`, legend: [], desc: lines.join(' ')};
    }
    const wrapLines = (t, n) => String(t).split('\n').flatMap(p => { const out = []; let cur = ''; p.split(/\s+/).forEach(w => { if ((cur + ' ' + w).trim().length > n && cur) { out.push(cur); cur = w; } else cur = (cur + ' ' + w).trim(); }); if (cur) out.push(cur); return out; }).slice(0, 12);
    function render(spec, W, fs) {
        const o = spec.o || {}, c = cdgOf(spec);
        let r = ready(spec.__cdg);
        if (!r) {
            const src = styled(c.lang, c.src, o), cfg = c.lang === 'mermaid' ? mermaidCfg(o) : null, key = keyOf(c.lang, src, cfg), hit = cache.get(key);
            if (hit && !hit.p) r = hit;
            else { draw(c.lang, src, cfg).catch(() => {}); const {__cdg, ...plain} = spec, tok = 'w' + hashOf(stable(plain) + '|' + W); waiting.set(tok, {spec: plain, width: W + 32, key}); /* toujours le même jeton pour le même dessin */ const h = Math.round(Math.min(W * .5, 320));
                return {h, svg: `<g data-cdg-wait="${tok}"><rect width="${r1(W)}" height="${h}" fill="#f2f4f7" stroke="#c9ced6"/><text x="${r1(W / 2)}" y="${r1(h / 2)}" text-anchor="middle" font-size="${r1(Math.max(11, fs))}" fill="#556">📈 ${esc(i18n('Dessin en cours…'))}</text></g>`, legend: [], desc: ''}; }
        }
        if (r.err) return boxText(W, fs, ['⚠️ ' + i18n('Ce code ne se dessine pas encore.'), ...wrapLines(r.err, Math.max(30, Math.floor(W / (fs * .56))))], '#fff6f5', '#d0342c', '#7a1f1a');
        const P = parseSvg(String(r.svg || ''));
        if (!P) return boxText(W, fs, ['⚠️ ' + i18n('Ce texte ne se dessine pas.')], '#fff6f5', '#d0342c', '#7a1f1a');
        const size = Math.min(2, Math.max(.3, (Number(o.cdgSize) || 100) / 100));
        let k = Math.min(W / P.vw, 1.6) * size; if (P.vw * k > W) k = W / P.vw;
        const w = P.vw * k, h = P.vh * k, dx = (W - w) / 2;
        return {h: Math.ceil(h), svg: `<g data-cdg-lang="${c.lang}" transform="translate(${r1(dx)} 0) scale(${Math.round(k * 10000) / 10000}) translate(${r1(-P.vx)} ${r1(-P.vy)})">${P.inner}</g>`, legend: [], desc: i18n('Diagramme écrit en {lang}.', {lang: LNAME[c.lang]})};
    }

    /* ═════════ L'onglet Données : le code à gauche (l'aperçu est à droite) ═════════ */
    let cssDone = false;
    function css() {
        if (cssDone || typeof document === 'undefined') return; cssDone = true;
        const st = document.createElement('style'); st.id = 'cdg-css';
        st.textContent = `.h-cdg,.h-dgc{display:grid;gap:10px;min-width:0}.h-cdg h4,.h-dgc h4{margin:0}
.h-cdg-row{display:flex;flex-wrap:wrap;gap:6px;align-items:center;min-width:0}.h-cdg-row>label{display:grid;gap:2px;min-width:0;flex:1 1 140px}.h-cdg-row select{max-width:100%}
.h-cdg-pc{margin:0;padding:0;list-style:none;display:grid;gap:3px;font-size:12px}.h-cdg-pc li{padding:4px 6px;border:1px solid transparent;overflow-wrap:anywhere}.h-cdg-pc li.is-on{border-color:var(--ink,#111);box-shadow:3px 3px 0 var(--blue-bright,#055dff);background:var(--card-bg,#fff)}
.h-cdg-src,.h-dgc-src{width:100%;min-height:260px;resize:vertical;font:12.5px/1.5 ui-monospace,Menlo,monospace;border:1.5px solid var(--ink,#111);border-radius:0;padding:8px;background:var(--card-bg,#fff);color:var(--ink,#111);tab-size:2;box-shadow:4px 4px 0 var(--blue-bright,#055dff);box-sizing:border-box;max-width:100%}
.h-cdg-err,.h-dgc-err{margin:0;padding:6px 8px;border:1.5px solid #d0342c;border-radius:0;background:#fff6f5;color:#7a1f1a;white-space:pre-wrap;overflow-wrap:anywhere;font-size:12.5px}
.h-dgc-warn{margin:0;padding:6px 8px;border:1.5px solid #b8860b;border-radius:0;background:#fffaf0;color:#5a4300;white-space:pre-wrap;overflow-wrap:anywhere;font-size:12.5px}
.h-cdg-adv{border:1.5px solid var(--ink,#111);border-radius:0;padding:6px 8px}.h-cdg-adv>summary{cursor:pointer;font-weight:600;list-style:none}.h-cdg-adv>summary::-webkit-details-marker{display:none}.h-cdg-adv[open]>summary{margin-bottom:8px}.h-cdg-adv .h-cdg-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px}.h-cdg-adv label{display:grid;gap:2px;min-width:0}
@media (prefers-color-scheme: dark){:root:not([data-theme="light"]) .h-cdg-err,:root:not([data-theme="light"]) .h-dgc-err{background:#3a1715;color:#ffd6d2}:root:not([data-theme="light"]) .h-dgc-warn{background:#3a2e0c;color:#ffe9a8}}
:root[data-theme="dark"] .h-cdg-err,:root[data-theme="dark"] .h-dgc-err{background:#3a1715;color:#ffd6d2}:root[data-theme="dark"] .h-dgc-warn{background:#3a2e0c;color:#ffe9a8}`;
        document.head.appendChild(st);
    }
    const prosLine = l => { const d = SD()?.LANG?.[l]; return d ? `✓ ${i18n(d.plus)} · ✗ ${i18n(d.minus)}` : ''; };

    function dataPane(pane, api) {
        css();
        const ro = kiosk(), spec0 = api.spec(); if (!spec0.cdg || typeof spec0.cdg !== 'object') spec0.cdg = cdgOf(spec0);
        const c0 = cdgOf(spec0), texts = {[c0.lang]: c0.src};
        const host = document.createElement('div'); host.className = 'h-cdg'; host.dataset.cdgPane = '';
        const opt = (list, v) => list.map(([k, l]) => `<option value="${esc(k)}"${k === v ? ' selected' : ''}>${esc(i18n(l))}</option>`).join('');
        const o0 = spec0.o || {};
        host.innerHTML = `<h4>📈 ${esc(i18n('Diagramme en code'))}</h4>
            <p class="ui-hint">${esc(i18n('Écris à gauche, le dessin se fait à droite. Le code ne s’exécute jamais : il est dessiné à part, puis nettoyé.'))}</p>
            <div class="h-cdg-row"><label>${esc(i18n('Langage'))}<select data-cdg-lang${ro ? ' disabled' : ''}>${LANGS.map(l => `<option value="${l}"${l === c0.lang ? ' selected' : ''}>${esc(LNAME[l])}</option>`).join('')}</select></label>
                ${ro ? '' : `<label>${esc(i18n('Exemple'))}<select data-cdg-exsel></select></label><button type="button" class="button small secondary" data-cdg-ex>${esc(i18n('Mettre l’exemple'))}</button>`}</div>
            <ul class="h-cdg-pc" data-cdg-pc>${LANGS.map(l => `<li data-l="${l}"${l === c0.lang ? ' class="is-on"' : ''}><b>${esc(LNAME[l])}</b> — ${esc(prosLine(l))}</li>`).join('')}</ul>
            <textarea class="h-cdg-src" data-cdg-src spellcheck="false" autocomplete="off" maxlength="${MAX_SRC}" aria-label="${esc(i18n('Le texte du diagramme'))}"${ro ? ' readonly' : ''}></textarea>
            <p class="h-cdg-err" data-cdg-err role="alert" hidden></p>
            ${ro ? '' : `<div class="h-cdg-row"><label>${esc(i18n('Quelles données ?'))}<select data-cdg-what>${opt(DATA, c0.follow || 'naissances')}</select></label><button type="button" class="button small secondary" data-cdg-data title="${esc(i18n('Des nombres de ta base, sans les personnes vivantes ni les fiches confidentielles'))}">⤓ ${esc(i18n('Insérer mes données'))}</button></div>
            <label class="ui-toggle"><input type="checkbox" data-cdg-follow${c0.follow ? ' checked' : ''}><i></i>${esc(i18n('Suivre les données (redessiné avec la base à chaque affichage)'))}</label>
            <div class="h-cdg-row"><button type="button" class="button small secondary" data-cdg-layout>📐 ${esc(i18n('Améliorer dans l’atelier de mise en page'))}</button></div>
            <details class="h-cdg-adv" data-cdg-adv><summary>⚙️ ${esc(i18n('Réglages avancés'))} ▸</summary><div class="h-cdg-grid">
                <label>${esc(i18n('Thème (Mermaid)'))}<select data-cdg-o="cdgTheme">${opt(THEMES, o0.cdgTheme || '')}</select></label>
                <label>${esc(i18n('Taille'))} <output data-cdg-sizeout>${esc(String(o0.cdgSize || 100))} %</output><input type="range" min="30" max="200" step="10" value="${esc(String(o0.cdgSize || 100))}" data-cdg-o="cdgSize"></label>
                <label>${esc(i18n('Police'))}<select data-cdg-o="cdgFont">${opt(FONTS, o0.cdgFont || '')}</select></label>
                <div data-cdg-color="cdgMain"><span>${esc(i18n('Couleur principale'))}</span></div>
                <div data-cdg-color="cdgLine"><span>${esc(i18n('Couleur des traits'))}</span></div>
            </div></details>`}`;
        pane.prepend(host);
        const ta = host.querySelector('[data-cdg-src]'), errBox = host.querySelector('[data-cdg-err]');
        ta.value = c0.src;
        const cur = () => { const s = api.spec(); if (!s.cdg || typeof s.cdg !== 'object') s.cdg = cdgOf(s); return s.cdg; };
        const fillEx = () => { const sel = host.querySelector('[data-cdg-exsel]'); if (sel) sel.innerHTML = EXAMPLES[cur().lang].map(([l], i) => `<option value="${i}">${esc(i18n(l))}</option>`).join(''); };
        const syncFollow = () => { const f = host.querySelector('[data-cdg-follow]'); if (f) { f.disabled = cur().lang !== 'vegalite'; f.checked = !!cur().follow && cur().lang === 'vegalite'; } };
        const syncLang = () => { host.querySelector('[data-cdg-lang]').value = cur().lang; host.querySelectorAll('[data-cdg-pc] li').forEach(li => li.classList.toggle('is-on', li.dataset.l === cur().lang)); fillEx(); syncFollow(); };
        syncLang();
        let t = 0;
        const changed = (now = false) => { clearTimeout(t); if (now) api.changed(); else t = setTimeout(() => api.changed(), 300); };
        const setCode = (lang, src, follow) => { const c = cur(); c.lang = lang; c.src = src; if (follow !== undefined) c.follow = follow; if (c.lang !== 'vegalite') c.follow = ''; texts[lang] = src; ta.value = src; syncLang(); changed(true); };
        const snapshot = () => clone(cur());
        const restore = b => { const c = cur(); Object.assign(c, b); texts[c.lang] = c.src; if (pane.isConnected) { ta.value = c.src; syncLang(); } api.changed(); };
        // l'erreur du dernier dessin, sous le code (en mots simples)
        const onDraw = (s, r) => { if (!host.isConnected) { listeners.delete(onDraw); return; } if (cdgOf(s).src !== cur().src) return; errBox.hidden = !r.err; errBox.textContent = r.err ? '⚠️ ' + r.err : ''; };
        listeners.add(onDraw);
        if (ro) return;
        ta.addEventListener('input', () => { cur().src = ta.value; texts[cur().lang] = ta.value; changed(); });
        ta.addEventListener('keydown', e => { if (e.key === 'Tab' && !e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); ta.setRangeText('  ', ta.selectionStart, ta.selectionEnd, 'end'); ta.dispatchEvent(new Event('input')); } });
        host.querySelector('[data-cdg-lang]').addEventListener('change', e => { const l = e.target.value; if (!LANGS.includes(l) || l === cur().lang) return; const before = snapshot(); texts[before.lang] = before.src; setCode(l, texts[l] ?? EXAMPLES[l][0][1]);
            A()?.undoToast?.(i18n('Langage : {l}', {l: LNAME[l]}), {undo: () => restore(before)}); });
        host.querySelector('[data-cdg-ex]').addEventListener('click', () => { const ex = EXAMPLES[cur().lang][Number(host.querySelector('[data-cdg-exsel]').value) || 0]; if (!ex || ex[1] === ta.value) return; const before = snapshot(); setCode(cur().lang, ex[1]);
            A()?.undoToast?.(i18n('Exemple mis'), {undo: () => restore(before)}); });
        host.querySelector('[data-cdg-data]').addEventListener('click', async e => {
            const b = e.currentTarget, what = host.querySelector('[data-cdg-what]').value; b.disabled = true;
            try { const json = await SD().myData(what), before = snapshot(); setCode('vegalite', json, host.querySelector('[data-cdg-follow]')?.checked ? what : '');
                A()?.undoToast?.(i18n('Tes données sont dans le diagramme'), {undo: () => restore(before)}); }
            catch (err) { toast(err?.message || String(err), 'error'); } finally { b.disabled = false; }
        });
        host.querySelector('[data-cdg-follow]').addEventListener('change', e => { const c = cur(); c.follow = e.target.checked && c.lang === 'vegalite' ? host.querySelector('[data-cdg-what]').value : ''; changed(true); });
        host.querySelector('[data-cdg-what]').addEventListener('change', e => { const c = cur(); if (c.follow) { c.follow = e.target.value; changed(true); } });
        host.querySelector('[data-cdg-layout]').addEventListener('click', () => {
            const svg = pane.closest('.h-dg-dlg')?.querySelector('[data-dg-preview] svg'); if (!svg || svg.querySelector('[data-cdg-wait]')) return toast(i18n('Le diagramme ne se dessine pas encore.'), 'error');
            const title = String(api.spec().o?.title || api.name?.() || i18n('Diagramme en code'));
            SD()?.toLayout?.(title, new XMLSerializer().serializeToString(svg), '');
        });
        // ⚙️ Réglages avancés : thème, taille, police ; les couleurs avec le sélecteur de l'app (UI.colorField)
        host.querySelectorAll('[data-cdg-o]').forEach(el => el.addEventListener(el.type === 'range' ? 'input' : 'change', () => {
            const k = el.dataset.cdgO, v = el.type === 'range' ? Number(el.value) : el.value; if (k === 'cdgSize') host.querySelector('[data-cdg-sizeout]').textContent = `${v} %`;
            api.set({[k]: k === 'cdgSize' && v === 100 ? '' : v}); }));
        host.querySelectorAll('[data-cdg-color]').forEach(box => {
            const k = box.dataset.cdgColor; if (!UI()?.colorField) return;
            const f = UI().colorField({value: api.spec().o?.[k] || '', allowNone: true, compact: false}); f.input.dataset.cdgColorIn = k; f.setAttribute('aria-label', box.textContent.trim());
            box.appendChild(f); f.input.addEventListener('change', () => api.set({[k]: HEX.test(f.input.value) ? f.input.value : ''}));
        });
    }
    /** « 📊 Partir des données » : ⤓ Insérer mes données, et les suivre */
    const fromApp = {
        html: spec => { const c = cdgOf(spec); return `<div class="h-dg-app" data-cdg-app><h4>⤓ ${esc(i18n('Insérer mes données'))}</h4><p class="muted">${esc(i18n('Un graphique Vega-Lite avec des nombres de ta base, sans les personnes vivantes ni les fiches confidentielles. Tu peux ensuite retoucher le code dans l’onglet Données.'))}</p>
            <label>${esc(i18n('Graphique'))}<select data-cdg-appwhat>${DATA.map(([k, l]) => `<option value="${k}"${k === (c.follow || 'naissances') ? ' selected' : ''}>${esc(i18n(l))}</option>`).join('')}</select></label>
            <label class="ui-toggle"><input type="checkbox" data-cdg-appfollow${c.follow ? ' checked' : ''}><i></i>${esc(i18n('Suivre les données (redessiné avec la base à chaque affichage)'))}</label>
            ${kiosk() ? '' : `<button type="button" class="button small" data-cdg-appgo>⤓ ${esc(i18n('Insérer mes données'))}</button>`}</div>`; },
        bind: (pane, {spec, apply}) => {
            pane.querySelector('[data-cdg-appgo]')?.addEventListener('click', async e => {
                const b = e.currentTarget, what = pane.querySelector('[data-cdg-appwhat]').value, follow = pane.querySelector('[data-cdg-appfollow]').checked; b.disabled = true;
                try { const json = await SD().myData(what), s = spec(), before = clone(s.cdg || null); s.cdg = {lang: 'vegalite', src: json, follow: follow ? what : ''}; apply(s);
                    A()?.undoToast?.(i18n('Tes données sont dans le diagramme'), {undo: () => { const s2 = spec(); if (before) s2.cdg = before; else delete s2.cdg; apply(s2); }}); }
                catch (err) { toast(err?.message || String(err), 'error'); } finally { b.disabled = false; }
            });
        },
    };

    const OPTIONS = [C('cdgTheme', 'Thème (Mermaid)', 'select', {choices: THEMES}), C('cdgSize', 'Taille de l’image', 'range', {unit: '%', min: 30, max: 200, step: 10, def: 100}),
        C('cdgFont', 'Police', 'select', {choices: FONTS}), C('cdgMain', 'Couleur principale', 'color', {def: '#4e79a7'}), C('cdgLine', 'Couleur des traits', 'color', {def: '#333333'})];
    if (!K[KIND]) K[KIND] = {icon: '📈', label: 'Diagramme en code (Mermaid, Vega-Lite, Graphviz)', group: 'Schémas', render, resolve, dataPane, fromApp, dataSig: s => `${cdgOf(s).lang}\u0001${s.__cdgSrc ?? cdgOf(s).src}`, noLegend: true, noSheet: true, noCrit: true, vector: true,
        multi: false, multiWhy: 'Un diagramme écrit en code : ses données sont celles du code (ou « ⤓ Insérer mes données »).',
        help: 'Un schéma ou un graphique écrit en texte : Mermaid (schémas, organigrammes, frises), Vega-Lite (graphiques de données) ou Graphviz DOT (graphes et arbres). Le code à gauche, le dessin à droite ; « ⤓ Insérer mes données » met des nombres de ta base, sans les personnes vivantes ni les fiches confidentielles.',
        grids: [], options: OPTIONS,
        sample: () => ({o: {title: i18n('Une famille (exemple inventé)')}, cdg: {lang: 'mermaid', src: EXAMPLES.mermaid[0][1], follow: ''}}),
        describe: spec => i18n('Diagramme écrit en {lang}.', {lang: LNAME[cdgOf(spec).lang]})};

    /* ═════════ L'onglet « </> Code » de tous les diagrammes ═════════ */
    const HIDE_TOP = new Set(['live', 'crit', 'dgq', 'mq', 'dataRecipe', 'story']); // la source (réglée dans 📊 Partir des données) et le récit : gardés tels quels
    const HIDE_KEY = /^(pid|person_id|personId|ids|people_ids|fid|family_id)$/;
    const hiddenKey = k => k.startsWith('__') || HIDE_KEY.test(k);
    /** ce que montre le code : sans numéro de personne, sans réglage interne */
    function viewOf(spec) {
        const strip = (v, d = 0) => { if (d > 8 || v === null || typeof v !== 'object') return v; if (Array.isArray(v)) return v.map(x => strip(x, d + 1));
            const out = {}; Object.entries(v).forEach(([k, x]) => { if (!hiddenKey(k)) out[k] = strip(x, d + 1); }); return out; };
        const out = {kind: spec.kind};
        Object.entries(spec || {}).forEach(([k, v]) => { if (k === 'kind' || HIDE_TOP.has(k) || hiddenKey(k)) return; out[k] = strip(v); });
        return out;
    }
    const optDefs = kind => { const m = new Map(); [...(R.COMMON || []), ...(K[kind]?.options || [])].forEach(o => { if (o && o.k && !m.has(o.k)) m.set(o.k, o); }); return m; };
    /** un réglage vérifié avec sa définition → [valeur, avertissement] ; valeur undefined : ignoré */
    function checkOpt(def, v, k) {
        const W = msg => [undefined, i18n('« {k} » : {m} — ignoré.', {k, m: msg})];
        if (v === '' || v === null) return [v === null ? undefined : '', ''];
        if (def.type === 'select') { let ch = []; try { ch = (def.choices || (typeof def.groups === 'function' ? [] : [])).map(c => String(c[0])); } catch (_) { ch = []; } if (!ch.length || ch.includes(String(v))) return [v, '']; return W(i18n('choix possibles : {c}', {c: ch.map(x => x || '« »').slice(0, 12).join(', ')})); }
        if (def.type === 'check') { if (typeof v === 'boolean') return [v, '']; return W(i18n('il faut true ou false')); }
        if (def.type === 'number' || def.type === 'range') { const n = Number(v); if (!Number.isFinite(n)) return W(i18n('il faut un nombre')); let x = n, warn = '';
            if (Number.isFinite(def.min) && x < def.min) { x = def.min; warn = i18n('« {k} » ramené à {v} (le minimum).', {k, v: x}); } if (Number.isFinite(def.max) && x > def.max) { x = def.max; warn = i18n('« {k} » ramené à {v} (le maximum).', {k, v: x}); } return [x, warn]; }
        if (def.type === 'color') { if (typeof v === 'string' && /^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(v)) return [v, '']; return W(i18n('il faut une couleur comme #1f4e79')); }
        if (typeof v === 'object') return W(i18n('il faut un texte'));
        return [String(v).slice(0, 4000), ''];
    }
    const scalarOk = v => v === null || ['string', 'number', 'boolean'].includes(typeof v);
    /** le code lu → {spec, warns} ou {err} ; old : le diagramme d'avant (ses parties cachées sont gardées) */
    function fromCode(text, old) {
        const src = String(text || '');
        if (src.length > 1500000) return {err: i18n('Ce code est trop long : {n} caractères au plus.', {n: '1 500 000'})};
        let j; try { j = JSON.parse(src); } catch (e) {
            const m = String(e?.message || ''), pos = /position\s+(\d+)/i.exec(m), lc = /line\s+(\d+)\s+column\s+(\d+)/i.exec(m);
            let line = 0, col = 0; if (lc) { line = Number(lc[1]); col = Number(lc[2]); } else if (pos) { const before = src.slice(0, Number(pos[1])).split('\n'); line = before.length; col = before.at(-1).length + 1; }
            return {err: line ? i18n('Le code n’est pas du JSON valide (ligne {l}, colonne {c}) : vérifie les virgules, les guillemets " " et les accolades { }.', {l: line, c: col}) : i18n('Le code n’est pas du JSON valide : vérifie les virgules, les guillemets " " et les accolades { }.')};
        }
        if (!j || typeof j !== 'object' || Array.isArray(j)) return {err: i18n('Le code doit être un objet entre accolades { }.')};
        const warns = [], kind = typeof j.kind === 'string' && K[j.kind] ? j.kind : old.kind;
        if (j.kind !== undefined && j.kind !== kind) warns.push(i18n('« kind » : « {v} » n’est pas un type de diagramme — ignoré.', {v: String(j.kind).slice(0, 40)}));
        const kd = K[kind], gridKeys = new Set((kd?.grids || []).map(g => g.key)), out = {kind};
        // les parties cachées (source, récit, numéros internes) : gardées telles quelles
        Object.entries(old).forEach(([k, v]) => { if (HIDE_TOP.has(k) || hiddenKey(k)) out[k] = clone(v); });
        const keepHidden = (nv, ov, d = 0) => { if (d > 8 || !nv || typeof nv !== 'object' || !ov || typeof ov !== 'object') return nv;
            if (Array.isArray(nv)) return nv.map((x, i) => keepHidden(x, Array.isArray(ov) ? ov[i] : undefined, d + 1));
            Object.entries(ov).forEach(([k, v]) => { if (hiddenKey(k) && !(k in nv)) nv[k] = clone(v); }); Object.keys(nv).forEach(k => { if (!hiddenKey(k)) nv[k] = keepHidden(nv[k], ov[k], d + 1); }); return nv; };
        Object.entries(j).forEach(([k, v]) => {
            if (k === 'kind') return;
            if (HIDE_TOP.has(k) || hiddenKey(k)) { warns.push(i18n('« {k} » se règle dans 📊 Partir des données — ignoré.', {k})); return; }
            if (k === 'o') {
                if (!v || typeof v !== 'object' || Array.isArray(v)) { warns.push(i18n('« o » doit être un objet { } — ignoré.')); out.o = clone(old.o || {}); return; }
                const defs = optDefs(kind), oldO = old.o || {}; out.o = {};
                Object.entries(oldO).forEach(([ok, ov]) => { if (hiddenKey(ok)) out.o[ok] = clone(ov); });
                Object.entries(v).forEach(([ok, ov]) => {
                    if (hiddenKey(ok)) return;
                    const def = defs.get(ok);
                    if (def) { const [x, w] = checkOpt(def, ov, ok); if (w) warns.push(w); if (x !== undefined) out.o[ok] = x; else if (ok in oldO) out.o[ok] = clone(oldO[ok]); return; }
                    if (ok in oldO) { out.o[ok] = keepHidden(clone(ov), oldO[ok]); return; } // un réglage de ⚙️ Personnaliser déjà là (style, annotations…)
                    warns.push(i18n('« o.{k} » n’est pas un réglage de ce diagramme — ignoré.', {k: ok}));
                });
                return;
            }
            if (gridKeys.has(k) || (k in old && Array.isArray(old[k]))) {
                if (!Array.isArray(v)) { warns.push(i18n('« {k} » doit être une liste [ ] — ignoré.', {k})); if (k in old) out[k] = clone(old[k]); return; }
                let bad = 0; const rows = v.slice(0, 20000).filter(r => { const ok = r && typeof r === 'object' && !Array.isArray(r); if (!ok) bad++; return ok; })
                    .map(r => { const x = {}; Object.entries(r).forEach(([rk, rv]) => { if (hiddenKey(rk)) return; if (scalarOk(rv)) x[rk] = rv; else if (rv && typeof rv === 'object') x[rk] = clone(rv); }); return x; });
                if (bad) warns.push(i18n('« {k} » : {n} lignes qui ne sont pas des objets { } — ignorées.', {k, n: bad}));
                out[k] = keepHidden(rows, old[k]); return;
            }
            if (k in old) { out[k] = keepHidden(clone(v), old[k]); return; }
            if (kind === KIND && k === 'cdg') { out[k] = v; return; }
            warns.push(i18n('« {k} » n’est pas connu pour ce diagramme — ignoré.', {k}));
        });
        if (!out.o) out.o = clone(old.o || {});
        if (kind === KIND) { const c = cdgOf(out); if (out.cdg && (typeof out.cdg !== 'object' || typeof out.cdg.src !== 'string')) warns.push(i18n('« cdg » : il faut {lang, src} — remis comme avant.')); out.cdg = out.cdg && typeof out.cdg === 'object' && typeof out.cdg.src === 'string' ? {lang: c.lang, src: c.src.slice(0, MAX_SRC), follow: c.follow} : cdgOf(old); }
        return {spec: out, warns};
    }
    const codeOf = spec => JSON.stringify(viewOf(spec), null, 2);
    /** l'onglet : api = l'api de l'éditeur (spec, setSpec, changed, repaint) */
    function tabPane(pane, api) {
        css();
        const ro = kiosk(), spec = api.spec();
        pane.innerHTML = `<div class="h-dgc" data-dgc><h4>&lt;/&gt; ${esc(i18n('Le diagramme en code'))}</h4>
            <p class="ui-hint">${esc(i18n('Tout le diagramme en JSON : le type, les réglages (o) et les données. Change le code : les autres onglets suivent ; change un onglet : le code suit. Ce qui n’est pas connu est ignoré.'))}</p>
            ${spec.live || spec.crit || spec.dgq ? `<p class="muted">🔄 ${esc(i18n('La source des données se règle dans 📊 Partir des données : elle n’est pas dans le code, et reste comme elle est.'))}</p>` : ''}
            <textarea class="h-dgc-src" data-dgc-src spellcheck="false" autocomplete="off" aria-label="${esc(i18n('Le diagramme en code (JSON)'))}"${ro ? ' readonly' : ''}></textarea>
            <p class="h-dgc-err" data-dgc-err role="alert" hidden></p><p class="h-dgc-warn" data-dgc-warn hidden></p>
            ${ro ? '' : `<div class="h-cdg-row"><button type="button" class="button small secondary" data-dgc-copy>📋 ${esc(i18n('Copier le code'))}</button><button type="button" class="button small secondary" data-dgc-reset>↺ ${esc(i18n('Reprendre le code du diagramme'))}</button></div>`}</div>`;
        const ta = pane.querySelector('[data-dgc-src]'), errB = pane.querySelector('[data-dgc-err]'), warnB = pane.querySelector('[data-dgc-warn]');
        ta.value = codeOf(spec); ta.dataset.dgcShown = ta.value;
        if (ro) return;
        let t = 0, burst = null;
        const apply = () => {
            const r = fromCode(ta.value, api.spec());
            errB.hidden = !r.err; errB.textContent = r.err ? '⚠️ ' + r.err : '';
            warnB.hidden = !r.warns?.length; warnB.textContent = r.warns?.length ? '⚠️ ' + r.warns.join('\n') : '';
            if (r.err) return;
            const kindChanged = r.spec.kind !== api.spec().kind;
            if (JSON.stringify(r.spec) === JSON.stringify(api.spec())) return;
            api.setSpec(r.spec); ta.dataset.dgcShown = ta.value;
            if (kindChanged) api.repaint?.();
        };
        ta.addEventListener('focus', () => { burst = clone(api.spec()); });
        ta.addEventListener('input', () => { clearTimeout(t); t = setTimeout(apply, 450); });
        ta.addEventListener('blur', () => { clearTimeout(t); apply(); const b = burst; burst = null;
            if (b && JSON.stringify(b) !== JSON.stringify(api.spec())) A()?.undoToast?.(i18n('Code appliqué au diagramme'), {undo: () => { api.setSpec(b); if (b.kind !== api.spec().kind) api.repaint?.(); else if (ta.isConnected && document.activeElement !== ta) { ta.value = codeOf(b); ta.dataset.dgcShown = ta.value; } }}); });
        ta.addEventListener('keydown', e => { if (e.key === 'Tab' && !e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); ta.setRangeText('  ', ta.selectionStart, ta.selectionEnd, 'end'); ta.dispatchEvent(new Event('input')); } });
        pane.querySelector('[data-dgc-copy]').addEventListener('click', async () => { try { await navigator.clipboard.writeText(ta.value); toast(i18n('Code copié.')); } catch (_) { ta.select(); } });
        pane.querySelector('[data-dgc-reset]').addEventListener('click', () => { const before = ta.value; ta.value = codeOf(api.spec()); ta.dataset.dgcShown = ta.value; errB.hidden = warnB.hidden = true;
            if (before !== ta.value) A()?.undoToast?.(i18n('Code repris du diagramme'), {undo: () => { ta.value = before; }}); });
    }
    /** après un dessin (un onglet, la souris dans l'aperçu…) : le code suit, sauf pendant qu'on l'écrit */
    function sync(pane, spec) {
        const ta = pane?.querySelector?.('[data-dgc-src]'); if (!ta || document.activeElement === ta) return;
        if (ta.value !== ta.dataset.dgcShown) return; // une modification pas encore appliquée (code faux) : on ne l'écrase pas
        const v = codeOf(spec); if (v !== ta.value) { ta.value = v; ta.dataset.dgcShown = v; }
    }
    ext.diagramCodeTab = {pane: tabPane, sync, viewOf, fromCode, codeOf};
    ext.diagramCode = {KIND, LANGS, EXAMPLES, cdgOf, styled, mermaidCfg, frErr, resolve, render, forget: () => { dataMem.clear(); }, cache};
})();
