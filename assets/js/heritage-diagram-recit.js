/* LCNDA — 📖 Récit défilant avec des diagrammes (maquette VALIDÉE : docs/design/recit-et-description.html, partie 1).
 *  Existait déjà pour les cartes seulement : la « Carte-récit » des Cartes à dessiner (heritage-carte-libre-v2b.js, outil v2b-story).
 *  Sa lecture (le texte qui défile, le dessin qui suit, ◀ ▶, plein écran) et sa page HTML sans script sont maintenant ici, communes
 *  (ext.storyKit) : la Carte-récit s'en sert, et chaque diagramme aussi.
 *  Un récit = des étapes ; une étape = un titre, un texte, et ce que fait le diagramme :
 *   Tout montrer · Mettre en avant… (des lignes ou des séries ; le reste en gris) · Zoomer sur… (de telle ligne à telle ligne) ·
 *   Filtrer sur… (une série, ou les lignes qui contiennent un mot) · Changer de diagramme… (un autre de mes diagrammes).
 *  Gardé DANS le diagramme (spec.story = {steps, o}) : enregistré avec lui (lib/diagrams.php, rien de neuf côté serveur).
 *  Entrées : ⋯ d'un diagramme (📈 Diagrammes) « 📖 Faire un récit défilant » ; dans l'éditeur, « 📖 Récit défilant » ; Graphiques →
 *  Mes diagrammes ; tout autre outil (affiche de données…) : ext.diagramRecit.open({name, getSpec, save}).
 *  Lire : dans l'app (le cadre qui défile, IntersectionObserver, dessin collé en haut, fondu ; sans fondu si « Réduire les animations »),
 *  « ▶ Lire en plein écran », « ⤓ Page HTML à part » (sans aucun script, un dessin figé par étape, sans les personnes vivantes ni
 *  confidentielles : les données sont relues comme pour tout export, resolveLive(spec, {share: true})).
 *  Dans l'app, le récit suit les données (relu à l'ouverture et quand elles changent : lcnda:data-changed).
 *  Mode consultation, invité du réseau : lire et exporter seulement (comme les autres exports des diagrammes), rien à modifier.
 *  ⚙️ Réglages avancés : vitesse des transitions, place du texte (à gauche, à droite, par-dessus), police, couleurs (UI.colorField).
 *  📐 Améliorer dans l'atelier de mise en page : une page par étape (titre, dessin, texte), modifiable.
 *  API : ext.storyKit = {play, scroller, pageHtml, clean} ; ext.diagramRecit = {open, openFor, stepSpec, stepsOf, renderSteps, exportHtml, menuItems}.
 *  Textes : assets/i18n/src/recit-description.tsv. Essai : tests/test-recit-description.js
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const T = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? String(v[k]) : m)));
    const A = () => root.LCNDA_APP || {};
    const UI = () => root.LCNDA_UI || {};
    const R = () => ext.diagramRender;
    const I = () => ext.diagramsInternals || {};
    const hasDom = typeof document !== 'undefined' && typeof document.querySelectorAll === 'function' && typeof document.createElement === 'function';
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const clone = v => JSON.parse(JSON.stringify(v ?? null));
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const fold = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
    const toast = (m, k) => A().toast?.(m, k);
    const kiosk = () => hasDom && !!(document.body?.classList?.contains('is-kiosk') || document.documentElement?.classList?.contains('base-readonly') || A().state?.kiosk || root.LCNDA_GUEST);
    const undo = (msg, fn) => (A().undoToast ? A().undoToast(msg, {undo: fn}) : toast(msg));
    const calm = () => { try { return !!root.matchMedia?.('(prefers-reduced-motion: reduce)').matches; } catch (_) { return false; } };
    const HEX = /^#[0-9a-f]{6}$/i;
    const GREY = '#c8ccd4';
    const MAX_STEPS = 40;

    /* ═════════ les réglages du récit ═════════ */
    const SPEEDS = {slow: 900, normal: 450, fast: 180, off: 0};
    const FONTS = {'': 'system-ui, -apple-system, Segoe UI, sans-serif', serif: 'Georgia, Cambria, "Times New Roman", serif', round: '"Trebuchet MS", Verdana, sans-serif', mono: 'ui-monospace, Menlo, Consolas, monospace'};
    const optsOf = story => { const o = story?.o && typeof story.o === 'object' ? story.o : {};
        return {speed: SPEEDS[o.speed] !== undefined ? o.speed : 'normal', pos: ['left', 'right', 'over'].includes(o.pos) ? o.pos : 'left', font: FONTS[o.font] ? o.font : '',
            bg: HEX.test(o.bg || '') ? o.bg : '', fg: HEX.test(o.fg || '') ? o.fg : '', acc: HEX.test(o.acc || '') ? o.acc : ''}; };
    const ACTS = [['all', 'Tout montrer'], ['hi', 'Mettre en avant…'], ['zoom', 'Zoomer sur…'], ['filter', 'Filtrer sur…'], ['swap', 'Changer de diagramme…']];
    const cleanStep = s => ({id: String(s?.id || 's' + Math.random().toString(36).slice(2, 8)).slice(0, 24), title: String(s?.title ?? '').slice(0, 120), text: String(s?.text ?? '').slice(0, 2000),
        act: ACTS.some(a => a[0] === s?.act) ? s.act : 'all', sel: Array.isArray(s?.sel) ? s.sel.map(x => String(x).slice(0, 80)).slice(0, 60) : [],
        from: Number.isFinite(Number(s?.from)) ? Math.max(0, Math.round(Number(s.from))) : 0, to: Number.isFinite(Number(s?.to)) && s?.to !== '' && s?.to !== null ? Math.max(0, Math.round(Number(s.to))) : null,
        ser: s?.ser === '' || s?.ser === null || s?.ser === undefined ? '' : String(Math.max(0, Math.round(Number(s.ser) || 0))), q: String(s?.q ?? '').slice(0, 80), dg: Number(s?.dg) > 0 ? Number(s.dg) : 0});
    const stepsOf = spec => (Array.isArray(spec?.story?.steps) ? spec.story.steps : []).slice(0, MAX_STEPS).map(cleanStep);

    /* ═════════ ce que fait le diagramme à une étape ═════════ */
    const gridOf = s => R()?.KINDS?.[s?.kind]?.grids?.[0] || null;
    const labelKey = s => { const g = gridOf(s), c = (g?.cols || []).find(x => (!x.type || x.type === 'text') && x.k !== 'note'); if (c) return c.k; const r = (s?.rows || [])[0] || {}; return 'label' in r ? 'label' : 'name' in r ? 'name' : 'word' in r ? 'word' : 'label'; };
    const rowsKey = s => gridOf(s)?.key || 'rows';
    /** les noms qu'on peut mettre en avant : les séries (s'il y en a plusieurs), puis les lignes */
    function namesOf(s) {
        const out = [], seen = new Set(), add = v => { const t = String(v ?? '').trim(); if (!t || t.length > 80 || seen.has(fold(t))) return; seen.add(fold(t)); out.push(t); };
        const ser = Array.isArray(s?.series) ? s.series : []; if (ser.length > 1) ser.forEach(x => add(x?.name));
        const lk = labelKey(s); (Array.isArray(s?.[rowsKey(s)]) ? s[rowsKey(s)] : []).slice(0, 300).forEach(r => add(r?.[lk]));
        return out.slice(0, 120);
    }
    const rowLabels = s => { const lk = labelKey(s); return (Array.isArray(s?.[rowsKey(s)]) ? s[rowsKey(s)] : []).map((r, i) => String(r?.[lk] ?? '').trim() || T('Ligne {n}', {n: i + 1})); };
    /** le diagramme de base → celui de l'étape (une copie ; jamais d'écriture dans la base) */
    function stepSpec(base, st0) {
        const s = clone(base), st = cleanStep(st0); if (!s || !st.act || st.act === 'all' || st.act === 'swap') return s;
        const key = rowsKey(s), g = gridOf(s), lk = labelKey(s), rows = Array.isArray(s[key]) ? s[key] : [], ser = Array.isArray(s.series) ? s.series : [];
        const pal = (R()?.PALETTES?.[s.o?.palette] || R()?.PALETTES?.vive || ['#2f6bff']).slice();
        if (st.act === 'hi') {
            const sel = new Set(st.sel.map(fold)); if (!sel.size) return s;
            const serHit = ser.length > 1 && ser.some(x => sel.has(fold(x?.name)));
            if (serHit) s.series = ser.map((x, j) => ({...x, color: sel.has(fold(x?.name)) ? (x?.color || pal[j % pal.length]) : GREY}));
            else s[key] = rows.map((r, i) => (r && typeof r === 'object' ? {...r, color: sel.has(fold(r[lk])) ? (r.color || pal[i % pal.length]) : GREY} : r));
            s.o = {...(s.o || {}), dgrHi: st.sel.slice(0, 12)};
        } else if (st.act === 'zoom' && rows.length) {
            const a = clamp(st.from, 0, rows.length - 1), b = clamp(st.to === null ? rows.length - 1 : st.to, a, rows.length - 1);
            s[key] = rows.slice(a, b + 1);
        } else if (st.act === 'filter') {
            if (st.ser !== '' && g?.series && ser.length > 1) { const j = clamp(Number(st.ser), 0, ser.length - 1);
                s.series = [ser[j]]; s[key] = rows.map(r => { const o = {...r}; ser.forEach((_, k) => { delete o['s' + k]; }); o.s0 = r?.['s' + j]; return o; });
                const nm = String(ser[j]?.name || '').trim(); if (nm) s.o = {...(s.o || {}), subtitle: [s.o?.subtitle, nm].filter(Boolean).join(' · ')}; } // une seule série : pas de légende, son nom en sous-titre
            if (st.q) { const q = fold(st.q); s[key] = (s[key] || []).filter(r => r && Object.values(r).some(v => (typeof v === 'string' || typeof v === 'number') && fold(v).includes(q))); }
        }
        return s;
    }

    /** mettre en avant des lignes d'un dessin à plusieurs séries (la couleur y est celle de la série) : les formes des autres lignes
     *  (reconnues à leur bulle <title>« ligne — série : … »</title>) passent en transparence */
    function dimRows(svg, s, st0) {
        const st = cleanStep(st0); if (st.act !== 'hi' || !st.sel.length || typeof svg !== 'string') return svg;
        const ser = Array.isArray(s?.series) ? s.series : []; if (ser.length < 2 || ser.some(x => st.sel.some(v => fold(v) === fold(x?.name)))) return svg; // une série choisie : déjà en couleur
        const sel = new Set(st.sel.map(fold)), others = new Set(rowLabels(s).map(fold).filter(l => l && !sel.has(l))); if (!others.size) return svg;
        const unesc = v => String(v).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
        return svg.replace(/<(rect|path|circle|polygon|ellipse)\b((?:(?!\/?>)[^>])*)>(\s*<title>)([^<]*)<\/title>/g, (m, tg, at, open, txt) => {
            const lab = fold(unesc(txt).split(/ — | : /)[0]); return others.has(lab) && !/\sopacity=/.test(at) ? `<${tg}${at} opacity=".22">${open}${txt}</title>` : m; });
    }

    /* ═════════ ext.storyKit : la lecture commune (Carte-récit, diagrammes) ═════════ */
    const paras = t => String(t || '').split(/\n+/).map(x => x.trim()).filter(Boolean).map(p => `<p>${esc(p)}</p>`).join('');
    /** un dessin SVG sûr pour une page à part : ni script, ni gestionnaire d'événement, ni adresse extérieure */
    function clean(svg) {
        return String(svg || '').replace(/<(script|foreignObject|iframe|object|embed|noscript|template)\b[\s\S]*?<\/\1\s*>/gi, '').replace(/<\/?(?:script|foreignObject|iframe|object|embed|meta|link|base|frame|frameset|noscript|template)\b[^>]*>/gi, '')
            .replace(/[\s/]on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, ' ').replace(/\s(?:srcdoc|src|data|action|formaction)\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '').replace(/@import\b[^;]*;?/gi, '').replace(/\s(?:xlink:)?href\s*=\s*"(?!data:|#)[^"]*"/gi, '').replace(/\s(?:xlink:)?href\s*=\s*'(?!data:|#)[^']*'/gi, '')
            .replace(/url\((?!["']?(?:#|data:))[^)]*\)/gi, 'none').replace(/javascript:/gi, '');
    }
    const cssVars = o => `--st-bg:${o.bg || 'var(--card-bg,#fff)'};--st-fg:${o.fg || 'var(--ink,#111)'};--st-acc:${o.acc || 'var(--blue,#2f6bff)'};--st-font:${FONTS[o.font] || FONTS['']};--st-ms:${SPEEDS[o.speed] ?? 450}ms`;
    /** le cadre qui défile : le texte à côté (ou par-dessus), le dessin collé en haut, qui suit l'étape la plus visible */
    function scroller(box, {steps, render, o = {}, onStep = null, rootIsBox = true}) {
        const O = {...optsOf({o}), ...o};
        box.classList.add('st-scroll', 'st-pos-' + O.pos); box.setAttribute('style', cssVars(O));
        box.innerHTML = `<figure class="st-fig" aria-live="polite"><div class="st-svg" data-st-svg></div><figcaption class="st-cap" data-st-cap></figcaption></figure>
            <div class="st-steps">${steps.map((s, i) => `<section class="st-step" data-i="${i}" tabindex="0"><h3><span class="st-n">${i + 1}</span> ${esc(s.title || T('Étape {n}', {n: i + 1}))}</h3>${paras(s.text)}</section>`).join('')}<p class="st-end muted">${esc(T('Fin du récit.'))}</p></div>`;
        let at = -1, tok = 0;
        const fig = box.querySelector('[data-st-svg]'), cap = box.querySelector('[data-st-cap]');
        const show = async (i, force = false) => {
            if ((!force && i === at) || i < 0 || i >= steps.length) return; at = i; const my = ++tok;
            box.querySelectorAll('.st-step').forEach(x => x.classList.toggle('is-on', +x.dataset.i === i));
            cap.textContent = T('Étape {n} sur {t}', {n: i + 1, t: steps.length}); onStep?.(i);
            let svg = ''; try { svg = await render(i); } catch (e) { console.error(e); svg = `<p class="muted">${esc(e.message || String(e))}</p>`; }
            if (my !== tok) return;
            const ms = calm() || O.speed === 'off' ? 0 : (SPEEDS[O.speed] ?? 450);
            if (!ms || !fig.innerHTML) { fig.innerHTML = svg; return; }
            fig.style.transition = `opacity ${Math.round(ms / 2)}ms ease`; fig.style.opacity = '0';
            setTimeout(() => { if (my !== tok) return; fig.innerHTML = svg; fig.style.opacity = '1'; }, Math.round(ms / 2));
        };
        let io = null;
        if (typeof IntersectionObserver === 'function') {
            io = new IntersectionObserver(es => { const v = es.filter(x => x.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0]; if (v) show(+v.target.dataset.i); },
                {root: rootIsBox ? box : null, rootMargin: '-35% 0px -45% 0px', threshold: [0, .25, .6]});
            box.querySelectorAll('.st-step').forEach(x => io.observe(x));
        }
        box.addEventListener('focusin', e => { const s = e.target.closest?.('.st-step'); if (s) show(+s.dataset.i); });
        const go = i => { const j = clamp(i, 0, steps.length - 1), el = box.querySelector(`.st-step[data-i="${j}"]`); try { el?.scrollIntoView({block: 'center', behavior: calm() ? 'auto' : 'smooth'}); } catch (_) {} show(j); };
        if (steps.length) show(0);
        return {show, go, at: () => at, redraw: () => show(Math.max(0, at), true), stop: () => io?.disconnect()};
    }
    /** ▶ Lire en plein écran : une fenêtre qui prend tout l'écran ; ◀ ▶, flèches du clavier, Échap pour sortir */
    function play({title = '', steps = [], render, o = {}, cls = ''} = {}) {
        if (!steps.length) { toast(T('Ajoute d’abord une étape.'), 'error'); return null; }
        const dg = document.createElement('dialog'); dg.className = `modal st-play ${cls}`.trim(); document.body.appendChild(dg);
        dg.innerHTML = `<div class="st-play-in"><header class="st-play-head"><h2>📖 ${esc(title || T('Récit'))}</h2><button type="button" class="button small" data-st-close>${esc(T('Fermer'))}</button></header>
            <div class="st-play-box" data-st-box></div>
            <div class="st-play-bar"><button type="button" class="button small secondary" data-st-prev aria-label="${esc(T('Étape précédente'))}">◀</button><span data-st-pos>1 / ${steps.length}</span><button type="button" class="button small secondary" data-st-next aria-label="${esc(T('Étape suivante'))}">▶</button></div></div>`;
        dg.showModal();
        const sc = scroller(dg.querySelector('[data-st-box]'), {steps, render, o, onStep: i => { dg.querySelector('[data-st-pos]').textContent = `${i + 1} / ${steps.length}`; }});
        dg.addEventListener('click', e => { if (e.target.closest('[data-st-close]')) dg.close(); if (e.target.closest('[data-st-prev]')) sc.go(sc.at() - 1); if (e.target.closest('[data-st-next]')) sc.go(sc.at() + 1); });
        dg.addEventListener('keydown', e => { if (['ArrowRight', 'PageDown', 'ArrowDown'].includes(e.key) && !e.target.closest('input,textarea,select')) { e.preventDefault(); sc.go(sc.at() + 1); }
            if (['ArrowLeft', 'PageUp', 'ArrowUp'].includes(e.key) && !e.target.closest('input,textarea,select')) { e.preventDefault(); sc.go(sc.at() - 1); } });
        dg.addEventListener('close', () => { sc.stop(); dg.remove(); });
        dg._story = sc; return dg;
    }
    /** ⤓ la page HTML à part : sans aucun script, un dessin figé par étape ; le dessin reste collé pendant qu'on lit son texte */
    function pageHtml({title = '', parts = [], o = {}, lang = 'fr', note = ''} = {}) {
        const O = optsOf({o}), bg = O.bg || '#ffffff', fg = O.fg || '#111111', acc = O.acc || '#2f6bff', font = FONTS[O.font] || FONTS[''];
        const dark = !O.bg && !O.fg ? '@media (prefers-color-scheme:dark){body{background:#16181d;color:#f1f3f6}.t{background:#1f232b;border-color:#f1f3f6}h1{border-color:#f1f3f6}.m svg{background:#fff}}' : '';
        const grid = O.pos === 'over' ? 'section{display:grid;grid-template-columns:minmax(0,1fr)}.m{grid-row:1;grid-column:1}.t{grid-row:1;grid-column:1;align-self:end;z-index:1;margin:40vh 8px 8px;opacity:.97}'
            : `section{display:grid;grid-template-columns:${O.pos === 'right' ? 'minmax(0,1.4fr) minmax(0,1fr)' : 'minmax(0,1fr) minmax(0,1.4fr)'};gap:24px}${O.pos === 'right' ? '.t{order:2}' : ''}`;
        return `<!doctype html><html lang="${esc(lang)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>
*{box-sizing:border-box;min-width:0}body{margin:0;font:17px/1.55 ${font};background:${bg};color:${fg};overflow-x:hidden}h1{margin:0;padding:24px 16px;border-bottom:2px solid ${fg};font-size:clamp(24px,4vw,36px)}
section{padding:24px 16px;border-bottom:1px solid #bbb;min-height:90vh;align-items:start}${grid}
.t{position:sticky;top:16px;border:2px solid ${fg};background:${bg};padding:12px 16px;box-shadow:5px 5px 0 ${acc}}.t h2{margin:0 0 6px;font-size:21px}.t .n{display:inline-block;min-width:1.6em;text-align:center;background:${acc};color:#fff;margin-right:6px}
.m{position:sticky;top:16px}.m svg{display:block;width:100%;height:auto;max-height:86vh;border:2px solid ${fg};box-shadow:5px 5px 0 ${acc};background:#fff}
footer{padding:16px;font-size:13px;opacity:.8}@media (max-width:700px){section{grid-template-columns:1fr!important;min-height:0}.t,.m{position:static;margin:0 0 12px!important}.m{grid-row:auto!important}.t{grid-row:auto!important}}
@media (prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important;scroll-behavior:auto!important}}${dark}</style></head><body><h1>${esc(title)}</h1>
${parts.map((p, i) => `<section><div class="t"><h2><span class="n">${i + 1}</span>${esc(p.title || '')}</h2>${paras(p.text)}</div><div class="m">${clean(p.svg)}</div></section>`).join('\n')}
<footer>${esc(note)}</footer></body></html>`;
    }
    const download = (html, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([html], {type: 'text/html'})); a.download = `${A().safeExportFilename ? A().safeExportFilename(name || 'recit', 'recit') : 'recit'}.html`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
    ext.storyKit = {play, scroller, pageHtml, clean, download, optsOf, SPEEDS, FONTS};

    /* ═════════ les dessins des étapes d'un diagramme ═════════ */
    /** getSpec() : le diagramme (avec son récit) ; share : pour sortir de l'app (sans les vivants, figé) */
    async function baseOf(getSpec, st, share, mem) {
        const ro = share ? {share: true} : {};
        if (st.act === 'swap' && st.dg) {
            const k = 'd' + st.dg; if (!mem.has(k)) mem.set(k, (async () => { const d = await I().get?.(st.dg); return d ? I().resolveLive(I().specOf(d), ro) : null; })().catch(() => null));
            const b = await mem.get(k); if (b) return b;
        }
        if (!mem.has('base')) { const s = clone(getSpec()); delete s.story; mem.set('base', I().resolveLive(s, ro)); }
        return mem.get('base');
    }
    const drawOf = (spec, share) => (I().drawSpec ? I().drawSpec(spec, share ? {exp: true, a11y: true} : {a11y: true}) : R().svg(spec));
    function stepRenderer(getSpec, share = false) {
        let mem = new Map();
        const fn = async i => { const steps = stepsOf(getSpec()), st = steps[i]; if (!st) return ''; const base = await baseOf(getSpec, st, share, mem), s = stepSpec(base, st); return dimRows(drawOf(s, share), s, st); };
        fn.reset = () => { mem = new Map(); }; return fn;
    }
    async function renderSteps(getSpec, {share = true} = {}) { const r = stepRenderer(getSpec, share), out = []; for (let i = 0; i < stepsOf(getSpec()).length; i++) out.push(await r(i)); return out; }
    async function exportHtml(name, getSpec, {download: dl = true} = {}) {
        const spec = getSpec(), steps = stepsOf(spec); if (!steps.length) throw new Error(T('Ajoute d’abord une étape.'));
        const svgs = await renderSteps(getSpec, {share: true});
        const html = pageHtml({title: name || spec.o?.title || T('Récit'), parts: steps.map((s, i) => ({title: s.title, text: s.text, svg: svgs[i]})), o: optsOf(spec.story),
            lang: root.LCNDA_I18N?.getLang?.() || 'fr', note: T('Récit figé le {d} : sans les personnes vivantes ni confidentielles.', {d: new Date().toLocaleDateString()})});
        if (dl) download(html, name || 'recit');
        return html;
    }
    /** 📐 l'atelier de mise en page : une page par étape (titre, dessin, texte), tout reste modifiable */
    async function toLayout(name, getSpec) {
        const Kit = ext.layoutKit; if (!Kit?.openEditor || !Kit.textItem || !Kit.shapeItem) return toast(T('L’atelier de mise en page n’est pas disponible ici.'), 'error');
        const spec = getSpec(), steps = stepsOf(spec); if (!steps.length) return toast(T('Ajoute d’abord une étape.'), 'error');
        const svgs = await renderSteps(getSpec, {share: true}), b64 = s => btoa(unescape(encodeURIComponent(s))), title = name || spec.o?.title || T('Récit');
        const th = (Kit.THEMES || [])[0], doc = Kit.themeDoc ? Kit.themeDoc(th, '') : null; if (!doc) return toast(T('L’atelier de mise en page n’est pas disponible ici.'), 'error');
        doc.title = title; const pw = doc.page?.w || 210, x = 18, w = pw - 36;
        doc.pages = steps.map((s, i) => { const m = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svgs[i]) || [0, 100, 70], h = Math.min(150, w * (Number(m[2]) / Number(m[1]) || .7));
            return {id: Kit.nid ? Kit.nid('p') : 'p' + (i + 1), master: doc.masters?.[0]?.id || 'A', items: [
                Kit.textItem({x, y: 18, w, h: 14, html: `<p data-ps="ps-title">${esc(`${i + 1}. ${s.title || ''}`)}</p>`, name: T('Titre')}),
                Kit.shapeItem('frame', {x, y: 36, w, h, src: 'data:image/svg+xml;base64,' + b64(svgs[i]), srcName: s.title || title, fit: 'fit', fill: 'none', stroke: {c: 'none', w: 0}, name: T('Dessin')}),
                Kit.textItem({x, y: 42 + h, w, h: 60, html: String(s.text || '').split(/\n+/).filter(Boolean).map(p => `<p>${esc(p)}</p>`).join('') || '<p></p>', name: T('Texte')})]}; });
        await Kit.openEditor({id: 0, name: title, doc});
    }

    /* ═════════ la fenêtre « 📖 Récit défilant » ═════════ */
    const pcl = (ok, ko) => `<p class="dgr-pc"><b>✓ ${esc(T(ok))}</b> · <i>✗ ${esc(T(ko))}</i></p>`;
    /** ctx = {name, getSpec() (le diagramme, avec spec.story), save(story) (enregistre), readOnly} */
    function open(ctx) {
        if (!hasDom) return null;
        const ro = !!ctx.readOnly || kiosk();
        let story = {steps: stepsOf(ctx.getSpec()), o: {...(ctx.getSpec().story?.o || {})}};
        const getSpec = () => ({...ctx.getSpec(), story});
        if (ro && !story.steps.length) { toast(T('Ce diagramme n’a pas encore de récit.'), 'error'); return null; }
        const dg = document.createElement('dialog'); dg.className = 'modal dgr-dlg' + (ro ? ' is-ro' : ''); document.body.appendChild(dg);
        let render = stepRenderer(getSpec, false), sc = null, base = null, saveT = 0, dgList = [];
        const actSel = (st, i) => `<label class="dgr-act"><span>${esc(T('Le diagramme :'))}</span><select data-dgr-f="act" data-i="${i}">${ACTS.map(([k, l]) => `<option value="${k}"${st.act === k ? ' selected' : ''}>${esc(T(l))}</option>`).join('')}</select></label>`;
        const paramHtml = (st, i) => {
            if (st.act === 'hi') { const N = base ? namesOf(base) : []; return N.length ? `<fieldset class="dgr-names"><legend>${esc(T('Mettre en avant'))}</legend>${N.map(n => `<label><input type="checkbox" data-dgr-sel="${i}" value="${esc(n)}"${st.sel.some(x => fold(x) === fold(n)) ? ' checked' : ''}> ${esc(n)}</label>`).join('')}</fieldset>` : `<p class="muted small">${esc(T('Rien à mettre en avant dans ce diagramme.'))}</p>`; }
            if (st.act === 'zoom') { const L = base ? rowLabels(base) : []; if (!L.length) return `<p class="muted small">${esc(T('Rien à zoomer dans ce diagramme.'))}</p>`;
                const op = v => L.map((l, k) => `<option value="${k}"${k === v ? ' selected' : ''}>${esc(l)}</option>`).join('');
                return `<div class="dgr-row"><label>${esc(T('De'))} <select data-dgr-f="from" data-i="${i}">${op(clamp(st.from, 0, L.length - 1))}</select></label><label>${esc(T('à'))} <select data-dgr-f="to" data-i="${i}">${op(st.to === null ? L.length - 1 : clamp(st.to, 0, L.length - 1))}</select></label></div>`; }
            if (st.act === 'filter') { const ser = Array.isArray(base?.series) ? base.series : [];
                return `<div class="dgr-row">${ser.length > 1 && gridOf(base)?.series ? `<label>${esc(T('Seulement la série'))} <select data-dgr-f="ser" data-i="${i}"><option value="">${esc(T('toutes'))}</option>${ser.map((x, j) => `<option value="${j}"${st.ser === String(j) ? ' selected' : ''}>${esc(x?.name || T('Série {n}', {n: j + 1}))}</option>`).join('')}</select></label>` : ''}
                    <label>${esc(T('Les lignes qui contiennent'))} <input data-dgr-f="q" data-i="${i}" maxlength="80" value="${esc(st.q)}" placeholder="${esc(T('ex. MAZAUD'))}"></label></div>`; }
            if (st.act === 'swap') return `<label class="dgr-row">${esc(T('Montrer'))} <select data-dgr-f="dg" data-i="${i}"><option value="0">${esc(T('— choisir un diagramme —'))}</option>${dgList.map(([id, l]) => `<option value="${id}"${st.dg === id ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`;
            return '';
        };
        const stepHtml = (st, i, n) => `<li class="dgr-step" data-i="${i}"><div class="dgr-step-head"><b class="dgr-n">${i + 1}</b><input data-dgr-f="title" data-i="${i}" maxlength="120" value="${esc(st.title)}" placeholder="${esc(T('Titre de l’étape'))}" aria-label="${esc(T('Titre de l’étape'))}">
            <span class="dgr-step-acts"><button type="button" class="button small secondary" data-dgr-up="${i}" aria-label="${esc(T('Monter'))}" title="${esc(T('Monter'))}"${i ? '' : ' disabled'}>↑</button><button type="button" class="button small secondary" data-dgr-down="${i}" aria-label="${esc(T('Descendre'))}" title="${esc(T('Descendre'))}"${i < n - 1 ? '' : ' disabled'}>↓</button><button type="button" class="button small secondary danger" data-dgr-rm="${i}" aria-label="${esc(T('Retirer l’étape'))}" title="${esc(T('Retirer l’étape'))}">🗑</button></span></div>
            <textarea data-dgr-f="text" data-i="${i}" rows="3" maxlength="2000" placeholder="${esc(T('Ce que raconte cette étape…'))}" aria-label="${esc(T('Texte de l’étape'))}">${esc(st.text)}</textarea>
            ${actSel(st, i)}<div data-dgr-param="${i}">${paramHtml(st, i)}</div></li>`;
        const O = () => optsOf(story);
        const advHtml = () => { const o = O(), sel = (k, list) => `<select data-dgr-o="${k}">${list.map(([v, l]) => `<option value="${v}"${o[k] === v ? ' selected' : ''}>${esc(T(l))}</option>`).join('')}</select>`;
            return `<div class="dgr-adv-grid">
                <label class="dgr-opt"><span>${esc(T('Vitesse des transitions'))}</span>${sel('speed', [['slow', 'Lente'], ['normal', 'Normale'], ['fast', 'Rapide'], ['off', 'Sans transition']])}</label>${pcl('lente : on suit le changement', 'plus long à lire')}
                <label class="dgr-opt"><span>${esc(T('Place du texte'))}</span>${sel('pos', [['left', 'À gauche du diagramme'], ['right', 'À droite du diagramme'], ['over', 'Par-dessus le diagramme']])}</label>${pcl('par-dessus : le diagramme en grand', 'cache une partie du dessin')}
                <label class="dgr-opt"><span>${esc(T('Police'))}</span>${sel('font', [['', 'Celle de l’app'], ['serif', 'Avec empattements (livre)'], ['round', 'Ronde'], ['mono', 'Machine à écrire']])}</label>${pcl('avec empattements : ambiance de livre', 'moins nette sur petit écran')}
                <div class="dgr-opt"><span>${esc(T('Couleurs'))}</span><span class="dgr-cols"><span data-dgr-col="bg"></span><span data-dgr-col="fg"></span><span data-dgr-col="acc"></span><button type="button" class="link-button" data-dgr-colreset>↺ ${esc(T('Couleurs de l’app'))}</button></span></div>${pcl('à tes couleurs', 'à vérifier : le texte doit rester lisible')}
                <p class="muted small">${esc(T('Pour mélanger plusieurs diagrammes dans un même récit : « Changer de diagramme… » sur une étape.'))}</p></div>`; };
        dg.innerHTML = `<div class="dgr-shell"><header class="dgr-head"><span class="eyebrow">${esc(T('RÉCIT DÉFILANT'))}</span><h2>📖 ${esc(ctx.name || T('Récit'))}</h2><button type="button" class="icon-button" data-dgr-close aria-label="${esc(T('Fermer'))}" title="${esc(T('Fermer'))}">×</button></header>
            <div class="dgr-body">${ro ? '' : `<section class="dgr-edit" aria-label="${esc(T('Préparer le récit'))}"><h3>${esc(T('Préparer le récit'))}</h3><p class="muted small">${esc(T('Une étape = un texte + ce que fait le diagramme.'))}</p><ol class="dgr-steps" data-dgr-steps></ol>
                <p><button type="button" class="button small secondary" data-dgr-add>＋ ${esc(T('Ajouter une étape'))}</button></p></section>`}
                <section class="dgr-read" aria-label="${esc(T('Lire le récit'))}"><h3>${esc(T('Lire le récit'))}</h3><p class="muted small">${esc(T('Fais défiler le cadre : le diagramme suit le texte.'))}</p><div class="dgr-scroll" data-dgr-scroll></div></section></div>
            <div class="dgr-foot"><div class="dgr-btns"><button type="button" class="button" data-dgr-play>▶ ${esc(T('Lire en plein écran'))}</button><button type="button" class="button secondary" data-dgr-html>⤓ ${esc(T('Page HTML à part'))}</button>${ro ? '' : `<button type="button" class="button secondary" data-dgr-layout>📐 ${esc(T('Améliorer dans l’atelier de mise en page'))}</button>`}</div>
                ${pcl('page HTML à part : se lit sans l’app, sur téléphone', 'figée : ne suit plus les données')}${pcl('dans l’app : suit les données quand elles changent', 'il faut l’app pour le lire')}
                ${ro ? `<p class="muted small">👁 ${esc(T('Mode consultation : on lit le récit, on ne le modifie pas.'))}</p>` : `<details class="dgr-adv"><summary>⚙️ ${esc(T('Réglages avancés'))} ▸</summary><div data-dgr-adv></div></details>`}
                <p class="dgr-safe">🔒 ${esc(T('Les personnes vivantes et confidentielles n’apparaissent jamais dans la page exportée.'))}</p></div></div>`;
        dg.showModal();
        const $ = s => dg.querySelector(s);
        const persist = (now = false) => { if (ro) return; clearTimeout(saveT); const go = () => { try { const r = ctx.save?.(clone(story)); r?.catch?.(e => toast(e.message || String(e), 'error')); } catch (e) { toast(e.message || String(e), 'error'); } }; if (now) go(); else saveT = setTimeout(go, 500); };
        const paintRead = () => { sc?.stop(); const box = $('[data-dgr-scroll]'); if (!story.steps.length) { box.className = 'dgr-scroll'; box.removeAttribute('style'); box.innerHTML = A().empty ? A().empty(T('Aucune étape : « ＋ Ajouter une étape ».')) : `${window.LCNDA_APP.empty(T('Aucune étape : « ＋ Ajouter une étape ».'))}`; return; }
            box.className = 'dgr-scroll'; sc = scroller(box, {steps: story.steps, render, o: O()}); };
        const paintEdit = () => { if (ro) return; const ol = $('[data-dgr-steps]'), y = ol.closest('.dgr-edit').scrollTop; ol.innerHTML = story.steps.map((s, i) => stepHtml(s, i, story.steps.length)).join('') || `<li>${window.LCNDA_APP.empty(T('Aucune étape pour l’instant.'))}</li>`; ol.closest('.dgr-edit').scrollTop = y; };
        const paintAdv = () => { const box = $('[data-dgr-adv]'); if (!box) return; box.innerHTML = advHtml(); const o = O();
            box.querySelectorAll('[data-dgr-col]').forEach(slot => { const k = slot.dataset.dgrCol, def = {bg: '#ffffff', fg: '#111111', acc: '#2f6bff'}[k], lab = {bg: T('Fond'), fg: T('Texte'), acc: T('Accent')}[k];
                const f = UI().colorField ? UI().colorField({name: 'dgr-' + k, value: o[k] || def, compact: true}) : Object.assign(document.createElement('input'), {type: 'color', value: o[k] || def});
                const inp = f.input || f; const wrap = document.createElement('label'); wrap.className = 'dgr-colf'; wrap.append(lab + ' ', f); slot.replaceWith(wrap);
                inp.addEventListener('change', () => { story.o = {...(story.o || {}), [k]: String(inp.value || '').slice(0, 7)}; persist(); paintRead(); }); }); };
        const refresh = async () => { render.reset?.(); try { const s = clone(ctx.getSpec()); delete s.story; base = await I().resolveLive(s); } catch (_) { base = null; } };
        (async () => {
            if (!ro && I().list) { try { const L = await I().list(); const me = Number(ctx.id) || 0; dgList = (L || []).filter(d => d.id !== me).map(d => [d.id, `${R()?.KINDS?.[d.kind]?.icon || '📊'} ${d.name}`]); } catch (_) {} }
            await refresh(); paintEdit(); paintAdv(); paintRead();
        })();
        const onData = () => { if (!dg.open) return; refresh().then(() => sc?.redraw()); };
        document.addEventListener('lcnda:data-changed', onData); document.addEventListener('lcnda:workbook-saved', onData);
        const changed = (repaint = true, i = -1) => { persist(); render.reset?.(); if (repaint) paintEdit(); else if (i >= 0) { const p = dg.querySelector(`[data-dgr-param="${i}"]`); if (p) p.innerHTML = paramHtml(story.steps[i], i); } paintRead(); };
        dg.addEventListener('input', e => { const t = e.target, f = t.dataset?.dgrF, i = Number(t.dataset?.i); if (ro || !f || !story.steps[i]) return;
            if (f === 'title' || f === 'text' || f === 'q') { story.steps[i][f] = t.value.slice(0, f === 'text' ? 2000 : f === 'q' ? 80 : 120); persist(); clearTimeout(dg._rt); dg._rt = setTimeout(() => { render.reset?.(); paintRead(); }, 450); } });
        dg.addEventListener('change', e => { const t = e.target; if (ro) return;
            if (t.dataset?.dgrO) { story.o = {...(story.o || {}), [t.dataset.dgrO]: t.value}; persist(); paintRead(); return; }
            if (t.dataset?.dgrSel !== undefined) { const i = Number(t.dataset.dgrSel), st = story.steps[i]; if (!st) return; const v = t.value; st.sel = t.checked ? [...st.sel.filter(x => fold(x) !== fold(v)), v] : st.sel.filter(x => fold(x) !== fold(v)); changed(false); return; }
            const f = t.dataset?.dgrF, i = Number(t.dataset?.i), st = story.steps[i]; if (!f || !st) return;
            if (f === 'act') { st.act = t.value; changed(false, i); return; }
            if (f === 'from' || f === 'to') { st[f] = Number(t.value) || 0; if (st.to !== null && st.to < st.from) { if (f === 'from') st.to = st.from; else st.from = st.to; } changed(false, i); return; }
            if (f === 'ser') { st.ser = t.value; changed(false); return; }
            if (f === 'dg') { st.dg = Number(t.value) || 0; changed(false); }
        });
        dg.addEventListener('click', async e => {
            const b = e.target.closest('button'); if (!b) return;
            if (b.hasAttribute('data-dgr-close')) { dg.close(); return; }
            if (b.hasAttribute('data-dgr-play')) { if (!story.steps.length) return toast(T('Ajoute d’abord une étape.'), 'error'); play({title: ctx.name, steps: story.steps, render: stepRenderer(getSpec, false), o: O(), cls: 'dgr-play'}); return; }
            if (b.hasAttribute('data-dgr-html')) { b.disabled = true; try { await exportHtml(ctx.name, getSpec); toast(T('⤓ Page du récit enregistrée (sans les personnes vivantes ni confidentielles).')); } catch (err) { toast(err.message || String(err), 'error'); } finally { b.disabled = false; } return; }
            if (ro) return;
            if (b.hasAttribute('data-dgr-layout')) { try { persist(true); await toLayout(ctx.name, getSpec); } catch (err) { toast(err.message || String(err), 'error'); } return; }
            if (b.hasAttribute('data-dgr-add')) { if (story.steps.length >= MAX_STEPS) return toast(T('{n} étapes au plus.', {n: MAX_STEPS}), 'error');
                story.steps.push(cleanStep({title: story.steps.length ? T('Étape {n}', {n: story.steps.length + 1}) : (ctx.name || T('Étape {n}', {n: 1})), act: 'all'})); changed();
                setTimeout(() => { const li = dg.querySelector(`.dgr-step[data-i="${story.steps.length - 1}"] input`); li?.focus(); }, 30); return; }
            if (b.dataset.dgrUp) { const i = +b.dataset.dgrUp; [story.steps[i - 1], story.steps[i]] = [story.steps[i], story.steps[i - 1]]; changed(); return; }
            if (b.dataset.dgrDown) { const i = +b.dataset.dgrDown; [story.steps[i + 1], story.steps[i]] = [story.steps[i], story.steps[i + 1]]; changed(); return; }
            if (b.dataset.dgrRm) { const i = +b.dataset.dgrRm, gone = story.steps.splice(i, 1)[0]; changed();
                undo(T('Étape « {t} » retirée', {t: gone.title || i + 1}), () => { story.steps.splice(Math.min(i, story.steps.length), 0, gone); if (dg.open) changed(); else persist(true); }); return; }
            if (b.hasAttribute('data-dgr-colreset')) { const o = {...(story.o || {})}; delete o.bg; delete o.fg; delete o.acc; story.o = o; persist(); paintAdv(); paintRead(); }
        });
        dg.addEventListener('close', () => { if (saveT) persist(true); sc?.stop(); document.removeEventListener('lcnda:data-changed', onData); document.removeEventListener('lcnda:workbook-saved', onData); dg.remove(); ctx.onClose?.(); });
        dg._recit = {story: () => clone(story), scroller: () => sc};
        return dg;
    }

    /* ═════════ un diagramme enregistré (⋯ de 📈 Diagrammes, Graphiques, consultation) ═════════ */
    async function openFor(dOrId) {
        const d = typeof dOrId === 'object' ? dOrId : await I().get?.(dOrId); if (!d) return toast(T('Diagramme introuvable.'), 'error');
        if (I().followId?.(d.spec)) return toast(T('Ce diagramme suit un de tes graphiques : fais le récit depuis une copie (⧉ Dupliquer).'), 'error');
        const getSpec = () => ({...clone(d.spec || {}), kind: d.kind});
        return open({id: d.id, name: d.name, getSpec, readOnly: kiosk(),
            save: async story => { const spec = {...clone(d.spec || {})}; if (story.steps.length) spec.story = story; else delete spec.story;
                await A().api('save_diagram', {}, {method: 'POST', body: {id: d.id, name: d.name, kind: d.kind, spec}}); d.spec = spec; await I().list?.(true); }});
    }
    /** les lignes du ⋯ d'un diagramme (app-diagrammes-onglet.js) */
    function menuItems(d) {
        if (!d || I().followId?.(d.spec)) return [];
        const n = stepsOf(d.spec).length;
        if (kiosk()) return n ? [{icon: '📖', label: T('Lire le récit défilant'), help: T('{n} étapes', {n}), run: () => openFor(d)}] : [];
        return [{icon: '📖', label: T('Faire un récit défilant'), help: n ? T('{n} étapes', {n}) : T('des étapes qui défilent'), run: () => openFor(d)}];
    }
    if (hasDom) document.addEventListener('click', e => { const b = e.target.closest?.('[data-dgr-open]'); if (b) { e.preventDefault(); openFor(Number(b.dataset.dgrOpen)); } });

    if (hasDom && document.head && !document.getElementById('dgr-css')) { try { const st = document.createElement('style'); st.id = 'dgr-css'; st.textContent = `
.dgr-dlg{width:min(1240px,98vw);max-width:98vw;height:min(920px,96vh);padding:0;border:2px solid var(--ink,#111);border-radius:0;box-shadow:6px 6px 0 var(--blue,#2f6bff)}
.dgr-shell{display:grid;grid-template-rows:auto minmax(0,1fr) auto;height:100%;min-width:0}.dgr-head{display:flex;align-items:center;gap:10px;padding:10px 16px;border-bottom:2px solid var(--ink,#111);flex-wrap:wrap}.dgr-head h2{margin:0;font-size:20px;flex:1 1 auto;overflow-wrap:anywhere}
.dgr-body{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.25fr);min-height:0}.dgr-dlg.is-ro .dgr-body{grid-template-columns:minmax(0,1fr)}
.dgr-edit,.dgr-read{overflow:auto;padding:12px 16px;min-width:0}.dgr-edit{border-right:2px solid var(--ink,#111)}.dgr-edit h3,.dgr-read h3{margin:0 0 4px;font-size:16px}
.dgr-steps{list-style:none;margin:8px 0;padding:0;display:grid;gap:10px}.dgr-step{border:2px solid var(--ink,#111);padding:8px 10px;display:grid;gap:6px;box-shadow:3px 3px 0 var(--blue,#2f6bff);background:var(--card-bg,#fff);min-width:0}
.dgr-step-head{display:flex;flex-wrap:wrap;gap:6px;align-items:center}.dgr-step-head input{flex:1 1 140px;min-width:0}.dgr-n{display:inline-block;min-width:1.7em;text-align:center;background:var(--blue,#2f6bff);color:var(--on-blue,#fff)}.dgr-step-acts{display:flex;gap:4px}
.dgr-step textarea{width:100%;box-sizing:border-box}.dgr-act,.dgr-row{display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center;font-size:14px}.dgr-row label{display:inline-flex;gap:6px;align-items:center;flex-wrap:wrap}.dgr-row input,.dgr-row select,.dgr-act select{max-width:100%}
.dgr-names{border:1px solid var(--ink,#111);margin:0;padding:4px 8px;display:flex;flex-wrap:wrap;gap:2px 12px;max-height:130px;overflow:auto;font-size:14px}.dgr-names label{display:inline-flex;gap:4px;align-items:center}
.dgr-scroll{height:calc(100% - 52px);min-height:280px;overflow-y:auto;border:2px dashed var(--muted,#888);padding:0 10px}
.dgr-foot{border-top:2px solid var(--ink,#111);padding:10px 16px;display:grid;gap:4px;max-height:40vh;overflow:auto}.dgr-btns{display:flex;flex-wrap:wrap;gap:8px}
.dgr-pc{margin:0;font-size:13px}.dgr-pc b{color:#1a7f43;font-weight:600}.dgr-pc i{color:#c0392b;font-style:normal}.dgr-safe{margin:0;font-size:13px}
.dgr-adv summary{cursor:pointer;color:var(--blue,#2f6bff);font-size:14px}.dgr-adv-grid{display:grid;gap:4px;padding:6px 0}.dgr-opt{display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center;font-size:14px;margin-top:6px}.dgr-opt>span:first-child{min-width:11em;font-weight:600}.dgr-cols{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.dgr-colf{display:inline-flex;gap:4px;align-items:center}
.st-scroll{position:relative;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.3fr);gap:16px;font-family:var(--st-font);color:var(--st-fg);background:var(--st-bg)}
.st-scroll.st-pos-right{grid-template-columns:minmax(0,1.3fr) minmax(0,1fr)}.st-scroll.st-pos-right .st-steps{order:2}.st-scroll.st-pos-over{grid-template-columns:minmax(0,1fr)}.st-scroll.st-pos-over .st-fig{grid-row:1;grid-column:1}.st-scroll.st-pos-over .st-steps{grid-row:1;grid-column:1;z-index:1;padding-top:55%}
.st-fig{position:sticky;top:8px;align-self:start;margin:8px 0;border:2px solid var(--st-fg);background:var(--st-bg);padding:8px;order:1}.st-scroll:not(.st-pos-right) .st-fig{order:2}.st-scroll.st-pos-over .st-fig{order:0}
.st-svg svg{display:block;width:100%;height:auto;max-height:62vh}.st-cap{font-size:13px;opacity:.8;margin-top:4px}
.st-steps{display:flex;flex-direction:column;gap:42vh;padding:18vh 0 34vh;min-width:0}.st-step{border:2px solid var(--st-fg);background:var(--st-bg);padding:10px 14px;opacity:.5;transition:opacity var(--st-ms) ease}.st-step.is-on{opacity:1;box-shadow:5px 5px 0 var(--st-acc)}.st-step h3{margin:0 0 4px;font-size:17px}.st-step p{margin:4px 0}.st-n{display:inline-block;min-width:1.6em;text-align:center;background:var(--st-acc);color:#fff}.st-end{text-align:center}
.st-play{width:100vw;max-width:100vw;height:100vh;max-height:100vh;margin:0;padding:0;border:0;border-radius:0}.st-play-in{display:grid;grid-template-rows:auto minmax(0,1fr) auto;height:100%}.st-play-head{display:flex;gap:10px;align-items:center;padding:8px 16px;border-bottom:2px solid var(--ink,#111)}.st-play-head h2{margin:0;flex:1;font-size:19px;overflow-wrap:anywhere}
.st-play-box{overflow-y:auto;padding:0 16px}.st-play-bar{display:flex;gap:10px;justify-content:center;align-items:center;padding:8px;border-top:2px solid var(--ink,#111)}
@media (max-width:760px){.dgr-body{grid-template-columns:minmax(0,1fr);overflow:auto}.dgr-edit{border-right:0;border-bottom:2px solid var(--ink,#111);overflow:visible}.dgr-read{overflow:visible}.dgr-scroll{height:70vh}
.st-scroll,.st-scroll.st-pos-right{grid-template-columns:minmax(0,1fr)}.st-fig{position:sticky;top:0;z-index:2;order:0!important}.st-scroll .st-steps{order:1!important;padding-top:6vh;gap:50vh}.st-svg svg{max-height:38vh}.st-scroll.st-pos-over .st-steps{grid-row:auto;padding-top:6vh}.st-scroll.st-pos-over .st-fig{grid-row:auto}}
@media (prefers-reduced-motion:reduce){.st-step,.st-fig{transition:none!important}}`; document.head.appendChild(st); } catch (_) {} }

    ext.diagramRecit = {open, openFor, stepSpec, stepsOf, cleanStep, namesOf, renderSteps, exportHtml, toLayout, menuItems, optsOf, ACTS};
})();
