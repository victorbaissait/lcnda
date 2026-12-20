/**
 * 🌐 Mon site web — le bloc « 📈 Diagramme en code » : un diagramme écrit en texte (Mermaid, Vega-Lite, Graphviz DOT),
 * le texte à gauche, l'image à droite, puis figé en SVG nettoyé dans la page (le visiteur n'a rien à charger).
 * Les bibliothèques (assets/vendor/mermaid, vega, viz) ne se chargent que quand on écrit un tel diagramme,
 * et seulement dans une petite page isolée (iframe sandbox sans allow-same-origin, CSP sans réseau) :
 * elles ne tournent jamais avec l'origine de l'app, et ce qu'elles rendent repasse par siteKit.cleanSvg
 * (ni script, ni style, ni foreignObject, ni lien vers l'extérieur).
 * Mermaid : securityLevel « strict », étiquettes sans HTML. Vega-Lite : aucune donnée par adresse (url).
 * « ⤓ Insérer mes données » : des nombres de la base (website_chart_data), jamais les vivants ni le confidentiel.
 */
(function () {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const L = () => window.LCNDA_I18N || null;
    const i18n = (s, v) => (L() ? L().t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? v[k] : m)));
    const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const A = () => window.LCNDA_APP;
    const K = () => ext.siteKit;
    const toast = (...a) => A()?.toast?.(...a);
    const MAX_SRC = 60000;

    const LANGS = [
        {key: 'mermaid', name: 'Mermaid', lic: 'MIT', what: 'schémas, organigrammes, frises, étapes', plus: 'très répandu (GitHub, GitLab, Notion le lisent), facile à écrire', minus: 'peu fait pour les graphiques de chiffres',
            libs: ['assets/vendor/mermaid/mermaid.min.js?v=1'],
            example: 'flowchart TD\n  A[Jean VALOMBRE] --> B[Marie VALOMBRE]\n  A --> C[Paul VALOMBRE]\n  C --> D[Louise DURAND]\n'},
        {key: 'vegalite', name: 'Vega-Lite', lic: 'BSD-3', what: 'graphiques de données', plus: 'la référence en dataviz (Altair en Python, Jupyter)', minus: 's’écrit en JSON, moins lisible',
            libs: ['assets/vendor/vega/vega.min.js?v=1', 'assets/vendor/vega/vega-lite.min.js?v=1', 'assets/vendor/vega/vega-interpreter.js?v=1'],
            example: JSON.stringify({title: 'Naissances par décennie', data: {values: [{decennie: '1850', nombre: 4}, {decennie: '1860', nombre: 7}, {decennie: '1870', nombre: 5}, {decennie: '1880', nombre: 9}]}, mark: 'bar', encoding: {x: {field: 'decennie', type: 'ordinal', title: 'Décennie'}, y: {field: 'nombre', type: 'quantitative', title: 'Naissances'}}}, null, 2) + '\n'},
        {key: 'dot', name: 'Graphviz (DOT)', lic: 'EPL-2.0 · MIT', what: 'graphes et arbres', plus: 'très ancien et solide, bon pour les grands réseaux', minus: 'plus austère, plus lourd (WebAssembly)',
            libs: ['assets/vendor/viz/viz-global.js?v=1'],
            example: 'digraph famille {\n  node [shape=box];\n  "Jean VALOMBRE" -> "Paul VALOMBRE";\n  "Marie MAZAUD" -> "Paul VALOMBRE";\n  "Paul VALOMBRE" -> "Louise VALOMBRE";\n  "Anne LACOMBE" -> "Louise VALOMBRE";\n}\n'},
    ];
    const LANG = Object.fromEntries(LANGS.map(l => [l.key, l]));

    /* ═════ La petite page isolée qui dessine ═════ */
    // Elle reçoit le texte des bibliothèques (lu à la même origine par l'app), puis des demandes {id, lang, src} ; elle répond {id, ok, svg|err}.
    // 🛡 la petite page (srcdoc) hérite de la protection de la fenêtre (lib/csp.php) : ses scripts portent le jeton de la page, et Vega
    // dessine sans eval (vega-interpreter : parse(…, {ast: true}), expr: expressionInterpreter)
    // Vega : le « sanitize » d'un lien (href) répond « # » (le lien est retiré ensuite par cleanSvg) ; un refus y faisait planter Vega (« null.href »)
    const FRAME_JS = String.raw`(function(){'use strict';var P=parent,loaded=false,viz=null,NONCE=(document.currentScript&&document.currentScript.nonce)||'';
function reply(m){m.lcDg=1;try{P.postMessage(m,'*');}catch(e){}}
function msg(e){return String(e&&e.message||e||'?').slice(0,600);}
function hasUrl(o,d){if(d>80)return true;if(Array.isArray(o)){for(var i=0;i<o.length;i++)if(hasUrl(o[i],d+1))return true;return false;}if(o&&typeof o==='object'){for(var k in o){if(k==='url'||hasUrl(o[k],d+1))return true;}}return false;}
var PROPS=['fill','stroke','stroke-width','stroke-dasharray','stroke-linecap','stroke-linejoin','opacity','fill-opacity','stroke-opacity','font-family','font-size','font-weight','font-style','text-anchor','dominant-baseline','text-decoration'];
var SHAPES=/^(svg|g|path|rect|circle|ellipse|line|polyline|polygon|text|tspan|marker|use)$/;
function inline(text){var host=document.createElement('div');host.innerHTML=text;var svg=host.querySelector('svg');if(!svg)throw new Error('pas de dessin');document.body.appendChild(host);
var els=[svg].concat([].slice.call(svg.querySelectorAll('*'))).filter(function(el){return SHAPES.test(el.localName);});
var vals=els.map(function(el){var cs=getComputedStyle(el);return PROPS.map(function(p){return cs.getPropertyValue(p);});});
els.forEach(function(el,i){PROPS.forEach(function(p,j){var v=vals[i][j];if(v&&v!=='normal'&&v!=='auto'&&!/url\(/.test(v))el.setAttribute(p,v);});if(getComputedStyle(el).display==='none')el.setAttribute('display','none');});
[].slice.call(svg.querySelectorAll('style')).forEach(function(s){s.remove();});
[].slice.call(svg.querySelectorAll('[class]')).forEach(function(el){el.removeAttribute('class');});
var out=new XMLSerializer().serializeToString(svg);host.remove();return out;}
function mermaidSvg(src,id,c){var M=window.mermaid;c=c&&typeof c==='object'?c:{};var tv={},hx=/^#[0-9a-fA-F]{6}$/;['primaryColor','lineColor','primaryTextColor','primaryBorderColor'].forEach(function(k){if(hx.test(c[k]||''))tv[k]=c[k];});var ff=/^[\w ,"-]{1,80}$/.test(c.font||'')?c.font:'system-ui, sans-serif';if(c.font)tv.fontFamily=ff;
M.initialize({startOnLoad:false,securityLevel:'strict',htmlLabels:false,flowchart:{htmlLabels:false},class:{htmlLabels:false},state:{htmlLabels:false},theme:/^(default|neutral|forest|dark|base)$/.test(c.theme||'')?c.theme:'default',themeVariables:tv,fontFamily:ff});
return M.render('lcdg'+id,src).then(function(r){var s=inline(r.svg);var junk=document.getElementById('dlcdg'+id);if(junk)junk.remove();return s;},function(e){var junk=document.getElementById('dlcdg'+id);if(junk)junk.remove();throw e;});}
function vegaSvg(src){var spec;try{spec=JSON.parse(src);}catch(e){throw new Error('JSON : '+msg(e));}
if(hasUrl(spec,0))throw new Error('URL');
var no=function(){return Promise.reject(new Error('URL'));};var loader={load:no,sanitize:function(u,o){return o&&o.context==='href'?Promise.resolve({href:'#'}):no();},http:no,file:no};
var vg=window.vegaLite.compile(spec).spec;if(hasUrl(vg.data||[],0))throw new Error('URL');
var V=window.vega,view=new V.View(V.parse(vg,null,{ast:true}),{renderer:'none',loader:loader,expr:V.expressionInterpreter});
return view.toSVG().then(function(s){view.finalize();return s;});}
function dotSvg(src){return (viz?Promise.resolve(viz):window.Viz.instance().then(function(v){viz=v;return v;})).then(function(v){return v.renderString(src,{format:'svg'});});}
function render(m){var src=String(m.src||'');try{if(m.lang==='mermaid')return mermaidSvg(src,m.id,m.cfg);if(m.lang==='vegalite')return vegaSvg(src);if(m.lang==='dot')return dotSvg(src);}catch(e){return Promise.reject(e);}return Promise.reject(new Error('?'));}
addEventListener('message',function(e){if(e.source!==P)return;var m=e.data;if(!m||typeof m!=='object'||m.lcDg!==1)return;
if(Array.isArray(m.lib)){if(loaded)return;loaded=true;try{m.lib.forEach(function(t){var s=document.createElement('script');if(NONCE)s.nonce=NONCE;s.textContent=String(t);document.head.appendChild(s);});reply({ready:true});}catch(err){reply({ready:false,err:msg(err)});}return;}
if(typeof m.id==='number'){var p;try{p=render(m);}catch(err){p=Promise.reject(err);}Promise.resolve(p).then(function(svg){reply({id:m.id,ok:true,svg:String(svg)});},function(err){reply({id:m.id,ok:false,err:msg(err)});});}});
reply({hello:true});})();`;
    const FRAME_CSP = "default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval'; style-src 'unsafe-inline'; img-src data:; font-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'";
    const frameDoc = () => `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${esc(FRAME_CSP)}"><style>body{margin:0;font:14px system-ui,sans-serif;background:#fff;color:#111}</style></head><body><script${window.LCNDA_CSP?.nonce ? ` nonce="${esc(window.LCNDA_CSP.nonce)}"` : ''}>${FRAME_JS}<\/script></body></html>`;

    const engines = {}; let seq = 0;
    const libText = {};
    const fetchLib = url => libText[url] || (libText[url] = fetch(url, {credentials: 'same-origin'}).then(r => { if (!r.ok) throw new Error(`${url} : ${r.status}`); return r.text(); }).catch(e => { delete libText[url]; throw e; }));

    /** la page isolée d'un langage, prête (bibliothèques chargées) */
    function engine(lang) {
        if (engines[lang]) return engines[lang];
        const def = LANG[lang]; if (!def) return Promise.reject(new Error('?'));
        const e = engines[lang] = new Promise((resolve, reject) => {
            const fr = document.createElement('iframe');
            fr.setAttribute('sandbox', 'allow-scripts'); fr.setAttribute('aria-hidden', 'true'); fr.tabIndex = -1; fr.title = 'diagramme';
            fr.className = 'sw-cdg-engine'; fr.dataset.lang = lang;
            fr.style.cssText = 'position:fixed;left:-10000px;top:0;width:1200px;height:900px;border:0;visibility:hidden;pointer-events:none';
            const pend = new Map();
            const api = {frame: fr, pend, send: m => fr.contentWindow?.postMessage({...m, lcDg: 1}, '*')};
            const timer = setTimeout(() => { fail(new Error(i18n('La bibliothèque {name} ne répond pas.', {name: def.name}))); }, 60000);
            const fail = err => { clearTimeout(timer); window.removeEventListener('message', on); fr.remove(); delete engines[lang]; reject(err); };
            const on = ev => {
                if (ev.source !== fr.contentWindow) return; // seulement cette petite page
                const m = ev.data; if (!m || typeof m !== 'object' || m.lcDg !== 1) return;
                if (m.hello) { Promise.all(def.libs.map(fetchLib)).then(lib => api.send({lib})).catch(fail); return; }
                if (m.ready === true) { clearTimeout(timer); resolve(api); return; }
                if (m.ready === false) return fail(new Error(String(m.err || '?').slice(0, 300)));
                if (typeof m.id === 'number' && pend.has(m.id)) { const p = pend.get(m.id); pend.delete(m.id); clearTimeout(p.t); if (m.ok && typeof m.svg === 'string') p.ok(m.svg); else p.ko(new Error(String(m.err || '?').slice(0, 600))); }
            };
            window.addEventListener('message', on);
            fr.srcdoc = frameDoc();
            document.body.appendChild(fr);
        });
        return e;
    }
    /** le message d'erreur, en mots simples quand on sait */
    function niceErr(lang, err) {
        const m = String(err?.message || err || '');
        if (m === 'URL') return i18n('Les données par adresse (url) ne sont pas permises : écris-les dans « values ».');
        return m.replace(/\s+at\s[\s\S]*$/, '').slice(0, 500) || i18n('Ce texte ne se dessine pas.');
    }
    /** texte → SVG nettoyé (sans script, sans style, sans lien vers l'extérieur) */
    // cfg (facultatif, Mermaid seulement) : {theme, primaryColor, lineColor, primaryTextColor, primaryBorderColor, font} — 📈 Diagrammes (heritage-diagram-code.js) ; le site web n'en passe pas
    async function render(lang, src, cfg = null) {
        const text = String(src || ''); if (!text.trim()) throw new Error(i18n('Écris le diagramme à gauche.'));
        if (text.length > MAX_SRC) throw new Error(i18n('Ce diagramme est trop long.'));
        const e = await engine(lang), id = ++seq;
        const raw = await new Promise((ok, ko) => { const t = setTimeout(() => { e.pend.delete(id); ko(new Error(i18n('Trop long à dessiner.'))); }, 30000); e.pend.set(id, {ok, ko, t}); e.send({id, lang, src: text, ...(cfg && typeof cfg === 'object' ? {cfg: JSON.parse(JSON.stringify(cfg))} : {})}); })
            .catch(err => { throw new Error(niceErr(lang, err)); });
        const svg = K()?.cleanSvg ? K().cleanSvg(raw, {name: i18n('Diagramme en code'), prefix: `cd${id.toString(36)}`}) : '';
        if (!svg) throw new Error(i18n('Ce texte ne se dessine pas.'));
        return svg;
    }

    /* ═════ Le texte gardé dans la page (pour le rouvrir et le modifier) ═════ */
    const encode = s => { const b = new TextEncoder().encode(String(s)); let t = ''; for (let i = 0; i < b.length; i += 0x8000) t += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(t); };
    const decode = s => { try { const t = atob(String(s || '')); return new TextDecoder().decode(Uint8Array.from(t, c => c.charCodeAt(0))); } catch (_) { return ''; } };
    /** le bloc posé dans la page */
    function figureHtml({lang, src, svg, caption = ''}) {
        const l = LANG[lang] ? lang : 'mermaid';
        return `<figure class="lc-code-diagramme" data-lc-name="Diagramme en code" data-lc-diagram-lang="${l}" data-lc-texte="${encode(src)}">\n      ${svg}\n      <figcaption>${esc(caption)}</figcaption>\n    </figure>`;
    }
    /** un bloc de la page → {lang, src, caption} */
    function read(el) {
        if (!el) return null;
        const lang = LANG[el.getAttribute('data-lc-diagram-lang')] ? el.getAttribute('data-lc-diagram-lang') : 'mermaid';
        return {lang, src: decode(el.getAttribute('data-lc-texte')), caption: (el.querySelector('figcaption')?.textContent || '').trim()};
    }

    /* ═════ ⤓ Insérer mes données (Vega-Lite) ═════ */
    const DATA = [['naissances', 'Naissances par décennie'], ['deces', 'Décès par décennie'], ['prenoms', 'Prénoms les plus portés']];
    function vegaFromRows(r) {
        const rows = (Array.isArray(r?.rows) ? r.rows : []).slice(0, 400);
        if (r?.what === 'prenoms') return {title: r.title || i18n('Prénoms les plus portés'), data: {values: rows.map(x => ({prenom: String(x.prenom || ''), nombre: Number(x.nombre) || 0}))}, mark: 'bar',
            encoding: {y: {field: 'prenom', type: 'nominal', sort: '-x', title: i18n('Prénom')}, x: {field: 'nombre', type: 'quantitative', title: i18n('Personnes')}}};
        return {title: r?.title || '', data: {values: rows.map(x => ({decennie: String(x.decennie || ''), nombre: Number(x.nombre) || 0}))}, mark: 'bar',
            encoding: {x: {field: 'decennie', type: 'ordinal', title: i18n('Décennie')}, y: {field: 'nombre', type: 'quantitative', title: r?.what === 'deces' ? i18n('Décès') : i18n('Naissances')}}};
    }
    async function myData(what) {
        const w = DATA.some(([k]) => k === what) ? what : 'naissances';
        const r = await A().api('website_chart_data', {what: w});
        return JSON.stringify(vegaFromRows(r), null, 2) + '\n';
    }

    /* ═════ 📐 L'atelier de mise en page ═════ */
    async function toLayout(title, svg, caption = '') {
        const KL = ext.layoutKit; if (!KL?.openEditor) return toast(i18n('L’atelier de mise en page n’est pas disponible ici.'), 'error');
        try {
            const th = (KL.THEMES || [])[0], doc = KL.themeDoc(th, ''); doc.title = title;
            const m = /viewBox="[\d.-]+ [\d.-]+ ([\d.]+) ([\d.]+)"/.exec(svg) || [0, 100, 60], ratio = Number(m[2]) / Number(m[1]) || .6;
            const w = 150, h = Math.min(200, w * ratio), x = 30;
            const items = [KL.textItem({x, y: 25, w, h: 14, html: `<p data-ps="ps-title">${esc(title)}</p>`, name: i18n('Titre')}),
                KL.shapeItem('frame', {x, y: 45, w, h, src: `data:image/svg+xml;base64,${encode(svg)}`, srcName: title, fit: 'fit', fill: 'none', stroke: {c: 'none', w: 0}, name: i18n('Diagramme')})];
            if (caption) items.push(KL.textItem({x, y: 50 + h, w, h: 14, html: `<p data-ps="ps-body">${esc(caption)}</p>`, name: i18n('Légende')}));
            doc.pages = [{id: KL.nid ? KL.nid('p') : 'p1', master: doc.masters?.[0]?.id || 'A', items}];
            await KL.openEditor({id: 0, name: title, doc});
        } catch (e) { toast(e?.message || String(e), 'error'); }
    }
    const layoutLabel = () => `📐 ${i18n('Améliorer dans l’atelier de mise en page')}`;

    /* ═════ La fenêtre ═════ */
    /** ouvre l'éditeur du diagramme ; → {lang, src, svg, caption} ou null (fermée) */
    function open(init = {}) {
        if (!ext.openDialog) return Promise.resolve(null);
        const texts = Object.fromEntries(LANGS.map(l => [l.key, l.example]));
        let lang = LANG[init.lang] ? init.lang : 'mermaid';
        if (typeof init.src === 'string' && init.src.trim()) texts[lang] = init.src;
        let last = {lang: '', src: '', svg: ''}, gen = 0, done = null;
        return new Promise(resolve => {
            const card = l => `<button type="button" class="sw-cdg-lang${l.key === lang ? ' is-on' : ''}" data-cdg-lang="${l.key}" aria-pressed="${l.key === lang}"><b>${esc(l.name)} <span class="sw-cdg-lic">(${esc(l.lic)})</span></b><small>${esc(i18n(l.what))}</small><small class="sw-cdg-pc">✓ ${esc(i18n(l.plus))} · ✗ ${esc(i18n(l.minus))}</small></button>`;
            const dlg = ext.openDialog({eyebrow: i18n('MON SITE WEB'), title: i18n('📈 Diagramme en code'), wide: true, submitLabel: init.src ? i18n('Mettre à jour le diagramme') : i18n('Mettre dans la page'),
                body: `<p class="sw-hint">${esc(i18n('Écris à gauche, le dessin se fait à droite. Rien ne s’exécute dans ton site : le diagramme y est figé en image.'))}</p>
                    <div class="sw-cdg-langs" role="group" aria-label="${esc(i18n('Langage'))}">${LANGS.map(card).join('')}</div>
                    <div class="sw-cdg-work"><textarea class="sw-cdg-src" data-cdg-src spellcheck="false" autocomplete="off" aria-label="${esc(i18n('Le texte du diagramme'))}"></textarea><div class="sw-cdg-out" data-cdg-out aria-live="polite"></div></div>
                    <div class="sw-cdg-bar"><button type="button" class="button small secondary" data-cdg-ex>${esc(i18n('Exemple'))}</button><span class="spacer"></span><select data-cdg-what aria-label="${esc(i18n('Quelles données ?'))}">${DATA.map(([k, l]) => `<option value="${k}">${esc(i18n(l))}</option>`).join('')}</select><button type="button" class="button small secondary" data-cdg-data title="${esc(i18n('Des nombres de ta base, sans les personnes vivantes ni les fiches confidentielles'))}">${esc(`⤓ ${i18n('Insérer mes données')}`)}</button><button type="button" class="button small secondary" data-cdg-layout>${esc(layoutLabel())}</button></div>
                    <label>${esc(i18n('Légende (sous le diagramme)'))}<input type="text" data-cdg-cap maxlength="200" value="${esc(init.caption || '')}"></label>`,
                onOpen: d => {
                    const ta = d.querySelector('[data-cdg-src]'), out = d.querySelector('[data-cdg-out]');
                    ta.value = texts[lang];
                    let t = 0;
                    const draw = async () => {
                        const my = ++gen, l = lang, src = ta.value;
                        out.setAttribute('aria-busy', 'true');
                        if (!out.firstElementChild) out.innerHTML = `<span class="muted">${esc(i18n('Dessin en cours…'))}</span>`;
                        try {
                            const svg = await render(l, src); if (my !== gen) return;
                            last = {lang: l, src, svg}; out.innerHTML = svg; // nettoyé par cleanSvg : ni script, ni lien vers l'extérieur
                        } catch (e) {
                            if (my !== gen) return; last = {lang: '', src: '', svg: ''};
                            out.innerHTML = ''; const p = document.createElement('p'); p.className = 'sw-cdg-err'; p.textContent = e?.message || String(e); out.append(p);
                        } finally { if (my === gen) out.removeAttribute('aria-busy'); }
                    };
                    d._cdgDraw = draw;
                    const setLang = k => {
                        if (!LANG[k] || k === lang) return; texts[lang] = ta.value; lang = k; ta.value = texts[lang];
                        d.querySelectorAll('[data-cdg-lang]').forEach(b => { const on = b.dataset.cdgLang === lang; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on)); });
                        out.innerHTML = ''; draw();
                    };
                    ta.addEventListener('input', () => { clearTimeout(t); t = setTimeout(draw, 350); });
                    ta.addEventListener('keydown', e => { if (e.key === 'Tab' && !e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); ta.setRangeText('  ', ta.selectionStart, ta.selectionEnd, 'end'); ta.dispatchEvent(new Event('input')); } });
                    d.addEventListener('click', async e => {
                        const lb = e.target.closest('[data-cdg-lang]'); if (lb) return setLang(lb.dataset.cdgLang);
                        if (e.target.closest('[data-cdg-ex]')) { const before = ta.value; ta.value = LANG[lang].example; draw(); if (before !== ta.value) A()?.undoToast?.(i18n('Exemple mis'), {undo: () => { ta.value = before; draw(); }}); return; }
                        if (e.target.closest('[data-cdg-data]')) {
                            const b = e.target.closest('[data-cdg-data]'); b.disabled = true;
                            try {
                                const json = await myData(d.querySelector('[data-cdg-what]').value);
                                setLang('vegalite'); const before = ta.value; ta.value = json; texts.vegalite = json; draw();
                                A()?.undoToast?.(i18n('Tes données sont dans le diagramme'), {undo: () => { ta.value = before; texts.vegalite = before; draw(); }});
                            } catch (err) { toast(err?.message || String(err), 'error'); } finally { b.disabled = false; }
                            return;
                        }
                        if (e.target.closest('[data-cdg-layout]')) {
                            if (!last.svg) return toast(i18n('Le diagramme ne se dessine pas encore.'), 'error');
                            return toLayout(d.querySelector('[data-cdg-cap]').value.trim() || i18n('Diagramme en code'), last.svg, d.querySelector('[data-cdg-cap]').value.trim());
                        }
                    });
                    draw();
                },
                onSubmit: async form => {
                    const ta = form.querySelector('[data-cdg-src]');
                    if (!last.svg || last.src !== ta.value || last.lang !== lang) await form.closest('dialog')._cdgDraw();
                    if (!last.svg) { toast(i18n('Le diagramme ne se dessine pas encore.'), 'error'); return false; }
                    done = {lang: last.lang, src: last.src, svg: last.svg, caption: form.querySelector('[data-cdg-cap]').value.trim().slice(0, 200)};
                    // dans la page tout de suite : l'événement « close » d'une <dialog> arrive plus tard (une tâche après close()),
                    // la page restait un instant sans le diagramme alors que la fenêtre était déjà fermée
                    resolve(done);
                    return true;
                }});
            dlg.addEventListener('close', () => resolve(done));
        });
    }

    ext.siteDiagram = {LANGS, LANG, open, render, encode, decode, figureHtml, read, vegaFromRows, myData, toLayout, layoutLabel, FRAME_CSP};
})();
