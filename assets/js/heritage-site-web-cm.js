/**
 * 🌐 Mon site web — l'éditeur de code sur CodeMirror 6 (assets/vendor/codemirror, MIT ; window.LCNDA_CM).
 * Chargé seulement quand l'éditeur de code se montre (heritage-site-web-code.js : createAuto) ; s'il ne se charge pas,
 * l'éditeur simple reste. Tout ce que faisait l'éditeur simple est gardé, avec ses propres outils (Emmet, ↹ remettre en forme,
 * 🩺 vérification, commenter, chercher et remplacer, barre du bas, ⌨ raccourcis), et en plus :
 * plusieurs curseurs (⌥ + clic, ⌘D), plier des blocs, mini-carte, complétion qui connaît le site (classes, id, variables, fonctions),
 * vraie vérification du JavaScript (l'arbre de Lezer : jamais exécuté), propriété CSS inconnue, contraste, ordre des titres,
 * 🧩 morceaux tout prêts (et les siens), pastilles de couleur (UI.colorField), 🖼 insérer une image des médias,
 * ⚙️ confort (taille, retour à la ligne, thèmes, mini-carte ; réglage « genealogie-site-code »), lecture seule (consultation).
 * Même façon de s'en servir que l'éditeur simple : value, setLang, reveal, mark, cursor, openFind, gotoLine, format, comment.
 */
(function (root) {
    'use strict';
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const L = () => root.LCNDA_I18N || null;
    const i18n = (s, v) => (L() ? L().t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? v[k] : m)));
    const A = () => root.LCNDA_APP;
    const UI = () => root.LCNDA_UI;
    const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (m, t) => (A()?.toast ? A().toast(m, t) : undefined);
    const clamp = (v, a, b) => Math.max(a, Math.min(b, Number(v) || 0));

    /* ── ⚙️ confort : un réglage pour tous les éditeurs de code du site (Réglages par défaut : genealogie-site-code) ── */
    const PREF = 'genealogie-site-code';
    const THEMES = [['auto', 'Comme l’application'], ['clair', 'Clair'], ['sombre', 'Sombre'], ['papier', 'Papier ancien'], ['nuit', 'Nuit bleue'], ['contraste', 'Contraste fort']];
    const validSnip = x => x && typeof x === 'object' && typeof x.name === 'string' && typeof x.body === 'string' && /^(html|css|js|md)$/.test(x.lang) && x.name.length <= 80 && x.body.length <= 20000;
    function prefs() {
        let p = {}; try { const v = JSON.parse(localStorage.getItem(PREF) || '{}'); if (v && typeof v === 'object' && !Array.isArray(v)) p = v; } catch (_) {}
        return {fontSize: clamp(p.fontSize || 13, 10, 24), wrap: !!p.wrap, theme: THEMES.some(t => t[0] === p.theme) ? p.theme : 'auto', minimap: p.minimap !== false, snippets: Array.isArray(p.snippets) ? p.snippets.filter(validSnip).slice(0, 100) : []};
    }
    function savePrefs(p) { try { localStorage.setItem(PREF, JSON.stringify(p)); } catch (_) { toast(i18n('Plus de place pour enregistrer ce réglage.'), 'error'); } root.dispatchEvent(new CustomEvent('lcnda-site-code-prefs')); }

    const KEYS_MORE = [['⌥ + clic', 'Un curseur de plus'], ['⌘D', 'Le mot suivant pareil, avec un curseur de plus'], ['Échap', 'Un seul curseur'], ['⌥⌘[ / ⌥⌘]', 'Plier / déplier le bloc'], ['⌃Espace', 'Proposer (complétion)'], ['⇧⌘F', 'Chercher dans tout le site']];

    function create(host, opts = {}) {
        const CM = root.LCNDA_CM, H = opts.helpers || ext.siteCode;
        if (!CM || !H) throw new Error('CodeMirror absent');
        const {EditorState, Compartment, Prec, EditorSelection, Annotation, StateEffect, StateField, Transaction} = CM.state;
        const {EditorView, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter, drawSelection, dropCursor, highlightSpecialChars, Decoration, WidgetType, ViewPlugin, layer} = CM.view;
        const C = CM.commands, Lg = CM.language, AC = CM.autocomplete, S = CM.search, Li = CM.lint, T = CM.highlight.tags;
        let lang = opts.lang || 'html', P = prefs();
        const readOnly = !!opts.readOnly, onChange = opts.onChange || (() => {}), onCursor = opts.onCursor || (() => {});
        const el = document.createElement('div');
        el.className = 'swc swc-cm'; el.dataset.lang = lang; el.dataset.engine = 'cm'; el.dataset.dndOff = '1'; el.dataset.ordOff = '1';
        const extra = `<button type="button" class="swc-sb" data-swc-act="snip" title="${esc(i18n('🧩 Morceaux de code tout prêts'))}" aria-label="${esc(i18n('Morceaux de code'))}">🧩</button><button type="button" class="swc-sb" data-swc-act="image" title="${esc(i18n('🖼 Insérer une image de mes médias'))}" aria-label="${esc(i18n('Insérer une image'))}">🖼</button><button type="button" class="swc-sb" data-swc-act="comfort" title="${esc(i18n('⚙️ Confort : taille du texte, retour à la ligne, thème, mini-carte'))}" aria-label="${esc(i18n('Confort'))}">⚙️</button>`;
        // des commandes sans bouton visible : un raccourci à soi peut les appeler (⌨️ Raccourcis à moi, heritage-editorkeys.js)
        const hidden = [['foldall', 'Tout plier'], ['unfoldall', 'Tout déplier'], ['dupline', 'Dupliquer la ligne'], ['delline', 'Supprimer la ligne'], ['nextsame', 'Le mot suivant pareil (un curseur de plus)'], ['minimap', 'Montrer ou cacher la mini-carte'], ['wrap', 'Retour à la ligne automatique']]
            .map(([k, l]) => `<button type="button" data-swc-act="${k}" tabindex="-1">${esc(i18n(l))}</button>`).join('');
        el.innerHTML = `${H.findHtml()}<div class="swc-cmhost"></div><canvas class="swc-mini" aria-hidden="true"></canvas>${H.statusHtml(readOnly ? '' : extra)}<span class="swc-hidden" hidden>${hidden}</span>`;
        host.appendChild(el);
        if (readOnly) { el.classList.add('is-readonly'); el.querySelector('.swc-pos').insertAdjacentHTML('afterend', `<span class="swc-ro" title="${esc(i18n('Mode consultation : le code se lit, il ne se change pas.'))}">👀 ${esc(i18n('Lecture seule'))}</span>`); }
        const $ = s => el.querySelector(s);
        const findEl = $('.swc-find'), qEl = $('.swc-q'), rEl = $('.swc-r'), countEl = $('.swc-count'), posEl = $('.swc-pos'), lintEl = $('.swc-lint'), mini = $('.swc-mini');

        /* ── l'état : langage, thème, confort, lecture seule ── */
        const langC = new Compartment(), wrapC = new Compartment(), roC = new Compartment();
        const langExt = l => (l === 'css' ? CM.langCss.css() : l === 'js' ? CM.langJs.javascript() : l === 'md' ? CM.langMarkdown.markdown() : CM.langHtml.html({autoCloseTags: true, matchClosingTags: true}));
        const hl = Lg.HighlightStyle.define([
            {tag: [T.tagName, T.angleBracket, T.heading], class: 'swc-tag'}, {tag: [T.attributeName, T.link], class: 'swc-attr'},
            {tag: [T.string, T.attributeValue, T.special(T.string), T.url, T.regexp], class: 'swc-str'}, {tag: [T.comment, T.lineComment, T.blockComment, T.meta], class: 'swc-com'},
            {tag: [T.number, T.unit, T.color, T.integer, T.float, T.bool, T.null, T.atom, T.character], class: 'swc-num'}, {tag: [T.propertyName, T.definition(T.propertyName)], class: 'swc-prop'},
            {tag: [T.keyword, T.controlKeyword, T.definitionKeyword, T.moduleKeyword, T.operatorKeyword, T.modifier, T.self], class: 'swc-key'},
            {tag: [T.function(T.variableName), T.function(T.propertyName), T.className, T.labelName], class: 'swc-fn'}, {tag: [T.special(T.variableName)], class: 'swc-lc'},
            {tag: [T.punctuation, T.separator, T.brace, T.squareBracket, T.paren], class: 'swc-pun'}, {tag: T.strong, class: 'swc-strong'}, {tag: T.emphasis, class: 'swc-em'},
            {tag: T.invalid, class: 'swc-bad'},
        ]);
        const Quiet = Annotation.define(); // un changement fait par l'app (pas par la personne) : pas de onChange

        /* ── l'élément choisi dans l'aperçu : ses lignes surlignées (un seul .swc-mark, comme avant) ── */
        const setMark = StateEffect.define();
        const markField = StateField.define({
            create: () => null,
            update(v, tr) { for (const e of tr.effects) if (e.is(setMark)) return e.value; if (!v) return v; if (tr.docChanged && !tr.annotation(Quiet)) return null; return tr.docChanged ? {from: tr.changes.mapPos(v.from), to: tr.changes.mapPos(v.to)} : v; },
        });
        class MarkBox { constructor(top, h, w) { this.top = top; this.h = h; this.w = w; } draw() { const d = document.createElement('div'); d.className = 'swc-mark'; this.update(d); return d; } update(d) { d.style.top = `${this.top}px`; d.style.height = `${this.h}px`; d.style.width = `${this.w}px`; return true; } eq(o) { return o.top === this.top && o.h === this.h && o.w === this.w; } }
        const markLayer = layer({above: false, class: 'swc-marklayer',
            update: u => u.docChanged || u.viewportChanged || u.geometryChanged || u.transactions.some(t => t.effects.some(e => e.is(setMark))),
            markers(view) { const m = view.state.field(markField); if (!m) return []; const a = view.lineBlockAt(Math.min(m.from, view.state.doc.length)), b = view.lineBlockAt(Math.min(m.to, view.state.doc.length)), r = view.scrollDOM.getBoundingClientRect();
                const base = view.documentTop - (r.top - view.scrollDOM.scrollTop); return [new MarkBox(base + a.top, b.bottom - a.top, view.scrollDOM.scrollWidth)]; }});

        /* ── 🔍 les trouvailles de la recherche ── */
        const setHits = StateEffect.define();
        const hitsField = StateField.define({
            create: () => Decoration.none,
            update(v, tr) { for (const e of tr.effects) if (e.is(setHits)) return e.value; return v.map(tr.changes); },
            provide: f => EditorView.decorations.from(f),
        });

        /* ── 🎨 pastilles de couleur (CSS, style="", <style>) : un clic ouvre la fenêtre des couleurs de l'app ── */
        const COLOR_RX = /#[0-9a-fA-F]{8}\b|#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3,4}\b|\brgba?\(\s*\d{1,3}[\s,]+\d{1,3}[\s,]+\d{1,3}(?:\s*[,/]\s*[\d.]+%?)?\s*\)/g;
        const refs = new Set(); // les endroits des pastilles, suivis à chaque changement
        class Swatch extends WidgetType {
            constructor(color, ref) { super(); this.color = color; this.ref = ref; }
            eq(o) { return o.color === this.color && o.ref.from === this.ref.from; }
            toDOM(view) {
                const w = document.createElement('span'); w.className = 'swc-swatch'; w.setAttribute('aria-hidden', 'true');
                const c = H.parseColor(this.color), hex = c ? H.toHex(c) : '#000000', ref = this.ref;
                const field = UI()?.colorField ? UI().colorField({value: hex.slice(0, 7), compact: true, alpha: true}) : null;
                if (field) {
                    field.title = i18n('Changer la couleur'); w.appendChild(field);
                    const apply = () => { const v = String(field.input.value || ''); if (!/^#[0-9a-f]{6}([0-9a-f]{2})?$/i.test(v) || readOnly) return; const cur = view.state.sliceDoc(ref.from, ref.to); if (!new RegExp(`^(${COLOR_RX.source})$`).test(cur)) return; if (cur.toLowerCase() === v.toLowerCase()) return; view.dispatch({changes: {from: ref.from, to: ref.to, insert: v}, userEvent: 'input.color'}); ref.to = ref.from + v.length; };
                    field.input.addEventListener('input', apply); field.input.addEventListener('change', apply);
                } else { const i = document.createElement('i'); i.style.background = hex; w.appendChild(i); }
                return w;
            }
            ignoreEvent() { return true; }
        }
        const inColorZone = (state, pos) => { if (lang === 'css') return true; if (lang !== 'html') return false; const line = state.doc.lineAt(pos), before = state.sliceDoc(Math.max(0, pos - 3000), pos);
            return /\sstyle\s*=\s*"[^"]*$/i.test(line.text.slice(0, pos - line.from)) || before.lastIndexOf('<style') > before.lastIndexOf('</style'); };
        const swatches = view => {
            const b = []; refs.clear();
            for (const {from, to} of view.visibleRanges) {
                const text = view.state.sliceDoc(from, to); COLOR_RX.lastIndex = 0; let m;
                while ((m = COLOR_RX.exec(text)) && b.length < 400) { const at = from + m.index; if (!inColorZone(view.state, at)) continue; const ref = {from: at, to: at + m[0].length}; refs.add(ref); b.push(Decoration.widget({widget: new Swatch(m[0], ref), side: -1}).range(at)); }
            }
            return Decoration.set(b, true);
        };
        const swatchPlugin = ViewPlugin.fromClass(class { constructor(v) { this.decorations = swatches(v); } update(u) { if (u.docChanged) refs.forEach(r => { r.from = u.changes.mapPos(r.from, 1); r.to = u.changes.mapPos(r.to, -1); }); if (u.docChanged || u.viewportChanged) this.decorations = swatches(u.view); } }, {decorations: v => v.decorations});

        /* ── 🗺 la mini-carte (faite ici : celle de @replit n'a pas de fichier de licence) ── */
        let miniT = 0;
        const miniDraw = () => {
            miniT = 0; if (!view || mini.hidden || !mini.isConnected) return;
            const w = mini.clientWidth, h = mini.clientHeight; if (!w || !h) return;
            const dpr = root.devicePixelRatio || 1; if (mini.width !== Math.round(w * dpr) || mini.height !== Math.round(h * dpr)) { mini.width = Math.round(w * dpr); mini.height = Math.round(h * dpr); }
            const g = mini.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
            const cs = getComputedStyle(el), ink = cs.getPropertyValue('--sw-code-ink').trim() || '#555', com = cs.getPropertyValue('--sw-com').trim() || '#999', tag = cs.getPropertyValue('--sw-tag').trim() || '#b3245b';
            const doc = view.state.doc, n = doc.lines, lh = Math.max(0.5, Math.min(3, h / Math.max(1, n))), step = Math.max(1, Math.ceil(n / (h / lh)));
            g.globalAlpha = 0.55;
            for (let i = 1, y = 0; i <= n && y < h; i += step, y += lh) {
                const t = doc.line(i).text.slice(0, 160); let x = 0, run = 0, start = 0;
                for (let k = 0; k <= t.length; k++) { const sp = k === t.length || t[k] === ' ' || t[k] === '\t'; if (!sp && !run) start = k; if (!sp) run++; if (sp && run) { const s0 = t.slice(start, start + 2); g.fillStyle = s0.startsWith('<') ? tag : s0.startsWith('//') || s0.startsWith('/*') || s0.startsWith('<!') ? com : ink; g.fillRect(start * 0.6, y, Math.max(0.6, run * 0.6), Math.max(0.5, lh - 0.4)); run = 0; } x = k; }
                void x;
            }
            g.globalAlpha = 1;
            const sd = view.scrollDOM, total = Math.min(h, Math.ceil(n / step) * lh) || h, vh = Math.max(8, sd.clientHeight / Math.max(1, sd.scrollHeight) * total), vt = sd.scrollTop / Math.max(1, sd.scrollHeight) * total;
            g.fillStyle = 'rgba(5, 93, 255, .16)'; g.fillRect(0, vt, w, vh); g.strokeStyle = 'rgba(5, 93, 255, .7)'; g.lineWidth = 1; g.strokeRect(0.5, vt + 0.5, w - 1, vh - 1);
            mini.dataset.lines = String(n);
        };
        const miniLater = (ms = 120) => { if (!miniT) miniT = setTimeout(miniDraw, ms); };
        const miniGo = e => { const r = mini.getBoundingClientRect(), n = view.state.doc.lines, lh = Math.max(0.5, Math.min(3, r.height / Math.max(1, n))), step = Math.max(1, Math.ceil(n / (r.height / lh))), total = Math.min(r.height, Math.ceil(n / step) * lh) || r.height;
            const f = clamp((e.clientY - r.top) / total, 0, 1), sd = view.scrollDOM; sd.scrollTop = f * sd.scrollHeight - sd.clientHeight / 2; miniLater(0); };
        mini.addEventListener('pointerdown', e => { e.preventDefault(); mini.setPointerCapture?.(e.pointerId); miniGo(e); const mv = ev => miniGo(ev), up = () => { mini.removeEventListener('pointermove', mv); mini.removeEventListener('pointerup', up); }; mini.addEventListener('pointermove', mv); mini.addEventListener('pointerup', up); });
        mini.title = i18n('Mini-carte : cliquer ou glisser pour aller plus loin dans le fichier');

        /* ── complétion : celle d'avant (balises, attributs, CSS, JS) et celle qui connaît le site ── */
        const complete = ctx => {
            const pos = ctx.pos, off = Math.max(0, pos - 4000), slice = ctx.state.sliceDoc(off, pos), l = lang === 'php' ? 'html' : lang;
            const r1 = l === 'md' ? null : H.completions(slice, slice.length, l), r2 = H.siteCompletions(slice, slice.length, l, opts.symbols?.());
            const all = [r2, r1].filter(Boolean); if (!all.length) return ctx.explicit ? null : null;
            const from = off + all[0].from, seen = new Set(), options = [];
            all.filter(r => off + r.from === from).forEach(r => r.items.forEach(it => { if (seen.has(it.label)) return; seen.add(it.label); options.push({label: it.label, detail: it.hint || undefined, type: r === r2 ? 'variable' : 'keyword',
                apply: (v, c, a, b) => v.dispatch({changes: {from: a, to: b, insert: it.insert}, selection: {anchor: a + it.insert.length - (it.back || 0)}, userEvent: 'input.complete'})}); }));
            return options.length ? {from, options, filter: false} : null;
        };

        /* ── 🩺 vérification : celle d'avant, plus la vraie syntaxe du JS, les propriétés CSS, le contraste, l'ordre des titres ── */
        let diags = [];
        const jsErrors = state => {
            const out = [], seen = new Set(); if (lang !== 'js' && lang !== 'html') return out;
            const tree = Lg.ensureSyntaxTree(state, state.doc.length, 400) || Lg.syntaxTree(state);
            tree.iterate({enter: n => {
                if (out.length >= 12 || !n.type.isError) return;
                if (lang === 'html') { let p = n.node.parent, inJs = false; while (p) { if (p.name === 'Script') { inJs = true; break; } p = p.parent; } if (!inJs) return; }
                const line = state.doc.lineAt(n.from); if (seen.has(line.number)) return; seen.add(line.number);
                out.push({from: n.from, to: Math.max(n.to, Math.min(line.to, n.from + 1)), severity: 'error', source: 'JS', message: i18n('Erreur de syntaxe JavaScript à la ligne {n} (une parenthèse, une accolade, une virgule ou un guillemet de trop ou qui manque ?).', {n: String(line.number)})});
            }});
            return out;
        };
        const lintSource = v => {
            const st = v.state, text = st.doc.toString(), l = lang === 'php' ? 'html' : lang;
            const list = text.length > 400000 || l === 'md' ? [] : [...H.lintCode(text, l), ...H.lintExtra(text, l, {vars: opts.vars?.() || {}})];
            const at = n => st.doc.line(Math.min(Math.max(1, n), st.doc.lines));
            diags = [...list.map(x => { const line = at(x.line); return {from: line.from, to: line.to, severity: 'warning', source: '🩺', message: x.msg}; }), ...(text.length > 400000 ? [] : jsErrors(st))].sort((a, b) => a.from - b.from);
            paintLint(); return diags;
        };
        const paintLint = () => {
            lintEl.textContent = diags.length ? `⚠️ ${i18n('{n} à vérifier', {n: diags.length})}` : i18n('✓ Rien à signaler'); lintEl.classList.toggle('is-warn', !!diags.length);
            lintEl.title = diags.slice(0, 12).map(d => i18n('Ligne {n} : {msg}', {n: String(view.state.doc.lineAt(Math.min(d.from, view.state.doc.length)).number), msg: d.message})).join('\n') || i18n('Le code a l’air bien formé.');
        };
        const lintNext = () => { if (!diags.length) return say(i18n('Rien à signaler.')); const cur = view.state.selection.main.head, d = diags.find(x => x.from > cur) || diags[0]; api.reveal(d.from); say(i18n('Ligne {n} : {msg}', {n: String(view.state.doc.lineAt(d.from).number), msg: d.message})); };

        /* ── les commandes ── */
        const dispatchUser = (spec, ev = 'input') => view.dispatch({...spec, userEvent: ev, scrollIntoView: true});
        const minimal = (a, b) => { let s = 0; const n = Math.min(a.length, b.length); while (s < n && a.charCodeAt(s) === b.charCodeAt(s)) s++; let e = 0; while (e < n - s && a.charCodeAt(a.length - 1 - e) === b.charCodeAt(b.length - 1 - e)) e++; return {from: s, to: a.length - e, insert: b.slice(s, b.length - e)}; };
        const tab = v => {
            if (readOnly) return false;
            const st = v.state, sel = st.selection;
            if (AC.completionStatus(st) === 'active') return AC.acceptCompletion(v);
            if (sel.ranges.some(r => st.doc.lineAt(r.from).number !== st.doc.lineAt(r.to).number)) return C.indentMore(v);
            if (sel.ranges.length === 1 && sel.main.empty) {
                const pos = sel.main.head, line = st.doc.lineAt(pos), before = line.text.slice(0, pos - line.from), ind = /^\s*/.exec(before)[0];
                if (lang === 'html') { const ab = H.abbrBefore(before), x = ab ? H.expandAbbr(ab) : null; if (x) { const text = x.text.split('\n').map((l, k) => (k ? ind + l : l)).join('\n'), caretIn = x.text.slice(0, x.cursor).split('\n').length - 1; dispatchUser({changes: {from: pos - ab.length, to: pos, insert: text}, selection: {anchor: pos - ab.length + x.cursor + caretIn * ind.length}}, 'input.emmet'); return true; } }
                if (lang === 'css') { const ab = /[\w#.%-]+$/.exec(before)?.[0] || '', x = ab ? H.expandCss(ab) : null; if (x) { dispatchUser({changes: {from: pos - ab.length, to: pos, insert: x.text}, selection: {anchor: pos - ab.length + x.cursor}}, 'input.emmet'); return true; } }
            }
            v.dispatch(st.changeByRange(r => ({changes: {from: r.from, to: r.to, insert: '  '}, range: EditorSelection.cursor(r.from + 2)})), {userEvent: 'input', scrollIntoView: true}); return true;
        };
        const shiftTab = v => (readOnly ? false : C.indentLess(v));
        // Entrée comme avant : le retrait de la ligne est gardé, un cran de plus après « { » ou une balise ouvrante
        const enter = v => {
            if (readOnly) return false;
            const st = v.state; if (st.selection.ranges.length > 1 || !st.selection.main.empty) return C.insertNewlineAndIndent(v);
            const s = st.selection.main.head, line = st.doc.lineAt(s), before = line.text.slice(0, s - line.from), ind = /^\s*/.exec(before)[0], prev = st.sliceDoc(s - 1, s), next = st.sliceDoc(s, s + 2);
            let ins = null, caret = 0;
            if ((prev === '>' && next === '</') || (prev === '{' && next[0] === '}')) { ins = `\n${ind}  \n${ind}`; caret = ind.length + 3; }
            else if (prev === '{' || (lang === 'html' && prev === '>' && /<[a-zA-Z][^/>]*>$/.test(before) && !H.VOID.has((/<([a-zA-Z][\w-]*)[^>]*>$/.exec(before) || [])[1]))) ins = `\n${ind}  `;
            else if (ind) ins = `\n${ind}`;
            if (ins === null) return C.insertNewlineAndIndent(v);
            dispatchUser({changes: {from: s, insert: ins}, selection: {anchor: s + (caret || ins.length)}}); return true;
        };
        const doComment = () => {
            if (readOnly) return true; const st = view.state, m = st.selection.main, text = st.doc.toString(), r = H.toggleComment(text, m.from, m.to, lang === 'md' ? 'html' : lang), ch = minimal(text, r.text);
            dispatchUser({changes: ch, selection: {anchor: r.s, head: r.e}}); status(); return true;
        };
        const doFormat = () => {
            if (readOnly) return true; const st = view.state, text = st.doc.toString(), line = st.doc.lineAt(st.selection.main.head).number, f = H.formatCode(text, lang === 'md' ? 'txt' : lang);
            if (f === text) { say(i18n('Déjà en forme.')); return true; }
            const tr = {changes: minimal(text, f)}; view.dispatch({...tr, userEvent: 'input.format'});
            const p = view.state.doc.line(Math.min(line, view.state.doc.lines)).from; view.dispatch({selection: {anchor: p}, scrollIntoView: true}); say(i18n('Code remis en forme.')); return true;
        };
        const gotoLine = async () => {
            const total = view.state.doc.lines, ask = A()?.askText;
            const a = ask ? await ask({title: '↧ Aller à la ligne', message: i18n('Le numéro de la ligne (1 à {n}), ou ligne:colonne :', {n: total}), value: '', okLabel: 'Aller'}) : null;
            const m = /^\s*(\d+)(?:\s*[:,]\s*(\d+))?/.exec(a || ''); if (!m) { view.focus(); return true; }
            const line = view.state.doc.line(Math.min(total, Math.max(1, +m[1]))), col = Math.min(line.length, Math.max(0, (+m[2] || 1) - 1));
            api.reveal(line.from + col); status(); return true;
        };
        const indentMore = v => (readOnly ? false : C.indentMore(v)), indentLess = v => (readOnly ? false : C.indentLess(v));
        const say = t => { if (!t) return; posEl.dataset.msg = t; status(); clearTimeout(say.t); say.t = setTimeout(() => { delete posEl.dataset.msg; status(); }, 1800); };

        /* ── 🔍 chercher, remplacer (la barre d'avant) ── */
        const F = {cs: false, word: false, regex: false, hits: [], k: -1};
        const paintHits = () => {
            if (findEl.hidden || !F.hits.length) { view.dispatch({effects: setHits.of(Decoration.none)}); return; }
            const len = view.state.doc.length, list = F.hits.slice(0, 3000).filter(([a, b]) => b <= len && a < b).map(([a, b], i) => Decoration.mark({class: i === F.k ? 'swc-hit is-on' : 'swc-hit'}).range(a, b));
            view.dispatch({effects: setHits.of(Decoration.set(list, true))});
        };
        const runFind = (keep = true) => {
            const text = view.state.doc.toString(), r = H.findAll(text, qEl.value, F); qEl.classList.toggle('is-bad', r === null); F.hits = r || [];
            if (!keep || F.k >= F.hits.length) F.k = F.hits.findIndex(([a]) => a >= view.state.selection.main.from); if (F.k < 0 && F.hits.length) F.k = 0;
            countEl.textContent = r === null ? i18n('Expression fausse') : qEl.value ? (F.hits.length ? `${i18n('{a} sur {b}', {a: F.k + 1, b: F.hits.length})}${F.hits.length >= 5000 ? '+' : ''}` : i18n('Aucun')) : ''; paintHits();
        };
        const goHit = d => { if (!F.hits.length) return runFind(false); F.k = (F.k + d + F.hits.length) % F.hits.length; const [a, b] = F.hits[F.k]; view.dispatch({selection: {anchor: a, head: b}, scrollIntoView: true}); qEl.focus(); countEl.textContent = i18n('{a} sur {b}', {a: F.k + 1, b: F.hits.length}); paintHits(); };
        const openFind = (rep = false) => { const rp = findEl.querySelector('.swc-rep'); findEl.hidden = false; if (rep && !readOnly) rp.hidden = false; const m = view.state.selection.main, sel = view.state.sliceDoc(m.from, m.to); if (sel && !sel.includes('\n') && sel.length < 200) qEl.value = sel; qEl.focus(); qEl.select(); runFind(false); return true; };
        const closeFind = () => { findEl.hidden = true; paintHits(); view.focus(); };
        const replaceOne = () => { if (readOnly || !F.hits.length) return; const text = view.state.doc.toString(), [a, b] = F.hits[F.k], r = H.replaceOneAt(text, qEl.value, F, rEl.value, a) || {to: b, text: rEl.value};
            dispatchUser({changes: {from: a, to: r.to, insert: r.text}, selection: {anchor: a + r.text.length}}); runFind(false); if (F.hits.length) { F.k = F.hits.findIndex(([x]) => x >= a + r.text.length); if (F.k < 0) F.k = 0; } paintHits(); qEl.focus(); };
        const replaceAll = () => { if (readOnly || !F.hits.length) return; const text = view.state.doc.toString(), r = H.replaceAllIn(text, qEl.value, F, rEl.value); if (!r) return;
            dispatchUser({changes: minimal(text, r.text)}); runFind(false); countEl.textContent = L() ? L().plural(r.n, 'remplacé', 'remplacés') : `${r.n} remplacé${r.n > 1 ? 's' : ''}`; qEl.focus(); };
        qEl.addEventListener('input', () => runFind(false));
        qEl.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); goHit(e.shiftKey ? -1 : 1); } if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeFind(); } });
        rEl.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); (e.metaKey || e.ctrlKey ? replaceAll : replaceOne)(); } if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeFind(); } });
        findEl.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return;
            if (b.dataset.swcOpt) { const k = b.dataset.swcOpt; F[k] = !F[k]; b.setAttribute('aria-pressed', String(F[k])); b.classList.toggle('is-on', F[k]); runFind(false); qEl.focus(); return; }
            ({prev: () => goHit(-1), next: () => goHit(1), close: closeFind, one: replaceOne, all: replaceAll, toggle: () => { if (readOnly) return; const r = findEl.querySelector('.swc-rep'); r.hidden = !r.hidden; if (!r.hidden) rEl.focus(); }})[b.dataset.swcF]?.(); });

        /* ── la barre du bas ── */
        const status = () => {
            const st = view.state, m = st.selection.main, line = st.doc.lineAt(m.head), col = m.head - line.from + 1, sel = st.selection.ranges.reduce((n, r) => n + r.to - r.from, 0), cur = st.selection.ranges.length;
            const mb = m.empty ? (Lg.matchBrackets(st, m.head, -1) || Lg.matchBrackets(st, m.head, 1)) : null, twin = mb && mb.matched && mb.end ? st.doc.lineAt(mb.end.from).number : 0;
            posEl.textContent = posEl.dataset.msg || `${i18n('Ligne {line}, colonne {col}', {line: String(line.number), col: String(col)})}${sel ? ` · ${L() ? L().plural(sel, 'caractère choisi', 'caractères choisis') : `${sel} caractère${sel > 1 ? 's' : ''} choisi${sel > 1 ? 's' : ''}`}` : ''}${cur > 1 ? ` · ${i18n('{n} curseurs', {n: String(cur)})}` : ''}${twin ? ` · ${i18n('jumelle ligne {n}', {n: String(twin)})}` : ''}`;
        };
        let keysOff = null;
        const showKeys = () => {
            const old = el.querySelector('.swc-keys'); if (old) { old.remove(); keysOff?.(); return true; }
            const list = [...H.KEYS_HELP, ...KEYS_MORE];
            el.insertAdjacentHTML('beforeend', `<div class="swc-keys" role="dialog" aria-label="${esc(i18n('Raccourcis du code'))}"><b>⌨ ${esc(i18n('Raccourcis'))}</b><dl>${list.map(([k, l]) => `<dt>${esc(k)}</dt><dd>${esc(i18n(l))}</dd>`).join('')}</dl><small>${i18n('Sur PC et Linux : Ctrl au lieu de ⌘, Alt au lieu de ⌥.')}</small>${ext.editorKeysPanel ? `<p><button type="button" class="swc-fb" data-swc-act="mykeys">⌨️ ${esc(i18n('Mes raccourcis…'))}</button></p>` : ''}</div>`);
            const off = ev => { if (ev.target.closest?.('.swc-keys, [data-swc-act="keys"]')) return; el.querySelector('.swc-keys')?.remove(); keysOff(); };
            keysOff = () => { document.removeEventListener('pointerdown', off, true); keysOff = null; };
            document.addEventListener('pointerdown', off, true);
            // ♿ au clavier : le focus dans la liste, Tab y reste (app-lecteurs-ecran.js), Échap la ferme et rend le focus (au bouton ⌨ ou au code)
            const pn = el.querySelector('.swc-keys'), back = document.activeElement; pn.tabIndex = -1; pn.focus({preventScroll: true});
            pn.addEventListener('keydown', ev => { if (ev.key !== 'Escape') return; ev.preventDefault(); ev.stopPropagation(); showKeys(); (back?.isConnected && back !== document.body ? back : view.contentDOM).focus({preventScroll: true}); });
            return true;
        };
        /** ⌨️ ses raccourcis à soi : le réglage de l'app (heritage-editorkeys.js), onglet « Mon site web » */
        const myKeys = () => {
            el.querySelector('.swc-keys')?.remove(); keysOff?.();
            if (!ext.editorKeysPanel || !ext.openDialog) return;
            try { localStorage.setItem('genealogie-editor-shortcuts-tab', 'website'); } catch (_) {}
            ext.openDialog({eyebrow: i18n('MON SITE WEB'), title: i18n('⌨️ Mes raccourcis'), wide: true, submitLabel: i18n('Fermer'), body: '<div data-swc-keysbox></div>', onOpen: d => ext.editorKeysPanel(d.querySelector('[data-swc-keysbox]')), onSubmit: () => {}});
        };

        /* ── 🧩 morceaux, 🖼 image, ⚙️ confort ── */
        const insertText = (text, cursor) => { if (readOnly) return; const m = view.state.selection.main; dispatchUser({changes: {from: m.from, to: m.to, insert: text}, selection: {anchor: m.from + (cursor ?? text.length)}}); view.focus(); };
        const snipLang = () => (lang === 'php' ? 'html' : lang);
        const snippets = anchor => {
            const U = UI(); if (!U?.menuAt) return; const l = snipLang(), p = prefs(), mine = p.snippets.filter(s => s.lang === l), sel = view.state.sliceDoc(view.state.selection.main.from, view.state.selection.main.to);
            const put = body => { const line = view.state.doc.lineAt(view.state.selection.main.from), ind = /^\s*/.exec(line.text)[0], r = H.snippetText(body, ind); insertText(r.text, r.cursor); };
            const items = [...H.SNIPPETS.filter(s => s.lang === l).map(s => ({icon: '🧩', label: i18n(s.name), run: () => put(s.body)})), ...(mine.length ? ['-', ...mine.map(s => ({icon: '⭐', label: s.name, run: () => put(s.body)}))] : []), '-',
                {icon: '＋', label: i18n('Garder la sélection comme morceau…'), disabled: !sel.trim(), run: async () => { const n = await A()?.askText?.({title: i18n('🧩 Nouveau morceau'), message: i18n('Son nom (il sera proposé dans 🧩 pour ce langage) :'), value: '', okLabel: i18n('Garder')}); if (!n?.trim()) return; const q = prefs(); q.snippets = [...q.snippets, {lang: l, name: n.trim().slice(0, 80), body: sel.slice(0, 20000)}].slice(-100); savePrefs(q); toast(i18n('Morceau « {n} » gardé.', {n: n.trim().slice(0, 80)}), 'success'); }},
                ...(mine.length ? [{icon: '🗑', label: i18n('Retirer un de mes morceaux…'), run: () => setTimeout(() => U.menuAt(anchor, mine.map(s => ({icon: '🗑', label: s.name, run: () => { const before = prefs(); const q = prefs(); q.snippets = q.snippets.filter(x => !(x.lang === s.lang && x.name === s.name && x.body === s.body)); savePrefs(q); A()?.undoToast?.(i18n('Morceau « {n} » retiré', {n: s.name}), {undo: () => savePrefs(before)}); }})), {title: i18n('Retirer un morceau')}), 0)}] : [])];
            U.menuAt(anchor, items, {title: i18n('🧩 Morceaux de code')});
        };
        const insertImage = async () => {
            if (readOnly) return; const m = await opts.pickImage?.(); if (!m || !m.src) return;
            const alt = String(m.alt || ''), l = snipLang(), text = l === 'css' ? `url("${m.src}")` : l === 'md' ? `![${alt.replace(/[[\]]/g, '')}](${m.src})` : `<img src="${esc(m.src)}" alt="${esc(alt)}" loading="lazy">`;
            insertText(text);
        };
        const applyPrefs = () => {
            P = prefs(); el.style.setProperty('--swc-fs', `${P.fontSize}px`); el.dataset.cmtheme = P.theme; mini.hidden = !P.minimap; el.classList.toggle('has-mini', P.minimap);
            view?.dispatch({effects: wrapC.reconfigure(P.wrap ? EditorView.lineWrapping : [])}); view?.requestMeasure(); miniLater(60);
        };
        const comfort = anchor => {
            const U = UI(); if (!U?.menuAt) return; const p = prefs(), set = (k, v) => { const q = prefs(); q[k] = v; savePrefs(q); };
            U.menuAt(anchor, [
                {icon: 'A−', label: i18n('Texte plus petit ({n} px)', {n: String(Math.max(10, p.fontSize - 1))}), disabled: p.fontSize <= 10, run: () => set('fontSize', p.fontSize - 1)},
                {icon: 'A+', label: i18n('Texte plus grand ({n} px)', {n: String(Math.min(24, p.fontSize + 1))}), disabled: p.fontSize >= 24, run: () => set('fontSize', p.fontSize + 1)},
                '-', {icon: '↩', label: i18n('Retour à la ligne automatique'), checked: p.wrap, run: () => set('wrap', !p.wrap)}, {icon: '🗺', label: i18n('Mini-carte'), checked: p.minimap, run: () => set('minimap', !p.minimap)},
                '-', ...THEMES.map(([k, l]) => ({icon: '🎨', label: i18n(l), checked: p.theme === k, run: () => set('theme', k)})),
                ...(ext.editorKeysPanel ? ['-', {icon: '⌨️', label: i18n('Mes raccourcis…'), run: myKeys}] : []),
            ], {title: i18n('⚙️ Confort de l’éditeur')});
        };
        const onPrefs = () => applyPrefs(); root.addEventListener('lcnda-site-code-prefs', onPrefs);

        const act = (k, b) => ({find: () => openFind(), goto: gotoLine, comment: doComment, format: doFormat, keys: showKeys, mykeys: myKeys, snip: () => snippets(b), image: insertImage, comfort: () => comfort(b),
            foldall: () => Lg.foldAll(view), unfoldall: () => Lg.unfoldAll(view), dupline: () => !readOnly && C.copyLineDown(view), delline: () => !readOnly && C.deleteLine(view), nextsame: () => S.selectNextOccurrence(view),
            minimap: () => { const q = prefs(); q.minimap = !q.minimap; savePrefs(q); }, wrap: () => { const q = prefs(); q.wrap = !q.wrap; savePrefs(q); }})[k]?.();
        el.addEventListener('click', e => { const b = e.target.closest('[data-swc-act]'); if (!b || !el.contains(b)) return; act(b.dataset.swcAct, b); });
        lintEl.addEventListener('click', lintNext); lintEl.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); lintNext(); } });

        /* ── les touches (les mêmes qu'avant ; avant celles de CodeMirror) ── */
        const keys = [
            {key: 'Tab', run: tab, shift: shiftTab}, {key: 'Enter', run: enter},
            {key: 'Mod-f', run: () => openFind(false), preventDefault: true}, {key: 'Mod-Alt-f', run: () => openFind(true), preventDefault: true}, {key: 'Ctrl-h', run: () => openFind(true), preventDefault: true},
            {key: 'Meta-g', run: () => { if (findEl.hidden) openFind(); else goHit(1); return true; }, shift: () => { if (findEl.hidden) openFind(); else goHit(-1); return true; }, preventDefault: true},
            {key: 'Ctrl-g', run: () => { gotoLine(); return true; }, preventDefault: true},
            {key: 'Mod-/', run: doComment, preventDefault: true}, {key: 'Mod-d', run: S.selectNextOccurrence, preventDefault: true},
            {key: 'Shift-Mod-k', run: v => (readOnly ? false : C.deleteLine(v)), preventDefault: true},
            {key: 'Shift-Alt-ArrowDown', run: v => (readOnly ? false : C.copyLineDown(v)), preventDefault: true}, {key: 'Shift-Alt-ArrowUp', run: v => (readOnly ? false : C.copyLineUp(v)), preventDefault: true},
            {key: 'Alt-ArrowDown', run: v => (readOnly ? false : C.moveLineDown(v)), preventDefault: true}, {key: 'Alt-ArrowUp', run: v => (readOnly ? false : C.moveLineUp(v)), preventDefault: true},
            {key: 'Shift-Alt-f', run: doFormat, preventDefault: true}, {key: 'Mod-]', run: indentMore, preventDefault: true}, {key: 'Mod-[', run: indentLess, preventDefault: true},
            {key: 'Escape', run: () => { if (!findEl.hidden) { closeFind(); return true; } if (el.querySelector('.swc-keys')) { showKeys(); return true; } return false; }},
        ];
        let view = null;
        const state = EditorState.create({doc: String(opts.value ?? ''), extensions: [
            Prec.highest(keymap.of(AC.completionKeymap)), Prec.high(keymap.of(keys)),
            lineNumbers(), Lg.foldGutter({markerDOM: open => { const s = document.createElement('span'); s.className = 'swc-fold'; s.textContent = open ? '▾' : '▸'; s.title = open ? i18n('Plier') : i18n('Déplier'); return s; }}), highlightActiveLineGutter(), highlightSpecialChars(), C.history(), drawSelection(), dropCursor(),
            EditorState.allowMultipleSelections.of(true), EditorView.clickAddsSelectionRange.of(e => e.altKey || e.metaKey || e.ctrlKey), Lg.indentOnInput(), Lg.indentUnit.of('  '), EditorState.tabSize.of(2),
            Lg.syntaxHighlighting(hl), Lg.bracketMatching(), AC.closeBrackets(), AC.autocompletion({override: [complete], icons: false, activateOnTyping: true, maxRenderedOptions: 40}),
            S.highlightSelectionMatches({minSelectionLength: 2}), highlightActiveLine(), Li.linter(lintSource, {delay: 450}), Li.lintGutter(),
            keymap.of([...AC.closeBracketsKeymap, ...C.defaultKeymap, ...C.historyKeymap, ...Lg.foldKeymap, ...Li.lintKeymap]),
            langC.of(langExt(lang)), wrapC.of(P.wrap ? EditorView.lineWrapping : []), roC.of([EditorState.readOnly.of(readOnly), EditorView.editable.of(!readOnly)]),
            markField, markLayer, hitsField, swatchPlugin,
            // une fermeture tapée à la main devant celle posée toute seule : on « passe dessus » (pas de doublon), comme l'ancien éditeur
            EditorView.inputHandler.of((v, from, to, text) => {
                if (text !== '>' || from !== to || (lang !== 'html' && lang !== 'md' && lang !== 'php') || v.state.selection.ranges.length > 1) return false;
                const c = /<\/([a-zA-Z][\w-]*)$/.exec(v.state.sliceDoc(Math.max(0, from - 80), from)), close = c ? `${c[0]}>` : '';
                if (!c || v.state.sliceDoc(to, to + close.length) !== close) return false;
                v.dispatch({changes: {from, to: to + close.length, insert: '>'}, selection: {anchor: from + 1}, userEvent: 'input.type'}); return true;
            }),
            EditorView.contentAttributes.of({'aria-label': i18n(opts.label || 'Code'), spellcheck: 'false', autocapitalize: 'off', autocorrect: 'off', 'data-ui-off': '', 'data-ctx-off': ''}),
            EditorView.updateListener.of(u => {
                if (u.docChanged) { const quiet = u.transactions.every(t => t.annotation(Quiet)); if (!quiet) onChange(u.state.doc.toString()); if (!findEl.hidden) runFind(); miniLater(); }
                if (u.selectionSet || u.docChanged) status();
                if (u.selectionSet && !u.docChanged && u.transactions.some(t => t.isUserEvent('select'))) onCursor(u.state.selection.main.head);
                if (u.viewportChanged || u.geometryChanged) miniLater(30);
            }),
        ]});
        view = new EditorView({state, parent: $('.swc-cmhost')});
        view.scrollDOM.addEventListener('scroll', () => miniLater(16), {passive: true});
        applyPrefs(); status(); paintLint();
        const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => miniLater(30)) : null; ro?.observe(el);

        const api = {
            el, view, ta: null, engine: 'cm',
            get value() { return view.state.doc.toString(); },
            set value(v) { v = String(v ?? ''); const cur = view.state.doc.toString(); if (v === cur) return; const ch = minimal(cur, v); view.dispatch({changes: ch, annotations: [Quiet.of(true), Transaction.addToHistory.of(false)]}); if (!findEl.hidden) runFind(); },
            setLang(l) { if (l === lang) return; lang = l; el.dataset.lang = l; AC.closeCompletion(view); view.dispatch({effects: langC.reconfigure(langExt(l))}); Li.forceLinting(view); },
            openFind, gotoLine, format: doFormat, comment: doComment,
            get lang() { return lang; },
            focus() { view.focus(); },
            reveal(from, to = from) { const len = view.state.doc.length; from = clamp(from, 0, len); to = clamp(to, 0, len); view.dispatch({selection: {anchor: from, head: to}, effects: EditorView.scrollIntoView(from, {y: 'center'})}); view.focus(); status(); },
            setCursor(p) { const len = view.state.doc.length; view.dispatch({selection: {anchor: clamp(p, 0, len)}}); },
            cursor() { return view.state.selection.main.head; },
            mark(from, to = from) {
                if (from == null || from < 0) { view.dispatch({effects: setMark.of(null)}); return; }
                const len = view.state.doc.length, a = clamp(from, 0, len), b = clamp(Math.max(from, to), 0, len);
                view.dispatch({effects: [setMark.of({from: a, to: b}), EditorView.scrollIntoView(a, {y: 'nearest', yMargin: 60})]});
            },
            /* en plus de l'éditeur simple */
            cursors() { return view.state.selection.ranges.map(r => [r.anchor, r.head]); },
            foldAll() { Lg.foldAll(view); }, unfoldAll() { Lg.unfoldAll(view); }, folded() { let n = 0; Lg.foldedRanges(view.state).between(0, view.state.doc.length, () => { n++; }); return n; },
            diagnostics() { return diags.map(d => ({line: view.state.doc.lineAt(Math.min(d.from, view.state.doc.length)).number, msg: d.message, severity: d.severity})); },
            lintNow() { Li.forceLinting(view); },
            snippets(anchor) { snippets(anchor || el.querySelector('[data-swc-act="snip"]')); }, insertImage, comfort(anchor) { comfort(anchor || el.querySelector('[data-swc-act="comfort"]')); }, prefs, applyPrefs,
            insert: insertText, minimap: () => ({hidden: mini.hidden, lines: Number(mini.dataset.lines || 0)}), readOnly,
            destroy() { root.removeEventListener('lcnda-site-code-prefs', onPrefs); ro?.disconnect(); view.destroy(); },
        };
        return api;
    }

    ext.siteCodeCM = {create, prefs, savePrefs, THEMES, PREF};
})(typeof window !== 'undefined' ? window : globalThis);
