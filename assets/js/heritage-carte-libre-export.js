/* LCNDA — 🖌 Carte à dessiner, vague 2 : ENVOYER ET EXPORTER (maquette docs/design/cartes-qgis.html, vue E).
 *  Se branche sur le moteur (heritage-carte-libre.js) par son API seulement : registerExporter, onOpen, collect, render(Sync), exportAs.
 *
 *  · « 📤 Envoyer vers… » (le menu commun de l'app, heritage-envoyer.js : ext.sendTo) : Dessin vectoriel (en calques modifiables OU
 *    en un seul dessin — E3), Retouche, Mise en page, Montage, Présentation, Studio d'animation, Mon site web (bloc « carte » qui
 *    reste lié et modifiable, ou dessin figé), page HTML autonome, fichiers PNG / SVG / PDF.
 *  · Export HTML autonome (E4) : version légère par défaut (le dessin + sa légende ; bulles au survol, calques à cocher, zoom) ;
 *    version « avec curseur du temps », signalée plus lourde. Tout est dans le fichier : rien n'est chargé depuis Internet.
 *  · Liée ou figée (E1) : dans la barre de l'outil, « 🔗 Liée ▾ / 📌 Figée ▾ » → « 📌 Figer maintenant », « 🔗 Relier »,
 *    « ↻ Mettre à jour maintenant » (collect(spec) → spec.frozen = {at, data}) ; ↶ Annuler (⌘Z) dans l'outil et dans le message.
 *  · « Masquer les personnes vivantes » (E2) : coché par défaut pour tout ce qui sort de l'app (aussi les ⤓ PNG / SVG / PDF du menu
 *    ⤓ Exporter) ; les vivantes, peut-être vivantes ou confidentielles (lib/carte_libre.php : cl_hidden, même règle que les lieux à
 *    l'adresse) ne sont pas dans l'export : ni leurs points ni leurs noms. En mode consultation (et pour les invités du réseau,
 *    qui consultent) : rien ne part.
 *
 *  API : window.LCNDA_EXT.carteLibreExport = {prepare(spec, {hideLiving, sources}) → {spec figée et nettoyée, data, removed, kept, persons},
 *        cleanData(data, {hideLiving}), buildHtml(spec, {fragment, time, hideLiving, sources}) → {html, frames}, layeredSvg(svg, spec),
 *        openSend(spec, {name, tool, to}), freeze(tool), relink(tool), refresh(tool), canSend()}
 *  Réglages : genealogie-carte-libre → {envoi: {to, hide, sources, link, vector, fmt, html, time, file}}.
 *  Textes : assets/i18n/src/carte-libre-export.tsv. Essai : tests/test-carte-libre-export.js. Styles : assets/css/carte-libre-export.css.
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const T = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? String(v[k]) : m)));
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const A = () => root.LCNDA_APP || {};
    const UI = () => root.LCNDA_UI || {};
    const CL = () => ext.carteLibre;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const clone = v => JSON.parse(JSON.stringify(v ?? null));
    const hasDoc = () => typeof document !== 'undefined' && !!document.body;
    /** consultation (et invités du réseau, qui consultent la base en lecture seule) : rien ne part */
    const kiosk = () => hasDoc() && (document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly'));
    const toast = (m, k) => (A().toast ? A().toast(m, k) : null);
    const PREF = 'genealogie-carte-libre';
    const pref = () => { try { const v = JSON.parse(localStorage.getItem(PREF) || '{}'); return v && typeof v.envoi === 'object' && v.envoi ? v.envoi : {}; } catch (_) { return {}; } };
    const setPref = patch => { try { const v = JSON.parse(localStorage.getItem(PREF) || '{}') || {}; v.envoi = {...(v.envoi && typeof v.envoi === 'object' ? v.envoi : {}), ...patch}; localStorage.setItem(PREF, JSON.stringify(v)); } catch (_) {} };
    const FC = f => ({type: 'FeatureCollection', features: f || []});
    const NOSEND = 'Mode consultation : rien ne part de l’app.';
    function canSend() { if (kiosk()) { toast(T(NOSEND), 'error'); return false; } return true; }

    /* ═════════ E2 : masquer les personnes vivantes (et confidentielles) ═════════ */
    const idsOf = p => { const o = []; if (Number(p?.person_id)) o.push(Number(p.person_id)); if (Array.isArray(p?.ids)) p.ids.forEach(x => { if (Number(x)) o.push(Number(x)); }); return [...new Set(o)]; };
    /** parmi ces personnes, celles qu'on ne montre pas (serveur : cl_hidden) ; null si le serveur ne répond pas */
    async function hiddenOf(ids) {
        ids = [...new Set(ids.map(Number).filter(Boolean))]; const out = new Set(); if (!ids.length) return out;
        try { for (let i = 0; i < ids.length; i += 400) { const r = await A().api('cl_hidden', {ids: ids.slice(i, i + 400).join(',')}); if (!r || !Array.isArray(r.hidden)) throw new Error('cl_hidden'); r.hidden.forEach(x => out.add(Number(x))); } return out; } catch (_) { return null; }
    }
    /** les données de chaque calque sans les personnes cachées : leurs points et leurs noms ne partent pas */
    async function cleanData(data, {hideLiving = true} = {}) {
        const out = {}; let removed = 0, kept = 0; const gone = new Set();
        const all = hideLiving ? Object.values(data || {}).flatMap(fc => (fc?.features || []).flatMap(f => idsOf(f.properties))) : [];
        const hid = hideLiving ? await hiddenOf(all) : new Set(), now = new Date().getFullYear();
        // sans réponse du serveur : prudence, on cache tout ce qui a moins de 100 ans ou pas de date
        const isHidden = (id, p) => (hid ? hid.has(id) : !(Number(p.year) && Number(p.year) <= now - 100));
        for (const [k, fc] of Object.entries(data || {})) {
            if (!fc || !Array.isArray(fc.features)) { out[k] = fc; continue; }
            const feats = [];
            for (let f of fc.features) {
                const p = f.properties || {}, ids = idsOf(p), ev = ids.length || p.person || p.cat || p.tag;
                if (hideLiving) {
                    if (p.private || p.living || p.hidden) { removed++; ids.forEach(i => gone.add(i)); continue; }
                    const bad = ids.filter(i => isHidden(i, p));
                    if (bad.length && bad.length === ids.length) { removed++; bad.forEach(i => gone.add(i)); continue; }
                    if (bad.length) { bad.forEach(i => gone.add(i)); f = {...f, properties: {...p, ids: (p.ids || []).filter(i => !bad.includes(Number(i))), persons: [], person: ''}}; } // une rue où vivent aussi des vivants : on garde la rue, sans les noms
                }
                feats.push(f); if (ev) kept++;
            }
            out[k] = {...fc, features: feats};
        }
        return {data: out, removed, kept, persons: gone.size};
    }
    /** la Spec qui part : ses données figées et nettoyées (rien n'est relu ensuite), les sources dessous ou non */
    async function prepare(spec0, {hideLiving = true, sources = true} = {}) {
        const C = CL(), spec = C.normalize(spec0);
        const raw = spec.frozen?.data ? clone(spec.frozen.data) : await C.collect(spec);
        spec.layers.forEach(L => { if (L.data?.features && !raw[L.id]) raw[L.id] = L.data; });
        const r = await cleanData(raw, {hideLiving});
        const out = clone(spec); delete out.__cl; out.layers.forEach(L => { if (L.data && r.data[L.id]) delete L.data; });
        out.frozen = {at: spec.frozen?.at || new Date().toISOString(), data: r.data};
        if (sources === false) out.deco.attribution = false;
        return {spec: out, ...r};
    }
    const summary = P => T('Personnes vivantes ou confidentielles masquées : {h} · événements gardés : {k}', {h: P.persons || P.removed, k: P.kept});

    /* ═════════ Les briques : SVG en calques nommés, PNG ═════════ */
    const slug = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase().slice(0, 30);
    const layerName = (L, C = CL()) => L.name || (L.type === 'text' ? String(L.style?.text || T('Texte libre')).slice(0, 28) : L.type === 'annotation' ? String(L.style?.text || T('Annotation')).slice(0, 28) : T(C.sources[L.source]?.label || L.type));
    /** E3 « en calques modifiables » : chaque calque devient un groupe nommé (le Dessin vectoriel en fait un groupe à son nom) */
    function layeredSvg(svg, spec) {
        const used = new Set(), nameOf = id => { const L = spec.layers.find(x => x.id === id); let n = `calque-${slug(L ? layerName(L) : id) || 'sans-nom'}`; let k = 2; while (used.has(n)) n = `${n.replace(/-\d+$/, '')}-${k++}`; used.add(n); return n; };
        return svg.replace(/<g data-cl-layer="([^"]+)"/g, (m, id) => `${m} id="${nameOf(id)}"`).replace(/<g data-cl-deco="1"/, '<g data-cl-deco="1" id="titre-legende-echelle"');
    }
    const svgText = async spec => (await CL().exportAs('svg', spec, {download: false})).text();
    const pngBlob = (spec, dpr = 2) => CL().exportAs('png', spec, {download: false, dpr});
    function downloadBlob(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
    const fileBase = (spec, name) => (A().safeExportFilename ? A().safeExportFilename(name || spec.title || 'carte', 'carte') : slug(name || spec.title) || 'carte');

    /* ═════════ E4 : la page HTML autonome ═════════ */
    /** le groupe <g data-cl-layer="id">…</g> d'un SVG (groupes imbriqués compris) */
    function groupOf(svg, id, at = `<g data-cl-layer="${id}"`) {
        const i = svg.indexOf(at); if (i < 0) return '';
        const re = /<g\b|<\/g>/g; re.lastIndex = i; let d = 0, m;
        while ((m = re.exec(svg))) { d += m[0] === '</g>' ? -1 : 1; if (!d) return svg.slice(i, m.index + 4); }
        return '';
    }
    const TIME_TYPES = ['points', 'heat', 'hex'];
    /** les images du curseur du temps : pour chaque année, les calques de points redessinés avec ce qui s'est passé jusque-là */
    function timeFrames(spec, data) {
        const C = CL(), Ls = spec.layers.filter(L => TIME_TYPES.includes(L.type) && L.visible !== false && data[L.id]);
        const years = Ls.flatMap(L => data[L.id].features.map(f => Number(f.properties?.year)).filter(y => y > 0)).sort((a, b) => a - b);
        if (years.length < 2 || years[0] === years.at(-1)) return null;
        const y0 = years[0], y1 = years.at(-1), span = y1 - y0, step = span <= 40 ? 1 : span <= 120 ? 5 : span <= 300 ? 10 : Math.max(25, Math.ceil(span / 100)), frames = []; // une année fausse (« 18500512 ») : une centaine d’images, pas des milliers
        for (let y = Math.floor(y0 / step) * step; ; y += step) {
            const Y = Math.min(y + step - 1, y1 + 0), d2 = {...data};
            Ls.forEach(L => { d2[L.id] = FC(data[L.id].features.filter(f => !(Number(f.properties?.year) > Y))); });
            const svg = C.renderSync(spec, {data: d2}), defs = (svg.match(/<defs>([\s\S]*?)<\/defs>/) || [])[1] || '';
            frames.push({y: Y, g: Ls.map(L => groupOf(svg, L.id)), d: (defs.match(/<radialGradient\b[\s\S]*?<\/radialGradient>/g) || []).join('')}); // les dégradés de la chaleur de cette image
            if (Y >= y1) break;
        }
        return {ids: Ls.map(L => L.id), frames, y0, y1};
    }
    const HTML_CSS = id => `#${id}{--clh-ink:#111;--clh-bg:#fff;--clh-acc:#055dff;margin:0 auto 1.2em;max-width:1100px;font:14px/1.4 system-ui,-apple-system,"Segoe UI",sans-serif;color:var(--clh-ink)}
#${id} *{box-sizing:border-box}#${id} .clh-box{position:relative;border:2px solid #111;box-shadow:6px 6px 0 rgba(5,93,255,.34);overflow:hidden;background:var(--clh-bg);touch-action:none;cursor:grab}
#${id} .clh-box>svg{display:block;width:100%;height:auto}#${id} .clh-bar{display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center;margin:10px 0 4px}
#${id} button{border:2px solid #111;background:#fff;color:#111;font:700 13px system-ui,sans-serif;min-width:34px;min-height:32px;padding:3px 9px;cursor:pointer;border-radius:0}#${id} button:hover{background:#eaf2ff}
#${id} label{display:inline-flex;gap:5px;align-items:center;font-size:13px}#${id} .clh-tip{position:absolute;pointer-events:none;background:#111;color:#fff;font-size:12.5px;padding:4px 8px;max-width:260px;white-space:pre-line;display:none;z-index:2}
#${id} .clh-time{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:8px 0}#${id} .clh-time input{flex:1 1 200px;min-width:0}#${id} .clh-year{font:800 16px system-ui,sans-serif;min-width:4ch}
#${id} figcaption{font-size:12px;color:#555;margin-top:6px}#${id} figcaption a{color:inherit}
@media (prefers-color-scheme:dark){#${id}{--clh-ink:#eee}#${id} figcaption{color:#bbb}#${id} button{background:#1b1f27;color:#eee;border-color:#888}#${id} .clh-box{border-color:#888}}`;
    /** le petit programme de la page (bulles au survol, calques à cocher, zoom, curseur du temps) : sans rien charger d'ailleurs */
    const HTML_JS = id => `(function(){var R=document.getElementById(${JSON.stringify(id)});if(!R)return;var box=R.querySelector('.clh-box'),svg=box.querySelector('svg'),tip=R.querySelector('.clh-tip');
var vb=(svg.getAttribute('viewBox')||'0 0 900 620').split(/[\\s,]+/).map(Number),W=vb[2],H=vb[3],v=vb.slice();svg.removeAttribute('width');svg.removeAttribute('height');
function prep(el){[].slice.call(el.querySelectorAll('title')).forEach(function(t){var p=t.parentNode;if(p&&p!==svg){p.setAttribute('data-tip',t.textContent);p.removeChild(t);}});}prep(svg);
function setV(){svg.setAttribute('viewBox',v.map(function(x){return Math.round(x*10)/10;}).join(' '));}
function zoom(f,cx,cy){var w=v[2]*f,h=v[3]*f;if(w>W*1.001){v=vb.slice();setV();return;}if(w<W/12)return;cx=cx==null?v[0]+v[2]/2:cx;cy=cy==null?v[1]+v[3]/2:cy;v=[cx-(cx-v[0])*f,cy-(cy-v[1])*f,w,h];setV();}
function pt(e){var r=svg.getBoundingClientRect();return[v[0]+(e.clientX-r.left)/r.width*v[2],v[1]+(e.clientY-r.top)/r.height*v[3]];}
box.addEventListener('wheel',function(e){e.preventDefault();var p=pt(e);zoom(e.deltaY<0?.8:1.25,p[0],p[1]);},{passive:false});
var drag=null;box.addEventListener('pointerdown',function(e){drag={x:e.clientX,y:e.clientY,v:v.slice()};});
box.addEventListener('pointermove',function(e){var t=e.target.closest&&e.target.closest('[data-tip]');if(t&&!drag){var r=box.getBoundingClientRect();tip.textContent=t.getAttribute('data-tip');tip.style.display='block';tip.style.left=Math.min(r.width-180,e.clientX-r.left+12)+'px';tip.style.top=(e.clientY-r.top+12)+'px';}else tip.style.display='none';
 if(drag){var r2=svg.getBoundingClientRect();v=[drag.v[0]-(e.clientX-drag.x)/r2.width*v[2],drag.v[1]-(e.clientY-drag.y)/r2.height*v[3],v[2],v[3]];setV();}});
window.addEventListener('pointerup',function(){drag=null;});box.addEventListener('pointerleave',function(){tip.style.display='none';});
box.addEventListener('keydown',function(e){var s=v[2]/8,m={ArrowLeft:[-s,0],ArrowRight:[s,0],ArrowUp:[0,-s],ArrowDown:[0,s]}[e.key];if(m){e.preventDefault();v[0]+=m[0];v[1]+=m[1];setV();}else if(e.key==='+'||e.key==='='){zoom(.8);}else if(e.key==='-'){zoom(1.25);}});
R.addEventListener('click',function(e){var b=e.target.closest('[data-z]');if(!b)return;var z=b.getAttribute('data-z');if(z==='in')zoom(.8);else if(z==='out')zoom(1.25);else{v=vb.slice();setV();}});
var off={};function show(){[].slice.call(R.querySelectorAll('[data-lay]')).forEach(function(c){var g=svg.querySelector('[data-cl-layer="'+c.getAttribute('data-lay')+'"]');if(g)g.style.display=c.checked?'':'none';});}
R.addEventListener('change',function(e){if(e.target.hasAttribute('data-lay'))show();});
var TJ=R.querySelector('script[data-clh-time]');if(TJ){var D=JSON.parse(TJ.textContent),rg=R.querySelector('.clh-time input'),yr=R.querySelector('.clh-year'),fd=document.createElementNS('http://www.w3.org/2000/svg','defs');svg.insertBefore(fd,svg.firstChild);
 function frame(i){var f=D.frames[i];if(!f)return;fd.innerHTML=f.d||'';D.ids.forEach(function(id,k){var g=svg.querySelector('[data-cl-layer="'+id+'"]');if(g&&f.g[k]){var t=document.createElementNS('http://www.w3.org/2000/svg','g');t.innerHTML=f.g[k];var n=t.firstElementChild;if(n){g.parentNode.replaceChild(n,g);prep(n);}}});yr.textContent=f.y;show();}
 rg.max=D.frames.length-1;rg.value=rg.max;frame(D.frames.length-1);rg.addEventListener('input',function(){frame(+rg.value);});
 var play=R.querySelector('[data-play]'),tm=0;play.addEventListener('click',function(){if(tm){clearInterval(tm);tm=0;play.textContent='\\u25B6';return;}if(+rg.value>=+rg.max)rg.value=0;play.textContent='\\u23F8';tm=setInterval(function(){if(+rg.value>=+rg.max){clearInterval(tm);tm=0;play.textContent='\\u25B6';return;}rg.value=+rg.value+1;frame(+rg.value);},700);});}
})();`;
    /** la page (ou le morceau de page) : le dessin et sa légende, interactif ; avec le curseur du temps si demandé (plus lourd) */
    async function buildHtml(spec0, {fragment = false, time = false, hideLiving = true, sources = true, title = ''} = {}) {
        const C = CL(), P = await prepare(spec0, {hideLiving, sources}), s = P.spec;
        let svg = await svgText(s);
        const id = `carte-lcnda-${Math.random().toString(36).slice(2, 8)}`, ttl = title || s.title || T('Carte');
        const lays = [...s.layers].reverse().filter(L => L.visible !== false && L.type !== 'annotation' && L.type !== 'text');
        const tf = time ? timeFrames(s, P.data) : null;
        const used = [...new Set(s.layers.map(L => L.source).filter(k => k && C.sources[k] && (C.sources[k].attribution || C.sources[k].url)))].map(k => C.sources[k]);
        const cites = used.map(d => `${d.url ? `<a href="${esc(d.url)}" rel="noopener noreferrer">${esc(T(d.attribution || d.label))} ↗</a>` : esc(T(d.attribution || d.label))}${d.licence ? ` (${esc(T(d.licence))})` : ''}`).join(' · ');
        svg = svg.replace(/^<svg /, '<svg tabindex="0" ');
        const tjson = tf ? JSON.stringify({ids: tf.ids, frames: tf.frames}).replace(/</g, '\\u003c') : '';
        const body = `<figure class="carte-lcnda" id="${id}">
<div class="clh-bar"><span role="group" aria-label="${esc(T('Zoom'))}"><button type="button" data-z="in" aria-label="${esc(T('Zoomer'))}">＋</button> <button type="button" data-z="out" aria-label="${esc(T('Dézoomer'))}">−</button> <button type="button" data-z="fit">⤢ ${esc(T('Tout voir'))}</button></span>
${lays.length > 1 ? `<span role="group" aria-label="${esc(T('Calques'))}">${lays.map(L => `<label><input type="checkbox" data-lay="${esc(L.id)}" checked> ${esc(layerName(L, C))}</label>`).join(' ')}</span>` : ''}</div>
<div class="clh-box">${svg}<div class="clh-tip" role="status"></div></div>
${tf ? `<div class="clh-time"><button type="button" data-play aria-label="${esc(T('Lecture'))}">▶</button><input type="range" min="0" value="0" step="1" aria-label="${esc(T('Année'))}"><span class="clh-year" aria-live="polite"></span><small>${esc(T('Ce qui s’est passé jusqu’à cette année ({a}–{b})', {a: tf.y0, b: tf.y1}))}</small></div><script type="application/json" data-clh-time>${tjson}</script>` : ''}
<figcaption>${esc(ttl)}${cites && sources !== false ? ` — ${T('Sources :')} ${cites}` : ''}${hideLiving ? ` — ${esc(T('Sans les personnes vivantes ni les fiches confidentielles.'))}` : ''}</figcaption>
<style>${HTML_CSS(id)}</style>
<script>${HTML_JS(id)}</script>
</figure>`;
        const html = fragment ? body : `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(ttl)}</title>
<style>body{margin:0;padding:16px;background:#fbfbfb;color:#111}@media (prefers-color-scheme:dark){body{background:#12151c;color:#eee}}h1{font:800 20px system-ui,sans-serif;margin:0 auto 10px;max-width:1100px}</style></head>
<body><h1>${esc(ttl)}</h1>
${body}
</body></html>`;
        return {html, frames: tf ? tf.frames.length : 0, removed: P.removed, kept: P.kept, persons: P.persons};
    }

    /* ═════════ E1 : liée ou figée ═════════ */
    const undoToast = (msg, undo) => (A().undoToast ? A().undoToast(msg, {undo}) : toast(msg));
    async function freshData(spec) { const s = clone(spec); delete s.frozen; try { CL().dataCache.clear(); } catch (_) {} return CL().collect(s); }
    async function freeze(tool, {refresh = false} = {}) {
        if (!tool) return null; const before = tool.spec(), data = await freshData(before);
        tool.set({...before, linked: false, frozen: {at: new Date().toISOString(), data}});
        undoToast(refresh ? T('↻ Carte mise à jour avec la généalogie d’aujourd’hui (toujours figée)') : T('📌 Carte figée : elle ne bouge plus quand la généalogie change'), () => tool.set(before));
        return tool.spec();
    }
    function relink(tool) {
        if (!tool) return null; const before = tool.spec(), s = tool.spec(); delete s.frozen; s.linked = true; tool.set(s);
        undoToast(T('🔗 Carte reliée : elle se met à jour quand la généalogie change'), () => tool.set(before));
        return tool.spec();
    }
    const refresh = tool => freeze(tool, {refresh: true});
    const fmtDate = iso => { try { return new Date(String(iso).length === 10 ? iso + 'T12:00:00' : iso).toLocaleDateString(document.documentElement.lang || 'fr', {day: 'numeric', month: 'long', year: 'numeric'}); } catch (_) { return String(iso || '').slice(0, 10); } };
    function linkMenu(tool, btn) {
        const s = tool.spec(), frozen = !!s.frozen;
        const items = frozen ? [
            {icon: '🔗', label: T('Relier'), help: T('elle se mettra à jour quand la généalogie change'), run: () => { relink(tool); paintLink(tool); }},
            {icon: '↻', label: T('Mettre à jour maintenant'), help: T('reprendre la généalogie d’aujourd’hui, puis rester figée'), run: async () => { await refresh(tool); paintLink(tool); }},
        ] : [{icon: '📌', label: T('Figer maintenant'), help: T('la carte garde ses données d’aujourd’hui et ne bouge plus'), run: async () => { await freeze(tool); paintLink(tool); }}];
        if (UI().menuAt) UI().menuAt(btn, items, {title: frozen ? T('📌 Figée le {d}', {d: fmtDate(s.frozen.at)}) : T('🔗 Liée à la généalogie')}); else items[0].run();
    }
    function paintLink(tool) {
        const b = tool?.el?.querySelector('[data-clx="link"]'); if (!b) return; const s = tool.spec(), fz = !!s.frozen;
        b.textContent = fz ? `📌 ${T('Figée')} ▾` : `🔗 ${T('Liée')} ▾`; b.classList.toggle('is-frozen', fz);
        b.title = fz ? T('Figée le {d} : la carte ne bouge plus', {d: fmtDate(s.frozen.at)}) : T('Liée : la carte se met à jour quand la généalogie change');
    }

    /* ═════════ E3 : dans le Dessin vectoriel, comme une carte du mode Plan, ré-modifiable ═════════ */
    /** la carte en un groupe du vectoriel : un sous-groupe nommé par calque (fond, calques, titre-légende), géoréférencé ; le groupe garde
     *  la Spec (o.carteLibre) : double-clic ou « ✎ Modifier dans la Carte à dessiner » la rouvre dans son outil, puis le dessin est refait */
    async function vectorGroup(spec0, {hide = true, sources = true, id = 0, name = '', base = 'carte'} = {}) {
        const C = CL(), VI = ext.vectorInternals; if (!VI?.importSvgText) throw new Error(T('Le Dessin vectoriel n’est pas chargé.'));
        const spec = C.normalize(spec0), P = await prepare(spec, {hideLiving: hide, sources}), W = P.spec.view.width, H = P.spec.view.height;
        const svg = await svgText(P.spec), head = svg.match(/^<svg[^>]*>/)[0], defs = (svg.match(/<defs>[\s\S]*?<\/defs>/) || [''])[0], style = (svg.match(/<style[\s\S]*?<\/style>/) || [''])[0];
        const wrapOne = inner => `${head}${style}${defs}${inner}</svg>`, uidv = () => `cl${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
        // le vectoriel ne connaît ni les filtres ni les motifs : un calque « grain du papier » (rect sans couleur + filtre) y deviendrait un voile
        // gris par-dessus la carte ; on les enlève, les couleurs restent celles de la Carte à dessiner
        const pats = new Set([...defs.matchAll(/<pattern[^>]*\sid="([^"]+)"/g)].map(m => m[1]));
        const clean = inner => String(inner || '').replace(/<(rect|path|circle|ellipse|polygon)\b[^>]*\/>/g, el => {
            const f = el.match(/\sfill="([^"]*)"/), pu = f && f[1].match(/^url\(#([^)]+)\)/);
            if (/\sfilter="/.test(el) && !f) return ''; if (pu && pats.has(pu[1])) return ''; return el; });
        // le halo des noms (contour couleur du papier, paint-order="stroke") : le vectoriel le connaît (o.halo) mais l'import le perd ; on le remet,
        // sinon un nom de commune passe en clair sous le titre ou la légende
        const halos = txt => { try { const dd = new DOMParser().parseFromString(txt, 'image/svg+xml'); return [...dd.querySelectorAll('text')].filter(e => (e.textContent || '').trim()).map(e => { const po = e.getAttribute('paint-order') || '', st = e.getAttribute('stroke'); return /stroke/.test(po) && st && st !== 'none' ? st : ''; }); } catch (_) { return []; } };
        const texts = arr => arr.flatMap(o => (o.children ? texts(o.children) : o.type === 'text' ? [o] : []));
        const part = (inner, nm) => { let objs = []; const svgT = wrapOne(clean(inner)); try { objs = VI.importSvgText(svgT); } catch (_) { objs = []; }
            const hs = halos(svgT), ts = texts(objs); if (hs.length === ts.length) ts.forEach((o, k) => { if (hs[k]) o.halo = hs[k]; });
            return objs.length ? {id: uidv(), type: 'group', name: nm, children: objs} : null; };
        const fond = groupOf(svg, '', '<g data-cl-fond') || `<rect width="${W}" height="${H}" fill="${esc(P.spec.theme.bg)}"/>`;
        const kids = [base === 'plan' ? null : part(fond, T('Fond')), ...P.spec.layers.map(L => { const g = groupOf(svg, L.id); return g ? part(g, layerName(L)) : null; }), part(groupOf(svg, '', '<g data-cl-deco="1"'), T('Titre, légende, échelle, nord')), part((svg.match(/<text[^>]*data-cl-attrib[\s\S]*?<\/text>/) || [''])[0], T('Sources'))].filter(Boolean);
        const pr = C.project(P.spec.view.bbox, W, H, P.spec.view.projection), v = pr.view;
        const keep = spec.frozen ? P.spec : (() => { const s = clone(spec); delete s.frozen; delete s.__cl; return s; })(); // liée : on garde la Spec sans données ; figée : ses données nettoyées
        // découpée au cadre de la carte (comme dans la Carte à dessiner) : rien ne déborde sur le fond du mode Plan
        const group = {id: uidv(), type: 'group', name: `🖌 ${name || spec.title || T('Carte')}`, clip: {id: uidv(), type: 'svgpath', name: T('Cadre'), d: `M0 0H${W}V${H}H0Z`, fill: '#000000', stroke: 'none', sw: 0}, children: kids.filter(Boolean), carteLibre: {spec: keep, id: Number(id) || 0, hide, sources, base, w: W, h: H}};
        return {group, w: W, h: H, geo: {w: v[0], s: v[1], e: v[2], n: v[3], lat: (v[1] + v[3]) / 2, lon: (v[0] + v[2]) / 2, name: spec.title || ''}, P};
    }
    /** base : 'carte' (par défaut) = seulement la carte envoyée, avec son propre fond ; 'plan' = la carte sans son fond, posée sur le papier
        du mode Plan (style choisi dans l'onglet 🗺️ Plan). Jamais deux fonds ni deux jeux d'étiquettes : le mode Plan n'ajoute ni fond de carte ni noms tout seuls. */
    async function toVector(spec0, {hide = true, sources = true, id = 0, name = '', base = 'carte'} = {}) {
        const r = await vectorGroup(spec0, {hide, sources, id, name, base});
        const bg = base === 'plan' ? (ext.vectorMap?.STYLES?.modern?.paper || '#f4f1ea') : (/^#[0-9a-f]{3,8}$/i.test(r.P.spec.theme?.bg || '') ? r.P.spec.theme.bg : '#ffffff');
        return ext.openVectorEditor({name: name || spec0.title || T('Carte'), doc: {w: r.w, h: r.h, bg, kind: 'map', map: {on: true, style: 'modern', auto: false, kmgrid: false, geo: r.geo}, objs: [r.group]}});
    }
    /** double-clic sur la carte dans le vectoriel : l'outil se rouvre ; en le fermant, le dessin est refait à la même place et à la même taille */
    async function editInVector(oid) {
        const V = ext.vectorCurrent, VI = ext.vectorInternals, C = CL(); if (!V?.doc || !C) return null;
        const was = C.current(); if (was?.id?.()) { try { await was.save(); } catch (_) {} } // l'outil déjà ouvert (d'où l'on venait) est enregistré avant de céder la place
        const find = arr => { for (const o of arr || []) { if (o.id === oid) return o; const f = find(o.children); if (f) return f; } return null; };
        const o = find(V.doc.objs); if (!o?.carteLibre?.spec) return null;
        const meta = o.carteLibre, before = JSON.stringify(C.normalize(meta.spec));
        const h = C.open(meta.spec, {id: meta.id || 0, name: String(o.name || '').replace(/^🖌\s*/, ''), from: {kind: 'vector'}, onClose: async () => {
            const s = h.spec(); if (JSON.stringify(C.normalize(s)) === before) return;
            try {
                const r = await vectorGroup(s, {hide: meta.hide !== false, sources: meta.sources !== false, base: meta.base === 'plan' ? 'plan' : 'carte', id: h.id() || meta.id, name: String(o.name || '').replace(/^🖌\s*/, '')});
                const ob = VI.rbox(o), nb = VI.rbox(r.group);
                if (ob.w > 0 && nb.w > 0) { const k = ob.w / nb.w; VI.mapObj(r.group, (x, y) => [ob.x + (x - nb.x) * k, ob.y + (y - nb.y) * k], k); }
                r.group.id = o.id; ext.vectorCurrent?.replace?.(o.id, r.group, T('Carte mise à jour'));
                toast(T('✓ Carte mise à jour dans le dessin'));
            } catch (e) { toast(e.message || String(e), 'error'); }
        }});
        return h;
    }
    ext.carteLibreVector = {edit: editInVector, group: vectorGroup, send: toVector};
    if (hasDoc()) document.addEventListener('click', e => { const b = e.target.closest?.('[data-vx-cl-edit]'); if (!b) return; e.preventDefault(); editInVector(b.dataset.vxClEdit); }, true);

    /* ═════════ « 📤 Envoyer vers… » ═════════ */
    const TARGETS = [
        {key: 'vector', group: 'Dessin et image', icon: '✒️', label: 'Dans le Dessin vectoriel', help: 'une carte du mode Plan à rouvrir ici, ou un seul dessin', ready: () => !!ext.openVectorEditor},
        {key: 'retouch', group: 'Dessin et image', icon: '🎚️', label: 'Dans la Retouche des photos', help: 'en image (PNG haute définition)', ready: () => !!ext.retouchMedia},
        {key: 'layout', group: 'Montage et présentation', icon: '📐', label: 'Dans un livre de la Mise en page…', help: 'net à l’impression', ready: () => !!ext.layoutWithMedia},
        {key: 'montage-new', group: 'Montage et présentation', icon: '🎬', label: 'Dans un nouveau montage vidéo', help: '', ready: () => !!ext.newMontage},
        {key: 'keynote', group: 'Montage et présentation', icon: '🎞️', label: 'Dans une nouvelle présentation', help: '', ready: () => !!ext.keynoteWithObject},
        {key: 'anim', group: 'Montage et présentation', icon: '🎞', label: 'Dans un nouveau film du Studio d’animation', help: 'une scène « carte », liée ou figée', ready: () => !!ext.openAnimStudio},
        {key: 'site', group: 'Mon site web', icon: '🌐', label: 'Sur une page de mon site…', help: 'un bloc « carte » qui reste modifiable', ready: () => !!ext.siteReceive},
        {key: 'html', group: 'Fichier', icon: '⤓', label: 'Exporter en HTML…', help: 'une page ou un morceau de page, marche hors ligne', ready: () => true},
        {key: 'files', group: 'Fichier', icon: '⤓', label: 'Exporter en PNG, SVG, PDF', help: '', ready: () => true},
    ];
    const LINKABLE = new Set(['site', 'anim']);
    /** envoyer pour de bon (choix = ce qui est coché dans la fenêtre) */
    async function send(spec0, o, ch) {
        if (!canSend()) return null;
        if (!await titreOk(spec0, o.name)) return null;
        const C = CL(), name = String(o.name || spec0.title || T('Carte')).slice(0, 160), tool = o.tool || null;
        setPref({to: ch.to, hide: ch.hide, sources: ch.sources, link: ch.link, vector: ch.vector, vbase: ch.vbase, fmt: ch.fmt, time: ch.time, file: ch.file});
        const linked = LINKABLE.has(ch.to) && ch.link === 'liee';
        if (ch.to === 'site' && linked && tool) {
            // un bloc « carte » du site : redessiné à chaque ouverture du site (vivants masqués : spec.hideLiving), figé à l'export du site
            const s = tool.spec(); if (s.frozen || s.hideLiving !== ch.hide) { const t = {...s, hideLiving: ch.hide, linked: true}; delete t.frozen; tool.set(t); }
            const id = await tool.save(); if (!id) return null;
            return ext.siteReceive({type: 'diagram', diagram: {id, name}, name}, {anchor: o.anchor});
        }
        if (ch.to === 'anim') {
            let s; if (linked) { s = C.normalize(spec0); delete s.frozen; s.hideLiving = ch.hide; } else s = (await prepare(spec0, {hideLiving: ch.hide, sources: ch.sources})).spec;
            return ext.openAnimStudio({diagram: {spec: {...s, kind: C.KIND}, name}});
        }
        const P = await prepare(spec0, {hideLiving: ch.hide, sources: ch.sources});
        if (ch.hide && P.removed) toast(summary(P));
        const to = (key, kind, payload) => ext.sendTo(kind, payload, {to: key, title: name, anchor: o.anchor});
        if (ch.to === 'vector') return ch.vector === 'image' ? to('vector', 'image', {blob: await pngBlob(P.spec, 2)}) : toVector(spec0, {hide: ch.hide, sources: ch.sources, id: tool?.id?.() || 0, name, base: ch.vbase});
        if (['retouch', 'montage-new', 'keynote'].includes(ch.to)) return to(ch.to, 'image', {blob: await pngBlob(P.spec, ch.to === 'retouch' ? 3 : 2)});
        if (ch.to === 'layout') return to('layout', 'svg', {svg: await svgText(P.spec), name});
        if (ch.to === 'site') return to('site', 'svg', {svg: await svgText(P.spec), name});
        if (ch.to === 'html') {
            const r = await buildHtml(spec0, {fragment: ch.fmt === 'morceau', time: !!ch.time, hideLiving: ch.hide, sources: ch.sources, title: name});
            if (ch.fmt === 'morceau' && root.navigator?.clipboard?.writeText) { try { await root.navigator.clipboard.writeText(r.html); toast(T('✓ Morceau de HTML copié : colle-le dans ta page')); return r; } catch (_) {} }
            downloadBlob(new Blob([r.html], {type: 'text/html'}), `${fileBase(P.spec, name)}.html`);
            if (ch.time && !r.frames) toast(T('Pas de dates à faire défiler : la page est faite sans curseur du temps.'));
            return r;
        }
        if (ch.to === 'files') return C.exportAs(ch.file || 'png', P.spec, {filename: fileBase(P.spec, name)});
        return null;
    }
    let dlgOpen = null;
    /** la fenêtre « 📤 Envoyer vers… » (maquette vue E) */
    function openSend(spec0, o = {}) {
        if (!hasDoc() || !canSend()) return null;
        if (dlgOpen) dlgOpen.close();
        const p = pref(), ch = {to: o.to || (TARGETS.some(t => t.key === p.to) ? p.to : 'vector'), hide: p.hide !== false, sources: p.sources !== false, link: p.link === 'figee' ? 'figee' : 'liee', vector: p.vector === 'image' ? 'image' : 'calques', vbase: p.vbase === 'plan' ? 'plan' : 'carte', fmt: p.fmt === 'morceau' ? 'morceau' : 'page', time: !!p.time, file: ['png', 'svg', 'pdf'].includes(p.file) ? p.file : 'png'};
        const d = document.createElement('dialog'); d.className = 'clx-dlg'; d.setAttribute('aria-label', T('Envoyer vers…'));
        let last = '';
        const items = TARGETS.map(t => { const g = t.group !== last ? `<div class="clx-g">${esc(T(t.group))}</div>` : ''; last = t.group; const ok = t.ready();
            return `${g}<label class="clx-it${ok ? '' : ' is-off'}"><input type="radio" name="clx-to" value="${t.key}"${ch.to === t.key ? ' checked' : ''}${ok ? '' : ' disabled'}><span class="clx-ic" aria-hidden="true">${t.icon}</span><span>${esc(T(t.label))}${t.help || !ok ? `<small>${esc(ok ? T(t.help) : T('pas encore chargé'))}</small>` : ''}</span></label>`; }).join('');
        const radio = (nm, v, cur, html) => `<label><input type="radio" name="${nm}" value="${v}"${cur === v ? ' checked' : ''}> <span>${html}</span></label>`;
        d.innerHTML = `<header class="clx-head"><b>📤 ${esc(T('Envoyer la carte vers…'))}</b><button type="button" class="cl-tb cl-x" data-clx-x aria-label="${esc(T('Fermer'))}">×</button></header>
        <div class="clx-bd"><div class="clx-menu" role="radiogroup" aria-label="${esc(T('Où envoyer la carte'))}">${items}</div>
        <div class="clx-opts">
          <fieldset data-clx-f="link"><legend>${esc(T('La carte et la généalogie'))}</legend>
            ${radio('clx-link', 'liee', ch.link, `<b>🔗 ${esc(T('Reste liée'))}</b> — ${esc(T('se met à jour quand la généalogie change (nouveau domicile, nouvelle naissance…).'))}`)}
            ${radio('clx-link', 'figee', ch.link, `<b>📌 ${esc(T('Figée'))}</b> — ${esc(T('comme maintenant : la carte ne bouge plus.'))}`)}
            <p class="cl-mini">${esc(T('On change d’avis plus tard : sur la carte, « 📌 Figer maintenant », « 🔗 Relier » ou « ↻ Mettre à jour maintenant ».'))}</p></fieldset>
          <fieldset data-clx-f="still" hidden><legend>${esc(T('La carte et la généalogie'))}</legend><p class="cl-mini">📌 ${esc(T('Ici, la carte part figée : elle ne bouge plus ensuite.'))}</p></fieldset>
          <fieldset data-clx-f="vector"><legend>${esc(T('Dans le Dessin vectoriel, la carte arrive…'))}</legend>
            ${radio('clx-vector', 'calques', ch.vector, `<b>${esc(T('En calques modifiables'))}</b> — ${esc(T('on peut bouger une rue, recolorier un quartier.'))}`)}
            ${radio('clx-vector', 'image', ch.vector, `${esc(T('En un seul dessin, comme une image.'))}`)}
            <p class="cl-mini" style="margin:4px 0 0"><b>${esc(T('Fond'))}</b></p>
            ${radio('clx-vbase', 'carte', ch.vbase, `${esc(T('Seulement la carte envoyée, avec son fond'))}`)}
            ${radio('clx-vbase', 'plan', ch.vbase, `${esc(T('La carte sans son fond, sur le papier du mode Plan'))}`)}</fieldset>
          <fieldset data-clx-f="html"><legend>${esc(T('Format'))}</legend>
            ${radio('clx-fmt', 'page', ch.fmt, esc(T('Une page HTML complète (un seul fichier)')))}
            ${radio('clx-fmt', 'morceau', ch.fmt, esc(T('Un morceau de HTML à coller (SVG + CSS)')))}
            ${radio('clx-time', '0', ch.time ? '1' : '0', `<b>${esc(T('Légère'))}</b> — ${esc(T('bulles au survol, calques à cocher, zoom'))}`)}
            ${radio('clx-time', '1', ch.time ? '1' : '0', `${esc(T('Avec un curseur du temps pour voir la famille bouger'))} <span class="clx-heavy">${esc(T('plus lourde'))}</span>`)}
            <p class="cl-mini">${esc(T('Tout est dans le fichier : aucune police, image ou script chargé depuis Internet.'))}</p></fieldset>
          <fieldset data-clx-f="files"><legend>${esc(T('Format'))}</legend><span class="cl-seg" role="radiogroup">${['png', 'svg', 'pdf'].map(f => `<button type="button" data-clx-file="${f}" aria-pressed="${ch.file === f}">${f.toUpperCase()}</button>`).join('')}</span></fieldset>
          <fieldset><legend>${esc(T('Ce qui part'))}</legend>
            <label><input type="checkbox" data-clx-hide${ch.hide ? ' checked' : ''}> <span><b>${esc(T('Masquer les personnes vivantes'))}</b> ${esc(T('(et ce qui est marqué confidentiel) — leurs points et leurs noms ne sont pas dans l’export.'))}</span></label>
            <label><input type="checkbox" data-clx-src${ch.sources ? ' checked' : ''}> <span>${esc(T('Ajouter les sources sous la carte'))}</span></label>
            <p class="cl-mini" data-clx-sum aria-live="polite">…</p></fieldset>
        </div></div>
        <footer class="clx-foot"><button type="button" class="cl-tb" data-clx-x>${esc(T('Annuler'))}</button><button type="button" class="cl-tb cl-pri" data-clx-go>${esc(T('Envoyer'))}</button></footer>`;
        (o.tool?.el || document.body).appendChild(d);
        try { d.showModal(); } catch (_) { d.setAttribute('open', ''); }
        const $ = s => d.querySelector(s);
        const sync = () => {
            ch.to = d.querySelector('[name="clx-to"]:checked')?.value || ch.to;
            $('[data-clx-f="link"]').hidden = !LINKABLE.has(ch.to); $('[data-clx-f="still"]').hidden = LINKABLE.has(ch.to);
            $('[data-clx-f="vector"]').hidden = ch.to !== 'vector'; $('[data-clx-f="html"]').hidden = ch.to !== 'html'; $('[data-clx-f="files"]').hidden = ch.to !== 'files';
            $('[data-clx-go]').textContent = ch.to === 'html' || ch.to === 'files' ? T('Exporter') : T('Envoyer');
        };
        let sumSeq = 0;
        const sumUp = async () => { const k = ++sumSeq, el = $('[data-clx-sum]'); if (!ch.hide) { el.textContent = T('Attention : tout le monde part, vivants compris.'); return; } el.textContent = T('Je compte…');
            try { const P = await prepare(spec0, {hideLiving: true}); if (k === sumSeq && d.isConnected) el.textContent = `${T('Avant l’envoi :')} ${summary(P)}`; } catch (e) { if (k === sumSeq) el.textContent = ''; } };
        const close = () => { try { d.close(); } catch (_) {} d.remove(); if (dlgOpen === api) dlgOpen = null; };
        d.addEventListener('change', e => { const t = e.target;
            if (t.name === 'clx-to') sync(); else if (t.name === 'clx-link') ch.link = t.value; else if (t.name === 'clx-vector') ch.vector = t.value; else if (t.name === 'clx-vbase') ch.vbase = t.value; else if (t.name === 'clx-fmt') ch.fmt = t.value; else if (t.name === 'clx-time') ch.time = t.value === '1';
            else if (t.hasAttribute('data-clx-hide')) { ch.hide = t.checked; sumUp(); } else if (t.hasAttribute('data-clx-src')) ch.sources = t.checked; });
        d.addEventListener('click', async e => { const b = e.target.closest('button'); if (!b) return;
            if (b.hasAttribute('data-clx-x')) return close();
            if (b.dataset.clxFile) { ch.file = b.dataset.clxFile; d.querySelectorAll('[data-clx-file]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); return; }
            if (b.hasAttribute('data-clx-go')) { b.disabled = true; try { const anchor = o.anchor; close(); await send(spec0, {...o, anchor}, {...ch}); } catch (err) { toast(err.message || String(err), 'error'); } } });
        d.addEventListener('cancel', e => { e.preventDefault(); close(); });
        d.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } });
        sync(); sumUp(); setTimeout(() => d.querySelector('[name="clx-to"]:checked')?.focus(), 0);
        const api = {el: d, close, choice: () => ({...ch}), send: () => send(spec0, o, {...ch})};
        dlgOpen = api; return api;
    }

    /** le titre, le sous-titre et les textes tapés d'une carte : un nom de vivant ou de fiche confidentielle, on prévient (heritage.js) */
    async function titreOk(spec, name = '') {
        if (!ext.titreGarde) return true;
        const texts = [name, spec?.title, spec?.subtitle, spec?.deco?.title, spec?.deco?.legend?.title, ...(spec?.layers || []).flatMap(l => [l.style?.text, l.type === 'text' || l.type === 'annotation' ? l.name : ''])];
        return ext.titreGarde(texts.map(v => (typeof v === 'string' ? v : '')));
    }

    /* ═════════ Branchement sur le moteur ═════════ */
    let wired = false;
    function wire() {
        const C = CL(); if (!C || wired) return !!wired; wired = true;
        // les exports du menu ⤓ Exporter : vivants masqués par défaut (E2) ; rien en consultation
        ['png', 'svg', 'pdf'].forEach(fmt => { const def = C.exporters[fmt]; if (!def) return;
            C.registerExporter(fmt, {label: def.label, icon: def.icon, hint: def.hint, run: async (spec, o = {}) => {
                if (!canSend() || !await titreOk(spec, o.filename)) return null; const hide = pref().hide !== false, P = await prepare(spec, {hideLiving: hide, sources: pref().sources !== false});
                if (hide && P.removed) toast(summary(P));
                return C.exportAs(fmt, P.spec, o); }}); });
        C.registerExporter('envoyer', {label: 'Envoyer vers…', icon: '📤', hint: 'dessin, retouche, mise en page, montage, Studio, site', run: (spec, o = {}) => openSend(spec, o)});
        C.registerExporter('html', {label: 'Page HTML autonome…', icon: '🌐', hint: 'légère : survol, calques, zoom', run: (spec, o = {}) => openSend(spec, {...o, to: 'html'})});
        // dans la barre de l'outil : « 📤 Envoyer vers… » et « 🔗 Liée / 📌 Figée » ; le nom de la carte en entier (plus coupé à 1440 px)
        if (C.onOpen) C.onOpen(tool => {
            const top = tool.el.querySelector('.cl-top'), exp = top?.querySelector('[data-cl-cmd="export"]'); if (!top || !exp) return;
            const g = document.createElement('span'); g.className = 'cl-grp clx-grp';
            g.innerHTML = `<button type="button" class="cl-tb clx-link" data-clx="link" aria-haspopup="menu"></button><button type="button" class="cl-tb" data-clx="send">📤 ${esc(T('Envoyer vers…'))}</button>`;
            top.insertBefore(g, exp); paintLink(tool);
            const nm = top.querySelector('[data-cl-name]'); const fit = () => { if (nm) nm.size = Math.max(10, Math.min(60, (nm.value || '').length + 2)); }; fit(); nm?.addEventListener('input', fit);
            g.addEventListener('click', e => { const b = e.target.closest('[data-clx]'); if (!b) return;
                if (b.dataset.clx === 'send') return openSend(tool.spec(), {name: nm?.value || '', tool, anchor: b});
                if (kiosk()) return toast(T('Mode consultation : rien ne peut être modifié.'));
                linkMenu(tool, b); });
            // ↶ ↷ dans l'outil : l'étiquette suit
            const again = () => setTimeout(() => paintLink(tool), 0); tool.el.addEventListener('click', again); tool.el.addEventListener('keyup', again);
        });
        wrapKind();
        return true;
    }
    /** une carte liée posée sur le site (ou dans un film) : redessinée sans les personnes vivantes (spec.hideLiving) */
    function wrapKind() {
        const C = CL(), K = ext.diagramRender?.KINDS?.[C?.KIND]; if (!K || K.__clx || typeof K.resolve !== 'function') return false;
        const orig = K.resolve;
        K.resolve = async (s, ro) => { const r = await orig(s, ro); if (!s?.hideLiving) return r; const raw = r.__cl || r.frozen?.data || await C.collect(r); const c = await cleanData(raw, {hideLiving: true}); return {...r, __cl: c.data}; };
        K.__clx = true; return true;
    }
    const api = {prepare, cleanData, buildHtml, layeredSvg, vectorGroup, toVector, editInVector, groupOf, timeFrames, openSend, send, freeze, relink, refresh, canSend, wire, wrapKind, TARGETS, summary};
    ext.carteLibreExport = api;
    if (!wire() && hasDoc()) document.addEventListener('lcnda:carte-libre-ready', wire);
    if (hasDoc()) document.addEventListener('DOMContentLoaded', () => { wire(); wrapKind(); });
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
